import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { scoreLevelV2 } from '../assets/scripts/domain/scoringV2.ts';

interface MockLevelConfig {
  id: string; chapter: number; targetCoverage: number;
  timeLimitSeconds: number; maxMistakesForFiveStars: number;
  difficultyRating?: number;
}

function makeLevel(cfg: Partial<MockLevelConfig>): MockLevelConfig {
  return {
    id: 'test', chapter: 1, targetCoverage: 0.7,
    timeLimitSeconds: 120, maxMistakesForFiveStars: 3, ...cfg,
  };
}

describe('ScoringV2', () => {
  afterEach(() => { mock.restoreAll(); });

  it('incomplete level returns 0 stars', () => {
    const r = scoreLevelV2({ level: makeLevel({}), coverage: 0.3, elapsedSeconds: 50, mistakes: 0, longestCombo: 5 });
    assert.strictEqual(r.stars, 0);
    assert.strictEqual(r.completed, false);
  });

  it('gives 1 star for bare completion', () => {
    const r = scoreLevelV2({ level: makeLevel({}), coverage: 0.7, elapsedSeconds: 119, mistakes: 5, longestCombo: 0 });
    assert.strictEqual(r.completed, true);
    assert.strictEqual(r.stars, 1);
  });

  it('perfection bonus requires no mistakes AND combo >= 10', () => {
    const L = makeLevel({});
    const r1 = scoreLevelV2({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 10 });
    assert.strictEqual(r1.breakdown.perfectionBonus, 20);
    const r2 = scoreLevelV2({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 1, longestCombo: 10 });
    assert.strictEqual(r2.breakdown.perfectionBonus, 0);
    const r3 = scoreLevelV2({ level: L, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 9 });
    assert.strictEqual(r3.breakdown.perfectionBonus, 0);
  });

  it('returns totalScore and breakdown', () => {
    const r = scoreLevelV2({ level: makeLevel({}), coverage: 0.8, elapsedSeconds: 80, mistakes: 1, longestCombo: 8 });
    assert.ok(r.totalScore > 0);
    assert.ok('completion' in r.breakdown);
    assert.ok('timeEfficiency' in r.breakdown);
    assert.ok('mistakeControl' in r.breakdown);
    assert.ok('comboMastery' in r.breakdown);
    assert.ok('perfectionBonus' in r.breakdown);
  });
});