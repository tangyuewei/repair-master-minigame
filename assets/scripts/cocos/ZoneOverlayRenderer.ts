import { Node, Graphics, UITransform, Color } from 'cc';
import type { ScratchZone } from '../domain/types.ts';

const UI_2D_LAYER = 1 << 25;

/**
 * 区域覆盖层渲染器 — 可视化 forbidden/sensitive/preserve 区域
 * 用半透明颜色覆盖特殊区域，给玩家明确的视觉提示
 */
export class ZoneOverlayRenderer {
  private zoneOverlayGfx: Graphics | null = null;
  private boardSize: number = 600;
  private pulsePhase: number = 0;
  private zones: ScratchZone[] | undefined;

  /**
   * 更新脉动动画（由 ScratchBoard.update 调用）
   */
  update(dt: number): void {
    this.pulsePhase += dt * 4.2; // 周期 ~1.5s
    if (this.pulsePhase > Math.PI * 2) this.pulsePhase -= Math.PI * 2;

    // 如果有 zones，重新渲染以应用脉动效果
    if (this.zones && this.zones.length > 0) {
      this.render(this.zones);
    }
  }

  /**
   * 创建区域覆盖层节点
   */
  createLayer(parentNode: Node, boardSize: number): Graphics {
    this.boardSize = boardSize;

    const zoneNode = new Node('ZoneOverlay');
    zoneNode.layer = UI_2D_LAYER;
    const zoneTransform = zoneNode.addComponent(UITransform);
    zoneTransform.setContentSize(boardSize, boardSize);

    this.zoneOverlayGfx = zoneNode.addComponent(Graphics);

    zoneNode.setParent(parentNode);
    zoneNode.setSiblingIndex(2);

    return this.zoneOverlayGfx;
  }

  /**
   * 渲染区域覆盖层
   * forbidden = 红色高透明度 + 斜线纹理 + 脉动
   * sensitive = 黄色中高透明度 + 脉动
   * preserve = 金色高透明度 + 网格纹理 + 脉动
   */
  render(zones: ScratchZone[] | undefined): void {
    if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;

    this.zones = zones; // 存储 zones 供 update() 重绘
    this.zoneOverlayGfx.clear();
    const halfBoard = this.boardSize / 2;

    for (const zone of zones) {
      if (zone.type === 'target') continue;

      const color = this.zoneColorForType(zone.type, this.pulsePhase);
      this.zoneOverlayGfx.fillColor = color;
      this.zoneOverlayGfx.strokeColor = new Color(color.r, color.g, color.b, Math.min(255, color.a + 40));
      this.zoneOverlayGfx.lineWidth = 3;

      // 绘制多边形区域
      this.zoneOverlayGfx.moveTo(
        zone.polygon[0].x * this.boardSize - halfBoard,
        -(zone.polygon[0].y * this.boardSize - halfBoard),
      );
      for (let i = 1; i < zone.polygon.length; i++) {
        this.zoneOverlayGfx.lineTo(
          zone.polygon[i].x * this.boardSize - halfBoard,
          -(zone.polygon[i].y * this.boardSize - halfBoard),
        );
      }
      this.zoneOverlayGfx.close();
      this.zoneOverlayGfx.fill();
      this.zoneOverlayGfx.stroke();

      // 绘制纹理图案
      if (zone.type === 'forbidden' || zone.type === 'preserve') {
        this.drawHatchPattern(zone, color);
      }

      // 保留区域额外画锁图标
      if (zone.type === 'preserve') {
        const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
        const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);
        this.zoneOverlayGfx.fillColor = new Color(255, 215, 0, 220);
        this.zoneOverlayGfx.circle(cx, cy, 15);
        this.zoneOverlayGfx.fill();
        // 锁孔
        this.zoneOverlayGfx.fillColor = new Color(180, 140, 0, 255);
        this.zoneOverlayGfx.circle(cx, cy - 3, 5);
        this.zoneOverlayGfx.fill();
        this.zoneOverlayGfx.rect(cx - 3, cy, 6, 8);
        this.zoneOverlayGfx.fill();
      }

      // 禁止区域画 X 标记
      if (zone.type === 'forbidden') {
        const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
        const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);
        this.zoneOverlayGfx.strokeColor = new Color(200, 30, 30, 200);
        this.zoneOverlayGfx.lineWidth = 4;
        this.zoneOverlayGfx.moveTo(cx - 12, cy - 12);
        this.zoneOverlayGfx.lineTo(cx + 12, cy + 12);
        this.zoneOverlayGfx.moveTo(cx + 12, cy - 12);
        this.zoneOverlayGfx.lineTo(cx - 12, cy + 12);
        this.zoneOverlayGfx.stroke();
      }
    }

    this.zoneOverlayGfx.markForUpdateRenderData();
  }

  /**
   * 绘制斜线/网格纹理
   */
  private drawHatchPattern(zone: ScratchZone, color: Color): void {
    if (!this.zoneOverlayGfx) return;

    const halfBoard = this.boardSize / 2;
    const spacing = 20; // 纹理间距

    // 计算 bounding box
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of zone.polygon) {
      const px = p.x * this.boardSize - halfBoard;
      const py = -(p.y * this.boardSize - halfBoard);
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }

    this.zoneOverlayGfx.strokeColor = new Color(color.r, color.g, color.b, Math.min(255, color.a + 20));
    this.zoneOverlayGfx.lineWidth = 2;

    if (zone.type === 'forbidden') {
      // 45° 斜线
      for (let i = minY; i <= maxY; i += spacing) {
        this.zoneOverlayGfx.moveTo(minX, i);
        this.zoneOverlayGfx.lineTo(maxX, i + (maxX - minX));
        this.zoneOverlayGfx.stroke();
      }
    } else if (zone.type === 'preserve') {
      // 网格
      for (let x = minX; x <= maxX; x += spacing) {
        this.zoneOverlayGfx.moveTo(x, minY);
        this.zoneOverlayGfx.lineTo(x, maxY);
        this.zoneOverlayGfx.stroke();
      }
      for (let y = minY; y <= maxY; y += spacing) {
        this.zoneOverlayGfx.moveTo(minX, y);
        this.zoneOverlayGfx.lineTo(maxX, y);
        this.zoneOverlayGfx.stroke();
      }
    }
  }

  private zoneColorForType(type: string, pulsePhase: number): Color {
    const pulse = Math.sin(pulsePhase) * 25; // ±10% alpha 波动
    switch (type) {
      case 'forbidden':
        return new Color(255, 60, 60, 180 + pulse); // 70% 基础透明度
      case 'sensitive':
        return new Color(255, 200, 50, 140 + pulse); // 55% 基础透明度
      case 'preserve':
        return new Color(255, 180, 0, 200 + pulse); // 78% 基础透明度
      default:
        return new Color(100, 100, 100, 80 + pulse);
    }
  }
}
