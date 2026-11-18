import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectPool } from '../assets/scripts/core/ObjectPool.ts';

test('ObjectPool: factory 兜底与复用', () => {
  let created = 0;
  const pool = new ObjectPool<{ id: number }>(() => ({ id: ++created }));

  const a = pool.acquire();
  const b = pool.acquire();
  assert.equal(created, 2, '首次借出走 factory');
  assert.notEqual(a, b);

  pool.release(a);
  const c = pool.acquire();
  assert.equal(c, a, '归还后应复用同一对象');
  assert.equal(created, 2, '复用不应触发 factory');
});

test('ObjectPool: onRelease 归还前重置', () => {
  const reset: number[] = [];
  const pool = new ObjectPool<{ v: number }>(
    () => ({ v: 0 }),
    (item) => { item.v = 0; reset.push(1); },
  );
  const item = pool.acquire();
  item.v = 42;
  pool.release(item);
  assert.equal(item.v, 0, 'release 后应被重置');
  assert.equal(reset.length, 1);
});

test('ObjectPool: isValid 剔除失效对象', () => {
  let created = 0;
  const alive = new Set<object>();
  const pool = new ObjectPool<object>(
    () => { const o = { id: ++created }; alive.add(o); return o; },
    undefined,
    (o) => alive.has(o),
  );

  const a = pool.acquire();
  pool.release(a);
  alive.delete(a); // 模拟节点被销毁
  const b = pool.acquire();
  assert.notEqual(b, a, '失效对象不应被复用');
  assert.equal(created, 2);
});

test('ObjectPool: maxIdle 限制空闲上限', () => {
  const pool = new ObjectPool<object>(() => ({}), undefined, undefined, 2);
  const items = [pool.acquire(), pool.acquire(), pool.acquire()];
  for (const it of items) pool.release(it);
  assert.equal(pool.idleCount, 2, '空闲数不超过 maxIdle');
});

test('ObjectPool: clear 释放全部空闲对象', () => {
  const disposed: object[] = [];
  const pool = new ObjectPool<object>(() => ({}));
  const a = pool.acquire();
  pool.release(a);
  pool.clear((o) => disposed.push(o));
  assert.equal(pool.idleCount, 0);
  assert.equal(disposed.length, 1);
});
