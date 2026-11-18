import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProgressStore, MemoryStorage } from '../assets/scripts/services/ProgressStore.ts';
import { emptyProgress } from '../assets/scripts/domain/progress.ts';

function makeStore(debounceMs: number) {
  const storage = new MemoryStorage();
  const timers: Array<{ fn: () => void; ms: number; id: number }> = [];
  let nextId = 1;
  const store = new ProgressStore(storage, 'k', {
    debounceMs,
    setTimer: (fn, ms) => {
      const handle = { id: nextId++ };
      timers.push({ fn, ms, id: handle.id });
      return handle;
    },
    clearTimer: (h) => {
      const id = (h as { id: number }).id;
      const idx = timers.findIndex((t) => t.id === id);
      if (idx >= 0) timers.splice(idx, 1);
    },
  });
  return { storage, store, timers };
}

test('ProgressStore: debounceMs=0 保持同步写（向后兼容）', () => {
  const { storage, store, timers } = makeStore(0);
  store.save({ ...emptyProgress, coins: 42 });
  assert.equal(timers.length, 0, '不应有待触发定时器');
  const raw = storage.getItem('k');
  assert.ok(raw && JSON.parse(raw).coins === 42, '应已同步落盘');
});

test('ProgressStore: 防抖延迟落盘，多次保存只写一次', () => {
  const { storage, store, timers } = makeStore(1500);
  store.save({ ...emptyProgress, coins: 1 });
  store.save({ ...emptyProgress, coins: 2 });
  store.save({ ...emptyProgress, coins: 3 });
  assert.equal(storage.getItem('k'), null, '防抖期内不应落盘');
  assert.equal(timers.length, 1, '多次保存只保留一个定时器');

  timers[0].fn(); // 触发防抖到期
  const raw = storage.getItem('k');
  assert.ok(raw && JSON.parse(raw).coins === 3, '应落盘最后一次保存');
  assert.equal(store.hasPending(), false);
});

test('ProgressStore: flush 立即落盘并取消定时器', () => {
  const { storage, store, timers } = makeStore(1500);
  store.save({ ...emptyProgress, coins: 7 });
  assert.equal(timers.length, 1);
  store.flush();
  assert.equal(timers.length, 0, 'flush 后定时器应清除');
  const raw = storage.getItem('k');
  assert.ok(raw && JSON.parse(raw).coins === 7);
  assert.equal(store.hasPending(), false);
});

test('ProgressStore: 防抖期间 load 读到最新未落盘数据', () => {
  const { store } = makeStore(1500);
  store.save({ ...emptyProgress, coins: 99 });
  assert.equal(store.load().coins, 99, '读己之写');
});

test('ProgressStore: 无保存时 flush 为空操作', () => {
  const { storage, store } = makeStore(1500);
  store.flush();
  assert.equal(storage.getItem('k'), null);
});
