import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  FIRST_REVEAL_THRESHOLD,
  MEMORY_FRAGMENT_THRESHOLDS,
  REVEAL_STAGE_THRESHOLDS,
  REVEAL_STAGE_ALPHA,
  computeRevealStage,
  revealStageAlpha,
  isMemoryFragmentThreshold,
  crossedRevealThresholds,
  RevealProgress,
} from '../assets/scripts/domain/reveal.ts';

describe('domain/reveal — 分层显影纯逻辑', () => {
  it('阈值升序且首显在碎片之前', () => {
    assert.strictEqual(FIRST_REVEAL_THRESHOLD, 0.08);
    assert.deepStrictEqual([...MEMORY_FRAGMENT_THRESHOLDS], [0.30, 0.60]);
    for (let i = 1; i < REVEAL_STAGE_THRESHOLDS.length; i++) {
      assert.ok(REVEAL_STAGE_THRESHOLDS[i] > REVEAL_STAGE_THRESHOLDS[i - 1]);
    }
  });

  it('computeRevealStage 覆盖全阶段边界', () => {
    assert.strictEqual(computeRevealStage(0), 0);
    assert.strictEqual(computeRevealStage(0.079), 0);
    assert.strictEqual(computeRevealStage(0.08), 1);
    assert.strictEqual(computeRevealStage(0.299), 1);
    assert.strictEqual(computeRevealStage(0.30), 2);
    assert.strictEqual(computeRevealStage(0.599), 2);
    assert.strictEqual(computeRevealStage(0.60), 3);
    assert.strictEqual(computeRevealStage(1.0), 3);
  });

  it('revealStageAlpha 单调递增且末阶段为满透明度', () => {
    for (let s = 0; s < REVEAL_STAGE_ALPHA.length - 1; s++) {
      assert.ok(revealStageAlpha(s as 0) < revealStageAlpha((s + 1) as 0));
    }
    assert.strictEqual(revealStageAlpha(3), 1.0);
  });

  it('isMemoryFragmentThreshold 只认 30%/60%', () => {
    assert.strictEqual(isMemoryFragmentThreshold(0.30), true);
    assert.strictEqual(isMemoryFragmentThreshold(0.60), true);
    assert.strictEqual(isMemoryFragmentThreshold(0.08), false);
    assert.strictEqual(isMemoryFragmentThreshold(0.90), false);
  });

  it('crossedRevealThresholds 捕获跳过整数百分点的跨越（修复 pct===30 漏触发）', () => {
    // 快速刮除：29% → 32% 直接跳过 30，旧精确匹配会漏掉
    assert.deepStrictEqual([...crossedRevealThresholds(0.29, 0.32)], [0.30]);
    // 一笔划直接跨两个阈值
    assert.deepStrictEqual([...crossedRevealThresholds(0.05, 0.65)], [0.08, 0.30, 0.60]);
    // 区间左开右闭：恰好等于阈值的 prev 不重复触发
    assert.deepStrictEqual([...crossedRevealThresholds(0.30, 0.35)], []);
    // 回退不触发（撤销场景）
    assert.deepStrictEqual([...crossedRevealThresholds(0.5, 0.2)], []);
  });

  it('RevealProgress 逐步推进与跳变都正确', () => {
    const rp = new RevealProgress();
    let r = rp.update(0.05);
    assert.strictEqual(r.stageChanged, false);
    assert.strictEqual(r.stage, 0);

    r = rp.update(0.12);
    assert.strictEqual(r.stageChanged, true);
    assert.strictEqual(r.stage, 1);
    assert.deepStrictEqual([...r.crossed], [0.08]);

    // 跳变跨两个阈值
    r = rp.update(0.70);
    assert.strictEqual(r.stageChanged, true);
    assert.strictEqual(r.stage, 3);
    assert.deepStrictEqual([...r.crossed], [0.30, 0.60]);
  });

  it('RevealProgress 撤销回退可降阶且不触发碎片', () => {
    const rp = new RevealProgress();
    rp.update(0.65);
    assert.strictEqual(rp.getStage(), 3);

    const r = rp.update(0.10); // 撤销后覆盖率跌回 10%
    assert.strictEqual(r.stageChanged, true);
    assert.strictEqual(r.stage, 1);
    assert.deepStrictEqual([...r.crossed], []); // 向下不触发碎片
  });

  it('RevealProgress.reset 归零', () => {
    const rp = new RevealProgress();
    rp.update(0.9);
    rp.reset();
    assert.strictEqual(rp.getStage(), 0);
    assert.strictEqual(rp.getLastCoverage(), 0);
  });
});
