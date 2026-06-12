import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  Hotspot,
  QAContent,
  QAOption,
  CollectibleInfo,
  CollectState,
  HotspotType,
  QNARecord,
  CheckpointRecord
} from '../types';

export class InteractionManager extends BaseManager {
  private activeHotspots: Map<string, Hotspot> = new Map();
  private viewedHotspots: Map<string, number> = new Map();
  private clickedHotspots: Map<string, number> = new Map();
  private qaRecords: QNARecord[] = [];
  private checkpoints: CheckpointRecord[] = [];
  private collectedItems: Set<string> = new Set();
  private currentViewingHotspotId: string | null = null;
  private viewStartTime: number = 0;
  private qaAttemptCounts: Map<string, number> = new Map();
  private favorites: Set<string> = new Set();

  constructor(emitter: EventEmitter) {
    super(emitter);
  }

  public async initialize(): Promise<void> {
    if (this.destroyed) {
      throw this.createError('INTERACTION_DESTROYED', '互动管理器已销毁');
    }
    this.initialized = true;
  }

  public registerHotspots(hotspots: Hotspot[]): void {
    hotspots.forEach(hotspot => {
      this.activeHotspots.set(hotspot.id, hotspot);
    });
  }

  public registerHotspot(hotspot: Hotspot): void {
    this.activeHotspots.set(hotspot.id, hotspot);
  }

  public clearHotspots(): void {
    this.activeHotspots.clear();
    this.currentViewingHotspotId = null;
  }

  public getAllHotspots(): Hotspot[] {
    return Array.from(this.activeHotspots.values());
  }

  public getHotspotById(hotspotId: string): Hotspot | undefined {
    return this.activeHotspots.get(hotspotId);
  }

  public getHotspotsByType(type: HotspotType): Hotspot[] {
    return this.getAllHotspots().filter(h => h.type === type);
  }

  public clickHotspot(hotspotId: string): Hotspot | null {
    const hotspot = this.activeHotspots.get(hotspotId);
    if (!hotspot) {
      const error = this.createError(
        'HOTSPOT_NOT_FOUND',
        `未找到热点: ${hotspotId}`
      );
      this.emit('error', error);
      return null;
    }

    const count = this.clickedHotspots.get(hotspotId) || 0;
    this.clickedHotspots.set(hotspotId, count + 1);

    this.emit('hotspot:clicked', hotspot);
    this.processHotspotTriggers(hotspot, 'click');

    return hotspot;
  }

  public startViewingHotspot(hotspotId: string): void {
    if (this.currentViewingHotspotId) {
      this.endViewingHotspot();
    }

    if (this.activeHotspots.has(hotspotId)) {
      this.currentViewingHotspotId = hotspotId;
      this.viewStartTime = Date.now();
    }
  }

  public endViewingHotspot(): void {
    if (this.currentViewingHotspotId) {
      const hotspot = this.activeHotspots.get(this.currentViewingHotspotId);
      const duration = Date.now() - this.viewStartTime;

      if (hotspot) {
        const count = this.viewedHotspots.get(hotspot.id) || 0;
        this.viewedHotspots.set(hotspot.id, count + 1);
        this.emit('hotspot:viewed', hotspot, duration);
      }

      this.currentViewingHotspotId = null;
      this.viewStartTime = 0;
    }
  }

  public getCurrentViewingHotspot(): Hotspot | null {
    if (!this.currentViewingHotspotId) return null;
    return this.activeHotspots.get(this.currentViewingHotspotId) || null;
  }

  private processHotspotTriggers(hotspot: Hotspot, triggerType: string): void {
    if (!hotspot.triggers) return;

    for (const trigger of hotspot.triggers) {
      if (trigger.type !== triggerType) continue;

      switch (trigger.action) {
        case 'show_detail':
          break;
        case 'play_narration':
          break;
        case 'trigger_qa':
          if (hotspot.content?.qaContent) {
            void hotspot.content.qaContent;
          }
          break;
        case 'collect':
          if (hotspot.content?.collectibleInfo) {
            this.collect(hotspot.content.collectibleInfo.id);
          }
          break;
      }
    }
  }

  public getQA(hotspotId: string): QAContent | null {
    const hotspot = this.activeHotspots.get(hotspotId);
    return hotspot?.content?.qaContent || null;
  }

  public answerQA(
    hotspotId: string,
    selectedOptionId: string
  ): { isCorrect: boolean; correctOption?: QAOption; explanation?: string } {
    const hotspot = this.activeHotspots.get(hotspotId);
    if (!hotspot || !hotspot.content?.qaContent) {
      const error = this.createError(
        'QA_NOT_FOUND',
        `未找到问答内容: ${hotspotId}`
      );
      this.emit('error', error);
      return { isCorrect: false };
    }

    const qa = hotspot.content.qaContent;
    const selectedOption = qa.options.find(o => o.id === selectedOptionId);
    
    if (!selectedOption) {
      return { isCorrect: false };
    }

    const isCorrect = selectedOption.isCorrect;
    const correctOption = qa.options.find(o => o.isCorrect);

    const attemptCount = (this.qaAttemptCounts.get(qa.id) || 0) + 1;
    this.qaAttemptCounts.set(qa.id, attemptCount);

    const record: QNARecord = {
      qaId: qa.id,
      hotspotId,
      selectedOptionId,
      isCorrect,
      attemptCount,
      answeredAt: Date.now(),
      timeSpent: this.currentViewingHotspotId === hotspotId
        ? Date.now() - this.viewStartTime
        : undefined
    };
    this.qaRecords.push(record);

    this.emit('qa:answered', qa, selectedOptionId, isCorrect);

    return {
      isCorrect,
      correctOption,
      explanation: isCorrect ? undefined : (selectedOption.explanation?.default || correctOption?.explanation?.default)
    };
  }

  public getQAAttemptCount(qaId: string): number {
    return this.qaAttemptCounts.get(qaId) || 0;
  }

  public getQARecords(): QNARecord[] {
    return [...this.qaRecords];
  }

  public collect(collectibleId: string): CollectibleInfo | null {
    if (this.collectedItems.has(collectibleId)) {
      return null;
    }

    const hotspot = this.findHotspotByCollectibleId(collectibleId);
    if (!hotspot || !hotspot.content?.collectibleInfo) {
      const error = this.createError(
        'COLLECTIBLE_NOT_FOUND',
        `未找到收藏品: ${collectibleId}`
      );
      this.emit('error', error);
      return null;
    }

    const collectible = hotspot.content.collectibleInfo;
    this.collectedItems.add(collectibleId);
    this.emit('collectible:collected', collectible);

    return collectible;
  }

  private findHotspotByCollectibleId(collectibleId: string): Hotspot | undefined {
    return this.getAllHotspots().find(
      h => h.content?.collectibleInfo?.id === collectibleId
    );
  }

  public isCollected(collectibleId: string): boolean {
    return this.collectedItems.has(collectibleId);
  }

  public getCollectedItems(): string[] {
    return Array.from(this.collectedItems);
  }

  public getCollectState(): CollectState {
    const allCollectibles = this.getAllHotspots()
      .filter(h => h.content?.collectibleInfo)
      .map(h => h.content!.collectibleInfo!.id);

    return {
      collectedIds: Array.from(this.collectedItems),
      totalCollectibles: allCollectibles.length
    };
  }

  public addFavorite(hotspotId: string): boolean {
    if (!this.activeHotspots.has(hotspotId)) return false;
    this.favorites.add(hotspotId);
    return true;
  }

  public removeFavorite(hotspotId: string): boolean {
    return this.favorites.delete(hotspotId);
  }

  public isFavorite(hotspotId: string): boolean {
    return this.favorites.has(hotspotId);
  }

  public getFavorites(): string[] {
    return Array.from(this.favorites);
  }

  public toggleFavorite(hotspotId: string): boolean {
    if (this.isFavorite(hotspotId)) {
      this.removeFavorite(hotspotId);
      return false;
    }
    return this.addFavorite(hotspotId);
  }

  public checkIn(spotId: string, routeId?: string): CheckpointRecord {
    const order = this.checkpoints.filter(c => c.routeId === routeId).length + 1;
    const record: CheckpointRecord = {
      spotId,
      routeId,
      checkedAt: Date.now(),
      order
    };
    this.checkpoints.push(record);
    this.emit('checkpoint:checked', spotId, routeId);
    return record;
  }

  public getCheckpoints(): CheckpointRecord[] {
    return [...this.checkpoints];
  }

  public getCheckpointsByRoute(routeId?: string): CheckpointRecord[] {
    return this.checkpoints.filter(c => c.routeId === routeId);
  }

  public isCheckedIn(spotId: string, routeId?: string): boolean {
    return this.checkpoints.some(c => c.spotId === spotId && c.routeId === routeId);
  }

  public getHotspotClickCount(hotspotId: string): number {
    return this.clickedHotspots.get(hotspotId) || 0;
  }

  public getHotspotViewCount(hotspotId: string): number {
    return this.viewedHotspots.get(hotspotId) || 0;
  }

  public resetSession(): void {
    this.viewedHotspots.clear();
    this.clickedHotspots.clear();
    this.qaRecords = [];
    this.checkpoints = [];
    this.collectedItems.clear();
    this.qaAttemptCounts.clear();
    this.favorites.clear();
    this.currentViewingHotspotId = null;
    this.viewStartTime = 0;
  }

  public destroy(): void {
    super.destroy();
    this.activeHotspots.clear();
    this.resetSession();
  }
}
