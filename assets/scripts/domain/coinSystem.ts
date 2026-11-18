/**
 * 代币经济系统 — 代币获取与消费
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

import type { LevelResult } from './types.ts';

/** 通关奖励配置 - 大幅提升，让金币有价值 */
const STAR_REWARDS = [0, 20, 50, 100, 200, 500] as const; // 1星=20, 2星=50, 3星=100, 4星=200, 5星=500

/** 连击里程碑奖励 */
export const COMBO_COIN_REWARD = 10; // 每达到 x5 combo 额外 +10 币

/** 每日挑战完成奖励 */
export const DAILY_CHALLENGE_REWARD = 100;

/** 完美通关额外奖励（零失误） */
export const PERFECT_CLEAR_REWARD = 100;

/** 无尽模式每关基础奖励 */
export const ENDLESS_ROUND_REWARD = 30;

/** 连续登录奖励（第3天） */
export const STREAK_DAY3_REWARD = 50;

/** 连续登录奖励（第5天） */
export const STREAK_DAY5_REWARD = 100;

/** 连续登录奖励（第7天） */
export const STREAK_DAY7_REWARD = 200;

/**
 * 计算通关应获得的代币数 - 更丰富的奖励体系
 */
export function calcLevelCoins(
  result: LevelResult,
  longestComboMilestone: number,
): number {
  let coins = 0;

  // 通关星级奖励（大幅提升）
  if (result.completed) {
    const starIndex = Math.min(result.stars, 5);
    coins += STAR_REWARDS[starIndex] ?? STAR_REWARDS[5];
  }

  // 连击里程碑奖励（每达到 x5 combo 一次）
  const comboMilestones = Math.floor(longestComboMilestone / 5);
  coins += comboMilestones * COMBO_COIN_REWARD;

  // 完美通关奖励（零失误）
  if (result.completed && result.mistakes === 0) {
    coins += PERFECT_CLEAR_REWARD;
  }

  // 速度奖励（用时少于一半时间额外奖励）
  if (result.completed && result.elapsedSeconds > 0) {
    const timeLimit = 90; // 近似时间限制
    if (result.elapsedSeconds < timeLimit * 0.5) {
      coins += 50; // 速度奖励
    }
  }

  return coins;
}

/**
 * 尝试从余额中扣除指定数量的代币
 * @returns 扣除后的新余额，如果余额不足返回 null
 */
export function trySpendCoins(currentCoins: number, cost: number): number | null {
  if (currentCoins < cost) return null;
  return currentCoins - cost;
}

/**
 * 增加代币
 */
export function addCoins(currentCoins: number, amount: number): number {
  return currentCoins + Math.max(0, amount);
}
