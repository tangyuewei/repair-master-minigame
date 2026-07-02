import test from 'node:test';
import assert from 'node:assert';
import { SparkleEffects } from '../assets/scripts/cocos/effects/SparkleEffects.ts';

test('SparkleEffects: 发射闪亮粒子', () => {
  const effects = new SparkleEffects();
  effects.emitSparkles({ x: 100, y: 200 });
  assert.ok(effects.getParticleCount() > 0, '应发射粒子');
  assert.ok(effects.getParticleCount() <= 3, '单次发射最多 3 个粒子');
});

test('SparkleEffects: 粒子上限 30', () => {
  const effects = new SparkleEffects();
  for (let i = 0; i < 20; i++) {
    effects.emitSparkles({ x: i * 10, y: 0 });
  }
  assert.ok(effects.getParticleCount() <= 30, '总粒子上限 30');
});

test('SparkleEffects: clear 清除粒子', () => {
  const effects = new SparkleEffects();
  effects.emitSparkles({ x: 0, y: 0 });
  assert.ok(effects.getParticleCount() > 0, '应有粒子');
  effects.clear();
  assert.strictEqual(effects.getParticleCount(), 0, '粒子应被清除');
  const particles = effects.getParticles();
  assert.strictEqual(particles.length, 0, '粒子数组应为空');
});

test('SparkleEffects: update 推进粒子生命周期', () => {
  const effects = new SparkleEffects();
  effects.emitSparkles({ x: 0, y: 0 });
  assert.ok(effects.getParticleCount() > 0, '应有粒子');
  effects.update(0.5); // 推进 500ms，超过最大生命周期 400ms
  assert.strictEqual(effects.getParticleCount(), 0, '粒子应全部消亡');
});
