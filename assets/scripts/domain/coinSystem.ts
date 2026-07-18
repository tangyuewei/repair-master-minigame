/**
 * 代币经济系统 — 代币获取与消费
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

import type { LevelResult } from './types.ts';

/** 通关奖励配置 */
const STAR_REWARDS = [0, 10, 20, 30] as const; // 1星=10, 2星=20, 3星=30

/** 连击里程碑奖励 */
export const COMBO_COIN_REWARD = 5; // 每达到 x5 combo 额外 +5 币

/** 每日挑战完成奖励 */
export const DAILY_CHALLENGE_REWARD = 50;

/** 完美通关额外奖励（零失误） */
export const PERFECT_CLEAR_REWARD = 50;

/**
 * 计算通关应获得的代币数
 */
export function calcLevelCoins(
  result: LevelResult,
  longestComboMilestone: number,
): number {
  let coins = 0;

  // 通关星级奖励
  if (result.completed) {
    coins += STAR_REWARDS[Math.min(result.stars, 3)] ?? 30;
  }

  // 连击里程碑奖励（每达到 x5 combo 一次）
  const comboMilestones = Math.floor(longestComboMilestone / 5);
  coins += comboMilestones * COMBO_COIN_REWARD;

  // 完美通关奖励（零失误）
  if (result.completed && result.mistakes === 0) {
    coins += PERFECT_CLEAR_REWARD;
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
