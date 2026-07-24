export interface ScoreInputV2 {
  readonly level: {
    readonly id: string;
    readonly chapter: number;
    readonly targetCoverage: number;
    readonly timeLimitSeconds: number;
    readonly maxMistakesForFiveStars: number;
    readonly difficultyRating?: number;
  };
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
}

export interface ScoreBreakdown {
  readonly completion: number;      // 0-100
  readonly timeEfficiency: number;  // 0-100
  readonly mistakeControl: number;  // 0-100
  readonly comboMastery: number;    // 0-100
  readonly perfectionBonus: number; // 0 or 20
}

export interface ScoreResultV2 {
  readonly levelId: string;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
  readonly stars: number; // 1-5
  readonly completed: boolean;
  readonly breakdown: ScoreBreakdown;
  readonly totalScore: number; // 综合分，用于排行榜等
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(v: number, min: number, max: number): number {
  return clamp((v - min) / (max - min), 0, 1);
}

export function scoreLevelV2(input: ScoreInputV2): ScoreResultV2 {
  const { level, coverage, elapsedSeconds, mistakes, longestCombo } = input;
  const completed = coverage >= level.targetCoverage;

  if (!completed) {
    return {
      levelId: level.id,
      coverage,
      elapsedSeconds,
      mistakes,
      longestCombo,
      stars: 0,
      completed: false,
      breakdown: { completion: 0, timeEfficiency: 0, mistakeControl: 0, comboMastery: 0, perfectionBonus: 0 },
      totalScore: 0,
    };
  }

  const timeLimit = level.timeLimitSeconds;
  const maxMistakes = level.maxMistakesForFiveStars;
  const theoreticalMaxCombo = Math.max(10, (level.difficultyRating ?? 5) * 2);

  // ── 四维评分 ──────────────────────────────────────────────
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

  const breakdown: ScoreBreakdown = {
    completion,
    timeEfficiency,
    mistakeControl,
    comboMastery,
    perfectionBonus,
  };

  // ── 星级判定 ──────────────────────────────────────────────
  const totalScore = completion * 0.2 + timeEfficiency * 0.25 + mistakeControl * 0.25 + comboMastery * 0.2 + perfectionBonus;

  let stars = 1;
  if (totalScore >= 30) stars = 2;   // 基本整洁
  if (totalScore >= 50) stars = 3;   // 高效/少失误/高连击 任一达标
  if (totalScore >= 70) stars = 4;   // 三维均衡优秀
  if (totalScore >= 85) stars = 5;   // 接近完美

  // 兜底：如果完成但极差，至少 1 星
  stars = clamp(stars, 1, 5);

  return {
    levelId: level.id,
    coverage,
    elapsedSeconds,
    mistakes,
    longestCombo,
    stars,
    completed: true,
    breakdown,
    totalScore,
  };
}

// 导出旧接口兼容层（可选）
export function scoreLevel(input: ScoreInputV2) {
  const r = scoreLevelV2(input);
  return {
    levelId: r.levelId,
    coverage: r.coverage,
    elapsedSeconds: r.elapsedSeconds,
    mistakes: r.mistakes,
    longestCombo: r.longestCombo,
    stars: r.stars,
    completed: r.completed,
    comboBonusScore: 0,
  };
}