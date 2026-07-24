import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Analytics } from '../assets/scripts/services/Analytics.ts';
import type { AnalyticsEventName } from '../assets/scripts/domain/types.ts';

describe('Analytics', () => {
  it('tracks events with payload', () => {
    const analytics = new Analytics();
    analytics.track('level_start', { levelId: 'level.1' });
    const events = analytics.all();
    assert.strictEqual(events.length, 1);
    assert.strictEqual(events[0].name, 'level_start');
    assert.strictEqual(events[0].payload.levelId, 'level.1');
    assert.ok(events[0].timestamp > 0);
  });

  it('calls sink callback on each event', () => {
    const received: string[] = [];
    const analytics = new Analytics((e) => received.push(e.name));
    analytics.track('tool_use', { tool: 'scraper' });
    analytics.track('level_complete', { stars: 3 });
    assert.deepStrictEqual(received, ['tool_use', 'level_complete']);
  });

  it('supports all new event types', () => {
    const analytics = new Analytics();
    const newEvents: AnalyticsEventName[] = [
      'story_beat_viewed',
      'companion_unlocked',
      'companion_level_up',
      'companion_skill_triggered',
      'commission_accepted',
      'commission_completed',
      'commission_claimed',
      'card_unlocked',
      'undo_used',
    ];
    for (const name of newEvents) {
      analytics.track(name, { test: true });
    }
    assert.strictEqual(analytics.all().length, newEvents.length);
    assert.deepStrictEqual(
      analytics.all().map((e) => e.name),
      newEvents,
    );
  });

  it('returns copy of events array', () => {
    const analytics = new Analytics();
    analytics.track('level_start');
    const a = analytics.all();
    const b = analytics.all();
    assert.notStrictEqual(a, b);
    assert.deepStrictEqual(a, b);
  });
});
