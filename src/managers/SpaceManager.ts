import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  ScenicSpaceConfig,
  PanoramicSpot,
  TourRoute,
  RoutePoint,
  RouteStatus,
  NavigationOptions,
  Vector3
} from '../types';

export class SpaceManager extends BaseManager {
  private scenicSpace: ScenicSpaceConfig | null = null;
  private currentSpotId: string | null = null;
  private activeRouteId: string | null = null;
  private routeStatus: RouteStatus = 'not_started';
  private currentRoutePointIndex: number = -1;
  private routeProgress: Map<string, RouteStatus> = new Map();
  private spotVisitTimestamps: Map<string, number> = new Map();
  private panoramaCache: Map<string, PanoramicSpot> = new Map();

  constructor(emitter: EventEmitter) {
    super(emitter);
  }

  public async initialize(scenicSpace?: ScenicSpaceConfig): Promise<void> {
    if (this.destroyed) {
      throw this.createError('SPACE_DESTROYED', '空间管理器已销毁');
    }

    if (scenicSpace) {
      await this.loadScenicSpace(scenicSpace);
    }

    this.initialized = true;
  }

  public async loadScenicSpace(space: ScenicSpaceConfig): Promise<ScenicSpaceConfig> {
    try {
      this.scenicSpace = space;
      this.panoramaCache.clear();
      space.panoramicSpots.forEach(spot => {
        this.panoramaCache.set(spot.id, spot);
      });

      this.emit('space:loaded', space);
      return space;
    } catch (error) {
      const sdkError = this.createError(
        'SPACE_LOAD_FAILED',
        '加载景点空间失败',
        error
      );
      this.emit('space:error', sdkError);
      this.emit('error', sdkError);
      throw sdkError;
    }
  }

  public async loadScenicSpaceFromUrl(url: string): Promise<ScenicSpaceConfig> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json() as ScenicSpaceConfig;
      return this.loadScenicSpace(data);
    } catch (error) {
      const sdkError = this.createError(
        'SPACE_FETCH_FAILED',
        '从URL获取景点空间数据失败',
        error
      );
      this.emit('space:error', sdkError);
      this.emit('error', sdkError);
      throw sdkError;
    }
  }

  public getScenicSpace(): ScenicSpaceConfig | null {
    return this.scenicSpace;
  }

  public getAllSpots(): PanoramicSpot[] {
    if (!this.scenicSpace) return [];
    return this.scenicSpace.panoramicSpots;
  }

  public getSpotById(spotId: string): PanoramicSpot | undefined {
    return this.panoramaCache.get(spotId);
  }

  public getCurrentSpot(): PanoramicSpot | null {
    if (!this.currentSpotId) return null;
    return this.panoramaCache.get(this.currentSpotId) || null;
  }

  public getCurrentSpotId(): string | null {
    return this.currentSpotId;
  }

  public async navigateToSpot(
    spotId: string,
    options: NavigationOptions = {}
  ): Promise<PanoramicSpot> {
    const targetSpot = this.panoramaCache.get(spotId);
    if (!targetSpot) {
      const error = this.createError(
        'SPOT_NOT_FOUND',
        `未找到全景点位: ${spotId}`
      );
      this.emit('error', error);
      throw error;
    }

    const oldSpot = this.getCurrentSpot();
    const { animated = true, duration = 1000, easing = 'ease-in-out', onProgress } = options;

    if (animated && duration > 0) {
      const startTime = Date.now();
      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        let easedProgress = progress;
        switch (easing) {
          case 'ease-in':
            easedProgress = progress * progress;
            break;
          case 'ease-out':
            easedProgress = 1 - (1 - progress) * (1 - progress);
            break;
          case 'ease-in-out':
            easedProgress = progress < 0.5
              ? 2 * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 2) / 2;
            break;
        }
        onProgress?.(easedProgress);
        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };
      animate();
      await new Promise(resolve => setTimeout(resolve, duration));
    }

    if (this.currentSpotId) {
      const leftAt = Date.now();
      this.spotVisitTimestamps.set(`${this.currentSpotId}_left`, leftAt);
    }

    this.currentSpotId = spotId;
    this.spotVisitTimestamps.set(spotId, Date.now());

    this.emit('spot:changed', targetSpot, oldSpot ?? undefined);

    if (this.activeRouteId && this.routeStatus === 'in_progress') {
      await this.checkRouteProgress(spotId);
    }

    return targetSpot;
  }

  public getAllRoutes(): TourRoute[] {
    return this.scenicSpace?.routes || [];
  }

  public getRouteById(routeId: string): TourRoute | undefined {
    return this.scenicSpace?.routes?.find(r => r.id === routeId);
  }

  public getActiveRoute(): TourRoute | null {
    if (!this.activeRouteId) return null;
    return this.getRouteById(this.activeRouteId) || null;
  }

  public getCurrentRoutePointIndex(): number {
    return this.currentRoutePointIndex;
  }

  public getRouteStatus(routeId?: string): RouteStatus {
    if (routeId) {
      return this.routeProgress.get(routeId) || 'not_started';
    }
    return this.routeStatus;
  }

  public async startRoute(routeId: string): Promise<TourRoute> {
    const route = this.getRouteById(routeId);
    if (!route) {
      const error = this.createError('ROUTE_NOT_FOUND', `未找到路线: ${routeId}`);
      this.emit('error', error);
      throw error;
    }

    this.activeRouteId = routeId;
    this.routeStatus = 'in_progress';
    this.currentRoutePointIndex = -1;
    this.routeProgress.set(routeId, 'in_progress');

    this.emit('route:started', route);

    if (route.points.length > 0) {
      const firstPoint = route.points[0];
      await this.navigateToSpot(firstPoint.spotId);
    }

    return route;
  }

  public pauseRoute(): void {
    if (this.activeRouteId && this.routeStatus === 'in_progress') {
      this.routeStatus = 'paused';
      this.routeProgress.set(this.activeRouteId, 'paused');
    }
  }

  public resumeRoute(): void {
    if (this.activeRouteId && this.routeStatus === 'paused') {
      this.routeStatus = 'in_progress';
      this.routeProgress.set(this.activeRouteId, 'in_progress');
    }
  }

  public async completeRoute(): Promise<void> {
    if (!this.activeRouteId) return;

    const route = this.getRouteById(this.activeRouteId);
    if (route) {
      this.routeStatus = 'completed';
      this.routeProgress.set(this.activeRouteId, 'completed');
      this.emit('route:completed', route);
    }

    this.activeRouteId = null;
    this.currentRoutePointIndex = -1;
  }

  public exitRoute(): void {
    this.activeRouteId = null;
    this.currentRoutePointIndex = -1;
    this.routeStatus = 'not_started';
  }

  public async goToNextRoutePoint(options: NavigationOptions = {}): Promise<RoutePoint | null> {
    if (!this.activeRouteId || this.routeStatus !== 'in_progress') {
      return null;
    }

    const route = this.getRouteById(this.activeRouteId);
    if (!route) return null;

    const nextIndex = this.currentRoutePointIndex + 1;
    if (nextIndex >= route.points.length) {
      await this.completeRoute();
      return null;
    }

    const nextPoint = route.points[nextIndex];
    await this.navigateToSpot(nextPoint.spotId, options);

    return nextPoint;
  }

  public async goToRoutePoint(
    pointIndex: number,
    options: NavigationOptions = {}
  ): Promise<RoutePoint | null> {
    if (!this.activeRouteId) return null;

    const route = this.getRouteById(this.activeRouteId);
    if (!route || pointIndex < 0 || pointIndex >= route.points.length) {
      return null;
    }

    const point = route.points[pointIndex];
    await this.navigateToSpot(point.spotId, options);

    return point;
  }

  private async checkRouteProgress(spotId: string): Promise<void> {
    if (!this.activeRouteId) return;

    const route = this.getRouteById(this.activeRouteId);
    if (!route) return;

    const pointIndex = route.points.findIndex(p => p.spotId === spotId);
    if (pointIndex === -1) return;

    if (pointIndex >= this.currentRoutePointIndex) {
      this.currentRoutePointIndex = pointIndex;
      this.emit('route:point:reached', route, pointIndex);

      const isLastPoint = pointIndex === route.points.length - 1;
      const isCheckpoint = route.points[pointIndex].checkpointRequired !== false;
      
      if (isCheckpoint) {
        this.emit('checkpoint:checked', spotId, route.id);
      }

      if (isLastPoint) {
        await this.completeRoute();
      }
    }
  }

  public findNearestSpot(position: Vector3): PanoramicSpot | null {
    const spots = this.getAllSpots();
    if (spots.length === 0) return null;

    let nearest: PanoramicSpot | null = null;
    let minDistance = Infinity;

    for (const spot of spots) {
      const dx = spot.position.x - position.x;
      const dy = spot.position.y - position.y;
      const dz = spot.position.z - position.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (distance < minDistance) {
        minDistance = distance;
        nearest = spot;
      }
    }

    return nearest;
  }

  public getSpotVisitDuration(spotId: string): number {
    const arrivedAt = this.spotVisitTimestamps.get(spotId);
    if (!arrivedAt) return 0;

    const leftAt = this.spotVisitTimestamps.get(`${spotId}_left`) || Date.now();
    return leftAt - arrivedAt;
  }

  public destroy(): void {
    super.destroy();
    this.scenicSpace = null;
    this.panoramaCache.clear();
    this.spotVisitTimestamps.clear();
    this.routeProgress.clear();
    this.currentSpotId = null;
    this.activeRouteId = null;
    this.currentRoutePointIndex = -1;
    this.routeStatus = 'not_started';
  }
}
