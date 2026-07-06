import test from 'node:test';
import assert from 'node:assert/strict';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';
import { scoreLevel } from '../assets/scripts/domain/scoring.ts';

// ==================== T007: 前 10 关 3 星条件放宽测试 ====================

test('scoreLevel: 前 10 关（chapter ≤ 2）3 星时间阈值为 95%', () => {
  // Lv1: chapter 1, timeLimit = 180s → 3 星阈值 = 180 × 0.95 = 171s
  const lv1 = getLevelConfig('level.01');
  assert.equal(lv1.chapter, 1);

  // 在 171s 内完成、有一些失误 → 应得 3 星
  const within95 = scoreLevel({
    level: lv1,
    coverage: lv1.targetCoverage,
    elapsedSeconds: 170, // ≤ 171s
    mistakes: lv1.maxMistakesForFiveStars * 2, // ≤ maxAllowed × 2
    longestCombo: 0,
  });
  assert.equal(within95.completed, true);
  assert.ok(within95.stars >= 3, `170s（≤95%）应至少 3 星，实际 ${within95.stars} 星`);

  // 超过 95% 但仍在 100% 以内 → 不应得 3 星（除非满足更高条件）
  const over95 = scoreLevel({
    level: lv1,
    coverage: lv1.targetCoverage,
    elapsedSeconds: 175, // > 171s
    mistakes: lv1.maxMistakesForFiveStars * 2,
    longestCombo: 0,
  });
  assert.equal(over95.completed, true);
  assert.ok(over95.stars < 3, `175s（>95%）应 < 3 星，实际 ${over95.stars} 星`);
});

test('scoreLevel: 前 10 关（chapter ≤ 2）3 星错误容限为 maxAllowed × 2', () => {
  // Lv6: chapter 2, maxMistakesForFiveStars = 8 → 3 星容限 = 8 × 2 = 16
  const lv6 = getLevelConfig('level.06');
  assert.equal(lv6.chapter, 2);

  // 16 个错误以内 → 应得 3 星
  const withinLimit = scoreLevel({
    level: lv6,
    coverage: lv6.targetCoverage,
    elapsedSeconds: Math.floor(lv6.timeLimitSeconds * 0.90), // ≤ 95%
    mistakes: 16, // = 8 × 2
    longestCombo: 0,
  });
  assert.equal(withinLimit.completed, true);
  assert.ok(withinLimit.stars >= 3, `16 错误（≤max×2）应至少 3 星，实际 ${withinLimit.stars} 星`);

  // 超过 16 个错误 → 不应得 3 星
  const overLimit = scoreLevel({
    level: lv6,
    coverage: lv6.targetCoverage,
    elapsedSeconds: Math.floor(lv6.timeLimitSeconds * 0.90),
    mistakes: 17, // > 8 × 2
    longestCombo: 0,
  });
  assert.equal(overLimit.completed, true);
  assert.ok(overLimit.stars < 3, `17 错误（>max×2）应 < 3 星，实际 ${overLimit.stars} 星`);
});

test('scoreLevel: 11+ 关（chapter > 2）3 星使用标准条件（timeRatio 0.90, max×2+2）', () => {
  // Lv11: chapter 3, timeLimit = 80s, maxMistakesForFiveStars = 3
  // 3 星阈值：时间 ≤ 80 × 0.90 = 72s，错误 ≤ 3 × 2 + 2 = 8
  const lv11 = getLevelConfig('level.11');
  assert.equal(lv11.chapter, 3);

  const withinStandard = scoreLevel({
    level: lv11,
    coverage: lv11.targetCoverage,
    elapsedSeconds: 70, // ≤ 72s
    mistakes: 8, // ≤ 3 × 2 + 2
    longestCombo: 0,
  });
  assert.equal(withinStandard.completed, true);
  assert.ok(withinStandard.stars >= 3, `标准条件内应至少 3 星，实际 ${withinStandard.stars} 星`);

  // 超过标准时间阈值
  const overTime = scoreLevel({
    level: lv11,
    coverage: lv11.targetCoverage,
    elapsedSeconds: 75, // > 72s
    mistakes: 8,
    longestCombo: 0,
  });
  assert.equal(overTime.completed, true);
  assert.ok(overTime.stars < 3, `超过 90% 时间应 < 3 星，实际 ${overTime.stars} 星`);
});

test('scoreLevel: 前 10 关新玩家轻松获得 3 星', () => {
  // 模拟新玩家：较慢但仍在前 95% 时间内完成，有一些失误
  for (let i = 0; i < 10; i++) {
    const level = levelConfigs[i];
    const chapter = level.chapter ?? 1;
    if (chapter > 2) continue; // 只测前 10 关

    const result = scoreLevel({
      level,
      coverage: level.targetCoverage + 0.05,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.90), // 90% 时间（在 95% 内）
      mistakes: Math.floor(level.maxMistakesForFiveStars * 1.5), // 1.5 倍允许失误（在 2 倍内）
      longestCombo: 2,
    });

    assert.equal(result.completed, true, `${level.id} 应完成`);
    assert.ok(result.stars >= 3, `${level.id}（chapter ${chapter}）新玩家应至少 3 星，实际 ${result.stars} 星`);
  }
});

test('scoreLevel: 前 10 关和后 11 关的 3 星条件差异', () => {
  // 使用相同的"中等表现"来对比
  // Lv1（chapter 1）vs Lv12（chapter 3）
  const lv1 = getLevelConfig('level.01');
  const lv12 = getLevelConfig('level.12');

  // Lv1: timeLimit=180, maxMistakes=10
  // 3 星：时间 ≤ 171s, 错误 ≤ 20
  const lv1Result = scoreLevel({
    level: lv1,
    coverage: lv1.targetCoverage,
    elapsedSeconds: 170, // ≤ 171s ✓
    mistakes: 18, // ≤ 20 ✓
    longestCombo: 0,
  });
  assert.ok(lv1Result.stars >= 3, `Lv1 宽松条件应得 3 星，实际 ${lv1Result.stars} 星`);

  // Lv12: timeLimit=75, maxMistakes=2
  // 3 星：时间 ≤ 67.5s, 错误 ≤ 2×2+2=6
  const lv12Result = scoreLevel({
    level: lv12,
    coverage: lv12.targetCoverage,
    elapsedSeconds: 70, // > 67.5s ✗
    mistakes: 5, // ≤ 6 ✓
    longestCombo: 0,
  });
  // 70s > 67.5s → 不满足 3 星时间条件
  assert.ok(lv12Result.stars < 3, `Lv12 标准条件应 < 3 星（时间超限），实际 ${lv12Result.stars} 星`);
});
