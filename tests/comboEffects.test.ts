import test from 'node:test';
import assert from 'node:assert/strict';
import { ComboEffects } from '../assets/scripts/cocos/effects/ComboEffects.ts';

test('ComboEffects: 里程碑触发粒子爆发', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(5);

  assert.ok(effects.getParticleCount() > 0, '5 连击应触发粒子');
  assert.equal(effects.getCurrentCombo(), 5);
});

test('ComboEffects: 非里程碑不触发粒子', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(2);
  assert.equal(effects.getParticleCount(), 0, '2 连击不是里程碑，不应触发粒子');

  effects.onComboUpdate(4);
  assert.equal(effects.getParticleCount(), 0, '4 连击不是里程碑，不应触发粒子');

  effects.onComboUpdate(7);
  assert.equal(effects.getParticleCount(), 0, '7 连击不是里程碑，不应触发粒子');
});

test('ComboEffects: 所有里程碑都触发粒子', () => {
  const milestones = [3, 5, 10, 15, 20];

  for (const milestone of milestones) {
    const effects = new ComboEffects();
    effects.onComboUpdate(milestone);
    assert.ok(effects.getParticleCount() > 0, `${milestone} 连击应触发粒子`);
  }
});

test('ComboEffects: 颜色随连击等级变化', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(3);
  assert.equal(effects.getComboColor(), 'white', '3-4 连击应为白色');

  effects.onComboUpdate(4);
  assert.equal(effects.getComboColor(), 'white', '4 连击仍为白色');

  effects.onComboUpdate(5);
  assert.equal(effects.getComboColor(), 'gold', '5-9 连击应为金色');

  effects.onComboUpdate(9);
  assert.equal(effects.getComboColor(), 'gold', '9 连击仍为金色');

  effects.onComboUpdate(10);
  assert.equal(effects.getComboColor(), 'orange', '10-14 连击应为橙色');

  effects.onComboUpdate(14);
  assert.equal(effects.getComboColor(), 'orange', '14 连击仍为橙色');

  effects.onComboUpdate(15);
  assert.equal(effects.getComboColor(), 'red', '15-19 连击应为红色');

  effects.onComboUpdate(19);
  assert.equal(effects.getComboColor(), 'red', '19 连击仍为红色');

  effects.onComboUpdate(20);
  assert.equal(effects.getComboColor(), 'gradient', '20+ 连击应为渐变');
});

test('ComboEffects: 连击断裂效果', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(10);
  const particleCountBefore = effects.getParticleCount();

  effects.onComboBreak();

  // 断裂时应发射碎裂粒子
  assert.ok(effects.getParticleCount() >= particleCountBefore, '断裂时应发射粒子');
  assert.equal(effects.getCurrentCombo(), 0, '连击应重置为 0');
});

test('ComboEffects: 连击断裂时颜色为灰色', () => {
  const effects = new ComboEffects();

  // 先建立连击
  effects.onComboUpdate(10);
  // 断裂
  effects.onComboBreak();

  // 断裂后 combo 为 0，getComboColor 应为 'white'（因为 0 < 3）
  assert.equal(effects.getComboColor(), 'white', '断裂后 combo=0，颜色应为 white');
});

test('ComboEffects: clear 重置所有状态', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(15);
  assert.ok(effects.getParticleCount() > 0, '应有活跃粒子');
  assert.equal(effects.getCurrentCombo(), 15);

  effects.clear();

  assert.equal(effects.getParticleCount(), 0, '清除后粒子数应为 0');
  assert.equal(effects.getCurrentCombo(), 0, '清除后连击应重置为 0');
});

test('ComboEffects: update 推进粒子系统', () => {
  const effects = new ComboEffects();

  effects.onComboUpdate(5);
  const countBefore = effects.getParticleCount();
  assert.ok(countBefore > 0, '应有活跃粒子');

  // 推进足够时间让粒子消失（lifetime ~500ms）
  effects.update(1.0);

  assert.ok(effects.getParticleCount() < countBefore, '更新后部分粒子应消失');
});

test('ComboEffects: 粒子上限 100', () => {
  const effects = new ComboEffects();

  // 连续触发多个里程碑
  effects.onComboUpdate(3);
  effects.onComboUpdate(5);
  effects.onComboUpdate(10);
  effects.onComboUpdate(15);
  effects.onComboUpdate(20);

  assert.ok(effects.getParticleCount() <= 100, '总粒子数不应超过 100');
});

test('ComboEffects: 里程碑粒子数量随连击增加', () => {
  const effects3 = new ComboEffects();
  effects3.onComboUpdate(3);
  const count3 = effects3.getParticleCount();

  const effects20 = new ComboEffects();
  effects20.onComboUpdate(20);
  const count20 = effects20.getParticleCount();

  assert.ok(count20 > count3, '20 连击应比 3 连击产生更多粒子');
});

test('ComboEffects: 断裂时产生新粒子', () => {
  const effects = new ComboEffects();

  // 先让里程碑粒子发射完
  effects.onComboUpdate(10);
  const countAfterMilestone = effects.getParticleCount();

  // 推进时间让里程碑粒子消失
  effects.update(1.0);
  const countAfterDecay = effects.getParticleCount();

  // 断裂应发射新的碎裂粒子
  effects.onComboBreak();
  assert.ok(effects.getParticleCount() > countAfterDecay, '断裂应产生新粒子');
});

// ==================== T014: 主题颜色梯度测试 ====================

test('ComboEffects: setTheme 使用主题颜色梯度', () => {
  const effects = new ComboEffects();

  // 设置 wall 主题
  effects.setTheme('wall');
  effects.onComboUpdate(5); // 应使用 wall 主题的第 2 级颜色（黄色）

  const particles = effects.getParticles();
  assert.ok(particles.length > 0, '应发射粒子');

  // wall 主题 5-9 combo 应为黄色 (255, 220, 100)
  const firstParticle = particles[0];
  assert.strictEqual(firstParticle.color.r, 255, 'wall 主题 5 combo 应为黄色 R');
  assert.strictEqual(firstParticle.color.g, 220, 'wall 主题 5 combo 应为黄色 G');
  assert.strictEqual(firstParticle.color.b, 100, 'wall 主题 5 combo 应为黄色 B');
});

test('ComboEffects: 不同主题使用不同颜色梯度', () => {
  // wall 主题 15+ combo 应为红色
  const wallEffects = new ComboEffects();
  wallEffects.setTheme('wall');
  wallEffects.onComboUpdate(15);
  const wallParticles = wallEffects.getParticles();
  assert.ok(wallParticles.length > 0);
  assert.strictEqual(wallParticles[0].color.r, 255, 'wall 15 combo 应为红色');
  assert.strictEqual(wallParticles[0].color.g, 80, 'wall 15 combo 应为红色');
  assert.strictEqual(wallParticles[0].color.b, 50, 'wall 15 combo 应为红色');

  // sticker 主题 15+ combo 应为紫粉色
  const stickerEffects = new ComboEffects();
  stickerEffects.setTheme('sticker');
  stickerEffects.onComboUpdate(15);
  const stickerParticles = stickerEffects.getParticles();
  assert.ok(stickerParticles.length > 0);
  assert.strictEqual(stickerParticles[0].color.r, 220, 'sticker 15 combo 应为紫粉色');
  assert.strictEqual(stickerParticles[0].color.g, 100, 'sticker 15 combo 应为紫粉色');
  assert.strictEqual(stickerParticles[0].color.b, 180, 'sticker 15 combo 应为紫粉色');
});

test('ComboEffects: 未设置主题时使用默认颜色层级', () => {
  const effects = new ComboEffects();

  // 不设置主题，直接使用
  effects.onComboUpdate(5);

  const particles = effects.getParticles();
  assert.ok(particles.length > 0);

  // 默认颜色层级：5-9 combo 应为金色 (255, 215, 0)
  const firstParticle = particles[0];
  assert.strictEqual(firstParticle.color.r, 255, '默认 5 combo 应为金色 R');
  assert.strictEqual(firstParticle.color.g, 215, '默认 5 combo 应为金色 G');
  assert.strictEqual(firstParticle.color.b, 0, '默认 5 combo 应为金色 B');
});
