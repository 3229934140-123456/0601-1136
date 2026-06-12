import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  AvatarConfig,
  AvatarState,
  AvatarExpression,
  Vector3,
  Quaternion,
  NavigationOptions
} from '../types';

export class AvatarManager extends BaseManager {
  private avatarConfig: AvatarConfig | null = null;
  private avatarState: AvatarState;
  private animationFrameId: number | null = null;
  private followingInterval: number | null = null;
  private targetPosition: Vector3 | null = null;
  private targetRotation: Quaternion | null = null;
  private moveStartTime: number = 0;
  private moveDuration: number = 0;
  private onMoveProgress: ((progress: number) => void) | null = null;

  constructor(emitter: EventEmitter) {
    super(emitter);
    this.avatarState = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      expression: 'neutral',
      isMoving: false,
      currentSpotId: null,
      followingUserId: null
    };
  }

  public async initialize(config?: AvatarConfig): Promise<void> {
    if (this.destroyed) {
      throw this.createError('AVATAR_DESTROYED', '化身管理器已销毁');
    }

    if (config) {
      this.setAvatarConfig(config);
    }

    this.initialized = true;
  }

  public setAvatarConfig(config: AvatarConfig): void {
    this.avatarConfig = { ...config };
  }

  public getAvatarConfig(): AvatarConfig | null {
    return this.avatarConfig;
  }

  public getAvatarState(): AvatarState {
    return { ...this.avatarState };
  }

  public getPosition(): Vector3 {
    return { ...this.avatarState.position };
  }

  public getRotation(): Quaternion {
    return { ...this.avatarState.rotation };
  }

  public getExpression(): AvatarExpression {
    return this.avatarState.expression;
  }

  public isMoving(): boolean {
    return this.avatarState.isMoving;
  }

  public getFollowingUserId(): string | null {
    return this.avatarState.followingUserId;
  }

  public getCurrentSpotId(): string | null {
    return this.avatarState.currentSpotId;
  }

  public setPosition(position: Vector3): void {
    const oldPosition = this.avatarState.position;
    const oldRotation = this.avatarState.rotation;
    
    this.avatarState.position = { ...position };
    
    if (
      oldPosition.x !== position.x ||
      oldPosition.y !== position.y ||
      oldPosition.z !== position.z
    ) {
      this.emit('avatar:moved', { ...position }, { ...oldRotation });
    }
  }

  public setRotation(rotation: Quaternion): void {
    this.avatarState.rotation = { ...rotation };
    this.emit('avatar:moved', { ...this.avatarState.position }, { ...rotation });
  }

  public setYaw(yaw: number): void {
    const q = this.quaternionFromYawPitchRoll(yaw, 0, 0);
    this.setRotation(q);
  }

  public lookAt(target: Vector3): void {
    const position = this.avatarState.position;
    const dx = target.x - position.x;
    const dy = target.y - position.y;
    const dz = target.z - position.z;

    const yaw = Math.atan2(dx, dz);
    const distanceXZ = Math.sqrt(dx * dx + dz * dz);
    const pitch = Math.atan2(-dy, distanceXZ);

    const q = this.quaternionFromYawPitchRoll(yaw, pitch, 0);
    this.setRotation(q);
  }

  public async moveTo(
    target: Vector3,
    options: NavigationOptions = {}
  ): Promise<void> {
    const { animated = true, duration = 1000, easing = 'ease-in-out', onProgress } = options;

    if (animated && duration > 0) {
      await this.animateMove(target, duration, easing, onProgress);
    } else {
      this.setPosition(target);
    }
  }

  private async animateMove(
    target: Vector3,
    duration: number,
    easing: string,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    this.cancelMoveAnimation();

    const startPosition = { ...this.avatarState.position };
    this.targetPosition = { ...target };
    this.moveStartTime = Date.now();
    this.moveDuration = duration;
    this.onMoveProgress = onProgress || null;
    this.avatarState.isMoving = true;

    return new Promise((resolve) => {
      const animate = () => {
        if (this.destroyed) {
          resolve();
          return;
        }

        const elapsed = Date.now() - this.moveStartTime;
        const progress = Math.min(elapsed / this.moveDuration, 1);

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

        const newPosition: Vector3 = {
          x: startPosition.x + (this.targetPosition!.x - startPosition.x) * easedProgress,
          y: startPosition.y + (this.targetPosition!.y - startPosition.y) * easedProgress,
          z: startPosition.z + (this.targetPosition!.z - startPosition.z) * easedProgress
        };

        this.avatarState.position = newPosition;
        this.onMoveProgress?.(easedProgress);
        this.emit('avatar:moved', { ...newPosition }, { ...this.avatarState.rotation });

        if (progress < 1) {
          this.animationFrameId = requestAnimationFrame(animate);
        } else {
          this.avatarState.isMoving = false;
          this.animationFrameId = null;
          this.targetPosition = null;
          resolve();
        }
      };

      this.animationFrameId = requestAnimationFrame(animate);
    });
  }

  private cancelMoveAnimation(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
      this.avatarState.isMoving = false;
    }
  }

  public setExpression(expression: AvatarExpression): void {
    if (this.avatarState.expression !== expression) {
      this.avatarState.expression = expression;
      this.emit('avatar:expression:changed', expression);
    }
  }

  public triggerExpression(expression: AvatarExpression, duration: number = 3000): void {
    const previousExpression = this.avatarState.expression;
    this.setExpression(expression);

    if (duration > 0) {
      setTimeout(() => {
        if (!this.destroyed && this.avatarState.expression === expression) {
          this.setExpression(previousExpression);
        }
      }, duration);
    }
  }

  public setCurrentSpotId(spotId: string | null): void {
    this.avatarState.currentSpotId = spotId;
  }

  public startFollowing(
    targetUserId: string,
    options: {
      intervalMs?: number;
      distanceOffset?: Vector3;
      lookAtTarget?: boolean;
    } = {}
  ): void {
    this.stopFollowing();

    const { intervalMs = 100, distanceOffset = { x: 0, y: 0, z: -2 }, lookAtTarget = true } = options;

    this.avatarState.followingUserId = targetUserId;
    this.emit('avatar:follow:started', targetUserId);

    this.followingInterval = window.setInterval(() => {
      if (this.destroyed || this.avatarState.followingUserId !== targetUserId) {
        return;
      }
    }, intervalMs);

    if (lookAtTarget) {
    }
  }

  public stopFollowing(): void {
    if (this.followingInterval !== null) {
      clearInterval(this.followingInterval);
      this.followingInterval = null;
    }

    if (this.avatarState.followingUserId !== null) {
      const previousTarget = this.avatarState.followingUserId;
      this.avatarState.followingUserId = null;
      this.emit('avatar:follow:stopped');
      void previousTarget;
    }
  }

  public isFollowing(): boolean {
    return this.avatarState.followingUserId !== null;
  }

  private quaternionFromYawPitchRoll(yaw: number, pitch: number, roll: number): Quaternion {
    const c1 = Math.cos(yaw / 2);
    const s1 = Math.sin(yaw / 2);
    const c2 = Math.cos(pitch / 2);
    const s2 = Math.sin(pitch / 2);
    const c3 = Math.cos(roll / 2);
    const s3 = Math.sin(roll / 2);

    return {
      x: s1 * s2 * c3 + c1 * c2 * s3,
      y: s1 * c2 * c3 + c1 * s2 * s3,
      z: c1 * s2 * c3 - s1 * c2 * s3,
      w: c1 * c2 * c3 - s1 * s2 * s3
    };
  }

  private quaternionToEuler(q: Quaternion): { yaw: number; pitch: number; roll: number } {
    const sinr = 2 * (q.w * q.x + q.y * q.z);
    const cosr = 1 - 2 * (q.x * q.x + q.y * q.y);
    const roll = Math.atan2(sinr, cosr);

    const sinp = 2 * (q.w * q.y - q.z * q.x);
    let pitch: number;
    if (Math.abs(sinp) >= 1) {
      pitch = (Math.PI / 2) * Math.sign(sinp);
    } else {
      pitch = Math.asin(sinp);
    }

    const siny = 2 * (q.w * q.z + q.x * q.y);
    const cosy = 1 - 2 * (q.y * q.y + q.z * q.z);
    const yaw = Math.atan2(siny, cosy);

    return { yaw, pitch, roll };
  }

  public destroy(): void {
    super.destroy();
    this.cancelMoveAnimation();
    this.stopFollowing();
    this.avatarConfig = null;
    this.avatarState = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      expression: 'neutral',
      isMoving: false,
      currentSpotId: null,
      followingUserId: null
    };
  }
}
