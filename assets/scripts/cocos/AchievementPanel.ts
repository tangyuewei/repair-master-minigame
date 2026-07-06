/**
 * 成就面板 UI — 展示成就列表 + 解锁通知弹出
 *
 * 依赖 Cocos Creator（Graphics, Label, UITransform, Node）。
 */

import { Node, Graphics, UITransform, Label, Color } from 'cc';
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
  private toastTimer = 0;
  private readonly TOAST_DURATION = 2.5; // 通知显示 2.5 秒

  constructor(system: AchievementSystem) {
    this.system = system;
    system.onUnlock((id, def) => this.showUnlockToast(id, def));
  }

  /** 创建成就面板（全屏列表，默认隐藏） */
  build(parentNode: Node, boardSize: number): void {
    // 面板根节点（全屏遮罩）
    this.panelNode = new Node('AchievementPanel');
    this.panelNode.layer = UI_2D_LAYER;
    const ut = this.panelNode.addComponent(UITransform);
    ut.setContentSize(boardSize, boardSize);
    this.panelNode.setPosition(0, 0, 0);
    this.panelNode.active = false; // 默认隐藏

    // 背景遮罩
    const bgGfx = this.panelNode.addComponent(Graphics);
    bgGfx.fillColor = new Color(0, 0, 0, 180);
    bgGfx.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    bgGfx.fill();

    // 标题
    const titleLabel = this.panelNode.addComponent(Label) as unknown as Label;
    // 注意：实际需要用 createLabel 方式，这里先留着结构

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
    // 清除旧列表项（保留背景）
    for (const child of this.panelNode.children) {
      if (child.name.startsWith('AchievementItem_')) {
        child.destroy();
      }
    }

    const allProgress = this.system.getAllProgress();
    const boardSize = 600;
    const itemHeight = 80;
    const startY = boardSize / 2 - 100;

    allProgress.forEach((progress, index) => {
      const def = this.system.getDefinition(progress.id);
      if (!def) return;
      if (def.hidden && !progress.unlocked) return; // 隐藏成就未解锁时不显示

      const itemY = startY - index * (itemHeight + 8);

      const itemNode = new Node(`AchievementItem_${progress.id}`);
      itemNode.layer = UI_2D_LAYER;
      const itemUt = itemNode.addComponent(UITransform);
      itemUt.setContentSize(boardSize - 60, itemHeight);
      itemNode.setPosition(0, itemY, 0);
      itemNode.setParent(this.panelNode);

      const gfx = itemNode.addComponent(Graphics);
      // 未解锁：灰色；已解锁：绿色
      gfx.fillColor = progress.unlocked
        ? new Color(16, 185, 129, 80)
        : new Color(60, 68, 75, 80);
      const w = (boardSize - 60) / 2;
      const h = itemHeight / 2;
      gfx.roundRect(-w, -h, w * 2, h * 2, 10);
      gfx.fill();

      // TODO: 用 Label 组件显示成就名称、描述、图标
      // 由于 Cocos Label 创建需要 prefab 或更复杂 setup，
      // 这里先保留 Graphics 骨架，Label 后续由 GameApp 统一创建
    });
  }

  /** 弹出解锁通知（右上角滑入） */
  private showUnlockToast(id: AchievementId, def: AchievementDef): void {
    // 简化版：直接在 console 输出，后续接入真实 UI
    console.log(`🏆 成就解锁：${def.icon} ${def.title} — ${def.description}`);
    // TODO: 创建 toast Node，动画滑入滑出
  }
}
