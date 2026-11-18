import type { LevelConfig, LevelResult } from './types.ts';

export interface ScoreInput {
  readonly level: LevelConfig;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
  /** 连击奖励累计积分（来自 ComboBonusAccumulator） */
  readonly comboBonusScore?: number;
}

/** 前 15 关享受 5 星条件放宽 */
const FIVE_STAR_EASY_CHAPTER_MAX = 3;

/** 放宽系数：前 15 关（第1-3章） */
const EASY_MULT = {
  timeRatio: 0.75,      // 时间 ≤ 75%（原 60%）
  mistakeMult: 1.3,     // 错误上限 × 1.3
  minCombo: 3,          // 连击 ≥ 3（原 5）
  maxMistakeRatio: 1.5, // 错误率 ≤ 1.5（原 1.0）
} as const;

/** 标准系数：Lv16+ */
const NORMAL_MULT = {
  timeRatio: 0.60,
  mistakeMult: 1.0,
  minCombo: 5,
  maxMistakeRatio: 1.0,
} as const;

/** 前 10 关（chapter ≤ 2）的 3 星条件放宽 */
const EASY_THREE_STAR = {
  timeRatio: 0.95,        // 原 0.90
  mistakeMultiplier: 2.0, // 原 2.0 + 2（改为纯倍数）
} as const;

/** 11+ 关的 3 星条件（保持不变） */
const NORMAL_THREE_STAR = {
  timeRatio: 0.90,
  mistakeMultiplier: 2.0,
  mistakeBonus: 2,        // 额外 +2 容错
} as const;

interface FiveStarParams {
  readonly timeRatio: number;
  readonly mistakeMult: number;
  readonly minCombo: number;
  readonly maxMistakeRatio: number;
}

function getStarParams(level: LevelConfig): FiveStarParams {
  const chapter = level.chapter ?? 1;
  return chapter <= FIVE_STAR_EASY_CHAPTER_MAX ? EASY_MULT : NORMAL_MULT;
}

/**
 * 完成容差：与 ScratchBoard/GameApp 的触发阈值保持一致
 * （覆盖率浮点误差 + 视觉/逻辑网格差异，差 0.5% 以内视为完成）。
 */
const COVERAGE_EPSILON = 0.005;

export function scoreLevel(input: ScoreInput): LevelResult {
  const completed = input.coverage >= input.level.targetCoverage - COVERAGE_EPSILON;
  if (!completed) {
    return {
      levelId: input.level.id,
      coverage: roundRatio(input.coverage),
      elapsedSeconds: input.elapsedSeconds,
      mistakes: input.mistakes,
      longestCombo: input.longestCombo,
      stars: 0,
      completed: false,
      comboBonusScore: input.comboBonusScore ?? 0,
    };
  }

  const params = getStarParams(input.level);
  const maxAllowed = input.level.maxMistakesForFiveStars;
  const timeLimit = input.level.timeLimitSeconds;

  // 错误率：相对于关卡允许的最大失误数
  const mistakeRatio = maxAllowed > 0
    ? input.mistakes / maxAllowed
    : input.mistakes > 0 ? 999 : 0;

  // ── 星级判定（从低到高，逐层解锁）──────────────────────────────
  // 1 星：完成即 1 星
  let stars = 1;

  // 2 星：完成即可（任何错误都不影响 2 星）
  // 保持 1 星基线，让玩家至少有 1 星保底

  // 3 星：根据关卡章节使用不同条件
  // 前 10 关（chapter ≤ 2）：时间 ≤95%，错误 ≤ maxAllowed × 2
  // 11+ 关：时间 ≤90%，错误 ≤ maxAllowed × 2 + 2
  const chapter = input.level.chapter ?? 1;
  const isFirst10Levels = chapter <= 2;
  const threeStarTimeThreshold = timeLimit * (isFirst10Levels ? EASY_THREE_STAR.timeRatio : NORMAL_THREE_STAR.timeRatio);
  const threeStarMistakeThreshold = isFirst10Levels
    ? maxAllowed * EASY_THREE_STAR.mistakeMultiplier
    : maxAllowed * NORMAL_THREE_STAR.mistakeMultiplier + NORMAL_THREE_STAR.mistakeBonus;

  const timeOkFor3 = input.elapsedSeconds <= threeStarTimeThreshold;
  const mistakesOkFor3 = input.mistakes <= threeStarMistakeThreshold;
  if (timeOkFor3 && mistakesOkFor3) {
    stars = 3;
  }

  // 4 星：时间较快（≤75%）且错误不超过允许值 × 1.2，且有连击 ≥ 2
  // 错误率超过 1.5 直接封顶 3 星
  if (mistakeRatio > 1.5) {
    stars = Math.min(stars, 3);
  } else {
    const fastEnoughFor4 = input.elapsedSeconds <= timeLimit * 0.75;
    const fewMistakesFor4 = input.mistakes <= Math.ceil(maxAllowed * 1.2);
    const hasComboFor4 = input.longestCombo >= 2;
    if (fastEnoughFor4 && fewMistakesFor4 && hasComboFor4) {
      stars = 4;
    }
  }

  // 5 星：根据章节使用不同放宽系数
  // 前 15 关：时间≤75%、错误≤允许值×1.3、连击≥3、错误率≤1.5
  // Lv16+：  时间≤60%、错误≤允许值、   连击≥5、错误率≤1.0
  const fiveStarTimeRatio = params.timeRatio;
  const fiveStarMistakeLimit = Math.ceil(maxAllowed * params.mistakeMult);
  const fiveStarMinCombo = params.minCombo;
  const fiveStarMaxMistakeRatio = params.maxMistakeRatio;

  if (mistakeRatio > fiveStarMaxMistakeRatio) {
    stars = Math.min(stars, 4);
  } else {
    const veryFast = input.elapsedSeconds <= timeLimit * fiveStarTimeRatio;
    const veryFewMistakes = input.mistakes <= fiveStarMistakeLimit;
    const hasCombo = input.longestCombo >= fiveStarMinCombo;
    if (veryFast && veryFewMistakes && hasCombo) {
      stars = 5;
    }
  }

  return {
    levelId: input.level.id,
    coverage: roundRatio(input.coverage),
    elapsedSeconds: input.elapsedSeconds,
    mistakes: input.mistakes,
    longestCombo: input.longestCombo,
    stars: clamp(stars, 1, 5),
    completed: true,
    comboBonusScore: input.comboBonusScore ?? 0,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundRatio(value: number): number {
  return Math.round(value * 100) / 100;
}

// ── 四维评分诊断（原 scoringV2，P1-3 并入）──────────────────────
// 星级只有一套规则（上方 scoreLevel）；breakdown 仅用于结算页展示/埋点分析。

export interface ScoreBreakdown {
  readonly completion: number;      // 0-100
  readonly timeEfficiency: number;  // 0-100
  readonly mistakeControl: number;  // 0-100
  readonly comboMastery: number;    // 0-100
  readonly perfectionBonus: number; // 0 or 20
  readonly totalScore: number;      // 综合分（排行榜/分析用）
}

/**
 * 计算四维评分诊断（不产生第二套星级规则）。
 */
export function explainScore(input: ScoreInput): ScoreBreakdown {
  const { level, coverage, elapsedSeconds, mistakes, longestCombo } = input;
  const timeLimit = level.timeLimitSeconds;
  const maxMistakes = level.maxMistakesForFiveStars;
  const theoreticalMaxCombo = Math.max(10, level.difficultyRating * 2);

  // 1. 完成度 (0-100)：覆盖率 / 目标覆盖率，上限 100
  const completion = Math.min(100, (coverage / level.targetCoverage) * 100);

  // 2. 时间效率 (0-100)：剩余时间占比
  const remainingRatio = Math.max(0, (timeLimit - elapsedSeconds) / timeLimit);
  const timeEfficiency = clamp(Math.round(remainingRatio * 100), 0, 100);

  // 3. 失误控制 (0-100)：0 失误=100，每增加一个失误扣分
  const mistakeAllowance = Math.max(1, maxMistakes * 2);
  const mistakeControl = mistakes === 0 ? 100 : clamp(Math.round(100 * (1 - mistakes / mistakeAllowance)), 0, 100);

  // 4. 连击掌握 (0-100)：最长连击 / 理论最大连击
  const comboMastery = clamp(Math.round((longestCombo / theoreticalMaxCombo) * 100), 0, 100);

  // 5. 完美奖励 (0 或 20)：零失误 + 连击 ≥ 10
  const perfectionBonus = (mistakes === 0 && longestCombo >= 10) ? 20 : 0;

  const totalScore = completion * 0.2 + timeEfficiency * 0.25 + mistakeControl * 0.25 + comboMastery * 0.2 + perfectionBonus;

  return { completion, timeEfficiency, mistakeControl, comboMastery, perfectionBonus, totalScore };
}
