import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  AnalyticsData,
  SpotVisitRecord,
  HotspotInteractionRecord,
  RouteProgressRecord,
  SatisfactionSurvey
} from '../types';

export class AnalyticsManager extends BaseManager {
  private currentSession: AnalyticsData | null = null;
  private sessionHistory: AnalyticsData[] = [];
  private flushInterval: number | null = null;
  private flushCallback: ((data: AnalyticsData) => Promise<void>) | null = null;
  private autoFlushIntervalMs: number = 30000;
  private spotEntryTimestamps: Map<string, number> = new Map();
  private hotspotViewStartTimes: Map<string, number> = new Map();

  constructor(emitter: EventEmitter) {
    super(emitter);
  }

  public async initialize(options: {
    userId?: string;
    scenicSpaceId?: string;
    autoFlush?: boolean;
    autoFlushIntervalMs?: number;
    flushCallback?: (data: AnalyticsData) => Promise<void>;
  } = {}): Promise<void> {
    if (this.destroyed) {
      throw this.createError('ANALYTICS_DESTROYED', '数据统计管理器已销毁');
    }

    const {
      userId = 'anonymous',
      scenicSpaceId = 'default',
      autoFlush = false,
      autoFlushIntervalMs = 30000,
      flushCallback = null
    } = options;

    this.startNewSession(userId, scenicSpaceId);

    if (autoFlush) {
      this.autoFlushIntervalMs = autoFlushIntervalMs;
      this.flushCallback = flushCallback;
      this.startAutoFlush();
    }

    this.initialized = true;
  }

  public startNewSession(userId: string, scenicSpaceId: string): void {
    if (this.currentSession) {
      this.endSession();
    }

    const sessionId = this.generateSessionId();
    this.currentSession = {
      sessionId,
      userId,
      scenicSpaceId,
      startTime: Date.now(),
      totalDuration: 0,
      spotVisits: [],
      hotspotInteractions: [],
      routeProgress: [],
      qnaRecords: [],
      checkpoints: [],
      photosTaken: 0,
      sharesCount: 0,
      collectiblesCount: 0
    };
    this.spotEntryTimestamps.clear();
    this.hotspotViewStartTimes.clear();
  }

  public getCurrentSession(): AnalyticsData | null {
    if (!this.currentSession) return null;
    return this.cloneSessionData(this.currentSession);
  }

  public getSessionId(): string | null {
    return this.currentSession?.sessionId || null;
  }

  public recordSpotEnter(spotId: string): void {
    if (!this.currentSession) return;

    this.spotEntryTimestamps.set(spotId, Date.now());

    this.updateSession(session => {
      const existingVisit = session.spotVisits.find(v => v.spotId === spotId);
      if (!existingVisit) {
        session.spotVisits.push({
          spotId,
          arrivedAt: Date.now(),
          duration: 0,
          viewCount: 1
        });
      } else {
        existingVisit.viewCount++;
        existingVisit.arrivedAt = Date.now();
        existingVisit.leftAt = undefined;
        existingVisit.duration = 0;
      }
    });
  }

  public recordSpotLeave(spotId: string): number {
    if (!this.currentSession) return 0;

    const entryTime = this.spotEntryTimestamps.get(spotId);
    const duration = entryTime ? Date.now() - entryTime : 0;

    this.spotEntryTimestamps.delete(spotId);

    this.updateSession(session => {
      const visit = session.spotVisits.find(v => v.spotId === spotId);
      if (visit) {
        visit.leftAt = Date.now();
        visit.duration = duration;
      }
      session.totalDuration = this.calculateTotalDuration(session);
    });

    this.emitUpdate();
    return duration;
  }

  public getSpotVisitDuration(spotId: string): number {
    if (!this.currentSession) return 0;
    const visit = this.currentSession.spotVisits.find(v => v.spotId === spotId);
    return visit?.duration || 0;
  }

  public getTotalVisitDuration(): number {
    if (!this.currentSession) return 0;
    return this.calculateTotalDuration(this.currentSession);
  }

  public recordHotspotClick(
    hotspotId: string,
    spotId: string,
    metadata?: Record<string, unknown>
  ): void {
    this.recordHotspotInteraction(hotspotId, spotId, 'click', metadata);
  }

  public recordHotspotView(
    hotspotId: string,
    spotId: string,
    duration: number,
    metadata?: Record<string, unknown>
  ): void {
    this.recordHotspotInteraction(hotspotId, spotId, 'view', metadata, duration);
  }

  public recordHotspotQAAttempt(
    hotspotId: string,
    spotId: string,
    metadata?: Record<string, unknown>
  ): void {
    this.recordHotspotInteraction(hotspotId, spotId, 'qa_attempt', metadata);
  }

  public recordHotspotCollect(
    hotspotId: string,
    spotId: string,
    metadata?: Record<string, unknown>
  ): void {
    this.recordHotspotInteraction(hotspotId, spotId, 'collect', metadata);
    this.updateSession(session => {
      session.collectiblesCount++;
    });
  }

  private recordHotspotInteraction(
    hotspotId: string,
    spotId: string,
    interactionType: HotspotInteractionRecord['interactionType'],
    metadata?: Record<string, unknown>,
    duration?: number
  ): void {
    if (!this.currentSession) return;

    const record: HotspotInteractionRecord = {
      hotspotId,
      spotId,
      interactionType,
      timestamp: Date.now(),
      duration,
      metadata
    };

    this.updateSession(session => {
      session.hotspotInteractions.push(record);
    });

    this.emitUpdate();
  }

  public getHotspotClickCount(hotspotId: string): number {
    if (!this.currentSession) return 0;
    return this.currentSession.hotspotInteractions.filter(
      i => i.hotspotId === hotspotId && i.interactionType === 'click'
    ).length;
  }

  public getTotalHotspotInteractions(): number {
    if (!this.currentSession) return 0;
    return this.currentSession.hotspotInteractions.length;
  }

  public recordRouteStart(routeId: string, totalPoints: number): void {
    if (!this.currentSession) return;

    this.updateSession(session => {
      let progress = session.routeProgress.find(r => r.routeId === routeId);
      if (!progress) {
        progress = {
          routeId,
          status: 'in_progress',
          currentPointIndex: 0,
          totalPoints,
          startedAt: Date.now(),
          pauseDuration: 0
        };
        session.routeProgress.push(progress);
      } else {
        progress.status = 'in_progress';
        progress.currentPointIndex = 0;
        progress.startedAt = Date.now();
        progress.completedAt = undefined;
        progress.pauseDuration = 0;
      }
    });

    this.emitUpdate();
  }

  public recordRoutePointReached(routeId: string, pointIndex: number): void {
    if (!this.currentSession) return;

    this.updateSession(session => {
      const progress = session.routeProgress.find(r => r.routeId === routeId);
      if (progress) {
        progress.currentPointIndex = Math.max(progress.currentPointIndex, pointIndex);
      }
    });

    this.emitUpdate();
  }

  public recordRouteComplete(routeId: string): void {
    if (!this.currentSession) return;

    this.updateSession(session => {
      const progress = session.routeProgress.find(r => r.routeId === routeId);
      if (progress) {
        progress.status = 'completed';
        progress.currentPointIndex = progress.totalPoints - 1;
        progress.completedAt = Date.now();
      }
    });

    this.emitUpdate();
  }

  public getRouteProgress(routeId: string): RouteProgressRecord | null {
    if (!this.currentSession) return null;
    return this.currentSession.routeProgress.find(r => r.routeId === routeId) || null;
  }

  public getRouteCompletionPercentage(routeId: string): number {
    const progress = this.getRouteProgress(routeId);
    if (!progress || progress.totalPoints === 0) return 0;
    return Math.round(((progress.currentPointIndex + 1) / progress.totalPoints) * 100);
  }

  public getCompletedRoutesCount(): number {
    if (!this.currentSession) return 0;
    return this.currentSession.routeProgress.filter(r => r.status === 'completed').length;
  }

  public recordQNAttempt(
    qaId: string,
    hotspotId: string,
    selectedOptionId: string,
    isCorrect: boolean,
    attemptCount: number,
    timeSpent?: number
  ): void {
    if (!this.currentSession) return;

    this.updateSession(session => {
      session.qnaRecords.push({
        qaId,
        hotspotId,
        selectedOptionId,
        isCorrect,
        attemptCount,
        answeredAt: Date.now(),
        timeSpent
      });
    });

    this.emitUpdate();
  }

  public getQNACorrectRate(): number {
    if (!this.currentSession || this.currentSession.qnaRecords.length === 0) return 0;
    const correct = this.currentSession.qnaRecords.filter(r => r.isCorrect).length;
    return correct / this.currentSession.qnaRecords.length;
  }

  public recordCheckpoint(spotId: string, routeId?: string): void {
    if (!this.currentSession) return;

    this.updateSession(session => {
      const order = session.checkpoints.filter(c => c.routeId === routeId).length + 1;
      session.checkpoints.push({
        spotId,
        routeId,
        checkedAt: Date.now(),
        order
      });
    });

    this.emitUpdate();
  }

  public getCheckpointCount(routeId?: string): number {
    if (!this.currentSession) return 0;
    return this.currentSession.checkpoints.filter(c => c.routeId === routeId).length;
  }

  public recordPhotoTaken(): void {
    this.updateSession(session => {
      session.photosTaken++;
    });
    this.emitUpdate();
  }

  public recordShare(): void {
    this.updateSession(session => {
      session.sharesCount++;
    });
    this.emitUpdate();
  }

  public recordCollectible(): void {
    this.updateSession(session => {
      session.collectiblesCount++;
    });
    this.emitUpdate();
  }

  public getPhotosTaken(): number {
    return this.currentSession?.photosTaken || 0;
  }

  public getSharesCount(): number {
    return this.currentSession?.sharesCount || 0;
  }

  public getCollectiblesCount(): number {
    return this.currentSession?.collectiblesCount || 0;
  }

  public submitSatisfaction(survey: Omit<SatisfactionSurvey, 'submittedAt'>): SatisfactionSurvey {
    const fullSurvey: SatisfactionSurvey = {
      ...survey,
      submittedAt: Date.now()
    };

    this.updateSession(session => {
      session.satisfactionRating = survey.overallRating;
      session.feedback = survey.feedback;
    });

    this.emitUpdate();
    return fullSurvey;
  }

  public getSatisfactionRating(): number | undefined {
    return this.currentSession?.satisfactionRating;
  }

  public getSpotVisitSummary(): Array<{ spotId: string; duration: number; viewCount: number }> {
    if (!this.currentSession) return [];
    return this.currentSession.spotVisits.map(v => ({
      spotId: v.spotId,
      duration: v.duration,
      viewCount: v.viewCount
    }));
  }

  public getMostVisitedSpot(): { spotId: string; duration: number } | null {
    if (!this.currentSession || this.currentSession.spotVisits.length === 0) return null;

    return this.currentSession.spotVisits.reduce((max, visit) =>
      visit.duration > max.duration ? { spotId: visit.spotId, duration: visit.duration } : max
    , { spotId: '', duration: 0 });
  }

  public getMostInteractedHotspot(): { hotspotId: string; count: number } | null {
    if (!this.currentSession || this.currentSession.hotspotInteractions.length === 0) return null;

    const counts = new Map<string, number>();
    for (const interaction of this.currentSession.hotspotInteractions) {
      counts.set(interaction.hotspotId, (counts.get(interaction.hotspotId) || 0) + 1);
    }

    let maxHotspot = '';
    let maxCount = 0;
    for (const [hotspotId, count] of counts) {
      if (count > maxCount) {
        maxCount = count;
        maxHotspot = hotspotId;
      }
    }

    return maxHotspot ? { hotspotId: maxHotspot, count: maxCount } : null;
  }

  public endSession(): AnalyticsData | null {
    if (!this.currentSession) return null;

    this.currentSession.endTime = Date.now();
    this.currentSession.totalDuration = this.calculateTotalDuration(this.currentSession);

    for (const [spotId, entryTime] of this.spotEntryTimestamps) {
      const visit = this.currentSession.spotVisits.find(v => v.spotId === spotId);
      if (visit) {
        visit.leftAt = Date.now();
        visit.duration = Date.now() - entryTime;
      }
    }

    const finalizedSession = this.cloneSessionData(this.currentSession);
    this.sessionHistory.push(finalizedSession);

    void this.flushSession();

    this.currentSession = null;
    this.spotEntryTimestamps.clear();
    this.hotspotViewStartTimes.clear();

    return finalizedSession;
  }

  public async flushSession(): Promise<boolean> {
    if (!this.flushCallback || !this.currentSession) return false;

    try {
      await this.flushCallback(this.cloneSessionData(this.currentSession));
      return true;
    } catch (error) {
      const sdkError = this.createError(
        'ANALYTICS_FLUSH_FAILED',
        '统计数据上报失败',
        error
      );
      this.emit('error', sdkError);
      return false;
    }
  }

  public setFlushCallback(callback: (data: AnalyticsData) => Promise<void>): void {
    this.flushCallback = callback;
  }

  private startAutoFlush(): void {
    this.stopAutoFlush();
    this.flushInterval = window.setInterval(() => {
      if (!this.destroyed && this.currentSession) {
        void this.flushSession();
      }
    }, this.autoFlushIntervalMs);
  }

  private stopAutoFlush(): void {
    if (this.flushInterval !== null) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
  }

  public getSessionHistory(limit?: number): AnalyticsData[] {
    return limit ? this.sessionHistory.slice(-limit) : [...this.sessionHistory];
  }

  public clearSessionHistory(): void {
    this.sessionHistory = [];
  }

  private updateSession(mutator: (session: AnalyticsData) => void): void {
    if (this.currentSession) {
      mutator(this.currentSession);
    }
  }

  private calculateTotalDuration(session: AnalyticsData): number {
    if (session.endTime) {
      return session.endTime - session.startTime;
    }
    const spotTotal = session.spotVisits.reduce((sum, v) => sum + v.duration, 0);
    const elapsed = Date.now() - session.startTime;
    return Math.max(spotTotal, elapsed);
  }

  private cloneSessionData(session: AnalyticsData): AnalyticsData {
    return JSON.parse(JSON.stringify(session));
  }

  private emitUpdate(): void {
    if (this.currentSession) {
      this.emit('analytics:update', this.cloneSessionData(this.currentSession));
    }
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public destroy(): void {
    super.destroy();
    this.stopAutoFlush();
    this.endSession();
    this.clearSessionHistory();
    this.flushCallback = null;
  }
}
