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
import { DESIGN_WIDTH, DESIGN_HEIGHT, C } from './ui/uiPrimitives.ts';
import { lerpColor, withAlpha } from './design/DesignTokens.ts';
import { ScrollList } from './ui/ScrollList.ts';

const UI_2D_LAYER = 1 << 25;

export class AchievementPanel {
  private readonly system: AchievementSystem;
  private readonly app: GameApp;
  private toastNode: Node | null = null;
  private toastParent: Node | null = null; // Toast 挂载点（通常是 playView）
  private readonly TOAST_DURATION = 2.5;

  // ── 会话级字段：每次 show 重建，hide 后置 null ───────────────────
  private rootNode: Node | null = null;      // 全屏遮罩根节点
  private panelNode: Node | null = null;     // 中间内容面板
  private scrollList: ScrollList | null = null;

  // ── 面板与列表视口常量（与商店弹窗统一 640×920）────────────────────
  private readonly PANEL_W = 640;
  private readonly PANEL_H = 920;
  private readonly HEADER_H = 110;
  private readonly LIST_PAD_TOP = 0;     // 视口顶紧贴头部下沿，上溢由头部节点裁切
  // 下留白必须 ≥ 半项高 + overscan(8)，否则滚动过渡时半截卡片会溢出面板、画到深色遮罩上。
  // ITEM_H/2 + 8 = 56，取 64 留余量；这段区域由底部同色遮挡带覆盖。
  private readonly LIST_PAD_BOTTOM = 64;
  private readonly LIST_SIDE_PAD = 44;   // 列表左右留白，滚动条在留白内
  private readonly ITEM_H = 96;
  private readonly ITEM_GAP = 8;

  /**
   * 列表可视区（面板坐标系，y 向上）。
   * top = 面板顶 - 头部；bottom = 面板底 + 下留白。
   * 面板 640×920 → top=350 / bottom=-396，跨度 746，中心 y=-23。
   */
  private getListViewport(): { top: number; bottom: number; centerY: number; span: number } {
    const top = this.PANEL_H / 2 - this.HEADER_H - this.LIST_PAD_TOP;  // 350
    const bottom = -this.PANEL_H / 2 + this.LIST_PAD_BOTTOM;           // -396
    return { top, bottom, centerY: (top + bottom) / 2, span: top - bottom };
  }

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

  /**
   * 构建一帧新的成就弹窗子树，返回已挂 PopupLayer 的 root（不 push）。
   * 遮罩/面板/标题/关闭/列表全部作为 root 子节点构建，完整构建后才由 show() 激活入栈。
   */
  private buildPopup(parent: Node, screenW: number, screenH: number): Node {
    const boardW = this.PANEL_W;
    const boardH = this.PANEL_H;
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

    // 吞触摸 + 点击面板外关闭（面板半宽高判定，随 640×920 自动同步）
    const halfW = boardW / 2;
    const halfH = boardH / 2;
    root.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    root.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    root.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const uiPos = e.getUILocation();
      if (uiPos.x < -halfW || uiPos.x > halfW || uiPos.y < -halfH || uiPos.y > halfH) {
        this.hide();
      }
    });

    // ── 中间面板（与商店一致 640×920）────────────────────────────
    const panel = new Node('AchievementPanel');
    panel.layer = UI_2D_LAYER;
    panel.setParent(root);
    panel.addComponent(UITransform).setContentSize(boardW, boardH);
    panel.setPosition(0, 0, 0);
    this.panelNode = panel;

    // 面板背景：复用商店同款暖米色渐变令牌（单一真源）
    // drawWarmPanelBackground 会额外 addComponent(Graphics)，故用独立子节点承载
    const bgNode = new Node('PanelBg');
    bgNode.layer = UI_2D_LAYER;
    bgNode.setParent(panel);
    const bgGfx = bgNode.addComponent(Graphics);
    const from = C.surface.card;
    const to = C.surface.sunken;
    const bgSteps = 8;
    for (let i = 0; i < bgSteps; i++) {
      bgGfx.fillColor = lerpColor(from, to, i / bgSteps);
      const yTop = boardH / 2 - (boardH / bgSteps) * i;
      bgGfx.rect(-boardW / 2, yTop - boardH / bgSteps, boardW, boardH / bgSteps + 1);
      bgGfx.fill();
    }
    bgGfx.strokeColor = withAlpha(C.brand.primary, 90);
    bgGfx.lineWidth = 1.5;
    bgGfx.roundRect(-boardW / 2, -boardH / 2, boardW, boardH, 20);
    bgGfx.stroke();

    // 头部渐变区域（品牌色渐变，宽度随面板）
    const headerGfx = new Node('HeaderGfx');
    headerGfx.layer = UI_2D_LAYER;
    headerGfx.setParent(panel);
    headerGfx.addComponent(UITransform).setContentSize(boardW, this.HEADER_H);
    headerGfx.setPosition(0, boardH / 2 - this.HEADER_H / 2, 0);
    const hdrGfx = headerGfx.addComponent(Graphics);
    const hdrSteps = 4;
    for (let i = 0; i < hdrSteps; i++) {
      const t = i / hdrSteps;
      const r = Math.round(16 + (5 - 16) * t);
      const g = Math.round(185 + (140 - 185) * t);
      const b = Math.round(129 + (95 - 129) * t);
      hdrGfx.fillColor = new Color(r, g, b, 255);
      const yTop = this.HEADER_H / 2 - (this.HEADER_H / hdrSteps) * i;
      hdrGfx.rect(-boardW / 2, yTop - this.HEADER_H / hdrSteps, boardW, this.HEADER_H / hdrSteps + 1);
      hdrGfx.fill();
    }
    hdrGfx.fillColor = new Color(255, 255, 255, 60);
    hdrGfx.rect(-boardW / 2, -this.HEADER_H / 2, boardW, 2);
    hdrGfx.fill();

    // 标题 + 矢量奖杯图标
    const titleIconNode = new Node('TitleIcon');
    titleIconNode.layer = UI_2D_LAYER;
    titleIconNode.setParent(panel);
    titleIconNode.addComponent(UITransform).setContentSize(40, 40);
    titleIconNode.setPosition(-82, boardH / 2 - 45, 0);
    const titleIconGfx = titleIconNode.addComponent(Graphics);
    titleIconGfx.fillColor = new Color(232, 161, 58);
    titleIconGfx.strokeColor = new Color(232, 161, 58);
    titleIconGfx.lineWidth = 2.4;
    drawIcon(titleIconGfx, 'trophy', 0, 0, 36);

    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(panel);
    // 盒 50 = 40pt 自然盒（2026-11-19：原 70 与统计行盒重叠 10px）
    titleNode.addComponent(UITransform).setContentSize(500, 50);
    titleNode.setPosition(24, boardH / 2 - 40, 0);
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
    // 盒 28 / y=372：与标题盒底(395)净距 9、与列表视口顶(350)净距 8（2026-11-19）
    statsNode.addComponent(UITransform).setContentSize(400, 28);
    statsNode.setPosition(0, boardH / 2 - 88, 0);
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
    closeBtn.setPosition(boardW / 2 - 40, boardH / 2 - 40, 0);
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

    // ── 可滚动成就列表 ──────────────────────────────────────────
    // 裁剪方案（项目弃用 Mask，纯层级遮挡）：
    // 1) 视口顶紧贴头部下沿 → 上溢卡片被「渲染在列表之上」的头部节点盖住；
    // 2) 视口底与面板底之间放一条面板同色遮挡带 → 下溢卡片被盖住；
    // 3) 固定元素（头部/标题/统计/关闭）统一提到列表之上渲染。
    const vp = this.getListViewport();
    const listWidth = boardW - this.LIST_SIDE_PAD * 2; // 552

    this.scrollList = new ScrollList(panel, {
      name: 'AchievementList',
      viewportWidth: listWidth,
      viewportHeight: vp.span,
      itemHeight: this.ITEM_H,
      gap: this.ITEM_GAP,
      trackX: listWidth / 2 + 16, // 轨道落在右侧留白内
    });
    this.scrollList.viewport.setPosition(0, vp.centerY, 0);
    this.renderList();

    // 底部遮挡带：盖住视口底以下、面板底以内的下溢卡片。宽度覆盖列表区即可，
    // 不覆盖右侧滚动条轨道。颜色取面板渐变底色（与近底部背景一致）。
    const shadeH = this.LIST_PAD_BOTTOM + 2;
    const bottomShade = new Node('ListBottomShade');
    bottomShade.layer = UI_2D_LAYER;
    bottomShade.setParent(panel);
    bottomShade.addComponent(UITransform).setContentSize(listWidth, shadeH);
    bottomShade.setPosition(0, -boardH / 2 + shadeH / 2, 0);
    const shadeGfx = bottomShade.addComponent(Graphics);
    // 与面板渐变最后一段（i=bgSteps-1）同色，避免出现可见色带
    shadeGfx.fillColor = lerpColor(C.surface.card, C.surface.sunken, (bgSteps - 1) / bgSteps);
    shadeGfx.rect(-listWidth / 2, -shadeH / 2, listWidth, shadeH);
    shadeGfx.fill();

    // 固定元素提到列表与遮挡带之上（Cocos 兄弟节点后添加者渲染在上），
    // 保证滚动时越界卡片不会盖住标题/统计/关闭按钮。
    for (const name of ['HeaderGfx', 'TitleIcon', 'Title', 'Stats', 'CloseBtn']) {
      const fixed = panel.getChildByName(name);
      if (fixed) fixed.setSiblingIndex(panel.children.length - 1);
    }
    return root;
  }

  /** 打开成就面板（同屏单弹窗：已有弹窗时忽略连点/嵌套） */
  show(): void {
    if (this.app.ui.hasPopup()) return;
    const root = this.buildPopup(this.app.popupLayer, DESIGN_WIDTH, DESIGN_HEIGHT);
    root.active = true;
    this.app.ui.pushPopup(root, true);
  }

  /** 关闭成就面板：走弹窗栈出栈（retirePopup 内部 off + destroy），会话字段归零 */
  hide(): void {
    if (!this.rootNode) return;
    this.app.ui.popPopup(this.rootNode);
    this.rootNode = null;
    this.panelNode = null;
    this.scrollList = null; // UIManager.retirePopup 已递归 off + destroy，此处仅断引用
  }

  /** 渲染成就列表 */
  private renderList(): void {
    if (!this.panelNode || !this.scrollList) return;

    const allProgress = this.system.getAllProgress();
    const itemWidth = this.PANEL_W - this.LIST_SIDE_PAD * 2; // 552，与视口同宽
    const itemHeight = this.ITEM_H;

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
      emptyLbl.addComponent(UITransform).setContentSize(400, 60);
      const lbl = emptyLbl.addComponent(Label);
      lbl.string = '暂无成就';
      lbl.fontSize = 28;
      lbl.color = new Color(150, 150, 150);
      lbl.horizontalAlign = 1;
      lbl.verticalAlign = 1;
      this.scrollList.setItems([emptyLbl]);
      // 空态应落在列表区中心；setItems 默认把首项排到视口顶部，此处覆盖。
      // viewport 局部 y=0 即列表区中心，仍在 cull 视口内，active 保持 true。
      emptyLbl.setPosition(0, 0, 0);
      return;
    }

    const itemNodes: Node[] = [];
    visibleItems.forEach((item) => {
      const { progress, def } = item;

      const itemNode = new Node(`AchievementItem_${progress.id}`);
      itemNode.layer = UI_2D_LAYER;
      itemNode.addComponent(UITransform).setContentSize(itemWidth, itemHeight);
      itemNodes.push(itemNode);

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
      // 条目内三行 8px 净距（2026-11-19：原 14/-12 盒重叠 2px）
      titleNode.setPosition(20, 28, 0); // 盒 [12, 44]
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
      descNode.setPosition(20, -8, 0); // 盒 [-20, 4]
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

    });

    // ScrollList 统一负责 setParent / y 排布 / cull / 滚动边界 / 可见滚动条。
    // 入场动画只做短距 y 位移（12px 内），卡片始终留在视口内：
    // 旧版从 x=itemWidth 横向滑入会把卡片甩到面板外、盖住遮罩，是"元素显示不全/覆盖"根因。
    this.scrollList.setItems(itemNodes);
    itemNodes.forEach((node, index) => {
      const targetY = node.position.y;
      node.setPosition(0, targetY - 12, 0);
      tween(node)
        .delay(Math.min(index, 8) * 0.03)
        .to(0.2, { position: new Vec3(0, targetY, 0) }, { easing: 'quadOut' })
        .start();
    });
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
