import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { GameFlowCore, isValidTransition } from '../assets/scripts/domain/gameFlow.ts';
import type { GameState } from '../assets/scripts/domain/gameFlow.ts';

describe('GameFlowCore', () => {
  let core: GameFlowCore;

  beforeEach(() => {
    core = new GameFlowCore();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('初始状态应为 Loading', () => {
    assert.strictEqual(core.getState(), 'Loading');
  });

  it('应该允许从 Loading 转换到 Menu', () => {
    core.changeState('Menu');
    assert.strictEqual(core.getState(), 'Menu');
  });

  it('应该拒绝无效的状态转换', () => {
    core.changeState('Menu');
    assert.throws(() => {
      core.changeState('Result'); // 从 Menu 不能直接到 Result
    }, /无效的状态转换/);
  });

  it('应该触发状态变化监听器', () => {
    const listener = mock.fn();
    core.onStateChange(listener);
    core.changeState('Menu');
    assert.strictEqual(listener.mock.calls.length, 1);
    assert.strictEqual(listener.mock.calls[0].arguments[0], 'Menu');
  });

  it('应该支持多个监听器', () => {
    const listener1 = mock.fn();
    const listener2 = mock.fn();
    core.onStateChange(listener1);
    core.onStateChange(listener2);
    core.changeState('Menu');
    assert.strictEqual(listener1.mock.calls.length, 1);
    assert.strictEqual(listener2.mock.calls.length, 1);
  });

  it('应该允许取消监听器', () => {
    const listener = mock.fn();
    const unsubscribe = core.onStateChange(listener);
    unsubscribe();
    core.changeState('Menu');
    assert.strictEqual(listener.mock.calls.length, 0);
  });

  it('应该正确检查当前状态', () => {
    assert.strictEqual(core.isInState('Loading'), true);
    core.changeState('Menu');
    assert.strictEqual(core.isInState('Menu'), true);
    assert.strictEqual(core.isInState('Playing'), false);
  });

  it('应该跳过相同状态的转换', () => {
    const listener = mock.fn();
    core.onStateChange(listener);
    core.changeState('Menu');
    core.changeState('Menu'); // 重复
    assert.strictEqual(listener.mock.calls.length, 1);
  });

  it('应该验证状态转换规则', () => {
    // 有效转换
    assert.strictEqual(isValidTransition('Loading', 'Menu'), true);
    assert.strictEqual(isValidTransition('Menu', 'Playing'), true);
    assert.strictEqual(isValidTransition('Playing', 'Paused'), true);
    assert.strictEqual(isValidTransition('Paused', 'Playing'), true);
    assert.strictEqual(isValidTransition('Paused', 'Menu'), true);
    assert.strictEqual(isValidTransition('Playing', 'Result'), true);
    assert.strictEqual(isValidTransition('Result', 'Menu'), true);
    assert.strictEqual(isValidTransition('Result', 'Collection'), true);
    assert.strictEqual(isValidTransition('Collection', 'Menu'), true);
    assert.strictEqual(isValidTransition('Settings', 'Menu'), true);
    assert.strictEqual(isValidTransition('Settings', 'Playing'), true);
    assert.strictEqual(isValidTransition('Menu', 'Settings'), true);
    assert.strictEqual(isValidTransition('Menu', 'Collection'), true);

    // 无效转换
    assert.strictEqual(isValidTransition('Loading', 'Playing'), false);
    assert.strictEqual(isValidTransition('Menu', 'Result'), false);
    assert.strictEqual(isValidTransition('Playing', 'Menu'), false);
    assert.strictEqual(isValidTransition('Result', 'Playing'), false);
  });
});

describe('isValidTransition', () => {
  it('应该正确验证所有定义的转换', () => {
    const validTransitions: [GameState, GameState][] = [
      ['Loading', 'Menu'],
      ['Menu', 'Playing'],
      ['Menu', 'Settings'],
      ['Menu', 'Collection'],
      ['Playing', 'Paused'],
      ['Playing', 'Result'],
      ['Paused', 'Playing'],
      ['Paused', 'Menu'],
      ['Result', 'Menu'],
      ['Result', 'Collection'],
      ['Collection', 'Menu'],
      ['Settings', 'Menu'],
      ['Settings', 'Playing'],
    ];

    for (const [from, to] of validTransitions) {
      assert.strictEqual(isValidTransition(from, to), true, `${from} -> ${to} 应该有效`);
    }

    // 测试一些无效转换
    const invalidTransitions: [GameState, GameState][] = [
      ['Loading', 'Playing'],
      ['Loading', 'Result'],
      ['Menu', 'Result'],
      ['Playing', 'Menu'],
      ['Playing', 'Collection'],
      ['Paused', 'Result'],
      ['Result', 'Playing'],
      ['Result', 'Settings'],
    ];

    for (const [from, to] of invalidTransitions) {
      assert.strictEqual(isValidTransition(from, to), false, `${from} -> ${to} 应该无效`);
    }
  });
});