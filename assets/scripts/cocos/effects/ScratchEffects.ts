/**
 * 刮除特效 — 在玩家刮除表面时发射碎片粒子
 *
 * 基于 ParticleSystem（Task 1）构建，提供主题感知的刮除粒子效果。
 * 纯 TypeScript 实现，零 Cocos 依赖。
 */

import {
  ParticleSystem,
  type ParticleConfig,
  type EmitterConfig,
  type ParticleColor,
  type ParticleGraphics,
  type ParticleState,
} from './ParticleSystem.ts';

/** 主题 → 污渍颜色映射 */
const THEME_DIRTY_COLORS: Record<string, ParticleColor> = {
  wall: { r: 88, g: 78, b: 65, a: 255 },        // 灰棕色
  sticker: { r: 120, g: 100, b: 80, a: 255 },    // 暖黄色
  hole: { r: 60, g: 55, b: 50, a: 255 },         // 深灰色
  floor: { r: 90, g: 70, b: 50, a: 255 },        // 深棕色
  furniture: { r: 75, g: 55, b: 35, a: 255 },    // 深木色
  phone: { r: 100, g: 105, b: 115, a: 255 },     // 冷灰色
};

/** 默认颜色（未知主题时使用） */
const DEFAULT_COLOR: ParticleColor = { r: 100, g: 100, b: 100, a: 255 };

export class ScratchEffects {
  private readonly particleSystem: ParticleSystem;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 80 });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /**
   * 发射刮除碎片粒子
   *
   * @param position - 刮除位置
   * @param direction - 刮除方向（用于粒子飞散方向）
   * @param theme - 主题名称，决定粒子颜色
   */
  emitScratch(
    position: { x: number; y: number },
    direction: { x: number; y: number },
    theme: string,
  ): void {
    const color = THEME_DIRTY_COLORS[theme] ?? DEFAULT_COLOR;

    // 发射 2-4 个碎片粒子
    const count = 2 + Math.floor(Math.random() * 3);

    const config: ParticleConfig = {
      shape: Math.random() > 0.5 ? 'circle' : 'square',
      size: 3 + Math.random() * 3,       // 3-6px
      sizeEnd: 0,                          // 缩小到 0
      color: { ...color },
      colorEnd: { ...color },
      alpha: 1,
      alphaEnd: 0,                         // 淡出
      speed: 80 + Math.random() * 40,     // 80-120 px/s
      gravity: 0.3,                        // 轻重力
      lifetime: 200 + Math.random() * 200, // 200-400ms
      rotation: 0,
    };

    // 计算发射角度（从方向向量）
    const directionAngle = Math.atan2(direction.y, direction.x);

    const emitter: EmitterConfig = {
      position,
      spread: 180,  // 向两侧飞散
      count,
      directionAngle,  // 沿刮除方向发射
    };

    this.particleSystem.emit(config, emitter);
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
