export type RepairToolType = 'scraper' | 'brush' | 'sponge' | 'roller';

export type RepairTheme =
  | 'wall'
  | 'sticker'
  | 'hole'
  | 'floor'
  | 'furniture'
  | 'phone';

export type CollectionType = 'toolSkin' | 'album' | 'scene';

export interface RewardConfig {
  readonly stars: number;
  readonly toolSkins: readonly string[];
  readonly albumEntries: readonly string[];
  readonly sceneUnlocks: readonly string[];
}

export interface LevelConfig {
  readonly id: string;
  readonly chapter: number;
  readonly title: string;
  readonly theme: RepairTheme;
  readonly beforeAsset: string;
  readonly maskAsset: string;
  readonly afterAsset: string;
  readonly shareCardAsset: string;
  readonly targetCoverage: number;
  readonly timeLimitSeconds: number;
  readonly allowedTools: readonly RepairToolType[];
  readonly maxMistakesForFiveStars: number;
  readonly reward: RewardConfig;
}

export interface ToolConfig {
  readonly id: string;
  readonly type: RepairToolType;
  readonly displayName: string;
  readonly brushRadius: number;
  readonly erasePower: number;
  readonly vibrationMs: number;
  readonly soundAsset: string;
  readonly unlockStars: number;
  readonly skinId: string;
}

export interface LevelResult {
  readonly levelId: string;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
  readonly stars: number;
  readonly completed: boolean;
}

export interface ProgressData {
  readonly completedLevels: Record<string, LevelResult>;
  readonly unlockedToolSkins: readonly string[];
  readonly unlockedAlbumEntries: readonly string[];
  readonly unlockedScenes: readonly string[];
  readonly highestStarsByLevel: Record<string, number>;
  readonly totalStars: number;
}

export interface MonetizationConfig {
  readonly adsEnabled: boolean;
  readonly rewardedVideoEnabled: boolean;
  readonly interstitialEnabled: boolean;
  readonly doubleRewardMultiplier: number;
  readonly interstitialCooldownSeconds: number;
  readonly rewardedVideoPlacementIds: Record<string, string>;
  readonly interstitialPlacementId: string;
}

export type AnalyticsEventName =
  | 'level_start'
  | 'level_complete'
  | 'level_fail'
  | 'share_click'
  | 'collection_unlock'
  | 'tool_use'
  | 'ad_requested'
  | 'ad_skipped_disabled';

export interface AnalyticsEvent {
  readonly name: AnalyticsEventName;
  readonly timestamp: number;
  readonly payload: Record<string, string | number | boolean>;
}

export interface StrokePoint {
  readonly x: number;
  readonly y: number;
}

export interface StrokeInput {
  readonly toolType: RepairToolType;
  readonly points: readonly StrokePoint[];
  readonly timestamp: number;
}
