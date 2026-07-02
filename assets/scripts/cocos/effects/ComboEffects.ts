/**
 * 连击特效 — 在连击里程碑时触发粒子爆发，连击断裂时发射碎裂粒子
 *
 * 基于 ParticleSystem（Task 1）构建，提供连击反馈视觉效果。
 * 纯 TypeScript 实现，零 Cocos 依赖。
 */

import {
  ParticleSystem,
  type ParticleConfig,
  type EmitterConfig,
  type ParticleColor,
  type ParticleGraphics,
} from './ParticleSystem.ts';

/** 颜色名称类型 */
export type ComboColorName = 'white' | 'gold' | 'orange' | 'red' | 'gradient';

/** 连击里程碑 */
const COMBO_MILESTONES = [3, 5, 10, 15, 20];

/** 颜色层级配置 */
const COLOR_TIERS: Array<{ min: number; name: ComboColorName; color: ParticleColor }> = [
  { min: 20, name: 'gradient', color: { r: 255, g: 215, b: 0, a: 255 } },   // 红→金渐变（简化为金色）
  { min: 15, name: 'red', color: { r: 255, g: 69, b: 0, a: 255 } },         // 红色
  { min: 10, name: 'orange', color: { r: 255, g: 140, b: 0, a: 255 } },     // 橙色
  { min: 5, name: 'gold', color: { r: 255, g: 215, b: 0, a: 255 } },        // 金色
  { min: 3, name: 'white', color: { r: 255, g: 255, b: 255, a: 255 } },     // 白色
];

export class ComboEffects {
  private readonly particleSystem: ParticleSystem;
  private currentCombo = 0;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 60 });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /**
   * 连击更新回调
   *
   * @param combo - 当前连击数
   */
  onComboUpdate(combo: number): void {
    this.currentCombo = combo;

    // 里程碑触发粒子爆发
    if (COMBO_MILESTONES.includes(combo)) {
      this.emitComboBurst(combo);
    }
  }

  /**
   * 连击断裂回调
   * 发射碎裂粒子并重置连击
   */
  onComboBreak(): void {
    // 发射碎裂粒子（方形）
    const breakColor = this.getComboColorValue();
    const config: ParticleConfig = {
      shape: 'square',
      size: 6,
      sizeEnd: 0,
      color: { ...breakColor },
      colorEnd: { r: 100, g: 100, b: 100, a: 255 }, // 灰色
      alpha: 1,
      alphaEnd: 0,
      speed: 120,
      gravity: 0.5,
      lifetime: 400,
      rotation: 0,
    };

    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: 8,
    };

    this.particleSystem.emit(config, emitter);
    this.currentCombo = 0;
  }

  /**
   * 获取当前连击颜色名称
   */
  getComboColor(): ComboColorName {
    for (const tier of COLOR_TIERS) {
      if (this.currentCombo >= tier.min) {
        return tier.name;
      }
    }
    return 'white';
  }

  /**
   * 获取当前连击数
   */
  getCurrentCombo(): number {
    return this.currentCombo;
  }

  /**
   * 当前活跃粒子数量
   */
  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  /**
   * 获取所有活跃粒子（只读）
   */
  getParticles(): readonly Particle[] {
    return this.particleSystem.getParticles();
  }

  /**
   * 推进时间，更新粒子系统
   */
  update(dt: number): void {
    this.particleSystem.update(dt);
  }

  /**
   * 清除所有粒子和重置连击
   */
  clear(): void {
    this.particleSystem.clear();
    this.currentCombo = 0;
  }

  /**
   * 发射连击爆发粒子
   */
  private emitComboBurst(combo: number): void {
    const particleCount = Math.min(30, 10 + combo);
    const color = this.getComboColorValue();

    const config: ParticleConfig = {
      shape: 'star',
      size: 4 + combo * 0.3,
      sizeEnd: 0,
      color: { ...color },
      colorEnd: { ...color },
      alpha: 1,
      alphaEnd: 0,
      speed: 100 + combo * 2,
      gravity: 0.2,
      lifetime: 500,
      rotation: 0,
    };

    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: particleCount,
    };

    this.particleSystem.emit(config, emitter);
  }

  /**
   * 获取当前连击等级的颜色值
   */
  private getComboColorValue(): ParticleColor {
    for (const tier of COLOR_TIERS) {
      if (this.currentCombo >= tier.min) {
        return { ...tier.color };
      }
    }
    return { r: 255, g: 255, b: 255, a: 255 }; // 默认白色
  }
}

/** 粒子外部可见属性（从 ParticleSystem 暴露） */
interface Particle {
  x: number;
  y: number;
  size: number;
  alpha: number;
  color: ParticleColor;
  rotation: number;
  shape: string;
}
