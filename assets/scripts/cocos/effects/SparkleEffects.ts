/**
 * 刮除闪亮特效 — 在刮除区域发射闪亮星形粒子
 *
 * 基于 ParticleSystem 构建，纯 TypeScript 实现，零 Cocos 依赖。
 */

import {
  ParticleSystem,
  type ParticleConfig,
  type EmitterConfig,
  type ParticleColor,
  type ParticleGraphics,
  type ParticleState,
} from './ParticleSystem.ts';

/** 闪亮颜色池（白色、金色、淡蓝交替） */
const SPARKLE_COLORS: readonly ParticleColor[] = [
  { r: 255, g: 255, b: 255, a: 255 }, // 白色
  { r: 255, g: 215, b: 0, a: 255 },   // 金色
  { r: 200, g: 230, b: 255, a: 255 }, // 淡蓝（干净光泽感）
] as const;

export class SparkleEffects {
  private readonly particleSystem: ParticleSystem;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 20 });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /**
   * 在指定位置发射闪亮粒子
   * @param position - 发射位置
   */
  emitSparkles(position: { x: number; y: number }): void {
    const count = 1 + Math.floor(Math.random() * 2); // 1-2 个（减少）

    for (let i = 0; i < count; i++) {
      const colorIndex = Math.floor(Math.random() * SPARKLE_COLORS.length);
      const color = SPARKLE_COLORS[colorIndex];

      const config: ParticleConfig = {
        shape: 'star',
        size: 3 + Math.random() * 4,     // 3-7px（适中）
        sizeEnd: 0,
        color: { ...color },
        colorEnd: { ...color },
        alpha: 1,
        alphaEnd: 0,
        speed: 25 + Math.random() * 30,   // 较慢飘散
        gravity: -0.05,                   // 轻微上浮
        lifetime: 250 + Math.random() * 150, // 适中存活
        rotation: 3 + Math.random() * 3,  // 旋转闪亮
      };

      const emitter: EmitterConfig = {
        position,
        spread: 360,
        count: 1,
      };

      this.particleSystem.emit(config, emitter);
    }
  }

  /** 推进时间，更新粒子系统 */
  update(dt: number): void {
    this.particleSystem.update(dt);
  }

  /** 当前活跃粒子数量 */
  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  /** 获取所有活跃粒子（只读） */
  getParticles(): readonly ParticleState[] {
    return this.particleSystem.getParticles();
  }

  /** 清除所有粒子 */
  clear(): void {
    this.particleSystem.clear();
  }
}
