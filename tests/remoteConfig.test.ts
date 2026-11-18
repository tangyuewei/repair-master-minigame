import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RemoteConfig, DEFAULT_REMOTE_CONFIG, type GameRemoteConfig } from '../assets/scripts/core/RemoteConfig.ts';

function makeDefaults(): GameRemoteConfig {
  return { ...DEFAULT_REMOTE_CONFIG };
}

test('RemoteConfig: 本地默认值兜底', () => {
  const rc = new RemoteConfig(makeDefaults());
  assert.equal(rc.get('coinMultiplier'), 1.0);
  assert.equal(rc.get('maxOvertime'), 3);
  assert.equal(rc.isRemoteApplied(), false);
});

test('RemoteConfig: 远程覆盖生效', async () => {
  const rc = new RemoteConfig(makeDefaults(), {
    fetchRemote: async () => ({ coinMultiplier: 2.5 }),
  });
  assert.equal(await rc.refresh(), true);
  assert.equal(rc.get('coinMultiplier'), 2.5);
  assert.equal(rc.get('maxOvertime'), 3, '未覆盖项保持默认');
  assert.equal(rc.isRemoteApplied(), true);
});

test('RemoteConfig: 拉取失败静默回退本地', async () => {
  const rc = new RemoteConfig(makeDefaults(), {
    fetchRemote: async () => { throw new Error('offline'); },
  });
  assert.equal(await rc.refresh(), false);
  assert.equal(rc.get('coinMultiplier'), 1.0);
  assert.equal(rc.isRemoteApplied(), false);
});

test('RemoteConfig: 校验不过拒绝远程值', async () => {
  const rc = new RemoteConfig(makeDefaults(), {
    fetchRemote: async () => ({ coinMultiplier: -5 }),
    validate: (c) => (c.coinMultiplier ?? 1) > 0,
  });
  assert.equal(await rc.refresh(), false);
  assert.equal(rc.get('coinMultiplier'), 1.0, '脏数据不生效');
});

test('RemoteConfig: 空远程返回视为失败', async () => {
  const rc = new RemoteConfig(makeDefaults(), { fetchRemote: async () => null });
  assert.equal(await rc.refresh(), false);
});

test('RemoteConfig: reset 回到默认值', async () => {
  const rc = new RemoteConfig(makeDefaults(), {
    fetchRemote: async () => ({ maxOvertime: 5 }),
  });
  await rc.refresh();
  assert.equal(rc.get('maxOvertime'), 5);
  rc.reset();
  assert.equal(rc.get('maxOvertime'), 3);
});

test('RemoteConfig: 无 fetchRemote 时 refresh 为 false', async () => {
  const rc = new RemoteConfig(makeDefaults());
  assert.equal(await rc.refresh(), false);
});
