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
import { GameContext, defaultSettings } from '../GameContext.ts';


/**
 * SettingsView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class SettingsView {
  constructor(readonly app: GameApp) {}

  showSettings(): void {
    this.app.state = GameState.Settings;
    this.app.hideAllViews();
    this.app.ui.clearPopups(); // 视图切换默认清空弹窗栈，防止弹窗穿透到新视图
    // 先销毁后激活：settingsView 处于非激活状态时清理旧子节点
    safeDestroyAllChildren(this.app.settingsView);
    this.app.ui.show('settings', 0.3);
    this.buildSettingsUI();
  }

  buildSettingsUI(): void {
    const settings = this.app.context.getSettings();

    const bg = createGraphics(this.app.settingsView, 'Bg');
    drawPageBackground(bg);

    const titleBar = createGraphics(this.app.settingsView, 'TitleBar');
    drawTitleBarGradient(titleBar, 120);

    // 标题 + 齿轮图标（图标在文字左侧）
    const titleIcon = new Node('TitleIcon');
    titleIcon.setParent(this.app.settingsView);
    titleIcon.layer = UI_2D_LAYER;
    titleIcon.addComponent(UITransform).setContentSize(32, 32);
    titleIcon.setPosition(-62, DESIGN_HEIGHT / 2 - 60, 0);
    const titleIconGfx = titleIcon.addComponent(Graphics);
    titleIconGfx.fillColor = C.text.onBrand;
    titleIconGfx.strokeColor = C.text.onBrand;
    titleIconGfx.lineWidth = 2.2;
    drawIcon(titleIconGfx, 'settings', 0, 0, 28);

    const title = createLabel(this.app.settingsView, 'Title', '设置', 32, C.text.onBrand);
    title.node.setPosition(16, DESIGN_HEIGHT / 2 - 60, 0);

    const backBtn = createButton(this.app.settingsView, 'Back', '← 返回', 100, 44, () => this.app.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 70, DESIGN_HEIGHT / 2 - 60, 0);

    const soundToggle = this.createToggle(this.app.settingsView, '音效', settings.soundEnabled, (on) => {
      this.app.context.updateSettings({ soundEnabled: on });
      this.app.audio.updateSettings(this.app.context.getSettings());
      if (on) this.app.audio.playEffect('sfx-button', 0.5);
    }, 'speaker');
    soundToggle.setPosition(0, 100, 0);

    const vibrationToggle = this.createToggle(this.app.settingsView, '震动', settings.vibrationEnabled, (on) => {
      this.app.context.updateSettings({ vibrationEnabled: on });
      if (on) this.app.context.vibrate(20);
    }, 'vibrate');
    vibrationToggle.setPosition(0, 0, 0);

    // 重置进度按钮
    const resetBtn = createIconTextButton(
      this.app.settingsView, 'Reset', 'refresh', '重置游戏进度', 280, 50, () => this.confirmResetProgress(),
    );
    resetBtn.setPosition(0, -200, 0);
    const resetGfx = resetBtn.getComponent(Graphics);
    if (resetGfx) {
      resetGfx.fillColor = C.semantic.danger;
      resetGfx.roundRect(-140, -25, 280, 50, 25);
      resetGfx.fill();
    }

    const versionLabel = createLabel(this.app.settingsView, 'Version', '版本 1.0.0', 14, DT.textMuted);
    versionLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 50, 0);
  }

  createToggle(
    parent: Node,
    label: string,
    value: boolean,
    onToggle: (on: boolean) => void,
    icon?: IconName,
  ): Node {
    const node = new Node(`Toggle_${label}`);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(500, 80);

    const bg = node.addComponent(Graphics);
    bg.fillColor = C.surface.card;
    bg.roundRect(-250, -40, 500, 80, 12);
    bg.fill();

    // 左侧图标（可选）
    if (icon) {
      const iconNode = new Node('ToggleIcon');
      iconNode.setParent(node);
      iconNode.layer = UI_2D_LAYER;
      iconNode.addComponent(UITransform).setContentSize(30, 30);
      iconNode.setPosition(-215, 0, 0);
      const iconGfx = iconNode.addComponent(Graphics);
      iconGfx.fillColor = C.text.secondary;
      iconGfx.strokeColor = C.text.secondary;
      iconGfx.lineWidth = 2.2;
      drawIcon(iconGfx, icon, 0, 0, 26);
    }

    const labelNode = createLabel(node, 'Label', label, 22, C.text.primary);
    labelNode.node.setPosition(icon ? -100 : -120, 0, 0);

    const switchNode = new Node('Switch');
    switchNode.setParent(node);
    switchNode.layer = UI_2D_LAYER;
    const switchUT = switchNode.addComponent(UITransform);
    switchUT.setContentSize(80, 40);
    switchNode.setPosition(150, 0, 0);

    let current = value;
    const switchGfx = switchNode.addComponent(Graphics);
    const drawSwitch = () => {
      switchGfx.clear();
      switchGfx.fillColor = current ? C.brand.primary : C.text.muted;
      switchGfx.roundRect(-40, -20, 80, 40, 20);
      switchGfx.fill();
      switchGfx.fillColor = C.surface.card;
      const knobX = current ? 20 : -20;
      switchGfx.circle(knobX, 0, 16);
      switchGfx.fill();
    };
    drawSwitch();

    node.on(Node.EventType.TOUCH_END, () => {
      current = !current;
      drawSwitch();
      onToggle(current);
    });

    return node;
  }

  confirmResetProgress(): void {
    const overlay = new Node('ConfirmOverlay');
    overlay.setParent(this.app.settingsView);
    overlay.layer = UI_2D_LAYER;
    const overlayUT = overlay.addComponent(UITransform);
    overlayUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.setPosition(0, 0, 0);

    const bg = overlay.addComponent(Graphics);
    bg.fillColor = withAlpha(C.text.primary, 200);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    // 面板用独立子节点承载（同一 Node 不可重复 addComponent(Graphics)，否则拿到 null 崩溃）
    const panelNode = new Node('ConfirmPanel');
    panelNode.setParent(overlay);
    panelNode.layer = UI_2D_LAYER;
    panelNode.addComponent(UITransform).setContentSize(500, 300);
    panelNode.setPosition(0, 0, 0);
    const panel = panelNode.addComponent(Graphics);
    panel.fillColor = withAlpha(C.text.primary, 255);
    panel.roundRect(-250, -150, 500, 300, Tokens.radius.lg);
    panel.fill();
    panel.strokeColor = withAlpha(C.brand.primaryLight, 90);
    panel.lineWidth = 1.5;
    panel.roundRect(-250, -150, 500, 300, Tokens.radius.lg);
    panel.stroke();

    const title = createLabel(panelNode, 'CTitle', '确认重置？', Tokens.fontSize.md, C.text.onBrand);
    title.node.setPosition(0, 80, 0);

    const desc = createLabel(panelNode, 'CDesc', '所有关卡进度和图鉴将被清除', Tokens.fontSize.xs, withAlpha(C.text.onDark, 190));
    desc.node.setPosition(0, 30, 0);

    const yesBtn = createButton(panelNode, 'Yes', '确认重置', 180, 44, () => {
      GameContext.resetProgressForTesting(this.app.context);
      this.app.scheduleOnce(() => this.app.showMenu());
    });
    yesBtn.setPosition(-100, -60, 0);
    const yesGfx = yesBtn.getComponent(Graphics);
    if (yesGfx) {
      yesGfx.fillColor = C.semantic.danger;
      yesGfx.roundRect(-90, -22, 180, 44, 22);
      yesGfx.fill();
    }

    const noBtn = createButton(panelNode, 'No', '取消', 180, 44, () => {
      clearTouchListenersRecursive(overlay);
      this.app.scheduleOnce(() => overlay.destroy());
    });
    noBtn.setPosition(100, -60, 0);
  }
}
