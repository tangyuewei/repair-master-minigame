import test from 'node:test';
import assert from 'node:assert/strict';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';
import { emptyProgress, applyLevelResult, isLevelUnlocked } from '../assets/scripts/domain/progress.ts';
import { scoreLevel } from '../assets/scripts/domain/scoring.ts';
import { toolConfigs } from '../assets/scripts/config/tools.ts';
import type { ProgressData } from '../assets/scripts/domain/types.ts';

// ==================== T008: 第 2 章解锁条件放宽测试 ====================

test('progress: 第 2 关（Lv6-Lv10）在 2★ 时即可解锁', () => {
  // 完成前 5 关，每关 2 星
  let progress = emptyProgress;
  for (let i = 0; i < 5; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.95),
      mistakes: level.maxMistakesForFiveStars * 2,
      longestCombo: 0,
    });
    assert.ok(result.stars >= 2, `${level.id} 应至少 2 星`);
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // Lv6 应解锁（需 Lv4、Lv5 均 ≥ 2★）
  const lv6 = getLevelConfig('level.06');
  assert.ok(isLevelUnlocked(progress, lv6), 'Lv6 应在 Lv4、Lv5 均 2★ 时解锁');

  // Lv7 应解锁（需 Lv4、Lv5 均 ≥ 2★）
  const lv7 = getLevelConfig('level.07');
  assert.ok(isLevelUnlocked(progress, lv7), 'Lv7 应在 Lv4、Lv5 均 2★ 时解锁');
});

test('progress: Lv8 在 Lv4-Lv6 均 2★ 时解锁', () => {
  let progress = emptyProgress;

  // 完成 Lv4-Lv6，每关 2 星
  for (let i = 3; i <= 5; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.95),
      mistakes: level.maxMistakesForFiveStars * 2,
      longestCombo: 0,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // 还需要完成 Lv1-Lv3 以解锁 Lv6
  for (let i = 0; i < 3; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.95),
      mistakes: level.maxMistakesForFiveStars * 2,
      longestCombo: 0,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  const lv8 = getLevelConfig('level.08');
  assert.ok(isLevelUnlocked(progress, lv8), 'Lv8 应在 Lv4-Lv6 均 2★ 时解锁');
});

test('progress: Lv9 在 Lv8 ≥ 2★ 时解锁', () => {
  let progress = emptyProgress;

  // 完成 Lv1-Lv8，每关 2 星
  for (let i = 0; i < 8; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.95),
      mistakes: level.maxMistakesForFiveStars * 2,
      longestCombo: 0,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  const lv9 = getLevelConfig('level.09');
  assert.ok(isLevelUnlocked(progress, lv9), 'Lv9 应在 Lv8 ≥ 2★ 时解锁');
});

test('progress: Lv10 在 Lv6-Lv9 均 2★ 时解锁', () => {
  let progress = emptyProgress;

  // 完成 Lv1-Lv9，每关 2 星
  for (let i = 0; i < 9; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.95),
      mistakes: level.maxMistakesForFiveStars * 2,
      longestCombo: 0,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  const lv10 = getLevelConfig('level.10');
  assert.ok(isLevelUnlocked(progress, lv10), 'Lv10 应在 Lv6-Lv9 均 2★ 时解锁');
});

test('progress: 第 3 章（Lv11+）仍需 4★ 解锁', () => {
  let progress = emptyProgress;

  // 完成 Lv8-Lv10，每关 3 星（不足 4★）
  for (let i = 7; i < 10; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.85),
      mistakes: level.maxMistakesForFiveStars,
      longestCombo: 3,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // Lv11 应未解锁（需 Lv8-Lv10 均 ≥ 4★）
  const lv11 = getLevelConfig('level.11');
  assert.ok(!isLevelUnlocked(progress, lv11), 'Lv11 在 Lv8-Lv10 仅 3★ 时不应解锁');
});

test('progress: 第 4 章（Lv16+）仍需 5★ 解锁', () => {
  let progress = emptyProgress;

  // 完成 Lv11-Lv15，每关 4 星（不足 5★）
  for (let i = 10; i < 15; i++) {
    const level = levelConfigs[i];
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.75),
      mistakes: Math.floor(level.maxMistakesForFiveStars * 0.8),
      longestCombo: 5,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // Lv16 应未解锁（需 Lv11-Lv15 均 ≥ 5★）
  const lv16 = getLevelConfig('level.16');
  assert.ok(!isLevelUnlocked(progress, lv16), 'Lv16 在 Lv11-Lv15 仅 4★ 时不应解锁');
});

test('progress: 第 2 章解锁条件放宽不影响后续章节', () => {
  // 验证：第 2 章 2★ 解锁是特例，第 3、4 章仍保持高标准
  const lv6 = getLevelConfig('level.06');
  const lv11 = getLevelConfig('level.11');
  const lv16 = getLevelConfig('level.16');

  // Lv6 需 2★
  assert.equal(lv6.unlockRequirement?.minStarsPerLevel, 2, 'Lv6 解锁需 2★');

  // Lv11 需 4★
  assert.equal(lv11.unlockRequirement?.minStarsPerLevel, 4, 'Lv11 解锁需 4★');

  // Lv16 需 5★
  assert.equal(lv16.unlockRequirement?.minStarsPerLevel, 5, 'Lv16 解锁需 5★');
});

test('progress: 新玩家从 Lv1 连续玩到 Lv10 的解锁流程', () => {
  let progress = emptyProgress;

  // 模拟新玩家：每关完成但表现一般（2-3 星）
  for (let i = 0; i < 10; i++) {
    const level = levelConfigs[i];

    // 先检查是否应该解锁
    const isUnlocked = isLevelUnlocked(progress, level);
    if (i < 5) {
      assert.ok(isUnlocked, `Lv${i + 1} 应在第 1 章自动解锁`);
    } else {
      // Lv6-Lv10 应在前置关卡 2★ 后解锁
      if (i === 5) {
        // Lv6 需 Lv4-Lv5 ≥ 2★
        assert.ok(isUnlocked, 'Lv6 应在 Lv4-Lv5 2★ 后解锁');
      }
    }

    // 完成关卡（2-3 星表现）
    const result = scoreLevel({
      level,
      coverage: level.targetCoverage + 0.05,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.90),
      mistakes: Math.floor(level.maxMistakesForFiveStars * 1.5),
      longestCombo: 2,
    });

    assert.ok(result.stars >= 2, `${level.id} 应至少 2 星`);
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // 完成 Lv10 后，应已解锁 Lv6-Lv10
  assert.ok(progress.unlockedLevelIds.includes('level.06'), 'Lv6 应已解锁');
  assert.ok(progress.unlockedLevelIds.includes('level.07'), 'Lv7 应已解锁');
  assert.ok(progress.unlockedLevelIds.includes('level.08'), 'Lv8 应已解锁');
  assert.ok(progress.unlockedLevelIds.includes('level.09'), 'Lv9 应已解锁');
  assert.ok(progress.unlockedLevelIds.includes('level.10'), 'Lv10 应已解锁');
});
