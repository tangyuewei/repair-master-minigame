import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert';
import { NarrativeEngine } from '../assets/scripts/domain/narrative.ts';
import type { StoryBeat } from '../assets/scripts/domain/narrative.ts';
import { ResourceLoader } from '../assets/scripts/cocos/ResourceLoader.ts';

describe('NarrativeIntegration', () => {
  afterEach(() => { mock.restoreAll(); });

  it('creates engine from JSON beats via ResourceLoader', async () => {
    const beats: StoryBeat[] = [
      { id: 'lv1_intro', trigger: { type: 'level_start', levelId: 1 }, content: { character: 'narrator', text: '开始故事' } },
      { id: 'lv1_mid_30', trigger: { type: 'coverage_reach', levelId: 1, percent: 30 }, content: { character: 'tool_scraper', text: '30%了' } },
    ];
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { beats } });
    });
    const loader = new ResourceLoader(mockLoad);
    const data = await loader.loadJson<{ beats: StoryBeat[] }>('stories/1');
    const engine = new NarrativeEngine(data.beats);
    assert.strictEqual(engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }).length, 1);
  });

  it('engine auto-marks beats as seen after retrieval', async () => {
    const beats: StoryBeat[] = [
      { id: 'lv1_intro', trigger: { type: 'level_start', levelId: 1 }, content: { character: 'narrator', text: '开始' } },
    ];
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { beats } });
    });
    const loader = new ResourceLoader(mockLoad);
    const data = await loader.loadJson<{ beats: StoryBeat[] }>('stories/1');
    const engine = new NarrativeEngine(data.beats);
    engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.deepStrictEqual(engine.getSeenBeatIds(), ['lv1_intro']);
    assert.strictEqual(engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }).length, 0);
  });

  it('multiple trigger types work correctly', async () => {
    const beats: StoryBeat[] = [
      { id: 'lv1_intro', trigger: { type: 'level_start', levelId: 1 }, content: { character: 'narrator', text: 'intro' } },
      { id: 'lv1_30', trigger: { type: 'coverage_reach', levelId: 1, percent: 30 }, content: { character: 'tool_scraper', text: '30%' } },
      { id: 'lv1_60', trigger: { type: 'coverage_reach', levelId: 1, percent: 60 }, content: { character: 'client', text: '60%' } },
      { id: 'lv1_outro', trigger: { type: 'level_complete', levelId: 1, stars: 3 }, content: { character: 'narrator', text: 'complete' } },
    ];
    const engine = new NarrativeEngine(beats);

    const intro = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.strictEqual(intro.length, 1);
    assert.strictEqual(intro[0].id, 'lv1_intro');

    const mid30 = engine.getTriggeredBeats({ type: 'coverage_reach', levelId: 1, percent: 30 });
    assert.strictEqual(mid30.length, 1);
    assert.strictEqual(mid30[0].id, 'lv1_30');

    const mid60 = engine.getTriggeredBeats({ type: 'coverage_reach', levelId: 1, percent: 60 });
    assert.strictEqual(mid60.length, 1);
    assert.strictEqual(mid60[0].id, 'lv1_60');

    const outro = engine.getTriggeredBeats({ type: 'level_complete', levelId: 1, stars: 3 });
    assert.strictEqual(outro.length, 1);
    assert.strictEqual(outro[0].id, 'lv1_outro');

    // After all retrieved, empty
    assert.strictEqual(engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }).length, 0);
  });

  it('restoreSeenBeats prevents re-retrieval', async () => {
    const beats: StoryBeat[] = [
      { id: 'lv1_intro', trigger: { type: 'level_start', levelId: 1 }, content: { character: 'narrator', text: 'start' } },
      { id: 'lv1_30', trigger: { type: 'coverage_reach', levelId: 1, percent: 30 }, content: { character: 'tool_scraper', text: '30%' } },
    ];
    const engine = new NarrativeEngine(beats);
    engine.restoreSeenBeats(['lv1_intro']);
    assert.strictEqual(engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }).length, 0);
    assert.strictEqual(engine.getTriggeredBeats({ type: 'coverage_reach', levelId: 1, percent: 30 }).length, 1);
  });
});