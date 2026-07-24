/**
 * 通用粒子引擎 — 纯 TypeScript 实现，零 Cocos 依赖（可在 Node.js 测试）
 *
 * 渲染层通过 setGraphics() 注入 Graphics 组件，
 * 核心逻辑（emit / update / 插值 / 生命周期）完全可独立测试。
 */

/** 颜色（纯数据，不依赖 cc.Color） */
export interface ParticleColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** 粒子形状 */
export type ParticleShape = 'circle' | 'square' | 'star' | 'line';

/** 单个粒子的配置 */
export interface ParticleConfig {
  shape: ParticleShape;
  /** 初始大小 */
  size: number;
  /** 终态大小 */
  sizeEnd: number;
  /** 初始颜色 */
  color: ParticleColor;
  /** 终态颜色 */
  colorEnd: ParticleColor;
  /** 初始透明度 (0–1) */
  alpha: number;
  /** 终态透明度 (0–1) */
  alphaEnd: number;
  /** 速度（像素/秒） */
  speed: number;
  /** 重力加速度（像素/秒²） */
  gravity: number;
  /** 生命周期（毫秒） */
  lifetime: number;
  /** 旋转速度（弧度/秒） */
  rotation: number;
}

/** 发射器配置 */
export interface EmitterConfig {
  /** 发射位置 */
  position: { x: number; y: number };
  /** 发射角度范围（度），0 = 单方向，360 = 全方向 */
  spread: number;
  /** 发射数量 */
  count: number;
  /** 基础发射角度（弧度），0 = 向右，π/2 = 向上。默认 0 */
  directionAngle?: number;
}

/** 粒子状态（只读暴露给外部） */
export interface ParticleState {
  x: number;
  y: number;
  /** 当前大小 */
  size: number;
  /** 当前颜色 */
  color: ParticleColor;
  /** 当前透明度 */
  alpha: number;
  /** 当前旋转角度（弧度） */
  rotation: number;
}

/** 内部粒子状态 */
interface Particle extends ParticleState {
  vx: number;
  vy: number;
  /** 重力加速度（像素/秒²） */
  gravity: number;
  /** 终态大小 */
  sizeEnd: number;
  /** 初始大小（用于线性插值） */
  sizeStart: number;
  /** 终态颜色 */
  colorEnd: ParticleColor;
  /** 初始颜色（用于线性插值） */
  colorStart: ParticleColor;
  /** 终态透明度 */
  alphaEnd: number;
  /** 初始透明度（用于线性插值） */
  alphaStart: number;
  /** 生命周期（毫秒） */
  lifetime: number;
  /** 已存活时间（毫秒） */
  age: number;
  /** 形状 */
  shape: ParticleShape;
  /** 旋转速度（弧度/秒） */
  rotationSpeed: number;
}

/** Graphics 渲染接口的最小抽象（可选注入） */
export interface ParticleGraphics {
  clear(): void;
  circle(x: number, y: number, radius: number): void;
  rect(x: number, y: number, width: number, height: number): void;
  roundRect(x: number, y: number, width: number, height: number, radius: number): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  close(): void;
  fill(): void;
  stroke(): void;
  arc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number, counterClockwise?: boolean): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  markForUpdateRenderData(): void;
  fillColor: ParticleColor;
  strokeColor: ParticleColor;
  lineWidth: number;
}

export interface ParticleSystemOptions {
  maxParticles: number;
  graphics?: ParticleGraphics;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private readonly maxParticles: number;
  private graphics: ParticleGraphics | null = null;

  constructor(options: ParticleSystemOptions) {
    this.maxParticles = options.maxParticles;
    this.graphics = options.graphics ?? null;
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.graphics = graphics;
  }

  /** 发射粒子 */
  emit(config: ParticleConfig, emitter: EmitterConfig): void {
    const remaining = this.maxParticles - this.particles.length;
    const count = Math.min(emitter.count, remaining);

    for (let i = 0; i < count; i++) {
      // spread 角度均匀分布在 [-spread/2, +spread/2] 范围，叠加 directionAngle 偏移
      const baseAngleDeg = emitter.directionAngle
        ? (emitter.directionAngle * 180) / Math.PI
        : 0;
      const angleDeg = baseAngleDeg + emitter.spread * (Math.random() - 0.5);
      const angleRad = (angleDeg * Math.PI) / 180;
      // 速度 ±20% 随机扰动
      const speed = config.speed * (0.8 + Math.random() * 0.4);

      this.particles.push({
        x: emitter.position.x,
        y: emitter.position.y,
        vx: Math.cos(angleRad) * speed,
        vy: Math.sin(angleRad) * speed,
        gravity: config.gravity,
        size: config.size,
        sizeEnd: config.sizeEnd,
        sizeStart: config.size,
        color: { ...config.color },
        colorEnd: { ...config.colorEnd },
        colorStart: { ...config.color },
        alpha: config.alpha,
        alphaEnd: config.alphaEnd,
        alphaStart: config.alpha,
        lifetime: config.lifetime,
        age: 0,
        shape: config.shape,
        rotation: 0,
        rotationSpeed: config.rotation,
      });
    }
  }

  /** 推进时间并更新所有粒子状态 */
  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt * 1000;

      // 生命周期结束 → 移除
      if (p.age >= p.lifetime) {
        this.particles.splice(i, 1);
        continue;
      }

      // 进度 [0, 1)
      const progress = p.age / p.lifetime;

      // 位置更新（使用运动学方程：y = v₀t + ½at²）
      p.x += p.vx * dt;
      p.y += p.vy * dt + 0.5 * p.gravity * dt * dt;
      p.vy += p.gravity * dt;

      // 旋转更新
      p.rotation += p.rotationSpeed * dt;

      // 大小线性插值（从初始值到终态值）
      p.size = p.sizeStart + (p.sizeEnd - p.sizeStart) * progress;

      // 透明度线性插值
      p.alpha = p.alphaStart + (p.alphaEnd - p.alphaStart) * progress;

      // 颜色线性插值
      p.color = lerpColor(p.colorStart, p.colorEnd, progress);
    }

    // 渲染
    this.render();
  }

  /** 当前活跃粒子数量 */
  get activeParticles(): number {
    return this.particles.length;
  }

  /** 获取所有活跃粒子（只读） */
  getParticles(): readonly ParticleState[] {
    return this.particles;
  }

  /** 清除所有粒子 */
  clear(): void {
    this.particles = [];
  }

  // ─── 渲染 ────────────────────────────────────────────

  private render(): void {
    if (!this.graphics) return;

    this.graphics.clear();

    for (const p of this.particles) {
      const drawColor: ParticleColor = {
        r: p.color.r,
        g: p.color.g,
        b: p.color.b,
        a: p.alpha * 255,
      };
      this.graphics.fillColor = drawColor;

      switch (p.shape) {
        case 'circle':
          this.graphics.circle(p.x, p.y, Math.max(p.size, 0));
          this.graphics.fill();
          break;
        case 'square':
          this.graphics.rect(
            p.x - p.size / 2,
            p.y - p.size / 2,
            Math.max(p.size, 0),
            Math.max(p.size, 0),
          );
          this.graphics.fill();
          break;
        case 'star':
          this.drawStar(p.x, p.y, Math.max(p.size, 0));
          break;
        case 'line':
          this.graphics.strokeColor = drawColor;
          this.graphics.lineWidth = 2;
          this.graphics.moveTo(p.x, p.y);
          this.graphics.lineTo(p.x + p.size, p.y);
          this.graphics.stroke();
          break;
      }
    }

    this.graphics.markForUpdateRenderData();
  }

  /** 绘制五角星 */
  private drawStar(x: number, y: number, size: number): void {
    if (!this.graphics) return;

    const points = 5;
    const outerRadius = size;
    const innerRadius = size * 0.4;

    // 从顶部外顶点开始，交替外/内顶点
    for (let i = 0; i < points * 2; i++) {
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) {
        this.graphics.moveTo(px, py);
      } else {
        this.graphics.lineTo(px, py);
      }
    }

    this.graphics.close();
    this.graphics.fill();
  }
}

// ─── 工具函数 ────────────────────────────────────────────

/** 两个颜色的线性插值（返回新对象，不修改输入） */
function lerpColor(start: ParticleColor, end: ParticleColor, t: number): ParticleColor {
  return {
    r: start.r + (end.r - start.r) * t,
    g: start.g + (end.g - start.g) * t,
    b: start.b + (end.b - start.b) * t,
    a: start.a + (end.a - start.a) * t,
  };
}
