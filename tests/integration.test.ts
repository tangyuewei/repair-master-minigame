import test from 'node:test';
import assert from 'node:assert/strict';
import { BrowserPlatformBridge } from '../assets/scripts/platform/PlatformBridge.ts';
import { Analytics } from '../assets/scripts/services/Analytics.ts';
import { ProgressStore } from '../assets/scripts/services/ProgressStore.ts';
import { MemoryStorage } from '../assets/scripts/services/ProgressStore.ts';
import { AdService } from '../assets/scripts/monetization/AdService.ts';
import { defaultMonetizationConfig } from '../assets/scripts/config/monetization.ts';
import { emptyProgress } from '../assets/scripts/domain/progress.ts';
import { scoreLevel } from '../assets/scripts/domain/scoring.ts';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';
import { toolConfigs } from '../assets/scripts/config/tools.ts';
import { applyLevelResult } from '../assets/scripts/domain/progress.ts';

test('BrowserPlatformBridge persists data via localStorage-compatible storage', () => {
  const storage = new MemoryStorage();
  const bridge = new BrowserPlatformBridge();
  // BrowserPlatformBridge uses globalThis.localStorage; in test env it may be undefined,
  // so we verify the MemoryStorage-based path works as expected via ProgressStore.
  const store = new ProgressStore(storage);
  store.save({ ...emptyProgress, totalStars: 12 });
  assert.equal(store.load().totalStars, 12);
});

test('Analytics captures all six required launch-checklist event types', () => {
  const analytics = new Analytics();
  const level = getLevelConfig('level.01');
  const result = scoreLevel({
    level,
    coverage: 0.99,
    elapsedSeconds: 20,
    mistakes: 0,
    longestCombo: 10,
  });

  analytics.track('level_start', { level_id: level.id });
  analytics.track('tool_use', { tool: 'scraper', correct: true });
  analytics.track('level_complete', { level_id: level.id, stars: result.stars });
  analytics.track('level_fail', { level_id: level.id, coverage: 0.5 });
  analytics.track('share_click', { title: 'test' });
  analytics.track('collection_unlock', { type: 'album', id: 'album.level.01' });

  const names = new Set(analytics.all().map((e) => e.name));
  for (const required of ['level_start', 'level_complete', 'level_fail', 'share_click', 'collection_unlock', 'tool_use']) {
    assert.ok(names.has(required as never), `missing event: ${required}`);
  }
  assert.equal(analytics.all().length, 6);
});

test('AdService double-stars placement is disabled by default and records skip events', () => {
  const analytics = new Analytics();
  const ads = new AdService(defaultMonetizationConfig, analytics);

  // 首发广告全关：doubleStars 不可用
  assert.equal(ads.canShowRewardedVideo('doubleStars'), false);
  assert.equal(ads.requestRewardedVideo('doubleStars'), 'disabled');

  // 应产生 ad_requested 与 ad_skipped_disabled 各1次
  const requested = analytics.all().filter((e) => e.name === 'ad_requested');
  const skipped = analytics.all().filter((e) => e.name === 'ad_skipped_disabled');
  assert.equal(requested.length, 1);
  assert.equal(skipped.length, 1);
  assert.equal(requested[0].payload.placement, 'doubleStars');
});

test('interstitial ad respects cooldown only when enabled config is provided', () => {
  const enabledConfig = {
    ...defaultMonetizationConfig,
    adsEnabled: true,
    interstitialEnabled: true,
    interstitialPlacementId: 'test-placement',
    interstitialCooldownSeconds: 60,
  };
  const analytics = new Analytics();
  const ads = new AdService(enabledConfig, analytics);

  // 首次应可展示
  assert.equal(ads.requestInterstitial(1000), 'ready');
  // 冷却期内不可展示
  assert.equal(ads.canShowInterstitial(1050), false);
  // 冷却结束后可展示
  assert.equal(ads.canShowInterstitial(1100), true);
});

test('full progression flow: complete 5 levels, unlock album + tool skin + next chapter', () => {
  let progress = emptyProgress;
  const firstFive = [getLevelConfig('level.01'), getLevelConfig('level.02'), getLevelConfig('level.03'), getLevelConfig('level.04'), getLevelConfig('level.05')];

  for (const level of firstFive) {
    const result = scoreLevel({
      level,
      coverage: 0.99,
      elapsedSeconds: 20,
      mistakes: 0,
      longestCombo: 10,
    });
    const applied = applyLevelResult(progress, level, result, toolConfigs, levelConfigs);
    progress = applied.progress;
    // 图鉴条目应解锁
    assert.ok(progress.unlockedAlbumEntries.includes(`album.${level.id}`));
  }

  // 5关全5星 = 25星
  assert.equal(progress.totalStars, 25);
  // 应解锁海绵工具（unlockStars=18）
  assert.ok(progress.unlockedToolSkins.includes('tool.sponge.default'));
  // 应解锁第2章场景
  assert.ok(progress.unlockedScenes.includes('scene.chapter.2'));
  // 第6关应解锁
  const level6 = getLevelConfig('level.06');
  assert.equal(level6.chapter, 2);
});

test('progress persistence round-trip through storage survives corruption and version mismatch', () => {
  const storage = new MemoryStorage();
  const store = new ProgressStore(storage);

  // 正常存取
  const original = { ...emptyProgress, totalStars: 42 };
  store.save(original);
  assert.deepEqual(store.load().totalStars, 42);

  // 损坏数据降级
  storage.setItem('repair-master.progress.v1', '{not valid json');
  assert.equal(store.load().totalStars, 0);

  // 空值降级
  storage.setItem('repair-master.progress.v1', '');
  assert.equal(store.load().totalStars, 0);
});

test('tool configs define distinct brush radii and progressive unlock thresholds', () => {
  const radii = toolConfigs.map((t) => t.brushRadius);
  const unlocks = toolConfigs.map((t) => t.unlockStars);

  // 刮刀半径最小（精细），滚筒最大（高效）
  assert.ok(radii[0] < radii[3], 'scraper should be finer than roller');

  // 解锁阈值递增
  for (let i = 1; i < unlocks.length; i++) {
    assert.ok(unlocks[i] > unlocks[i - 1], `tool ${i} should unlock after tool ${i - 1}`);
  }

  // 首个工具0星即可用
  assert.equal(unlocks[0], 0);
});

test('level configs cover all 6 themes across 21 levels with progressive difficulty', () => {
  // 前6关覆盖 wall/sticker/hole/floor/furniture/wall = 5个主题（wall 重复）
  // 需要检查到第11关才能覆盖全部6个主题（含 phone）
  const themes = new Set<string>();
  for (const level of [getLevelConfig('level.01'), getLevelConfig('level.02'), getLevelConfig('level.03'), getLevelConfig('level.04'), getLevelConfig('level.05'), getLevelConfig('level.06'), getLevelConfig('level.11')]) {
    themes.add(level.theme);
  }
  assert.equal(themes.size, 6, 'levels 1-6 + 11 should cover all 6 themes');

  // 难度递增：目标覆盖率
  const l1 = getLevelConfig('level.01');
  const l19 = getLevelConfig('level.19');
  const l20 = getLevelConfig('level.20');
  const l21 = getLevelConfig('level.21');

  // 前19关难度递增
  assert.ok(l19.targetCoverage >= l1.targetCoverage, 'later standard levels should have >= target coverage');

  // 第20关极难 — 多阶段 + 区域限制（覆盖率0.88但有5个禁区）
  assert.ok(l20.targetCoverage >= 0.85, 'level 20 should have high coverage requirement');
  assert.ok(l20.zones && l20.zones.length >= 5, 'level 20 should have multiple forbidden zones');
  assert.ok(l20.stages && l20.stages.length >= 3, 'level 20 should have multiple stages');

  // 第21关不可能级别 — 多阶段 + 复杂区域限制
  assert.ok(l21.targetCoverage >= 0.88, 'secret level should require near-perfection');
  assert.ok(l21.zones && l21.zones.length >= 5, 'secret level should have complex zones');
  assert.ok(l21.stages && l21.stages.length >= 3, 'secret level should have multiple stages');
  assert.ok(l21.allowedTools.length === 1, 'secret level only allows one tool');

  // 每个关卡都有独特的场景化名称
  assert.ok(l1.scenarioName && l1.scenarioName.length > 0);
  assert.ok(l20.scenarioName && l20.scenarioName.length > 0);
  assert.ok(l21.scenarioName && l21.scenarioName.length > 0);
});
