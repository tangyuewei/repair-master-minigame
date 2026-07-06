/**
 * 成就配置表
 *
 * 分类：
 *  A. 进度类（与关卡解锁/星级相关）
 *  B. 操作技巧类（教会玩家核心机制）
 *  C. 累计统计类（长期目标）
 *  D. 隐藏/彩蛋类（惊喜感）
 */

import type { RepairToolType } from '../domain/types.ts';

// ── 成就 ID 枚举（便于引用）──────────────────────────────────────

export const AchievementId = {
  // 进度类
  FIRST_COMPLETE: 'first_complete',
  APPRENTICE: 'apprentice',
  MASTER: 'master',
  PERFECTIONIST: 'perfectionist',
  ALL_STARS: 'all_stars',
  // 操作技巧类
  COMBO_NOVICE: 'combo_novice',
  COMBO_PRO: 'combo_pro',
  TOOL_MASTER: 'tool_master',
  UNDO_KING: 'undo_king',
  PRECISE_FIX: 'precise_fix',
  // 累计统计类
  FIX_100: 'fix_100',
  PLAY_30MIN: 'play_30min',
  LOGIN_7: 'login_7',
  // 隐藏/彩蛋类
  SHaky_HANDS: 'shaky_hands',
  SLOW_AND_STEADY: 'slow_and_steady',
  FLAWLESS: 'flawless',
} as const;

export type AchievementId = (typeof AchievementId)[keyof typeof AchievementId];

// ── 成就定义 ───────────────────────────────────────────────────

export interface AchievementDef {
  readonly id: AchievementId;
  readonly title: string;
  readonly description: string;
  readonly icon: string;           // emoji 图标
  readonly category: 'progress' | 'skill' | 'stats' | 'secret';
  readonly condition: AchievementCondition;
  readonly reward?: AchievementReward;
  readonly hidden: boolean;        // 是否隐藏（解锁前不可见）
}

export interface AchievementCondition {
  /** 条件类型 */
  type: 'complete_level' | 'total_stars' | 'combo' | 'tool_switches' | 'undo_count'
      | 'mistakes_in_one_level' | 'time_used_ratio' | 'zero_mistakes_5star'
      | 'total_scratches' | 'play_time_ms' | 'login_days';
  /** 目标值 */
  target: number;
  /** 额外参数（可选） */
  params?: {
    levelId?: string;
    maxMistakes?: number;
    maxTimeRatio?: number;
  };
}

export interface AchievementReward {
  readonly type: 'coins' | 'tool_skin' | 'avatar_frame';
  readonly value: string | number;
}

// ── 完整成就配置 ────────────────────────────────────────────────

export const achievementConfigs: readonly AchievementDef[] = [
  // ── A. 进度类 ─────────────────────────────────────────────────
  {
    id: AchievementId.FIRST_COMPLETE,
    title: '初出茅庐',
    description: '完成第 1 关',
    icon: '🌱',
    category: 'progress',
    condition: { type: 'complete_level', target: 1, params: { levelId: 'level.01' } },
    reward: { type: 'coins', value: 50 },
    hidden: false,
  },
  {
    id: AchievementId.APPRENTICE,
    title: '修复学徒',
    description: '累计获得 10 颗星',
    icon: '⭐',
    category: 'progress',
    condition: { type: 'total_stars', target: 10 },
    reward: { type: 'coins', value: 100 },
    hidden: false,
  },
  {
    id: AchievementId.MASTER,
    title: '修复大师',
    description: '累计获得 30 颗星',
    icon: '🏆',
    category: 'progress',
    condition: { type: 'total_stars', target: 30 },
    reward: { type: 'tool_skin', value: 'skin.master' },
    hidden: false,
  },
  {
    id: AchievementId.PERFECTIONIST,
    title: '完美主义者',
    description: '任意一关拿到 5 星',
    icon: '✨',
    category: 'progress',
    condition: { type: 'complete_level', target: 1 }, // 任意关卡，5 星
    reward: { type: 'coins', value: 50 },
    hidden: false,
  },
  {
    id: AchievementId.ALL_STARS,
    title: '全星收集家',
    description: '前 10 关全部 5 星',
    icon: '👑',
    category: 'progress',
    condition: { type: 'complete_level', target: 10 }, // 前10关均5星
    reward: { type: 'tool_skin', value: 'skin.legendary' },
    hidden: false,
  },

  // ── B. 操作技巧类 ─────────────────────────────────────────────
  {
    id: AchievementId.COMBO_NOVICE,
    title: '连击新手',
    description: '单局连击 ≥ 3',
    icon: '🔥',
    category: 'skill',
    condition: { type: 'combo', target: 3 },
    reward: { type: 'coins', value: 30 },
    hidden: false,
  },
  {
    id: AchievementId.COMBO_PRO,
    title: '连击达人',
    description: '单局连击 ≥ 10',
    icon: '💥',
    category: 'skill',
    condition: { type: 'combo', target: 10 },
    reward: { type: 'coins', value: 80 },
    hidden: false,
  },
  {
    id: AchievementId.TOOL_MASTER,
    title: '工具大师',
    description: '一局内切换工具 ≥ 3 次',
    icon: '🔧',
    category: 'skill',
    condition: { type: 'tool_switches', target: 3 },
    reward: { type: 'coins', value: 40 },
    hidden: false,
  },
  {
    id: AchievementId.UNDO_KING,
    title: '悔棋高手',
    description: '单局使用撤销 ≥ 5 次',
    icon: '↩️',
    category: 'skill',
    condition: { type: 'undo_count', target: 5 },
    reward: { type: 'coins', value: 40 },
    hidden: false,
  },
  {
    id: AchievementId.PRECISE_FIX,
    title: '精准修复',
    description: '一局内刮到禁区 ≤ 1 次',
    icon: '🎯',
    category: 'skill',
    condition: { type: 'mistakes_in_one_level', target: 1 },
    reward: { type: 'coins', value: 60 },
    hidden: false,
  },

  // ── C. 累计统计类 ─────────────────────────────────────────────
  {
    id: AchievementId.FIX_100,
    title: '修复 100 处',
    description: '累计完成 100 次刮除操作',
    icon: '🔨',
    category: 'stats',
    condition: { type: 'total_scratches', target: 100 },
    reward: { type: 'coins', value: 200 },
    hidden: false,
  },
  {
    id: AchievementId.PLAY_30MIN,
    title: '游戏时长 30 分钟',
    description: '累计游戏 30 分钟',
    icon: '⏱️',
    category: 'stats',
    condition: { type: 'play_time_ms', target: 30 * 60 * 1000 },
    reward: { type: 'avatar_frame', value: 'frame.30min' },
    hidden: false,
  },
  {
    id: AchievementId.LOGIN_7,
    title: '连续登录 7 天',
    description: '连续打开游戏 7 天',
    icon: '📅',
    category: 'stats',
    condition: { type: 'login_days', target: 7 },
    reward: { type: 'avatar_frame', value: 'frame.login7' },
    hidden: false,
  },

  // ── D. 隐藏/彩蛋类 ────────────────────────────────────────────
  {
    id: AchievementId.SHaky_HANDS,
    title: '手抖大师',
    description: '一局内错误 ≥ 20 次但仍通关',
    icon: '😅',
    category: 'secret',
    condition: { type: 'mistakes_in_one_level', target: 20 },
    reward: { type: 'coins', value: 10 },
    hidden: true,
  },
  {
    id: AchievementId.SLOW_AND_STEADY,
    title: '龟速修复',
    description: '用满 90% 以上时间才通关',
    icon: '🐢',
    category: 'secret',
    condition: { type: 'time_used_ratio', target: 0.9 },
    reward: { type: 'coins', value: 20 },
    hidden: true,
  },
  {
    id: AchievementId.FLAWLESS,
    title: '完美无瑕',
    description: '整局 0 错误拿到 5 星',
    icon: '💎',
    category: 'secret',
    condition: { type: 'zero_mistakes_5star', target: 1 },
    reward: { type: 'tool_skin', value: 'skin.flawless' },
    hidden: true,
  },
];
