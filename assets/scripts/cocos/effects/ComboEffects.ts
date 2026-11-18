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
  type ParticleState,
} from './ParticleSystem.ts';
import type { RepairTheme } from '../../domain/types.ts';
import { THEME_COMBO_GRADIENTS } from '../scene/sceneConfigs.ts';
import { MILESTONE_LABELS } from '../../domain/comboRewards.ts';

/** 颜色名称类型 */
export type ComboColorName = 'white' | 'gold' | 'orange' | 'red' | 'gradient';

/** 连击里程碑 */
const COMBO_MILESTONES = [3, 5, 10, 15, 20];

/** 默认颜色层级配置（回退用） */
const DEFAULT_COLOR_TIERS: Array<{ min: number; name: ComboColorName; color: ParticleColor }> = [
  { min: 20, name: 'gradient', color: { r: 255, g: 215, b: 0, a: 255 } },   // 红→金渐变（简化为金色）
  { min: 15, name: 'red', color: { r: 255, g: 69, b: 0, a: 255 } },         // 红色
  { min: 10, name: 'orange', color: { r: 255, g: 140, b: 0, a: 255 } },     // 橙色
  { min: 5, name: 'gold', color: { r: 255, g: 215, b: 0, a: 255 } },        // 金色
  { min: 3, name: 'white', color: { r: 255, g: 255, b: 255, a: 255 } },     // 白色
];

export class ComboEffects {
  private readonly particleSystem: ParticleSystem;
  private currentCombo = 0;
  private theme: RepairTheme | null = null;

  constructor(maxParticles: number = 80) {
    this.particleSystem = new ParticleSystem({ maxParticles });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /** 设置主题（用于连击颜色梯度主题化） */
  setTheme(theme: RepairTheme): void {
    this.theme = theme;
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
    for (const tier of DEFAULT_COLOR_TIERS) {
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
  getParticles(): readonly ParticleState[] {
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
   * 发射连击爆发粒子（里程碑时触发）
   */
  private emitComboBurst(combo: number): void {
    // 里程碑等级越高，粒子越多、越大、越快（精简版）
    const tier = combo >= 20 ? 4 : combo >= 15 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0;
    const particleCount = [5, 8, 12, 18, 25][tier];
    const color = this.getComboColorValue();
    const sizeBase = [3, 5, 6, 8, 10][tier];
    const speedBase = [60, 90, 120, 150, 200][tier];

    // 主爆发粒子（星形）
    const config: ParticleConfig = {
      shape: 'star',
      size: sizeBase + combo * 0.3,
      sizeEnd: 0,
      color: { ...color },
      colorEnd: { ...color },
      alpha: 1,
      alphaEnd: 0,
      speed: speedBase + combo * 2,
      gravity: 0.15,
      lifetime: 500 + tier * 100,
      rotation: 3 + tier * 2,
    };

    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: particleCount,
    };

    this.particleSystem.emit(config, emitter);

    // 额外发射环形方形碎片（增加视觉层次）
    if (tier >= 2) {
      const shardConfig: ParticleConfig = {
        shape: 'square',
        size: sizeBase * 0.7,
        sizeEnd: 0,
        color: { r: 255, g: 255, b: 255, a: 200 },
        colorEnd: { r: 255, g: 255, b: 255, a: 0 },
        alpha: 0.8,
        alphaEnd: 0,
        speed: speedBase * 1.3,
        gravity: 0.3,
        lifetime: 400 + tier * 80,
        rotation: 6 + tier * 2,
      };
      this.particleSystem.emit(shardConfig, emitter);
    }
  }

  /**
   * 获取当前连击等级的颜色值
   */
  private getComboColorValue(): ParticleColor {
    // 使用主题梯度（如果有），否则使用默认梯度
    if (this.theme && THEME_COMBO_GRADIENTS[this.theme]) {
      const gradient = THEME_COMBO_GRADIENTS[this.theme];
      // 4 级梯度：3-4 combo → gradient[0], 5-9 → gradient[1], 10-14 → gradient[2], 15+ → gradient[3]
      if (this.currentCombo >= 15) return { ...gradient[3] };
      if (this.currentCombo >= 10) return { ...gradient[2] };
      if (this.currentCombo >= 5) return { ...gradient[1] };
      if (this.currentCombo >= 3) return { ...gradient[0] };
    }

    // 回退到默认颜色层级
    for (const tier of DEFAULT_COLOR_TIERS) {
      if (this.currentCombo >= tier.min) {
        return { ...tier.color };
      }
    }
    return { r: 255, g: 255, b: 255, a: 255 }; // 默认白色
  }
}
