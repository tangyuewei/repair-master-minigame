import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Analytics, type AnalyticsTransport } from '../assets/scripts/services/Analytics.ts';
import type { AnalyticsEvent, AnalyticsEventName } from '../assets/scripts/domain/types.ts';

function makeTransport(results: boolean[] = []) {
  const sent: AnalyticsEvent[][] = [];
  const transport: AnalyticsTransport = {
    send(events) {
      sent.push([...events]);
      return results.length > 0 ? results.shift()! : true;
    },
  };
  return { transport, sent };
}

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

// ── P2-4：本地队列 + 上报通道 ─────────────────────────────────
describe('Analytics 上报通道', () => {
  it('track 进待上报队列', () => {
    const { transport } = makeTransport();
    const a = new Analytics(undefined, { transport });
    a.track('level_start', { levelId: 1 });
    assert.equal(a.pendingCount(), 1);
  });

  it('flush 成功后清空队列（批量上报）', async () => {
    const { transport, sent } = makeTransport([true]);
    const a = new Analytics(undefined, { transport });
    a.track('level_start');
    a.track('level_complete');
    assert.equal(await a.flush(), true);
    assert.equal(a.pendingCount(), 0);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].length, 2);
  });

  it('flush 失败保留队列可重试（断网不丢）', async () => {
    const { transport, sent } = makeTransport([false, true]);
    const a = new Analytics(undefined, { transport });
    a.track('level_fail');
    assert.equal(await a.flush(), false);
    assert.equal(a.pendingCount(), 1);
    assert.equal(await a.flush(), true);
    assert.equal(a.pendingCount(), 0);
    assert.equal(sent.length, 2);
  });

  it('无 transport 时 flush 为空操作', async () => {
    const a = new Analytics();
    a.track('tool_use');
    assert.equal(await a.flush(), true);
    assert.equal(a.pendingCount(), 1);
  });

  it('队列上限丢弃最旧', () => {
    const a = new Analytics(undefined, { maxQueue: 2 });
    a.track('tool_use');
    a.track('tool_use');
    a.track('tool_use');
    assert.equal(a.pendingCount(), 2);
  });

  it('transport 抛异常视为失败但不中断', async () => {
    const a = new Analytics(undefined, {
      transport: {
        send: () => { throw new Error('network down'); },
      },
    });
    a.track('share_click');
    assert.equal(await a.flush(), false);
    assert.equal(a.pendingCount(), 1);
  });
});
