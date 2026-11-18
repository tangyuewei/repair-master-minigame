import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDeviceTier, getTierSettings, resolveTierSettings } from '../assets/scripts/core/DeviceTier.ts';

test('DeviceTier: 高端机判定（2K 屏 + 8G + 8 核）', () => {
  const tier = detectDeviceTier({
    screenWidth: 1440, screenHeight: 3200, pixelRatio: 3.5,
    memoryGB: 8, cpuCores: 8,
  });
  assert.equal(tier, 'high');
});

test('DeviceTier: 低端机判定（720p 小屏 + 2G + 4 核）', () => {
  const tier = detectDeviceTier({
    screenWidth: 720, screenHeight: 1280, pixelRatio: 2,
    memoryGB: 2, cpuCores: 4,
  });
  assert.equal(tier, 'low');
});

test('DeviceTier: 中端机为默认落点', () => {
  const tier = detectDeviceTier({
    screenWidth: 1080, screenHeight: 2340, pixelRatio: 2.75,
    memoryGB: 4, cpuCores: 6,
  });
  assert.equal(tier, 'mid');
});

test('DeviceTier: 参数随档位单调递减（低载保帧）', () => {
  const low = getTierSettings('low');
  const mid = getTierSettings('mid');
  const high = getTierSettings('high');
  assert.ok(low.maxParticles < mid.maxParticles && mid.maxParticles < high.maxParticles);
  assert.ok(low.maxRipples < mid.maxRipples && mid.maxRipples < high.maxRipples);
  assert.ok(low.radarIntervalFrames > mid.radarIntervalFrames, '低端机刷新更稀疏');
  assert.ok(low.effectIntensity < high.effectIntensity);
});

test('DeviceTier: resolveTierSettings 一步到位', () => {
  const { tier, settings } = resolveTierSettings({
    screenWidth: 720, screenHeight: 1280, pixelRatio: 2,
    memoryGB: 2, cpuCores: 4,
  });
  assert.equal(tier, 'low');
  assert.equal(settings.maxParticles, 36);
});
