/**
 * 成就面板 UI — 展示成就列表 + 解锁通知弹出
 *
 * 依赖 Cocos Creator（Graphics, Label, UITransform, Node, tween）。
 */

import { Node, Graphics, UITransform, Label, Color, tween, Vec3 } from 'cc';
import { AchievementSystem } from '../domain/achievement.ts';
import {
  achievementConfigs,
  AchievementId,
  type AchievementDef,
} from '../config/achievements.ts';

const UI_2D_LAYER = 1 << 25;

export class AchievementPanel {
  private system: AchievementSystem;
  private panelNode: Node | null = null;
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

  /** 创建成就面板（全屏列表，默认隐藏） */
  build(parentNode: Node, boardSize: number): void {
    this.panelNode = new Node('AchievementPanel');
    this.panelNode.layer = UI_2D_LAYER;
    const ut = this.panelNode.addComponent(UITransform);
    ut.setContentSize(boardSize, boardSize);
    this.panelNode.setPosition(0, 0, 0);
    this.panelNode.active = false;

    // 背景遮罩
    const bgGfx = this.panelNode.addComponent(Graphics);
    bgGfx.fillColor = new Color(0, 0, 0, 200);
    bgGfx.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    bgGfx.fill();

    // 标题
    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(this.panelNode);
    const titleUt = titleNode.addComponent(UITransform);
    titleUt.setContentSize(500, 70);
    titleNode.setPosition(0, boardSize / 2 - 60, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '🏆 成就';
    titleLabel.fontSize = 40;
    titleLabel.color = new Color(255, 215, 0);
    titleLabel.horizontalAlign = 1; // CENTER
    titleLabel.verticalAlign = 1;

    this.panelNode.setParent(parentNode);
    this.renderList();
  }

  /** 显示/隐藏面板 */
  toggle(visible?: boolean): void {
    if (!this.panelNode) return;
    this.panelNode.active = visible ?? !this.panelNode.active;
    if (this.panelNode.active) {
      this.renderList();
    }
  }

  /** 渲染成就列表 */
  private renderList(): void {
    if (!this.panelNode) return;
    // 清除旧列表项（保留背景和标题）
    for (const child of this.panelNode.children) {
      if (child.name.startsWith('AchievementItem_')) {
        child.destroy();
      }
    }

    const allProgress = this.system.getAllProgress();
    const boardSize = 600;
    const itemWidth = boardSize - 40;
    const itemHeight = 90;
    const startY = boardSize / 2 - 130;
    const gap = 12;

    allProgress.forEach((progress, index) => {
      const def = this.system.getDefinition(progress.id);
      if (!def) return;
      if (def.hidden && !progress.unlocked) return;

      const itemY = startY - index * (itemHeight + gap);

      const itemNode = new Node(`AchievementItem_${progress.id}`);
      itemNode.layer = UI_2D_LAYER;
      const itemUt = itemNode.addComponent(UITransform);
      itemUt.setContentSize(itemWidth, itemHeight);
      itemNode.setPosition(0, itemY, 0);
      itemNode.setParent(this.panelNode);

      // 背景卡片
      const gfx = itemNode.addComponent(Graphics);
      const halfW = itemWidth / 2;
      const halfH = itemHeight / 2;
      gfx.fillColor = progress.unlocked
        ? new Color(16, 185, 129, 60)
        : new Color(50, 55, 65, 200);
      gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
      gfx.fill();
      if (progress.unlocked) {
        gfx.strokeColor = new Color(16, 185, 129, 150);
        gfx.lineWidth = 2;
        gfx.roundRect(-halfW, -halfH, itemWidth, itemHeight, 12);
        gfx.stroke();
      }

      // 图标 (位置：左侧)
      const iconNode = new Node('Icon');
      iconNode.layer = UI_2D_LAYER;
      iconNode.setParent(itemNode);
      const iconUt = iconNode.addComponent(UITransform);
      iconUt.setContentSize(60, 60);
      iconNode.setPosition(-halfW + 50, 0, 0);
      const iconLbl = iconNode.addComponent(Label);
      iconLbl.string = progress.unlocked ? def.icon : '🔒';
      iconLbl.fontSize = 36;
      iconLbl.color = progress.unlocked ? Color.WHITE : new Color(130, 130, 130);
      iconLbl.horizontalAlign = 1;
      iconLbl.verticalAlign = 1;

      // 标题 + 描述 (位置：图标右侧)
      const titleNode = new Node('Title');
      titleNode.layer = UI_2D_LAYER;
      titleNode.setParent(itemNode);
      const titleUt = titleNode.addComponent(UITransform);
      titleUt.setContentSize(itemWidth - 140, 36);
      titleNode.setPosition(10, 12, 0);
      const titleLbl = titleNode.addComponent(Label);
      titleLbl.string = def.title;
      titleLbl.fontSize = 26;
      titleLbl.color = progress.unlocked ? new Color(255, 215, 0) : Color.WHITE;
      titleLbl.horizontalAlign = 0; // LEFT
      titleLbl.verticalAlign = 1;

      const descNode = new Node('Desc');
      descNode.layer = UI_2D_LAYER;
      descNode.setParent(itemNode);
      const descUt = descNode.addComponent(UITransform);
      descUt.setContentSize(itemWidth - 140, 28);
      descNode.setPosition(10, -16, 0);
      const descLbl = descNode.addComponent(Label);
      descLbl.string = def.description;
      descLbl.fontSize = 20;
      descLbl.color = progress.unlocked ? new Color(180, 200, 180) : new Color(150, 150, 150);
      descLbl.horizontalAlign = 0;
      descLbl.verticalAlign = 1;

      // 进度条（仅未解锁的累计型成就显示）
      if (!progress.unlocked && def.condition.target > 1) {
        const barNode = new Node('ProgressBar');
        barNode.layer = UI_2D_LAYER;
        barNode.setParent(itemNode);
        const barUt = barNode.addComponent(UITransform);
        barUt.setContentSize(itemWidth - 140, 10);
        barNode.setPosition(10, -halfH + 18, 0);

        const barGfx = barNode.addComponent(Graphics);
        // 背景
        barGfx.fillColor = new Color(60, 60, 70, 200);
        barGfx.roundRect(-(itemWidth - 140) / 2, -5, itemWidth - 140, 10, 5);
        barGfx.fill();
        // 填充
        const ratio = Math.min(progress.currentValue / def.condition.target, 1);
        barGfx.fillColor = new Color(16, 185, 129, 200);
        barGfx.roundRect(-(itemWidth - 140) / 2, -5, (itemWidth - 140) * ratio, 10, 5);
        barGfx.fill();
      }
    });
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
    const parent = this.toastParent ?? (this.panelNode ? this.panelNode.parent : null);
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
