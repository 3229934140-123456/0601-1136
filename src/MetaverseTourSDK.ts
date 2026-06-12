import EventEmitter from 'eventemitter3';
import { SpaceManager } from './managers/SpaceManager';
import { AvatarManager } from './managers/AvatarManager';
import { MediaManager } from './managers/MediaManager';
import { InteractionManager } from './managers/InteractionManager';
import { MultiplayerManager } from './managers/MultiplayerManager';
import { CaptureManager } from './managers/CaptureManager';
import { AnalyticsManager } from './managers/AnalyticsManager';
import { ConfigManager } from './managers/ConfigManager';
import type {
  SDKOptions,
  SDKEventMap,
  SDKEventType,
  EventCallback,
  ScenicSpaceConfig,
  PanoramicSpot,
  TourRoute,
  NavigationOptions,
  AvatarConfig,
  AvatarExpression,
  Vector3,
  Quaternion,
  LanguageCode,
  NarrationOptions,
  Hotspot,
  HotspotType,
  QAContent,
  CollectibleInfo,
  CollectState,
  QNARecord,
  CheckpointRecord,
  TeamState,
  TourMember,
  MemberRole,
  TeamAlert,
  PhotoCapture,
  CaptureMode,
  SouvenirCard,
  ShareOptions,
  ThemeConfig,
  ThemeType,
  AccessibilityConfig,
  TicketInfo,
  OfflineCacheConfig,
  AnalyticsData,
  RouteProgressRecord,
  SpotVisitRecord,
  SatisfactionSurvey,
  AudioTrack,
  CachePriority,
  CachedItem,
  CacheStats,
  SDKError
} from './types';

export class MetaverseTourSDK {
  private emitter: EventEmitter;
  private options: SDKOptions;
  private initialized: boolean = false;
  private destroyed: boolean = false;
  private container: HTMLElement | null = null;

  public readonly space: SpaceManager;
  public readonly avatar: AvatarManager;
  public readonly media: MediaManager;
  public readonly interaction: InteractionManager;
  public readonly multiplayer: MultiplayerManager;
  public readonly capture: CaptureManager;
  public readonly analytics: AnalyticsManager;
  public readonly config: ConfigManager;

  constructor(options: SDKOptions) {
    this.options = { ...options };
    this.emitter = new EventEmitter();

    this.space = new SpaceManager(this.emitter);
    this.avatar = new AvatarManager(this.emitter);
    this.media = new MediaManager(this.emitter);
    this.interaction = new InteractionManager(this.emitter);
    this.multiplayer = new MultiplayerManager(this.emitter);
    this.capture = new CaptureManager(this.emitter);
    this.analytics = new AnalyticsManager(this.emitter);
    this.config = new ConfigManager(this.emitter);

    this.resolveContainer();
  }

  private resolveContainer(): void {
    const { container } = this.options;
    if (typeof container === 'string') {
      this.container = document.querySelector(container) as HTMLElement;
    } else if (container instanceof HTMLElement) {
      this.container = container;
    }
  }

  public async initialize(scenicSpace?: ScenicSpaceConfig): Promise<void> {
    if (this.destroyed) {
      throw this.createError(
        'SDK_DESTROYED',
        'SDK 实例已销毁，请重新创建'
      );
    }

    if (this.initialized) {
      return;
    }

    try {
      await Promise.all([
        this.config.initialize({
          language: this.options.language,
          theme: this.options.theme,
          accessibility: this.options.accessibility,
          ticketInfo: this.options.ticketInfo,
          offlineCache: this.options.offlineCache
        }),
        this.space.initialize(scenicSpace),
        this.avatar.initialize(),
        this.media.initialize(this.options.language || 'zh-CN'),
        this.interaction.initialize(),
        this.multiplayer.initialize(),
        this.capture.initialize(this.container || undefined),
        this.analytics.initialize({
          userId: this.options.userId,
          scenicSpaceId: this.options.scenicSpaceId
        })
      ]);

      this.setupInterManagerConnections();

      if (scenicSpace) {
        this.registerScenicSpaceResources(scenicSpace);
      }

      this.initialized = true;
      this.emit('ready', this);
    } catch (error) {
      const sdkError = this.createError(
        'INITIALIZE_FAILED',
        'SDK 初始化失败',
        error
      );
      this.emit('error', sdkError);
      throw sdkError;
    }
  }

  private setupInterManagerConnections(): void {
    this.emitter.on('spot:changed', (spot: PanoramicSpot) => {
      this.avatar.setCurrentSpotId(spot.id);
      this.analytics.recordSpotEnter(spot.id);
      if (spot.hotspots) {
        this.interaction.registerHotspots(spot.hotspots);
      }
      const teamState = this.multiplayer.getTeamState();
      if (teamState) {
        this.multiplayer.setCurrentSpot(spot.id);
      }
    });

    this.emitter.on('route:started', (route: TourRoute) => {
      this.analytics.recordRouteStart(route.id, route.points.length);
    });

    this.emitter.on('route:point:reached', (route: TourRoute, pointIndex: number) => {
      this.analytics.recordRoutePointReached(route.id, pointIndex);
      const point = route.points[pointIndex];
      if (point?.narrationId) {
        void this.playNarration(point.narrationId);
      }
    });

    this.emitter.on('route:completed', (route: TourRoute) => {
      this.analytics.recordRouteComplete(route.id);
    });

    this.emitter.on('hotspot:clicked', (hotspot: Hotspot) => {
      const spot = this.space.getCurrentSpot();
      if (spot) {
        this.analytics.recordHotspotClick(hotspot.id, spot.id);
      }
      if (hotspot.triggers) {
        for (const trigger of hotspot.triggers) {
          if (trigger.action === 'play_narration' && hotspot.content?.artifactDetail?.narrationId) {
            void this.playNarration(hotspot.content.artifactDetail.narrationId);
          }
        }
      }
    });

    this.emitter.on('hotspot:viewed', (hotspot: Hotspot, duration: number) => {
      const spot = this.space.getCurrentSpot();
      if (spot) {
        this.analytics.recordHotspotView(hotspot.id, spot.id, duration);
      }
    });

    this.emitter.on('qa:answered', (qa: QAContent, selectedOptionId: string, isCorrect: boolean) => {
      const spot = this.space.getCurrentSpot();
      if (spot) {
        this.analytics.recordHotspotQAAttempt(qa.id, spot.id);
      }
      const attemptCount = this.interaction.getQAAttemptCount(qa.id);
      this.analytics.recordQNAttempt(qa.id, qa.id, selectedOptionId, isCorrect, attemptCount);
    });

    this.emitter.on('collectible:collected', (collectible: CollectibleInfo) => {
      void collectible;
      this.analytics.recordCollectible();
    });

    this.emitter.on('checkpoint:checked', (spotId: string, routeId?: string) => {
      this.analytics.recordCheckpoint(spotId, routeId);
    });

    this.emitter.on('capture:photo:taken', () => {
      this.analytics.recordPhotoTaken();
    });

    this.emitter.on('share:completed', (platform: string, success: boolean) => {
      if (success) {
        void platform;
        this.analytics.recordShare();
      }
    });

    this.emitter.on('avatar:moved', (position: Vector3) => {
      const userId = this.options.userId || 'local_user';
      const spot = this.space.getCurrentSpot();
      this.multiplayer.updateMemberPosition(userId, position, spot?.id);
    });
  }

  private registerScenicSpaceResources(space: ScenicSpaceConfig): void {
    for (const spot of space.panoramicSpots) {
      if (spot.hotspots) {
        this.interaction.registerHotspots(spot.hotspots);
      }
    }
  }

  public isInitialized(): boolean {
    return this.initialized && !this.destroyed;
  }

  public isDestroyed(): boolean {
    return this.destroyed;
  }

  public getContainer(): HTMLElement | null {
    return this.container;
  }

  public getOptions(): SDKOptions {
    return { ...this.options };
  }

  public on<K extends SDKEventType>(
    event: K,
    callback: EventCallback<K>
  ): this {
    this.emitter.on(event, callback as unknown as EventEmitter.EventListener<string, unknown>);
    return this;
  }

  public off<K extends SDKEventType>(
    event: K,
    callback?: EventCallback<K>
  ): this {
    if (callback) {
      this.emitter.off(event, callback as unknown as EventEmitter.EventListener<string, unknown>);
    } else {
      this.emitter.removeAllListeners(event);
    }
    return this;
  }

  public once<K extends SDKEventType>(
    event: K,
    callback: EventCallback<K>
  ): this {
    this.emitter.once(event, callback as unknown as EventEmitter.EventListener<string, unknown>);
    return this;
  }

  private emit<K extends SDKEventType>(
    event: K,
    ...args: SDKEventMap[K]
  ): boolean {
    return this.emitter.emit(event, ...args);
  }

  private createError(
    code: string,
    message: string,
    details?: unknown,
    recoverable: boolean = true
  ): SDKError {
    return {
      code,
      message,
      details,
      timestamp: Date.now(),
      recoverable
    };
  }

  public async loadScenicSpace(space: ScenicSpaceConfig): Promise<ScenicSpaceConfig> {
    const result = await this.space.loadScenicSpace(space);
    this.registerScenicSpaceResources(result);
    return result;
  }

  public async loadScenicSpaceFromUrl(url: string): Promise<ScenicSpaceConfig> {
    const result = await this.space.loadScenicSpaceFromUrl(url);
    this.registerScenicSpaceResources(result);
    return result;
  }

  public getScenicSpace(): ScenicSpaceConfig | null {
    return this.space.getScenicSpace();
  }

  public getAllSpots(): PanoramicSpot[] {
    return this.space.getAllSpots();
  }

  public getSpotById(spotId: string): PanoramicSpot | undefined {
    return this.space.getSpotById(spotId);
  }

  public getCurrentSpot(): PanoramicSpot | null {
    return this.space.getCurrentSpot();
  }

  public async navigateToSpot(
    spotId: string,
    options: NavigationOptions = {}
  ): Promise<PanoramicSpot> {
    return this.space.navigateToSpot(spotId, options);
  }

  public getAllRoutes(): TourRoute[] {
    return this.space.getAllRoutes();
  }

  public getRouteById(routeId: string): TourRoute | undefined {
    return this.space.getRouteById(routeId);
  }

  public getActiveRoute(): TourRoute | null {
    return this.space.getActiveRoute();
  }

  public async startRoute(routeId: string): Promise<TourRoute> {
    return this.space.startRoute(routeId);
  }

  public pauseRoute(): void {
    this.space.pauseRoute();
  }

  public resumeRoute(): void {
    this.space.resumeRoute();
  }

  public async completeRoute(): Promise<void> {
    await this.space.completeRoute();
  }

  public exitRoute(): void {
    this.space.exitRoute();
  }

  public async goToNextRoutePoint(options: NavigationOptions = {}) {
    return this.space.goToNextRoutePoint(options);
  }

  public async goToRoutePoint(
    pointIndex: number,
    options: NavigationOptions = {}
  ) {
    return this.space.goToRoutePoint(pointIndex, options);
  }

  public setAvatarConfig(config: AvatarConfig): void {
    this.avatar.setAvatarConfig(config);
  }

  public getAvatarConfig(): AvatarConfig | null {
    return this.avatar.getAvatarConfig();
  }

  public getAvatarPosition(): Vector3 {
    return this.avatar.getPosition();
  }

  public setAvatarPosition(position: Vector3): void {
    this.avatar.setPosition(position);
  }

  public getAvatarRotation(): Quaternion {
    return this.avatar.getRotation();
  }

  public setAvatarRotation(rotation: Quaternion): void {
    this.avatar.setRotation(rotation);
  }

  public setAvatarYaw(yaw: number): void {
    this.avatar.setYaw(yaw);
  }

  public setAvatarLookAt(target: Vector3): void {
    this.avatar.lookAt(target);
  }

  public async moveAvatarTo(
    target: Vector3,
    options: NavigationOptions = {}
  ): Promise<void> {
    await this.avatar.moveTo(target, options);
  }

  public setAvatarExpression(expression: AvatarExpression): void {
    this.avatar.setExpression(expression);
  }

  public triggerAvatarExpression(expression: AvatarExpression, duration: number = 3000): void {
    this.avatar.triggerExpression(expression, duration);
  }

  public startFollowing(targetUserId: string): void {
    this.avatar.startFollowing(targetUserId);
  }

  public stopFollowing(): void {
    this.avatar.stopFollowing();
  }

  public isFollowing(): boolean {
    return this.avatar.isFollowing();
  }

  public registerAudioTrack(track: AudioTrack): void {
    this.media.registerTrack(track);
  }

  public registerAudioTracks(tracks: AudioTrack[]): void {
    this.media.registerTracks(tracks);
  }

  public async playNarration(
    narrationId: string,
    options: NarrationOptions = {}
  ): Promise<boolean> {
    return this.media.playNarration(narrationId, options);
  }

  public pauseAudio(): void {
    this.media.pause();
  }

  public resumeAudio(): void {
    this.media.resume();
  }

  public stopAudio(): void {
    this.media.stop();
  }

  public seekAudio(time: number): void {
    this.media.seek(time);
  }

  public setVolume(volume: number): void {
    this.media.setVolume(volume);
  }

  public getVolume(): number {
    return this.media.getVolume();
  }

  public setPlaybackRate(rate: number): void {
    this.media.setPlaybackRate(rate);
  }

  public enableSubtitles(enabled: boolean): void {
    this.media.enableSubtitles(enabled);
  }

  public setLanguage(language: LanguageCode): void {
    this.media.setLanguage(language);
    this.config.setLanguage(language);
  }

  public getLanguage(): LanguageCode {
    return this.config.getLanguage();
  }

  public clickHotspot(hotspotId: string): Hotspot | null {
    return this.interaction.clickHotspot(hotspotId);
  }

  public getHotspotById(hotspotId: string): Hotspot | undefined {
    return this.interaction.getHotspotById(hotspotId);
  }

  public getHotspotsByType(type: HotspotType): Hotspot[] {
    return this.interaction.getHotspotsByType(type);
  }

  public getHotspots(): Hotspot[] {
    return this.interaction.getAllHotspots();
  }

  public answerQA(
    hotspotId: string,
    selectedOptionId: string
  ): { isCorrect: boolean; correctOptionId?: string; explanation?: string } {
    const result = this.interaction.answerQA(hotspotId, selectedOptionId);
    return {
      isCorrect: result.isCorrect,
      correctOptionId: result.correctOption?.id,
      explanation: result.explanation
    };
  }

  public collectItem(collectibleId: string): CollectibleInfo | null {
    return this.interaction.collect(collectibleId);
  }

  public isCollected(collectibleId: string): boolean {
    return this.interaction.isCollected(collectibleId);
  }

  public getCollectState(): CollectState {
    return this.interaction.getCollectState();
  }

  public addFavorite(hotspotId: string): boolean {
    return this.interaction.addFavorite(hotspotId);
  }

  public removeFavorite(hotspotId: string): boolean {
    return this.interaction.removeFavorite(hotspotId);
  }

  public isFavorite(hotspotId: string): boolean {
    return this.interaction.isFavorite(hotspotId);
  }

  public toggleFavorite(hotspotId: string): boolean {
    return this.interaction.toggleFavorite(hotspotId);
  }

  public getFavorites(): string[] {
    return this.interaction.getFavorites();
  }

  public checkIn(spotId: string, routeId?: string): CheckpointRecord {
    return this.interaction.checkIn(spotId, routeId);
  }

  public getQARecords(): QNARecord[] {
    return this.interaction.getQARecords();
  }

  public createTeam(options: {
    teamName: string;
    leaderId: string;
    leaderName: string;
    leaderAvatarUrl: string;
    maxMembers?: number;
    isPrivate?: boolean;
  }): TeamState {
    return this.multiplayer.createTeam(options);
  }

  public joinTeam(
    teamId: string,
    memberInfo: { userId: string; displayName: string; avatarUrl: string }
  ): TourMember | null {
    return this.multiplayer.joinTeam(teamId, memberInfo);
  }

  public leaveTeam(userId: string): boolean {
    return this.multiplayer.leaveTeam(userId);
  }

  public getTeamState(): TeamState | null {
    return this.multiplayer.getTeamState();
  }

  public getTeamMembers(): TourMember[] {
    return this.multiplayer.getMembers();
  }

  public getTeamLeader(): TourMember | null {
    return this.multiplayer.getLeader();
  }

  public isTeamLeader(userId: string): boolean {
    return this.multiplayer.isLeader(userId);
  }

  public transferLeadership(newLeaderUserId: string): boolean {
    return this.multiplayer.transferLeadership(newLeaderUserId);
  }

  public setMemberRole(userId: string, role: MemberRole): boolean {
    return this.multiplayer.setMemberRole(userId, role);
  }

  public requestGather(
    leaderId: string,
    options?: { message?: string; position?: Vector3; spotId?: string }
  ): TeamAlert | null {
    return this.multiplayer.requestGather(leaderId, options);
  }

  public getLaggingMembers(): TourMember[] {
    return this.multiplayer.checkLaggingMembers();
  }

  public sendTeamMessage(
    fromUserId: string,
    message: string,
    toUserId?: string
  ): TeamAlert | null {
    return this.multiplayer.sendMessage(fromUserId, message, toUserId);
  }

  public getTeamAlerts(options?: {
    type?: TeamAlert['type'];
    since?: number;
    limit?: number;
  }): TeamAlert[] {
    return this.multiplayer.getAlerts(options);
  }

  public async capturePhoto(options?: {
    mode?: CaptureMode;
    source?: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement;
    width?: number;
    height?: number;
    spotId?: string;
    routeId?: string;
    metadata?: Record<string, unknown>;
    filter?: string;
  }): Promise<PhotoCapture | null> {
    const opts = options || {};
    return this.capture.capturePhoto({
      ...opts,
      spotId: opts.spotId || this.space.getCurrentSpotId() || undefined,
      routeId: opts.routeId || this.space.getActiveRoute()?.id || undefined
    });
  }

  public async captureSelfie(options?: {
    width?: number;
    height?: number;
    filter?: string;
  }): Promise<PhotoCapture | null> {
    return this.capture.captureSelfie({
      ...(options || {}),
      spotId: this.space.getCurrentSpotId() || undefined,
      routeId: this.space.getActiveRoute()?.id || undefined
    });
  }

  public async captureGroupPhoto(memberIds: string[], options?: {
    width?: number;
    height?: number;
  }): Promise<PhotoCapture | null> {
    return this.capture.captureGroupPhoto(memberIds, {
      ...(options || {}),
      spotId: this.space.getCurrentSpotId() || undefined,
      routeId: this.space.getActiveRoute()?.id || undefined
    });
  }

  public getPhotoHistory(limit?: number): PhotoCapture[] {
    return this.capture.getPhotoHistory(limit);
  }

  public getPhotoById(photoId: string): PhotoCapture | undefined {
    return this.capture.getPhotoById(photoId);
  }

  public deletePhoto(photoId: string): boolean {
    return this.capture.deletePhoto(photoId);
  }

  public getAvailableFilters(): string[] {
    return this.capture.getAvailableFilters();
  }

  public async generateSouvenirCard(
    photoId: string,
    options?: {
      templateId?: string;
      title?: { default: string; translations?: Partial<Record<LanguageCode, string>> };
      subtitle?: { default: string; translations?: Partial<Record<LanguageCode, string>> };
      decoration?: { frameColor?: string; stickers?: unknown[]; textOverlays?: unknown[] };
      includeQR?: boolean;
    }
  ): Promise<SouvenirCard | null> {
    return this.capture.generateSouvenirCard(photoId, options);
  }

  public getSouvenirCards(limit?: number): SouvenirCard[] {
    return this.capture.getSouvenirCards(limit);
  }

  public getSouvenirCardById(cardId: string): SouvenirCard | undefined {
    return this.capture.getSouvenirCardById(cardId);
  }

  public async share(options: ShareOptions): Promise<boolean> {
    return this.capture.share(options);
  }

  public async sharePhoto(
    photoId: string,
    options: Omit<ShareOptions, 'imageUrl'>
  ): Promise<boolean> {
    return this.capture.sharePhoto(photoId, options);
  }

  public async shareSouvenir(
    cardId: string,
    options: Omit<ShareOptions, 'imageUrl' | 'shareUrl'>
  ): Promise<boolean> {
    return this.capture.shareSouvenir(cardId, options);
  }

  public getAnalytics(): AnalyticsData | null {
    return this.analytics.getCurrentSession();
  }

  public getSessionId(): string | null {
    return this.analytics.getSessionId();
  }

  public getTotalDuration(): number {
    return this.analytics.getTotalVisitDuration();
  }

  public getSpotVisitDuration(spotId: string): number {
    return this.analytics.getSpotVisitDuration(spotId);
  }

  public getHotspotClickCount(hotspotId: string): number {
    return this.analytics.getHotspotClickCount(hotspotId);
  }

  public getTotalHotspotInteractions(): number {
    return this.analytics.getTotalHotspotInteractions();
  }

  public getRouteProgress(routeId: string): RouteProgressRecord | null {
    return this.analytics.getRouteProgress(routeId);
  }

  public getRouteCompletionPercentage(routeId: string): number {
    return this.analytics.getRouteCompletionPercentage(routeId);
  }

  public getCompletedRoutesCount(): number {
    return this.analytics.getCompletedRoutesCount();
  }

  public getQNACorrectRate(): number {
    return this.analytics.getQNACorrectRate();
  }

  public getCheckpointCount(routeId?: string): number {
    return this.analytics.getCheckpointCount(routeId);
  }

  public getSpotVisitSummary(): SpotVisitRecord[] {
    return this.analytics.getSpotVisitSummary() as SpotVisitRecord[];
  }

  public getMostVisitedSpot(): { spotId: string; duration: number } | null {
    return this.analytics.getMostVisitedSpot();
  }

  public getMostInteractedHotspot(): { hotspotId: string; count: number } | null {
    return this.analytics.getMostInteractedHotspot();
  }

  public getPhotosTaken(): number {
    return this.analytics.getPhotosTaken();
  }

  public getSharesCount(): number {
    return this.analytics.getSharesCount();
  }

  public getCollectiblesCount(): number {
    return this.analytics.getCollectiblesCount();
  }

  public submitSatisfaction(
    survey: Omit<SatisfactionSurvey, 'submittedAt'>
  ): SatisfactionSurvey {
    return this.analytics.submitSatisfaction(survey);
  }

  public setAnalyticsFlushCallback(
    callback: (data: AnalyticsData) => Promise<void>
  ): void {
    this.analytics.setFlushCallback(callback);
  }

  public async flushAnalytics(): Promise<boolean> {
    return this.analytics.flushSession();
  }

  public getTheme(): ThemeConfig {
    return this.config.getTheme();
  }

  public updateTheme(theme: Partial<ThemeConfig>): void {
    this.config.updateTheme(theme);
  }

  public setThemeType(type: ThemeType): void {
    this.config.setThemeType(type);
  }

  public setPrimaryColor(color: string): void {
    this.config.setPrimaryColor(color);
  }

  public getAccessibility(): AccessibilityConfig {
    return this.config.getAccessibility();
  }

  public updateAccessibility(config: Partial<AccessibilityConfig>): void {
    this.config.updateAccessibility(config);
  }

  public enableHighContrastMode(enabled: boolean): void {
    this.config.enableHighContrastMode(enabled);
  }

  public enableVoiceControl(enabled: boolean): void {
    this.config.enableVoiceControl(enabled);
  }

  public getTicketInfo(): TicketInfo {
    return this.config.getTicketInfo();
  }

  public updateTicketInfo(info: Partial<TicketInfo>): void {
    this.config.updateTicketInfo(info);
  }

  public enableTicketBooking(enabled: boolean): void {
    this.config.enableTicketBooking(enabled);
  }

  public setBookingUrl(url: string): void {
    this.config.setBookingUrl(url);
  }

  public getOfflineCacheConfig(): OfflineCacheConfig {
    return this.config.getOfflineCacheConfig();
  }

  public updateOfflineCacheConfig(config: Partial<OfflineCacheConfig>): void {
    this.config.updateOfflineCacheConfig(config);
  }

  public enableOfflineCache(enabled: boolean): void {
    this.config.enableOfflineCache(enabled);
  }

  public async cacheResource(
    key: string,
    url: string,
    priority: CachePriority = 'medium'
  ): Promise<boolean> {
    return this.config.cacheResource(key, url, priority);
  }

  public async cacheMultipleResources(
    resources: Array<{ key: string; url: string; priority?: CachePriority }>
  ): Promise<number> {
    return this.config.cacheMultipleResources(resources);
  }

  public getCachedResource(key: string): CachedItem | undefined {
    return this.config.getCachedResource(key);
  }

  public isResourceCached(key: string): boolean {
    return this.config.isResourceCached(key);
  }

  public removeCachedResource(key: string): boolean {
    return this.config.removeCachedResource(key);
  }

  public getCacheStats(): CacheStats {
    return this.config.getCacheStats();
  }

  public async clearAllCache(): Promise<void> {
    await this.config.clearAllCache();
  }

  public setCustomConfig<T>(key: string, value: T): void {
    this.config.setCustomConfig(key, value);
  }

  public getCustomConfig<T>(key: string, defaultValue?: T): T | undefined {
    return this.config.getCustomConfig(key, defaultValue);
  }

  public getAllConfigs(): ReturnType<ConfigManager['getAllConfigs']> {
    return this.config.getAllConfigs();
  }

  public destroy(): void {
    if (this.destroyed) return;

    try {
      this.space.destroy();
      this.avatar.destroy();
      this.media.destroy();
      this.interaction.destroy();
      this.multiplayer.destroy();
      this.capture.destroy();
      this.analytics.destroy();
      this.config.destroy();
    } finally {
      this.emitter.removeAllListeners();
      this.container = null;
      this.destroyed = true;
      this.initialized = false;
    }
  }
}
