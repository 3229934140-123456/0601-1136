import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  ThemeConfig,
  ThemeType,
  LanguageCode,
  AccessibilityConfig,
  TicketInfo,
  OfflineCacheConfig,
  CachePriority,
  CachedItem,
  CacheStats
} from '../types';

export class ConfigManager extends BaseManager {
  private currentLanguage: LanguageCode = 'zh-CN';
  private theme: ThemeConfig;
  private accessibility: AccessibilityConfig;
  private ticketInfo: TicketInfo;
  private offlineCacheConfig: OfflineCacheConfig;
  private customConfigs: Map<string, unknown> = new Map();
  private cachedItems: Map<string, CachedItem> = new Map();
  private maxCacheSize: number = 500 * 1024 * 1024;
  private configChangeListeners: Map<string, ((value: unknown) => void)[]> = new Map();

  constructor(emitter: EventEmitter) {
    super(emitter);

    this.theme = {
      type: 'light',
      primaryColor: '#6366f1',
      secondaryColor: '#8b5cf6',
      accentColor: '#06b6d4',
      backgroundColor: '#ffffff',
      textColor: '#1f2937',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      borderRadius: 8
    };

    this.accessibility = {
      enabled: true,
      screenReaderSupport: true,
      highContrastMode: false,
      fontSizeAdjustment: true,
      audioDescriptions: true,
      simplifiedNavigation: false,
      voiceControl: false,
      keyboardShortcuts: {
        toggleMenu: 'Escape',
        navigateNext: 'ArrowRight',
        navigatePrev: 'ArrowLeft',
        takePhoto: 'Space',
        playPause: 'P'
      }
    };

    this.ticketInfo = {
      enabled: false
    };

    this.offlineCacheConfig = {
      enabled: false,
      autoCacheOnEnter: false,
      maxCacheSize: 500 * 1024 * 1024,
      cacheStrategy: 'lazy',
      cacheExpiryHours: 72
    };
  }

  public async initialize(options: {
    language?: LanguageCode;
    theme?: Partial<ThemeConfig>;
    accessibility?: Partial<AccessibilityConfig>;
    ticketInfo?: Partial<TicketInfo>;
    offlineCache?: Partial<OfflineCacheConfig>;
  } = {}): Promise<void> {
    if (this.destroyed) {
      throw this.createError('CONFIG_DESTROYED', '配置管理器已销毁');
    }

    if (options.language) {
      this.setLanguage(options.language);
    }
    if (options.theme) {
      this.updateTheme(options.theme);
    }
    if (options.accessibility) {
      this.updateAccessibility(options.accessibility);
    }
    if (options.ticketInfo) {
      this.updateTicketInfo(options.ticketInfo);
    }
    if (options.offlineCache) {
      this.updateOfflineCacheConfig(options.offlineCache);
    }

    this.loadSavedConfigs();
    this.initialized = true;
  }

  private loadSavedConfigs(): void {
    try {
      const saved = localStorage.getItem('metaverse-tour-config');
      if (saved) {
        const configs = JSON.parse(saved);
        if (configs.language) this.currentLanguage = configs.language;
        if (configs.theme) this.theme = { ...this.theme, ...configs.theme };
        if (configs.accessibility) this.accessibility = { ...this.accessibility, ...configs.accessibility };
      }
    } catch {
    }
  }

  private saveConfigs(): void {
    try {
      localStorage.setItem('metaverse-tour-config', JSON.stringify({
        language: this.currentLanguage,
        theme: this.theme,
        accessibility: this.accessibility
      }));
    } catch {
    }
  }

  public getLanguage(): LanguageCode {
    return this.currentLanguage;
  }

  public setLanguage(language: LanguageCode): void {
    const oldLanguage = this.currentLanguage;
    this.currentLanguage = language;
    if (oldLanguage !== language) {
      this.emit('language:changed', language);
      this.notifyConfigChange('language', language);
      this.saveConfigs();
    }
  }

  public getSupportedLanguages(): LanguageCode[] {
    return ['zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'fr-FR', 'de-DE', 'es-ES'];
  }

  public getLanguageName(code: LanguageCode): string {
    const names: Record<LanguageCode, string> = {
      'zh-CN': '简体中文',
      'en-US': 'English',
      'ja-JP': '日本語',
      'ko-KR': '한국어',
      'fr-FR': 'Français',
      'de-DE': 'Deutsch',
      'es-ES': 'Español'
    };
    return names[code] || code;
  }

  public getTheme(): ThemeConfig {
    return { ...this.theme };
  }

  public updateTheme(theme: Partial<ThemeConfig>): void {
    this.theme = { ...this.theme, ...theme };
    this.applyThemeStyles();
    this.emit('theme:changed', { ...this.theme });
    this.notifyConfigChange('theme', this.theme);
    this.saveConfigs();
  }

  public setThemeType(type: ThemeType): void {
    this.updateTheme({ type });
  }

  public setPrimaryColor(color: string): void {
    this.updateTheme({ primaryColor: color });
  }

  public setBackgroundColor(color: string): void {
    this.updateTheme({ backgroundColor: color });
  }

  public setTextColor(color: string): void {
    this.updateTheme({ textColor: color });
  }

  public setCustomStyles(styles: Record<string, unknown>): void {
    this.updateTheme({ customStyles: styles });
  }

  private applyThemeStyles(): void {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    const styleProperties: Record<string, string | number | undefined> = {
      '--mt-primary-color': this.theme.primaryColor,
      '--mt-secondary-color': this.theme.secondaryColor,
      '--mt-accent-color': this.theme.accentColor,
      '--mt-background-color': this.theme.backgroundColor,
      '--mt-text-color': this.theme.textColor,
      '--mt-font-family': this.theme.fontFamily,
      '--mt-border-radius': this.theme.borderRadius !== undefined ? `${this.theme.borderRadius}px` : undefined
    };

    for (const [key, value] of Object.entries(styleProperties)) {
      if (value !== undefined) {
        root.style.setProperty(key, String(value));
      }
    }

    if (this.theme.type === 'dark') {
      root.style.setProperty('--mt-background-color', '#0f172a');
      root.style.setProperty('--mt-text-color', '#f1f5f9');
    }
  }

  public getAccessibility(): AccessibilityConfig {
    return { ...this.accessibility };
  }

  public updateAccessibility(config: Partial<AccessibilityConfig>): void {
    this.accessibility = { ...this.accessibility, ...config };
    this.applyAccessibilitySettings();
    this.notifyConfigChange('accessibility', this.accessibility);
    this.saveConfigs();
  }

  public enableHighContrastMode(enabled: boolean): void {
    this.updateAccessibility({ highContrastMode: enabled });
  }

  public enableVoiceControl(enabled: boolean): void {
    this.updateAccessibility({ voiceControl: enabled });
  }

  public enableSimplifiedNavigation(enabled: boolean): void {
    this.updateAccessibility({ simplifiedNavigation: enabled });
  }

  public setKeyboardShortcut(action: string, key: string): void {
    if (!this.accessibility.keyboardShortcuts) {
      this.accessibility.keyboardShortcuts = {};
    }
    this.accessibility.keyboardShortcuts[action] = key;
    this.updateAccessibility({ keyboardShortcuts: this.accessibility.keyboardShortcuts });
  }

  private applyAccessibilitySettings(): void {
    if (typeof document === 'undefined') return;

    if (this.accessibility.highContrastMode) {
      document.body.classList.add('mt-high-contrast');
    } else {
      document.body.classList.remove('mt-high-contrast');
    }

    if (this.accessibility.simplifiedNavigation) {
      document.body.classList.add('mt-simplified-nav');
    } else {
      document.body.classList.remove('mt-simplified-nav');
    }
  }

  public getTicketInfo(): TicketInfo {
    return { ...this.ticketInfo };
  }

  public updateTicketInfo(info: Partial<TicketInfo>): void {
    this.ticketInfo = { ...this.ticketInfo, ...info };
    this.notifyConfigChange('ticketInfo', this.ticketInfo);
  }

  public enableTicketBooking(enabled: boolean): void {
    this.updateTicketInfo({ enabled });
  }

  public setBookingUrl(url: string): void {
    this.updateTicketInfo({ bookingUrl: url });
  }

  public getOfflineCacheConfig(): OfflineCacheConfig {
    return { ...this.offlineCacheConfig };
  }

  public updateOfflineCacheConfig(config: Partial<OfflineCacheConfig>): void {
    this.offlineCacheConfig = { ...this.offlineCacheConfig, ...config };
    if (config.maxCacheSize) {
      this.maxCacheSize = config.maxCacheSize;
      this.enforceCacheLimits();
    }
    this.notifyConfigChange('offlineCache', this.offlineCacheConfig);
  }

  public enableOfflineCache(enabled: boolean): void {
    this.updateOfflineCacheConfig({ enabled });
  }

  public setCacheStrategy(strategy: OfflineCacheConfig['cacheStrategy']): void {
    this.updateOfflineCacheConfig({ cacheStrategy: strategy });
  }

  public async cacheResource(
    key: string,
    url: string,
    priority: CachePriority = 'medium'
  ): Promise<boolean> {
    if (!this.offlineCacheConfig.enabled) return false;

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Network response not ok');

      const blob = await response.blob();
      const size = blob.size;

      if (this.getUsedCacheSize() + size > this.maxCacheSize) {
        await this.clearExpiredCache();
        if (this.getUsedCacheSize() + size > this.maxCacheSize) {
          await this.clearLowPriorityCache(size);
        }
      }

      const cachedItem: CachedItem = {
        key,
        url,
        size,
        cachedAt: Date.now(),
        expiresAt: this.offlineCacheConfig.cacheExpiryHours
          ? Date.now() + this.offlineCacheConfig.cacheExpiryHours * 60 * 60 * 1000
          : undefined,
        priority
      };

      this.cachedItems.set(key, cachedItem);
      this.emit('cache:progress', 100, 100, key);
      return true;
    } catch (error) {
      const sdkError = this.createError(
        'CACHE_FAILED',
        `缓存资源失败: ${key}`,
        error
      );
      this.emit('error', sdkError);
      return false;
    }
  }

  public async cacheMultipleResources(
    resources: Array<{ key: string; url: string; priority?: CachePriority }>
  ): Promise<number> {
    if (!this.offlineCacheConfig.enabled) return 0;

    let successful = 0;
    const total = resources.length;

    for (let i = 0; i < resources.length; i++) {
      const resource = resources[i];
      const result = await this.cacheResource(
        resource.key,
        resource.url,
        resource.priority || 'medium'
      );
      if (result) successful++;
      this.emit('cache:progress', i + 1, total, resource.key);
    }

    this.emit('cache:completed', successful, this.getUsedCacheSize());
    return successful;
  }

  public getCachedResource(key: string): CachedItem | undefined {
    const item = this.cachedItems.get(key);
    if (item && item.expiresAt && Date.now() > item.expiresAt) {
      this.cachedItems.delete(key);
      return undefined;
    }
    return item;
  }

  public isResourceCached(key: string): boolean {
    return this.getCachedResource(key) !== undefined;
  }

  public removeCachedResource(key: string): boolean {
    return this.cachedItems.delete(key);
  }

  public async clearExpiredCache(): Promise<number> {
    const now = Date.now();
    let cleared = 0;

    for (const [key, item] of this.cachedItems) {
      if (item.expiresAt && now > item.expiresAt) {
        this.cachedItems.delete(key);
        cleared++;
      }
    }

    return cleared;
  }

  private async clearLowPriorityCache(neededSpace: number): Promise<void> {
    const priorityOrder: CachePriority[] = ['low', 'medium', 'high'];
    const items = Array.from(this.cachedItems.values()).sort((a, b) => {
      const priorityDiff = priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority);
      if (priorityDiff !== 0) return priorityDiff;
      return a.cachedAt - b.cachedAt;
    });

    let freedSpace = 0;
    for (const item of items) {
      if (freedSpace >= neededSpace) break;
      this.cachedItems.delete(item.key);
      freedSpace += item.size;
    }
  }

  public enforceCacheLimits(): void {
    while (this.getUsedCacheSize() > this.maxCacheSize) {
      const priorityOrder: CachePriority[] = ['low', 'medium', 'high', 'critical'];
      const items = Array.from(this.cachedItems.values()).sort((a, b) => {
        const priorityDiff = priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority);
        if (priorityDiff !== 0) return priorityDiff;
        return a.cachedAt - b.cachedAt;
      });

      if (items.length === 0) break;
      this.cachedItems.delete(items[0].key);
    }
  }

  public getCacheStats(): CacheStats {
    const now = Date.now();
    let expiryItems = 0;

    for (const item of this.cachedItems.values()) {
      if (item.expiresAt && now > item.expiresAt) {
        expiryItems++;
      }
    }

    return {
      totalItems: this.cachedItems.size,
      totalSize: this.maxCacheSize,
      usedSize: this.getUsedCacheSize(),
      availableSize: this.maxCacheSize - this.getUsedCacheSize(),
      expiryItems
    };
  }

  public getUsedCacheSize(): number {
    let total = 0;
    for (const item of this.cachedItems.values()) {
      total += item.size;
    }
    return total;
  }

  public async clearAllCache(): Promise<void> {
    this.cachedItems.clear();
  }

  public setCustomConfig<T>(key: string, value: T): void {
    this.customConfigs.set(key, value);
    this.notifyConfigChange(key, value);
  }

  public getCustomConfig<T>(key: string, defaultValue?: T): T | undefined {
    return (this.customConfigs.get(key) as T) ?? defaultValue;
  }

  public removeCustomConfig(key: string): boolean {
    return this.customConfigs.delete(key);
  }

  public onConfigChange<T>(key: string, callback: (value: T) => void): void {
    if (!this.configChangeListeners.has(key)) {
      this.configChangeListeners.set(key, []);
    }
    this.configChangeListeners.get(key)!.push(callback as (v: unknown) => void);
  }

  public offConfigChange<T>(key: string, callback?: (value: T) => void): void {
    if (!callback) {
      this.configChangeListeners.delete(key);
      return;
    }
    const listeners = this.configChangeListeners.get(key);
    if (listeners) {
      const index = listeners.indexOf(callback as (v: unknown) => void);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  }

  private notifyConfigChange(key: string, value: unknown): void {
    const listeners = this.configChangeListeners.get(key);
    if (listeners) {
      for (const callback of listeners) {
        try {
          callback(value);
        } catch {
        }
      }
    }
  }

  public getAllConfigs(): {
    language: LanguageCode;
    theme: ThemeConfig;
    accessibility: AccessibilityConfig;
    ticketInfo: TicketInfo;
    offlineCache: OfflineCacheConfig;
    custom: Record<string, unknown>;
  } {
    return {
      language: this.currentLanguage,
      theme: this.getTheme(),
      accessibility: this.getAccessibility(),
      ticketInfo: this.getTicketInfo(),
      offlineCache: this.getOfflineCacheConfig(),
      custom: Object.fromEntries(this.customConfigs)
    };
  }

  public destroy(): void {
    super.destroy();
    this.configChangeListeners.clear();
    this.customConfigs.clear();
    this.cachedItems.clear();
  }
}
