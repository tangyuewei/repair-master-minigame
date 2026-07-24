import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { NarrativeEngine } from '../assets/scripts/domain/narrative.ts';
import type { StoryBeat, StoryReward } from '../assets/scripts/domain/narrative.ts';

describe('NarrativeEngine', () => {
  const mockBeats: StoryBeat[] = [
    {
      id: 'lv1_intro',
      trigger: { type: 'level_start', levelId: 1 },
      content: { character: 'narrator', text: '开始故事' },
    },
    {
      id: 'lv1_mid_30',
      trigger: { type: 'coverage_reach', levelId: 1, percent: 30 },
      content: { character: 'tool_scraper', text: '30%了' },
    },
    {
      id: 'lv1_outro',
      trigger: { type: 'level_complete', levelId: 1, stars: 3 },
      content: { character: 'narrator', text: '结束' },
      rewards: [{ type: 'coin', id: 'coin', amount: 50 } as StoryReward],
    },
  ];

  let engine: NarrativeEngine;

  beforeEach(() => {
    engine = new NarrativeEngine(mockBeats);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('returns intro beat on level_start', () => {
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.strictEqual(beats.length, 1);
    assert.strictEqual(beats[0].id, 'lv1_intro');
  });

  it('returns mid beat when coverage reaches threshold', () => {
    const beats = engine.getTriggeredBeats({ type: 'coverage_reach', levelId: 1, percent: 30 });
    assert.strictEqual(beats.length, 1);
    assert.strictEqual(beats[0].id, 'lv1_mid_30');
  });

  it('does not repeat already seen beats', () => {
    engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }); // 第一次
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }); // 第二次
    assert.strictEqual(beats.length, 0);
  });

  it('marks beats as seen after retrieval', () => {
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    engine.markBeatsSeen(beats);
    assert.deepStrictEqual(engine.getSeenBeatIds(), ['lv1_intro']);
  });

  it('restoreSeenBeats restores previously seen beats', () => {
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    engine.markBeatsSeen(beats);
    const newEngine = new NarrativeEngine(mockBeats);
    newEngine.restoreSeenBeats(['lv1_intro']);
    const beats2 = newEngine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.strictEqual(beats2.length, 0);
  });

  it('returns empty for unmatched triggers', () => {
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 999 });
    assert.strictEqual(beats.length, 0);
  });

  it('includes rewards in returned beats', () => {
    const beats = engine.getTriggeredBeats({ type: 'level_complete', levelId: 1, stars: 3 });
    assert.strictEqual(beats.length, 1);
    assert.ok(beats[0].rewards);
    assert.strictEqual(beats[0].rewards!.length, 1);
    assert.strictEqual(beats[0].rewards![0].type, 'coin');
  });
});