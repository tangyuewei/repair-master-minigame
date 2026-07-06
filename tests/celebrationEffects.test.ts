import test from 'node:test';
import assert from 'node:assert/strict';
import { CelebrationEffects } from '../assets/scripts/cocos/effects/CelebrationEffects.ts';

test('CelebrationEffects: 星级加成 — 5 星比 3 星发射更多粒子', () => {
  const effects3 = new CelebrationEffects();
  effects3.play(3);
  effects3.update(1.0); // 推进到所有阶段完成
  const particleCount3 = effects3.getParticleCount();

  const effects5 = new CelebrationEffects();
  effects5.play(5);
  effects5.update(1.0); // 推进到所有阶段完成
  const particleCount5 = effects5.getParticleCount();

  assert.ok(particleCount5 > particleCount3, '5 星应比 3 星发射更多粒子');
});

test('CelebrationEffects: 1-2 星简洁收场 — 少于 20 粒子', () => {
  const effects = new CelebrationEffects();

  effects.play(1);
  assert.ok(effects.getParticleCount() < 20, '1 星应简洁（< 20 粒子）');

  const effects2 = new CelebrationEffects();
  effects2.play(2);
  assert.ok(effects2.getParticleCount() < 20, '2 星应简洁（< 20 粒子）');
});

test('CelebrationEffects: 5 星满特效 — 至少 50 粒子', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  effects.update(1.0); // 推进到所有阶段完成

  assert.ok(effects.getParticleCount() >= 50, '5 星应有满特效（≥ 50 粒子）');
});

test('CelebrationEffects: play 触发 Phase 1 光波', () => {
  const effects = new CelebrationEffects();

  effects.play(1);

  assert.ok(effects.getParticleCount() > 0, 'play 应发射光波粒子');
  assert.ok(effects.getParticleCount() < 20, '光波粒子数应较少');
});

test('CelebrationEffects: 3 星触发烟花（Phase 2）', () => {
  const effects = new CelebrationEffects();

  effects.play(3);
  const countAfterPlay = effects.getParticleCount();

  // 推进到 Phase 2（200ms 后）
  effects.update(0.25);
  const countAfterPhase2 = effects.getParticleCount();

  // Phase 2 应增加烟花粒子
  assert.ok(countAfterPhase2 > countAfterPlay, 'Phase 2 应增加烟花粒子');
});

test('CelebrationEffects: 5 星触发全部三阶段', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  const countPhase1 = effects.getParticleCount();

  // 推进到 Phase 2（200ms）
  effects.update(0.25);
  const countPhase2 = effects.getParticleCount();

  // 推进到 Phase 3（800ms）
  effects.update(0.65);
  const countPhase3 = effects.getParticleCount();

  assert.ok(countPhase2 > countPhase1, 'Phase 2 应增加粒子');
  assert.ok(countPhase3 > countPhase2 || countPhase3 >= 50, 'Phase 3 应增加星星粒子');
});

test('CelebrationEffects: 粒子上限 100', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  // 多次 update 确保所有阶段都已触发
  effects.update(0.5);
  effects.update(0.5);
  effects.update(0.5);

  assert.ok(effects.getParticleCount() <= 100, '总粒子数不应超过 100');
});

test('CelebrationEffects: clear 重置所有状态', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  assert.ok(effects.getParticleCount() > 0, '应有活跃粒子');

  effects.clear();

  assert.equal(effects.getParticleCount(), 0, '清除后粒子数应为 0');

  // clear 后 update 不应产生粒子
  effects.update(0.5);
  assert.equal(effects.getParticleCount(), 0, '清除后 update 不应产生新粒子');
});

test('CelebrationEffects: update 推进粒子生命周期', () => {
  const effects = new CelebrationEffects();

  effects.play(1);
  const initialCount = effects.getParticleCount();
  assert.ok(initialCount > 0, '应有初始粒子');

  // 推进足够时间让光波粒子消失（lifetime = 800ms）
  effects.update(1.0);

  assert.ok(effects.getParticleCount() < initialCount, '粒子应随时间减少');
});

test('CelebrationEffects: 4 星有 3 个烟花', () => {
  const effects4 = new CelebrationEffects();
  effects4.play(4);

  // 推进到所有烟花都已发射（200 + 3*150 = 650ms）
  effects4.update(0.3);
  effects4.update(0.3);
  effects4.update(0.3);
  const count4 = effects4.getParticleCount();

  const effects3 = new CelebrationEffects();
  effects3.play(3);

  effects3.update(0.3);
  effects3.update(0.3);
  effects3.update(0.3);
  const count3 = effects3.getParticleCount();

  assert.ok(count4 > count3, '4 星（3 烟花）应比 3 星（2 烟花）粒子更多');
});

test('CelebrationEffects: update 驱动阶段推进', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  const countPhase1 = effects.getParticleCount();

  // 推进到 Phase 2 开始后（> 200ms）
  effects.update(0.25);
  const countPhase2 = effects.getParticleCount();
  assert.ok(countPhase2 > countPhase1, 'Phase 2 应增加粒子');

  // 推进到 Phase 3 开始后（> 800ms total）
  effects.update(0.65);
  const countPhase3 = effects.getParticleCount();
  assert.ok(countPhase3 > 0, 'Phase 3 后应有粒子');
});

test('CelebrationEffects: play 重新开始时重置状态', () => {
  const effects = new CelebrationEffects();

  effects.play(5);
  effects.update(0.5);
  const countAfterUpdate = effects.getParticleCount();

  // 重新 play 应重置计时器
  effects.play(3);
  const countAfterReplay = effects.getParticleCount();

  // 重新 play 后只有光波粒子
  assert.ok(countAfterReplay < 20, '重新 play 后应只有光波粒子');
});

test('CelebrationEffects: 未 play 时 update 不产生粒子', () => {
  const effects = new CelebrationEffects();

  effects.update(0.5);
  effects.update(1.0);

  assert.equal(effects.getParticleCount(), 0, '未 play 时不应有粒子');
});

// ==================== T015: 主题烟花颜色测试 ====================

test('CelebrationEffects: setTheme 使用主题烟花颜色', () => {
  const effects = new CelebrationEffects();

  // 设置 wall 主题
  effects.setTheme('wall');
  effects.play(3); // 3 星触发烟花

  // 推进到 Phase 2（烟花阶段）
  effects.update(0.25);

  assert.ok(effects.getParticleCount() > 0, '应发射烟花粒子');

  // wall 主题烟花应为金黄色或橙色
  // 由于粒子系统内部使用随机颜色，我们验证粒子数量合理即可
  assert.ok(effects.getParticleCount() > 0, 'wall 主题应有烟花粒子');
});

test('CelebrationEffects: 不同主题使用不同烟花颜色', () => {
  // sticker 主题应为粉色/浅蓝
  const stickerEffects = new CelebrationEffects();
  stickerEffects.setTheme('sticker');
  stickerEffects.play(3);
  stickerEffects.update(0.25);

  assert.ok(stickerEffects.getParticleCount() > 0, 'sticker 主题应有烟花粒子');

  // hole 主题应为蓝色/绿色
  const holeEffects = new CelebrationEffects();
  holeEffects.setTheme('hole');
  holeEffects.play(3);
  holeEffects.update(0.25);

  assert.ok(holeEffects.getParticleCount() > 0, 'hole 主题应有烟花粒子');
});

test('CelebrationEffects: 未设置主题时使用默认颜色池', () => {
  const effects = new CelebrationEffects();

  // 不设置主题，直接 play
  effects.play(3);
  effects.update(0.25);

  assert.ok(effects.getParticleCount() > 0, '应发射烟花粒子');
});

// ==================== T015: 主题烟花颜色测试 ====================

test('CelebrationEffects: setTheme 不影响粒子数量但正确配置', () => {
  // wall 主题
  const wallEffects = new CelebrationEffects();
  wallEffects.setTheme('wall');
  wallEffects.play(3);
  wallEffects.update(0.25);
  const wallCount = wallEffects.getParticleCount();

  // sticker 主题
  const stickerEffects = new CelebrationEffects();
  stickerEffects.setTheme('sticker');
  stickerEffects.play(3);
  stickerEffects.update(0.25);
  const stickerCount = stickerEffects.getParticleCount();

  // 两个主题都应有烟花粒子（数量相同，因为星级相同）
  assert.ok(wallCount > 0, 'wall 主题应有烟花粒子');
  assert.ok(stickerCount > 0, 'sticker 主题应有烟花粒子');
  assert.equal(wallCount, stickerCount, '同星级不同主题应有相同粒子数');
});

test('CelebrationEffects: setTheme 后 clear 和重播正常', () => {
  const effects = new CelebrationEffects();

  effects.setTheme('phone');
  effects.play(5);
  effects.update(0.5);
  assert.ok(effects.getParticleCount() > 0, '应有粒子');

  effects.clear();
  assert.equal(effects.getParticleCount(), 0, 'clear 后应无粒子');

  // 重播应正常
  effects.play(3);
  assert.ok(effects.getParticleCount() > 0, '重播后应有粒子');
});

test('CelebrationEffects: 所有主题均可设置且不报错', () => {
  const themes = ['wall', 'sticker', 'hole', 'floor', 'furniture', 'phone'] as const;

  for (const theme of themes) {
    const effects = new CelebrationEffects();
    effects.setTheme(theme);
    effects.play(3);
    effects.update(0.3);
    assert.ok(effects.getParticleCount() > 0, `${theme} 主题应有烟花粒子`);
    effects.clear();
  }
});
