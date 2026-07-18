/**
 * 无尽模式 — 从已有关卡中随机抽取并程序化变异参数
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

import type { LevelConfig, RepairTheme } from './types.ts';
import type { SceneConfig } from '../cocos/scene/sceneConfigs.ts';

/** 无尽模式运行状态 */
export interface EndlessState {
  /** 当前第 N 关（从 1 开始） */
  readonly currentRound: number;
  /** 累计得分 */
  readonly totalScore: number;
  /** 历史最高分 */
  readonly highScore: number;
  /** 当前变异关卡配置 */
  readonly currentLevel: LevelConfig;
}

/** 简单伪随机 */
function simpleRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/**
 * 生成无尽模式的变异关卡配置
 *
 * @param baseLevel 基础关卡（从已有 21 关中抽取）
 * @param round 当前第几轮
 * @param rng 随机数生成器
 */
export function generateEndlessLevel(
  baseLevel: LevelConfig,
  round: number,
  rng: () => number,
): LevelConfig {
  // 逐渐缩短时间限制（每 5 关减 5 秒，最低 30 秒）
  const timeReduction = Math.floor((round - 1) / 5) * 5;
  const newTimeLimit = Math.max(30, baseLevel.timeLimitSeconds - timeReduction);

  // 随机调整 targetCoverage（0.5-0.95）
  const coverageVariation = 0.1 * (rng() - 0.5); // ±0.05
  const newCoverage = Math.max(0.5, Math.min(0.95, baseLevel.targetCoverage + coverageVariation));

  // 生成新的关卡 ID
  const newId = `endless.${round}.${baseLevel.id}`;

  return {
    ...baseLevel,
    id: newId,
    title: `无尽 #${round}: ${baseLevel.title}`,
    timeLimitSeconds: newTimeLimit,
    targetCoverage: Math.round(newCoverage * 100) / 100,
    // 保持其他配置不变
  };
}

/**
 * 从关卡列表中随机选择一个关卡
 */
export function pickRandomLevel(
  levels: readonly LevelConfig[],
  rng: () => number,
): LevelConfig {
  const index = Math.floor(rng() * levels.length);
  return levels[index];
}

/**
 * 计算无尽模式得分
 * @param round 通过的第几关
 * @param stars 该关获得的星数
 * @param elapsedSeconds 用时
 */
export function calcEndlessScore(round: number, stars: number, elapsedSeconds: number): number {
  // 基础分 = 关卡序号 × 100
  // 星级加成 = stars × 50
  // 速度加成 = max(0, (60 - elapsed) × 2)
  const base = round * 100;
  const starBonus = stars * 50;
  const speedBonus = Math.max(0, (60 - elapsedSeconds) * 2);
  return base + starBonus + speedBonus;
}

/**
 * 创建无尽模式的随机数生成器（基于时间种子）
 */
export function createEndlessRng(seed?: number): () => number {
  return simpleRandom(seed ?? Date.now());
}
