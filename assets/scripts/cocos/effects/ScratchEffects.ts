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
  type ParticleShape,
} from './ParticleSystem.ts';
import type { StainPalette } from '../scene/sceneConfigs.ts';

/** 主题 → 污渍颜色映射（回退用） */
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
  private stainPalette: StainPalette | null = null;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 150 });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /** 设置关卡污渍调色板（用于粒子颜色差异化） */
  setStainPalette(palette: StainPalette): void {
    this.stainPalette = palette;
  }

  /**
   * 发射刮除碎片粒子
   *
   * @param position - 刮除位置
   * @param direction - 刮除方向（用于粒子飞散方向）
   * @param theme - 主题名称，决定粒子颜色和形状
   * @param combo - 当前连击数，连击越高粒子越多、飞散越大
   */
  emitScratch(
    position: { x: number; y: number },
    direction: { x: number; y: number },
    theme: string,
    combo = 0,
  ): void {
    // 优先使用 stainPalette（关卡级），回退到 THEME_DIRTY_COLORS（主题级）
    const color = this.stainPalette
      ? this.stainPalette.baseColor
      : (THEME_DIRTY_COLORS[theme] ?? DEFAULT_COLOR);
    const secondaryColor = this.stainPalette
      ? this.stainPalette.blobColor
      : undefined;

    // 基础数量 5-8（原 2-3），连击时大幅增加
    const baseCount = 5 + Math.floor(Math.random() * 4);
    const comboBonus = Math.min(combo * 2, 20); // 连击最多加 20 个（原 10）
    const count = baseCount + comboBonus;

    // 连击时粒子更大、飞更快、范围更广
    const spread = combo >= 3 ? 340 : 220; // 更广角飞散
    const speedMult = 1.3 + combo * 0.08;    // 连击时速度递增更明显
    const sizeMult = 1.2 + combo * 0.05;     // 连击时粒子更大

    const config: ParticleConfig = {
      shape: getThemeParticleShape(theme),
      size: (4 + Math.random() * 6) * sizeMult,  // 粒子更大 4-10px
      sizeEnd: 0,
      color: { ...color },
      colorEnd: { ...color },
      alpha: 1,
      alphaEnd: 0,
      speed: (120 + Math.random() * 80) * speedMult, // 速度更快更有冲击力
      gravity: 0.5,  // 更强重力，碎片感更真实
      lifetime: 300 + Math.random() * 350, // 更长存活时间
      rotation: 4 + Math.random() * 5,     // 更快旋转
    };

    const directionAngle = Math.atan2(direction.y, direction.x);

    const emitter: EmitterConfig = {
      position,
      spread,
      count,
      directionAngle,
    };

    this.particleSystem.emit(config, emitter);

    // 连击≥3 时就发射闪光粒子（原 ≥5），更频繁的满足感
    if (combo >= 3) {
      this.emitSparkle(position, combo);
    }

    // 每次刮除额外发射 2-3 个"灰尘云"粒子（慢速、大尺寸、低透明度）
    this.emitDustCloud(position, color);
  }

  /** 连击闪光粒子（金色/白色） */
  private emitSparkle(position: { x: number; y: number }, combo: number): void {
    const sparkCount = Math.min(3 + Math.floor(combo / 3), 10);
    const config: ParticleConfig = {
      shape: 'star',
      size: 2 + combo * 0.5,
      sizeEnd: 0,
      color: { r: 255, g: 220, b: 80, a: 255 },
      colorEnd: { r: 255, g: 255, b: 200, a: 255 },
      alpha: 0.9,
      alphaEnd: 0,
      speed: 40 + Math.random() * 30,
      gravity: -0.1, // 轻微上浮
      lifetime: 300 + Math.random() * 200,
      rotation: 5 + Math.random() * 3,
    };
    const emitter: EmitterConfig = {
      position,
      spread: 360,
      count: sparkCount,
    };
    this.particleSystem.emit(config, emitter);
  }

  /** 灰尘云效果 — 慢速大颗粒，营造"粉尘弥漫"的解压感 */
  private emitDustCloud(position: { x: number; y: number }, color: ParticleColor): void {
    const dustCount = 2 + Math.floor(Math.random() * 2);
    const config: ParticleConfig = {
      shape: 'circle',
      size: 8 + Math.random() * 10,
      sizeEnd: 15 + Math.random() * 8,
      color: { r: color.r + 40, g: color.g + 40, b: color.b + 40, a: 180 },
      colorEnd: { r: color.r + 60, g: color.g + 60, b: color.b + 60, a: 0 },
      alpha: 0.4,
      alphaEnd: 0,
      speed: 15 + Math.random() * 20,
      gravity: -0.05, // 轻微上浮
      lifetime: 500 + Math.random() * 300,
      rotation: 1,
    };
    const emitter: EmitterConfig = {
      position,
      spread: 360,
      count: dustCount,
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

/** 根据主题返回差异化粒子形状 */
function getThemeParticleShape(theme: string): ParticleShape {
  switch (theme) {
    case 'wall':      return Math.random() > 0.5 ? 'square' : 'circle'; // 墙灰：方块+圆点
    case 'sticker':   return 'square'; // 贴纸：碎纸片（方块）
    case 'hole':      return 'circle'; // 洞/灰：圆点
    case 'floor':     return Math.random() > 0.7 ? 'line' : 'square'; // 地板：木屑（线条+方块）
    case 'furniture': return 'square'; // 家具：木屑方块
    case 'phone':     return 'circle'; // 手机：玻璃碎屑（圆点）
    default:          return Math.random() > 0.5 ? 'circle' : 'square';
  }
}
