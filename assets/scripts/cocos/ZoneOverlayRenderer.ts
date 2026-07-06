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
  private pulsePhase: number = 0;
  private zones: ScratchZone[] | undefined;
  private isWarning: boolean = false; // 是否正在闪烁警告
  private warningTimer: number = 0;

  /**
   * 更新脉动动画（由 ScratchBoard.update 调用）
   */
  update(dt: number): void {
    this.pulsePhase += dt * 4.2; // 周期 ~1.5s
    if (this.pulsePhase > Math.PI * 2) this.pulsePhase -= Math.PI * 2;

    // 更新警告闪烁
    if (this.isWarning) {
      this.warningTimer += dt;
      if (this.warningTimer > 0.8) { // 延长到 0.8 秒
        this.isWarning = false;
        this.warningTimer = 0;
      }
    }

    // 每帧重渲染以应用脉动效果（alpha 随时间变化）
    if (this.zones && this.zones.length > 0 && this.zoneOverlayGfx) {
      this.render(this.zones);
    }
  }

  /**
   * 触发警告闪烁（由 ScratchBoard 在玩家刮到区域边界时调用）
   */
  triggerWarning(): void {
    this.isWarning = true;
    this.warningTimer = 0;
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
   * 渲染区域覆盖层（重构版）
   * - 移除半透明填充
   * - 改为虚线边框 + 标签
   * - 添加闪烁反馈
   */
  render(zones: ScratchZone[] | undefined): void {
    if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;

    this.zones = zones; // 存储 zones 供 update() 重绘
    this.zoneOverlayGfx.clear();
    const halfBoard = this.boardSize / 2;

    for (const zone of zones) {
      if (zone.type === 'target') continue;

      // 计算区域中心点（用于放置标签）
      const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
      const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);

      // 绘制虚线边框
      this.drawDashedBorder(zone, halfBoard);

      // 绘制标签（Emoji + 文字）
      this.drawZoneLabel(zone, cx, cy);

      // 如果正在警告，绘制闪烁效果
      if (this.isWarning) {
        this.drawWarningEffect(zone, halfBoard);
      }
    }

    this.zoneOverlayGfx.markForUpdateRenderData();
  }

  /**
   * 绘制虚线边框（带脉冲呼吸效果）
   */
  private drawDashedBorder(zone: ScratchZone, halfBoard: number): void {
    if (!this.zoneOverlayGfx) return;

    const baseColor = this.zoneColorForType(zone.type);

    // 脉冲 alpha：0.4 ~ 1.0 之间呼吸
    const pulseAlpha = Math.floor((0.4 + 0.6 * (1 + Math.sin(this.pulsePhase)) / 2) * 255);
    // 警告时：快速闪烁 0.0 ~ 1.0
    const warningAlpha = this.isWarning
      ? Math.floor((0.5 + 0.5 * Math.sin(this.warningTimer * 20)) * 255)
      : 255;

    const finalAlpha = this.isWarning
      ? Math.min(pulseAlpha, warningAlpha)
      : pulseAlpha;

    this.zoneOverlayGfx.strokeColor = new Color(
      baseColor.r,
      baseColor.g,
      baseColor.b,
      finalAlpha,
    );
    this.zoneOverlayGfx.lineWidth = this.isWarning ? 5 : 3; // 警告时边框加粗

    // 绘制虚线
    const dashLength = 10;
    const gapLength = 5;

    this.zoneOverlayGfx.moveTo(
      zone.polygon[0].x * this.boardSize - halfBoard,
      -(zone.polygon[0].y * this.boardSize - halfBoard),
    );

    for (let i = 1; i <= zone.polygon.length; i++) {
      const idx = i % zone.polygon.length;
      const prevIdx = (i - 1 + zone.polygon.length) % zone.polygon.length;

      const x1 = zone.polygon[prevIdx].x * this.boardSize - halfBoard;
      const y1 = -(zone.polygon[prevIdx].y * this.boardSize - halfBoard);
      const x2 = zone.polygon[idx].x * this.boardSize - halfBoard;
      const y2 = -(zone.polygon[idx].y * this.boardSize - halfBoard);

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.floor(len / (dashLength + gapLength));

      for (let s = 0; s < steps; s++) {
        const startT = s * (dashLength + gapLength) / len;
        const endT = (s * (dashLength + gapLength) + dashLength) / len;

        const sx = x1 + dx * startT;
        const sy = y1 + dy * startT;
        const ex = x1 + dx * Math.min(endT, 1);
        const ey = y1 + dy * Math.min(endT, 1);

        this.zoneOverlayGfx.moveTo(sx, sy);
        this.zoneOverlayGfx.lineTo(ex, ey);
        this.zoneOverlayGfx.stroke();
      }
    }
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

  /**
   * 绘制警告闪烁效果（红色半透明覆盖 + 脉冲边框）
   */
  private drawWarningEffect(zone: ScratchZone, halfBoard: number): void {
    if (!this.zoneOverlayGfx) return;

    // 快速闪烁 alpha：150 ~ 255
    const warningAlpha = Math.floor((0.6 + 0.4 * Math.sin(this.warningTimer * 20)) * 255);

    // 绘制半透明红色覆盖层（警告时填满区域）
    this.zoneOverlayGfx.fillColor = new Color(255, 40, 40, warningAlpha);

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

    // 额外绘制警告 X 标记（在区域中心）
    const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
    const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);
    this.zoneOverlayGfx.strokeColor = new Color(255, 255, 255, warningAlpha);
    this.zoneOverlayGfx.lineWidth = 4;
    const xSize = 15;
    this.zoneOverlayGfx.moveTo(cx - xSize, cy - xSize);
    this.zoneOverlayGfx.lineTo(cx + xSize, cy + xSize);
    this.zoneOverlayGfx.moveTo(cx + xSize, cy - xSize);
    this.zoneOverlayGfx.lineTo(cx - xSize, cy + xSize);
    this.zoneOverlayGfx.stroke();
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
