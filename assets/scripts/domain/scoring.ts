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

  // 重新设计的星级评分逻辑：错误率直接限制最高星数
  // 计算错误率：相对于关卡允许的最大失误数
  const maxAllowedMistakes = input.level.maxMistakesForFiveStars;
  const mistakeRatio = maxAllowedMistakes > 0
    ? input.mistakes / maxAllowedMistakes
    : input.mistakes > 0 ? 999 : 0; // 零容忍关卡，任何失误都极高

  let stars = 1; // 完成即1星

  // 2星条件：覆盖率达到目标即可
  // 任何错误都不影响2星获得

  // 3星条件：时间控制在限制内 且 错误不超过允许值的2倍
  const timeOk = input.elapsedSeconds <= input.level.timeLimitSeconds;
  const mistakesOkFor3 = input.mistakes <= maxAllowedMistakes * 2 + 2;
  if (timeOk && mistakesOkFor3) {
    stars = 3;
  }

  // 4星条件：快速完成 且 错误不超过允许值
  // 错误率超过1.5倍直接封顶3星
  if (mistakeRatio > 1.5) {
    stars = Math.min(stars, 3);
  } else {
    const fastEnough = input.elapsedSeconds <= input.level.timeLimitSeconds * 0.75;
    const fewMistakes = input.mistakes <= maxAllowedMistakes;
    if (fastEnough && fewMistakes) {
      stars = 4;
    }
  }

  // 5星条件：极快完成 且 错误极少 且 有连击
  // 错误率超过1.0直接封顶4星（不能超过允许的错误数）
  if (mistakeRatio > 1.0) {
    stars = Math.min(stars, 4);
  } else {
    const veryFast = input.elapsedSeconds <= input.level.timeLimitSeconds * 0.6;
    const veryFewMistakes = input.mistakes <= maxAllowedMistakes;
    const hasCombo = input.longestCombo >= 5;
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
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundRatio(value: number): number {
  return Math.round(value * 10000) / 10000;
}
