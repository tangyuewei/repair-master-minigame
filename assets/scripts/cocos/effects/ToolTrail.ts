/**
 * 工具拖尾效果 — 在工具移动路径上绘制淡出拖尾轨迹
 *
 * 实现方式：维护一个拖尾点队列，每帧渲染并衰减透明度。
 * 不同工具拖尾粗细不同：刮刀细、滚筒粗。
 */

import type { ParticleGraphics } from './ParticleSystem.ts';

/** 拖尾点 */
interface TrailPoint {
  x: number;
  y: number;
  alpha: number;    // 透明度（1=最新，0=消失）
  radius: number;   // 拖尾粗细
}

export class ToolTrail {
  private points: TrailPoint[] = [];
  private graphics: ParticleGraphics | null = null;
  private maxPoints = 8;        // 最多保留 8 个点
  private fadeRate = 3.5;       // 每秒衰减速度（更快淡出）
  private color: { r: number; g: number; b: number } = { r: 255, g: 255, b: 255 };

  /** 注入渲染目标 */
  setGraphics(graphics: ParticleGraphics): void {
    this.graphics = graphics;
  }

  /** 设置拖尾颜色（根据工具类型） */
  setColor(r: number, g: number, b: number): void {
    this.color = { r, g, b };
  }

  /** 添加一个新的拖尾点 */
  addPoint(x: number, y: number, radius: number): void {
    this.points.push({ x, y, alpha: 1.0, radius });
    if (this.points.length > this.maxPoints) {
      this.points.shift();
    }
  }

  /** 清除所有拖尾点 */
  clear(): void {
    this.points = [];
  }

  /** 推进时间并更新渲染 */
  update(dt: number): void {
    if (!this.graphics || this.points.length === 0) return;

    // 衰减所有点的透明度
    for (const p of this.points) {
      p.alpha -= this.fadeRate * dt;
    }
    // 移除已消失的点
    while (this.points.length > 0 && this.points[0].alpha <= 0) {
      this.points.shift();
    }

    this.render();
  }

  private render(): void {
    if (!this.graphics || this.points.length === 0) return;

    this.graphics.clear();

    // 绘制拖尾线段（点与点之间）
    for (let i = 1; i < this.points.length; i++) {
      const prev = this.points[i - 1];
      const curr = this.points[i];
      const alpha = (curr.alpha + prev.alpha) / 2;

      if (alpha <= 0) continue;

      const r = Math.round(this.color.r * alpha + 255 * (1 - alpha));
      const g = Math.round(this.color.g * alpha + 255 * (1 - alpha));
      const b = Math.round(this.color.b * alpha + 255 * (1 - alpha));

      this.graphics.strokeColor = { r, g, b, a: Math.round(alpha * 80) };
      this.graphics.lineWidth = curr.radius * 2 * alpha; // 越旧越细
      this.graphics.moveTo(prev.x, prev.y);
      this.graphics.lineTo(curr.x, curr.y);
      this.graphics.stroke();
    }

    // 绘制拖尾点（头部更亮更大）
    for (const p of this.points) {
      if (p.alpha <= 0) continue;
      const r = Math.round(this.color.r * p.alpha + 255 * (1 - p.alpha));
      const g = Math.round(this.color.g * p.alpha + 255 * (1 - p.alpha));
      const b = Math.round(this.color.b * p.alpha + 255 * (1 - p.alpha));
      this.graphics.fillColor = { r, g, b, a: Math.round(p.alpha * 100) };
      this.graphics.circle(p.x, p.y, p.radius * p.alpha);
      this.graphics.fill();
    }

    this.graphics.markForUpdateRenderData();
  }
}
