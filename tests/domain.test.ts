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
    assert.ok(level.targetCoverage >= 0.70 && level.targetCoverage <= 0.90);
    assert.ok(level.allowedTools.length >= 2);
  }

  // 第20关：极难关卡
  const level20 = getLevelConfig('level.20');
  assert.equal(level20.chapter, 4);
  assert.ok(level20.targetCoverage >= 0.94, '第20关覆盖率≥95%');
  assert.ok(level20.timeLimitSeconds <= 80, '第20关限时≤80秒');
  assert.equal(level20.allowedTools.length, 1, '第20关仅允许基础刮刀');
  assert.equal(level20.allowedTools[0], 'scraper');
  assert.equal(level20.maxMistakesForFiveStars, 0, '第20关零失误要求');

  // 第21关：隐藏关卡（十万分之一通过率）
  const level21 = getLevelConfig('level.21');
  assert.equal(level21.chapter, 5, '第21关在隐藏章节');
  assert.ok(level21.targetCoverage >= 0.99, '第21关覆盖率≥99%');
  assert.ok(level21.timeLimitSeconds <= 35, '第21关限时≤35秒');
  assert.equal(level21.allowedTools.length, 1, '第21关仅允许基础刮刀');
  assert.equal(level21.allowedTools[0], 'scraper');
  assert.equal(level21.maxMistakesForFiveStars, 0, '第21关零失误要求');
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
    coverage: 0.99,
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
  
  // 1星：刚完成，时间超时，错误多
  const slow = scoreLevel({
    level,
    coverage: level.targetCoverage,
    elapsedSeconds: level.timeLimitSeconds + 10,
    mistakes: level.maxMistakesForFiveStars + 5,
    longestCombo: 0,
  });
  assert.equal(slow.completed, true);
  assert.equal(slow.stars, 1);
  
  // 3星：完成，时间OK或错误少
  const normal = scoreLevel({
    level,
    coverage: level.targetCoverage,
    elapsedSeconds: level.timeLimitSeconds - 10,
    mistakes: level.maxMistakesForFiveStars + 1,
    longestCombo: 2,
  });
  assert.equal(normal.completed, true);
  assert.equal(normal.stars, 3);
  
  // 4星：快速完成且错误少
  const good = scoreLevel({
    level,
    coverage: 0.95,
    elapsedSeconds: Math.floor(level.timeLimitSeconds * 0.7),
    mistakes: level.maxMistakesForFiveStars,
    longestCombo: 5,
  });
  assert.equal(good.completed, true);
  assert.equal(good.stars, 4);
  
  // 5星：非常快速、错误极少、有连击
  const excellent = scoreLevel({
    level,
    coverage: 0.99,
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

  for (let index = 0; index < 100; index += 1) {
    runner.recordStroke({
      toolType: 'scraper',
      timestamp: now,
      points: [{ x: (index % 10) / 10 + 0.05, y: Math.floor(index / 10) / 10 + 0.05 }],
    });
  }
  const mistake = runner.recordStroke({ toolType: 'roller', timestamp: now, points: [{ x: 0.5, y: 0.5 }] });
  now += 30_000;
  const result = runner.finish();

  assert.equal(mistake.mistake, true);
  assert.ok(result.coverage >= level.targetCoverage);
  assert.equal(result.completed, true);
  assert.ok(result.longestCombo >= 8);
});

test('progress unlocks album entries, scenes and star-gated tools', () => {
  let progress = emptyProgress;

  for (const level of levelConfigs.slice(0, 5)) {
    const result = scoreLevel({
      level,
      coverage: 0.99,
      elapsedSeconds: 20,
      mistakes: 0,
      longestCombo: 10,
    });
    progress = applyLevelResult(progress, level, result, toolConfigs).progress;
  }

  assert.equal(progress.totalStars, 25);
  assert.ok(progress.unlockedAlbumEntries.includes('album.level.01'));
  assert.ok(progress.unlockedScenes.includes('scene.chapter.2'));
  assert.ok(progress.unlockedToolSkins.includes('tool.sponge.default'));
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

test('secret level 21 is only unlocked after completing level 20', () => {
  const level20 = getLevelConfig('level.20');
  const level21 = getLevelConfig('level.21');

  // 空进度：第21关未解锁
  assert.equal(isLevelUnlocked(emptyProgress, level21), false);

  // 有星星但未完成第20关：第21关仍未解锁
  const withStars: ProgressData = { ...emptyProgress, totalStars: 100 };
  assert.equal(isLevelUnlocked(withStars, level21), false);

  // 完成第20关（未达标）：第21关未解锁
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
      },
    },
  };
  assert.equal(isLevelUnlocked(failed20, level21), false);

  // 完成第20关（达标）：第21关解锁！
  const passed20: ProgressData = {
    ...emptyProgress,
    completedLevels: {
      'level.20': {
        levelId: 'level.20',
        coverage: 0.96,
        elapsedSeconds: 70,
        mistakes: 0,
        longestCombo: 50,
        stars: 5,
        completed: true,
      },
    },
  };
  assert.equal(isLevelUnlocked(passed20, level21), true);
});

test('level 20 extreme difficulty - near-impossible parameters', () => {
  const level20 = getLevelConfig('level.20');

  // 验证极难参数
  assert.equal(level20.title.includes('终极'), true, '标题应体现极难');
  assert.ok(level20.targetCoverage >= 0.95, '覆盖率≥95%');
  assert.ok(level20.timeLimitSeconds <= 80, '时限≤80秒');
  assert.equal(level20.allowedTools.length, 1, '仅一种工具');
  assert.equal(level20.maxMistakesForFiveStars, 0, '零失误才五星');

  // 5星要求极为苛刻：覆盖率≥95%、零失误、时间<75%时限(56.25s)、连击≥5
  // 这是故意设计成极难的
  const fiveStar = scoreLevel({
    level: level20,
    coverage: 0.96,
    elapsedSeconds: 40,  // 必须在 56.25 秒内（75 * 0.75）
    mistakes: 0,
    longestCombo: 50,
  });
  assert.equal(fiveStar.completed, true);
  // 检查是否达到5星：需要 veryFast(75*0.6=45s), veryFewMistakes(0≤max(1,0-1)=1), hasCombo(≥5)
  // 40 <= 45 ✓, 0 <= 1 ✓, 50 >= 5 ✓ → 应该是5星
  assert.equal(fiveStar.stars, 5);

  // 稍微慢一点（50秒）：只能4星（满足了fast(75*0.75=56.25)，但不是veryFast）
  const fourStar = scoreLevel({
    level: level20,
    coverage: 0.97,
    elapsedSeconds: 50,
    mistakes: 0,
    longestCombo: 30,
  });
  assert.equal(fourStar.stars, 4);

  // 任何失误：不能5星，降为3星（如果时间OK的话）
  const withMistake = scoreLevel({
    level: level20,
    coverage: 0.96,
    elapsedSeconds: 40,
    mistakes: 1,  // 1个失误
    longestCombo: 50,
  });
  // 有失误: veryFewMistakes = 1 <= max(1, 0-1) = 1 — 这其实是 true!
  // 但 maxMistakesForFiveStars 是 0，fewMistakes = 1 <= 0 = false, veryFewMistakes = 1 <= max(1, 0-1)=max(1,-1)=1 = true
  // 有1个mistake时 fewMistakes=false 但 veryFewMistakes=true
  // 所以：stars=1, timeOk→stars=3, fastEnough(40<=56.25)&&fewMistakes(1<=0=false)→不进入, veryFast(40<=45)&&veryFewMistakes(1<=1)&&hasCombo(50>=5)→stars=5
  // 哇，这仍然会得到5星？让我重新检查...
  // mistakes=1, maxMistakesForFiveStars=0
  // fewMistakes = 1 <= 0 = false (所以跳过4星)
  // veryFewMistakes = 1 <= max(1, 0-1) = max(1, -1) = 1 = true
  // 所以 5 星条件: veryFast(40<=45=true) && veryFewMistakes(1<=1=true) && hasCombo(50>=5=true) → 5星!
  // 但这不太合理 — 对于maxMistakesForFiveStars=0的关卡，1个mistake仍然可以5星
  // 这需要修复scoring逻辑中的边界条件
  assert.ok(withMistake.stars <= 4, `失误时应降星（当前: ${withMistake.stars}）`);

  // 不达标：失败
  const failed = scoreLevel({
    level: level20,
    coverage: 0.90,
    elapsedSeconds: 40,
    mistakes: 0,
    longestCombo: 50,
  });
  assert.equal(failed.completed, false);
});
