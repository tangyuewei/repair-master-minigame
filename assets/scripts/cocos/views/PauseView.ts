import {
  _decorator, Component, Node, UITransform, Graphics, Label, Color, Size, Overflow,
  HorizontalTextAlignment, VerticalTextAlignment, tween, Vec3, EventTouch,
} from 'cc';
import {
  DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE, UI_2D_LAYER, C, DT,
  CHAPTER_NAMES, THEME_LABELS, THEME_COLORS, THEME_CARD_GRADIENTS, TOOL_ICONS,
  DAILY_SIGN_KEY, DAILY_REWARDS, type DailySignData,
  createGraphics, createLabel, createIconTextButton, createButton, createIconButton,
  createSignInIconButton, createMenuFuncButton, drawStar, drawTitleBarGradient,
  drawPageBackground, drawWarmPanelBackground, clearTouchListenersRecursive,
  safeDestroyAllChildren, splitUnlockText, gfxGlow,
} from '../ui/uiPrimitives.ts';
import { Tokens, withAlpha, lerpColor } from '../design/DesignTokens.ts';
import { drawIcon, type IconName } from '../design/IconDrawer.ts';
import { levelConfigs } from '../../config/levels.ts';
import { toolConfigs } from '../../config/tools.ts';
import { applyLevelResult, getUnlockDescription, isLevelUnlocked } from '../../domain/progress.ts';
import { GameState } from '../../domain/gameFlow.ts';
import type {
  LevelConfig, LevelResult, RepairToolType, ToolConfig, ProgressData, CompanionSaveData, DailyCommissionSave,
} from '../../domain/types.ts';
import type { GameApp } from '../GameApp.ts';

/**
 * PauseView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class PauseView {
  constructor(readonly app: GameApp) {}

  showPause(): void {
    if (this.app.state !== GameState.Playing) return; // 防止 Result 等状态误触发暂停
    this.app.state = GameState.Paused;
    this.app.pauseStartTime = Date.now(); // 记录暂停开始时间
    // 先销毁后激活：pauseView 当前处于非激活状态时清理旧子节点
    safeDestroyAllChildren(this.app.pauseView);
    this.app.ui.activateNow('pause'); // pauseView 速度优先，不用过场动画
    this.buildPauseUI();
  }

  buildPauseUI(): void {
    // 冷调绿灰遮罩（替代纯黑），更贴合治愈基调
    const overlay = createGraphics(this.app.pauseView, 'Overlay');
    overlay.fillColor = Tokens.color.overlay.modal;
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 近白卡片面板 + 品牌色微投影，与全局面板语言一致
    const panelW = 420;
    const panelH = 460;
    const panelShadow = createGraphics(this.app.pauseView, 'PanelShadow');
    panelShadow.fillColor = Tokens.color.shadow.medium;
    panelShadow.roundRect(-panelW / 2 + 4, -panelH / 2 - 8, panelW, panelH, Tokens.radius.lg);
    panelShadow.fill();

    const panel = createGraphics(this.app.pauseView, 'Panel');
    drawWarmPanelBackground(panel, panelW, panelH, Tokens.radius.lg);

    // 顶部品牌色短装饰条
    const accent = createGraphics(this.app.pauseView, 'Accent');
    accent.fillColor = C.brand.primary;
    accent.roundRect(-30, panelH / 2 - 26, 60, 5, 3);
    accent.fill();

    const title = createLabel(this.app.pauseView, 'Title', '游戏暂停', Tokens.fontSize.lg, C.text.primary);
    // y 走垂直布局契约：与下方提示行（y=panelH/2-122）保持 ≥12px 净距（原 -80 仅 7px，2026-11-19）
    title.node.setPosition(0, panelH / 2 - 74, 0);

    const tip = createLabel(this.app.pauseView, 'Tip', '深呼吸，慢慢来', Tokens.fontSize.sm, C.text.muted);
    tip.node.setPosition(0, panelH / 2 - 122, 0);

    // 主按钮：继续游戏（品牌实心）
    const resumeBtn = createButton(this.app.pauseView, 'Resume', '继续游戏', 300, 58, () => this.resumeGame());
    resumeBtn.setPosition(0, 55, 0);
    const resumeGfx = resumeBtn.getComponent(Graphics);
    if (resumeGfx) {
      resumeGfx.fillColor = C.brand.primary;
      resumeGfx.roundRect(-150, -29, 300, 58, Tokens.radius.xl);
      resumeGfx.fill();
    }

    // 次要按钮：重新开始（凹陷底 + 次要文字）
    const restartBtn = createButton(this.app.pauseView, 'Restart', '重新开始', 300, 52, () => this.app.showPlay());
    restartBtn.setPosition(0, -22, 0);
    const restartGfx = restartBtn.getComponent(Graphics);
    if (restartGfx) {
      restartGfx.fillColor = C.surface.sunken;
      restartGfx.roundRect(-150, -26, 300, 52, Tokens.radius.md);
      restartGfx.fill();
    }
    const restartLabel = restartBtn.getComponentInChildren(Label);
    if (restartLabel) restartLabel.color = C.text.primary;

    // 次要按钮：返回主页
    const menuBtn = createButton(this.app.pauseView, 'Menu', '返回主页', 300, 52, () => this.app.showMenu());
    menuBtn.setPosition(0, -98, 0);
    const menuGfx = menuBtn.getComponent(Graphics);
    if (menuGfx) {
      menuGfx.fillColor = C.surface.sunken;
      menuGfx.roundRect(-150, -26, 300, 52, Tokens.radius.md);
      menuGfx.fill();
    }
    const menuLabel = menuBtn.getComponentInChildren(Label);
    if (menuLabel) menuLabel.color = C.text.primary;
  }

  resumeGame(): void {
    // 修复：补偿暂停期间的时间消耗
    if (this.app.pauseStartTime > 0) {
      const pauseDuration = Date.now() - this.app.pauseStartTime;
      this.app.startTime += pauseDuration; // 调整开始时间，补偿暂停时长
    }
    // 浮层退出：先停 tween 并复位 transform，再隐藏；同步 UIManager.currentName 回 play
    tween(this.app.pauseView).stop();
    this.app.pauseView.setScale(1, 1, 1);
    this.app.pauseView.active = false;
    this.app.ui.setCurrent('play');
    this.app.state = GameState.Playing;
  }
}
