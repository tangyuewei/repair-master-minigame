import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY_BEATS_BY_CHAPTER, ALL_STORY_BEATS } from '../assets/scripts/config/storyBeats.ts';

test('storyBeats: 五章故事节拍齐全', () => {
  for (let ch = 1; ch <= 5; ch++) {
    const beats = STORY_BEATS_BY_CHAPTER[ch];
    assert.ok(beats, `第${ch}章应有故事节拍`);
    assert.ok(beats.length >= 4, `第${ch}章至少 4 条节拍，实际 ${beats.length}`);
  }
});

test('storyBeats: 节拍 ID 全局唯一', () => {
  const ids = ALL_STORY_BEATS.map((b) => b.id);
  assert.equal(ids.length, new Set(ids).size, '节拍 ID 不应重复');
});

test('storyBeats: 扁平视图与章节视图一致', () => {
  const chapterTotal = Object.values(STORY_BEATS_BY_CHAPTER)
    .reduce((sum, beats) => sum + beats.length, 0);
  assert.equal(ALL_STORY_BEATS.length, chapterTotal);
});

test('storyBeats: 触发器与内容结构合法', () => {
  for (const beat of ALL_STORY_BEATS) {
    assert.ok(beat.id.length > 0);
    assert.ok(['level_start', 'coverage_reach', 'level_complete', 'tool_unlock', 'collection_unlock']
      .includes(beat.trigger.type), `未知触发器类型: ${beat.trigger.type}`);
    assert.ok(beat.content.text.length > 0, `${beat.id} 文案不能为空`);
    assert.ok(['narrator', 'tool_scraper', 'tool_brush', 'tool_sponge', 'tool_roller', 'client']
      .includes(beat.content.character), `未知角色: ${beat.content.character}`);
  }
});
