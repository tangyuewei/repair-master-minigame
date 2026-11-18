/**
 * 通关庆祝特效 — 根据星级播放烟花秀
 *
 * 基于 ParticleSystem（Task 1）构建，提供三阶段庆祝效果：
 * - Phase 1 (0-200ms): 清场光波（所有星级）
 * - Phase 2 (200-1200ms): 烟花爆发（3 星以上）
 * - Phase 3 (800-1500ms): 星星飘散（3 星以上）
 *
 * 纯 TypeScript 实现，零 Cocos 依赖。使用内部阶段/计时器系统
 * 由 update(dt) 驱动，而非 setTimeout。
 */

import {
  ParticleSystem,
  type ParticleConfig,
  type EmitterConfig,
  type ParticleColor,
  type ParticleGraphics,
} from './ParticleSystem.ts';
import type { RepairTheme } from '../../domain/types.ts';
import { THEME_CELEBRATION_COLORS } from '../scene/sceneConfigs.ts';

/** 默认烟花颜色池（回退用） */
const DEFAULT_FIREWORK_COLORS: readonly ParticleColor[] = [
  { r: 255, g: 215, b: 0, a: 255 },   // 金色
  { r: 255, g: 140, b: 0, a: 255 },   // 橙色
  { r: 255, g: 255, b: 255, a: 255 }, // 白色
  { r: 0, g: 255, b: 100, a: 255 },   // 绿色
  { r: 255, g: 100, b: 150, a: 255 }, // 粉色
  { r: 100, g: 200, b: 255, a: 255 }, // 天蓝色
] as const;

/** 星级 → 烟花数量映射 */
const FIREWORK_COUNTS: Record<number, number> = {
  3: 1,
  4: 2,
  5: 3,
};

/** 星级 → 掉落星星数量映射 */
const FALLING_STAR_COUNTS: Record<number, number> = {
  3: 5,
  4: 6,
  5: 8,
};

/** 阶段时间阈值（秒）— 用于 update() 驱动的视觉阶段推进 */
const PHASE_TIMINGS = {
  /** Phase 2 第一个烟花触发时间 */
  FIREWORK_START: 0.2,
  /** 烟花间隔时间 */
  FIREWORK_INTERVAL: 0.15,
  /** Phase 3 掉落星星触发时间 */
  FALLING_STARS_START: 0.8,
} as const;

export class CelebrationEffects {
  private readonly particleSystem: ParticleSystem;
  private elapsed = 0;
  private playing = false;
  private starCount = 0;
  private fireworkIndex = 0;
  private totalFireworks = 0;
  private fallingStarsEmitted = false;
  private theme: RepairTheme | null = null;

  constructor(maxParticles: number = 60) {
    this.particleSystem = new ParticleSystem({ maxParticles });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /** 设置主题（用于烟花颜色主题化） */
  setTheme(theme: RepairTheme): void {
    this.theme = theme;
  }

  /**
   * 开始庆祝序列
   *
   * Phase 1 (0ms): 清场光波 — 所有星级
   * Phase 2 (200ms+): 烟花爆发 — 3 星以上，每 150ms 一个
   * Phase 3 (800ms): 掉落星星 — 3 星以上
   *
   * @param starCount - 星级（1-5），决定特效强度
   */
  play(starCount: number): void {
    // 重置所有状态
    this.particleSystem.clear();
    this.elapsed = 0;
    this.playing = true;
    this.starCount = starCount;
    this.fireworkIndex = 0;
    this.fallingStarsEmitted = false;

    // 根据星级确定烟花数量
    this.totalFireworks = FIREWORK_COUNTS[starCount] ?? 0;

    // Phase 1: 清场光波（所有星级都有）
    this.emitLightWave();
  }

  /**
   * 推进时间并驱动粒子系统更新
   *
   * 根据已流逝时间触发后续阶段的粒子发射：
   * - ≥200ms 开始发射烟花（每 150ms 一个）
   * - ≥800ms 发射掉落星星
   *
   * @param dt - 帧间隔（秒）
   */
  update(dt: number): void {
    if (!this.playing) return;

    this.elapsed += dt;

    // Phase 2: 烟花爆发（≥200ms，每 150ms 一个）
    while (
      this.fireworkIndex < this.totalFireworks
      && this.elapsed >= PHASE_TIMINGS.FIREWORK_START + this.fireworkIndex * PHASE_TIMINGS.FIREWORK_INTERVAL
    ) {
      this.emitFirework();
      this.fireworkIndex++;
    }

    // Phase 3: 掉落星星（≥800ms，仅触发一次）
    if (!this.fallingStarsEmitted && this.elapsed >= PHASE_TIMINGS.FALLING_STARS_START) {
      const fallingCount = FALLING_STAR_COUNTS[this.starCount] ?? 0;
      if (fallingCount > 0) {
        this.emitFallingStars(fallingCount);
      }
      this.fallingStarsEmitted = true;
    }

    this.particleSystem.update(dt);

    // 自动停止：所有阶段完成且所有粒子消亡
    const allFireworksDone = this.fireworkIndex >= this.totalFireworks;
    const allFallingStarsDone = this.fallingStarsEmitted;
    const allParticlesDead = this.particleSystem.activeParticles === 0;

    if (allFireworksDone && allFallingStarsDone && allParticlesDead) {
      this.playing = false;
    }
  }

  /** 当前活跃粒子数量 */
  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  /** 清除所有粒子和重置状态 */
  clear(): void {
    this.particleSystem.clear();
    this.elapsed = 0;
    this.playing = false;
    this.starCount = 0;
    this.fireworkIndex = 0;
    this.totalFireworks = 0;
    this.fallingStarsEmitted = false;
  }

  // ─── 发射方法 ────────────────────────────────────────────

  /** Phase 1: 清场光波 — 白色线条粒子向四周辐射 */
  private emitLightWave(): void {
    const config: ParticleConfig = {
      shape: 'line',
      size: 15,
      sizeEnd: 0,
      color: { r: 255, g: 255, b: 255, a: 200 },
      colorEnd: { r: 255, g: 255, b: 255, a: 0 },
      alpha: 0.8,
      alphaEnd: 0,
      speed: 200,
      gravity: 0,
      lifetime: 800,
      rotation: 0,
    };

    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: 12,
    };

    this.particleSystem.emit(config, emitter);
  }

  /** Phase 2: 烟花爆发 — 彩色线条粒子在随机位置爆发 */
  private emitFirework(): void {
    // 使用主题颜色（如果有），否则使用默认颜色
    const fireworkColors = this.theme
      ? THEME_CELEBRATION_COLORS[this.theme]
      : DEFAULT_FIREWORK_COLORS;
    const colorIndex = Math.floor(Math.random() * fireworkColors.length);
    const color = fireworkColors[colorIndex];

    const config: ParticleConfig = {
      shape: 'line',
      size: 8 + Math.random() * 7,
      sizeEnd: 0,
      color: { ...color },
      colorEnd: { ...color },
      alpha: 1,
      alphaEnd: 0,
      speed: 150 + Math.random() * 50,
      gravity: 0.4,
      lifetime: 1200,
      rotation: 0,
    };

    const emitter: EmitterConfig = {
      position: {
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
      },
      spread: 360,
      count: 12,
    };

    this.particleSystem.emit(config, emitter);
  }

  /** Phase 3: 掉落星星 — 金色星形粒子从上方飘落 */
  private emitFallingStars(count: number): void {
    const config: ParticleConfig = {
      shape: 'star',
      size: 6 + Math.random() * 6,
      sizeEnd: 3,
      color: { r: 255, g: 215, b: 0, a: 255 },
      colorEnd: { r: 255, g: 255, b: 100, a: 255 },
      alpha: 1,
      alphaEnd: 0,
      speed: 30,
      gravity: 0.1,
      lifetime: 1200,
      rotation: 2,
    };

    const emitter: EmitterConfig = {
      position: { x: 0, y: 300 },
      spread: 180,
      count,
    };

    this.particleSystem.emit(config, emitter);
  }
}
