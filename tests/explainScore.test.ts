import { describe, it } from 'node:test';
import assert from 'node:assert';
import { explainScore, scoreLevel } from '../assets/scripts/domain/scoring.ts';
import type { LevelConfig, RewardConfig } from '../assets/scripts/domain/types.ts';

// P1-3：scoringV2 并入 domain/scoring.ts —— 星级唯一规则 scoreLevel，
// 四维诊断 explainScore（用于结算页展示/埋点，不产生第二套星级）。

function makeLevel(partial: Partial<LevelConfig>): LevelConfig {
  const reward: RewardConfig = { stars: 0, toolSkins: [], albumEntries: [], sceneUnlocks: [] };
  return {
    id: 'test',
    chapter: 1,
    title: '测试关',
    theme: 'wall',
    beforeAsset: '',
    maskAsset: '',
    afterAsset: '',
    shareCardAsset: '',
    targetCoverage: 0.7,
    timeLimitSeconds: 120,
    allowedTools: ['scraper'],
    maxMistakesForFiveStars: 3,
    reward,
    difficultyRating: 5,
    ...partial,
  };
}

describe('explainScore 四维诊断', () => {
  it('perfection bonus requires no mistakes AND combo >= 10', () => {
    const L = makeLevel({});
    const r1 = explainScore({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 10 });
    assert.strictEqual(r1.perfectionBonus, 20);
    const r2 = explainScore({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 1, longestCombo: 10 });
    assert.strictEqual(r2.perfectionBonus, 0);
    const r3 = explainScore({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 9 });
    assert.strictEqual(r3.perfectionBonus, 0);
  });

  it('returns totalScore and breakdown dimensions', () => {
    const r = explainScore({ level: makeLevel({}), coverage: 0.8, elapsedSeconds: 80, mistakes: 1, longestCombo: 8 });
    assert.ok(r.totalScore > 0);
    assert.ok(r.completion > 0);
    assert.ok(r.timeEfficiency > 0);
    assert.ok(r.mistakeControl > 0);
    assert.ok(r.comboMastery > 0);
    assert.ok([0, 20].includes(r.perfectionBonus));
  });

  it('诊断维度取值范围 0-100', () => {
    const r = explainScore({ level: makeLevel({}), coverage: 0.75, elapsedSeconds: 110, mistakes: 5, longestCombo: 1 });
    for (const v of [r.completion, r.timeEfficiency, r.mistakeControl, r.comboMastery]) {
      assert.ok(v >= 0 && v <= 100, `维度越界: ${v}`);
    }
  });
});

describe('scoreLevel 星级唯一规则（P1-3 统一后）', () => {
  it('未完成返回 0 星', () => {
    const r = scoreLevel({ level: makeLevel({}), coverage: 0.3, elapsedSeconds: 50, mistakes: 0, longestCombo: 5 });
    assert.strictEqual(r.stars, 0);
    assert.strictEqual(r.completed, false);
  });

  it('完成容差内视为完成（与触发阈值一致）', () => {
    const level = makeLevel({});
    const r = scoreLevel({ level, coverage: level.targetCoverage - 0.003, elapsedSeconds: 50, mistakes: 0, longestCombo: 5 });
    assert.strictEqual(r.completed, true, '0.5% 容差内应判完成');
  });
});
