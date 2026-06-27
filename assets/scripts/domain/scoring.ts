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

  let stars = 3;
  const fastEnough = input.elapsedSeconds <= input.level.timeLimitSeconds * 0.75;
  const almostPerfectCoverage = input.coverage >= Math.min(0.99, input.level.targetCoverage + 0.08);
  const mistakeBudget = input.mistakes <= input.level.maxMistakesForFiveStars;
  const comboBonus = input.longestCombo >= 8;

  if (fastEnough) {
    stars += 1;
  }
  if ((almostPerfectCoverage && mistakeBudget) || comboBonus) {
    stars += 1;
  }
  if (input.mistakes > input.level.maxMistakesForFiveStars + 3) {
    stars -= 1;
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
