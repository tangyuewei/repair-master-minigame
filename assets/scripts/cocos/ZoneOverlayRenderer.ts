import { Node, Graphics, UITransform, Color } from 'cc';
import type { ScratchZone } from '../domain/types.ts';

const UI_2D_LAYER = 1 << 25;

/**
 * 区域覆盖层渲染器 — 可视化 forbidden/sensitive/preserve 区域
 * 重构版：移除半透明填充，改为边界提示 + 闪烁反馈
 */
export class ZoneOverlayRenderer {
  private zoneOverlayGfx: Graphics | null = null;
  private boardSize: number = 600;
  private zones: readonly ScratchZone[] | undefined;

  /**
   * 更新方法（保留接口，但不再每帧重绘）
   */
  update(dt: number): void {
    // 不再每帧重绘，改为按需重绘
    // 这个方法现在什么都不做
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
   * - 半透明填充 + 实线边框 + 标签
   */
  render(zones: readonly ScratchZone[] | undefined): void {
    if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;

    this.zones = zones;
    this.zoneOverlayGfx.clear();
    const halfBoard = this.boardSize / 2;

    for (const zone of zones) {
      if (zone.type === 'target') continue;

      // 计算区域中心点
      const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
      const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);

      // 1. 半透明填充（禁区明显可见）
      this.drawZoneFill(zone, halfBoard);

      // 2. 实线边框
      this.drawSolidBorder(zone, halfBoard);

      // 3. 标签
      this.drawZoneLabel(zone, cx, cy);
    }

    this.zoneOverlayGfx.markForUpdateRenderData();
  }

  /**
   * 绘制区域半透明填充
   */
  private drawZoneFill(zone: ScratchZone, halfBoard: number): void {
    if (!this.zoneOverlayGfx || zone.polygon.length < 3) return;

    const baseColor = this.zoneColorForType(zone.type);
    // 禁区填充：半透明红色；敏感区：半透明黄色
    const fillAlpha = zone.type === 'forbidden' ? 50 : zone.type === 'sensitive' ? 35 : 30;
    this.zoneOverlayGfx.fillColor = new Color(baseColor.r, baseColor.g, baseColor.b, fillAlpha);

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
  }

  /**
   * 绘制实线边框（比虚线更清晰）
   */
  private drawSolidBorder(zone: ScratchZone, halfBoard: number): void {
    if (!this.zoneOverlayGfx || zone.polygon.length < 3) return;

    const baseColor = this.zoneColorForType(zone.type);
    this.zoneOverlayGfx.strokeColor = new Color(baseColor.r, baseColor.g, baseColor.b, 120);
    this.zoneOverlayGfx.lineWidth = 2;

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
    this.zoneOverlayGfx.stroke();
  }

  /**
   * 绘制区域标签（Emoji + 文字）
   */
  private drawZoneLabel(zone: ScratchZone, cx: number, cy: number): void {
    if (!this.zoneOverlayGfx) return;

    // 标签背景（小圆形）
    const labelColor = this.zoneColorForType(zone.type);
    this.zoneOverlayGfx.fillColor = new Color(labelColor.r, labelColor.g, labelColor.b, 180);
    this.zoneOverlayGfx.circle(cx, cy, 20);
    this.zoneOverlayGfx.fill();

    // 标签边框
    this.zoneOverlayGfx.strokeColor = new Color(labelColor.r, labelColor.g, labelColor.b, 255);
    this.zoneOverlayGfx.lineWidth = 2;
    this.zoneOverlayGfx.circle(cx, cy, 20);
    this.zoneOverlayGfx.stroke();

    // 注意：这里不能直接绘制文字（需要使用 Label 组件）
    // 暂时用简单的图形代替：
    // - forbidden: X 标记
    // - sensitive: ! 标记
    // - preserve: 锁标记
    this.zoneOverlayGfx.strokeColor = new Color(255, 255, 255, 255);
    this.zoneOverlayGfx.lineWidth = 3;

    if (zone.type === 'forbidden') {
      // X 标记
      this.zoneOverlayGfx.moveTo(cx - 8, cy - 8);
      this.zoneOverlayGfx.lineTo(cx + 8, cy + 8);
      this.zoneOverlayGfx.moveTo(cx + 8, cy - 8);
      this.zoneOverlayGfx.lineTo(cx - 8, cy + 8);
      this.zoneOverlayGfx.stroke();
    } else if (zone.type === 'sensitive') {
      // ! 标记
      this.zoneOverlayGfx.moveTo(cx, cy - 10);
      this.zoneOverlayGfx.lineTo(cx, cy - 2);
      this.zoneOverlayGfx.stroke();
      this.zoneOverlayGfx.fillColor = new Color(255, 255, 255, 255);
      this.zoneOverlayGfx.circle(cx, cy + 5, 2);
      this.zoneOverlayGfx.fill();
    } else if (zone.type === 'preserve') {
      // 锁标记（简化）
      this.zoneOverlayGfx.rect(cx - 6, cy - 4, 12, 10);
      this.zoneOverlayGfx.stroke();
      this.zoneOverlayGfx.moveTo(cx - 3, cy - 4);
      this.zoneOverlayGfx.lineTo(cx, cy - 8);
      this.zoneOverlayGfx.lineTo(cx + 3, cy - 4);
      this.zoneOverlayGfx.stroke();
    }
  }

  private zoneColorForType(type: string): Color {
    switch (type) {
      case 'forbidden':
        return new Color(255, 60, 60, 255); // 红色
      case 'sensitive':
        return new Color(255, 200, 50, 255); // 黄色
      case 'preserve':
        return new Color(255, 180, 0, 255); // 金色
      default:
        return new Color(100, 100, 100, 255);
    }
  }
}
