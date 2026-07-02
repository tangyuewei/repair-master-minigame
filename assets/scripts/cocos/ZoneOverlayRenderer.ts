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
   * forbidden = 红色半透明
   * sensitive = 黄色半透明
   * preserve = 金色半透明 + 边框
   */
  render(zones: ScratchZone[] | undefined): void {
    if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;

    this.zoneOverlayGfx.clear();
    const halfBoard = this.boardSize / 2;

    for (const zone of zones) {
      if (zone.type === 'target') continue;

      const color = this.zoneColorForType(zone.type);
      this.zoneOverlayGfx.fillColor = color;
      this.zoneOverlayGfx.strokeColor = new Color(color.r, color.g, color.b, Math.min(255, color.a + 80));
      this.zoneOverlayGfx.lineWidth = 2;

      // 将归一化多边形坐标转换为画板坐标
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

      // 保留区域额外画锁图标
      if (zone.type === 'preserve') {
        const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
        const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);
        const labelNode = new Node(`Lock_${zone.id}`);
        labelNode.layer = UI_2D_LAYER;
        const label = labelNode.addComponent(Graphics);
        label.fillColor = new Color(255, 215, 0, 200);
        label.circle(cx, cy, 12);
        label.fill();
        labelNode.setParent(this.zoneOverlayGfx.node);
      }
    }

    this.zoneOverlayGfx.markForUpdateRenderData();
  }

  private zoneColorForType(type: string): Color {
    switch (type) {
      case 'forbidden':
        return new Color(255, 60, 60, 50);
      case 'sensitive':
        return new Color(255, 200, 50, 40);
      case 'preserve':
        return new Color(255, 180, 0, 60);
      default:
        return new Color(100, 100, 100, 30);
    }
  }
}
