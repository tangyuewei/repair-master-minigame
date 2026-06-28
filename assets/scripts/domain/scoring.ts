import type { LevelConfig, LevelResult } from './types.ts';

export interface ScoreInput {
  readonly level: LevelConfig;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
}

export function scoreLevel(input: ScoreInput): LevelResult {
  const completed = input.coverage >= input.level.targetCoverage;
  if (!completed) {
    return {
      levelId: input.level.id,
      coverage: roundRatio(input.coverage),
      elapsedSeconds: input.elapsedSeconds,
      mistakes: input.mistakes,
      longestCombo: input.longestCombo,
      stars: 0,
      completed: false,
    };
  }

  // 重新设计的星级评分逻辑：更清晰、更公平
  let stars = 1; // 完成即1星
  
  // 2星条件：覆盖率达到目标即可（已完成）
  
  // 3星条件：时间控制在限制内 或 错误少于允许值
  const timeOk = input.elapsedSeconds <= input.level.timeLimitSeconds;
  const mistakesOk = input.mistakes <= input.level.maxMistakesForFiveStars + 2;
  if (timeOk || mistakesOk) {
    stars = 3;
  }
  
  // 4星条件：快速完成 且 错误少
  const fastEnough = input.elapsedSeconds <= input.level.timeLimitSeconds * 0.75;
  const fewMistakes = input.mistakes <= input.level.maxMistakesForFiveStars;
  if (fastEnough && fewMistakes) {
    stars = 4;
  }
  
  // 5星条件：快速完成 且 错误极少 且 有连击
  const veryFast = input.elapsedSeconds <= input.level.timeLimitSeconds * 0.6;
  // 修复：当 maxMistakesForFiveStars 为 0 时，veryFewMistakes 也必须是 0
  const veryFewMistakes = input.level.maxMistakesForFiveStars <= 0
    ? input.mistakes === 0
    : input.mistakes <= input.level.maxMistakesForFiveStars - 1;
  const hasCombo = input.longestCombo >= 5;
  if (veryFast && veryFewMistakes && hasCombo) {
    stars = 5;
  }

  return {
    levelId: input.level.id,
    coverage: roundRatio(input.coverage),
    elapsedSeconds: input.elapsedSeconds,
    mistakes: input.mistakes,
    longestCombo: input.longestCombo,
    stars: clamp(stars, 1, 5),
    completed: true,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundRatio(value: number): number {
  return Math.round(value * 10000) / 10000;
}
