import test from 'node:test';
import assert from 'node:assert';
import { ScratchEffects } from '../assets/scripts/cocos/effects/ScratchEffects.ts';

test('ScratchEffects: 刮除粒子发射', () => {
  const effects = new ScratchEffects();

  effects.emitScratch({ x: 100, y: 200 }, { x: 1, y: 0 }, 'wall');

  assert.ok(effects.getParticleCount() > 0, '应发射粒子');
  assert.ok(effects.getParticleCount() <= 35, '单次刮擦最多 35 个粒子（含灰尘云）');
});

test('ScratchEffects: 粒子上限 150', () => {
  const effects = new ScratchEffects();

  // 连续发射多次
  for (let i = 0; i < 10; i++) {
    effects.emitScratch({ x: i * 10, y: 0 }, { x: 1, y: 0 }, 'wall');
  }

  assert.ok(effects.getParticleCount() <= 150, '总粒子上限 150');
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

// ==================== T013: StainPalette 主题感知测试 ====================

test('ScratchEffects: setStainPalette 使用关卡调色板颜色', () => {
  const effects = new ScratchEffects();

  // 设置自定义调色板
  effects.setStainPalette({
    baseColor: { r: 200, g: 100, b: 50, a: 255 },
    blobColor: { r: 180, g: 80, b: 40, a: 255 },
    speckleColor: { r: 220, g: 120, b: 60, a: 255 },
  });

  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'wall');

  const particles = effects.getParticles();
  assert.ok(particles.length > 0, '应发射粒子');

  // 验证使用调色板 baseColor
  const firstParticle = particles[0];
  assert.strictEqual(firstParticle.color.r, 200, '应使用调色板 baseColor R');
  assert.strictEqual(firstParticle.color.g, 100, '应使用调色板 baseColor G');
  assert.strictEqual(firstParticle.color.b, 50, '应使用调色板 baseColor B');
});

test('ScratchEffects: 调色板优先级高于主题颜色', () => {
  const effects = new ScratchEffects();

  // 先设置调色板
  effects.setStainPalette({
    baseColor: { r: 255, g: 0, b: 0, a: 255 }, // 红色
    blobColor: { r: 200, g: 0, b: 0, a: 255 },
    speckleColor: { r: 180, g: 0, b: 0, a: 255 },
  });

  // 发射时指定 floor 主题（默认应为深棕色）
  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'floor');

  const particles = effects.getParticles();
  assert.ok(particles.length > 0);

  // 应使用调色板红色，而非 floor 主题的深棕色
  const firstParticle = particles[0];
  assert.strictEqual(firstParticle.color.r, 255, '调色板应覆盖主题颜色');
  assert.strictEqual(firstParticle.color.g, 0, '调色板应覆盖主题颜色');
  assert.strictEqual(firstParticle.color.b, 0, '调色板应覆盖主题颜色');
});
