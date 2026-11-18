import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiStageRunner, createRunner, LevelRunner } from '../assets/scripts/domain/levelRunner.ts';
import type { LevelConfig, ToolConfig } from '../assets/scripts/domain/types.ts';
import { toolConfigs } from '../assets/scripts/config/tools.ts';
import { getLevelConfig } from '../assets/scripts/config/levels.ts';

const mockToolConfigs: readonly ToolConfig[] = [
  { id: 'tool.scraper', type: 'scraper', displayName: '刮刀', brushRadius: 0.028, erasePower: 1, vibrationMs: 12, soundAsset: '', unlockStars: 0, skinId: 'scraper', abilityLabel: '精准刮除', specialAbility: 'precision', description: '精准刮除' },
  { id: 'tool.brush', type: 'brush', displayName: '刷子', brushRadius: 0.034, erasePower: 0.9, vibrationMs: 8, soundAsset: '', unlockStars: 5, skinId: 'brush', abilityLabel: '连击延长', specialAbility: 'comboMaster', description: '连击延长' },
  { id: 'tool.sponge', type: 'sponge', displayName: '海绵', brushRadius: 0.045, erasePower: 0.85, vibrationMs: 10, soundAsset: '', unlockStars: 12, skinId: 'sponge', abilityLabel: '脉冲波', specialAbility: 'pulse', description: '脉冲波' },
  { id: 'tool.roller', type: 'roller', displayName: '滚筒', brushRadius: 0.06, erasePower: 0.75, vibrationMs: 14, soundAsset: '', unlockStars: 20, skinId: 'roller', abilityLabel: '蒸汽碾压', specialAbility: 'steamroll', description: '蒸汽碾压' },
];

const singleStageLevel: LevelConfig = {
  id: 'test.single',
  chapter: 1,
  title: '单阶段测试',
  theme: 'wall',
  beforeAsset: '',
  maskAsset: '',
  afterAsset: '',
  shareCardAsset: '',
  targetCoverage: 0.5,
  timeLimitSeconds: 60,
  allowedTools: ['scraper', 'brush'],
  maxMistakesForFiveStars: 3,
  difficultyRating: 1,
  reward: { stars: 5, toolSkins: [], albumEntries: [], sceneUnlocks: [] },
};

const multiStageLevel: LevelConfig = {
  id: 'test.multi',
  chapter: 1,
  title: '多阶段测试',
  theme: 'wall',
  beforeAsset: '',
  maskAsset: '',
  afterAsset: '',
  shareCardAsset: '',
  targetCoverage: 0.5,
  timeLimitSeconds: 60,
  allowedTools: ['scraper', 'brush', 'sponge'],
  maxMistakesForFiveStars: 3,
  difficultyRating: 3,
  stages: [
    { stageId: 'scrape', name: '刮除旧漆', allowedTools: ['scraper'], targetCoverage: 0.3, switchToTool: 'scraper' },
    { stageId: 'brush', name: '刷底漆', allowedTools: ['brush'], targetCoverage: 0.6, switchToTool: 'brush' },
    { stageId: 'polish', name: '抛光', allowedTools: ['sponge'], targetCoverage: 0.9, switchToTool: 'sponge' },
  ],
  reward: { stars: 5, toolSkins: [], albumEntries: [], sceneUnlocks: [] },
};

test('MultiStageRunner tracks stages correctly', () => {
  let now = 1_000;
  const runner = new MultiStageRunner({
    level: multiStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  assert.equal(runner.getCurrentStage()?.stageId, 'scrape');
  assert.equal(runner.getCurrentStageIndex(), 0);
  assert.equal(runner.getStageCount(), 3);
});

test('MultiStageRunner transitions between stages on coverage threshold', () => {
  let now = 1_000;
  const runner = new MultiStageRunner({
    level: multiStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  // Use scraper to build up coverage
  for (let i = 0; i < 100; i += 1) {
    const result = runner.recordStroke({
      toolType: 'scraper',
      timestamp: now,
      points: [{ x: (i % 20) / 20 + 0.025, y: Math.floor(i / 20) / 20 + 0.025 }],
    });

    // Should stay in scrape stage until coverage >= 0.3
    if (runner.getCoverage() < 0.3) {
      assert.equal(result.currentStage, 'scrape');
    }
  }

  // Coverage should have exceeded first stage threshold
  assert.ok(runner.getCoverage() >= 0.3, `Coverage should be >= 0.3, got ${runner.getCoverage()}`);
});

test('MultiStageRunner detects wrong tool for current stage', () => {
  let now = 1_000;
  const runner = new MultiStageRunner({
    level: multiStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  // Stage 1 only allows scraper; using brush should be a mistake
  const result = runner.recordStroke({
    toolType: 'brush',
    timestamp: now,
    points: [{ x: 0.5, y: 0.5 }],
  });

  assert.equal(result.mistake, true, 'Using brush in scrape-only stage should be a mistake');
});

test('MultiStageRunner returns correct result on finish', () => {
  let now = 1_000;
  const runner = new MultiStageRunner({
    level: multiStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  for (let i = 0; i < 200; i += 1) {
    runner.recordStroke({
      toolType: 'scraper',
      timestamp: now,
      points: [{ x: (i % 20) / 20 + 0.025, y: Math.floor(i / 20) / 20 + 0.025 }],
    });
  }

  now += 30_000;
  const result = runner.finish();

  assert.ok(result.coverage >= 0.3, `Coverage should be >= 0.3, got ${result.coverage}`);
  assert.ok(result.mistakes >= 0);
  assert.ok(result.longestCombo > 0);
});

test('MultiStageRunner fallback works when stages are empty', () => {
  let now = 1_000;
  const runner = new MultiStageRunner({
    level: singleStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  const result = runner.recordStroke({
    toolType: 'scraper',
    timestamp: now,
    points: [{ x: 0.5, y: 0.5 }],
  });

  assert.equal(result.mistake, false);
  assert.ok(result.changedCells > 0);
});

test('createRunner returns LevelRunner for single-stage levels', () => {
  const runner = createRunner({
    level: singleStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
  });

  assert.ok(runner instanceof LevelRunner);
  assert.ok(!(runner instanceof MultiStageRunner));
});

test('createRunner returns MultiStageRunner for multi-stage levels', () => {
  const runner = createRunner({
    level: multiStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
  });

  assert.ok(runner instanceof MultiStageRunner);
});

test('LevelRunner works with zone detection', () => {
  let now = 1_000;
  const levelWithZones: LevelConfig = {
    ...singleStageLevel,
    zones: [
      { id: 'forbidden', type: 'forbidden', mistakeWeight: 2, polygon: [{ x: 0.8, y: 0.8 }, { x: 1, y: 0.8 }, { x: 1, y: 1 }, { x: 0.8, y: 1 }] },
    ],
  };

  const runner = new LevelRunner({
    level: levelWithZones,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  // Scratch in forbidden zone
  const result = runner.recordStroke({
    toolType: 'scraper',
    timestamp: now,
    points: [{ x: 0.9, y: 0.9 }],
  });

  assert.equal(result.zoneMistake, true, 'Scratching forbidden zone should be a zone mistake');
  assert.equal(result.mistake, true);
});

test('LevelRunner combo works with zone-aware strokes', () => {
  let now = 1_000;
  const runner = new LevelRunner({
    level: singleStageLevel,
    tools: mockToolConfigs,
    gridWidth: 20,
    gridHeight: 20,
    now: () => now,
  });

  runner.start();

  // Multiple successful strokes
  for (let i = 0; i < 50; i += 1) {
    runner.recordStroke({
      toolType: 'scraper',
      timestamp: now,
      points: [{ x: (i % 10) / 10 + 0.05, y: Math.floor(i / 10) / 10 + 0.05 }],
    });
  }

  const result = runner.finish();
  assert.ok(result.longestCombo >= 5, `Should have combo >= 5, got ${result.longestCombo}`);
});

test('existing LevelRunner tests still pass with the updated class', () => {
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