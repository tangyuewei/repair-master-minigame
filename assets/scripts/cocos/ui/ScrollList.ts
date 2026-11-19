/**
 * 通用可滚动列表 —— 视口 + 内容位移 + 拖拽 + 可见滚动条 + 视口外裁剪。
 *
 * 设计约束（Cocos Creator 3.x）：
 * 1. 触摸监听只挂在 viewport（必须带 UITransform），内容节点不绑事件，避免 cull 后空白区失去触摸；
 * 2. 位移方向遵循移动端直觉：手指上滑 → 内容上移 → 露出下方项；
 * 3. 坐标统一用 getUILocation()，与 FIXED_WIDTH 设计坐标同口径（勿用 getLocation()）；
 * 4. 滚动条固定在视口右侧，仅在内容超出视口时显示；
 * 5. 视口外子项 active=false 替代 Mask，避免跨平台裁切模糊；
 * 6. 拖拽超过阈值后置 moved，调用方可用 didDrag 抑制误触点击。
 */
import { Node, UITransform, Graphics, Color, EventTouch, tween } from 'cc';
import { Tokens, withAlpha } from '../design/DesignTokens.ts';
import { UI_2D_LAYER, clearTouchListenersRecursive } from './uiPrimitives.ts';
import {
  clampOffset, offsetFromDrag, computeMaxOffset, computeTotalSpan,
  firstItemY, itemYAt, isItemFullyVisible, scrollbarGeometry,
} from './scrollMath.ts';

export interface ScrollListConfig {
  readonly name: string;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly itemHeight: number;
  readonly gap: number;
  /** 滚动轨道中心 x（viewport 局部坐标）。默认视口右边缘外 12px */
  readonly trackX?: number;
  readonly trackColor?: Color;
  readonly thumbColor?: Color;
  /** 轨道上下留白，默认 8 */
  readonly trackPadding?: number;
}

const DRAG_THRESHOLD = 6;

export class ScrollList {
  readonly viewport: Node;
  readonly content: Node;

  private readonly viewportHeight: number;
  private readonly itemHeight: number;
  private readonly gap: number;
  private readonly trackX: number;
  private readonly trackColor: Color;
  private readonly thumbColor: Color;
  private readonly trackPadding: number;
  private readonly trackGfx: Graphics;

  private items: readonly Node[] = [];
  private offset = 0;
  private maxOffset = 0;
  private totalSpan = 0;
  private startTouchY = 0;
  private startOffset = 0;
  private dragging = false;
  private moved = false;

  constructor(parent: Node, cfg: ScrollListConfig) {
    this.viewportHeight = cfg.viewportHeight;
    this.itemHeight = cfg.itemHeight;
    this.gap = cfg.gap;
    this.trackX = cfg.trackX ?? cfg.viewportWidth / 2 + 12;
    this.trackColor = cfg.trackColor ?? withAlpha(Tokens.color.text.primary, 34);
    this.thumbColor = cfg.thumbColor ?? Tokens.color.brand.primary;
    this.trackPadding = cfg.trackPadding ?? 8;

    this.viewport = new Node(`${cfg.name}Viewport`);
    this.viewport.setParent(parent);
    this.viewport.layer = UI_2D_LAYER;
    this.viewport.addComponent(UITransform).setContentSize(cfg.viewportWidth, cfg.viewportHeight);

    this.content = new Node(`${cfg.name}Content`);
    this.content.setParent(this.viewport);
    this.content.layer = UI_2D_LAYER;
    this.content.addComponent(UITransform).setContentSize(cfg.viewportWidth, cfg.viewportHeight);
    this.content.setPosition(0, 0, 0);

    const trackNode = new Node(`${cfg.name}Scrollbar`);
    trackNode.setParent(this.viewport);
    trackNode.layer = UI_2D_LAYER;
    trackNode.addComponent(UITransform).setContentSize(8, cfg.viewportHeight);
    this.trackGfx = trackNode.addComponent(Graphics);

    this.viewport.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.viewport.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.viewport.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.viewport.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  /** 最近一次手势是否产生有效拖动（供按钮点击抑制误触） */
  get didDrag(): boolean {
    return this.moved;
  }

  /** 当前滚动偏移（0 = 顶部） */
  get scrollOffset(): number {
    return this.offset;
  }

  /**
   * 替换列表项。函数负责清理旧项（含 tween + 触摸监听）、重排 y、重算滚动边界并重绘滚动条。
   * 传入的节点必须已 addComponent(UITransform)，且不要预先 setParent 到其它滚动容器。
   */
  setItems(items: readonly Node[]): void {
    for (const old of this.items) {
      tween(old).stop();
      clearTouchListenersRecursive(old);
      old.destroy();
    }

    this.items = items;
    const firstY = firstItemY(this.viewportHeight, this.itemHeight);
    this.totalSpan = computeTotalSpan(items.length, this.itemHeight, this.gap);
    this.maxOffset = computeMaxOffset(this.totalSpan, this.viewportHeight);

    items.forEach((item, index) => {
      item.setParent(this.content);
      item.setPosition(0, itemYAt(index, firstY, this.itemHeight, this.gap), 0);
    });

    this.offset = 0;
    this.applyPosition();
  }

  /** 由外部在列表项数据变更后调用，保持 offset 在合法区间 */
  refresh(): void {
    this.maxOffset = computeMaxOffset(this.totalSpan, this.viewportHeight);
    this.offset = clampOffset(this.offset, this.maxOffset);
    this.applyPosition();
  }

  /** 彻底移除自身（含所有子项与触摸监听），用于弹窗提前销毁 */
  destroy(): void {
    this.viewport.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.viewport.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.viewport.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.viewport.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    for (const item of this.items) {
      tween(item).stop();
      clearTouchListenersRecursive(item);
    }
    this.items = [];
    this.viewport.destroy();
  }

  private onTouchStart(e: EventTouch): void {
    this.dragging = true;
    this.moved = false;
    this.startTouchY = e.getUILocation().y;
    this.startOffset = this.offset;
  }

  private onTouchMove(e: EventTouch): void {
    if (!this.dragging || this.maxOffset <= 0) return;
    const delta = e.getUILocation().y - this.startTouchY;
    if (Math.abs(delta) > DRAG_THRESHOLD) this.moved = true;
    if (!this.moved) return;
    // 手指上滑（delta > 0）→ 内容上移 → 露出下方项
    this.offset = offsetFromDrag(this.startOffset, delta, this.maxOffset);
    this.applyPosition();
  }

  private onTouchEnd(): void {
    this.dragging = false;
    // 保留 moved 到下一次 TOUCH_START，便于同帧 TOUCH_END 的点击抑制
  }

  private applyPosition(): void {
    this.content.setPosition(0, this.offset, 0);
    this.cull();
    this.drawScrollbar();
  }

  private cull(): void {
    for (const item of this.items) {
      const halfH = (item.getComponent(UITransform)?.contentSize.height ?? this.itemHeight) / 2;
      // 严格裁剪：整项完全在视口内才渲染，杜绝半截卡片（及其内部进度条）溢出到视口外
      item.active = isItemFullyVisible(item.position.y, halfH, this.offset, this.viewportHeight);
    }
  }

  private drawScrollbar(): void {
    const g = this.trackGfx;
    const geo = scrollbarGeometry(this.viewportHeight, this.totalSpan, this.offset, this.maxOffset, this.trackPadding);
    if (!g || !geo) {
      if (g) g.node.active = false;
      return;
    }
    g.node.active = true;
    g.clear();

    g.fillColor = this.trackColor;
    g.roundRect(this.trackX - 3, geo.trackBottom, 6, geo.trackHeight, 3);
    g.fill();

    g.fillColor = this.thumbColor;
    g.roundRect(this.trackX - 4, geo.thumbBottom, 8, geo.thumbHeight, 4);
    g.fill();
  }
}
