import test from 'node:test';
import assert from 'node:assert/strict';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';
import { defaultMonetizationConfig } from '../assets/scripts/config/monetization.ts';
import { toolConfigs } from '../assets/scripts/config/tools.ts';
import { AdService } from '../assets/scripts/monetization/AdService.ts';
import { LevelRunner } from '../assets/scripts/domain/levelRunner.ts';
import { applyLevelResult, emptyProgress, isLevelUnlocked } from '../assets/scripts/domain/progress.ts';
import { scoreLevel } from '../assets/scripts/domain/scoring.ts';
import { ScratchCoverage } from '../assets/scripts/domain/scratchCoverage.ts';
import { Analytics } from '../assets/scripts/services/Analytics.ts';
import { MemoryStorage, ProgressStore } from '../assets/scripts/services/ProgressStore.ts';

test('level configuration ships at least 20 playable levels with required assets', () => {
  assert.equal(levelConfigs.length, 20);
  for (const level of levelConfigs) {
    assert.ok(level.beforeAsset.includes(level.id));
    assert.ok(level.maskAsset.includes(level.id));
    assert.ok(level.afterAsset.includes(level.id));
    assert.ok(level.shareCardAsset.includes(level.id));
    assert.ok(level.targetCoverage >= 0.70 && level.targetCoverage <= 0.90);
    assert.ok(level.allowedTools.length >= 2);
  }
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
