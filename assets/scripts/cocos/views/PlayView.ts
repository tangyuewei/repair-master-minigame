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
import { ObjectPool } from '../../core/ObjectPool.ts';
import { ComboBonusAccumulator, getComboMultiplier, getComboProgress, getNextMilestone, MILESTONE_LABELS, COMBO_MILESTONES } from '../../domain/comboRewards.ts';
import { ComboEffects } from '../effects/ComboEffects.ts';
import { CelebrationEffects } from '../effects/CelebrationEffects.ts';
import { ScratchBoard } from '../ScratchBoard.ts';
import { StoryBubble } from '../StoryBubble.ts';
import { CompanionUI } from '../CompanionUI.ts';
import { NarrativeEngine } from '../../domain/narrative.ts';


/**
 * PlayView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class PlayView {
  private floatPool: ObjectPool<Node> | null = null;
  private toastPool: ObjectPool<Node> | null = null;

  constructor(readonly app: GameApp) {
    // P1-1：订阅玩法事件（ScratchBoard 只发事件，不再回调 UI）
    const bus = app.bus;
    bus.on('scratch:coverage', (p) => this.onCoverageUpdate(p.coverage), this);
    bus.on('scratch:tool', (p) => this.onToolUse(p.toolType, p.isCorrect), this);
    bus.on('scratch:mistake', (p) => this.onMistake(), this);
    bus.on('scratch:zone-mistake', (p) => this.onZoneMistake(p.zoneId), this);
    bus.on('scratch:combo', (p) => this.onCombo(p.combo), this);
    bus.on('scratch:ability', (p) => this.showAbilityEffect(p.abilityType, p.label, p.x, p.y), this);
    bus.on('scratch:pulse-charge', (p) => this.updatePulseChargeIndicator(p.charge), this);
    bus.on('scratch:screen-shake', (p) => this.shakeNode(this.app.playView, p.intensity, p.duration), this);
    // P1：分层显影（修复考古）— 阶段跃迁反馈 + 记忆碎片叙事触发
    bus.on('reveal:stage', (p) => this.onRevealStage(p.stage), this);
    bus.on('reveal:fragment', (p) => this.onRevealFragment(p.threshold), this);
  }

  /** P0-5：漂浮文字对象池（复用节点，消除连击特效的创建/销毁抖动） */
  private getFloatPool(): ObjectPool<Node> {
    if (!this.floatPool) {
      this.floatPool = new ObjectPool<Node>(
        () => {
          const floater = new Node('FloatingText');
          floater.layer = UI_2D_LAYER;
          floater.setParent(this.app.playView);
          floater.addComponent(UITransform).setContentSize(400, 80);
          floater.addComponent(Label);
          return floater;
        },
        (n) => {
          tween(n).stop();
          n.setScale(1, 1, 1);
          n.active = false;
        },
        (n) => n.isValid,
      );
    }
    return this.floatPool;
  }

  /** P0-5：里程碑提示条对象池 */
  private getToastPool(): ObjectPool<Node> {
    if (!this.toastPool) {
      this.toastPool = new ObjectPool<Node>(
        () => {
          const toast = new Node('MilestoneToast');
          toast.setParent(this.app.playView);
          toast.layer = UI_2D_LAYER;
          toast.addComponent(UITransform).setContentSize(DESIGN_WIDTH, 80);
          createLabel(toast, 'ToastText', '', Tokens.fontSize.xxl, C.text.onBrand);
          return toast;
        },
        (n) => {
          tween(n).stop();
          n.setScale(1, 1, 1);
          n.active = false;
        },
        (n) => n.isValid,
      );
    }
    return this.toastPool;
  }

  /** P1-4：计时器 tick（每帧由 GameApp.update 分发）——显示样式 + 超时处理 */
  tickTimer(): void {
    const elapsed = (Date.now() - this.app.startTime) / 1000;
    const level = levelConfigs[this.app.currentLevelIndex];
    const remaining = Math.max(0, level.timeLimitSeconds - elapsed);
    if (this.app.timerLabel) {
      const min = Math.floor(remaining / 60);
      const sec = Math.floor(remaining % 60);
      this.app.timerLabel.string = `${min}:${sec.toString().padStart(2, '0')}`;
      if (remaining <= 10) {
        // 最后 10 秒：红色闪烁 + 放大脉冲
        const flash = Math.sin(Date.now() * 0.01) > 0;
        this.app.timerLabel.color = flash ? new Color(255, 50, 50) : new Color(239, 68, 68);
        const scale = flash ? 1.15 : 1.0;
        this.app.timerLabel.node.setScale(scale, scale, 1);
      } else if (remaining <= 30) {
        this.app.timerLabel.color = new Color(239, 68, 68);
        this.app.timerLabel.node.setScale(1, 1, 1);
      } else {
        this.app.timerLabel.color = new Color(255, 220, 100);
        this.app.timerLabel.node.setScale(1, 1, 1);
      }
    }
    if (remaining <= 0) {
      // 时间耗尽时，如果覆盖率未达标且续命次数未用完，显示续命按钮
      const actualCoverage = this.app.scratchBoard?.getCoverage() ?? 0;
      if (actualCoverage < level.targetCoverage && this.app.overtimeUsed < this.app.MAX_OVERTIME) {
        this.app.showOvertimeButton();
      } else {
        this.app.scheduleOnce(() => {
          this.app.finishLevel();
        });
      }
    }
  }

  showPlay(): void {
    this.app.state = GameState.Playing;
    this.app._finishing = false;
    this.app.hideAllViews();
    this.app.ui.clearPopups(); // 视图切换默认清空弹窗栈，防止弹窗穿透到新视图
    // 先销毁后激活：playView 当前处于非激活状态时清理旧子节点，
    // 确保触摸监听器被同步移除，避免处理器残留导致 _sort 访问 null camera 崩溃
    safeDestroyAllChildren(this.app.playView);
    // 销毁后重置对已销毁子节点的引用，避免 stale 引用导致 Color.copy(null) 崩溃
    this.app.pulseChargeNode = null;
    this.app.pulseChargeGraphics = null;
    this.app.ui.show('play', 0.35);
    this.buildPlayUI();
    // 确保成就解锁通知在游戏中可见
    this.app.achievementPanel?.setToastParent(this.app.playView);

    const level = levelConfigs[this.app.currentLevelIndex];
    this.app.startTime = Date.now();
    this.app.mistakes = 0;
    this.app.longestCombo = 0;
    this.app.currentCombo = 0;
    this.app.comboBonusAccumulator.reset();
    this.app.overtimeUsed = 0;
    this.app._lastComboFlash = 0;
    this.app.lastCoverageMilestone = 0;
    this.app.doubledStars = false;
    this.app.undoStack = [];
    this.app.undoCount = 0;

    this.app.context.analytics.track('level_start', {
      level_id: level.id,
      chapter: level.chapter,
      theme: level.theme,
    });

    // 叙事系统：触发 level_start 叙事节点
    this.triggerNarrative({ type: 'level_start', levelId: level.chapter });

    const availableTools = toolConfigs.filter((t) => {
      const progress = this.app.context.loadProgress();
      return progress.totalStars >= t.unlockStars;
    });

    if (availableTools.length === 0) {
      availableTools.push(toolConfigs[0]);
    }

    this.app.selectedToolIndex = 0;

    const boardNode = new Node('ScratchBoard');
    boardNode.setParent(this.app.playView);
    boardNode.layer = UI_2D_LAYER;
    const boardUT = boardNode.addComponent(UITransform);
    boardUT.setContentSize(BOARD_SIZE, BOARD_SIZE);
    boardNode.setPosition(0, -30, 0);

    this.app.scratchBoard = boardNode.addComponent(ScratchBoard);
    this.app.scratchBoard.setup(
      level,
      availableTools,
      availableTools[0],
      BOARD_SIZE,
      this.app.bus,
      this.app.context,
      this.app.themeTextures.get(level.theme) ?? null,
      this.app.achievementTracker,
    );

    this.app.scratchBoard.setRadarInterval(this.app.tierSettings.radarIntervalFrames);
    this.updateToolButtons();

    // 清理旧的特效节点（避免重复创建）
    if (this.app.comboEffectsNode) {
      this.app.comboEffectsNode.destroy();
      this.app.comboEffectsNode = null;
    }
    if (this.app.celebrationEffectsNode) {
      this.app.celebrationEffectsNode.destroy();
      this.app.celebrationEffectsNode = null;
    }

    // 初始化连击特效
    this.app.comboEffectsNode = new Node('ComboEffects');
    this.app.comboEffectsNode.setParent(this.app.playView);
    this.app.comboEffectsNode.layer = UI_2D_LAYER;
    this.app.comboEffectsGraphics = this.app.comboEffectsNode.addComponent(Graphics);
    this.app.comboEffects = new ComboEffects(this.app.tierSettings.maxParticles);
    this.app.comboEffects.setGraphics(this.app.comboEffectsGraphics);
    // 传递主题给 ComboEffects（连击颜色梯度主题化）
    const currentLevel = levelConfigs[this.app.currentLevelIndex];
    this.app.comboEffects.setTheme(currentLevel.theme);

    // 初始化庆祝特效
    this.app.celebrationEffectsNode = new Node('CelebrationEffects');
    this.app.celebrationEffectsNode.setParent(this.app.playView);
    this.app.celebrationEffectsNode.layer = UI_2D_LAYER;
    this.app.celebrationEffectsGraphics = this.app.celebrationEffectsNode.addComponent(Graphics);
    this.app.celebrationEffects = new CelebrationEffects(this.app.tierSettings.maxParticles);
    this.app.celebrationEffects.setGraphics(this.app.celebrationEffectsGraphics);
    // 传递主题给 CelebrationEffects（烟花颜色主题化）
    this.app.celebrationEffects.setTheme(currentLevel.theme);

    // 叙事气泡节点（在游戏画面上层显示对话）
    const storyNode = new Node('StoryBubble');
    storyNode.setParent(this.app.playView);
    storyNode.layer = UI_2D_LAYER;
    const storyUT = storyNode.addComponent(UITransform);
    storyUT.setContentSize(DESIGN_WIDTH, 200);
    storyNode.setPosition(0, DESIGN_HEIGHT / 2 - 100, 0);
    this.app.storyBubble = storyNode.addComponent(StoryBubble);
    const storyLabel = new Node('Label');
    storyLabel.setParent(storyNode);
    storyLabel.layer = UI_2D_LAYER;
    const storyLabelUT = storyLabel.addComponent(UITransform);
    storyLabelUT.setContentSize(DESIGN_WIDTH - 80, 120);
    const storyLabelComp = storyLabel.addComponent(Label);
    storyLabelComp.string = '';
    storyLabelComp.fontSize = 24;
    storyLabelComp.lineHeight = 30;
    storyLabelComp.overflow = Overflow.CLAMP;
    storyLabelComp.horizontalAlign = HorizontalTextAlignment.CENTER;
    storyLabelComp.color = new Color(40, 35, 30);
    this.app.storyBubble.label = storyLabelComp;
    storyNode.active = false;

    // 伙伴系统UI：显示当前工具伙伴
    {
      const toolConfig = toolConfigs[this.app.selectedToolIndex];
      const toolId = toolConfig.id;
      const companion = this.app.companions.get(toolId);
      if (companion) {
        const companionNode = new Node('CompanionUI');
        companionNode.setParent(this.app.playView);
        companionNode.layer = UI_2D_LAYER;
        // y=388：卡 120×96 占 [340,436]，与连击条顶(332)净距 8（2026-11-19）
        companionNode.setPosition(DESIGN_WIDTH / 2 - 60, DESIGN_HEIGHT / 2 - 252, 0);
        const companionUT = companionNode.addComponent(UITransform);
        companionUT.setContentSize(120, 120);
        this.app.companionUI = companionNode.addComponent(CompanionUI)!;
        this.app.companionUI.init(toolId, companion);
        this.app.companionUI.node.active = true;
      }
    }

    // 新手引导：第1关首次进入时
    if (this.app.currentLevelIndex === 0 && !this.app.tutorialShown) {
      this.app.tutorialShown = true;
      this.showTutorial();
      return;
    }

    // 非新手引导：开局倒计时
    this.startCountdown();
  }

  /**
   * 开局 "3-2-1-GO!" 倒计时遮罩
   */
  startCountdown(): void {
    const overlay = new Node('CountdownOverlay');
    overlay.setParent(this.app.playView);
    // 确保 overlay 是 playView 的最后一个子节点（最顶层渲染）
    overlay.setSiblingIndex(overlay.parent!.children.length - 1);
    overlay.layer = UI_2D_LAYER;
    const overlayUT = overlay.addComponent(UITransform);
    overlayUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.setPosition(0, 0, 0);

    // 使用显式触摸事件拦截代替 BlockInputEvents
    // BlockInputEvents 销毁时引擎可能未同步清理指针处理器，导致后续 _sort 访问 null camera
    const swallowTouch = () => {};
    overlay.on(Node.EventType.TOUCH_START, swallowTouch);
    overlay.on(Node.EventType.TOUCH_MOVE, swallowTouch);
    overlay.on(Node.EventType.TOUCH_END, swallowTouch);

    // 半透明黑色背景（提高不透明度，180 → 220）
    const bg = overlay.addComponent(Graphics);
    bg.fillColor = new Color(0, 0, 0, 220);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    // 倒计时装饰容器（含圆环 + 数字）
    const decorNode = new Node('CountdownDecor');
    decorNode.setParent(overlay);
    decorNode.layer = UI_2D_LAYER;
    const decorUT = decorNode.addComponent(UITransform);
    decorUT.setContentSize(400, 400);
    // 视觉上略高于屏幕中心，避开棋盘区域
    decorNode.setPosition(0, 80, 0);

    // 半透明白色圆环 + 浅填充
    const ring = decorNode.addComponent(Graphics);
    ring.strokeColor = new Color(255, 255, 255, 80);
    ring.lineWidth = 6;
    ring.circle(0, 0, 150);
    ring.stroke();
    ring.fillColor = new Color(255, 255, 255, 15);
    ring.circle(0, 0, 150);
    ring.fill();

    // 倒计时数字（手动创建以支持大字号；contentSize 必须远大于字符尺寸，否则 Label 会被 UITransform 边界裁切）
    const labelNode = new Node('CountdownLabel');
    labelNode.setParent(decorNode);
    labelNode.layer = UI_2D_LAYER;
    const labelUT = labelNode.addComponent(UITransform);
    labelUT.setContentSize(600, 320);
    const label = labelNode.addComponent(Label);
    label.string = '3';
    label.fontSize = 180;
    label.color = Color.WHITE;
    label.overflow = Overflow.SHRINK;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    label.verticalAlign = VerticalTextAlignment.CENTER;
    labelNode.setPosition(0, 0, 0);

    // 倒计时序列
    const steps = [
      { text: '3', color: new Color(255, 255, 255) },
      { text: '2', color: new Color(255, 255, 200) },
      { text: '1', color: new Color(255, 200, 100) },
      { text: 'GO!', color: new Color(100, 255, 100) },
    ];

    steps.forEach((step, i) => {
      this.app.scheduleOnce(() => {
        label.string = step.text;
        label.color = step.color;

        // 弹跳缩放动画（整体播放，含圆环 + 文字）
        decorNode.setScale(0.3, 0.3);
        tween(decorNode)
          .to(0.25, { scale: new Vec3(1.3, 1.3, 1) }, { easing: 'backOut' })
          .to(0.15, { scale: new Vec3(1, 1, 1) })
          .start();

        // GO! 特殊效果
        if (step.text === 'GO!') {
          this.shakeNode(this.app.playView, 4, 0.2);
          this.app.context.vibrate(30);
          this.app.scheduleOnce(() => {
            // 先清理触摸事件拦截，再销毁节点，防止残留指针处理器
            overlay.off(Node.EventType.TOUCH_START, swallowTouch);
            overlay.off(Node.EventType.TOUCH_MOVE, swallowTouch);
            overlay.off(Node.EventType.TOUCH_END, swallowTouch);
            overlay.destroy();
          }, 0.5);
        }
      }, i * 0.7);
    });
  }

  showTutorial(): void {
    this.app.tutorialStep = 0;
    this.showTutorialStep();
  }

  showTutorialStep(): void {
    if (this.app.tutorialOverlay) {
      this.app.tutorialOverlay.destroy();
    }

    // 引导遮罩只覆盖游戏板区域(600×600)，不覆盖顶部栏和工具栏
    const tutorialW = BOARD_SIZE;
    const tutorialH = BOARD_SIZE;

    const overlay = new Node('Tutorial');
    overlay.setParent(this.app.playView);
    overlay.layer = UI_2D_LAYER;
    const overlayUT = overlay.addComponent(UITransform);
    overlayUT.setContentSize(tutorialW, tutorialH);
    overlay.setPosition(0, -70, 0);

    const bg = overlay.addComponent(Graphics);
    bg.fillColor = new Color(0, 0, 0, 160);
    bg.rect(-tutorialW / 2, -tutorialH / 2, tutorialW, tutorialH);
    bg.fill();

    const steps = [
      {
        title: '👆 刮除污渍',
        desc: '按住屏幕并拖动手指来刮除污渍',
        y: 120,
        highlight: true,
      },
      {
        title: '📊 达到覆盖率',
        desc: '刮除足够多的污渍即可通关',
        y: 140,
        targetArea: 'coverage',
      },
      {
        title: '开始修复！',
        desc: '选择正确工具，注意红色工具不可用',
        y: 140,
        targetArea: 'tools',
      },
    ];

    const step = steps[this.app.tutorialStep];
    if (!step) {
      clearTouchListenersRecursive(overlay);
      this.app.scheduleOnce(() => overlay.destroy());
      return;
    }

    if (step.highlight) {
      const handIcon = createLabel(overlay, 'Hand', '👆', 64, new Color(255, 255, 255));
      handIcon.node.setPosition(0, -50, 0);
    }

    if (step.targetArea === 'coverage') {
      const arrow = createLabel(overlay, 'Arrow', '↑', 48, new Color(255, 200, 100));
      arrow.node.setPosition(0, tutorialH / 2 - 100, 0);
    }

    if (step.targetArea === 'tools') {
      const arrow = createLabel(overlay, 'Arrow', '↓', 48, new Color(255, 200, 100));
      arrow.node.setPosition(0, -tutorialH / 2 + 100, 0);
    }

    const titleLabel = createLabel(overlay, 'Title', step.title, 42, new Color(255, 255, 255));
    titleLabel.node.setPosition(0, step.y, 0);
    titleLabel.node.getComponent(UITransform)!.setContentSize(tutorialW - 40, 0);
    titleLabel.overflow = Overflow.CLAMP;

    const descLabel = createLabel(overlay, 'Desc', step.desc, 30, new Color(220, 220, 220));
    descLabel.node.setPosition(0, step.y - 55, 0);
    descLabel.node.getComponent(UITransform)!.setContentSize(tutorialW - 40, 0);
    descLabel.overflow = Overflow.CLAMP;

    const stepIndicator = createLabel(
      overlay,
      'Step',
      `${this.app.tutorialStep + 1} / ${steps.length}`,
      24,
      new Color(160, 160, 160),
    );
    stepIndicator.node.setPosition(0, -tutorialH / 2 + 70, 0);

    if (this.app.tutorialStep < steps.length - 1) {
      const nextLabel = createLabel(overlay, 'Next', '点击继续 →', 32, C.brand.primary);
      nextLabel.node.setPosition(0, -tutorialH / 2 + 35, 0);
    } else {
      const startLabel = createLabel(overlay, 'Start', '点击开始！', 36, C.brand.primary);
      startLabel.node.setPosition(0, -tutorialH / 2 + 35, 0);
    }

    this.app.tutorialOverlay = overlay;

    overlay.on(Node.EventType.TOUCH_END, () => {
      if (this.app.tutorialStep < steps.length - 1) {
        this.app.tutorialStep++;
        // 延迟到下一帧推进教程步骤，避免在 TOUCH_END 事件分发中
        // 销毁带触摸监听器的 overlay 节点导致指针处理器残留
        this.app.scheduleOnce(() => this.showTutorialStep());
      } else {
        // 同样的原因：不在 TOUCH_END 回调中直接 destroy
        const toDestroy = overlay;
        toDestroy.off(Node.EventType.TOUCH_END); // 先移除监听器
        this.app.tutorialOverlay = null;
        this.app.scheduleOnce(() => toDestroy.destroy());
      }
    });
  }

  buildPlayUI(): void {
    const level = levelConfigs[this.app.currentLevelIndex];

    // 背景渐变 - 更丰富的层次感
    const bg = createGraphics(this.app.playView, 'Bg');
    const bgSteps = 12;
    for (let i = 0; i < bgSteps; i++) {
      const t = i / bgSteps;
      const r = Math.round(30 + (25 - 30) * t);
      const g = Math.round(35 + (30 - 35) * t);
      const b = Math.round(40 + (45 - 40) * t);
      bg.fillColor = new Color(r, g, b);
      const yTop = DESIGN_HEIGHT / 2 - (DESIGN_HEIGHT / bgSteps) * i;
      bg.rect(-DESIGN_WIDTH / 2, yTop - DESIGN_HEIGHT / bgSteps, DESIGN_WIDTH, DESIGN_HEIGHT / bgSteps + 1);
      bg.fill();
    }

    // 顶部深色渐变条 - 更具层次感
    const topBar = createGraphics(this.app.playView, 'TopBar');
    const topSteps = 8;
    for (let i = 0; i < topSteps; i++) {
      const t = i / topSteps;
      const r = Math.round(45 + (38 - 45) * t);
      const g = Math.round(52 + (44 - 52) * t);
      const b = Math.round(60 + (52 - 60) * t);
      topBar.fillColor = new Color(r, g, b);
      const yTop = DESIGN_HEIGHT / 2 - 250 - (170 / topSteps) * i;
      topBar.rect(-DESIGN_WIDTH / 2, yTop - 170 / topSteps, DESIGN_WIDTH, 170 / topSteps + 1);
      topBar.fill();
    }
    // 顶部条底部高光
    topBar.fillColor = new Color(255, 255, 255, 8);
    topBar.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 415, DESIGN_WIDTH, 2);
    topBar.fill();

    // 关卡标题 - 更清晰美观
    const titleNode = new Node('LevelTitle');
    titleNode.setParent(this.app.playView);
    titleNode.layer = UI_2D_LAYER;
    const titleUT = titleNode.addComponent(UITransform);
    titleUT.setContentSize(DESIGN_WIDTH - 60, 35);
    titleNode.setPosition(0, DESIGN_HEIGHT / 2 - 188, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = level.scenarioName ?? level.title;
    titleLabel.fontSize = 22;
    titleLabel.color = new Color(255, 255, 255, 220);
    titleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    titleLabel.verticalAlign = VerticalTextAlignment.CENTER;
    titleLabel.overflow = Overflow.SHRINK;

    // 计时器 - 更精致的胶囊样式
    const timerBg = createGraphics(this.app.playView, 'TimerBg');
    timerBg.fillColor = new Color(0, 0, 0, 150);
    timerBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 245, 135, 46, 23);
    timerBg.fill();
    // 计时器边框
    timerBg.strokeColor = new Color(255, 220, 100, 80);
    timerBg.lineWidth = 1;
    timerBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 245, 135, 46, 23);
    timerBg.stroke();
    
    this.app.timerLabel = createLabel(this.app.playView, 'Timer', '0:00', 38, new Color(255, 220, 100));
    this.app.timerLabel.node.setPosition(-DESIGN_WIDTH / 2 + 85, DESIGN_HEIGHT / 2 - 222, 0);

    // 连击 - 更突出
    const comboNode = new Node('Combo');
    comboNode.setParent(this.app.playView);
    comboNode.layer = UI_2D_LAYER;
    const comboUT = comboNode.addComponent(UITransform);
    comboUT.setContentSize(150, 40);
    comboNode.setPosition(40, DESIGN_HEIGHT / 2 - 222, 0);
    this.app.comboLabel = comboNode.addComponent(Label);
    this.app.comboLabel.string = '';
    this.app.comboLabel.fontSize = 32;
    this.app.comboLabel.color = new Color(100, 255, 150);
    this.app.comboLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.app.comboLabel.verticalAlign = VerticalTextAlignment.CENTER;
    this.app.comboLabel.overflow = Overflow.SHRINK;

    // 暂停按钮 - 更精致
    const pauseBtn = createIconButton(this.app.playView, 'PauseBtn', '⏸', DESIGN_WIDTH / 2 - 55, DESIGN_HEIGHT / 2 - 222, () => this.app.showPause());

    // === 覆盖率进度条 - 更具层次感 ===
    const progressBarBg = createGraphics(this.app.playView, 'ProgressBg');
    progressBarBg.fillColor = new Color(50, 58, 65);
    progressBarBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 320, 285, 20, 10);
    progressBarBg.fill();
    // 进度条内部渐变
    progressBarBg.fillColor = withAlpha(C.text.secondary, 255);
    progressBarBg.roundRect(-DESIGN_WIDTH / 2 + 20, DESIGN_HEIGHT / 2 - 319, 281, 18, 9);
    progressBarBg.fill();
    // 进度条边框
    progressBarBg.strokeColor = new Color(255, 255, 255, 50);
    progressBarBg.lineWidth = 1;
    progressBarBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 320, 285, 20, 10);
    progressBarBg.stroke();

    this.app.coverageBar = createGraphics(this.app.playView, 'ProgressBar');
    this.app.coverageLabel = createLabel(this.app.playView, 'CoverageLabel', '0%', 16, new Color(255, 255, 255));
    this.app.coverageLabel.node.setPosition(-DESIGN_WIDTH / 2 + 310, DESIGN_HEIGHT / 2 - 311, 0);

    // === 连击进度条 - 更精致 ===
    const comboBarBg = createGraphics(this.app.playView, 'ComboBarBg');
    comboBarBg.fillColor = new Color(50, 58, 65);
    comboBarBg.roundRect(80, DESIGN_HEIGHT / 2 - 318, 225, 10, 5);
    comboBarBg.fill();
    // 进度条边框
    comboBarBg.strokeColor = new Color(255, 255, 255, 40);
    comboBarBg.lineWidth = 1;
    comboBarBg.roundRect(80, DESIGN_HEIGHT / 2 - 318, 225, 10, 5);
    comboBarBg.stroke();
    this.app.comboProgressBar = createGraphics(this.app.playView, 'ComboBar');
    this.app.comboProgressLabel = createLabel(this.app.playView, 'ComboBarLabel', '', 14, new Color(200, 220, 255));
    // y=352：盒 [340,364]，与进度条顶(332)净距 8（原 -301 重叠 5px，2026-11-19）
    this.app.comboProgressLabel.node.setPosition(192, DESIGN_HEIGHT / 2 - 288, 0);

    // === 游戏板 ===

    // 机制提示 - 更美观的提示样式
    if (level.themeRule?.mechanicHint) {
      const hintBg = createGraphics(this.app.playView, 'HintBg');
      hintBg.fillColor = withAlpha(C.text.primary, 180);
      hintBg.roundRect(-250, DESIGN_HEIGHT / 2 - 375, 500, 32, 16);
      hintBg.fill();
      const hintLabel = createLabel(
        this.app.playView,
        'MechanicHint',
        `💡 ${level.themeRule.mechanicHint}`,
        16,
        new Color(200, 180, 100),
      );
      hintLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 359, 0);
    }

    // 阶段指示器 - 更美观的指示器
    if (level.stages && level.stages.length > 1) {
      const stageBg = createGraphics(this.app.playView, 'StageBg');
      stageBg.fillColor = withAlpha(C.text.primary, 180);
      stageBg.roundRect(DESIGN_WIDTH / 2 - 115, DESIGN_HEIGHT / 2 - 375, 100, 32, 16);
      stageBg.fill();
      const stageLabel = createLabel(
        this.app.playView,
        'StageHint',
        `阶段 1/${level.stages.length}`,
        14,
        new Color(100, 200, 255),
      );
      stageLabel.node.setPosition(DESIGN_WIDTH / 2 - 65, DESIGN_HEIGHT / 2 - 359, 0);
    }

    // === 底部操作区 ===
    // 撤销按钮 - 更精致
    // y=-614：与工具卡底(-584)净距 8（2026-11-19；原 -600 被工具卡整卡盖住不可见）
    this.app.undoButton = createButton(this.app.playView, 'UndoBtn', `↩ 撤销 (${this.app.MAX_UNDOS})`, 110, 40, () => this.app.performUndo());
    this.app.undoButton.setPosition(-200, -DESIGN_HEIGHT / 2 + 26, 0);
    const undoGfx = this.app.undoButton.getComponent(Graphics);
    if (undoGfx) {
      undoGfx.fillColor = new Color(80, 85, 95);
      undoGfx.roundRect(-55, -20, 110, 40, 20);
      undoGfx.fill();
      undoGfx.strokeColor = new Color(255, 255, 255, 60);
      undoGfx.lineWidth = 1;
      undoGfx.roundRect(-55, -20, 110, 40, 20);
      undoGfx.stroke();
    }

    // 完成按钮 - 更具吸引力（y=-614 与撤销同行，见上）
    const finishBtn = createButton(this.app.playView, 'FinishBtn', '完成修复', 160, 44,
      () => { this.app.scheduleOnce(() => this.app.finishLevel()); });
    finishBtn.setPosition(0, -DESIGN_HEIGHT / 2 + 26, 0);
    const finishGfx = finishBtn.getComponent(Graphics);
    if (finishGfx) {
      // 渐变效果
      finishGfx.fillColor = C.brand.primary;
      finishGfx.roundRect(-80, -22, 160, 44, 22);
      finishGfx.fill();
      finishGfx.strokeColor = new Color(255, 255, 255, 100);
      finishGfx.lineWidth = 1;
      finishGfx.roundRect(-80, -22, 160, 44, 22);
      finishGfx.stroke();
    }

    this.buildToolbar();
  }

  buildToolbar(): void {
    const level = levelConfigs[this.app.currentLevelIndex];
    const progress = this.app.context.loadProgress();
    const availableTools = toolConfigs.filter((t) => progress.totalStars >= t.unlockStars);

    const toolbarBg = createGraphics(this.app.playView, 'ToolbarBg');
    toolbarBg.fillColor = withAlpha(C.text.primary, 255);
    toolbarBg.roundRect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, 220, 20);
    toolbarBg.fill();

    const toolbarLabel = createLabel(this.app.playView, 'ToolbarLabel', '工具', 24, new Color(200, 210, 220));
    // y 走垂直布局契约（2026-11-19）：底部三行 8px 净距——
    // 标签盒 [-456,-422] / 工具卡 [-584,-464] / 撤销·完成 [-636,-592]。
    // 原标签(-490)与工具卡顶(-500)重叠 9px，撤销/完成(-600)被工具卡整卡盖住。
    toolbarLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 201, 0);

    this.app.toolButtons = [];
    this.app.toolbarBtnSize = 130;
    const btnSize = this.app.toolbarBtnSize;
    const cardH = 120; // 与 updateToolButtons 重绘同高（原 build 160 / update 130 不一致）
    const gap = 16;
    const totalW = availableTools.length * btnSize + (availableTools.length - 1) * gap;
    const startX = -totalW / 2 + btnSize / 2;

    availableTools.forEach((tool, index) => {
      const isAllowed = level.allowedTools.includes(tool.type);
      const isSelected = index === this.app.selectedToolIndex;
      const btn = new Node(`Tool_${tool.type}`);
      btn.setParent(this.app.playView);
      btn.layer = UI_2D_LAYER;
      const ut = btn.addComponent(UITransform);
      ut.setContentSize(btnSize, cardH);
      btn.setPosition(startX + index * (btnSize + gap), -DESIGN_HEIGHT / 2 + 116, 0);

      const gfx = btn.addComponent(Graphics);
      const halfH = cardH / 2; // 60

      // 选中时画发光边框
      if (isSelected) {
        gfx.strokeColor = withAlpha(C.brand.primary, 120);
        gfx.lineWidth = 4;
        gfx.roundRect(-btnSize / 2 - 4, -halfH - 4, btnSize + 8, cardH + 8, 18);
        gfx.stroke();
        gfx.strokeColor = withAlpha(C.brand.primary, 255);
        gfx.lineWidth = 2;
        gfx.roundRect(-btnSize / 2 - 1, -halfH - 1, btnSize + 2, cardH + 2, 15);
        gfx.stroke();
      }

      gfx.fillColor = isSelected
        ? C.brand.primary
        : withAlpha(C.text.secondary, 255);
      gfx.roundRect(-btnSize / 2, -halfH, btnSize, cardH, 14);
      gfx.fill();

      if (!isAllowed) {
        gfx.fillColor = withAlpha(C.semantic.danger, 60);
        gfx.roundRect(-btnSize / 2, -halfH, btnSize, cardH, 14);
        gfx.fill();
      }

      // 矢量工具图标（替代 emoji，跨平台渲染一致）
      const toolIcon = TOOL_ICONS[tool.type];
      if (toolIcon) {
        gfx.fillColor = C.text.onBrand;
        gfx.strokeColor = C.text.onBrand;
        gfx.lineWidth = 2.4;
        drawIcon(gfx, toolIcon, 0, 36, 46); // 盒 [13, 59]
      }

      const nameLabel = createLabel(btn, 'Name', tool.displayName, 20, C.text.onBrand);
      nameLabel.node.setPosition(0, -10, 0); // 盒 [-25, 5]

      // 显示工具特殊能力标签 — 让玩家直观看到每个工具的独特之处
      const abilityColor = tool.specialAbility === 'precision' ? C.brand.accent :
                          tool.specialAbility === 'comboMaster' ? withAlpha(C.semantic.info, 220) :
                          tool.specialAbility === 'pulse' ? C.brand.primaryLight :
                          withAlpha(C.brand.coral, 220);
      const abilityLabel = createLabel(btn, 'Ability', `✦${tool.abilityLabel}`, 16, abilityColor);
      abilityLabel.node.setPosition(0, -46, 0); // 盒 [-59, -33]

      btn.on(Node.EventType.TOUCH_END, () => {
        // 切换前如果连击≥3，显示"连击已保存"提示
        if (this.app.currentCombo >= 3) {
          this.showToolSwitchComboSaved();
        }
        this.app.selectedToolIndex = index;
        this.app.scratchBoard?.switchTool(tool);
        this.updateToolButtons();
      });

      this.app.toolButtons.push(btn);
    });
  }

  updateToolButtons(): void {
    const progress = this.app.context.loadProgress();
    const availableTools = toolConfigs.filter((t) => progress.totalStars >= t.unlockStars);
    const btnSize = this.app.toolbarBtnSize;

    this.app.toolButtons.forEach((btn, index) => {
      const gfx = btn.getComponent(Graphics);
      if (!gfx) return;

      const isSelected = index === this.app.selectedToolIndex;

      gfx.clear();
      // 与 buildToolbar 同几何：130×120（原 130×130 方形，切换工具后卡片高度会突变）
      const halfH = 60;

      // 选中时画发光边框（双层：外圈+内圈）
      if (isSelected) {
        gfx.strokeColor = withAlpha(C.brand.primary, 120);
        gfx.lineWidth = 4;
        gfx.roundRect(-btnSize / 2 - 4, -halfH - 4, btnSize + 8, halfH * 2 + 8, 18);
        gfx.stroke();
        gfx.strokeColor = withAlpha(C.brand.primary, 255);
        gfx.lineWidth = 2;
        gfx.roundRect(-btnSize / 2 - 1, -halfH - 1, btnSize + 2, halfH * 2 + 2, 15);
        gfx.stroke();
      }

      gfx.fillColor = isSelected
        ? C.brand.primary
        : withAlpha(C.text.secondary, 255);
      gfx.roundRect(-btnSize / 2, -halfH, btnSize, halfH * 2, 14);
      gfx.fill();

      const level = levelConfigs[this.app.currentLevelIndex];
      const tool = availableTools[index];
      if (tool && !level.allowedTools.includes(tool.type)) {
        gfx.fillColor = new Color(255, 100, 100, 60);
        gfx.roundRect(-btnSize / 2, -halfH, btnSize, halfH * 2, 14);
        gfx.fill();
      }
    });

    // 工具选中弹跳动画
    const selectedBtn = this.app.toolButtons[this.app.selectedToolIndex];
    if (selectedBtn) {
      selectedBtn.setScale(1, 1);
      tween(selectedBtn)
        .to(0.1, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'backOut' })
        .to(0.15, { scale: new Vec3(1, 1, 1) })
        .start();
    }
  }

  /** 阶段标签闪烁动画（波次推进感） */
  flashStageLabel(level: LevelConfig): void {
    if (!level.stages || level.stages.length <= 1) return;
    const hintNode = this.app.playView.getChildByName('StageHint');
    if (!hintNode) return;
    hintNode.setScale(1, 1);
    tween(hintNode)
      .to(0.2, { scale: new Vec3(1.5, 1.5, 1) }, { easing: 'backOut' })
      .to(0.3, { scale: new Vec3(1, 1, 1) })
      .start();
  }

  onCoverageUpdate(coverage: number): void {
    const level = levelConfigs[this.app.currentLevelIndex];
    const relativeProgress = Math.min(1, coverage / level.targetCoverage);
    const pctInt = Math.round(coverage * 100);
  
    // === 分段进度条渲染 ===
    if (this.app.coverageBar) {
      this.app.coverageBar.clear();
      // 分段着色：每段独立颜色，到达时发光
      const segColors = [
        new Color(249, 115, 22),  // 0-25% 橙色
        new Color(234, 179, 8),   // 25-50% 黄色
        new Color(34, 197, 94),   // 50-75% 亮绿
        C.brand.primary,  // 75-100% 绿色
      ];
      const goldColor = withAlpha(C.brand.accent, 255); // 达标后金色
  
      for (let seg = 0; seg < 4; seg++) {
        const segStart = seg / 4;
        const segEnd = (seg + 1) / 4;
        const segProgress = Math.max(0, Math.min(1, (relativeProgress - segStart) / (segEnd - segStart)));
        if (segProgress <= 0) continue;
  
        const barW = 280;
        const x = -DESIGN_WIDTH / 2 + 20 + barW * segStart;
        const w = barW * (1 / 4) * segProgress;
        const isComplete = relativeProgress >= segEnd;
        this.app.coverageBar.fillColor = isComplete && relativeProgress >= 1.0 ? goldColor : segColors[seg];
        const rLeft = seg === 0 ? 10 : 0;
        const rRight = seg === 3 ? 10 : 0;
        this.app.coverageBar.roundRect(x, DESIGN_HEIGHT / 2 - 309, w, 14, Math.max(rLeft, rRight));
        this.app.coverageBar.fill();
      }
    }

    if (this.app.coverageLabel) {
      this.app.coverageLabel.string = `${pctInt}%`;
    }
  
    // === 覆盖率里程碑提示（增强版）===
    const milestonePct = Math.floor(coverage * 100);
    let shouldFlashStage = false;
    if (milestonePct >= 25 && this.app.lastCoverageMilestone < 25) {
      this.app.lastCoverageMilestone = 25;
      this.showMilestoneToast('💪 25% 完成！继续加油');
      this.shakeNode(this.app.playView, 2, 0.1);
      shouldFlashStage = true;
    } else if (milestonePct >= 50 && this.app.lastCoverageMilestone < 50) {
      this.app.lastCoverageMilestone = 50;
      this.showMilestoneToast('🔥 一半完成了！过半了！');
      this.shakeNode(this.app.playView, 3, 0.15);
      shouldFlashStage = true;
    } else if (milestonePct >= 75 && this.app.lastCoverageMilestone < 75) {
      this.app.lastCoverageMilestone = 75;
      this.showMilestoneToast('⚡ 75%！即将完成！');
      this.shakeNode(this.app.playView, 4, 0.15);
      shouldFlashStage = true;
    } else if (milestonePct >= 90 && this.app.lastCoverageMilestone < 90) {
      this.app.lastCoverageMilestone = 90;
      this.showMilestoneToast('🎯 90%！最后冲刺！');
      this.shakeNode(this.app.playView, 5, 0.2);
      // 90% 触发“最后冲刺”氛围：进度条标签变金色
      if (this.app.coverageLabel) {
        this.app.coverageLabel.color = withAlpha(C.brand.accent, 255);
      }
    }
  
    if (shouldFlashStage) {
      this.flashStageLabel(level);
    }

    // 叙事触发已迁移至 reveal:fragment 事件（阈值跨越检测，修复 pct===30/60
    // 精确匹配在快速刮除跳过整数百分点时台词永远不触发的 bug）

    // === 手动完成机制：达到 targetCoverage 时显示"完成修复!"按钮，而非自动完成 ===
    const COVERAGE_EPSILON = 0.005;
    if (coverage >= level.targetCoverage - COVERAGE_EPSILON && this.app.state !== GameState.Result && !this.app._finishing) {
      // 检查是否已显示手动完成按钮
      const existingBtn = this.app.playView.getChildByName('ManualFinishBtn');
      if (!existingBtn) {
        this.showManualFinishButton();
      }
    }
  }

  triggerNarrative(trigger: import('../../domain/narrative.ts').StoryTrigger): void {
    if (!this.app.narrativeEngine || !this.app.storyBubble) return;
    const beats = this.app.narrativeEngine.getTriggeredBeats(trigger);
    if (beats.length === 0) return;
    // 逐条显示（间隔 5 秒）
    beats.forEach((beat, i) => {
      this.app.scheduleOnce(() => {
        this.app.storyBubble?.show(beat.content.text, 4000);
        this.app.context.analytics.track('story_beat_viewed', { beatId: beat.id });
      }, i * 5);
    });
  }

  /**
   * 分层显影阶段跃迁反馈。
   * 阶段 1（8% 首显）：提示「底下有图案」把玩家好奇心拉起来——这是首关钩子的关键时刻；
   * 阶段 2/3（30%/60%）：叙事气泡由 reveal:fragment → triggerNarrative 负责，此处不重复弹窗。
   */
  onRevealStage(stage: number): void {
    const level = levelConfigs[this.app.currentLevelIndex];
    if (stage === 1 && level.revealArt) {
      this.showMilestoneToast('✨ 咦？底下好像有图案…');
    }
    this.app.context.analytics.track('reveal_stage', {
      stage,
      level_id: level.id,
    });
  }

  /**
   * 记忆碎片/首显阈值跨越 → 驱动叙事台词。
   * 由 reveal:fragment 事件驱动（阈值跨越检测），替代旧 pct===30/60 精确匹配。
   */
  onRevealFragment(threshold: number): void {
    const chapter = levelConfigs[this.app.currentLevelIndex]?.chapter ?? 1;
    const pct = Math.round(threshold * 100);
    this.triggerNarrative({ type: 'coverage_reach', levelId: chapter, percent: pct });
  }

  saveSeenBeats(): void {
    if (!this.app.narrativeEngine) return;
    const progress = this.app.context.loadProgress();
    const seenIds = this.app.narrativeEngine.getSeenBeatIds();
    const updated = { ...progress, seenBeatIds: [...new Set([...progress.seenBeatIds, ...seenIds])] };
    this.app.context.saveProgress(updated);
  }

  onToolUse(toolType: RepairToolType, isCorrect: boolean): void {
    this.app.context.analytics.track('tool_use', {
      tool: toolType,
      correct: isCorrect,
      level_id: levelConfigs[this.app.currentLevelIndex].id,
    });
    // 伙伴系统：记录每次刮除
    const toolId = toolConfigs[this.app.selectedToolIndex].id;
    const companion = this.app.companions.get(toolId);
    if (companion) {
      companion.recordStroke(isCorrect);
      this.app.companionUI?.onStroke(isCorrect);
      if (companion.checkSkillTrigger()) {
        this.app.context.analytics.track('companion_skill_triggered', { toolId, type: 'precision' });
      }
    }
  }

  onMistake(): void {
    const wasCombo = this.app.currentCombo;
    this.app.mistakes++;
    this.app.currentCombo = 0;
    if (this.app.comboLabel) {
      this.app.comboLabel.string = '';
    }
    this.app.audio.playEffect('sfx-mistake', 0.5);

    // 错误震动反馈
    this.shakeNode(this.app.playView, 4, 0.12);

    // 红色闪烁反馈
    this.app.scratchBoard?.flashRed(0.15);

    // 连击断裂提示（仅 ≥3 连击时显示）
    if (wasCombo >= 3) {
      this.showComboBreakEffect();
    }

    // 连击断裂特效
    if (this.app.comboEffects) {
      this.app.comboEffects.onComboBreak();
    }
  }

  onZoneMistake(zoneId: string): void {
    this.shakeNode(this.app.playView, 5, 0.2);
    this.app.scratchBoard?.flashRed(0.2);
    this.showZoneErrorFlash(zoneId);

    // 伙伴系统：buffer 技能触发（禁区点击时消耗充能）
    const toolId = toolConfigs[this.app.selectedToolIndex].id;
    const companion = this.app.companions.get(toolId);
    if (companion && companion.consumeBufferCharge()) {
      this.app.context.analytics.track('companion_skill_triggered', { toolId, type: 'buffer' });
    }
  }

  showZoneErrorFlash(zoneId: string): void {
    // 简化版：仅显示浮动警告文字，无全屏红色闪烁
    const zone = levelConfigs[this.app.currentLevelIndex].zones?.find((z) => z.id === zoneId);
    const labelText = zone?.label ? `${zone.label}不能刮！` : '不能刮这里！';
    const warnLabel = createLabel(this.app.playView, 'ZoneWarn', labelText, 28, withAlpha(C.text.onBrand, 200));
    warnLabel.node.setPosition(0, 0, 0);

    // 0.3s 后移除文字
    this.app.scheduleOnce(() => {
      warnLabel.node.destroy();
    }, 0.3);
  }

  /**
   * 覆盖率里程碑提示 — 纯文字，无背景遮罩
   */
  showMilestoneToast(text: string): void {
    // P0-5：提示条走对象池；旧 toast 归还复用
    const pool = this.getToastPool();
    const toast = pool.acquire();
    toast.active = true;
    toast.setPosition(0, 0, 0);

    // 纯文字，无背景
    const label = toast.getChildByName('ToastText')?.getComponent(Label)!;
    label.string = text;
    label.node.setPosition(0, 0, 0);

    // 里程碑震动反馈
    this.shakeNode(this.app.playView, 2, 0.08);

    // 浮动上升文字（Juicy Text）：配色令牌递进，越接近完成越热烈
    const milestoneColors: Record<string, Color> = {
      '25': C.brand.primaryLight, // 浅绿
      '50': C.brand.accent,       // 琥珀
      '75': C.brand.coral,        // 珊瑚
      '90': C.semantic.danger,    // 热烈红
    };
    const pctMatch = text.match(/(\d+)%/);
    const pct = pctMatch ? pctMatch[1] : '';
    const floatColor = milestoneColors[pct] || C.text.gold;
    this.showFloatingText(text, floatColor, 60);

    // 1.5秒后归还对象池
    this.app.scheduleOnce(() => {
      if (toast.isValid) pool.release(toast);
    }, 1.5);
  }

  onCombo(combo: number): void {
    this.app.currentCombo = combo;
    // 只更新最长连击记录，不做连击累加
    if (combo > this.app.longestCombo) {
      this.app.longestCombo = combo;
    }

    // 累计连击奖励积分（每次刮除基础分 10）
    this.app.comboBonusAccumulator.add(10, combo);

    // 伙伴系统：连击触发 spread 技能
    const toolId = toolConfigs[this.app.selectedToolIndex].id;
    const companion = this.app.companions.get(toolId);
    if (companion && companion.checkSpreadTrigger(combo)) {
      this.app.context.analytics.track('companion_skill_triggered', { toolId, type: 'spread', combo });
    }
    this.app.companionUI?.onComboReach(combo);

    // 更新连击进度条
    this.updateComboProgressBar(combo);

    // 连击特效
    if (this.app.comboEffects) {
      this.app.comboEffects.onComboUpdate(combo);
    }

    if (this.app.comboLabel) {
      if (combo >= 3) {
        const mult = getComboMultiplier(combo);
        this.app.comboLabel.string = mult > 1 ? `🔥 x${combo} (${mult}x)` : `🔥 x${combo}`;
        // 里程碑连击特效：统一使用 COMBO_MILESTONES，与 ComboEffects/comboRewards 保持一致
        if (COMBO_MILESTONES.includes(combo) && combo > (this.app._lastComboFlash || 0)) {
          this.app._lastComboFlash = combo;
          this.app.audio.playEffect('sfx-combo', 0.6);
          // 连击里程碑震动：级别越高震动越强
          const shakeIntensity = combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
          this.shakeNode(this.app.playView, shakeIntensity, 0.1);
          this.showComboFlash(combo);
          // 浮动文字：复用 MILESTONE_LABELS，里程碑越高颜色越暖
          const milestoneText = MILESTONE_LABELS[combo];
          if (milestoneText) {
            const milestoneColor = combo >= 15
              ? new Color(255, 60, 60)
              : combo >= 10
                ? new Color(255, 140, 0)
                : new Color(255, 220, 80);
            this.showFloatingText(milestoneText, milestoneColor, 40);
          }
        }
      } else if (combo === 0) {
        // 只有连击归零时才清空显示（被错误重置时）
        this.app.comboLabel.string = '';
        // 清空进度条
        this.updateComboProgressBar(0);
      }
      // combo 为 1 或 2 时保持当前显示不变，不闪烁
    }
  }

  /**
   * 更新连击进度条
   */
  updateComboProgressBar(combo: number): void {
    if (!this.app.comboProgressBar) return;
    this.app.comboProgressBar.clear();

    if (combo < 3) {
      if (this.app.comboProgressLabel) this.app.comboProgressLabel.string = '';
      return;
    }

    const progress = getComboProgress(combo);

    // 根据连击等级着色
    const mult = getComboMultiplier(combo);
    const barColor = mult >= 5 ? new Color(255, 69, 0) :
                     mult >= 3 ? new Color(255, 140, 0) :
                     mult >= 2 ? new Color(255, 215, 0) :
                     new Color(100, 255, 150);

    this.app.comboProgressBar.fillColor = barColor;
    this.app.comboProgressBar.roundRect(80, DESIGN_HEIGHT / 2 - 309, 220 * Math.min(1, progress), 8, 4);
    this.app.comboProgressBar.fill();

    // 显示距离下一里程碑的进度
    const next = getNextMilestone(combo);
    if (next && this.app.comboProgressLabel) {
      this.app.comboProgressLabel.string = `距 x${next.nextMilestone} 还差 ${next.remaining}`;
    }
  }

  /**
   * 连击特效：纯文字提示，无背景遮罩
   */
  showComboFlash(combo: number): void {
    // 先清理旧的特效节点
    if (this.app.comboFlashNode) {
      this.app.comboFlashNode.destroy();
      this.app.comboFlashNode = null;
      this.app.comboFlashLabel = null;
    }

    const comboText = MILESTONE_LABELS[combo] ?? `${combo}连击！`;

    // 连击文字跟随最后刮除位置显示
    const pos = this.app.scratchBoard?.lastScratchPosition ?? { x: 0, y: 0 };
    this.app.comboFlashNode = new Node('ComboFlash');
    this.app.comboFlashNode.layer = UI_2D_LAYER;
    const flashUT = this.app.comboFlashNode.addComponent(UITransform);
    flashUT.setContentSize(DESIGN_WIDTH, 80);
    this.app.comboFlashNode.setPosition(pos.x, pos.y, 0);
    this.app.comboFlashNode.setParent(this.app.playView);

    this.app.comboFlashLabel = createLabel(this.app.comboFlashNode, 'ComboText', comboText, 48, new Color(255, 220, 80));
    this.app.comboFlashLabel.node.setPosition(0, 0, 0);

    // 1.2秒后自动清理
    this.app.scheduleOnce(() => {
      if (this.app.comboFlashNode) {
        this.app.comboFlashNode.destroy();
        this.app.comboFlashNode = null;
        this.app.comboFlashLabel = null;
      }
    }, 1.2);

    // 浮动上升文字（Juicy Text）
    this.showFloatingText(comboText, new Color(255, 220, 80), 0);
  }

  /**
   * 手动完成按钮：覆盖率100%时显示"完成修复!"大按钮，3秒未点击自动完成
   */
  showManualFinishButton(): void {
    const btnNode = new Node('ManualFinishBtn');
    btnNode.setParent(this.app.playView);
    btnNode.layer = UI_2D_LAYER;
    // 置于游戏板上方
    btnNode.setSiblingIndex(btnNode.parent!.children.length - 1);
    const btnUT = btnNode.addComponent(UITransform);
    btnUT.setContentSize(360, 120);
    btnNode.setPosition(0, -70, 0);

    // 半透明背景遮罩（突出按钮）
    const overlay = new Node('FinishOverlay');
    overlay.setParent(btnNode);
    overlay.layer = UI_2D_LAYER;
    const overlayUT = overlay.addComponent(UITransform);
    overlayUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    const overlayGfx = overlay.addComponent(Graphics);
    overlayGfx.fillColor = new Color(0, 0, 0, 100);
    overlayGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlayGfx.fill();
    // 拦截触摸，仅允许点击按钮区域
    overlay.on(Node.EventType.TOUCH_START, () => {});
    overlay.on(Node.EventType.TOUCH_MOVE, () => {});
    overlay.on(Node.EventType.TOUCH_END, () => {});

    // 按钮背景
    const btnGfx = btnNode.addComponent(Graphics);
    btnGfx.fillColor = C.brand.primary;
    btnGfx.roundRect(-180, -60, 360, 120, 60);
    btnGfx.fill();
    // 金色描边
    btnGfx.strokeColor = withAlpha(C.brand.accent, 255);
    btnGfx.lineWidth = 4;
    btnGfx.roundRect(-180, -60, 360, 120, 60);
    btnGfx.stroke();

    // 按钮文字
    const label = createLabel(btnNode, 'FinishLabel', '✨ 完成修复! ✨', 44, new Color(255, 255, 255));
    label.node.setPosition(0, 0, 0);

    // 弹跳入场动画
    btnNode.setScale(0.1, 0.1, 1);
    tween(btnNode)
      .to(0.3, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'backOut' })
      .to(0.15, { scale: new Vec3(1, 1, 1) })
      .start();

    // 持续呼吸动画吸引注意
    tween(btnNode)
      .repeatForever(
        tween(btnNode)
          .to(0.8, { scale: new Vec3(1.08, 1.08, 1) }, { easing: 'sineInOut' })
          .to(0.8, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
      )
      .start();

    // 点击按钮 → 完成关卡
    btnNode.on(Node.EventType.TOUCH_END, () => {
      btnNode.destroy();
      this.app.finishLevel();
    });

    // 震动反馈
    this.app.context.vibrate(50);
    this.shakeNode(this.app.playView, 3, 0.15);

    // 3秒超时自动完成
    this.app.scheduleOnce(() => {
      if (this.app.playView.getChildByName('ManualFinishBtn')) {
        btnNode.destroy();
        this.app.finishLevel();
      }
    }, 3.0);
  }

  /**
   * 浮动文字效果：文字从指定位置放大→上升→淡出，提供"Juicy"视觉反馈
   */
  showFloatingText(text: string, color: Color, fromY: number): void {
    // P0-5：从对象池借出节点（避免连击特效高频创建/销毁）
    const pool = this.getFloatPool();
    const floater = pool.acquire();
    floater.active = true;
    // 跟随最近的刮除位置（X 轴），Y 轴保持原参数
    const pos = this.app.scratchBoard?.lastScratchPosition ?? { x: 0, y: 0 };
    floater.setPosition(pos.x, Math.max(fromY, pos.y + 20), 0);

    const label = floater.getComponent(Label)!;
    label.string = text;
    label.fontSize = 52;
    label.color = color;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    label.verticalAlign = VerticalTextAlignment.CENTER;

    // 动画：放大→上升→淡出→归还
    const origColor = color.clone();
    tween(floater)
      .to(0.15, { scale: new Vec3(1.3, 1.3, 1) }, { easing: 'backOut' })
      .to(0.6, {}, { easing: 'sineOut' })
      .start();
    tween(floater)
      .by(0.8, { position: new Vec3(0, 100, 0) })
      .start();

    // 淡出后归还池（而非 destroy）
    this.app.scheduleOnce(() => {
      if (!floater.isValid) return;
      const fadeObj = { alpha: 255 };
      tween(fadeObj)
        .to(0.3, { alpha: 0 }, {
          onUpdate: () => {
            if (!floater.isValid) return;
            label.color = new Color(origColor.r, origColor.g, origColor.b, Math.floor(fadeObj.alpha));
          },
        })
        .call(() => {
          if (floater.isValid) pool.release(floater);
        })
        .start();
    }, 0.5);
  }

  /** 创建脉冲充能进度指示器（在连击显示附近） */
  ensurePulseChargeIndicator(): void {
    if (this.app.pulseChargeNode) return;
    this.app.pulseChargeNode = new Node('PulseCharge');
    this.app.pulseChargeNode.layer = UI_2D_LAYER;
    this.app.pulseChargeNode.setParent(this.app.playView);
    this.app.pulseChargeNode.setPosition(0, DESIGN_HEIGHT / 2 - 335, 0);
    this.app.pulseChargeGraphics = this.app.pulseChargeNode.addComponent(Graphics);
    this.app.pulseChargeNode.addComponent(UITransform).setContentSize(120, 12);
    this.app.pulseChargeNode.active = false;
  }

  /** 更新脉冲充能进度指示器 */
  updatePulseChargeIndicator(charge: number): void {
    this.ensurePulseChargeIndicator();
    if (!this.app.pulseChargeGraphics || !this.app.pulseChargeNode) return;

    // 只有使用海绵时才显示
    const currentTool = this.app.scratchBoard?.getCurrentTool();
    if (!currentTool || currentTool.specialAbility !== 'pulse') {
      this.app.pulseChargeNode.active = false;
      return;
    }

    this.app.pulseChargeNode.active = true;
    const gfx = this.app.pulseChargeGraphics;
    try {
      gfx.clear();
    } catch {
      return;
    }

    const barW = 100;
    const barH = 8;
    const startX = -barW / 2;

    // 背景槽 - 确保 fillColor 有效
    const bgColor = new Color();
    bgColor.r = 60;
    bgColor.g = 68;
    bgColor.b = 75;
    bgColor.a = 180;
    gfx.fillColor = bgColor;
    gfx.roundRect(startX, -barH / 2, barW, barH, 4);
    gfx.fill();

    // 充能进度
    if (charge > 0) {
      const fillW = barW * Math.min(charge, 1);
      const gradient = charge >= 1 ? new Color(180, 255, 120, 255) : new Color(120, 220, 80, 220);
      gfx.fillColor = gradient;
      gfx.roundRect(startX, -barH / 2, fillW, barH, 4);
      gfx.fill();
    }

    // 标签
    const labelNode = this.app.pulseChargeNode.getChildByName('PulseLabel');
    if (!labelNode) {
      const label = createLabel(this.app.pulseChargeNode, 'PulseLabel', '脉冲充能', 14, new Color(180, 255, 120));
      label.node.setPosition(0, 14, 0);
    }
  }

  /** 工具特殊能力激活时的视觉反馈 */
  showAbilityEffect(abilityType: string, label: string, posX: number, posY: number): void {
    // 能力颜色映射
    const abilityColors: Record<string, Color> = {
      precision: new Color(255, 180, 80),
      comboMaster: new Color(120, 220, 255),
      pulse: new Color(100, 255, 150),
      steamroll: new Color(255, 140, 200),
    };
    const color = abilityColors[abilityType] ?? new Color(255, 255, 255);

    // 显示浮动文字（比连击文字更大更醒目）
    const floater = new Node('AbilityFloat');
    floater.layer = UI_2D_LAYER;
    floater.setParent(this.app.playView);
    floater.setPosition(posX, posY + 30, 0);

    const txt = floater.addComponent(Label);
    txt.string = `✦ ${label}`;
    txt.fontSize = 42;
    txt.color = color;
    txt.horizontalAlign = HorizontalTextAlignment.CENTER;
    txt.verticalAlign = VerticalTextAlignment.CENTER;
    floater.addComponent(UITransform).setContentSize(360, 60);

    // 动画：快速放大→上升→淡出
    tween(floater)
      .to(0.1, { scale: new Vec3(1.5, 1.5, 1) }, { easing: 'backOut' })
      .to(0.4, {}, { easing: 'sineOut' })
      .start();
    tween(floater)
      .by(0.6, { position: new Vec3(0, 80, 0) })
      .start();

    const origColor = color.clone();
    this.app.scheduleOnce(() => {
      const fadeObj = { alpha: 255 };
      tween(fadeObj)
        .to(0.25, { alpha: 0 }, {
          onUpdate: () => {
            txt.color = new Color(origColor.r, origColor.g, origColor.b, Math.floor(fadeObj.alpha));
          },
        })
        .call(() => floater.destroy())
        .start();
    }, 0.35);

    // 脉冲波特殊效果：扩散圆环
    if (abilityType === 'pulse') {
      this.showPulseRipple(posX, posY);
    }
  }

  /** 脉冲波扩散圆环特效 */
  showPulseRipple(cx: number, cy: number): void {
    const rippleNode = new Node('PulseRipple');
    rippleNode.layer = UI_2D_LAYER;
    rippleNode.setParent(this.app.playView);
    rippleNode.setPosition(cx, cy, 0);

    const gfx = rippleNode.addComponent(Graphics);
    rippleNode.addComponent(UITransform).setContentSize(300, 300);

    let radius = 10;
    const maxRadius = 120;
    const expandSpeed = 4;

    const scheduleId = this.app.schedule(() => {
      // 节点已销毁则停止调度，避免访问已释放的 Graphics 组件
      if (!rippleNode || !rippleNode.isValid) {
        this.app.unschedule(scheduleId);
        return;
      }
      gfx.clear();
      radius += expandSpeed;
      const alpha = Math.max(0, 255 * (1 - radius / maxRadius));
      gfx.strokeColor = new Color(100, 255, 150, alpha);
      gfx.lineWidth = 3;
      gfx.circle(0, 0, radius);
      gfx.stroke();

      // 内圈
      if (radius > 20) {
        gfx.strokeColor = new Color(180, 255, 200, alpha * 0.6);
        gfx.lineWidth = 1.5;
        gfx.circle(0, 0, radius * 0.6);
        gfx.stroke();
      }

      if (radius >= maxRadius) {
        this.app.unschedule(scheduleId);
        rippleNode.destroy();
      }
    }, 0.03);
  }

  /** 工具切换时连击保存提示 */
  showToolSwitchComboSaved(): void {
    const tip = createLabel(
      this.app.playView, 'ComboSaved',
      `💾 连击 x${this.app.currentCombo} 已保存`,
      28, new Color(255, 220, 80),
    );
    tip.node.setPosition(0, -DESIGN_HEIGHT / 2 + 200, 0);

    tip.node.setScale(0.5, 0.5);
    tween(tip.node)
      .to(0.2, { scale: new Vec3(1.2, 1.2, 1) }, { easing: 'backOut' })
      .to(0.1, { scale: new Vec3(1, 1, 1) })
      .delay(0.5)
      .to(0.3, { scale: new Vec3(0.8, 0.8, 1) })
      .start();

    const origColor = tip.color.clone();
    const fadeObj = { alpha: 255 };
    this.app.scheduleOnce(() => {
      tween(fadeObj)
        .to(0.3, { alpha: 0 }, {
          onUpdate: () => { tip.color = new Color(origColor.r, origColor.g, origColor.b, Math.floor(fadeObj.alpha)); },
        })
        .call(() => tip.node.destroy())
        .start();
    }, 1.0);
  }

  /** 连击断裂视觉提示 */
  showComboBreakEffect(): void {
    const breakNode = new Node('ComboBreak');
    breakNode.layer = UI_2D_LAYER;
    breakNode.setParent(this.app.playView);
    const breakUT = breakNode.addComponent(UITransform);
    breakUT.setContentSize(240, 60);
    breakNode.setPosition(DESIGN_WIDTH / 2 - 150, DESIGN_HEIGHT / 2 - 60, 0);

    const breakLabel = breakNode.addComponent(Label);
    breakLabel.string = '💔 连击断裂';
    breakLabel.fontSize = 30;
    breakLabel.color = new Color(255, 100, 100);
    breakLabel.horizontalAlign = HorizontalTextAlignment.CENTER;

    breakNode.setScale(0.5, 0.5);
    tween(breakNode)
      .to(0.15, { scale: new Vec3(1.3, 1.3, 1) }, { easing: 'backOut' })
      .to(0.2, { scale: new Vec3(0.8, 0.8, 1) })
      .delay(0.3)
      .call(() => breakNode.destroy())
      .start();
  }

  /**
   * 屏幕震动效果：在错误/连击里程碑时提供触觉+视觉反馈
   * @param node 要震动的节点（通常是 playView 或 playView 的包装容器）
   * @param intensity 震动强度（像素偏移量），推荐 3-6
   * @param duration 震动持续时间（秒），推荐 0.1-0.2
   */
  shakeNode(node: Node, intensity: number, duration: number): void {
    const origX = node.position.x;
    const origY = node.position.y;
    const shakes = 5;
    const interval = duration / shakes;

    for (let i = 0; i < shakes; i++) {
      this.app.scheduleOnce(() => {
        const ox = (Math.random() - 0.5) * intensity * 2;
        const oy = (Math.random() - 0.5) * intensity * 2;
        node.setPosition(origX + ox, origY + oy, node.position.z);
      }, i * interval);
    }
    this.app.scheduleOnce(() => {
      node.setPosition(origX, origY, node.position.z);
    }, duration);
  }
}
