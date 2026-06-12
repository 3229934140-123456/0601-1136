export type Vector3 = {
  x: number;
  y: number;
  z: number;
};

export type Quaternion = {
  x: number;
  y: number;
  z: number;
  w: number;
};

export type LanguageCode = 'zh-CN' | 'en-US' | 'ja-JP' | 'ko-KR' | 'fr-FR' | 'de-DE' | 'es-ES';

export type ThemeType = 'light' | 'dark' | 'auto' | 'custom';

export type AvatarExpression = 'happy' | 'sad' | 'surprised' | 'thinking' | 'neutral' | 'excited' | 'curious';

export type CaptureMode = 'photo' | 'selfie' | 'group';

export type MemberRole = 'leader' | 'member' | 'visitor';

export type RouteStatus = 'not_started' | 'in_progress' | 'paused' | 'completed';

export type HotspotType = 'artifact' | 'info' | 'qa' | 'checkpoint' | 'collectible';

export type CachePriority = 'low' | 'medium' | 'high' | 'critical';

export interface MultilingualText {
  default: string;
  translations?: Partial<Record<LanguageCode, string>>;
}

export interface Position {
  panoramicId: string;
  coordinates: Vector3;
  rotation?: Quaternion;
}

export interface PanoramicSpot {
  id: string;
  name: MultilingualText;
  description?: MultilingualText;
  panoramaImageUrl: string;
  thumbnailUrl?: string;
  position: Vector3;
  hotspots?: Hotspot[];
  accessibilityInfo?: AccessibilityInfo;
  metadata?: Record<string, unknown>;
}

export interface RoutePoint {
  spotId: string;
  order: number;
  estimatedTime?: number;
  narrationId?: string;
  checkpointRequired?: boolean;
}

export interface TourRoute {
  id: string;
  name: MultilingualText;
  description?: MultilingualText;
  points: RoutePoint[];
  estimatedDuration?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  thumbnailUrl?: string;
}

export interface ScenicSpaceConfig {
  id: string;
  name: MultilingualText;
  description?: MultilingualText;
  coverImage?: string;
  panoramicSpots: PanoramicSpot[];
  routes?: TourRoute[];
  ticketInfo?: TicketInfo;
  createdAt?: string;
  updatedAt?: string;
}

export interface Hotspot {
  id: string;
  type: HotspotType;
  position: Vector3;
  title: MultilingualText;
  description?: MultilingualText;
  iconUrl?: string;
  content?: HotspotContent;
  triggers?: HotspotTrigger[];
}

export interface HotspotContent {
  artifactDetail?: ArtifactDetail;
  qaContent?: QAContent;
  collectibleInfo?: CollectibleInfo;
  mediaContent?: MediaContent;
}

export interface ArtifactDetail {
  id: string;
  name: MultilingualText;
  era?: string;
  material?: string;
  dimensions?: string;
  images: string[];
  narrationId?: string;
  isCollectible?: boolean;
}

export interface QAOption {
  id: string;
  text: MultilingualText;
  isCorrect: boolean;
  explanation?: MultilingualText;
}

export interface QAContent {
  id: string;
  question: MultilingualText;
  options: QAOption[];
  explanation?: MultilingualText;
  rewardPoints?: number;
}

export interface CollectibleInfo {
  id: string;
  name: MultilingualText;
  iconUrl: string;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
  description?: MultilingualText;
}

export interface MediaContent {
  type: 'image' | 'video' | '3d-model';
  urls: string[];
  narrationId?: string;
}

export interface HotspotTrigger {
  type: 'click' | 'proximity' | 'gaze';
  threshold?: number;
  action: 'show_detail' | 'play_narration' | 'trigger_qa' | 'collect';
}

export interface AvatarConfig {
  id: string;
  userId?: string;
  displayName: string;
  avatarUrl: string;
  modelUrl?: string;
  color?: string;
  badges?: string[];
}

export interface AvatarState {
  position: Vector3;
  rotation: Quaternion;
  expression: AvatarExpression;
  isMoving: boolean;
  currentSpotId: string | null;
  followingUserId: string | null;
}

export interface AudioTrack {
  id: string;
  title: MultilingualText;
  audioUrl: string;
  duration: number;
  language: LanguageCode;
  subtitles?: SubtitleCue[];
  transcript?: MultilingualText;
}

export interface SubtitleCue {
  startTime: number;
  endTime: number;
  text: string;
  language?: LanguageCode;
}

export interface PlayerState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  currentTrackId: string | null;
}

export interface TourMember {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  role: MemberRole;
  isOnline: boolean;
  currentSpotId: string | null;
  position: Vector3;
  lastActiveTime: number;
}

export interface TeamState {
  teamId: string;
  teamName: string;
  leaderId: string;
  members: TourMember[];
  currentRouteId: string | null;
  currentSpotId: string | null;
  isPrivate: boolean;
  maxMembers: number;
}

export interface TeamAlert {
  id: string;
  type: 'gather' | 'lagging' | 'route_change' | 'message';
  fromMemberId: string;
  toMemberId?: string;
  message?: string;
  timestamp: number;
  position?: Vector3;
  spotId?: string;
}

export interface PhotoCapture {
  id: string;
  mode: CaptureMode;
  imageUrl: string;
  thumbnailUrl?: string;
  width: number;
  height: number;
  spotId?: string;
  routeId?: string;
  capturedAt: number;
  metadata?: PhotoMetadata;
}

export interface PhotoMetadata {
  membersInPhoto?: string[];
  hotspotIds?: string[];
  cameraPosition?: Vector3;
  cameraRotation?: Quaternion;
  filter?: string;
}

export interface SouvenirCard {
  id: string;
  templateId: string;
  title: MultilingualText;
  subtitle?: MultilingualText;
  photo: PhotoCapture;
  decoration?: CardDecoration;
  generatedAt: number;
  shareUrl?: string;
  qrCodeUrl?: string;
}

export interface CardDecoration {
  frameColor?: string;
  stickers?: Sticker[];
  textOverlays?: TextOverlay[];
}

export interface Sticker {
  type: string;
  position: { x: number; y: number };
  size?: number;
  rotation?: number;
}

export interface TextOverlay {
  text: string;
  position: { x: number; y: number };
  fontSize?: number;
  color?: string;
  fontFamily?: string;
}

export interface ShareOptions {
  platform: 'wechat' | 'weibo' | 'qq' | 'facebook' | 'twitter' | 'instagram' | 'system' | 'copy_link';
  title?: string;
  description?: string;
  imageUrl?: string;
  shareUrl?: string;
}

export interface AnalyticsData {
  sessionId: string;
  userId: string;
  scenicSpaceId: string;
  startTime: number;
  endTime?: number;
  totalDuration: number;
  spotVisits: SpotVisitRecord[];
  hotspotInteractions: HotspotInteractionRecord[];
  routeProgress: RouteProgressRecord[];
  qnaRecords: QNARecord[];
  checkpoints: CheckpointRecord[];
  satisfactionRating?: number;
  feedback?: string;
  photosTaken: number;
  sharesCount: number;
  collectiblesCount: number;
}

export interface SpotVisitRecord {
  spotId: string;
  arrivedAt: number;
  leftAt?: number;
  duration: number;
  viewCount: number;
}

export interface HotspotInteractionRecord {
  hotspotId: string;
  spotId: string;
  interactionType: 'click' | 'view' | 'qa_attempt' | 'collect';
  timestamp: number;
  duration?: number;
  metadata?: Record<string, unknown>;
}

export interface RouteProgressRecord {
  routeId: string;
  status: RouteStatus;
  currentPointIndex: number;
  totalPoints: number;
  startedAt?: number;
  completedAt?: number;
  pauseDuration: number;
}

export interface QNARecord {
  qaId: string;
  hotspotId: string;
  selectedOptionId: string;
  isCorrect: boolean;
  attemptCount: number;
  answeredAt: number;
  timeSpent?: number;
}

export interface CheckpointRecord {
  spotId: string;
  routeId?: string;
  checkedAt: number;
  order: number;
}

export interface ThemeConfig {
  type: ThemeType;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  fontFamily?: string;
  borderRadius?: number;
  customStyles?: Record<string, unknown>;
}

export interface TicketInfo {
  enabled: boolean;
  bookingUrl?: string;
  priceInfo?: MultilingualText;
  openTime?: MultilingualText;
  contactInfo?: MultilingualText;
  entryPoints?: string[];
}

export interface AccessibilityConfig {
  enabled: boolean;
  screenReaderSupport?: boolean;
  highContrastMode?: boolean;
  fontSizeAdjustment?: boolean;
  audioDescriptions?: boolean;
  simplifiedNavigation?: boolean;
  voiceControl?: boolean;
  keyboardShortcuts?: Record<string, string>;
}

export interface AccessibilityInfo {
  wheelchairAccessible?: boolean;
  elevatorAvailable?: boolean;
  restroomAvailable?: boolean;
  seatingAvailable?: boolean;
  audioGuideAvailable?: boolean;
  brailleSignsAvailable?: boolean;
  additionalNotes?: MultilingualText;
}

export interface OfflineCacheConfig {
  enabled: boolean;
  autoCacheOnEnter?: boolean;
  maxCacheSize?: number;
  cacheStrategy: 'lazy' | 'eager' | 'smart';
  itemPriorities?: Record<string, CachePriority>;
  cacheExpiryHours?: number;
}

export interface CachedItem {
  key: string;
  url: string;
  size: number;
  cachedAt: number;
  expiresAt?: number;
  priority: CachePriority;
  checksum?: string;
}

export interface SDKOptions {
  container: HTMLElement | string;
  scenicSpaceId?: string;
  userId?: string;
  language?: LanguageCode;
  theme?: Partial<ThemeConfig>;
  accessibility?: Partial<AccessibilityConfig>;
  offlineCache?: Partial<OfflineCacheConfig>;
  ticketInfo?: Partial<TicketInfo>;
  debug?: boolean;
  customData?: Record<string, unknown>;
}

export type SDKEventMap = {
  'space:loaded': [scenicSpace: ScenicSpaceConfig];
  'space:error': [error: SDKError];
  'spot:changed': [newSpot: PanoramicSpot, oldSpot?: PanoramicSpot];
  'route:started': [route: TourRoute];
  'route:point:reached': [route: TourRoute, pointIndex: number];
  'route:completed': [route: TourRoute];
  'avatar:moved': [position: Vector3, rotation: Quaternion];
  'avatar:expression:changed': [expression: AvatarExpression];
  'avatar:follow:started': [targetUserId: string];
  'avatar:follow:stopped': [];
  'audio:play': [trackId: string];
  'audio:pause': [trackId: string];
  'audio:ended': [trackId: string];
  'subtitle:show': [cue: SubtitleCue];
  'subtitle:hide': [];
  'hotspot:clicked': [hotspot: Hotspot];
  'hotspot:viewed': [hotspot: Hotspot, duration: number];
  'qa:answered': [qa: QAContent, selectedOptionId: string, isCorrect: boolean];
  'collectible:collected': [collectible: CollectibleInfo];
  'checkpoint:checked': [spotId: string, routeId?: string];
  'team:member:joined': [member: TourMember];
  'team:member:left': [memberId: string];
  'team:alert': [alert: TeamAlert];
  'team:gather:requested': [leaderId: string, position: Vector3, spotId?: string];
  'team:member:lagging': [memberId: string, distance: number];
  'capture:photo:taken': [photo: PhotoCapture];
  'capture:souvenir:generated': [card: SouvenirCard];
  'share:completed': [platform: string, success: boolean];
  'analytics:update': [data: Partial<AnalyticsData>];
  'language:changed': [newLanguage: LanguageCode];
  'theme:changed': [newTheme: ThemeConfig];
  'cache:progress': [progress: number, total: number, itemKey: string];
  'cache:completed': [itemsCount: number, totalSize: number];
  'error': [error: SDKError];
  'ready': [sdkInstance: unknown];
};

export interface SDKError {
  code: string;
  message: string;
  details?: unknown;
  timestamp: number;
  recoverable?: boolean;
}

export type SDKEventType = keyof SDKEventMap;

export type EventCallback<T extends SDKEventType> = (
  ...args: SDKEventMap[T]
) => void | Promise<void>;

export interface CacheStats {
  totalItems: number;
  totalSize: number;
  usedSize: number;
  availableSize: number;
  expiryItems: number;
}

export interface NavigationOptions {
  animated?: boolean;
  duration?: number;
  easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
  onProgress?: (progress: number) => void;
}

export interface NarrationOptions {
  autoPlay?: boolean;
  showSubtitles?: boolean;
  loop?: boolean;
  volume?: number;
  startOffset?: number;
}

export interface CollectState {
  collectedIds: string[];
  totalCollectibles: number;
}

export interface SatisfactionSurvey {
  overallRating: number;
  contentRating?: number;
  usabilityRating?: number;
  visualRating?: number;
  feedback?: string;
  submittedAt: number;
}
