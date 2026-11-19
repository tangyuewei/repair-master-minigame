/**
 * 成就面板 UI — 展示成就列表 + 解锁通知弹出
 *
 * P0 弹窗架构（§5.3）：本类不再字段自管 toggle()，而是与其余弹窗同构——
 * 每次 show() 新建 rootNode 挂 PopupLayer 并 pushPopup，hide() 走 popPopup 销毁。
 * 这样成就面板能被 clearPopups() 一并清理，且不再与 showMenu 的重建抢生命周期。
 *
 * 依赖 Cocos Creator（Graphics, Label, UITransform, Node, tween）。
 */

import { Node, Graphics, UITransform, Label, Color, EventTouch, tween, Vec3 } from 'cc';
import type { GameApp } from './GameApp.ts';
import { AchievementSystem } from '../domain/achievement.ts';
import {
  AchievementId,
  type AchievementDef,
} from '../config/achievements.ts';
import { drawIcon } from './design/IconDrawer.ts';
import { BOARD_SIZE, DESIGN_WIDTH, DESIGN_HEIGHT } from './ui/uiPrimitives.ts';

const UI_2D_LAYER = 1 << 25;

export class AchievementPanel {
  private readonly system: AchievementSystem;
  private readonly app: GameApp;
  private toastNode: Node | null = null;
  private toastParent: Node | null = null; // Toast 挂载点（通常是 playView）
  private readonly TOAST_DURATION = 2.5;

  // ── 会话级字段：每次 show 重建，hide 后置 null / 0 ──────────────
  private rootNode: Node | null = null;      // 全屏遮罩根节点
  private panelNode: Node | null = null;     // 中间内容面板
  private listContent: Node | null = null;
  private isDragging = false;
  private dragStartScreenY = 0;
  private contentStartY = 0;
  private scrollMinY = 0;
  private scrollMaxY = 0;

  // ── 列表视口真源（§5.5）：cull 与滚动边界共用同一口径 ────────────
  private readonly BOARD = BOARD_SIZE;        // 600，替代三处 magic number
  private readonly HEADER_H = 110;
  private readonly LIST_PAD_TOP = 12;
  private readonly LIST_PAD_BOTTOM = 16;

  constructor(system: AchievementSystem, app: GameApp) {
    this.system = system;
    this.app = app;
    // onUnlock 只在构造时注册一次；回调不得引用会话级 rootNode。
    system.onUnlock((id, def) => this.showUnlockToast(id, def));
  }

  /** 设置 Toast 通知的挂载节点（独立于面板本身） */
  setToastParent(parent: Node): void {
    this.toastParent = parent;
  }

  /** 列表可视区（面板坐标系，y 向上）—— cull 与滚动边界共用同一真源 */
  private getListViewport(): { top: number; bottom: number } {
    return {
      top: this.BOARD / 2 - this.HEADER_H - this.LIST_PAD_TOP,  // 178
      bottom: -this.BOARD / 2 + this.LIST_PAD_BOTTOM,           // -284
    };
  }

  /**
   * 构建一帧新的成就弹窗子树，返回已挂 PopupLayer 的 root（不 push）。
   * 遮罩/面板/标题/关闭/列表全部作为 root 子节点构建，完整构建后才由 show() 激活入栈。
   */
  private buildPopup(parent: Node, screenW: number, screenH: number, board: number): Node {
    const root = new Node('AchievementRoot');
    root.setParent(parent);
    root.layer = UI_2D_LAYER;
    root.addComponent(UITransform).setContentSize(screenW, screenH);
    root.setPosition(0, 0, 0);
    this.rootNode = root;

    // 遮罩独立子节点（禁止在 root 上 addComponent(Graphics) 后再别处 add）
    const maskNode = new Node('Mask');
    maskNode.layer = UI_2D_LAYER;
    maskNode.setParent(root);
    maskNode.addComponent(UITransform).setContentSize(screenW, screenH);
    const overlay = maskNode.addComponent(Graphics);
    overlay.fillColor = new Color(40, 35, 25, 200);
    overlay.rect(-screenW / 2, -screenH / 2, screenW, screenH);
    overlay.fill();

    // 吞触摸 + 点击面板外关闭（面板半宽高判定，不用 300 硬编码）
    const halfW = board / 2;
    const halfH = board / 2;
    root.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    root.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    root.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const uiPos = e.getUILocation();
      if (uiPos.x < -halfW || uiPos.x > halfW || uiPos.y < -halfH || uiPos.y > halfH) {
        this.hide();
      }
    });

    // ── 中间面板 ────────────────────────────────────────────────
    const panel = new Node('AchievementPanel');
    panel.layer = UI_2D_LAYER;
    panel.setParent(root);
    panel.addComponent(UITransform).setContentSize(board, board);
    panel.setPosition(0, 0, 0);
    this.panelNode = panel;

    // 面板背景：统一暖米色渐变（与页面背景协调）
    const bgGfx = panel.addComponent(Graphics);
    const bgSteps = 6;
    for (let i = 0; i < bgSteps; i++) {
      const t = i / bgSteps;
      const r = Math.round(235 + (222 - 235) * t);
      const g = Math.round(228 + (215 - 228) * t);
      const b = Math.round(215 + (202 - 215) * t);
      bgGfx.fillColor = new Color(r, g, b, 255);
      const yTop = board / 2 - (board / bgSteps) * i;
      bgGfx.rect(-board / 2, yTop - board / bgSteps, board, board / bgSteps + 1);
      bgGfx.fill();
    }
    bgGfx.strokeColor = new Color(180, 165, 140, 80);
    bgGfx.lineWidth = 1.5;
    bgGfx.roundRect(-board / 2, -board / 2, board, board, 16);
    bgGfx.stroke();

    // 头部渐变区域（品牌色渐变）
    const headerGfx = new Node('HeaderGfx');
    headerGfx.layer = UI_2D_LAYER;
    headerGfx.setParent(panel);
    headerGfx.addComponent(UITransform).setContentSize(board, 110);
    headerGfx.setPosition(0, board / 2 - 55, 0);
    const hdrGfx = headerGfx.addComponent(Graphics);
    const hdrSteps = 4;
    for (let i = 0; i < hdrSteps; i++) {
      const t = i / hdrSteps;
      const r = Math.round(16 + (5 - 16) * t);
      const g = Math.round(185 + (140 - 185) * t);
      const b = Math.round(129 + (95 - 129) * t);
      hdrGfx.fillColor = new Color(r, g, b, 255);
      const yTop = 55 - (110 / hdrSteps) * i;
      hdrGfx.rect(-board / 2, yTop - 110 / hdrSteps, board, 110 / hdrSteps + 1);
      hdrGfx.fill();
    }
    hdrGfx.fillColor = new Color(255, 255, 255, 60);
    hdrGfx.rect(-board / 2, -55, board, 2);
    hdrGfx.fill();

    // 标题 + 矢量奖杯图标
    const titleIconNode = new Node('TitleIcon');
    titleIconNode.layer = UI_2D_LAYER;
    titleIconNode.setParent(panel);
    titleIconNode.addComponent(UITransform).setContentSize(40, 40);
    titleIconNode.setPosition(-82, board / 2 - 45, 0);
    const titleIconGfx = titleIconNode.addComponent(Graphics);
    titleIconGfx.fillColor = new Color(232, 161, 58);
    titleIconGfx.strokeColor = new Color(232, 161, 58);
    titleIconGfx.lineWidth = 2.4;
    drawIcon(titleIconGfx, 'trophy', 0, 0, 36);

    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(panel);
    titleNode.addComponent(UITransform).setContentSize(500, 70);
    titleNode.setPosition(24, board / 2 - 45, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '成就';
    titleLabel.fontSize = 40;
    titleLabel.color = new Color(255, 255, 255);
    titleLabel.horizontalAlign = 1;
    titleLabel.verticalAlign = 1;

    // 进度统计（标题下方）
    const allProgress = this.system.getAllProgress();
    const unlockedCount = allProgress.filter(p => p.unlocked).length;
    const totalCount = allProgress.length;
    const statsNode = new Node('Stats');
    statsNode.layer = UI_2D_LAYER;
    statsNode.setParent(panel);
    statsNode.addComponent(UITransform).setContentSize(400, 30);
    statsNode.setPosition(0, board / 2 - 85, 0);
    const statsLabel = statsNode.addComponent(Label);
    statsLabel.string = `已解锁 ${unlockedCount}/${totalCount}`;
    statsLabel.fontSize = 22;
    statsLabel.color = new Color(134, 239, 172, 230);
    statsLabel.horizontalAlign = 1;
    statsLabel.verticalAlign = 1;

    // 关闭按钮（右上角，圆形半透明）
    const closeBtn = new Node('CloseBtn');
    closeBtn.layer = UI_2D_LAYER;
    closeBtn.setParent(panel);
    closeBtn.addComponent(UITransform).setContentSize(44, 44);
    closeBtn.setPosition(board / 2 - 40, board / 2 - 40, 0);
    const closeBtnGfx = closeBtn.addComponent(Graphics);
    closeBtnGfx.fillColor = new Color(255, 255, 255, 30);
    closeBtnGfx.roundRect(-22, -22, 44, 44, 22);
    closeBtnGfx.fill();
    closeBtnGfx.strokeColor = new Color(255, 255, 255, 60);
    closeBtnGfx.lineWidth = 1.5;
    closeBtnGfx.roundRect(-22, -22, 44, 44, 22);
    closeBtnGfx.stroke();
    const closeLblNode = new Node('CloseLabel');
    closeLblNode.layer = UI_2D_LAYER;
    closeLblNode.setParent(closeBtn);
    closeLblNode.addComponent(UITransform).setContentSize(44, 44);
    closeLblNode.setPosition(0, 0, 0);
    const closeLbl = closeLblNode.addComponent(Label);
    closeLbl.string = '✕';
    closeLbl.fontSize = 24;
    closeLbl.color = new Color(255, 255, 255, 200);
    closeLbl.horizontalAlign = 1;
    closeLbl.verticalAlign = 1;
    closeBtn.on(Node.EventType.TOUCH_END, () => this.hide());

    // 滚动列表容器
    this.listContent = new Node('AchievementList');
    this.listContent.layer = UI_2D_LAYER;
    this.listContent.setParent(panel);
    this.listContent.addComponent(UITransform).setContentSize(board, 2000);
    this.listContent.setPosition(0, 0, 0);
    this.setupDragScroll();
    this.renderList();
    return root;
  }

  /** 打开成就面板（同屏单弹窗：已有弹窗时忽略连点/嵌套） */
  show(): void {
    if (this.app.ui.hasPopup()) return;
    const root = this.buildPopup(this.app.popupLayer, DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE);
    root.active = true;
    this.app.ui.pushPopup(root, true);
  }

  /** 关闭成就面板：走弹窗栈出栈（retirePopup 内部 off + destroy），会话字段归零 */
  hide(): void {
    if (!this.rootNode) return;
    this.app.ui.popPopup(this.rootNode);
    this.rootNode = null;
    this.panelNode = null;
    this.listContent = null;
    this.isDragging = false;
    this.dragStartScreenY = 0;
    this.contentStartY = 0;
    this.scrollMinY = 0;
    this.scrollMaxY = 0;
  }

  /** 手动裁剪超出面板可见区域的列表项（替代 Mask 组件，避免模糊） */
  private cullListItems(contentY: number): void {
    if (!this.listContent || !this.panelNode) return;
    const vp = this.getListViewport();
    for (const child of this.listContent.children) {
      const itemY = child.position.y + contentY;
      const ut = child.getComponent(UITransform);
      const halfH = ut ? ut.contentSize.height / 2 : 40;
      const itemTop = itemY + halfH;
      const itemBottom = itemY - halfH;
      // margin = 0（最多 1px 容差）：整项落在视口内才显示，杜绝负 margin 导致的底边截断。
      child.active = (itemTop <= vp.top + 1) && (itemBottom >= vp.bottom - 1);
    }
  }

  /** 拖动滚动列表（手指在 listContent 上滑动时滚动） */
  private setupDragScroll(): void {
    if (!this.listContent) return;

    this.listContent.on(Node.EventType.TOUCH_START, (e: EventTouch) => {
      this.isDragging = true;
      this.dragStartScreenY = e.getLocation().y;
      this.contentStartY = this.listContent!.position.y;
    });

    this.listContent.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => {
      if (!this.isDragging || !this.listContent) return;
      const currentScreenY = e.getLocation().y;
      const deltaScreenY = currentScreenY - this.dragStartScreenY;
      const newY = this.contentStartY - deltaScreenY;
      const clampedY = Math.max(this.scrollMinY, Math.min(this.scrollMaxY, newY));
      this.listContent.setPosition(0, clampedY, 0);
      this.cullListItems(clampedY);
    });

    this.listContent.on(Node.EventType.TOUCH_END, () => {
      this.isDragging = false;
    });
  }

  /** 渲染成就列表 */
  private renderList(): void {
    if (!this.panelNode || !this.listContent) return;

    for (const child of this.listContent.children) {
      child.destroy();
    }

    const allProgress = this.system.getAllProgress();
    const itemWidth = this.BOARD - 40;
    const itemHeight = 80;
    const gap = 8;
    const vp = this.getListViewport();
    // 首项顶恰好落在视口顶（不再压头部），与 §5.5 视口真源同源。
    const startY = vp.top - itemHeight / 2; // 138

    const visibleItems: Array<{ progress: any; def: AchievementDef }> = [];
    allProgress.forEach((progress) => {
      const def = this.system.getDefinition(progress.id);
      if (!def) return;
      if (def.hidden && !progress.unlocked) return;
      visibleItems.push({ progress, def });
    });

    const itemCount = visibleItems.length;

    if (itemCount === 0) {
      const emptyLbl = new Node('Empty');
      emptyLbl.layer = UI_2D_LAYER;
      emptyLbl.setParent(this.listContent);
      emptyLbl.addComponent(UITransform).setContentSize(400, 60);
      emptyLbl.setPosition(0, 0, 0);
      const lbl = emptyLbl.addComponent(Label);
      lbl.string = '暂无成就';
      lbl.fontSize = 28;
      lbl.color = new Color(150, 150, 150);
      lbl.horizontalAlign = 1;
      lbl.verticalAlign = 1;
      this.scrollMinY = 0;
      this.scrollMaxY = 0;
      this.listContent.setPosition(0, 0, 0);
      this.cullListItems(0);
      return;
    }

    visibleItems.forEach((item, index) => {
      const { progress, def } = item;
      const itemY = startY - index * (itemHeight + gap);

      const itemNode = new Node(`AchievementItem_${progress.id}`);
      itemNode.layer = UI_2D_LAYER;
      itemNode.addComponent(UITransform).setContentSize(itemWidth, itemHeight);
      itemNode.setPosition(0, itemY, 0);
      itemNode.setParent(this.listContent);

      const gfx = itemNode.addComponent(Graphics);
      const halfW = itemWidth / 2;
      const halfH = itemHeight / 2;

      if (progress.unlocked) {
        gfx.fillColor = new Color(255, 255, 255, 160);
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.fill();
        gfx.strokeColor = new Color(210, 180, 60, 150);
        gfx.lineWidth = 1.5;
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.stroke();
      } else {
        gfx.fillColor = new Color(0, 0, 0, 20);
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.fill();
        gfx.strokeColor = new Color(160, 150, 135, 80);
        gfx.lineWidth = 1;
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.stroke();
      }

      const iconBgNode = new Node('IconBg');
      iconBgNode.layer = UI_2D_LAYER;
      iconBgNode.setParent(itemNode);
      iconBgNode.addComponent(UITransform).setContentSize(52, 52);
      iconBgNode.setPosition(-halfW + 40, 0, 0);
      const iconBgGfx = iconBgNode.addComponent(Graphics);
      iconBgGfx.fillColor = progress.unlocked
        ? new Color(210, 180, 60, 80)
        : new Color(160, 150, 135, 60);
      iconBgGfx.circle(0, 0, 26);
      iconBgGfx.fill();

      const iconNode = new Node('Icon');
      iconNode.layer = UI_2D_LAYER;
      iconNode.setParent(itemNode);
      iconNode.addComponent(UITransform).setContentSize(52, 52);
      iconNode.setPosition(-halfW + 40, 0, 0);
      if (progress.unlocked) {
        const iconLbl = iconNode.addComponent(Label);
        iconLbl.string = def.icon;
        iconLbl.fontSize = 28;
        iconLbl.color = new Color(80, 65, 20);
        iconLbl.horizontalAlign = 1;
        iconLbl.verticalAlign = 1;
      } else {
        const lockGfx = iconNode.addComponent(Graphics);
        lockGfx.fillColor = new Color(140, 135, 125);
        lockGfx.strokeColor = new Color(140, 135, 125);
        lockGfx.lineWidth = 2.4;
        drawIcon(lockGfx, 'lock', 0, 0, 26);
      }

      const titleNode = new Node('Title');
      titleNode.layer = UI_2D_LAYER;
      titleNode.setParent(itemNode);
      titleNode.addComponent(UITransform).setContentSize(itemWidth - 120, 32);
      titleNode.setPosition(20, 14, 0);
      const titleLbl = titleNode.addComponent(Label);
      titleLbl.string = def.title;
      titleLbl.fontSize = 24;
      titleLbl.color = progress.unlocked ? new Color(160, 130, 20) : new Color(100, 95, 85);
      titleLbl.horizontalAlign = 0;
      titleLbl.verticalAlign = 1;

      const descNode = new Node('Desc');
      descNode.layer = UI_2D_LAYER;
      descNode.setParent(itemNode);
      descNode.addComponent(UITransform).setContentSize(itemWidth - 120, 24);
      descNode.setPosition(20, -12, 0);
      const descLbl = descNode.addComponent(Label);
      descLbl.string = def.description;
      descLbl.fontSize = 18;
      descLbl.color = progress.unlocked ? new Color(120, 110, 80, 230) : new Color(130, 125, 115, 200);
      descLbl.horizontalAlign = 0;
      descLbl.verticalAlign = 1;

      if (!progress.unlocked && def.condition.target > 1) {
        const barNode = new Node('ProgressBar');
        barNode.layer = UI_2D_LAYER;
        barNode.setParent(itemNode);
        barNode.addComponent(UITransform).setContentSize(itemWidth - 120, 8);
        barNode.setPosition(20, -halfH + 12, 0);

        const barGfx = barNode.addComponent(Graphics);
        barGfx.fillColor = new Color(200, 192, 178, 255);
        barGfx.roundRect(-(itemWidth - 120) / 2, -4, itemWidth - 120, 8, 4);
        barGfx.fill();
        const ratio = Math.min(progress.currentValue / def.condition.target, 1);
        const barR = Math.round(16 + ratio * 20);
        const barG = Math.round(185 - ratio * 30);
        const barB = Math.round(129 + ratio * 60);
        barGfx.fillColor = new Color(barR, barG, barB, 255);
        barGfx.roundRect(-(itemWidth - 120) / 2, -4, (itemWidth - 120) * ratio, 8, 4);
        barGfx.fill();
      }

      itemNode.setPosition(itemWidth, itemY, 0);
      tween(itemNode)
        .delay(index * 0.04)
        .to(0.25, { position: new Vec3(0, itemY, 0) }, { easing: 'backOut' })
        .start();
    });

    // 滚动边界：与 cull 共用 getListViewport() 单一真源。
    const visibleSpan = vp.top - vp.bottom;                              // 462
    const totalListSpan = itemCount * itemHeight + (itemCount - 1) * gap; // 项总跨度
    const scrollRange = Math.max(0, totalListSpan - visibleSpan);
    this.scrollMinY = 0;
    this.scrollMaxY = scrollRange;
    this.listContent.setPosition(0, 0, 0);
    this.cullListItems(0);
  }

  /** 弹出解锁通知（屏幕顶部滑入 + 自动滑出），父节点强制 toastParent（不回落会话节点） */
  private showUnlockToast(id: AchievementId, def: AchievementDef): void {
    if (this.toastNode && this.toastNode.isValid) {
      tween(this.toastNode).stop();
      this.toastNode.destroy();
    }

    this.toastNode = new Node('AchievementToast');
    this.toastNode.layer = UI_2D_LAYER;
    this.toastNode.addComponent(UITransform).setContentSize(440, 85);
    this.toastNode.setPosition(0, 350, 0);

    const gfx = this.toastNode.addComponent(Graphics);
    gfx.fillColor = new Color(0, 0, 0, 210);
    gfx.roundRect(-220, -42, 440, 85, 16);
    gfx.fill();
    gfx.strokeColor = new Color(255, 215, 0, 180);
    gfx.lineWidth = 2;
    gfx.roundRect(-220, -42, 440, 85, 16);
    gfx.stroke();

    const lblNode = new Node('ToastLabel');
    lblNode.layer = UI_2D_LAYER;
    lblNode.setParent(this.toastNode);
    lblNode.addComponent(UITransform).setContentSize(410, 65);
    lblNode.setPosition(0, 0, 0);
    const lbl = lblNode.addComponent(Label);
    lbl.string = `${def.icon}  ${def.title}`;
    lbl.fontSize = 30;
    lbl.color = new Color(255, 215, 0);
    lbl.horizontalAlign = 1;
    lbl.verticalAlign = 1;

    // 强制挂到 playView（由 setToastParent 设置），删除 rootNode 回退——
    // 迁移后 rootNode 是会话级，回退会把 Toast 挂到已 retire 的节点上。
    if (this.toastParent) {
      this.toastNode.setParent(this.toastParent);
    }

    tween(this.toastNode)
      .to(0.3, { position: new Vec3(0, 280, 0) }, { easing: 'backOut' })
      .delay(this.TOAST_DURATION - 0.3)
      .to(0.3, { position: new Vec3(0, 350, 0) }, { easing: 'sineIn' })
      .call(() => {
        if (this.toastNode && this.toastNode.isValid) {
          tween(this.toastNode).stop();
          this.toastNode.destroy();
          this.toastNode = null;
        }
      })
      .start();
  }
}
