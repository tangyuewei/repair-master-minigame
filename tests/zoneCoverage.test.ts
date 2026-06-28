import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneChecker, ZoneScratchCoverage } from '../assets/scripts/domain/zoneCoverage.ts';
import type { ScratchZone } from '../assets/scripts/domain/types.ts';

const centerZone: ScratchZone = {
  id: 'center-target',
  type: 'target',
  label: '中心区域',
  polygon: [
    { x: 0.3, y: 0.3 },
    { x: 0.7, y: 0.3 },
    { x: 0.7, y: 0.7 },
    { x: 0.3, y: 0.7 },
  ],
};

const forbiddenZone: ScratchZone = {
  id: 'forbidden-corner',
  type: 'forbidden',
  label: '禁区',
  mistakeWeight: 2,
  polygon: [
    { x: 0.8, y: 0.8 },
    { x: 1.0, y: 0.8 },
    { x: 1.0, y: 1.0 },
    { x: 0.8, y: 1.0 },
  ],
};

const sensitiveZone: ScratchZone = {
  id: 'sensitive-edge',
  type: 'sensitive',
  label: '敏感区域',
  mistakeWeight: 1,
  polygon: [
    { x: 0, y: 0 },
    { x: 0.15, y: 0 },
    { x: 0.15, y: 1 },
    { x: 0, y: 1 },
  ],
};

const preserveZone: ScratchZone = {
  id: 'preserve-icon',
  type: 'preserve',
  label: '保留区域',
  mistakeWeight: 3,
  polygon: [
    { x: 0.45, y: 0.45 },
    { x: 0.55, y: 0.45 },
    { x: 0.55, y: 0.55 },
    { x: 0.45, y: 0.55 },
  ],
};

test('ZoneChecker detects points in forbidden zones', () => {
  const checker = new ZoneChecker([centerZone, forbiddenZone, sensitiveZone]);

  // 点在禁区内
  const result1 = checker.checkPoint(0.9, 0.9);
  assert.equal(result1.isForbidden, true);
  assert.equal(result1.zone?.id, 'forbidden-corner');

  // 点在目标区（target 不算错误）
  const result2 = checker.checkPoint(0.5, 0.5);
  assert.equal(result2.isForbidden, false);
  assert.equal(result2.isSensitive, false);
  assert.equal(result2.isPreserve, false);

  // 点在敏感区
  const result3 = checker.checkPoint(0.05, 0.5);
  assert.equal(result3.isSensitive, true);
  assert.equal(result3.zone?.id, 'sensitive-edge');

  // 点在无区域
  const result4 = checker.checkPoint(0.2, 0.2);
  assert.equal(result4.isForbidden, false);
  assert.equal(result4.isSensitive, false);
  assert.equal(result4.isPreserve, false);
});

test('ZoneChecker detects preserve zones as forbidden', () => {
  const checker = new ZoneChecker([centerZone, preserveZone]);

  const result = checker.checkPoint(0.5, 0.5);
  assert.equal(result.isPreserve, true);
  assert.equal(result.zone?.id, 'preserve-icon');
});

test('ZoneChecker returns empty for no zones', () => {
  const checker = new ZoneChecker([]);
  assert.equal(checker.hasZones, false);

  const result = checker.checkPoint(0.5, 0.5);
  assert.equal(result.zone, null);
  assert.equal(result.isForbidden, false);
});

test('ZoneChecker uses bounding box for fast rejection', () => {
  // 点在禁区 bounding box 外，应快速排除
  const checker = new ZoneChecker([forbiddenZone]);

  // (0.1, 0.1) 远小于 forbiddenZone 的 minX=0.8
  const result = checker.checkPoint(0.1, 0.1);
  assert.equal(result.isForbidden, false);
});

test('ZoneScratchCoverage without zones behaves like base coverage', () => {
  const coverage = new ZoneScratchCoverage({ widthCells: 20, heightCells: 20 });

  const result = coverage.applyStrokeWithZones([{ x: 0.5, y: 0.5 }], 0.1);
  assert.ok(result.changedCells > 0);
  assert.equal(result.zoneMistake, false);
  assert.equal(result.hitForbiddenZones.length, 0);
  assert.equal(result.hitSensitiveZones.length, 0);
  assert.equal(result.mistakeWeight, 0);

  // 重复刮同一位置不增加
  const repeat = coverage.applyStrokeWithZones([{ x: 0.5, y: 0.5 }], 0.1);
  assert.equal(repeat.changedCells, 0);
});

test('ZoneScratchCoverage detects forbidden zone hits', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [centerZone, forbiddenZone],
  });

  // 刮禁区
  const result = coverage.applyStrokeWithZones([{ x: 0.9, y: 0.9 }], 0.1);
  assert.equal(result.zoneMistake, true);
  assert.ok(result.hitForbiddenZones.includes('forbidden-corner'));
  assert.ok(result.mistakeWeight > 0);
});

test('ZoneScratchCoverage detects sensitive zone hits', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [centerZone, sensitiveZone],
  });

  // 刮敏感区
  const result = coverage.applyStrokeWithZones([{ x: 0.05, y: 0.5 }], 0.1);
  assert.equal(result.zoneMistake, false); // sensitive 不算 zoneMistake
  assert.ok(result.hitSensitiveZones.includes('sensitive-edge'));
  assert.ok(result.mistakeWeight > 0);
});

test('ZoneScratchCoverage detects preserve zone hits as forbidden', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [centerZone, preserveZone],
  });

  // 刮保留区
  const result = coverage.applyStrokeWithZones([{ x: 0.5, y: 0.5 }], 0.1);
  assert.equal(result.zoneMistake, true); // preserve 视为 forbidden
  assert.ok(result.hitForbiddenZones.includes('preserve-icon'));
});

test('ZoneScratchCoverage multiple zone hits — forbidden blocks entire stroke', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [forbiddenZone, sensitiveZone],
  });

  // 一条 stroke 穿过多个区域 — 只要有一个 forbidden，整个 stroke 被拒绝
  const result = coverage.applyStrokeWithZones([
    { x: 0.05, y: 0.5 },
    { x: 0.9, y: 0.9 },
  ], 0.15);

  assert.equal(result.zoneMistake, true);
  assert.ok(result.hitForbiddenZones.includes('forbidden-corner'));
  // sensitive 不会单独报告 — 整个 stroke 被 forbidden 阻断
  assert.equal(result.hitSensitiveZones.length, 0);
  assert.equal(result.changedCells, 0, '命中 forbidden 不应有任何覆盖变化');
});

test('ZoneScratchCoverage sensitive-only stroke allows erase with warning', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [sensitiveZone],
  });

  // 只命中敏感区域 — 允许刮擦，但记录警告
  const result = coverage.applyStrokeWithZones([
    { x: 0.05, y: 0.5 },
  ], 0.15);

  assert.equal(result.zoneMistake, false);
  assert.ok(result.hitSensitiveZones.includes('sensitive-edge'));
  assert.ok(result.changedCells > 0, '敏感区域应允许刮擦但记录警告');
});

test('ZoneScratchCoverage coverage calculation works independently of zones', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [forbiddenZone],
  });

  // 在 target 区域刮
  coverage.applyStrokeWithZones([{ x: 0.5, y: 0.5 }], 0.1);
  const cov1 = coverage.coverageRatio;
  assert.ok(cov1 > 0);

  // 在 forbidden 区域刮 — coverage 仍然增加（因为 scratch 物理上发生）
  coverage.applyStrokeWithZones([{ x: 0.9, y: 0.9 }], 0.1);
  const cov2 = coverage.coverageRatio;
  assert.ok(cov2 >= cov1);
});

test('ZoneScratchCoverage reset clears all state', () => {
  const coverage = new ZoneScratchCoverage({
    widthCells: 20,
    heightCells: 20,
    zones: [forbiddenZone],
  });

  coverage.applyStrokeWithZones([{ x: 0.5, y: 0.5 }], 0.1);
  assert.ok(coverage.coverageRatio > 0);

  coverage.reset();
  assert.equal(coverage.coverageRatio, 0);
});
