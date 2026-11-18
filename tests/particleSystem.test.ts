import test from 'node:test';
import assert from 'node:assert/strict';
import { ParticleSystem, type ParticleConfig, type EmitterConfig } from '../assets/scripts/cocos/effects/ParticleSystem.ts';

test('ParticleSystem: 粒子生命周期管理', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 0,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 0 },
    alpha: 1,
    alphaEnd: 0,
    speed: 100,
    gravity: 0,
    lifetime: 500,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 360,
    count: 10,
  };

  system.emit(config, emitter);
  assert.equal(system.activeParticles, 10, '应发射 10 个粒子');

  // 模拟 600ms 后（超过 lifetime）
  system.update(0.6);
  assert.equal(system.activeParticles, 0, '所有粒子应消亡');
});

test('ParticleSystem: 粒子上限控制', () => {
  const system = new ParticleSystem({ maxParticles: 50 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 0,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 0 },
    alpha: 1,
    alphaEnd: 0,
    speed: 100,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 360,
    count: 60,
  };

  system.emit(config, emitter);
  assert.equal(system.activeParticles, 50, '应限制在 maxParticles');
});

test('ParticleSystem: 位置和速度更新', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 100,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 0, // 单方向
    count: 1,
  };

  system.emit(config, emitter);

  // 模拟 0.5 秒，粒子应移动 50 单位
  system.update(0.5);

  const particles = system.getParticles();
  assert.equal(particles.length, 1);
  // 粒子应沿 0 度方向移动（向右）
  assert.ok(particles[0].x > 0, '粒子 x 坐标应增加');
  assert.ok(Math.abs(particles[0].y) < 1, '粒子 y 坐标应接近 0');
});

test('ParticleSystem: 重力影响粒子下落', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 0, // 无初始速度
    gravity: 100, // 重力加速度 100 像素/秒²
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 0,
    count: 1,
  };

  system.emit(config, emitter);

  // 模拟 0.5 秒
  system.update(0.5);

  const particles = system.getParticles();
  assert.equal(particles.length, 1);

  // 重力应使粒子向下移动（y 增加）
  // y = 0.5 * gravity * t^2 = 0.5 * 100 * 0.25 = 12.5
  assert.ok(particles[0].y > 10, `粒子应向下移动，实际 y=${particles[0].y}`);
  assert.ok(Math.abs(particles[0].x) < 1, '无水平速度，x 应接近 0');
});

test('ParticleSystem: 中生命周期插值', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 10,
    sizeEnd: 0,
    color: { r: 255, g: 0, b: 0, a: 255 },
    colorEnd: { r: 0, g: 0, b: 255, a: 0 },
    alpha: 1,
    alphaEnd: 0,
    speed: 0,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 0,
    count: 1,
  };

  system.emit(config, emitter);

  // 模拟 0.5 秒（50% 生命周期）
  system.update(0.5);

  const particles = system.getParticles();
  assert.equal(particles.length, 1);

  const p = particles[0];
  // 大小应从 10 插值到 5
  assert.ok(Math.abs(p.size - 5) < 0.1, `大小应插值到 5，实际 ${p.size}`);

  // 透明度应从 1 插值到 0.5
  assert.ok(Math.abs(p.alpha - 0.5) < 0.1, `透明度应插值到 0.5，实际 ${p.alpha}`);

  // 颜色应从 (255,0,0,255) 插值到 (127.5,0,127.5,127.5)
  assert.ok(Math.abs(p.color.r - 127.5) < 1, `红色通道应插值到 127.5，实际 ${p.color.r}`);
  assert.ok(Math.abs(p.color.b - 127.5) < 1, `蓝色通道应插值到 127.5，实际 ${p.color.b}`);
});

test('ParticleSystem: 旋转更新', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 0,
    gravity: 0,
    lifetime: 1000,
    rotation: Math.PI, // 旋转速度 π 弧度/秒
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 0,
    count: 1,
  };

  system.emit(config, emitter);

  // 模拟 0.5 秒
  system.update(0.5);

  const particles = system.getParticles();
  assert.equal(particles.length, 1);

  // 旋转应从 0 增加到 π * 0.5 = π/2
  const expectedRotation = Math.PI * 0.5;
  assert.ok(
    Math.abs(particles[0].rotation - expectedRotation) < 0.01,
    `旋转应更新到 ${expectedRotation}，实际 ${particles[0].rotation}`,
  );
});

test('ParticleSystem: clear() 清除所有粒子', () => {
  const system = new ParticleSystem({ maxParticles: 100 });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 100,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 360,
    count: 20,
  };

  system.emit(config, emitter);
  assert.equal(system.activeParticles, 20, '应发射 20 个粒子');

  system.clear();
  assert.equal(system.activeParticles, 0, 'clear() 后应无活跃粒子');
  assert.equal(system.getParticles().length, 0, '粒子数组应为空');
});

test('ParticleSystem: 渲染验证（mock graphics）', () => {
  const renderLog: string[] = [];

  const mockGraphics = {
    clear: () => renderLog.push('clear'),
    circle: (x: number, y: number, r: number) => renderLog.push(`circle(${x.toFixed(1)},${y.toFixed(1)},${r.toFixed(1)})`),
    rect: (x: number, y: number, w: number, h: number) => renderLog.push(`rect(${x.toFixed(1)},${y.toFixed(1)},${w.toFixed(1)},${h.toFixed(1)})`),
    roundRect: (x: number, y: number, w: number, h: number, r: number) => renderLog.push(`roundRect(${x.toFixed(1)},${y.toFixed(1)},${w.toFixed(1)},${h.toFixed(1)},${r.toFixed(1)})`),
    arc: () => {},
    quadraticCurveTo: () => {},
    moveTo: () => {},
    lineTo: () => {},
    close: () => {},
    fill: () => renderLog.push('fill'),
    stroke: () => {},
    markForUpdateRenderData: () => renderLog.push('markUpdate'),
    fillColor: { r: 0, g: 0, b: 0, a: 0 },
    strokeColor: { r: 0, g: 0, b: 0, a: 0 },
    lineWidth: 1,
  };

  const system = new ParticleSystem({ maxParticles: 100, graphics: mockGraphics });

  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 0, b: 0, a: 255 },
    colorEnd: { r: 255, g: 0, b: 0, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 0,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };

  const emitter: EmitterConfig = {
    position: { x: 10, y: 20 },
    spread: 0,
    count: 2,
  };

  system.emit(config, emitter);
  system.update(0.1);

  // 验证渲染调用顺序
  assert.ok(renderLog.includes('clear'), '应调用 clear()');
  assert.ok(renderLog.filter((l) => l.startsWith('circle')).length === 2, '应绘制 2 个圆形');
  assert.ok(renderLog.filter((l) => l === 'fill').length === 2, '应调用 2 次 fill()');
  assert.ok(renderLog.includes('markUpdate'), '应调用 markForUpdateRenderData()');
});
