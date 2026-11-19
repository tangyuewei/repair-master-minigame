export type RepairToolType = 'scraper' | 'brush' | 'sponge' | 'roller';

export type RepairTheme =
  | 'wall'
  | 'sticker'
  | 'hole'
  | 'floor'
  | 'furniture'
  | 'phone';

/** 区域类型：定义玩家在哪些地方可以/不可以刮 */
export type ZoneType = 'target' | 'forbidden' | 'sensitive' | 'preserve';

/** 单个区域定义 — 使用归一化坐标的多边形 */
export interface ScratchZone {
  readonly id: string;
  readonly type: ZoneType;
  /** 归一化坐标 [x, y]，0~1 范围 */
  readonly polygon: readonly Readonly<{ x: number; y: number }>[];
  /** 区域标签（用于 UI 提示） */
  readonly label?: string;
  /** 错误权重（forbidden=2, sensitive=1） */
  readonly mistakeWeight?: number;
}

/** 修复阶段定义 */
export interface RepairStage {
  readonly stageId: string;
  /** 阶段名称（如 "刮掉旧漆", "刷底漆"） */
  readonly name: string;
  /** 此阶段允许的工具 */
  readonly allowedTools: readonly RepairToolType[];
  /** 此阶段的覆盖率目标 */
  readonly targetCoverage: number;
  /** 切换到此阶段时使用的工具 */
  readonly switchToTool: RepairToolType;
  /** 提示文案 */
  readonly hint?: string;
}

/** 主题特定规则 */
export interface ThemeRule {
  readonly theme: RepairTheme;
  /** 是否需要多阶段 */
  readonly multiStage: boolean;
  /** 方向约束（如 floor 需要顺着纹理方向） */
  readonly directionConstraint?: 'horizontal' | 'vertical' | 'none';
  /** 敏感区域惩罚系数 */
  readonly sensitivePenaltyMultiplier: number;
  /** 主题特有提示文案 */
  readonly mechanicHint: string;
}

export type CollectionType = 'toolSkin' | 'album' | 'scene';

export interface RewardConfig {
  readonly stars: number;
  readonly toolSkins: readonly string[];
  readonly albumEntries: readonly string[];
  readonly sceneUnlocks: readonly string[];
}

/** 关卡解锁要求 — 指定前面哪些关卡需要多少星才能解锁 */
export interface UnlockRequirement {
  /** 需要检查的关卡 ID 列表 */
  readonly levelIds: readonly string[];
  /** 这些关卡各自需要的最低星数（1-5） */
  readonly minStarsPerLevel: number;
  /** 或者：总星数要求（二选一，都设置时取 AND） */
  readonly minTotalStars?: number;
}

/** 显影图案 id — 关卡刮开污渍后露出的「揭底」内容（修复考古机制） */
export type RevealArtId = 'kitten';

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
  /** 场景化名称（如 "厨房油污大战"）— 用于关卡内 UI 显示 */
  readonly scenarioName?: string;
  /** 多阶段定义 — 为空则使用单阶段模式（向后兼容） */
  readonly stages?: readonly RepairStage[];
  /** 区域定义 — 为空则整个画板为 target 区域（向后兼容） */
  readonly zones?: readonly ScratchZone[];
  /** 主题规则引用 */
  readonly themeRule?: ThemeRule;
  /** 复合难度等级 (1-10)，用于难度曲线可视化 */
  readonly difficultyRating: number;
  /** 当前关卡是否引入新机制（用于新手引导） */
  readonly newMechanic?: string;
  /** 解锁要求 — 为空则按章节默认规则解锁（向后兼容） */
  readonly unlockRequirement?: UnlockRequirement;
  /** 分层显影图案 — 设置后 CleanLayer 下埋显影内容，刮开逐步显影（不设则无显影层） */
  readonly revealArt?: RevealArtId;
}

/** 工具特殊能力类型 */
export type ToolSpecialAbility = 'precision' | 'comboMaster' | 'pulse' | 'steamroll';

import type { CompanionConfig } from './companion.ts';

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
  /** 工具特殊能力描述（UI 展示用） */
  readonly abilityLabel: string;
  /** 工具特殊能力类型 */
  readonly specialAbility: ToolSpecialAbility;
  /** 工具描述文案 */
  readonly description: string;
  /** 伙伴配置（可选，未解锁时无伙伴） */
  readonly companion?: CompanionConfig;
}

export type CollectionCardRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type CollectionCardType = 'recipe' | 'sketch' | 'keepsake' | 'badge' | 'note' | 'skin';

export interface CollectionCard {
  readonly id: string;
  readonly levelId: number;
  readonly type: CollectionCardType;
  readonly title: string;
  readonly description: string;
  readonly backContent: string;
  readonly unlockCondition: string;
  readonly rarity: CollectionCardRarity;
  readonly tags: readonly string[];
}

export interface LevelResult {
  readonly levelId: string;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
  readonly stars: number;
  readonly completed: boolean;
  /** 连击奖励累计积分 */
  readonly comboBonusScore: number;
}

/** 每日挑战完成记录 */
export interface DailyChallengeResult {
  readonly challengeType: DailyChallengeType;
  readonly completed: boolean;
  readonly score: number;
  readonly starsEarned: number;
}

/** 每日挑战类型 */
export type DailyChallengeType = 'speed_run' | 'perfect_combo' | 'no_mistake';

export interface CompanionSaveData {
  readonly level: number;
  readonly exp: number;
  readonly favorability: number;
  readonly strokeCount: number;
  readonly lastFavorabilityDate: string;
}

export interface DailyCommissionSave {
  readonly id: string;
  readonly date: string;
  readonly templateId: string;
  readonly type: string;
  readonly variant: Record<string, unknown>;
  readonly rewards: { readonly coins: number; readonly companionExp: number };
  readonly completed: boolean;
  readonly claimed: boolean;
}

export interface ProgressData {
  /** 存档结构版本（ProgressStore 迁移用） */
  readonly version?: number;
  readonly completedLevels: Record<string, LevelResult>;
  readonly unlockedToolSkins: readonly string[];
  readonly unlockedAlbumEntries: readonly string[];
  readonly unlockedScenes: readonly string[];
  readonly highestStarsByLevel: Record<string, number>;
  readonly totalStars: number;
  /** 曾经解锁过的关卡 ID 集合 — 已解锁的关卡永远不会被锁回 */
  readonly unlockedLevelIds: readonly string[];
  /** 代币余额 */
  readonly coins: number;
  /** 每日挑战完成记录（key = YYYY-MM-DD） */
  readonly dailyChallenges: Record<string, DailyChallengeResult>;
  /** 无尽模式最高分（通过关卡数） */
  readonly endlessHighScore: number;
  /** 历史最高连击数 */
  readonly totalComboRecord: number;
  /** 已购买的商店物品 ID */
  readonly purchasedItems: readonly string[];
  /** 已解锁的收藏卡片 ID */
  readonly collectionCards: readonly string[];
  /** 已看过的故事节点 ID */
  readonly seenBeatIds: readonly string[];
  /** 伙伴进度（key = toolId） */
  readonly companionProgress: Record<string, CompanionSaveData>;
  /** 每日委托存档 */
  readonly dailyCommissions: readonly DailyCommissionSave[];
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
  | 'ad_skipped_disabled'
  // 叙事系统
  | 'story_beat_viewed'
  // 伙伴系统
  | 'companion_unlocked'
  | 'companion_level_up'
  | 'companion_skill_triggered'
  // 每日委托
  | 'commission_accepted'
  | 'commission_completed'
  | 'commission_claimed'
  // 收藏卡片
  | 'card_unlocked'
  // 撤销
  | 'undo_used'
  // 分层显影（修复考古）
  | 'reveal_stage'
  // 启动降级（阶段失败不白屏，记录后继续）
  | 'boot_error';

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

/** 区域触碰事件 */
export interface ZoneHitEvent {
  readonly zone: ScratchZone;
  readonly point: StrokePoint;
  readonly toolType: RepairToolType;
  readonly isMistake: boolean;
}

/** 阶段完成结果 */
export interface StageResult {
  readonly stageId: string;
  readonly coverage: number;
  readonly mistakes: number;
  readonly completed: boolean;
}
