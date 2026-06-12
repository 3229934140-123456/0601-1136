import EventEmitter from 'eventemitter3';
import type { SDKEventMap, SDKEventType, EventCallback, SDKError } from '../types';

export abstract class BaseManager {
  protected emitter: EventEmitter;
  protected initialized: boolean = false;
  protected destroyed: boolean = false;

  constructor(emitter: EventEmitter) {
    this.emitter = emitter;
  }

  protected emit<K extends SDKEventType>(
    event: K,
    ...args: SDKEventMap[K]
  ): boolean {
    return this.emitter.emit(event, ...args);
  }

  public on<K extends SDKEventType>(
    event: K,
    callback: EventCallback<K>
  ): this {
    this.emitter.on(event, callback as EventEmitter.EventListener<string, unknown>);
    return this;
  }

  public off<K extends SDKEventType>(
    event: K,
    callback?: EventCallback<K>
  ): this {
    if (callback) {
      this.emitter.off(event, callback as EventEmitter.EventListener<string, unknown>);
    } else {
      this.emitter.removeAllListeners(event);
    }
    return this;
  }

  public once<K extends SDKEventType>(
    event: K,
    callback: EventCallback<K>
  ): this {
    this.emitter.once(event, callback as EventEmitter.EventListener<string, unknown>);
    return this;
  }

  protected createError(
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

  public isInitialized(): boolean {
    return this.initialized && !this.destroyed;
  }

  public isDestroyed(): boolean {
    return this.destroyed;
  }

  public abstract initialize(...args: unknown[]): Promise<void> | void;

  public destroy(): void {
    this.destroyed = true;
    this.initialized = false;
  }
}
