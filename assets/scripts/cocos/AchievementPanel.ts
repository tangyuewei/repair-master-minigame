/**
 * 成就面板 UI — 展示成就列表 + 解锁通知弹出
 *
 * 依赖 Cocos Creator（Graphics, Label, UITransform, Node, Mask, tween）。
 */

import { Node, Graphics, UITransform, Label, Color, EventTouch, tween, Vec3 } from 'cc';
import { AchievementSystem } from '../domain/achievement.ts';
import {
  achievementConfigs,
  AchievementId,
  type AchievementDef,
} from '../config/achievements.ts';
import { drawIcon } from './design/IconDrawer.ts';

const UI_2D_LAYER = 1 << 25;

export class AchievementPanel {
  private system: AchievementSystem;
  private rootNode: Node | null = null;      // 全屏遮罩根节点
  private panelNode: Node | null = null;     // 中间内容面板
  private listContent: Node | null = null;
  private toastNode: Node | null = null;
  private toastParent: Node | null = null; // Toast 挂载点（通常是 playView）
  private readonly TOAST_DURATION = 2.5;

  constructor(system: AchievementSystem) {
    this.system = system;
    system.onUnlock((id, def) => this.showUnlockToast(id, def));
  }

  /** 设置 Toast 通知的挂载节点（独立于面板本身） */
  setToastParent(parent: Node): void {
    this.toastParent = parent;
  }

  /** 创建成就面板（全屏弹窗，默认隐藏） */
  build(parentNode: Node, screenWidth: number, screenHeight: number, boardSize: number): void {
    // 全屏根节点：用于承载遮罩并统一显隐
    this.rootNode = new Node('AchievementRoot');
    this.rootNode.layer = UI_2D_LAYER;
    this.rootNode.setParent(parentNode);
    const rootUT = this.rootNode.addComponent(UITransform);
    rootUT.setContentSize(screenWidth, screenHeight);
    this.rootNode.setPosition(0, 0, 0);
    this.rootNode.active = false;

    // 全屏半透明遮罩（暖色调）
    const overlay = this.rootNode.addComponent(Graphics);
    overlay.fillColor = new Color(40, 35, 25, 200);
    overlay.rect(-screenWidth / 2, -screenHeight / 2, screenWidth, screenHeight);
    overlay.fill();

    // 吞触摸：阻止穿透到下面的关卡卡片，同时点击遮罩区域关闭面板
    const halfW = boardSize / 2;
    const halfH = boardSize / 2;
    this.rootNode.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    this.rootNode.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    this.rootNode.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const uiPos = e.getUILocation();
      if (uiPos.x < -halfW || uiPos.x > halfW || uiPos.y < -halfH || uiPos.y > halfH) {
        this.toggle(false);
      }
    });

    // 中间面板
    this.panelNode = new Node('AchievementPanel');
    this.panelNode.layer = UI_2D_LAYER;
    this.panelNode.setParent(this.rootNode);
    const ut = this.panelNode.addComponent(UITransform);
    ut.setContentSize(boardSize, boardSize);
    this.panelNode.setPosition(0, 0, 0);

    // 面板背景：统一暖米色渐变（与页面背景协调）
    const bgGfx = this.panelNode.addComponent(Graphics);
    const bgSteps = 6;
    for (let i = 0; i < bgSteps; i++) {
      const t = i / bgSteps;
      // 暖米棕色渐变：(235,228,215) → (222,215,202)
      const r = Math.round(235 + (222 - 235) * t);
      const g = Math.round(228 + (215 - 228) * t);
      const b = Math.round(215 + (202 - 215) * t);
      bgGfx.fillColor = new Color(r, g, b, 255);
      const yTop = boardSize / 2 - (boardSize / bgSteps) * i;
      bgGfx.rect(-boardSize / 2, yTop - boardSize / bgSteps, boardSize, boardSize / bgSteps + 1);
      bgGfx.fill();
    }
    // 面板圆角描边
    bgGfx.strokeColor = new Color(180, 165, 140, 80);
    bgGfx.lineWidth = 1.5;
    bgGfx.roundRect(-boardSize / 2, -boardSize / 2, boardSize, boardSize, 16);
    bgGfx.stroke();

    // 头部渐变区域（暖金色调，与面板暖色系一致）
    const headerGfx = new Node('HeaderGfx');
    headerGfx.layer = UI_2D_LAYER;
    headerGfx.setParent(this.panelNode);
    const headerUt = headerGfx.addComponent(UITransform);
    headerUt.setContentSize(boardSize, 110);
    headerGfx.setPosition(0, boardSize / 2 - 55, 0);
    const hdrGfx = headerGfx.addComponent(Graphics);
    // 头部使用品牌色渐变（与其他页面标题栏统一）
    const hdrSteps = 4;
    for (let i = 0; i < hdrSteps; i++) {
      const t = i / hdrSteps;
      const r = Math.round(16 + (5 - 16) * t);
      const g = Math.round(185 + (140 - 185) * t);
      const b = Math.round(129 + (95 - 129) * t);
      hdrGfx.fillColor = new Color(r, g, b, 255);
      const yTop = 55 - (110 / hdrSteps) * i;
      hdrGfx.rect(-boardSize / 2, yTop - 110 / hdrSteps, boardSize, 110 / hdrSteps + 1);
      hdrGfx.fill();
    }
    // 头部底部分隔线
    hdrGfx.fillColor = new Color(255, 255, 255, 60);
    hdrGfx.rect(-boardSize / 2, -55, boardSize, 2);
    hdrGfx.fill();

    // 标题 + 矢量奖杯图标
    const titleIconNode = new Node('TitleIcon');
    titleIconNode.layer = UI_2D_LAYER;
    titleIconNode.setParent(this.panelNode);
    titleIconNode.addComponent(UITransform).setContentSize(40, 40);
    titleIconNode.setPosition(-82, boardSize / 2 - 45, 0);
    const titleIconGfx = titleIconNode.addComponent(Graphics);
    titleIconGfx.fillColor = new Color(232, 161, 58); // brand.accent
    titleIconGfx.strokeColor = new Color(232, 161, 58);
    titleIconGfx.lineWidth = 2.4;
    drawIcon(titleIconGfx, 'trophy', 0, 0, 36);

    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(this.panelNode);
    const titleUt = titleNode.addComponent(UITransform);
    titleUt.setContentSize(500, 70);
    titleNode.setPosition(24, boardSize / 2 - 45, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '成就';
    titleLabel.fontSize = 40;
    titleLabel.color = new Color(255, 255, 255);
    titleLabel.horizontalAlign = 1; // CENTER
    titleLabel.verticalAlign = 1;

    // 进度统计（标题下方）
    const allProgress = this.system.getAllProgress();
    const unlockedCount = allProgress.filter(p => p.unlocked).length;
    const totalCount = allProgress.length;
    const statsNode = new Node('Stats');
    statsNode.layer = UI_2D_LAYER;
    statsNode.setParent(this.panelNode);
    const statsUt = statsNode.addComponent(UITransform);
    statsUt.setContentSize(400, 30);
    statsNode.setPosition(0, boardSize / 2 - 85, 0);
    const statsLabel = statsNode.addComponent(Label);
    statsLabel.string = `已解锁 ${unlockedCount}/${totalCount}`;
    statsLabel.fontSize = 22;
    statsLabel.color = new Color(134, 239, 172, 230);
    statsLabel.horizontalAlign = 1;
    statsLabel.verticalAlign = 1;

    // 关闭按钮（右上角，圆形半透明）
    const closeBtn = new Node('CloseBtn');
    closeBtn.layer = UI_2D_LAYER;
    closeBtn.setParent(this.panelNode);
    const closeBtnUt = closeBtn.addComponent(UITransform);
    closeBtnUt.setContentSize(44, 44);
    closeBtn.setPosition(boardSize / 2 - 40, boardSize / 2 - 40, 0);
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
    const closeLblUt = closeLblNode.addComponent(UITransform);
    closeLblUt.setContentSize(44, 44);
    closeLblNode.setPosition(0, 0, 0);
    const closeLbl = closeLblNode.addComponent(Label);
    closeLbl.string = '✕';
    closeLbl.fontSize = 24;
    closeLbl.color = new Color(255, 255, 255, 200);
    closeLbl.horizontalAlign = 1;
    closeLbl.verticalAlign = 1;
    closeBtn.on(Node.EventType.TOUCH_END, () => this.toggle(false));

    // 滚动列表容器
    this.listContent = new Node('AchievementList');
    this.listContent.layer = UI_2D_LAYER;
    this.listContent.setParent(this.panelNode);
    const listUt = this.listContent.addComponent(UITransform);
    listUt.setContentSize(boardSize, 2000);
    this.listContent.setPosition(0, 0, 0);

    // 拖动滚动
    this.setupDragScroll();

    this.renderList();
  }

  /** 手动裁剪超出面板可见区域的列表项（替代 Mask 组件，避免模糊） */
  private cullListItems(contentY: number): void {
    if (!this.listContent || !this.panelNode) return;
    const boardSize = 600;
    const visibleTop = boardSize / 2;      // 面板顶部
    const visibleBottom = -boardSize / 2;  // 面板底部
    const margin = 50; // 额外边距，避免边缘闪烁
    for (const child of this.listContent.children) {
      const itemY = child.position.y + contentY;
      const ut = child.getComponent(UITransform);
      const halfH = ut ? ut.contentSize.height / 2 : 40;
      // 项的可见范围：itemY - halfH ~ itemY + halfH
      const itemTop = itemY + halfH;
      const itemBottom = itemY - halfH;
      child.active = itemTop > visibleBottom - margin && itemBottom < visibleTop + margin;
    }
  }

  private isDragging = false;
  private dragStartScreenY = 0;
  private contentStartY = 0;
  private scrollMinY = 0;
  private scrollMaxY = 0;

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
      // 屏幕 y 向下增，Cocos y 向上增，手指上滑（deltaScreenY<0）→ listContent.y 增大
      const newY = this.contentStartY - deltaScreenY;
      const clampedY = Math.max(this.scrollMinY, Math.min(this.scrollMaxY, newY));
      this.listContent.setPosition(0, clampedY, 0);
      // 手动裁剪：隐藏面板可见区域之外的列表项（替代 Mask 组件）
      this.cullListItems(clampedY);
    });

    this.listContent.on(Node.EventType.TOUCH_END, () => {
      this.isDragging = false;
    });
  }

  /** 显示/隐藏面板 */
  toggle(visible?: boolean): void {
    if (!this.rootNode) return;
    this.rootNode.active = visible ?? !this.rootNode.active;
    if (this.rootNode.active) {
      this.renderList();
    }
  }

  /** 渲染成就列表 */
  private renderList(): void {
    if (!this.panelNode || !this.listContent) return;

    // 清除旧列表项
    for (const child of this.listContent.children) {
      child.destroy();
    }

    const allProgress = this.system.getAllProgress();
    const boardSize = 600;
    const itemWidth = boardSize - 40;
    const itemHeight = 80; // 略缩以更好适配
    const startY = boardSize / 2 - 130; // 170
    const gap = 8;

    // 过滤可见的成就（非隐藏 + 已解锁的隐藏项）
    const visibleItems: Array<{ progress: any; def: AchievementDef }> = [];
    allProgress.forEach((progress) => {
      const def = this.system.getDefinition(progress.id);
      if (!def) return;
      if (def.hidden && !progress.unlocked) return;
      visibleItems.push({ progress, def });
    });

    const itemCount = visibleItems.length;

    if (itemCount === 0) {
      // 空状态
      const emptyLbl = new Node('Empty');
      emptyLbl.layer = UI_2D_LAYER;
      emptyLbl.setParent(this.listContent);
      const emptyUt = emptyLbl.addComponent(UITransform);
      emptyUt.setContentSize(400, 60);
      emptyLbl.setPosition(0, 0, 0);
      const lbl = emptyLbl.addComponent(Label);
      lbl.string = '暂无成就';
      lbl.fontSize = 28;
      lbl.color = new Color(150, 150, 150);
      lbl.horizontalAlign = 1;
      lbl.verticalAlign = 1;
      this.scrollMinY = 0;
      this.scrollMaxY = 0;
      // 重置 listContent 位置
      this.listContent.setPosition(0, 0, 0);
      this.cullListItems(0);
      return;
    }

    // 创建 items（作为 listContent 的子节点，便于整体拖动）
    visibleItems.forEach((item, index) => {
      const { progress, def } = item;
      const itemY = startY - index * (itemHeight + gap);

      const itemNode = new Node(`AchievementItem_${progress.id}`);
      itemNode.layer = UI_2D_LAYER;
      const itemUt = itemNode.addComponent(UITransform);
      itemUt.setContentSize(itemWidth, itemHeight);
      itemNode.setPosition(0, itemY, 0);
      itemNode.setParent(this.listContent);

      // 背景卡片（渐变效果）
      const gfx = itemNode.addComponent(Graphics);
      const halfW = itemWidth / 2;
      const halfH = itemHeight / 2;

      if (progress.unlocked) {
        // 解锁成就：白色半透明卡片 + 金色边框
        gfx.fillColor = new Color(255, 255, 255, 160);
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.fill();
        // 金色边框
        gfx.strokeColor = new Color(210, 180, 60, 150);
        gfx.lineWidth = 1.5;
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.stroke();
      } else {
        // 未解锁：浅灰半透明卡片
        gfx.fillColor = new Color(0, 0, 0, 20);
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.fill();
        // 微妙边框
        gfx.strokeColor = new Color(160, 150, 135, 80);
        gfx.lineWidth = 1;
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.stroke();
      }

      // 图标 (位置：左侧，圆形背景)
      const iconBgNode = new Node('IconBg');
      iconBgNode.layer = UI_2D_LAYER;
      iconBgNode.setParent(itemNode);
      const iconBgUt = iconBgNode.addComponent(UITransform);
      iconBgUt.setContentSize(52, 52);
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
      const iconUt = iconNode.addComponent(UITransform);
      iconUt.setContentSize(52, 52);
      iconNode.setPosition(-halfW + 40, 0, 0);
      if (progress.unlocked) {
        // 已解锁：显示配置图标（内容层图标，后续统一替换）
        const iconLbl = iconNode.addComponent(Label);
        iconLbl.string = def.icon;
        iconLbl.fontSize = 28;
        iconLbl.color = new Color(80, 65, 20);
        iconLbl.horizontalAlign = 1;
        iconLbl.verticalAlign = 1;
      } else {
        // 未解锁：矢量锁图标
        const lockGfx = iconNode.addComponent(Graphics);
        lockGfx.fillColor = new Color(140, 135, 125);
        lockGfx.strokeColor = new Color(140, 135, 125);
        lockGfx.lineWidth = 2.4;
        drawIcon(lockGfx, 'lock', 0, 0, 26);
      }

      // 标题
      const titleNode = new Node('Title');
      titleNode.layer = UI_2D_LAYER;
      titleNode.setParent(itemNode);
      const titleUt = titleNode.addComponent(UITransform);
      titleUt.setContentSize(itemWidth - 120, 32);
      titleNode.setPosition(20, 14, 0);
      const titleLbl = titleNode.addComponent(Label);
      titleLbl.string = def.title;
      titleLbl.fontSize = 24;
      titleLbl.color = progress.unlocked ? new Color(160, 130, 20) : new Color(100, 95, 85);
      titleLbl.horizontalAlign = 0;
      titleLbl.verticalAlign = 1;

      // 描述
      const descNode = new Node('Desc');
      descNode.layer = UI_2D_LAYER;
      descNode.setParent(itemNode);
      const descUt = descNode.addComponent(UITransform);
      descUt.setContentSize(itemWidth - 120, 24);
      descNode.setPosition(20, -12, 0);
      const descLbl = descNode.addComponent(Label);
      descLbl.string = def.description;
      descLbl.fontSize = 18;
      descLbl.color = progress.unlocked ? new Color(120, 110, 80, 230) : new Color(130, 125, 115, 200);
      descLbl.horizontalAlign = 0;
      descLbl.verticalAlign = 1;

      // 进度条
      if (!progress.unlocked && def.condition.target > 1) {
        const barNode = new Node('ProgressBar');
        barNode.layer = UI_2D_LAYER;
        barNode.setParent(itemNode);
        const barUt = barNode.addComponent(UITransform);
        barUt.setContentSize(itemWidth - 120, 8);
        barNode.setPosition(20, -halfH + 12, 0);

        const barGfx = barNode.addComponent(Graphics);
        barGfx.fillColor = new Color(200, 192, 178, 255);
        barGfx.roundRect(-(itemWidth - 120) / 2, -4, itemWidth - 120, 8, 4);
        barGfx.fill();
        const ratio = Math.min(progress.currentValue / def.condition.target, 1);
        // 进度条渐变色（绿→蓝）
        const barR = Math.round(16 + ratio * 20);
        const barG = Math.round(185 - ratio * 30);
        const barB = Math.round(129 + ratio * 60);
        barGfx.fillColor = new Color(barR, barG, barB, 255);
        barGfx.roundRect(-(itemWidth - 120) / 2, -4, (itemWidth - 120) * ratio, 8, 4);
        barGfx.fill();
      }

      // 入场动画（交错延迟滑入）
      itemNode.setPosition(itemWidth, itemY, 0);
      tween(itemNode)
        .delay(index * 0.04)
        .to(0.25, { position: new Vec3(0, itemY, 0) }, { easing: 'backOut' })
        .start();
    });
    
    // 计算滚动边界
    // 列表总高（第一项中心到末项底边的跨度）
    const totalListSpan = (itemCount - 1) * (itemHeight + gap) + itemHeight;
    // 可见区域：从第一项顶部到面板底部（留 40px padding）
    const visibleTop = startY + itemHeight / 2; // 210
    const visibleBottom = -boardSize / 2 + 40;  // -260
    const visibleSpan = visibleTop - visibleBottom; // 470
    // 滚动范围 = 总跨度 - 可见跨度
    const scrollRange = Math.max(0, totalListSpan - visibleSpan);
    this.scrollMinY = 0;             // 初始位置（顶部项可见）
    this.scrollMaxY = scrollRange;   // 最大向上滚（底部项可见）
    // 重置 listContent 位置
    this.listContent.setPosition(0, 0, 0);
    this.cullListItems(0);
  }

  /** 弹出解锁通知（屏幕顶部滑入 + 自动滑出） */
  private showUnlockToast(id: AchievementId, def: AchievementDef): void {
    // 销毁旧 toast
    if (this.toastNode && this.toastNode.isValid) {
      this.toastNode.destroy();
    }

    this.toastNode = new Node('AchievementToast');
    this.toastNode.layer = UI_2D_LAYER;
    const ut = this.toastNode.addComponent(UITransform);
    ut.setContentSize(440, 85);
    // 从屏幕顶部滑入
    this.toastNode.setPosition(0, 350, 0);

    // 背景 — 深色半透明 + 金色描边
    const gfx = this.toastNode.addComponent(Graphics);
    gfx.fillColor = new Color(0, 0, 0, 210);
    gfx.roundRect(-220, -42, 440, 85, 16);
    gfx.fill();
    gfx.strokeColor = new Color(255, 215, 0, 180);
    gfx.lineWidth = 2;
    gfx.roundRect(-220, -42, 440, 85, 16);
    gfx.stroke();

    // 图标 + 标题文字
    const lblNode = new Node('ToastLabel');
    lblNode.layer = UI_2D_LAYER;
    lblNode.setParent(this.toastNode);
    const lblUt = lblNode.addComponent(UITransform);
    lblUt.setContentSize(410, 65);
    lblNode.setPosition(0, 0, 0);
    const lbl = lblNode.addComponent(Label);
    lbl.string = `${def.icon}  ${def.title}`;
    lbl.fontSize = 30;
    lbl.color = new Color(255, 215, 0);
    lbl.horizontalAlign = 1; // CENTER
    lbl.verticalAlign = 1;

    // 挂到 toastParent（通常是 playView 以便游戏中可见）
    const parent = this.toastParent ?? (this.rootNode ? this.rootNode.parent : null);
    if (parent) {
      this.toastNode.setParent(parent);
    }

    // 入场动画：上方滑入 → 停留 2s → 滑出
    tween(this.toastNode)
      .to(0.3, { position: new Vec3(0, 280, 0) }, { easing: 'backOut' })
      .delay(this.TOAST_DURATION - 0.3)
      .to(0.3, { position: new Vec3(0, 350, 0) }, { easing: 'sineIn' })
      .call(() => {
        if (this.toastNode && this.toastNode.isValid) {
          this.toastNode.destroy();
          this.toastNode = null;
        }
      })
      .start();
  }
}
