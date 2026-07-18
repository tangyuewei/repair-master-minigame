/**
 * 每日挑战系统 — 基于日期种子的伪随机挑战生成
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

import type { DailyChallengeType, DailyChallengeResult } from './types.ts';

/** 三种挑战类型 */
const CHALLENGE_TYPES: readonly DailyChallengeType[] = ['speed_run', 'perfect_combo', 'no_mistake'];

/** 挑战类型描述 */
export const CHALLENGE_INFO: Record<DailyChallengeType, { name: string; description: string; icon: string }> = {
  speed_run: {
    name: '极速挑战',
    description: '30 秒内尽可能多刮除',
    icon: '⚡',
  },
  perfect_combo: {
    name: '连击大师',
    description: '追求最高连击数',
    icon: '🔥',
  },
  no_mistake: {
    name: '零失误',
    description: '零失误通关指定关卡',
    icon: '🎯',
  },
};

/**
 * 简单的伪随机数生成器（基于日期种子）
 * 使用 mulberry32 算法
 */
function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 将日期字符串转换为数字种子
 */
function dateToSeed(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    const char = dateStr.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * 获取今日挑战类型（基于日期种子，确保同一天所有玩家看到相同挑战）
 */
export function getDailyChallengeType(dateStr: string): DailyChallengeType {
  const seed = dateToSeed(`challenge-${dateStr}`);
  const rng = seededRandom(seed);
  const index = Math.floor(rng() * CHALLENGE_TYPES.length);
  return CHALLENGE_TYPES[index];
}

/**
 * 获取今日挑战关联的关卡索引（基于日期种子）
 * @param totalLevels 关卡总数
 */
export function getDailyChallengeLevelIndex(dateStr: string, totalLevels: number): number {
  const seed = dateToSeed(`level-${dateStr}`);
  const rng = seededRandom(seed);
  return Math.floor(rng() * totalLevels);
}

/**
 * 获取今天的日期字符串 YYYY-MM-DD
 */
export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 检查今日挑战是否已完成
 */
export function isDailyChallengeCompleted(
  challenges: Record<string, DailyChallengeResult>,
  dateStr?: string,
): boolean {
  const today = dateStr ?? getTodayStr();
  return challenges[today]?.completed === true;
}

/**
 * 获取连续完成天数（从昨天往前数连续多少天完成了）
 */
export function getDailyStreak(challenges: Record<string, DailyChallengeResult>): number {
  let streak = 0;
  const today = new Date();

  for (let i = 1; i <= 365; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    if (challenges[dateStr]?.completed) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}
