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
    burst: true,
    duration: 0,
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
    burst: true,
    duration: 0,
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
    burst: true,
    duration: 0,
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
