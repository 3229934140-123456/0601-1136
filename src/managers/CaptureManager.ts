import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  PhotoCapture,
  CaptureMode,
  PhotoMetadata,
  SouvenirCard,
  CardDecoration,
  ShareOptions,
  MultilingualText
} from '../types';

export class CaptureManager extends BaseManager {
  private photoHistory: PhotoCapture[] = [];
  private souvenirCards: SouvenirCard[] = [];
  private maxPhotosStored: number = 100;
  private souvenirTemplates: Map<string, SouvenirTemplate> = new Map();
  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private activeFilters: string[] = [];

  constructor(emitter: EventEmitter) {
    super(emitter);
    this.registerDefaultTemplates();
  }

  public async initialize(container?: HTMLElement): Promise<void> {
    if (this.destroyed) {
      throw this.createError('CAPTURE_DESTROYED', '拍摄分享管理器已销毁');
    }

    if (container) {
      this.container = container;
    }

    try {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1920;
      this.canvas.height = 1080;
    } catch {
      this.canvas = null;
    }

    this.initialized = true;
  }

  private registerDefaultTemplates(): void {
    const defaultTemplate: SouvenirTemplate = {
      id: 'default',
      name: { default: '经典纪念卡' },
      frameColor: '#D4AF37',
      aspectRatio: '16:9',
      layout: 'centered'
    };
    this.souvenirTemplates.set('default', defaultTemplate);

    const polaroidTemplate: SouvenirTemplate = {
      id: 'polaroid',
      name: { default: '拍立得风格' },
      frameColor: '#FFFFFF',
      aspectRatio: '4:5',
      layout: 'polaroid'
    };
    this.souvenirTemplates.set('polaroid', polaroidTemplate);

    const vintageTemplate: SouvenirTemplate = {
      id: 'vintage',
      name: { default: '复古风格' },
      frameColor: '#8B4513',
      aspectRatio: '3:2',
      layout: 'vintage'
    };
    this.souvenirTemplates.set('vintage', vintageTemplate);
  }

  public async capturePhoto(
    options: {
      mode?: CaptureMode;
      source?: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement;
      width?: number;
      height?: number;
      spotId?: string;
      routeId?: string;
      metadata?: Partial<PhotoMetadata>;
      filter?: string;
    } = {}
  ): Promise<PhotoCapture | null> {
    const {
      mode = 'photo',
      source,
      width = 1920,
      height = 1080,
      spotId,
      routeId,
      metadata = {},
      filter
    } = options;

    try {
      let imageUrl: string;

      if (source) {
        imageUrl = await this.captureFromSource(source, width, height, filter);
      } else if (this.canvas) {
        const ctx = this.canvas.getContext('2d');
        if (ctx) {
          this.canvas.width = width;
          this.canvas.height = height;
          ctx.fillStyle = '#1a1a2e';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('元宇宙虚拟导览', width / 2, height / 2);
        }
        imageUrl = this.canvas.toDataURL('image/png');
      } else {
        imageUrl = this.createPlaceholderImage(width, height);
      }

      const photo: PhotoCapture = {
        id: this.generatePhotoId(),
        mode,
        imageUrl,
        thumbnailUrl: this.createThumbnail(imageUrl, 320, 180),
        width,
        height,
        spotId,
        routeId,
        capturedAt: Date.now(),
        metadata: {
          ...metadata,
          filter
        }
      };

      this.storePhoto(photo);
      this.emit('capture:photo:taken', photo);
      return photo;
    } catch (error) {
      const sdkError = this.createError(
        'CAPTURE_FAILED',
        '拍照失败',
        error
      );
      this.emit('error', sdkError);
      return null;
    }
  }

  public async captureSelfie(
    options: {
      width?: number;
      height?: number;
      spotId?: string;
      routeId?: string;
      metadata?: Partial<PhotoMetadata>;
      filter?: string;
    } = {}
  ): Promise<PhotoCapture | null> {
    return this.capturePhoto({
      ...options,
      mode: 'selfie'
    });
  }

  public async captureGroupPhoto(
    memberIds: string[],
    options: {
      width?: number;
      height?: number;
      spotId?: string;
      routeId?: string;
      metadata?: Partial<PhotoMetadata>;
    } = {}
  ): Promise<PhotoCapture | null> {
    return this.capturePhoto({
      ...options,
      mode: 'group',
      metadata: {
        ...options.metadata,
        membersInPhoto: memberIds
      }
    });
  }

  private async captureFromSource(
    source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement,
    width: number,
    height: number,
    filter?: string
  ): Promise<string> {
    if (!this.canvas) {
      throw new Error('Canvas不可用');
    }

    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas上下文不可用');
    }

    if (filter) {
      ctx.filter = this.getCanvasFilter(filter);
    }

    ctx.drawImage(source, 0, 0, width, height);
    return this.canvas.toDataURL('image/png');
  }

  private getCanvasFilter(filterName: string): string {
    const filters: Record<string, string> = {
      grayscale: 'grayscale(100%)',
      sepia: 'sepia(100%)',
      vintage: 'sepia(50%) contrast(110%) brightness(90%)',
      bright: 'brightness(130%)',
      warm: 'sepia(30%) saturate(140%)',
      cool: 'saturate(120%) hue-rotate(10deg)',
      blur: 'blur(2px)',
      contrast: 'contrast(150%)'
    };
    return filters[filterName] || 'none';
  }

  private createPlaceholderImage(width: number, height: number): string {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#667eea');
      gradient.addColorStop(1, '#764ba2');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
    return canvas.toDataURL('image/png');
  }

  private createThumbnail(sourceUrl: string, width: number, height: number): string {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, width, height);
      }
      return canvas.toDataURL('image/png');
    } catch {
      return sourceUrl;
    }
  }

  private storePhoto(photo: PhotoCapture): void {
    this.photoHistory.unshift(photo);
    if (this.photoHistory.length > this.maxPhotosStored) {
      this.photoHistory = this.photoHistory.slice(0, this.maxPhotosStored);
    }
  }

  public getPhotoHistory(limit?: number): PhotoCapture[] {
    return limit ? this.photoHistory.slice(0, limit) : [...this.photoHistory];
  }

  public getPhotoById(photoId: string): PhotoCapture | undefined {
    return this.photoHistory.find(p => p.id === photoId);
  }

  public deletePhoto(photoId: string): boolean {
    const index = this.photoHistory.findIndex(p => p.id === photoId);
    if (index !== -1) {
      this.photoHistory.splice(index, 1);
      return true;
    }
    return false;
  }

  public clearPhotoHistory(): void {
    this.photoHistory = [];
  }

  public getAvailableFilters(): string[] {
    return ['none', 'grayscale', 'sepia', 'vintage', 'bright', 'warm', 'cool', 'contrast'];
  }

  public setActiveFilters(filters: string[]): void {
    this.activeFilters = [...filters];
  }

  public getActiveFilters(): string[] {
    return [...this.activeFilters];
  }

  public registerSouvenirTemplate(template: SouvenirTemplate): void {
    this.souvenirTemplates.set(template.id, template);
  }

  public getSouvenirTemplates(): SouvenirTemplate[] {
    return Array.from(this.souvenirTemplates.values());
  }

  public getSouvenirTemplate(templateId: string): SouvenirTemplate | undefined {
    return this.souvenirTemplates.get(templateId);
  }

  public async generateSouvenirCard(
    photoId: string,
    options: {
      templateId?: string;
      title?: MultilingualText;
      subtitle?: MultilingualText;
      decoration?: CardDecoration;
      includeQR?: boolean;
      customContent?: string;
    } = {}
  ): Promise<SouvenirCard | null> {
    const photo = this.getPhotoById(photoId);
    if (!photo) {
      const error = this.createError(
        'PHOTO_NOT_FOUND',
        `未找到照片: ${photoId}`
      );
      this.emit('error', error);
      return null;
    }

    const {
      templateId = 'default',
      title = { default: '我的元宇宙之旅' },
      subtitle,
      decoration = {},
      includeQR = true
    } = options;

    const template = this.souvenirTemplates.get(templateId) || this.souvenirTemplates.get('default')!;
    const decorationWithTemplate: CardDecoration = {
      ...decoration,
      frameColor: decoration.frameColor || template.frameColor
    };

    try {
      const processedImageUrl = await this.applyTemplateToPhoto(photo, template, decorationWithTemplate);

      const card: SouvenirCard = {
        id: this.generateCardId(),
        templateId,
        title,
        subtitle,
        photo: { ...photo, imageUrl: processedImageUrl },
        decoration: decorationWithTemplate,
        generatedAt: Date.now(),
        shareUrl: this.generateShareUrl(cardId => `metaverse-tour://souvenir/${cardId}`),
        qrCodeUrl: includeQR ? this.generateQRPlaceholder() : undefined
      };

      this.souvenirCards.push(card);
      this.emit('capture:souvenir:generated', card);
      return card;
    } catch (error) {
      const sdkError = this.createError(
        'SOUVENIR_GENERATE_FAILED',
        '生成纪念卡失败',
        error
      );
      this.emit('error', sdkError);
      return null;
    }
  }

  private async applyTemplateToPhoto(
    photo: PhotoCapture,
    template: SouvenirTemplate,
    decoration: CardDecoration
  ): Promise<string> {
    if (!this.canvas) {
      return photo.imageUrl;
    }

    const [cardWidth, cardHeight] = this.parseAspectRatio(template.aspectRatio, 1000);
    this.canvas.width = cardWidth;
    this.canvas.height = cardHeight;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      return photo.imageUrl;
    }

    ctx.fillStyle = decoration.frameColor || '#ffffff';
    ctx.fillRect(0, 0, cardWidth, cardHeight);

    const padding = cardWidth * 0.05;
    const photoWidth = cardWidth - padding * 2;
    const photoHeight = photoWidth * (photo.height / photo.width);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    return new Promise((resolve) => {
      img.onload = () => {
        if (ctx) {
          ctx.drawImage(img, padding, padding, photoWidth, photoHeight);
          const watermark = 'Metaverse Tour';
          ctx.font = '14px sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.fillText(watermark, padding + 10, padding + photoHeight - 15);
          resolve(this.canvas!.toDataURL('image/png'));
        } else {
          resolve(photo.imageUrl);
        }
      };
      img.onerror = () => resolve(photo.imageUrl);
      img.src = photo.imageUrl;
    });
  }

  private parseAspectRatio(aspectRatio: string, baseWidth: number): [number, number] {
    const [w, h] = aspectRatio.split(':').map(Number);
    return [baseWidth, Math.round(baseWidth * (h / w))];
  }

  private generateShareUrl(builder: (cardId: string) => string): string {
    const tempId = 'temp_' + Date.now();
    return builder(tempId);
  }

  private generateQRPlaceholder(): string {
    return this.createPlaceholderImage(128, 128);
  }

  public getSouvenirCards(limit?: number): SouvenirCard[] {
    return limit ? this.souvenirCards.slice(0, limit) : [...this.souvenirCards];
  }

  public getSouvenirCardById(cardId: string): SouvenirCard | undefined {
    return this.souvenirCards.find(c => c.id === cardId);
  }

  public deleteSouvenirCard(cardId: string): boolean {
    const index = this.souvenirCards.findIndex(c => c.id === cardId);
    if (index !== -1) {
      this.souvenirCards.splice(index, 1);
      return true;
    }
    return false;
  }

  public async share(options: ShareOptions): Promise<boolean> {
    try {
      const shareData: ShareData = {
        title: options.title,
        text: options.description,
        url: options.shareUrl || options.imageUrl
      };

      if (navigator.share) {
        await navigator.share(shareData);
        this.emit('share:completed', options.platform, true);
        return true;
      }

      if (options.platform === 'copy_link' && options.shareUrl) {
        await navigator.clipboard.writeText(options.shareUrl);
        this.emit('share:completed', options.platform, true);
        return true;
      }

      this.emit('share:completed', options.platform, false);
      return false;
    } catch (error) {
      this.emit('share:completed', options.platform, false);
      return false;
    }
  }

  public async sharePhoto(
    photoId: string,
    options: Omit<ShareOptions, 'imageUrl'>
  ): Promise<boolean> {
    const photo = this.getPhotoById(photoId);
    if (!photo) return false;
    return this.share({
      ...options,
      imageUrl: photo.imageUrl
    });
  }

  public async shareSouvenir(
    cardId: string,
    options: Omit<ShareOptions, 'imageUrl' | 'shareUrl'>
  ): Promise<boolean> {
    const card = this.getSouvenirCardById(cardId);
    if (!card) return false;
    return this.share({
      ...options,
      imageUrl: card.photo.imageUrl,
      shareUrl: card.shareUrl
    });
  }

  public getPhotoCount(): number {
    return this.photoHistory.length;
  }

  public getSouvenirCardCount(): number {
    return this.souvenirCards.length;
  }

  public getTotalShareCount(): number {
    return this.getPhotoCount() + this.getSouvenirCardCount();
  }

  private generatePhotoId(): string {
    return `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateCardId(): string {
    return `card_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public destroy(): void {
    super.destroy();
    this.clearPhotoHistory();
    this.souvenirCards = [];
    this.activeFilters = [];
    this.canvas = null;
    this.container = null;
  }
}

interface SouvenirTemplate {
  id: string;
  name: MultilingualText;
  frameColor: string;
  aspectRatio: string;
  layout: 'centered' | 'polaroid' | 'vintage' | 'landscape';
  backgroundColor?: string;
  fonts?: {
    title?: string;
    subtitle?: string;
  };
}
