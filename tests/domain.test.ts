import test from 'node:test';
import assert from 'node:assert/strict';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';
import { defaultMonetizationConfig } from '../assets/scripts/config/monetization.ts';
import { toolConfigs } from '../assets/scripts/config/tools.ts';
import type { ProgressData } from '../assets/scripts/domain/types.ts';
import { AdService } from '../assets/scripts/monetization/AdService.ts';
import { LevelRunner } from '../assets/scripts/domain/levelRunner.ts';
import { applyLevelResult, emptyProgress, isLevelUnlocked } from '../assets/scripts/domain/progress.ts';
import { scoreLevel } from '../assets/scripts/domain/scoring.ts';
import { ScratchCoverage } from '../assets/scripts/domain/scratchCoverage.ts';
import { Analytics } from '../assets/scripts/services/Analytics.ts';
import { MemoryStorage, ProgressStore } from '../assets/scripts/services/ProgressStore.ts';

test('level configuration ships 21 levels (including secret level 21) with required assets', () => {
  assert.equal(levelConfigs.length, 21);

  // 前19关：标准难度曲线
  for (let i = 0; i < 19; i++) {
    const level = levelConfigs[i];
    assert.ok(level.beforeAsset.includes(level.id));
    assert.ok(level.maskAsset.includes(level.id));
    assert.ok(level.afterAsset.includes(level.id));
    assert.ok(level.shareCardAsset.includes(level.id));
    // 完成门槛 ∈ [0.9, 1.0]：允许砍掉尾段 10% 最枯燥部分（Lv1 修复考古最小切片 = 0.9）
    assert.ok(
      level.targetCoverage >= 0.9 && level.targetCoverage <= 1.0,
      `关卡 ${level.id} targetCoverage 应在 [0.9, 1.0]，实际 ${level.targetCoverage}`,
    );
    // 每个关卡都有独特的场景化名称
    assert.ok(level.scenarioName && level.scenarioName.length > 0, `关卡 ${level.id} 应有场景化名称`);
  }

  // 第20关：极难关卡（多阶段 + 区域限制）
  const level20 = getLevelConfig('level.20');
  assert.equal(level20.chapter, 4);
  assert.equal(level20.targetCoverage, 1.0, '第20关目标覆盖率为100%');
  assert.ok(level20.allowedTools.length === 1, '第20关仅允许基础刮刀');
  assert.equal(level20.allowedTools[0], 'scraper');
  assert.equal(level20.maxMistakesForFiveStars, 0, '第20关零失误要求');
  assert.ok(level20.zones && level20.zones.length > 0, '第20关应有区域限制');
  assert.ok(level20.stages && level20.stages.length >= 3, '第20关应有多阶段');

  // 第21关：隐藏关卡（多阶段 + 复杂区域限制）
  const level21 = getLevelConfig('level.21');
  assert.equal(level21.chapter, 5, '第21关在隐藏章节');
  assert.equal(level21.targetCoverage, 1.0, '第21关目标覆盖率为100%');
  assert.ok(level21.allowedTools.length === 1, '第21关仅允许基础刮刀');
  assert.equal(level21.allowedTools[0], 'scraper');
  assert.equal(level21.maxMistakesForFiveStars, 0, '第21关零失误要求');
  assert.ok(level21.zones && level21.zones.length >= 5, '第21关应有复杂区域限制');
  assert.ok(level21.stages && level21.stages.length >= 3, '第21关应有多阶段');
});

test('scratch coverage increases only when strokes touch new cells', () => {
  const coverage = new ScratchCoverage({ widthCells: 20, heightCells: 20 });
  const first = coverage.applyStroke([{ x: 0.5, y: 0.5 }], 0.1);
  const second = coverage.applyStroke([{ x: 0.5, y: 0.5 }], 0.1);
  const outside = coverage.applyStroke([{ x: -0.1, y: 0.5 }], 0.1);

  assert.ok(first.changedCells > 0);
  assert.equal(second.changedCells, 0);
  assert.equal(outside.changedCells, 0);
  assert.equal(coverage.coverage, first.coverage);
});

test('scoreLevel awards five stars for fast clean repairs and fails under target coverage', () => {
  const level = getLevelConfig('level.01');
  const failed = scoreLevel({
    level,
    coverage: level.targetCoverage - 0.01,
    elapsedSeconds: 10,
    mistakes: 0,
    longestCombo: 10,
  });
  const perfect = scoreLevel({
    level,
    coverage: 1.0,
    elapsedSeconds: 20,
    mistakes: 0,
    longestCombo: 10,
  });

  assert.equal(failed.completed, false);
  assert.equal(failed.stars, 0);
  assert.equal(perfect.completed, true);
  assert.equal(perfect.stars, 5);
});

test('scoreLevel awards different stars based on performance', () => {
  const level = getLevelConfig('level.01');

  const slow = scoreLevel({
    level,
    coverage: level.targetCoverage,
    elapsedSeconds: level.timeLimitSeconds + 10,
    mistakes: level.maxMistakesForFiveStars + 5,
    longestCombo: 0,
  });
  assert.equal(slow.completed, true);
  assert.equal(slow.stars, 1);

  const normal = scoreLevel({
    level,
    coverage: level.targetCoverage,
    elapsedSeconds: level.timeLimitSeconds - 10,
    mistakes: level.maxMistakesForFiveStars + 1,
    longestCombo: 2,
  });
  assert.equal(normal.completed, true);
  assert.equal(normal.stars, 3);

  const good = scoreLevel({
    level,
    coverage: 1.0,
    elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.7),
    mistakes: level.maxMistakesForFiveStars,
    longestCombo: 2, // combo < 3 (EASY_MULT minCombo) → 无法获得 5 星
  });
  assert.equal(good.completed, true);
  assert.equal(good.stars, 4);

  const excellent = scoreLevel({
    level,
    coverage: 1.0,
    elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.5),
    mistakes: 0,
    longestCombo: 10,
  });
  assert.equal(excellent.completed, true);
  assert.equal(excellent.stars, 5);
});

test('LevelRunner tracks tool mistakes, combo and completion result', () => {
  let now = 1_000;
  const level = getLevelConfig('level.01');
  const runner = new LevelRunner({
    level,
    tools: toolConfigs,
    gridWidth: 12,
    gridHeight: 12,
    now: () => now,
  });
  runner.start();

  for (let index = 0; index < 144; index += 1) {
    runner.recordStroke({
      toolType: 'scraper',
      timestamp: now,
      points: [{ x: (index % 12 + 0.5) / 12, y: (Math.floor(index / 12) + 0.5) / 12 }],
    });
  }
  const mistake = runner.recordStroke({ toolType: 'roller', timestamp: now, points: [{ x: 0.5, y: 0.5 }] });
  now += 30_000;
  const result = runner.finish();

  assert.equal(mistake.mistake, true);
  assert.ok(result.coverage >= level.targetCoverage, `coverage ${result.coverage} should >= ${level.targetCoverage}`);
  assert.equal(result.completed, true);
  assert.ok(result.longestCombo >= 8);
});

test('progress unlocks album entries, scenes and star-gated tools', () => {
  let progress = emptyProgress;

  for (const level of levelConfigs.slice(0, 5)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: 20,
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  assert.equal(progress.totalStars, 25);
  assert.ok(progress.unlockedAlbumEntries.includes('album.level.01'));
  assert.ok(progress.unlockedScenes.includes('scene.chapter.2'));
  assert.ok(progress.unlockedToolSkins.includes('tool.sponge.default'));
  assert.ok(progress.unlockedLevelIds.includes('level.06'), 'Lv6 should be unlocked after completing Lv1-5 with 5 stars');
  assert.ok(progress.unlockedLevelIds.includes('level.07'), 'Lv7 should also be unlocked');
  assert.ok(!progress.unlockedLevelIds.includes('level.08'), 'Lv8 should NOT be unlocked yet (requires Lv6 completion ≥ 2★)');
  assert.equal(isLevelUnlocked(progress, getLevelConfig('level.06')), true);
});

test('ProgressStore survives save/load and falls back on corrupt data', () => {
  const storage = new MemoryStorage();
  const store = new ProgressStore(storage);
  store.save({ ...emptyProgress, totalStars: 7 });

  assert.equal(store.load().totalStars, 7);
  storage.setItem('repair-master.progress.v1', '{broken');
  assert.equal(store.load().totalStars, 0);
});

test('ad service records disabled ad attempts while launch config keeps ads off', () => {
  const analytics = new Analytics();
  const ads = new AdService(defaultMonetizationConfig, analytics);

  assert.equal(ads.requestRewardedVideo('doubleStars'), 'disabled');
  assert.equal(ads.requestInterstitial(1000), 'disabled');
  assert.equal(analytics.all().filter((event) => event.name === 'ad_skipped_disabled').length, 2);
});

test('secret level 21 is only unlocked after completing level 20 with 5★', () => {
  const level20 = getLevelConfig('level.20');
  const level21 = getLevelConfig('level.21');

  assert.equal(isLevelUnlocked(emptyProgress, level21), false);

  const withStars: ProgressData = { ...emptyProgress, totalStars: 100, unlockedLevelIds: [] };
  assert.equal(isLevelUnlocked(withStars, level21), false);

  const failed20: ProgressData = {
    ...emptyProgress,
    completedLevels: {
      'level.20': {
        levelId: 'level.20',
        coverage: 0.80,
        elapsedSeconds: 120,
        mistakes: 5,
        longestCombo: 10,
        stars: 3,
        completed: false,
        comboBonusScore: 0,
      },
    },
    unlockedLevelIds: [],
  };
  assert.equal(isLevelUnlocked(failed20, level21), false);

  const passed20: ProgressData = {
    ...emptyProgress,
    completedLevels: {
      'level.20': {
        levelId: 'level.20',
        coverage: 1.0,
        elapsedSeconds: 70,
        mistakes: 0,
        longestCombo: 50,
        stars: 5,
        completed: true,
        comboBonusScore: 0,
      },
    },
    unlockedLevelIds: [],
  };
  assert.equal(isLevelUnlocked(passed20, level21), true);
});

test('level 20 extreme difficulty - multi-stage with zones', () => {
  const level20 = getLevelConfig('level.20');

  assert.ok(level20.difficultyRating >= 10, '第20关难度评级应为10');
  assert.ok(level20.zones && level20.zones.length >= 5, '应有至少5个区域限制');
  assert.ok(level20.stages && level20.stages.length >= 3, '应有至少3个阶段');
  assert.equal(level20.allowedTools.length, 1, '仅一种工具');
  assert.equal(level20.allowedTools[0], 'scraper');
  assert.equal(level20.maxMistakesForFiveStars, 0, '零失误才五星');

  const fiveStar = scoreLevel({
    level: level20,
    coverage: 1.0,
    elapsedSeconds: 40,
    mistakes: 0,
    longestCombo: 50,
  });
  assert.equal(fiveStar.completed, true);
  assert.equal(fiveStar.stars, 5);

  const withMistake = scoreLevel({
    level: level20,
    coverage: 1.0,
    elapsedSeconds: 40,
    mistakes: 1,
    longestCombo: 50,
  });
  assert.ok(withMistake.stars <= 4, `失误时应降星（当前: ${withMistake.stars}）`);

  const failed = scoreLevel({
    level: level20,
    coverage: level20.targetCoverage - 0.05,
    elapsedSeconds: 40,
    mistakes: 0,
    longestCombo: 50,
  });
  assert.equal(failed.completed, false);
});

// ==================== Progressive Unlock Tests ====================

test('level 6 unlocks when Lv4 and Lv5 both have ≥3★', () => {
  let progress = emptyProgress;

  // 完美完成前5关（5星）
  for (const level of levelConfigs.slice(0, 5)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: 20,
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  assert.ok(progress.unlockedLevelIds.includes('level.06'), 'Lv6 should be unlocked');
  assert.equal(isLevelUnlocked(progress, getLevelConfig('level.06')), true);
});

test('level 11 requires total stars ≥25 and Lv8-Lv10 all ≥4★', () => {
  // 完成前10关，每关4星
  let progress = emptyProgress;
  for (const level of levelConfigs.slice(0, 10)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.7),
      mistakes: level.maxMistakesForFiveStars,
      longestCombo: 5,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  // 每关4星 = 40星，满足25星要求，Lv8-Lv10均为4星
  assert.ok(progress.unlockedLevelIds.includes('level.11'), 'Lv11 should be unlocked with 40 total stars and Lv8-10 at 4★');
});

test('level 16 requires total stars ≥40 and Lv11-Lv15 all ≥5★', () => {
  // 完美完成前15关（5星）
  let progress = emptyProgress;
  for (const level of levelConfigs.slice(0, 15)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.5),
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  assert.ok(progress.unlockedLevelIds.includes('level.16'), 'Lv16 should be unlocked after perfect Lv1-15');
});

test('level 20 requires Lv1-Lv18 all ≥5★', () => {
  // 完美完成前19关（5星）
  let progress = emptyProgress;
  for (const level of levelConfigs.slice(0, 19)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.5),
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  assert.ok(progress.unlockedLevelIds.includes('level.20'), 'Lv20 should be unlocked after Lv1-18 all 5★');
});

test('unlocked levels never lock back even if stars drop', () => {
  let progress = emptyProgress;

  // 完美完成前5关，解锁 Lv6-Lv8
  for (const level of levelConfigs.slice(0, 5)) {
    const result = scoreLevel({
      level,
      coverage: 1.0,
      elapsedSeconds: 20,
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs, levelConfigs).progress;
  }

  assert.ok(progress.unlockedLevelIds.includes('level.06'), 'Lv6 should be unlocked');

  // 重玩 Lv5，只拿1星（降低总星数）
  const level5 = getLevelConfig('level.05');
  const poorResult = scoreLevel({
    level: level5,
    coverage: level5.targetCoverage,
    elapsedSeconds: level5.timeLimitSeconds + 10,
    mistakes: level5.maxMistakesForFiveStars + 5,
    longestCombo: 0,
  });
  assert.equal(poorResult.stars, 1, 'poor performance should give low stars');

  progress = applyLevelResult(progress, level5, poorResult, toolConfigs, levelConfigs).progress;

  // Lv6 仍然已解锁，不会被锁回
  assert.ok(progress.unlockedLevelIds.includes('level.06'), 'Lv6 should still be unlocked (never lock back)');
  assert.equal(isLevelUnlocked(progress, getLevelConfig('level.06')), true, 'isLevelUnlocked should return true for previously unlocked level');
});

test('all levels 6-20 have unlock requirements defined', () => {
  for (let i = 6; i <= 20; i++) {
    const levelId = `level.${String(i).padStart(2, '0')}`;
    const level = getLevelConfig(levelId);
    assert.ok(level.unlockRequirement, `${levelId} should have unlockRequirement`);
  }
});

test('level 20 unlock requirement includes all Lv1-Lv18 at 3★', () => {
  const level20 = getLevelConfig('level.20');
  const req = level20.unlockRequirement;
  assert.ok(req, 'Lv20 should have unlock requirement');
  assert.equal(req.levelIds.length, 18, 'Lv20 should require 18 specific levels');
  assert.equal(req.minStarsPerLevel, 3, 'Lv20 should require 3 stars per level (not a 5★ content wall)');
});
