import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { DailyBoard } from '../assets/scripts/domain/dailyBoard.ts';
import type { CommissionTemplate } from '../assets/scripts/domain/dailyBoard.ts';

describe('DailyBoard', () => {
  const templates: CommissionTemplate[] = [
    { id: 'normal_1', type: 'normal', weight: 50, baseLevelId: 1, defaultRewards: { coins: 50, companionExp: 10 } },
    { id: 'timed_1', type: 'timed', weight: 25, baseLevelId: 2, defaultRewards: { coins: 100, companionExp: 20 } },
    { id: 'restricted_1', type: 'restricted', weight: 15, baseLevelId: 3, defaultRewards: { coins: 150, companionExp: 30 } },
    { id: 'tool_specific_1', type: 'tool_specific', weight: 10, baseLevelId: 4, defaultRewards: { coins: 200, companionExp: 40 } },
  ];

  afterEach(() => {
    mock.restoreAll();
  });

  it('generates 3 commissions per day', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    assert.strictEqual(commissions.length, 3);
  });

  it('same date returns same commissions', () => {
    const board = new DailyBoard(templates);
    const c1 = board.generateCommissions('2026-07-24');
    const c2 = board.generateCommissions('2026-07-24');
    assert.strictEqual(c1[0].id, c2[0].id);
    assert.strictEqual(c1[1].id, c2[1].id);
    assert.strictEqual(c1[2].id, c2[2].id);
  });

  it('different dates generate different commissions', () => {
    const board = new DailyBoard(templates);
    const c1 = board.generateCommissions('2026-07-24');
    const c2 = board.generateCommissions('2026-07-25');
    const ids1 = c1.map(x => x.id).sort();
    const ids2 = c2.map(x => x.id).sort();
    // 概率上不相同，至少允许不同
    assert.ok(!(ids1[0] === ids2[0] && ids1[1] === ids2[1] && ids1[2] === ids2[2]));
  });

  it('commission has correct variant overrides', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    for (const c of commissions) {
      assert.ok(c.variant !== undefined);
      if (c.template.type === 'timed') assert.ok(c.variant.timeLimit !== undefined);
      if (c.template.type === 'restricted') assert.ok(c.variant.forbiddenMistakes === 0);
      if (c.template.type === 'tool_specific') assert.ok(c.variant.forcedToolId !== undefined);
    }
  });

  it('commission ids follow date format', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    for (let i = 0; i < 3; i++) {
      assert.strictEqual(commissions[i].id, `commission_20260724_${i}`);
      assert.strictEqual(commissions[i].date, '2026-07-24');
    }
  });

  it('commissions start uncompleted and unclaimed', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    for (const c of commissions) {
      assert.strictEqual(c.completed, false);
      assert.strictEqual(c.claimed, false);
    }
  });
});