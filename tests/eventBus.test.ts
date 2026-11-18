import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../assets/scripts/core/EventBus.ts';

interface TestEvents {
  ping: { n: number };
  hello: { name: string };
}

test('EventBus: on/emit 基本派发', () => {
  const bus = new EventBus<TestEvents>();
  const seen: number[] = [];
  bus.on('ping', (p) => seen.push(p.n));
  bus.emit('ping', { n: 1 });
  bus.emit('ping', { n: 2 });
  assert.deepEqual(seen, [1, 2]);
});

test('EventBus: 返回的取消函数可退订', () => {
  const bus = new EventBus<TestEvents>();
  const seen: number[] = [];
  const off = bus.on('ping', (p) => seen.push(p.n));
  bus.emit('ping', { n: 1 });
  off();
  bus.emit('ping', { n: 2 });
  assert.deepEqual(seen, [1]);
  assert.equal(bus.listenerCount('ping'), 0);
});

test('EventBus: once 只触发一次', () => {
  const bus = new EventBus<TestEvents>();
  let count = 0;
  bus.once('ping', () => count++);
  bus.emit('ping', { n: 1 });
  bus.emit('ping', { n: 2 });
  assert.equal(count, 1);
});

test('EventBus: offTarget 一次性解除对象全部订阅', () => {
  const bus = new EventBus<TestEvents>();
  const target = {};
  const seen: string[] = [];
  bus.on('ping', () => seen.push('ping'), target);
  bus.on('hello', () => seen.push('hello'), target);
  bus.on('ping', () => seen.push('other'));

  bus.offTarget(target);
  bus.emit('ping', { n: 1 });
  bus.emit('hello', { name: 'x' });
  assert.deepEqual(seen, ['other'], '仅保留无 target 的订阅');
});

test('EventBus: 回调内退订不影响本轮其他订阅者', () => {
  const bus = new EventBus<TestEvents>();
  const seen: string[] = [];
  const off = bus.on('ping', () => {
    seen.push('a');
    off();
  });
  bus.on('ping', () => seen.push('b'));
  bus.emit('ping', { n: 1 });
  bus.emit('ping', { n: 2 });
  assert.deepEqual(seen, ['a', 'b', 'b']);
});

test('EventBus: 一个订阅者抛异常不影响其他订阅者', () => {
  const bus = new EventBus<TestEvents>();
  const seen: string[] = [];
  bus.on('ping', () => {
    throw new Error('boom');
  });
  bus.on('ping', () => seen.push('ok'));
  bus.emit('ping', { n: 1 });
  assert.deepEqual(seen, ['ok']);
});
