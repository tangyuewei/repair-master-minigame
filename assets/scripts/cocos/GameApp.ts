import {
  _decorator,
  Component,
  Node,
  Label,
  Graphics,
  UITransform,
  Color,
  Size,
  Overflow,
  HorizontalTextAlignment,
  VerticalTextAlignment,
  Camera,
  Canvas,
  SpriteFrame,
  director,
  tween,
  Vec3,
  EventTouch,
  view,
  ResolutionPolicy,
} from 'cc';
import { levelConfigs } from '../config/levels.ts';
import { toolConfigs } from '../config/tools.ts';
import { ALL_STORY_BEATS } from '../config/storyBeats.ts';
import { UIManager } from '../core/UIManager.ts';
import { EventBus } from '../core/EventBus.ts';
import { Boot, BootStages } from '../core/Boot.ts';
import { detectFromEnvironment, getTierSettings, type DeviceTier, type TierSettings } from '../core/DeviceTier.ts';
import type { GameEvents } from '../core/events.ts';
import { PauseView } from './views/PauseView.ts';
import { SettingsView } from './views/SettingsView.ts';
import { ModalHost } from './views/ModalHost.ts';
import { CollectionView } from './views/CollectionView.ts';
import { ResultView } from './views/ResultView.ts';
import { MenuView } from './views/MenuView.ts';
import { PlayView } from './views/PlayView.ts';
import {
  DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE, UI_2D_LAYER, C, DT,
  CHAPTER_NAMES, THEME_LABELS, THEME_COLORS, THEME_CARD_GRADIENTS, TOOL_ICONS,
  DAILY_SIGN_KEY, DAILY_REWARDS, type DailySignData,
  createGraphics, createLabel, createIconTextButton, createButton, createIconButton,
  createSignInIconButton, createMenuFuncButton, drawStar, drawTitleBarGradient,
  drawPageBackground, drawWarmPanelBackground, clearTouchListenersRecursive,
  safeDestroyAllChildren, splitUnlockText, gfxGlow,
} from './ui/uiPrimitives.ts';
import { applyLevelResult, getUnlockDescription, isLevelUnlocked } from '../domain/progress.ts';
import { scoreLevel } from '../domain/scoring.ts';
import { ScratchBoard } from './ScratchBoard.ts';
import { GameContext, defaultSettings } from './GameContext.ts';
import { AudioManager } from './AudioManager.ts';
import { ComboEffects } from './effects/ComboEffects.ts';
import { CelebrationEffects } from './effects/CelebrationEffects.ts';
import type { LevelConfig, LevelResult, RepairToolType, ToolConfig, ProgressData, CompanionSaveData, DailyCommissionSave } from '../domain/types.ts';
import { NarrativeEngine } from '../domain/narrative.ts';
import { ToolCompanion } from '../domain/companion.ts';
import { DailyBoard } from '../domain/dailyBoard.ts';
import { CollectionV2 } from './CollectionV2.ts';
import { StoryBubble } from './StoryBubble.ts';
import { DailyBoardUI } from './DailyBoardUI.ts';
import { CompanionUI } from './CompanionUI.ts';
import { AchievementSystem } from '../domain/achievement.ts';
import { AchievementTracker } from '../domain/achievementTracker.ts';
import { AchievementPanel } from './AchievementPanel.ts';
import { ComboBonusAccumulator, getComboMultiplier, getComboProgress, getNextMilestone, MILESTONE_LABELS, COMBO_MILESTONES } from '../domain/comboRewards.ts';
import { calcLevelCoins, addCoins } from '../domain/coinSystem.ts';
import { SHOP_ITEMS, type ShopItem } from '../domain/shopConfig.ts';
import { getDailyChallengeType, getDailyChallengeLevelIndex, getTodayStr, isDailyChallengeCompleted, CHALLENGE_INFO } from '../domain/dailyChallenge.ts';
import { generateEndlessLevel, pickRandomLevel, calcEndlessScore, createEndlessRng } from '../domain/endlessMode.ts';
import { GameFlowController } from './GameFlowController.ts';
import { GameState } from '../domain/gameFlow.ts';
import { Tokens, withAlpha, lerpColor } from './design/DesignTokens.ts';
import { drawIcon, type IconName } from './design/IconDrawer.ts';

const { ccclass } = _decorator;

@ccclass('GameApp')
export class GameApp extends Component {
  flowCtrl!: GameFlowController;
  currentLevelIndex = 0;
  context!: GameContext;
  audio!: AudioManager;
  startTime = 0;
  selectedToolIndex = 0;
  mistakes = 0;
  longestCombo = 0;
  currentCombo = 0;
  readonly comboBonusAccumulator = new ComboBonusAccumulator();
  comboProgressBar: Graphics | null = null;
  comboProgressLabel: Label | null = null;
  overtimeUsed = 0;
  MAX_OVERTIME = 3; // P3-1：可被远程配置覆盖（Boot 阶段读取）
  lastResult: LevelResult | null = null;
  doubledStars = false;
  showingBefore = false; // 结算页修复前后对比状态
  _viewsInitialized = false; // 确保视图节点只初始化一次
  pauseStartTime = 0; // 暂停开始时间
  lastCoverageMilestone = 0; // 已触发的覆盖率里程碑
  resultSwallowTouch: (() => void) | null = null; // 结算页触摸拦截函数引用

  themeTextures = new Map<string, SpriteFrame>();
  texturesLoaded = false;
  storiesLoaded = false;
  gameStarted = false;

  // 兼容旧代码的 state 访问器
  get state(): GameState {
    return this.flowCtrl.getState();
  }
  set state(value: GameState) {
    this.flowCtrl.changeState(value);
  }
  tutorialShown = false;
  tutorialStep = 0;
  tutorialOverlay: Node | null = null;
  undoStack: Array<{ coverage: number }> = [];
  undoCount = 0;
  readonly MAX_UNDOS = 3;
  undoButton: Node | null = null;

  loadingView: Node;
  menuView: Node;
  playView: Node;
  pauseView: Node;
  resultView: Node;
  collectionView: Node;
  settingsView: Node;
  popupLayer!: Node; // 所有弹窗的唯一父节点（GameRoot 子节点，位于 7 个视图之上）

  scratchBoard: ScratchBoard | null = null;
  coverageBar: Graphics | null = null;
  coverageLabel: Label | null = null;
  timerLabel: Label | null = null;
  comboLabel: Label | null = null;
  toolButtons: Node[] = [];
  toolbarBtnSize = 120; // 工具按钮大小（与 buildToolbar 同步）
  // （menuPopup 防重复字段已由 UIManager 弹窗栈接管 — P0-4）

  // ---- 特效系统 ----
  comboEffects: ComboEffects | null = null;
  achievementSystem: AchievementSystem = new AchievementSystem();
  achievementTracker: AchievementTracker = new AchievementTracker(this.achievementSystem);
  achievementPanel: AchievementPanel | null = null;
  celebrationEffects: CelebrationEffects | null = null;
  comboEffectsGraphics: Graphics | null = null;
  celebrationEffectsGraphics: Graphics | null = null;
  comboEffectsNode: Node | null = null;
  celebrationEffectsNode: Node | null = null;

  // ---- 新系统（叙事/伙伴/委托/收藏） ----
  narrativeEngine: NarrativeEngine | null = null;
  storyBubble: StoryBubble | null = null;
  companions: Map<string, ToolCompanion> = new Map();
  dailyBoard: DailyBoard | null = null;
  collectionV2: CollectionV2 | null = null;
  dailyBoardUI: DailyBoardUI | null = null;
  companionUI: CompanionUI | null = null;
  ui = new UIManager(0.3); // P0-4：视图/弹窗统一管理
  bus = new EventBus<GameEvents>(); // P1-1：跨模块事件总线
  deviceTier: DeviceTier = 'mid'; // P2-2：机型分档（Boot 探测）
  tierSettings: TierSettings = getTierSettings('mid');
  _finishing = false;     // 结算动画进行中，防止重复触发 finishLevel
  _lastStageIndex = 0;    // 阶段切换检测

  pauseScreen!: PauseView;
  settingsScreen!: SettingsView;
  modalHost!: ModalHost;
  collectionScreen!: CollectionView;
  resultScreen!: ResultView;
  menuScreen!: MenuView;
  playScreen!: PlayView;

  constructor() {
    super();
    this.pauseScreen = new PauseView(this);
    this.settingsScreen = new SettingsView(this);
    this.modalHost = new ModalHost(this);
    this.collectionScreen = new CollectionView(this);
    this.resultScreen = new ResultView(this);
    this.menuScreen = new MenuView(this);
    this.playScreen = new PlayView(this);
    this.loadingView = new Node('LoadingView');
    this.menuView = new Node('MenuView');
    this.playView = new Node('PlayView');
    this.pauseView = new Node('PauseView');
    this.resultView = new Node('ResultView');
    this.collectionView = new Node('CollectionView');
    this.settingsView = new Node('SettingsView');

    // 成就面板单例上移到初始化区（不再由 buildMenuUI 创建），保证 MenuView 入口按钮
    // 引用非 null；Toast 父节点固定为 playView（游戏中解锁可见，不随面板销毁）。
    this.achievementPanel = new AchievementPanel(this.achievementSystem, this);
    this.achievementPanel.setToastParent(this.playView);

    // P0-4：注册到 UIManager（显隐/过场/弹窗栈统一管理）
    this.ui.registerView('loading', this.loadingView);
    this.ui.registerView('menu', this.menuView);
    this.ui.registerView('play', this.playView);
    this.ui.registerView('pause', this.pauseView);
    this.ui.registerView('result', this.resultView);
    this.ui.registerView('collection', this.collectionView);
    this.ui.registerView('settings', this.settingsView);
  }

  onLoad(): void {
    // 初始化 GameFlowController（同一节点的子组件）
    this.flowCtrl = (this.getComponent(GameFlowController) ?? this.addComponent(GameFlowController))!;
    // 进入初始 Loading 状态
    this.flowCtrl.changeState(GameState.Loading);

    this.ensureCanvas();
    this.showLoading();

    // P1-2：启动编排 —— 阶段化冷启动（环境→音频→资源→系统→进菜单）
    void new Boot(
      [
        {
          name: BootStages.Environment,
          run: () => {
            this.context = new GameContext();
            // P2-2：机型分档探测（低端机降载保帧率）
            this.deviceTier = detectFromEnvironment();
            this.tierSettings = getTierSettings(this.deviceTier);
            // P3-1：远程配置旋钮接入
            this.MAX_OVERTIME = this.context.remoteConfig.get('maxOvertime');
          },
        },
        {
          name: BootStages.Audio,
          run: () => {
            this.audio = AudioManager.create(this.node);
            this.audio.setup(this.context.getSettings());
            this.context.audioManager = this.audio;
          },
        },
        {
          name: BootStages.Assets,
          run: () => {
            this.preloadTextures();
            this.preloadStories();
          },
        },
        {
          name: BootStages.Systems,
          run: () => {
            this.initNewSystems();
          },
        },
        {
          name: BootStages.EnterMenu,
          run: () => {
            this.gameStarted = true;
            this.audio.playMusic('bgm-menu');
            this.showMenu();
          },
        },
      ],
      {
        onProgress: (pct) => this.updateLoadingProgress(pct),
        onError: (stage, error) => {
          // 冷启动降级：单阶段失败不白屏，记录后继续
          this.context?.analytics.track('boot_error', { stage, error: String(error) });
        },
      },
    ).run();
  }

  /** 初始化叙事/伙伴/委托/收藏新系统 */
  initNewSystems(): void {
    // 故事节拍来自 config/storyBeats.ts（单一真源，无资源加载竞态）
    this.narrativeEngine = new NarrativeEngine(ALL_STORY_BEATS);
    // 恢复已看过的故事节点
    const progress = this.context.loadProgress();
    this.narrativeEngine.restoreSeenBeats(progress.seenBeatIds);

    // 初始化伙伴系统
    for (const tool of toolConfigs) {
      if (!tool.companion) continue;
      const saved = progress.companionProgress[tool.id];
      const initial = saved ? { level: saved.level, exp: saved.exp, favorability: saved.favorability, strokeCount: saved.strokeCount, lastFavorabilityDate: saved.lastFavorabilityDate } : undefined;
      const companion = new ToolCompanion(tool.companion, initial);
      this.companions.set(tool.id, companion);
    }

    // 初始化委托板
    this.dailyBoard = new DailyBoard([
      { id: 'normal_1', type: 'normal', weight: 50, baseLevelId: 1, defaultRewards: { coins: 50, companionExp: 10 } },
      { id: 'normal_2', type: 'normal', weight: 30, baseLevelId: 3, defaultRewards: { coins: 60, companionExp: 12 } },
      { id: 'timed_1', type: 'timed', weight: 25, baseLevelId: 2, defaultRewards: { coins: 100, companionExp: 20 } },
      { id: 'restricted_1', type: 'restricted', weight: 15, baseLevelId: 4, defaultRewards: { coins: 150, companionExp: 30 } },
      { id: 'tool_specific_1', type: 'tool_specific', weight: 10, baseLevelId: 6, defaultRewards: { coins: 200, companionExp: 40 } },
    ]);

    // 初始化收藏图鉴
    this.collectionV2 = new CollectionV2();
    this.collectionV2.init(progress.collectionCards);
  }

  ensureCanvas(): void {
    const scene = director.getScene();
    if (!scene) return;

    // 查找场景中已有的 Canvas 和 Camera（复用而非销毁重建，避免 PointerEventDispatcher 持有野引用）
    const existingCanvas = scene.getChildByName('Canvas');
    const existingCameraNode = existingCanvas?.getChildByName('Camera');

    let cameraNode: Node;
    let canvasNode: Node;
    let camera: Camera;
    let canvas: Canvas;

    if (existingCanvas && existingCameraNode) {
      // 复用场景已有节点，只配置属性
      canvasNode = existingCanvas;
      const camComp = existingCameraNode.getComponent(Camera);
      if (camComp) {
        camera = camComp;
        cameraNode = existingCameraNode;
      } else {
        cameraNode = existingCameraNode;
        camera = cameraNode.addComponent(Camera);
      }
    } else {
      // 降级：场景缺少节点，创建新的
      cameraNode = new Node('UICamera');
      cameraNode.setParent(scene);
      camera = cameraNode.addComponent(Camera);

      canvasNode = new Node('Canvas');
      canvasNode.setParent(scene);
    }

    // 配置 Camera — orthoHeight 由 Canvas 组件根据 fitWidth/fitHeight 自动计算，不要手动设置
    cameraNode.layer = UI_2D_LAYER;
    camera.projection = 0; // ORTHO
    // 不设置 orthoHeight — Canvas.fitWidth=true 会自动计算为 DESIGN_WIDTH/2 以填满宽度
    // 手动设置会覆盖 Canvas 的计算结果导致显示异常
    camera.near = 1;
    camera.far = 2000;
    camera.priority = 1 << 30;
    camera.visibility = UI_2D_LAYER;
    camera.clearFlags = 1; // SOLID_COLOR
    cameraNode.setPosition(0, 0, 1000);

    // 配置 Canvas — FIXED_WIDTH 策略: 填满宽度，高度按比例
    canvasNode.layer = UI_2D_LAYER;
    canvas = canvasNode.getComponent(Canvas) || canvasNode.addComponent(Canvas);
    canvas.cameraComponent = camera;
    // Cocos 3.x 用 view.setDesignResolutionSize 配置适配策略（2.x 的 fitWidth/alignMode 已移除）
    view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.FIXED_WIDTH);

    // 确保 UITransform 存在
    const canvasUT = canvasNode.getComponent(UITransform) || canvasNode.addComponent(UITransform);
    canvasUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);

    // 确保 GameRoot 挂在 Canvas 下
    if (this.node.parent !== canvasNode) {
      this.node.setParent(canvasNode);
    }
    this.node.layer = UI_2D_LAYER;

    // 确保 GameRoot 有 UITransform
    const ut = this.node.getComponent(UITransform) || this.node.addComponent(UITransform);
    ut.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);

    // 初始化所有视图节点（只执行一次，避免重复挂载）
    if (!this._viewsInitialized) {
      for (const view of [this.loadingView, this.menuView, this.playView,
        this.pauseView, this.resultView, this.collectionView, this.settingsView]) {
        view.layer = UI_2D_LAYER;
        view.setParent(this.node);
        view.active = false;
      }
      // 唯一弹窗父节点：在 7 个视图之后挂载，保证弹窗渲染位于所有全屏视图之上
      this.popupLayer = new Node('PopupLayer');
      this.popupLayer.layer = UI_2D_LAYER;
      this.popupLayer.setParent(this.node);
      const popupUT = this.popupLayer.getComponent(UITransform) || this.popupLayer.addComponent(UITransform);
      popupUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
      this.popupLayer.active = true;
      this.loadingView.active = true;
      this._viewsInitialized = true;
    }
  }

  // ==================== Loading ====================

  showLoading(): void {
    this.state = GameState.Loading;
    this.hideAllViews();
    // 先销毁后激活：loadingView 处于非激活状态时清理旧子节点
    safeDestroyAllChildren(this.loadingView);
    this.ui.activateNow('loading'); // 统一走 UIManager 状态，同步 currentName 并复位 transform

    const bg = createGraphics(this.loadingView, 'Bg');
    bg.fillColor = new Color(222, 215, 202);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const title = createLabel(this.loadingView, 'Title', '万能修复大师', 48, C.brand.primary);
    title.node.setPosition(0, 100, 0);

    const subtitle = createLabel(this.loadingView, 'Sub', 'Repair Master', 28, new Color(120, 130, 140));
    // y=42：盒 [23,61]，与标题盒底(71)净距 10（原 50 仅 2px，2026-11-19）
    subtitle.node.setPosition(0, 42, 0);

    const tipLabel = createLabel(this.loadingView, 'Tip', '正在准备修复工具...', 24, new Color(140, 145, 150));
    tipLabel.node.setPosition(0, -100, 0);

    const barBg = createGraphics(this.loadingView, 'BarBg');
    barBg.fillColor = new Color(220, 215, 205);
    barBg.roundRect(-150, -200, 300, 16, 8);
    barBg.fill();

    const bar = createGraphics(this.loadingView, 'Bar');
    bar.fillColor = C.brand.primary; // 品牌色给填充条；底条 barBg 保持上方固定浅色
    bar.roundRect(-150, -200, 0, 16, 8);
    bar.fill();

    const progressText = createLabel(this.loadingView, 'ProgressText', '0%', 28, new Color(120, 130, 140));
    progressText.node.setPosition(0, -230, 0);
  }

  updateLoadingProgress(pct: number): void {
    const bar = this.loadingView.getChildByName('Bar')?.getComponent(Graphics);
    if (bar) {
      bar.clear();
      bar.fillColor = C.brand.primary;
      bar.roundRect(-150, -200, 300 * pct, 16, 8);
      bar.fill();
    }
    const progressText = this.loadingView.getChildByName('ProgressText')?.getComponent(Label);
    if (progressText) {
      progressText.string = `${Math.round(pct * 100)}%`;
    }
  }

  preloadTextures(): void {
    // 主题纹理已改用 SceneRenderer 程序化渲染，无需加载独立纹理文件
    // 若未来添加主题纹理资源，恢复 resources.load('textures/themes/${theme}/spriteFrame') 即可
    this.texturesLoaded = true;
  }

  preloadStories(): void {
    // 故事数据来自 config/storyBeats.ts（单一真源），同步可得，无异步加载竞态
    this.storiesLoaded = true;
  }

  startGame(): void {
    if (this.gameStarted) return;
    this.gameStarted = true;
    // 纹理和故事 JSON 加载完成后初始化新系统
    this.initNewSystems();
    this.audio.playMusic('bgm-menu');
    this.showMenu();
  }

  update(dt: number): void {
    // P1-4：帧循环瘦身 —— 计时/HUD 在 PlayView，特效独立 tick，GameApp 只做分发
    if (this.state === GameState.Playing && this.scratchBoard) {
      this.playScreen.tickTimer();
    }
    this.comboEffects?.update(dt);
    this.celebrationEffects?.update(dt);
  }

  hideAllViews(): void {
    this.ui.hideAll();
  }


  /** 返回当前活跃的视图根节点 */
  getCurrentView(): Node | null {
    return this.ui.getCurrent();
  }

  // ==================== Menu View ====================

  menuPage = 0; // 当前页码
  // 解锁信息弹窗已统一由 UIManager 弹窗栈管理，原 lockInfoPopup 字段移除

  // ── 每日签到 ──────────────────────────────────────────────────

  // ==================== Play View ====================

  // ── 叙事系统 ──────────────────────────────────────────────

  comboFlashNode: Node | null = null;
  comboFlashLabel: Label | null = null;

  _lastComboFlash = 0;

  /** 脉冲充能进度指示器节点 */
  pulseChargeNode: Node | null = null;
  pulseChargeGraphics: Graphics | null = null;

  performUndo(): void {
    if (this.undoCount >= this.MAX_UNDOS) {
      return;
    }

    if (!this.scratchBoard) {
      return;
    }

    const success = this.scratchBoard.undo();
    if (success) {
      this.undoCount++;
      this.audio.playEffect('sfx-undo', 0.5);

      if (this.undoButton) {
        const remaining = this.MAX_UNDOS - this.undoCount;
        const label = this.undoButton.getComponent(Label);
        if (label) {
          label.string = remaining > 0 ? `↩ 撤销 (${remaining})` : '↩ 无撤销';
        }
        if (remaining === 0) {
          const gfx = this.undoButton.getComponent(Graphics);
          if (gfx) {
            gfx.fillColor = new Color(60, 60, 70);
            gfx.roundRect(-60, -22, 120, 44, 22);
            gfx.fill();
          }
        }
      }

      this.context.analytics.track('undo_used', {
        level_id: levelConfigs[this.currentLevelIndex].id,
        undo_count: this.undoCount,
      });
    }
  }

  finishLevel(): void {
    // 防止 scheduleOnce 延迟期间被多个路径（覆盖率/计时器/按钮）重复触发
    if (this.state !== GameState.Playing || this._finishing) return;
    // 标记正在结算中，防止 onCoverageUpdate 在此期间再次调度 finishLevel
    this._finishing = true;

    // 使用 ScratchBoard 的真实覆盖率，而非 LevelRunner 中从未更新的覆盖率
    const actualCoverage = this.scratchBoard?.getCoverage() ?? 0;
    const level = levelConfigs[this.currentLevelIndex];
    const elapsedSeconds = Math.max(0, Math.round((Date.now() - this.startTime) / 1000));

    this.lastResult = this.scoreLevelResult({
      level,
      coverage: actualCoverage,
      elapsedSeconds,
      mistakes: this.mistakes,
      longestCombo: this.longestCombo,
      comboBonusScore: this.comboBonusAccumulator.totalBonus,
    });

    // 成就：关卡完成
    if (this.lastResult.completed) {
      this.achievementTracker.onLevelComplete({
        levelId: level.id,
        stars: this.lastResult.stars,
        mistakes: this.mistakes,
        elapsedSeconds,
        timeLimitSeconds: level.timeLimitSeconds,
      });

      // 叙事系统：触发 level_complete 叙事节点
      this.triggerNarrative({ type: 'level_complete', levelId: level.chapter, stars: this.lastResult.stars });

      // 保存已看过的故事节点
      this.saveSeenBeats();
    }

    // 触发通关闪光效果
    this.scratchBoard?.triggerFlashEffect();

    // 通关庆祝特效
    if (this.celebrationEffects && this.lastResult.completed) {
      this.celebrationEffects.play(this.lastResult.stars);
    }

    // 根据结果触发不同的动效
    if (this.lastResult.completed) {
      // 污渍溶解 → 通关仪式 → 结算。加保底超时 3s，防止动画链断裂导致永不结算
      let ceremonyDone = false;
      const forceShowResult = () => {
        if (!ceremonyDone) {
          ceremonyDone = true;
          this.showResult();
        }
      };
      this.scheduleOnce(forceShowResult, 3.0);

      this.scratchBoard?.playDirtDissolve(() => {
        if (ceremonyDone) return;
        this.showCompleteCeremony(() => {
          if (ceremonyDone) return;
          ceremonyDone = true;
          this.showResult();
        });
      });
    } else {
      this.showFailureEffect();
      this.scheduleOnce(() => this.showResult(), 1.5);
    }
  }

  /**
   * 评分逻辑：P1-3 起唯一真源为 domain/scoring.ts（T007 星级规范），
   * 此处仅保留门面签名，供 finishLevel 调用。
   */
  scoreLevelResult(input: {
    level: LevelConfig;
    coverage: number;
    elapsedSeconds: number;
    mistakes: number;
    longestCombo: number;
    comboBonusScore?: number;
  }): LevelResult {
    return scoreLevel(input);
  }

  // ==================== Pause View ====================

  // ==================== Result View ====================

  /**
   * 时间耗尽时显示续命按钮（+5秒，最多 3 次）
   */
  _overtimeBtnNode: Node | null = null;
  _overtimeScheduled = false;

  // ==================== Collection View ====================

  collectionPage = 0; // 图鉴页码
  collectionTab: 'album' | 'skins' = 'album'; // 当前tab

  // ==================== Shop / Daily / Endless Popups ====================

  // ==================== UI Helpers ====================


  /** 委托到 PauseView */ showPause(...args: Parameters<PauseView["showPause"]>): ReturnType<PauseView["showPause"]> { return (this.pauseScreen.showPause as any)(...args); }

  /** 委托到 PauseView */ buildPauseUI(...args: Parameters<PauseView["buildPauseUI"]>): ReturnType<PauseView["buildPauseUI"]> { return (this.pauseScreen.buildPauseUI as any)(...args); }

  /** 委托到 PauseView */ resumeGame(...args: Parameters<PauseView["resumeGame"]>): ReturnType<PauseView["resumeGame"]> { return (this.pauseScreen.resumeGame as any)(...args); }

  /** 委托到 SettingsView */ showSettings(...args: Parameters<SettingsView["showSettings"]>): ReturnType<SettingsView["showSettings"]> { return (this.settingsScreen.showSettings as any)(...args); }

  /** 委托到 SettingsView */ buildSettingsUI(...args: Parameters<SettingsView["buildSettingsUI"]>): ReturnType<SettingsView["buildSettingsUI"]> { return (this.settingsScreen.buildSettingsUI as any)(...args); }

  /** 委托到 SettingsView */ createToggle(...args: Parameters<SettingsView["createToggle"]>): ReturnType<SettingsView["createToggle"]> { return (this.settingsScreen.createToggle as any)(...args); }

  /** 委托到 SettingsView */ confirmResetProgress(...args: Parameters<SettingsView["confirmResetProgress"]>): ReturnType<SettingsView["confirmResetProgress"]> { return (this.settingsScreen.confirmResetProgress as any)(...args); }

  /** 委托到 ModalHost */ showShop(...args: Parameters<ModalHost["showShop"]>): ReturnType<ModalHost["showShop"]> { return (this.modalHost.showShop as any)(...args); }

  /** 委托到 ModalHost */ showDailyChallenge(...args: Parameters<ModalHost["showDailyChallenge"]>): ReturnType<ModalHost["showDailyChallenge"]> { return (this.modalHost.showDailyChallenge as any)(...args); }

  /** 委托到 ModalHost */ showEndlessMode(...args: Parameters<ModalHost["showEndlessMode"]>): ReturnType<ModalHost["showEndlessMode"]> { return (this.modalHost.showEndlessMode as any)(...args); }

  /** 委托到 ModalHost */ createPopupOverlay(...args: Parameters<ModalHost["createPopupOverlay"]>): ReturnType<ModalHost["createPopupOverlay"]> { return (this.modalHost.createPopupOverlay as any)(...args); }

  /** 委托到 ModalHost */ dismissMenuPopup(...args: Parameters<ModalHost["dismissMenuPopup"]>): ReturnType<ModalHost["dismissMenuPopup"]> { return (this.modalHost.dismissMenuPopup as any)(...args); }

  /** 委托到 ModalHost */ showLockInfoPopup(...args: Parameters<ModalHost["showLockInfoPopup"]>): ReturnType<ModalHost["showLockInfoPopup"]> { return (this.modalHost.showLockInfoPopup as any)(...args); }

  /** 委托到 ModalHost */ showDailySignIn(...args: Parameters<ModalHost["showDailySignIn"]>): ReturnType<ModalHost["showDailySignIn"]> { return (this.modalHost.showDailySignIn as any)(...args); }

  /** 委托到 ModalHost */ loadDailyData(...args: Parameters<ModalHost["loadDailyData"]>): ReturnType<ModalHost["loadDailyData"]> { return (this.modalHost.loadDailyData as any)(...args); }

  /** 委托到 ModalHost */ saveDailyData(...args: Parameters<ModalHost["saveDailyData"]>): ReturnType<ModalHost["saveDailyData"]> { return (this.modalHost.saveDailyData as any)(...args); }

  /** 委托到 CollectionView */ showCollection(...args: Parameters<CollectionView["showCollection"]>): ReturnType<CollectionView["showCollection"]> { return (this.collectionScreen.showCollection as any)(...args); }

  /** 委托到 CollectionView */ buildCollectionUI(...args: Parameters<CollectionView["buildCollectionUI"]>): ReturnType<CollectionView["buildCollectionUI"]> { return (this.collectionScreen.buildCollectionUI as any)(...args); }

  /** 委托到 CollectionView */ createCollectionCard(...args: Parameters<CollectionView["createCollectionCard"]>): ReturnType<CollectionView["createCollectionCard"]> { return (this.collectionScreen.createCollectionCard as any)(...args); }

  /** 委托到 ResultView */ showResult(...args: Parameters<ResultView["showResult"]>): ReturnType<ResultView["showResult"]> { return (this.resultScreen.showResult as any)(...args); }

  /** 委托到 ResultView */ showFailureEffect(...args: Parameters<ResultView["showFailureEffect"]>): ReturnType<ResultView["showFailureEffect"]> { return (this.resultScreen.showFailureEffect as any)(...args); }

  /** 委托到 ResultView */ showCompleteCeremony(...args: Parameters<ResultView["showCompleteCeremony"]>): ReturnType<ResultView["showCompleteCeremony"]> { return (this.resultScreen.showCompleteCeremony as any)(...args); }

  /** 委托到 ResultView */ buildResultUI(...args: Parameters<ResultView["buildResultUI"]>): ReturnType<ResultView["buildResultUI"]> { return (this.resultScreen.buildResultUI as any)(...args); }

  /** 委托到 ResultView */ animateResultEntrance(...args: Parameters<ResultView["animateResultEntrance"]>): ReturnType<ResultView["animateResultEntrance"]> { return (this.resultScreen.animateResultEntrance as any)(...args); }

  /** 委托到 ResultView */ showOvertimeButton(...args: Parameters<ResultView["showOvertimeButton"]>): ReturnType<ResultView["showOvertimeButton"]> { return (this.resultScreen.showOvertimeButton as any)(...args); }

  /** 委托到 ResultView */ watchAdForDoubleStars(...args: Parameters<ResultView["watchAdForDoubleStars"]>): ReturnType<ResultView["watchAdForDoubleStars"]> { return (this.resultScreen.watchAdForDoubleStars as any)(...args); }

  /** 委托到 ResultView */ toggleBeforeAfter(...args: Parameters<ResultView["toggleBeforeAfter"]>): ReturnType<ResultView["toggleBeforeAfter"]> { return (this.resultScreen.toggleBeforeAfter as any)(...args); }

  /** 委托到 ResultView */ shareResult(...args: Parameters<ResultView["shareResult"]>): ReturnType<ResultView["shareResult"]> { return (this.resultScreen.shareResult as any)(...args); }

  /** 委托到 MenuView */ showMenu(...args: Parameters<MenuView["showMenu"]>): ReturnType<MenuView["showMenu"]> { return (this.menuScreen.showMenu as any)(...args); }

  /** 委托到 MenuView */ buildMenuUI(...args: Parameters<MenuView["buildMenuUI"]>): ReturnType<MenuView["buildMenuUI"]> { return (this.menuScreen.buildMenuUI as any)(...args); }

  /** 委托到 MenuView */ createJourneyCard(...args: Parameters<MenuView["createJourneyCard"]>): ReturnType<MenuView["createJourneyCard"]> { return (this.menuScreen.createJourneyCard as any)(...args); }

  /** 委托到 MenuView */ createJourneyStation(...args: Parameters<MenuView["createJourneyStation"]>): ReturnType<MenuView["createJourneyStation"]> { return (this.menuScreen.createJourneyStation as any)(...args); }

  /** 委托到 MenuView */ createLevelCard(...args: Parameters<MenuView["createLevelCard"]>): ReturnType<MenuView["createLevelCard"]> { return (this.menuScreen.createLevelCard as any)(...args); }

  /** 委托到 MenuView */ drawThemeIcon(...args: Parameters<MenuView["drawThemeIcon"]>): ReturnType<MenuView["drawThemeIcon"]> { return (this.menuScreen.drawThemeIcon as any)(...args); }

  /** 委托到 MenuView */ createSecretLevelCard(...args: Parameters<MenuView["createSecretLevelCard"]>): ReturnType<MenuView["createSecretLevelCard"]> { return (this.menuScreen.createSecretLevelCard as any)(...args); }

  /** 委托到 MenuView */ animatePageTransition(...args: Parameters<MenuView["animatePageTransition"]>): ReturnType<MenuView["animatePageTransition"]> { return (this.menuScreen.animatePageTransition as any)(...args); }

  /** 委托到 PlayView */ showPlay(...args: Parameters<PlayView["showPlay"]>): ReturnType<PlayView["showPlay"]> { return (this.playScreen.showPlay as any)(...args); }

  /** 委托到 PlayView */ startCountdown(...args: Parameters<PlayView["startCountdown"]>): ReturnType<PlayView["startCountdown"]> { return (this.playScreen.startCountdown as any)(...args); }

  /** 委托到 PlayView */ showTutorial(...args: Parameters<PlayView["showTutorial"]>): ReturnType<PlayView["showTutorial"]> { return (this.playScreen.showTutorial as any)(...args); }

  /** 委托到 PlayView */ showTutorialStep(...args: Parameters<PlayView["showTutorialStep"]>): ReturnType<PlayView["showTutorialStep"]> { return (this.playScreen.showTutorialStep as any)(...args); }

  /** 委托到 PlayView */ buildPlayUI(...args: Parameters<PlayView["buildPlayUI"]>): ReturnType<PlayView["buildPlayUI"]> { return (this.playScreen.buildPlayUI as any)(...args); }

  /** 委托到 PlayView */ buildToolbar(...args: Parameters<PlayView["buildToolbar"]>): ReturnType<PlayView["buildToolbar"]> { return (this.playScreen.buildToolbar as any)(...args); }

  /** 委托到 PlayView */ updateToolButtons(...args: Parameters<PlayView["updateToolButtons"]>): ReturnType<PlayView["updateToolButtons"]> { return (this.playScreen.updateToolButtons as any)(...args); }

  /** 委托到 PlayView */ flashStageLabel(...args: Parameters<PlayView["flashStageLabel"]>): ReturnType<PlayView["flashStageLabel"]> { return (this.playScreen.flashStageLabel as any)(...args); }

  /** 委托到 PlayView */ onCoverageUpdate(...args: Parameters<PlayView["onCoverageUpdate"]>): ReturnType<PlayView["onCoverageUpdate"]> { return (this.playScreen.onCoverageUpdate as any)(...args); }

  /** 委托到 PlayView */ triggerNarrative(...args: Parameters<PlayView["triggerNarrative"]>): ReturnType<PlayView["triggerNarrative"]> { return (this.playScreen.triggerNarrative as any)(...args); }

  /** 委托到 PlayView */ saveSeenBeats(...args: Parameters<PlayView["saveSeenBeats"]>): ReturnType<PlayView["saveSeenBeats"]> { return (this.playScreen.saveSeenBeats as any)(...args); }

  /** 委托到 PlayView */ onToolUse(...args: Parameters<PlayView["onToolUse"]>): ReturnType<PlayView["onToolUse"]> { return (this.playScreen.onToolUse as any)(...args); }

  /** 委托到 PlayView */ onMistake(...args: Parameters<PlayView["onMistake"]>): ReturnType<PlayView["onMistake"]> { return (this.playScreen.onMistake as any)(...args); }

  /** 委托到 PlayView */ onZoneMistake(...args: Parameters<PlayView["onZoneMistake"]>): ReturnType<PlayView["onZoneMistake"]> { return (this.playScreen.onZoneMistake as any)(...args); }

  /** 委托到 PlayView */ showZoneErrorFlash(...args: Parameters<PlayView["showZoneErrorFlash"]>): ReturnType<PlayView["showZoneErrorFlash"]> { return (this.playScreen.showZoneErrorFlash as any)(...args); }

  /** 委托到 PlayView */ showMilestoneToast(...args: Parameters<PlayView["showMilestoneToast"]>): ReturnType<PlayView["showMilestoneToast"]> { return (this.playScreen.showMilestoneToast as any)(...args); }

  /** 委托到 PlayView */ onCombo(...args: Parameters<PlayView["onCombo"]>): ReturnType<PlayView["onCombo"]> { return (this.playScreen.onCombo as any)(...args); }

  /** 委托到 PlayView */ updateComboProgressBar(...args: Parameters<PlayView["updateComboProgressBar"]>): ReturnType<PlayView["updateComboProgressBar"]> { return (this.playScreen.updateComboProgressBar as any)(...args); }

  /** 委托到 PlayView */ showComboFlash(...args: Parameters<PlayView["showComboFlash"]>): ReturnType<PlayView["showComboFlash"]> { return (this.playScreen.showComboFlash as any)(...args); }

  /** 委托到 PlayView */ showManualFinishButton(...args: Parameters<PlayView["showManualFinishButton"]>): ReturnType<PlayView["showManualFinishButton"]> { return (this.playScreen.showManualFinishButton as any)(...args); }

  /** 委托到 PlayView */ showFloatingText(...args: Parameters<PlayView["showFloatingText"]>): ReturnType<PlayView["showFloatingText"]> { return (this.playScreen.showFloatingText as any)(...args); }

  /** 委托到 PlayView */ ensurePulseChargeIndicator(...args: Parameters<PlayView["ensurePulseChargeIndicator"]>): ReturnType<PlayView["ensurePulseChargeIndicator"]> { return (this.playScreen.ensurePulseChargeIndicator as any)(...args); }

  /** 委托到 PlayView */ updatePulseChargeIndicator(...args: Parameters<PlayView["updatePulseChargeIndicator"]>): ReturnType<PlayView["updatePulseChargeIndicator"]> { return (this.playScreen.updatePulseChargeIndicator as any)(...args); }

  /** 委托到 PlayView */ showAbilityEffect(...args: Parameters<PlayView["showAbilityEffect"]>): ReturnType<PlayView["showAbilityEffect"]> { return (this.playScreen.showAbilityEffect as any)(...args); }

  /** 委托到 PlayView */ showPulseRipple(...args: Parameters<PlayView["showPulseRipple"]>): ReturnType<PlayView["showPulseRipple"]> { return (this.playScreen.showPulseRipple as any)(...args); }

  /** 委托到 PlayView */ showToolSwitchComboSaved(...args: Parameters<PlayView["showToolSwitchComboSaved"]>): ReturnType<PlayView["showToolSwitchComboSaved"]> { return (this.playScreen.showToolSwitchComboSaved as any)(...args); }

  /** 委托到 PlayView */ showComboBreakEffect(...args: Parameters<PlayView["showComboBreakEffect"]>): ReturnType<PlayView["showComboBreakEffect"]> { return (this.playScreen.showComboBreakEffect as any)(...args); }

  /** 委托到 PlayView */ shakeNode(...args: Parameters<PlayView["shakeNode"]>): ReturnType<PlayView["shakeNode"]> { return (this.playScreen.shakeNode as any)(...args); }

}
