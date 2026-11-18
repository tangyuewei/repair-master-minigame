import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Boot, type BootStage } from '../assets/scripts/core/Boot.ts';

test('Boot: 按顺序执行全部阶段并上报进度', async () => {
  const order: string[] = [];
  const progress: Array<[number, string]> = [];
  const stages: BootStage[] = [
    { name: 'a', run: () => { order.push('a'); } },
    { name: 'b', run: () => { order.push('b'); } },
    { name: 'c', run: () => { order.push('c'); } },
  ];

  await new Boot(stages, { onProgress: (p, n) => progress.push([p, n]) }).run();

  assert.deepEqual(order, ['a', 'b', 'c']);
  assert.equal(progress[progress.length - 1][0], 100, '结束时进度 100');
  assert.equal(progress.length, 4, '每阶段一次 + done 一次');
});

test('Boot: 支持异步阶段', async () => {
  const order: string[] = [];
  const stages: BootStage[] = [
    { name: 'sync', run: () => { order.push('sync'); } },
    { name: 'async', run: async () => { await Promise.resolve(); order.push('async'); } },
  ];
  await new Boot(stages).run();
  assert.deepEqual(order, ['sync', 'async']);
});

test('Boot: 单阶段失败不阻断后续阶段', async () => {
  const order: string[] = [];
  const errors: Array<[string, unknown]> = [];
  const stages: BootStage[] = [
    { name: 'ok1', run: () => { order.push('ok1'); } },
    { name: 'boom', run: () => { throw new Error('stage failed'); } },
    { name: 'ok2', run: () => { order.push('ok2'); } },
  ];

  await new Boot(stages, { onError: (n, e) => errors.push([n, e]) }).run();

  assert.deepEqual(order, ['ok1', 'ok2'], '失败阶段之后的阶段照常执行');
  assert.equal(errors.length, 1);
  assert.equal(errors[0][0], 'boom');
});

test('Boot: 空阶段列表也触发 onDone', async () => {
  let done = false;
  await new Boot([], { onDone: () => { done = true; } }).run();
  assert.equal(done, true);
});
