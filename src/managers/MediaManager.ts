import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  AudioTrack,
  SubtitleCue,
  PlayerState,
  LanguageCode,
  MultilingualText,
  NarrationOptions
} from '../types';

export class MediaManager extends BaseManager {
  private audioTracks: Map<string, AudioTrack> = new Map();
  private audioElement: HTMLAudioElement | null = null;
  private playerState: PlayerState;
  private subtitleDisplayInterval: number | null = null;
  private currentLanguage: LanguageCode = 'zh-CN';
  private currentNarrationId: string | null = null;
  private subtitlesEnabled: boolean = true;

  constructor(emitter: EventEmitter) {
    super(emitter);
    this.playerState = {
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
      currentTrackId: null
    };
  }

  public async initialize(language: LanguageCode = 'zh-CN'): Promise<void> {
    if (this.destroyed) {
      throw this.createError('MEDIA_DESTROYED', '多媒体管理器已销毁');
    }

    this.currentLanguage = language;
    this.createAudioElement();
    this.initialized = true;
  }

  private createAudioElement(): void {
    try {
      this.audioElement = new Audio();
      this.audioElement.preload = 'metadata';
      this.attachAudioEventListeners();
    } catch {
      this.audioElement = null;
    }
  }

  private attachAudioEventListeners(): void {
    if (!this.audioElement) return;

    this.audioElement.addEventListener('play', () => {
      this.playerState.isPlaying = true;
      if (this.playerState.currentTrackId) {
        this.emit('audio:play', this.playerState.currentTrackId);
      }
    });

    this.audioElement.addEventListener('pause', () => {
      this.playerState.isPlaying = false;
      if (this.playerState.currentTrackId) {
        this.emit('audio:pause', this.playerState.currentTrackId);
      }
    });

    this.audioElement.addEventListener('ended', () => {
      this.playerState.isPlaying = false;
      const endedTrackId = this.playerState.currentTrackId;
      this.stopSubtitleDisplay();
      if (endedTrackId) {
        this.emit('audio:ended', endedTrackId);
      }
    });

    this.audioElement.addEventListener('timeupdate', () => {
      if (this.audioElement) {
        this.playerState.currentTime = this.audioElement.currentTime;
      }
    });

    this.audioElement.addEventListener('loadedmetadata', () => {
      if (this.audioElement) {
        this.playerState.duration = this.audioElement.duration;
      }
    });

    this.audioElement.addEventListener('error', (event) => {
      const error = this.createError(
        'AUDIO_PLAY_ERROR',
        '音频播放失败',
        event,
        true
      );
      this.emit('error', error);
    });
  }

  public registerTrack(track: AudioTrack): void {
    this.audioTracks.set(track.id, track);
  }

  public registerTracks(tracks: AudioTrack[]): void {
    tracks.forEach(track => this.registerTrack(track));
  }

  public getTrack(trackId: string): AudioTrack | undefined {
    return this.audioTracks.get(trackId);
  }

  public getAllTracks(): AudioTrack[] {
    return Array.from(this.audioTracks.values());
  }

  public getTracksByLanguage(language: LanguageCode): AudioTrack[] {
    return this.getAllTracks().filter(track => track.language === language);
  }

  public setLanguage(language: LanguageCode): void {
    this.currentLanguage = language;
  }

  public getLanguage(): LanguageCode {
    return this.currentLanguage;
  }

  public resolveMultilingualText(text: MultilingualText): string {
    if (!text) return '';
    if (text.translations && text.translations[this.currentLanguage]) {
      return text.translations[this.currentLanguage]!;
    }
    return text.default;
  }

  public async playNarration(
    narrationId: string,
    options: NarrationOptions = {}
  ): Promise<boolean> {
    const {
      autoPlay = true,
      showSubtitles = true,
      loop = false,
      volume,
      startOffset = 0
    } = options;

    let track = this.audioTracks.get(narrationId);

    if (!track || track.language !== this.currentLanguage) {
      track = this.findMatchingTrack(narrationId, this.currentLanguage);
    }

    if (!track) {
      const error = this.createError(
        'TRACK_NOT_FOUND',
        `未找到讲解音频: ${narrationId}`
      );
      this.emit('error', error);
      return false;
    }

    this.currentNarrationId = narrationId;
    const success = await this.playAudio(track, {
      autoPlay,
      loop,
      volume,
      startOffset
    });

    if (success && showSubtitles && this.subtitlesEnabled) {
      this.startSubtitleDisplay(track);
    }

    return success;
  }

  private findMatchingTrack(baseId: string, language: LanguageCode): AudioTrack | undefined {
    return this.getAllTracks().find(
      t => (t.id === baseId || t.id.startsWith(`${baseId}_`)) && t.language === language
    );
  }

  public async playAudio(
    track: AudioTrack,
    options: {
      autoPlay?: boolean;
      loop?: boolean;
      volume?: number;
      startOffset?: number;
    } = {}
  ): Promise<boolean> {
    if (!this.audioElement) {
      const error = this.createError(
        'AUDIO_UNAVAILABLE',
        '音频播放不可用'
      );
      this.emit('error', error);
      return false;
    }

    const { autoPlay = true, loop = false, volume, startOffset = 0 } = options;

    try {
      this.stopSubtitleDisplay();
      this.audioElement.pause();
      this.audioElement.src = track.audioUrl;
      this.audioElement.loop = loop;
      this.playerState.currentTrackId = track.id;
      this.playerState.duration = track.duration;

      if (volume !== undefined) {
        this.setVolume(volume);
      }

      if (startOffset > 0) {
        this.audioElement.currentTime = startOffset;
        this.playerState.currentTime = startOffset;
      }

      if (autoPlay) {
        await this.audioElement.play();
      }

      return true;
    } catch (error) {
      const sdkError = this.createError(
        'AUDIO_PLAY_FAILED',
        '播放音频失败',
        error
      );
      this.emit('error', sdkError);
      return false;
    }
  }

  public pause(): void {
    if (this.audioElement && this.playerState.isPlaying) {
      this.audioElement.pause();
      this.stopSubtitleDisplay();
    }
  }

  public resume(): void {
    if (this.audioElement && !this.playerState.isPlaying && this.playerState.currentTrackId) {
      this.audioElement.play().catch(() => {});
      const track = this.audioTracks.get(this.playerState.currentTrackId);
      if (track && this.subtitlesEnabled) {
        this.startSubtitleDisplay(track);
      }
    }
  }

  public stop(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
      this.playerState.currentTime = 0;
      this.playerState.currentTrackId = null;
      this.currentNarrationId = null;
    }
    this.stopSubtitleDisplay();
  }

  public seek(time: number): void {
    if (this.audioElement) {
      this.audioElement.currentTime = Math.max(0, Math.min(time, this.playerState.duration));
      this.playerState.currentTime = this.audioElement.currentTime;
    }
  }

  public setVolume(volume: number): void {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    this.playerState.volume = clampedVolume;
    if (this.audioElement) {
      this.audioElement.volume = clampedVolume;
    }
  }

  public getVolume(): number {
    return this.playerState.volume;
  }

  public setPlaybackRate(rate: number): void {
    const clampedRate = Math.max(0.25, Math.min(4, rate));
    this.playerState.playbackRate = clampedRate;
    if (this.audioElement) {
      this.audioElement.playbackRate = clampedRate;
    }
  }

  public getPlaybackRate(): number {
    return this.playerState.playbackRate;
  }

  public getPlayerState(): PlayerState {
    return { ...this.playerState };
  }

  public enableSubtitles(enabled: boolean): void {
    this.subtitlesEnabled = enabled;
    if (!enabled) {
      this.stopSubtitleDisplay();
      this.emit('subtitle:hide');
    }
  }

  public areSubtitlesEnabled(): boolean {
    return this.subtitlesEnabled;
  }

  public getCurrentNarrationId(): string | null {
    return this.currentNarrationId;
  }

  private startSubtitleDisplay(track: AudioTrack): void {
    this.stopSubtitleDisplay();

    if (!track.subtitles || track.subtitles.length === 0) {
      return;
    }

    let currentCueIndex = -1;
    const cues = this.getLocalizedSubtitles(track);

    this.subtitleDisplayInterval = window.setInterval(() => {
      if (!this.audioElement || this.destroyed) {
        this.stopSubtitleDisplay();
        return;
      }

      const currentTime = this.audioElement.currentTime;
      const newCueIndex = cues.findIndex(
        cue => currentTime >= cue.startTime && currentTime <= cue.endTime
      );

      if (newCueIndex !== currentCueIndex) {
        currentCueIndex = newCueIndex;
        if (currentCueIndex >= 0) {
          this.emit('subtitle:show', cues[currentCueIndex]);
        } else {
          this.emit('subtitle:hide');
        }
      }
    }, 100);
  }

  private getLocalizedSubtitles(track: AudioTrack): SubtitleCue[] {
    if (!track.subtitles) return [];
    return track.subtitles.map(cue => {
      if (cue.language && cue.language !== this.currentLanguage) {
        return { ...cue, text: cue.text };
      }
      return cue;
    });
  }

  private stopSubtitleDisplay(): void {
    if (this.subtitleDisplayInterval !== null) {
      clearInterval(this.subtitleDisplayInterval);
      this.subtitleDisplayInterval = null;
    }
  }

  public getSubtitles(trackId: string): SubtitleCue[] | undefined {
    const track = this.audioTracks.get(trackId);
    return track?.subtitles;
  }

  public getTranscript(trackId: string): MultilingualText | undefined {
    const track = this.audioTracks.get(trackId);
    return track?.transcript;
  }

  public destroy(): void {
    super.destroy();
    this.stop();
    this.stopSubtitleDisplay();
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
      this.audioElement = null;
    }
    this.audioTracks.clear();
    this.playerState = {
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
      currentTrackId: null
    };
  }
}
