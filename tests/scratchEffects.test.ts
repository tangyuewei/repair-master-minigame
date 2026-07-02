import test from 'node:test';
import assert from 'node:assert';
import { ScratchEffects } from '../assets/scripts/cocos/effects/ScratchEffects.ts';

test('ScratchEffects: 刮除粒子发射', () => {
  const effects = new ScratchEffects();

  effects.emitScratch({ x: 100, y: 200 }, { x: 1, y: 0 }, 'wall');

  assert.ok(effects.getParticleCount() > 0, '应发射粒子');
  assert.ok(effects.getParticleCount() <= 20, '单次刮擦最多 20 个粒子');
});

test('ScratchEffects: 粒子上限 80', () => {
  const effects = new ScratchEffects();

  // 连续发射多次
  for (let i = 0; i < 10; i++) {
    effects.emitScratch({ x: i * 10, y: 0 }, { x: 1, y: 0 }, 'wall');
  }

  assert.ok(effects.getParticleCount() <= 80, '总粒子上限 80');
});

test('ScratchEffects: 主题颜色映射', () => {
  const effects = new ScratchEffects();

  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'floor');

  // 验证粒子颜色是否为深棕色（floor 主题）
  const particles = effects.getParticles();
  assert.ok(particles.length > 0);
  // floor 主题颜色：深棕色 (90, 70, 50)
  const firstParticle = particles[0];
  assert.ok(firstParticle.color.r < 120, 'floor 主题粒子应为深色系');
});

test('ScratchEffects: clear 清除粒子', () => {
  const effects = new ScratchEffects();

  // 发射一些粒子
  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'wall');
  assert.ok(effects.getParticleCount() > 0, '应有粒子');

  // 清除
  effects.clear();

  // 验证粒子被清除
  assert.strictEqual(effects.getParticleCount(), 0, '粒子应被清除');
  const particles = effects.getParticles();
  assert.strictEqual(particles.length, 0, '粒子数组应为空');
});

test('ScratchEffects: 未知主题使用默认颜色', () => {
  const effects = new ScratchEffects();

  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'unknown_theme');

  const particles = effects.getParticles();
  assert.ok(particles.length > 0, '应发射粒子');

  // 默认颜色：灰色 (100, 100, 100)
  const firstParticle = particles[0];
  assert.strictEqual(firstParticle.color.r, 100, '默认颜色 R 应为 100');
  assert.strictEqual(firstParticle.color.g, 100, '默认颜色 G 应为 100');
  assert.strictEqual(firstParticle.color.b, 100, '默认颜色 B 应为 100');
});
