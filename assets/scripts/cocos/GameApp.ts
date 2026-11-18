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
  resources,
  SpriteFrame,
  JsonAsset,
  director,
  tween,
  Vec3,
  EventTouch,
} from 'cc';
import { levelConfigs } from '../config/levels.ts';
import { toolConfigs } from '../config/tools.ts';
import { applyLevelResult, getUnlockDescription, isLevelUnlocked } from '../domain/progress.ts';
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
import { SHOP_ITEMS, getShopItem, type ShopItem } from '../domain/shopConfig.ts';
import { getDailyChallengeType, getDailyChallengeLevelIndex, getTodayStr, isDailyChallengeCompleted, CHALLENGE_INFO } from '../domain/dailyChallenge.ts';
import { generateEndlessLevel, pickRandomLevel, calcEndlessScore, createEndlessRng } from '../domain/endlessMode.ts';
import { GameFlowController } from './GameFlowController.ts';
import { GameState } from '../domain/gameFlow.ts';
import { Tokens, withAlpha, lerpColor } from './design/DesignTokens.ts';
import { drawIcon, type IconName } from './design/IconDrawer.ts';

const { ccclass } = _decorator;

const DESIGN_WIDTH = 720;
const DESIGN_HEIGHT = 1280;
const BOARD_SIZE = 600;
const UI_2D_LAYER = 1 << 25;

// ── Design Tokens（单一真源：./design/DesignTokens.ts）──────────
// 此别名仅为兼容既有视图代码而保留；所有色值来自 Tokens，禁止在此硬编码 new Color()。
// 新增视图请直接使用 Tokens / withAlpha / lerpColor。
const C = Tokens.color;
const DT = {
  // 品牌色
  brandPrimary: C.brand.primary,
  brandPrimaryDark: C.brand.primaryDark,
  brandPrimaryLight: C.brand.primaryLight,
  brandAccent: C.brand.accent,
  brandAccentDark: C.brand.accentDark,
  // 背景
  bgPage: C.surface.page,
  bgPageDark: C.surface.pageDark,
  bgCardOverlay: withAlpha(C.text.primary, 51),
  bgCardOverlayLight: withAlpha(C.text.primary, 26),
  // 语义色
  semanticWarning: C.semantic.warning,
  semanticSpecial: C.semantic.special,
  semanticInfo: C.semantic.info,
  // 中性色
  neutral100: withAlpha(C.surface.card, 38),
  neutral700: C.text.secondary,
  neutral800: C.text.primary,
  // 文字
  textWhite: C.text.onBrand,
  textOnDark: C.text.onDark,
  textMuted: C.text.muted,
  textGold: C.text.gold,
  textGoldDark: C.brand.accentDark,
  // 间距
  space4: Tokens.space.s4,
  space5: Tokens.space.s5,
  // 圆角
  radiusSm: Tokens.radius.sm,
  radiusMd: Tokens.radius.md,
  radiusLg: Tokens.radius.lg,
  radiusXl: Tokens.radius.xl,
  radiusNav: Tokens.radius.nav,
} as const;

/**
 * 绘制单色矩形光晕区块（令牌派生色），用于背景顶部的品牌色微光。
 * 模块级工具函数，不改变 gfx 状态之外的对象。
 */
function gfxGlow(gfx: Graphics, x: number, y: number, w: number, h: number, color: Color): void {
  gfx.fillColor = color;
  gfx.rect(x, y, w, h);
  gfx.fill();
}

/** 章节旅程地图的章节名（按 chapter 编号） */
const CHAPTER_NAMES: Record<number, string> = {
  1: '初出茅庐',
  2: '渐入佳境',
  3: '炉火纯青',
  4: '大师之路',
  5: '隐藏篇章',
};

const THEME_LABELS: Record<string, string> = {
  wall: '旧墙翻新',
  sticker: '贴纸清理',
  hole: '墙洞修补',
  floor: '木地板护理',
  furniture: '家具翻新',
  phone: '手机屏幕清洁',
};

/** 主题标签色（来自 Tokens 单一真源） */
const THEME_COLORS: Record<string, Color> = C.theme.dots;

/** 卡片主题渐变色（上深下浅，来自 Tokens 单一真源） */
const THEME_CARD_GRADIENTS: Record<string, [Color, Color]> = C.theme.gradients as Record<string, [Color, Color]>;

/** 工具图标 → 矢量图标名（见 design/IconDrawer.ts） */
const TOOL_ICONS: Record<RepairToolType, IconName> = {
  scraper: 'scraper',
  brush: 'brush',
  sponge: 'sponge',
  roller: 'roller',
};

// ── 每日签到存储键 ──────────────────────────────────────────────
const DAILY_SIGN_KEY = 'repair-master.daily.v1';

interface DailySignData {
  lastSignDate: string;   // YYYY-MM-DD
  streak: number;         // 连续签到天数 0-7
  totalRewards: string[]; // 已领取奖励 ID
}

/** 签到奖励文案（纯文本，避免 emoji 跨平台渲染差异） */
const DAILY_REWARDS = ['+5秒', '+1撤销', '软毛刷', '+10秒', '+2撤销', '清洁海绵', '大礼包'];

@ccclass('GameApp')
export class GameApp extends Component {
  private flowCtrl: GameFlowController;
  private currentLevelIndex = 0;
  private context!: GameContext;
  private audio!: AudioManager;
  private startTime = 0;
  private selectedToolIndex = 0;
  private mistakes = 0;
  private longestCombo = 0;
  private currentCombo = 0;
  private readonly comboBonusAccumulator = new ComboBonusAccumulator();
  private comboProgressBar: Graphics | null = null;
  private comboProgressLabel: Label | null = null;
  private overtimeUsed = 0;
  private readonly MAX_OVERTIME = 3;
  private lastResult: LevelResult | null = null;
  private doubledStars = false;
  private showingBefore = false; // 结算页修复前后对比状态
  private _viewsInitialized = false; // 确保视图节点只初始化一次
  private pauseStartTime = 0; // 暂停开始时间
  private lastCoverageMilestone = 0; // 已触发的覆盖率里程碑
  private resultSwallowTouch: (() => void) | null = null; // 结算页触摸拦截函数引用

  private themeTextures = new Map<string, SpriteFrame>();
  private texturesLoaded = false;
  private storiesLoaded = false;
  private gameStarted = false;

  // 兼容旧代码的 state 访问器
  private get state(): GameState {
    return this.flowCtrl.getState();
  }
  private set state(value: GameState) {
    this.flowCtrl.changeState(value);
  }
  private tutorialShown = false;
  private tutorialStep = 0;
  private tutorialOverlay: Node | null = null;
  private undoStack: Array<{ coverage: number }> = [];
  private undoCount = 0;
  private readonly MAX_UNDOS = 3;
  private undoButton: Node | null = null;

  private loadingView: Node;
  private menuView: Node;
  private playView: Node;
  private pauseView: Node;
  private resultView: Node;
  private collectionView: Node;
  private settingsView: Node;

  private scratchBoard: ScratchBoard | null = null;
  private coverageBar: Graphics | null = null;
  private coverageLabel: Label | null = null;
  private timerLabel: Label | null = null;
  private comboLabel: Label | null = null;
  private toolButtons: Node[] = [];
  private toolbarBtnSize = 120; // 工具按钮大小（与 buildToolbar 同步）
  private menuPopup: Node | null = null; // 当前打开的菜单弹框（防止重复点击）

  // ---- 特效系统 ----
  private comboEffects: ComboEffects | null = null;
  private achievementSystem: AchievementSystem = new AchievementSystem();
  private achievementTracker: AchievementTracker = new AchievementTracker(this.achievementSystem);
  private achievementPanel: AchievementPanel | null = null;
  private celebrationEffects: CelebrationEffects | null = null;
  private comboEffectsGraphics: Graphics | null = null;
  private celebrationEffectsGraphics: Graphics | null = null;
  private comboEffectsNode: Node | null = null;
  private celebrationEffectsNode: Node | null = null;

  // ---- 新系统（叙事/伙伴/委托/收藏） ----
  private narrativeEngine: NarrativeEngine | null = null;
  private storyBubble: StoryBubble | null = null;
  private companions: Map<string, ToolCompanion> = new Map();
  private dailyBoard: DailyBoard | null = null;
  private collectionV2: CollectionV2 | null = null;
  private dailyBoardUI: DailyBoardUI | null = null;
  private companionUI: CompanionUI | null = null;
  private _transitioning = false; // 视图切换动画进行中标志
  private _finishing = false;     // 结算动画进行中，防止重复触发 finishLevel
  private _lastStageIndex = 0;    // 阶段切换检测

  constructor() {
    super();
    this.loadingView = new Node('LoadingView');
    this.menuView = new Node('MenuView');
    this.playView = new Node('PlayView');
    this.pauseView = new Node('PauseView');
    this.resultView = new Node('ResultView');
    this.collectionView = new Node('CollectionView');
    this.settingsView = new Node('SettingsView');
  }

  onLoad(): void {
    // 初始化 GameFlowController（同一节点的子组件）
    this.flowCtrl = this.getComponent(GameFlowController) ?? this.addComponent(GameFlowController);
    // 监听状态变化（示例）
    this.flowCtrl.onStateChange((state) => {
      // 可在此处处理 UI 切换或日志记录
      // console.log('GameState changed to', GameState[state]);
    });
    // 进入初始 Loading 状态
    this.flowCtrl.changeState(GameState.Loading);

    this.context = new GameContext();
    this.audio = AudioManager.create(this.node);
    this.audio.setup(this.context.getSettings());
    this.context.audioManager = this.audio;

    this.ensureCanvas();
    this.showLoading();
    this.preloadTextures();
    this.preloadStories();
  }

  /** 初始化叙事/伙伴/委托/收藏新系统 */
  private initNewSystems(): void {
    // 收集所有故事 beats
    const allBeats: import('../domain/narrative.ts').StoryBeat[] = [];
    for (let ch = 1; ch <= 5; ch++) {
      const chapterBeats = this.loadChapterBeats(ch);
      console.log(`[Narrative] Chapter ${ch}: loaded ${chapterBeats.length} beats`);
      allBeats.push(...chapterBeats);
    }
    console.log(`[Narrative] Total beats: ${allBeats.length}`);
    this.narrativeEngine = new NarrativeEngine(allBeats);
    // 恢复已看过的故事节点
    const progress = this.context.loadProgress();
    this.narrativeEngine.restoreSeenBeats(progress.seenBeatIds);

    // 初始化伙伴系统
    for (const tool of toolConfigs) {
      const saved = progress.companionProgress[tool.id];
      const initial = saved ? { level: saved.level, exp: saved.exp, favorability: saved.favorability, strokeCount: saved.strokeCount, lastFavorabilityDate: saved.lastFavorabilityDate } : undefined;
      const companion = new ToolCompanion(tool.companion, initial);
      console.log(`[Companion] Created ${tool.id}: name=${companion.getConfig().name}, level=${companion.getLevel()}, exp=${companion.getExp()}, favorability=${companion.getFavorability()}`);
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

  private loadChapterBeats(chapter: number): import('../domain/narrative.ts').StoryBeat[] {
    // 优先从预加载缓存读取
    const cached = this.loadedStories.get(chapter);
    if (cached) {
      return cached.beats;
    }
    // 回退：尝试从 Cocos resources 缓存同步读取
    try {
      const res = resources.get(`stories/${chapter}`, JsonAsset) as JsonAsset | null;
      if (res?.json?.beats) {
        return res.json.beats;
      }
    } catch { /* ignore */ }
    console.warn(`[Narrative] 第${chapter}章故事数据未找到`);
    return [];
  }

  private ensureCanvas(): void {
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
    canvas.fitWidth = true;
    canvas.fitHeight = false; // FIXED_WIDTH: 不拉伸高度，避免变形
    canvas.alignMode = 1; // ON_RESIZE

    // 诊断日志
    const _c = (window as any).canvas || (window as any).__canvas;
    console.log('[DIAG] ensureCanvas canvas:', _c?.width, _c?.height,
      'designW:', DESIGN_WIDTH, 'designH:', DESIGN_HEIGHT,
      'canvasW:', canvasNode.getComponent(UITransform)?.contentSize?.width);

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
      this.loadingView.active = true;
      this._viewsInitialized = true;
    }
  }

  // ==================== Loading ====================

  private showLoading(): void {
    this.state = GameState.Loading;
    this.hideAllViews();
    // 先销毁后激活：loadingView 处于非激活状态时清理旧子节点
    this.safeDestroyAllChildren(this.loadingView);
    this.loadingView.active = true;

    const bg = this.createGraphics(this.loadingView, 'Bg');
    bg.fillColor = new Color(222, 215, 202);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const title = this.createLabel(this.loadingView, 'Title', '万能修复大师', 48, C.brand.primary);
    title.node.setPosition(0, 100, 0);

    const subtitle = this.createLabel(this.loadingView, 'Sub', 'Repair Master', 28, new Color(120, 130, 140));
    subtitle.node.setPosition(0, 50, 0);

    const tipLabel = this.createLabel(this.loadingView, 'Tip', '正在准备修复工具...', 24, new Color(140, 145, 150));
    tipLabel.node.setPosition(0, -100, 0);

    const barBg = this.createGraphics(this.loadingView, 'BarBg');
    barBg.fillColor = new Color(220, 215, 205);
    barBg.roundRect(-150, -200, 300, 16, 8);
    barBg.fill();

    const bar = this.createGraphics(this.loadingView, 'Bar');
    barBg.fillColor = C.brand.primary;
    bar.roundRect(-150, -200, 0, 16, 8);
    bar.fill();

    const progressText = this.createLabel(this.loadingView, 'ProgressText', '0%', 28, new Color(120, 130, 140));
    progressText.node.setPosition(0, -230, 0);
  }

  private updateLoadingProgress(pct: number): void {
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

  private preloadTextures(): void {
    // 主题纹理已改用 SceneRenderer 程序化渲染，无需加载独立纹理文件
    // 若未来添加主题纹理资源，恢复 resources.load('textures/themes/${theme}/spriteFrame') 即可
    this.texturesLoaded = true;
    this.checkAllLoadedAndStart();
  }

  private storiesLoaded = false;
  private loadedStories: Map<number, { beats: import('../domain/narrative.ts').StoryBeat[] }> = new Map();

  /** 内联故事数据——Cocos resources.load() 在预览环境中不可靠，直接内联确保叙事系统可用 */
  private static readonly EMBEDDED_STORY_BEATS: readonly import('../domain/narrative.ts').StoryBeat[] = [
    { id: "lv1_intro", trigger: { type: "level_start", levelId: 1 }, content: { character: "narrator", text: "奶奶最爱在这做红烧肉，油烟十年积成了这层\"锦绣\"..." } },
    { id: "lv1_mid_30", trigger: { type: "coverage_reach", levelId: 1, percent: 30 }, content: { character: "tool_scraper", text: "*刮刀轻哼*：这油污顽固，得顺着纹路来，别急..." } },
    { id: "lv1_mid_60", trigger: { type: "coverage_reach", levelId: 1, percent: 60 }, content: { character: "client", text: "哎呀，这瓷砖底下藏着我画的小猫呢！轻点刮..." } },
    { id: "lv1_outro", trigger: { type: "level_complete", levelId: 1, stars: 3 }, content: { character: "narrator", text: "油污退去，记忆浮现。奶奶的红烧肉，又可以做给孙子吃了。" } },
    { id: "lv2_intro", trigger: { type: "level_start", levelId: 2 }, content: { character: "client", text: "这面墙是孩子画满贴纸又撕掉后留下的痕迹..." } },
    { id: "lv2_mid_30", trigger: { type: "coverage_reach", levelId: 2, percent: 30 }, content: { character: "tool_scraper", text: "*轻轻铲起*：这层胶纸还挺结实..." } },
    { id: "lv2_mid_60", trigger: { type: "coverage_reach", levelId: 2, percent: 60 }, content: { character: "narrator", text: "墙面上露出一张笑脸涂鸦——那是上次孩子画的。" } },
    { id: "lv2_outro", trigger: { type: "level_complete", levelId: 2, stars: 3 }, content: { character: "narrator", text: "墙面重归平整，仿佛什么都没发生过。但记忆里的笑脸，谁也撕不掉。" } },
    { id: "lv3_intro", trigger: { type: "level_start", levelId: 3 }, content: { character: "narrator", text: "阳台的铁架生了锈，风一吹就嘎吱作响..." } },
    { id: "lv3_mid_30", trigger: { type: "coverage_reach", levelId: 3, percent: 30 }, content: { character: "tool_brush", text: "*刷毛摩擦声*：铁锈比想象中顽固呢。" } },
    { id: "lv3_mid_60", trigger: { type: "coverage_reach", levelId: 3, percent: 60 }, content: { character: "client", text: "轻点轻点！这是我爷爷留下的花架..." } },
    { id: "lv3_outro", trigger: { type: "level_complete", levelId: 3, stars: 3 }, content: { character: "narrator", text: "铁架重见光亮，锈迹下是祖父焊接时留下的痕迹。" } },
    { id: "lv4_intro", trigger: { type: "level_start", levelId: 4 }, content: { character: "narrator", text: "厨房的瓷砖缝发黑发霉，油烟味挥之不去..." } },
    { id: "lv4_mid_30", trigger: { type: "coverage_reach", levelId: 4, percent: 30 }, content: { character: "tool_sponge", text: "*泡沫声*：这霉斑有点深，得反复擦几次。" } },
    { id: "lv4_mid_60", trigger: { type: "coverage_reach", levelId: 4, percent: 60 }, content: { character: "client", text: "咦，这底下居然还有我当年贴的蓝色小花..." } },
    { id: "lv4_outro", trigger: { type: "level_complete", levelId: 4, stars: 3 }, content: { character: "narrator", text: "缝隙重归洁白，厨房又有了家的味道。" } },
    { id: "lv5_intro", trigger: { type: "level_start", levelId: 5 }, content: { character: "narrator", text: "书房的木桌上刻满了岁月的痕迹..." } },
    { id: "lv5_mid_30", trigger: { type: "coverage_reach", levelId: 5, percent: 30 }, content: { character: "tool_scraper", text: "*轻刮*：这层漆得小心，底下木纹是好料子。" } },
    { id: "lv5_mid_60", trigger: { type: "coverage_reach", levelId: 5, percent: 60 }, content: { character: "client", text: "等等，桌子底下好像有字！是妈妈刻的。" } },
    { id: "lv5_outro", trigger: { type: "level_complete", levelId: 5, stars: 3 }, content: { character: "narrator", text: "\"给最爱的小宝\" —— 那是妈妈用刀尖刻下的名字。" } },
  ];

  private preloadStories(): void {
    // 直接使用内联数据，确保叙事系统立即可用
    for (const beat of GameApp.EMBEDDED_STORY_BEATS) {
      // 按 trigger 提取 chapter (levelId)
      const levelId = (beat.trigger as any).levelId ?? 1;
      const chapter = Math.min(levelId, 5);
      const entry = this.loadedStories.get(chapter);
      if (entry) {
        entry.beats.push(beat as any);
      } else {
        this.loadedStories.set(chapter, { beats: [beat as any] });
      }
    }
    const totalBeats = GameApp.EMBEDDED_STORY_BEATS.length;
    console.log(`[Preload] 内联故事数据加载完成: ${totalBeats} beats, ${this.loadedStories.size} chapters`);
    this.storiesLoaded = true;

    // 同时尝试 resources.load 异步更新（可选，成功则覆盖）
    for (let chapter = 1; chapter <= 5; chapter++) {
      resources.load(`stories/${chapter}`, (err, asset) => {
        if (!err && asset) {
          const json = (asset as any).json ?? asset;
          if (json?.beats) {
            this.loadedStories.set(chapter, { beats: json.beats });
            console.log(`[Preload] resources.load 覆盖第${chapter}章: ${json.beats.length} beats`);
          }
        }
      });
    }

    this.checkAllLoadedAndStart();
  }

  private checkAllLoadedAndStart(): void {
    if (this.texturesLoaded && this.storiesLoaded) {
      this.startGame();
    }
  }

  private startGame(): void {
    if (this.gameStarted) return;
    this.gameStarted = true;
    // 纹理和故事 JSON 加载完成后初始化新系统
    this.initNewSystems();
    this.audio.playMusic('bgm-menu');
    this.showMenu();
  }

  update(dt: number): void {
    if (this.state === GameState.Playing && this.scratchBoard) {
      const elapsed = (Date.now() - this.startTime) / 1000;
      const level = levelConfigs[this.currentLevelIndex];
      const remaining = Math.max(0, level.timeLimitSeconds - elapsed);
      if (this.timerLabel) {
        const min = Math.floor(remaining / 60);
        const sec = Math.floor(remaining % 60);
        this.timerLabel.string = `${min}:${sec.toString().padStart(2, '0')}`;
        if (remaining <= 10) {
          // 最后 10 秒：红色闪烁 + 放大脉冲
          const flash = Math.sin(Date.now() * 0.01) > 0;
          this.timerLabel.color = flash ? new Color(255, 50, 50) : new Color(239, 68, 68);
          const scale = flash ? 1.15 : 1.0;
          this.timerLabel.node.setScale(scale, scale, 1);
        } else if (remaining <= 30) {
          this.timerLabel.color = new Color(239, 68, 68);
          this.timerLabel.node.setScale(1, 1, 1);
        } else {
          this.timerLabel.color = new Color(255, 220, 100);
          this.timerLabel.node.setScale(1, 1, 1);
        }
      }
      if (remaining <= 0) {
        // 时间耗尽时，如果覆盖率未达标且续命次数未用完，显示续命按钮
        const actualCoverage = this.scratchBoard?.getCoverage() ?? 0;
        if (actualCoverage < level.targetCoverage && this.overtimeUsed < this.MAX_OVERTIME) {
          this.showOvertimeButton();
        } else {
          this.scheduleOnce(() => {
            this.finishLevel();
          });
        }
      }
    }

    // 更新特效系统
    if (this.comboEffects) {
      this.comboEffects.update(dt);
    }
    if (this.celebrationEffects) {
      this.celebrationEffects.update(dt);
    }
  }

  private hideAllViews(): void {
    this.loadingView.active = false;
    this.menuView.active = false;
    this.playView.active = false;
    this.pauseView.active = false;
    this.resultView.active = false;
    this.collectionView.active = false;
    this.settingsView.active = false;
  }

  /**
   * 视图过场动画：from 缩放淡出，to 缩放淡入（backOut 缓动）
   */
  private crossFadeView(from: Node | null, to: Node, duration: number = 0.25): void {
    if (this._transitioning) return;
    this._transitioning = true;

    if (from && from.active) {
      tween(from).stop();
      tween(from)
        .to(duration * 0.6, { scale: new Vec3(0.95, 0.95, 1) })
        .call(() => { from.active = false; })
        .start();
    }

    to.setScale(0.95, 0.95);
    to.active = true;
    tween(to).stop();
    tween(to)
      .to(duration, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
      .call(() => { this._transitioning = false; })
      .start();
  }

  /** 返回当前活跃的视图根节点 */
  private getCurrentView(): Node | null {
    if (this.playView.active) return this.playView;
    if (this.menuView.active) return this.menuView;
    if (this.pauseView.active) return this.pauseView;
    if (this.resultView.active) return this.resultView;
    if (this.collectionView.active) return this.collectionView;
    if (this.settingsView.active) return this.settingsView;
    return null;
  }

  // ==================== Menu View ====================

  private showMenu(): void {
    this.state = GameState.Menu;
    this.hideAllViews();
    // 先销毁后激活：menuView 处于非激活状态时清理旧子节点
    this.safeDestroyAllChildren(this.menuView);
    this.crossFadeView(this.getCurrentView(), this.menuView, 0.3);
    this.buildMenuUI();
    this.audio.playMusic('bgm-menu');
  }

  private menuPage = 0; // 当前页码
  private lockInfoPopup: Node | null = null; // 解锁信息弹窗

  private buildMenuUI(): void {
    const progress = this.context.loadProgress();

    // 章节旅程地图：每页一章（5 关 = 1 章，共 4 页），关卡串成一条旅程路线
    //
    // 垂直布局（自上而下锚定，避免与标题栏/模式按钮/翻页导航冲突）：
    //   模式按钮底 321 → 章节标题中心 279 → 首卡中心 183 → 末卡底 -351 → 翻页导航 -508
    const LEVELS_PER_PAGE = 5;
    const journeyCardW = 560;
    const journeyCardH = 108;
    const journeyGap = Tokens.space.s3;
    // 卡片中心 x=40 → 左右边缘 -240 / 320（安全区 ±360 内）
    const journeyCardCenterX = 40;
    // 站点圆点贴在卡片左边缘外侧：圆心 x = -240 - 11 = -251，竖线同此位置
    const journeyPathX = -251;
    // 章节标题中心 Y（模式按钮底 321 - 间隔 21 - 半高 28 = 272）
    const chapterHeaderY = 272;
    // 首张卡片中心 Y（章节标题底 244 - 间隔 14 - 半卡高 54 = 176）
    const journeyStartY = 176;

    // 前20关（不含隐藏第21关），按 chapter 自然分组（每 5 关一章）
    const visibleLevels = levelConfigs.filter((l) => l.id !== 'level.21');
    const totalPages = Math.ceil(visibleLevels.length / LEVELS_PER_PAGE);

    // ── 页面背景（统一暖米色渐变）──
    const bg = this.createGraphics(this.menuView, 'Bg');
    this.drawPageBackground(bg);

    // === 顶部标题栏（渐变 + 层次感）===
    const titleBarH = 100;
    const titleBar = this.createGraphics(this.menuView, 'TitleBar');
    this.drawTitleBarGradient(titleBar, titleBarH);

    // 标题栏底部装饰条（3px 深色，DESIGN.md 规范）
    const titleBarAccent = this.createGraphics(this.menuView, 'TitleBarAccent');
    titleBarAccent.fillColor = DT.brandPrimaryDark;
    titleBarAccent.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - titleBarH - 3, DESIGN_WIDTH, 3);
    titleBarAccent.fill();
    // 装饰条下方 2px 阴影
    titleBarAccent.fillColor = new Color(0, 0, 0, 25);
    titleBarAccent.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - titleBarH - 5, DESIGN_WIDTH, 2);
    titleBarAccent.fill();

    // 主标题 - 更具设计感
    const titleNode = new Node('Title');
    titleNode.setParent(this.menuView);
    titleNode.layer = UI_2D_LAYER;
    const titleUT = titleNode.addComponent(UITransform);
    titleUT.setContentSize(500, 60);
    titleNode.setPosition(0, DESIGN_HEIGHT / 2 - 42, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '万能修复大师';
    titleLabel.fontSize = 36;
    titleLabel.color = new Color(255, 255, 255, 255);
    titleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    titleLabel.verticalAlign = VerticalTextAlignment.CENTER;
    titleLabel.overflow = Overflow.SHRINK_CONTENT;

    // 副标题
    const subNode = new Node('Sub');
    subNode.setParent(this.menuView);
    subNode.layer = UI_2D_LAYER;
    const subUT = subNode.addComponent(UITransform);
    subUT.setContentSize(400, 30);
    subNode.setPosition(0, DESIGN_HEIGHT / 2 - 74, 0);
    const subLabel = subNode.addComponent(Label);
    subLabel.string = 'Repair Master';
    subLabel.fontSize = Tokens.fontSize.sm;
    subLabel.color = DT.brandPrimaryLight;
    subLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    subLabel.verticalAlign = VerticalTextAlignment.CENTER;
    subLabel.overflow = Overflow.SHRINK_CONTENT;

    // === 功能按钮栏（与标题栏底部保持 space-4=16px 间距）===
    // 标题栏底部 Y = DESIGN_HEIGHT/2 - 100 - 5 = DESIGN_HEIGHT/2 - 105
    // 功能按钮顶部 = 标题栏底 - space-4 = DESIGN_HEIGHT/2 - 105 - 16 = DESIGN_HEIGHT/2 - 121
    // 按钮高度 80，中心 = DESIGN_HEIGHT/2 - 121 - 40 = DESIGN_HEIGHT/2 - 161
    const funcBtnY = DESIGN_HEIGHT / 2 - 161;
    const funcBtnSpacing = 160;
    const funcBtns: { icon: IconName; text: string; onClick: () => void }[] = [
      { icon: 'settings', text: '设置', onClick: () => this.showSettings() },
      { icon: 'gift', text: '签到', onClick: () => this.showDailySignIn() },
      { icon: 'trophy', text: '成就', onClick: () => this.achievementPanel?.toggle() },
      { icon: 'book', text: '图鉴', onClick: () => this.showCollection() },
    ];
    funcBtns.forEach((btn, i) => {
      const x = -((funcBtns.length - 1) * funcBtnSpacing) / 2 + i * funcBtnSpacing;
      this.createMenuFuncButton(this.menuView, btn.icon, btn.text, x, funcBtnY, btn.onClick);
    });

    // 星数 + 代币显示（胶囊背景）
    // 功能按钮底部 Y = funcBtnY - 40 = DESIGN_HEIGHT/2 - 201
    // 统计栏与功能按钮间距 space-3=12px → statY 中心 = DESIGN_HEIGHT/2 - 201 - 12 - 22 = DESIGN_HEIGHT/2 - 235
    const statY = DESIGN_HEIGHT / 2 - 235;
    const statBg = this.createGraphics(this.menuView, 'StatBg');
    statBg.fillColor = new Color(0, 0, 0, 18);
    statBg.roundRect(-160, statY - 22, 320, 44, 22);
    statBg.fill();

    const starsLabel = this.createLabel(this.menuView, 'Stars', `★ ${progress.totalStars}`, 28, DT.textGoldDark);
    starsLabel.node.setPosition(-70, statY, 0);

    // 分隔线
    const divider = this.createGraphics(this.menuView, 'StatDivider');
    divider.fillColor = new Color(0, 0, 0, 30);
    divider.rect(-1, statY - 14, 2, 28);
    divider.fill();

    const coinsLabel = this.createLabel(this.menuView, 'Coins', `💰 ${progress.coins}`, 24, new Color(190, 155, 35));
    coinsLabel.node.setPosition(70, statY, 0);

    // === 模式入口按钮（带底部阴影，使用 semantic 语义色）===
    // 统计栏底部 Y = statY - 22 = DESIGN_HEIGHT/2 - 257
    // 模式按钮与统计栏间距 space-3=12px → modeY 中心 = DESIGN_HEIGHT/2 - 257 - 12 - 25 = DESIGN_HEIGHT/2 - 294
    const modeY = DESIGN_HEIGHT / 2 - 294;
    const modeBtnW = 200;
    const modeBtnH = 50;
    // 每日挑战
    const todayStr = getTodayStr();
    const dailyDone = isDailyChallengeCompleted(progress.dailyChallenges, todayStr);
    // 按钮底部阴影
    const modeShadow = this.createGraphics(this.menuView, 'ModeShadow');
    modeShadow.fillColor = new Color(0, 0, 0, 20);
    modeShadow.roundRect(-modeBtnW * 1.6, modeY - modeBtnH / 2 - 4, modeBtnW * 3.2, modeBtnH + 4, DT.radiusXl);
    modeShadow.fill();

    // 模式按钮：图标 + 文字（矢量图标替代 emoji）
    const dailyBtn = this.createIconTextButton(
      this.menuView, 'DailyBtn',
      dailyDone ? 'check' : 'bolt',
      '每日挑战', modeBtnW, modeBtnH, () => this.showDailyChallenge(),
    );
    dailyBtn.setPosition(-215, modeY, 0);
    const dailyGfx = dailyBtn.getComponent(Graphics);
    if (dailyGfx) {
      dailyGfx.fillColor = dailyDone ? C.text.secondary : C.semantic.warning;
      dailyGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      dailyGfx.fill();
    }

    const endlessBtn = this.createIconTextButton(
      this.menuView, 'EndlessBtn', 'infinity', '无尽模式', modeBtnW, modeBtnH, () => this.showEndlessMode(),
    );
    endlessBtn.setPosition(0, modeY, 0);
    const endlessGfx = endlessBtn.getComponent(Graphics);
    if (endlessGfx) {
      endlessGfx.fillColor = C.semantic.special;
      endlessGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      endlessGfx.fill();
    }

    const shopBtn = this.createIconTextButton(
      this.menuView, 'ShopBtn', 'shop', '商店', modeBtnW, modeBtnH, () => this.showShop(),
    );
    shopBtn.setPosition(215, modeY, 0);
    const shopGfx = shopBtn.getComponent(Graphics);
    if (shopGfx) {
      shopGfx.fillColor = C.semantic.info;
      shopGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      shopGfx.fill();
    }

    // 模式按钮区域下方分隔线
    const sectionDivider = this.createGraphics(this.menuView, 'SectionDivider');
    sectionDivider.fillColor = withAlpha(C.text.primary, 15);
    sectionDivider.rect(-DESIGN_WIDTH / 2 + 30, modeY - modeBtnH / 2 - 12, DESIGN_WIDTH - 60, 1);
    sectionDivider.fill();

    // === 关卡卡片（当前页） ===
    const pageStart = this.menuPage * LEVELS_PER_PAGE;
    const pageEnd = Math.min(pageStart + LEVELS_PER_PAGE, visibleLevels.length);
    const pageLevels = visibleLevels.slice(pageStart, pageEnd);

    // 当前章节（取本页首关的 chapter）
    const chapter = pageLevels.length > 0 ? pageLevels[0].chapter : this.menuPage + 1;
    const chapterName = CHAPTER_NAMES[chapter] ?? `第 ${chapter} 章`;
    const chapterStars = pageLevels.reduce((sum, l) => sum + (progress.highestStarsByLevel[l.id] ?? 0), 0);
    const chapterMaxStars = pageLevels.length * 5;

    // === 章节标题条（宽度收窄至 ±250，避开左侧竖线 x=-251）===
    const headerGfx = this.createGraphics(this.menuView, 'ChapterHeader');
    headerGfx.fillColor = withAlpha(C.brand.primary, 22);
    headerGfx.roundRect(-250, chapterHeaderY - 28, 500, 56, Tokens.radius.md);
    headerGfx.fill();
    headerGfx.fillColor = C.brand.primary;
    headerGfx.roundRect(-250, chapterHeaderY - 28, 6, 56, 3);
    headerGfx.fill();
    const chapterTitle = this.createLabel(this.menuView, 'ChapterTitle', `第${chapter}章 · ${chapterName}`, Tokens.fontSize.lg, C.text.primary);
    chapterTitle.node.setPosition(-10, chapterHeaderY + 7, 0);
    chapterTitle.horizontalAlign = HorizontalTextAlignment.LEFT;
    chapterTitle.node.getComponent(UITransform)!.setContentSize(300, 40);
    const chapterStarLabel = this.createLabel(this.menuView, 'ChapterStars', `★ ${chapterStars}/${chapterMaxStars}`, Tokens.fontSize.sm, C.brand.accentDark);
    chapterStarLabel.node.setPosition(195, chapterHeaderY - 13, 0);
    chapterStarLabel.horizontalAlign = HorizontalTextAlignment.RIGHT;
    chapterStarLabel.node.getComponent(UITransform)!.setContentSize(110, 30);

    // === 旅程竖线（贯穿所有站点）===
    const firstCardY = journeyStartY;
    const lastCardY = journeyStartY - (pageLevels.length - 1) * (journeyCardH + journeyGap);
    const pathGfx = this.createGraphics(this.menuView, 'JourneyPath');
    pathGfx.strokeColor = withAlpha(C.brand.primary, 70);
    pathGfx.lineWidth = 3;
    pathGfx.moveTo(journeyPathX, firstCardY + journeyCardH / 2);
    pathGfx.lineTo(journeyPathX, lastCardY - journeyCardH / 2);
    pathGfx.stroke();

    pageLevels.forEach((level, pageIndex) => {
      const globalIndex = pageStart + pageIndex;
      const unlocked = isLevelUnlocked(progress, level);
      const bestStars = progress.highestStarsByLevel[level.id] ?? 0;
      const y = journeyStartY - pageIndex * (journeyCardH + journeyGap);

      // 站点圆点（独立节点，位于竖线路径上）
      this.createJourneyStation(this.menuView, unlocked, journeyPathX, y);

      const card = this.createJourneyCard(this.menuView, level, globalIndex, unlocked, bestStars, journeyCardW, journeyCardH);
      card.setPosition(journeyCardCenterX, y, 0);

      if (unlocked) {
        card.on(Node.EventType.TOUCH_END, () => {
          this.currentLevelIndex = levelConfigs.indexOf(level);
          this.showPlay();
        });
      }
    });

    // === 翻页导航（DESIGN.md: 220×64px, radius=32, text-xl=40pt）===
    const pageNavY = -DESIGN_HEIGHT / 2 + 100;
    const pageLabel = this.createLabel(this.menuView, 'PageLabel', `${this.menuPage + 1} / ${totalPages}`, 40, DT.textMuted);
    pageLabel.node.setPosition(0, pageNavY + 4, 0);

    if (this.menuPage > 0) {
      const prevBtn = this.createButton(this.menuView, 'PrevBtn', '← 上一页', 220, 64, () => {
        this.animatePageTransition('right');
      });
      prevBtn.setPosition(-170, pageNavY, 0);
      const prevGfx = prevBtn.getComponent(Graphics);
      if (prevGfx) {
        prevGfx.fillColor = DT.neutral700;
        prevGfx.roundRect(-110, -32, 220, 64, DT.radiusNav);
        prevGfx.fill();
      }
    }

    if (this.menuPage < totalPages - 1) {
      const nextBtn = this.createButton(this.menuView, 'NextBtn', '下一页 →', 220, 64, () => {
        this.animatePageTransition('left');
      });
      nextBtn.setPosition(170, pageNavY, 0);
      const nextGfx = nextBtn.getComponent(Graphics);
      if (nextGfx) {
        nextGfx.fillColor = DT.brandPrimary;
        nextGfx.roundRect(-110, -32, 220, 64, DT.radiusNav);
        nextGfx.fill();
      }
    }

    // 隐藏关卡第21关 - 仅在解锁后在最后一页显示
    const level21 = levelConfigs.find((l) => l.id === 'level.21')!;
    const level21Unlocked = isLevelUnlocked(progress, level21);

    if (level21Unlocked) {
      const level21Index = levelConfigs.indexOf(level21);
      const level21BestStars = progress.highestStarsByLevel[level21.id] ?? 0;
      // 在最后一页底部显示
      const secretCard = this.createSecretLevelCard(
        this.menuView,
        level21,
        level21Index,
        level21Unlocked,
        level21BestStars,
      );
      secretCard.setPosition(0, -DESIGN_HEIGHT / 2 + 180, 0);

      secretCard.on(Node.EventType.TOUCH_END, () => {
        this.currentLevelIndex = level21Index;
        this.showPlay();
      });
    }

    // === 成就面板（最后构建，确保渲染在所有关卡卡片之上）===
    if (!this.achievementPanel) {
      this.achievementPanel = new AchievementPanel(this.achievementSystem);
    }
    this.achievementPanel.build(this.menuView, DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE);
  }

  /**
   * 章节旅程站点卡：横向长条卡片。左侧站点圆点由 createJourneyStation 单独绘制，
   * 避免与卡片 Graphics 同节点重复 addComponent 导致返回 null。
   * 未解锁态灰化；已通关 3★ 以上显示金色描边。
   */
  private createJourneyCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
    cardW: number,
    cardH: number,
  ): Node {
    const card = new Node(`Journey_${index + 1}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    card.addComponent(UITransform).setContentSize(cardW, cardH);
    const gfx = card.addComponent(Graphics);
    const hw = cardW / 2;
    const hh = cardH / 2;

    if (unlocked) {
      // 近白卡片 + 品牌色微投影
      gfx.fillColor = Tokens.color.shadow.soft;
      gfx.roundRect(-hw + 3, -hh - 4, cardW - 6, cardH, Tokens.radius.lg);
      gfx.fill();
      gfx.fillColor = C.surface.card;
      gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
      gfx.fill();
      // 左侧主题色竖条
      const themeColor = C.theme.dots[level.theme] ?? C.brand.primary;
      gfx.fillColor = themeColor;
      gfx.roundRect(-hw, -hh + 12, 6, cardH - 24, 3);
      gfx.fill();
    } else {
      // 未解锁：凹陷灰底
      gfx.fillColor = C.surface.sunken;
      gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
      gfx.fill();
    }

    // 描边：通关 3★+ 金色，其余品牌色细边
    gfx.strokeColor = unlocked && bestStars >= 3 ? C.brand.accent : withAlpha(C.brand.primary, 45);
    gfx.lineWidth = unlocked && bestStars >= 3 ? 2.5 : 1;
    gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
    gfx.stroke();

    // 关卡序号
    const numLabel = this.createLabel(card, 'Num', `${index + 1}`, Tokens.fontSize.xl, unlocked ? C.brand.primaryDark : C.text.muted);
    numLabel.node.setPosition(-hw + 48, 0, 0);

    // 关卡名 + 主题标签
    const title = level.scenarioName ?? level.title;
    const nameLabel = this.createLabel(card, 'Name', title, Tokens.fontSize.md, unlocked ? C.text.primary : C.text.muted);
    nameLabel.node.setPosition(-hw + 150, 16, 0);
    nameLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    nameLabel.node.getComponent(UITransform)!.setContentSize(230, 40);

    const themeLabel = this.createLabel(card, 'Theme', THEME_LABELS[level.theme] ?? level.theme, Tokens.fontSize.xs, unlocked ? C.text.secondary : C.text.muted);
    themeLabel.node.setPosition(-hw + 150, -20, 0);
    themeLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    themeLabel.node.getComponent(UITransform)!.setContentSize(230, 30);

    // 星级（右侧）
    if (unlocked) {
      const starStr = '★'.repeat(bestStars) + '☆'.repeat(Math.max(0, 5 - bestStars));
      const starLabel = this.createLabel(card, 'Stars', starStr, Tokens.fontSize.base, C.brand.accent);
      starLabel.node.setPosition(hw - 80, 0, 0);
    } else {
      // 锁图标 + 未解锁
      const lockLabel = this.createLabel(card, 'Lock', '锁', Tokens.fontSize.base, C.text.muted);
      lockLabel.node.setPosition(hw - 80, 0, 0);
    }

    return card;
  }

  /**
   * 旅程站点圆点：独立节点，绘制在卡片左侧的竖线路径上。
   * 已通关为实心品牌色 + 白色内芯，未通关为浅色描边空心。
   */
  private createJourneyStation(parent: Node, unlocked: boolean, x: number, y: number): Node {
    const node = new Node('JourneyStation');
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    node.addComponent(UITransform).setContentSize(28, 28);
    node.setPosition(x, y, 0);

    const gfx = node.addComponent(Graphics);
    if (unlocked) {
      gfx.fillColor = C.brand.primary;
      gfx.circle(0, 0, 11);
      gfx.fill();
      gfx.fillColor = C.surface.card;
      gfx.circle(0, 0, 4.5);
      gfx.fill();
    } else {
      gfx.fillColor = C.surface.page;
      gfx.circle(0, 0, 9);
      gfx.fill();
      gfx.strokeColor = C.text.muted;
      gfx.lineWidth = 2;
      gfx.circle(0, 0, 9);
      gfx.stroke();
    }
    return node;
  }

  private createLevelCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
    cardW: number = 300,
    cardH: number = 220,
  ): Node {
    const card = new Node(`Level_${index + 1}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(cardW, cardH);

    const gfx = card.addComponent(Graphics);
    const halfW = cardW / 2;
    const halfH = cardH / 2;

    if (unlocked) {
      // 渐变色背景（用 8 条色带模拟更细腻渐变）
      const grads = THEME_CARD_GRADIENTS[level.theme];
      const topCol = grads ? grads[0] : new Color(220, 220, 220);
      const botCol = grads ? grads[1] : new Color(180, 180, 180);
      const bandCount = 8;
      const bandH = cardH / bandCount;
      for (let i = 0; i < bandCount; i++) {
        const t = i / (bandCount - 1);
        const r = Math.round(topCol.r + (botCol.r - topCol.r) * t);
        const g = Math.round(topCol.g + (botCol.g - topCol.g) * t);
        const b = Math.round(topCol.b + (botCol.b - topCol.b) * t);
        gfx.fillColor = new Color(r, g, b, 255);
        const y = halfH - (i + 1) * bandH;
        gfx.rect(-halfW, y, cardW, bandH + 1);
        gfx.fill();
      }

      // 主题小图标（上半区居中，放大）
      this.drawThemeIcon(gfx, level.theme, 0, 35, cardW * 0.35);

      // 装饰性角落光晕
      gfx.fillColor = new Color(255, 255, 255, 30);
      gfx.circle(-halfW + 12, halfH - 12, 15);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 20);
      gfx.circle(halfW - 12, halfH - 12, 12);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 15);
      gfx.circle(-halfW + 12, -halfH + 12, 10);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 12);
      gfx.circle(halfW - 12, -halfH + 12, 8);
      gfx.fill();

      // 底部文字区域暗色遮罩（更柔和）
      gfx.fillColor = new Color(0, 0, 0, 30);
      gfx.roundRect(-halfW, -halfH, cardW, cardH * 0.50, DT.radiusLg);
      gfx.fill();
      // 中间过渡遮罩
      gfx.fillColor = new Color(0, 0, 0, 12);
      gfx.roundRect(-halfW, -halfH + cardH * 0.50, cardW, cardH * 0.20, 0);
      gfx.fill();
    } else {
      // 未解锁：优雅灰色背景
      const bandCount = 8;
      const bandH = cardH / bandCount;
      for (let i = 0; i < bandCount; i++) {
        const t = i / (bandCount - 1);
        const gray = Math.round(130 + (150 - 130) * t);
        gfx.fillColor = new Color(gray, gray, gray);
        const y = halfH - (i + 1) * bandH;
        gfx.rect(-halfW, y, cardW, bandH + 1);
        gfx.fill();
      }
      // 半透明遮罩
      gfx.fillColor = new Color(0, 0, 0, 50);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();
    }

    // 卡片圆角边框
    gfx.strokeColor = new Color(255, 255, 255, 120);
    gfx.lineWidth = 2;
    gfx.roundRect(-halfW, -halfH, cardW, cardH, DT.radiusLg);
    gfx.stroke();

    // 已通关卡片：金色边框 + 闪光星 + 光泽效果
    if (unlocked && bestStars >= 3) {
      gfx.strokeColor = new Color(255, 215, 0, 200);
      gfx.lineWidth = 3;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();
      // 闪光星
      gfx.fillColor = new Color(255, 215, 0, 120);
      gfx.circle(halfW - 20, halfH - 20, 10);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 200);
      gfx.circle(halfW - 20, halfH - 20, 5);
      gfx.fill();
      // 光泽效果 - 顶部斜线
      gfx.fillColor = new Color(255, 255, 255, 18);
      gfx.roundRect(-halfW + 10, halfH - cardH * 0.3, cardW * 0.4, 12, 6);
      gfx.fill();
    }

    // 3星以上额外光泽
    if (unlocked && bestStars >= 5) {
      gfx.fillColor = new Color(255, 255, 255, 12);
      gfx.roundRect(-halfW + 5, halfH - 15, cardW - 10, 6, 3);
      gfx.fill();
    }

    if (!unlocked) {
      // 未解锁卡片：矢量锁图标 + 数字提示 + 解锁条件
      const lockIcon = new Node('LockIcon');
      lockIcon.setParent(card);
      lockIcon.layer = UI_2D_LAYER;
      lockIcon.addComponent(UITransform).setContentSize(44, 44);
      lockIcon.setPosition(0, 25, 0);
      const lockGfx = lockIcon.addComponent(Graphics);
      lockGfx.fillColor = withAlpha(C.text.onBrand, 200);
      lockGfx.strokeColor = withAlpha(C.text.onBrand, 200);
      lockGfx.lineWidth = 2.6;
      drawIcon(lockGfx, 'lock', 0, 0, 38);

      const levelNum = this.createLabel(card, 'Num', `第${index + 1}关`, 30, withAlpha(C.text.onBrand, 180));
      levelNum.node.setPosition(0, -25, 0);

      const reqLabel = this.createLabel(card, 'Req', '未解锁', 22, withAlpha(C.text.onBrand, 150));
      reqLabel.node.setPosition(0, -halfH + 35, 0);

      // 难度提示
      const diffDots = '⬤'.repeat(level.difficultyRating) + '○'.repeat(Math.max(0, 10 - level.difficultyRating));
      const diffLabel = this.createLabel(card, 'Diff', diffDots, 14, new Color(200, 200, 200, 100));
      diffLabel.node.setPosition(0, halfH - 28, 0);

      // 点击显示解锁详情
      card.on(Node.EventType.TOUCH_END, () => {
        this.showLockInfoPopup(level);
      });
    } else {
      // 已解锁卡片：优化布局
      // 难度星级（左上角）
      const diffDots = '⬤'.repeat(Math.min(level.difficultyRating, 5)) + '○'.repeat(Math.max(0, 5 - level.difficultyRating));
      const diffLabel = this.createLabel(card, 'Diff', diffDots, 14, new Color(255, 255, 255, 150));
      diffLabel.node.setPosition(-halfW + 35, halfH - 18, 0);

      // 关卡编号 — 大字（略偏上）
      const levelNum = this.createLabel(card, 'Num', `${index + 1}`, 56, new Color(255, 255, 255, 200));
      levelNum.node.setPosition(0, -5, 0);

      // 场景名称 — 编号下方
      const themeLabel = this.createLabel(card, 'Theme', level.scenarioName ?? THEME_LABELS[level.theme] ?? level.theme, 24, new Color(255, 255, 255, 230));
      themeLabel.node.setPosition(0, -halfH + 42, 0);

      // 星星显示
      const starsStr = '★'.repeat(bestStars) + '☆'.repeat(5 - bestStars);
      const starsLabel = this.createLabel(card, 'Stars', starsStr, 26, new Color(255, 220, 100));
      starsLabel.node.setPosition(0, -halfH + 72, 0);

      if (bestStars === 0) {
        const playLabel = this.createLabel(card, 'Play', '▶ 开始', 28, new Color(255, 255, 255, 200));
        playLabel.node.setPosition(0, halfH - 32, 0);
      }
      
      // 通关时间记录
      const progress = this.context.loadProgress();
      const levelResult = progress.completedLevels[level.id];
      if (levelResult) {
        const timeLabelText = `${levelResult.elapsedSeconds}s`;
        const timeLabel = this.createLabel(card, 'Time', timeLabelText, 18, new Color(255, 255, 255, 120));
        timeLabel.node.setPosition(halfW - 35, -halfH + 22, 0);
      }
    }

    // 新机制提示（高亮徽章）
    if (level.newMechanic) {
      const newBadge = new Node('NewBadge');
      newBadge.setParent(card);
      newBadge.layer = UI_2D_LAYER;
      const badgeUT = newBadge.addComponent(UITransform);
      badgeUT.setContentSize(70, 28);
      newBadge.setPosition(halfW - 35, halfH - 15, 0);
      const badgeGfx = newBadge.addComponent(Graphics);
      badgeGfx.fillColor = new Color(255, 200, 0, 200);
      badgeGfx.roundRect(-35, -14, 70, 28, 14);
      badgeGfx.fill();
      const badgeLabel = newBadge.addComponent(Label);
      badgeLabel.string = 'NEW';
      badgeLabel.fontSize = 16;
      badgeLabel.color = new Color(40, 40, 40);
      badgeLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
      badgeLabel.verticalAlign = VerticalTextAlignment.CENTER;
    }

    return card;
  }

  /**
   * 在卡片上绘制主题小图标（纯 Graphics API） - 优化版
   */
  private drawThemeIcon(gfx: Graphics, theme: string, cx: number, cy: number, size: number): void {
    const s = size * 0.5;

    // 主题徽章底座：柔和阴影 → 主题色圆盘 → 顶部高光，赋予图标层次与主题辨识度
    const badgeR = s * 1.05;
    // 底部阴影盘（下移 2px，深色半透明）
    gfx.fillColor = new Color(0, 0, 0, 28);
    gfx.circle(cx, cy - 2, badgeR);
    gfx.fill();
    // 主题色圆盘
    const base = THEME_COLORS[theme] ?? new Color(200, 200, 200);
    gfx.fillColor = new Color(base.r, base.g, base.b, 210);
    gfx.circle(cx, cy, badgeR);
    gfx.fill();
    // 圆盘描边（提亮，勾勒边界）
    gfx.strokeColor = new Color(255, 255, 255, 90);
    gfx.lineWidth = 1.5;
    gfx.circle(cx, cy, badgeR);
    gfx.stroke();
    // 顶部高光（用扁平圆角矩形模拟，位于圆盘上半部）
    gfx.fillColor = new Color(255, 255, 255, 55);
    gfx.roundRect(cx - badgeR * 0.5, cy + badgeR * 0.35, badgeR, badgeR * 0.28, badgeR * 0.14);
    gfx.fill();

    // 原有图标线条（白色半透明）绘制在徽章之上
    gfx.fillColor = new Color(255, 255, 255, 100);
    gfx.strokeColor = new Color(255, 255, 255, 140);
    gfx.lineWidth = 2.5;

    switch (theme) {
      case 'wall': {
        // 砖墙 + 刷子组合
        // 砖块纹理
        gfx.fillColor = new Color(255, 255, 255, 60);
        gfx.rect(cx - s * 0.5, cy - s * 0.5, s * 1.0, s * 1.0);
        gfx.fill();
        // 砖缝
        gfx.strokeColor = new Color(255, 255, 255, 100);
        gfx.lineWidth = 1;
        gfx.moveTo(cx - s * 0.5, cy);
        gfx.lineTo(cx + s * 0.5, cy);
        gfx.stroke();
        gfx.moveTo(cx, cy - s * 0.5);
        gfx.lineTo(cx, cy + s * 0.5);
        gfx.stroke();
        // 刷子
        gfx.fillColor = new Color(255, 255, 255, 180);
        gfx.roundRect(cx - s * 0.25, cy - s * 0.7, s * 0.5, s * 1.0, 3);
        gfx.fill();
        gfx.fillColor = new Color(255, 255, 255, 120);
        gfx.roundRect(cx - s * 0.12, cy + s * 0.3, s * 0.24, s * 0.5, 2);
        gfx.fill();
        break;
      }
      case 'sticker': {
        // 贴纸图标 - 可爱的撕纸边缘
        gfx.fillColor = new Color(255, 255, 255, 100);
        const corners = [
          {x: cx - s * 0.5, y: cy - s * 0.5},
          {x: cx + s * 0.5, y: cy - s * 0.5},
          {x: cx + s * 0.5, y: cy + s * 0.3},
          {x: cx, y: cy + s * 0.6},  // 撕起的角
          {x: cx - s * 0.5, y: cy + s * 0.3}
        ];
        gfx.moveTo(corners[0].x, corners[0].y);
        for (let i = 1; i < corners.length; i++) {
          gfx.lineTo(corners[i].x, corners[i].y);
        }
        gfx.close();
        gfx.fill();
        // 撕起的角阴影
        gfx.fillColor = new Color(0, 0, 0, 30);
        gfx.moveTo(cx - s * 0.15, cy + s * 0.2);
        gfx.lineTo(cx + s * 0.15, cy + s * 0.2);
        gfx.lineTo(cx, cy + s * 0.5);
        gfx.close();
        gfx.fill();
        // 小星星装饰
        gfx.fillColor = new Color(255, 255, 100, 180);
        for (let i = 0; i < 3; i++) {
          const x = cx + (i - 1) * s * 0.3;
          const y = cy - s * 0.15;
          this.drawStar(gfx, x, y, s * 0.12);
        }
        break;
      }
      case 'hole': {
        // 墙洞图标 - 圆形洞口 + 碎屑
        // 洞口
        gfx.fillColor = new Color(40, 35, 30, 180);
        gfx.circle(cx, cy, s * 0.55);
        gfx.fill();
        // 洞口边缘光
        gfx.strokeColor = new Color(255, 255, 255, 80);
        gfx.lineWidth = 2;
        gfx.circle(cx, cy, s * 0.55);
        gfx.stroke();
        // 碎屑颗粒
        gfx.fillColor = new Color(255, 255, 255, 100);
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2 + Math.PI / 12;
          const px = cx + Math.cos(angle) * s * 0.45;
          const py = cy + Math.sin(angle) * s * 0.45;
          gfx.rect(px - 2, py - 2, 4, 4);
          gfx.fill();
        }
        // 修补工具 - 刮刀
        gfx.fillColor = new Color(200, 200, 220, 180);
        gfx.roundRect(cx - s * 0.7, cy - s * 0.7, s * 0.4, s * 0.7, 2);
        gfx.fill();
        gfx.fillColor = new Color(150, 150, 180, 180);
        gfx.roundRect(cx - s * 0.6, cy - s * 0.1, s * 0.2, s * 0.5, 1);
        gfx.fill();
        break;
      }
      case 'floor': {
        // 木板图标
        for (let i = 0; i < 3; i++) {
          const y = cy - s * 0.35 + i * s * 0.35;
          gfx.roundRect(cx - s * 0.5, y, s, s * 0.28, 3);
          gfx.fill();
          gfx.stroke();
        }
        break;
      }
      case 'furniture': {
        // 椅子/沙发图标
        gfx.roundRect(cx - s * 0.45, cy - s * 0.15, s * 0.9, s * 0.4, 6);
        gfx.fill();
        gfx.stroke();
        gfx.roundRect(cx - s * 0.45, cy - s * 0.45, s * 0.9, s * 0.3, 6);
        gfx.fill();
        gfx.stroke();
        break;
      }
      case 'phone': {
        // 手机图标
        gfx.roundRect(cx - s * 0.25, cy - s * 0.5, s * 0.5, s, 6);
        gfx.fill();
        gfx.stroke();
        // 屏幕
        gfx.fillColor = new Color(255, 255, 255, 40);
        gfx.roundRect(cx - s * 0.18, cy - s * 0.35, s * 0.36, s * 0.6, 3);
        gfx.fill();
        // Home 键
        gfx.fillColor = new Color(255, 255, 255, 80);
        gfx.circle(cx, cy + s * 0.38, s * 0.06);
        gfx.fill();
        break;
      }
    }
  }

  /** 隐藏关卡卡片 —— 带迷雾、闪烁特效 */
  private createSecretLevelCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
  ): Node {
    const cardW = 280;
    const cardH = 200;
    const card = new Node(`Level_${index + 1}_Secret`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(cardW, cardH);

    const gfx = card.addComponent(Graphics);
    const halfW = cardW / 2;
    const halfH = cardH / 2;

    if (unlocked) {
      // 金色流光边框 + 炫光背景
      gfx.fillColor = new Color(20, 20, 40, 255);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();

      gfx.strokeColor = withAlpha(C.brand.accent, 220);
      gfx.lineWidth = 4;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();

      const secretNum = this.createLabel(card, 'Num', '???', 56, C.brand.accent);
      secretNum.node.setPosition(0, 20, 0);

      const titleLabel = this.createLabel(card, 'Title', level.title, 28, C.text.gold);
      titleLabel.node.setPosition(0, -30, 0);

      const epicLabel = this.createLabel(card, 'Epic', '传说关卡', 26, C.brand.accent);
      epicLabel.node.setPosition(0, -60, 0);

      if (bestStars > 0) {
        const starsStr = '★'.repeat(bestStars) + '☆'.repeat(5 - bestStars);
        const starsLabel = this.createLabel(card, 'Stars', starsStr, 28, C.text.gold);
        starsLabel.node.setPosition(0, halfH - 35, 0);
      } else {
        // 星光图标 + 挑战提示
        const goIcon = new Node('SecretGoIcon');
        goIcon.setParent(card);
        goIcon.layer = UI_2D_LAYER;
        goIcon.addComponent(UITransform).setContentSize(28, 28);
        goIcon.setPosition(-48, halfH - 35, 0);
        const goIconGfx = goIcon.addComponent(Graphics);
        goIconGfx.fillColor = C.brand.accent;
        goIconGfx.strokeColor = C.brand.accent;
        goIconGfx.lineWidth = 2;
        drawIcon(goIconGfx, 'sparkle', 0, 0, 24);

        const goLabel = this.createLabel(card, 'Go', '点击挑战', 28, C.brand.accent);
        goLabel.node.setPosition(24, halfH - 35, 0);
      }
    } else {
      // 迷雾/锁状态
      gfx.fillColor = new Color(40, 40, 60, 255);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();

      gfx.strokeColor = new Color(100, 100, 140, 200);
      gfx.lineWidth = 3;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();

      const lockIcon = this.createLabel(card, 'Lock', '🌫️', 50, new Color(150, 150, 200));
      lockIcon.node.setPosition(0, 10, 0);

      const secretLabel = this.createLabel(card, 'Secret', '???', 40, new Color(200, 200, 240));
      secretLabel.node.setPosition(0, -30, 0);

      const condLabel = this.createLabel(
        card,
        'Condition',
        '通关第20关解锁',
        24,
        new Color(180, 180, 220),
      );
      condLabel.node.setPosition(0, halfH - 30, 0);
    }

    return card;
  }

  /**
   * 关卡选择页左右滑动翻页动画
   */
  private animatePageTransition(direction: 'left' | 'right'): void {
    const currentCards = this.menuView.children.filter(c => c.name.startsWith('Level_') || c.name === 'SecretLevel');
    const targetX = direction === 'left' ? -DESIGN_WIDTH : DESIGN_WIDTH;

    // 当前卡片滑出
    currentCards.forEach((card, i) => {
      tween(card)
        .delay(i * 0.03)
        .to(0.25, { position: new Vec3(card.position.x + targetX, card.position.y, 0) }, { easing: 'sineIn' })
        .start();
    });

    // 翻页 + 重建
    this.scheduleOnce(() => {
      this.menuPage += direction === 'left' ? 1 : -1;
      this.safeDestroyAllChildren(this.menuView);
      this.buildMenuUI();

      // 新卡片从反方向滑入
      // 仅卡片参与滑入动画；站点圆点（JourneyStation）保持静止
      const newCards = this.menuView.children.filter(c => /^Journey_\d+$/.test(c.name) || c.name.startsWith('Level_') || c.name === 'SecretLevel');
      newCards.forEach((card, i) => {
        const finalX = card.position.x;
        card.setPosition(card.position.x - targetX, card.position.y, 0);
        tween(card)
          .delay(i * 0.03)
          .to(0.25, { position: new Vec3(finalX, card.position.y, 0) }, { easing: 'sineOut' })
          .start();
      });
    }, 0.3);
  }

  /**
   * 显示解锁信息弹窗 — 点击未解锁卡片时弹出
   */
  private showLockInfoPopup(level: LevelConfig): void {
    if (this.lockInfoPopup) {
      const old = this.lockInfoPopup;
      this.lockInfoPopup = null;
      this.clearTouchListenersRecursive(old);
      this.scheduleOnce(() => old.destroy());
    }

    const popup = new Node('LockInfoPopup');
    popup.setParent(this.menuView);
    popup.layer = UI_2D_LAYER;
    const popupUT = popup.addComponent(UITransform);
    popupUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    popup.setPosition(0, 0, 0);

    const overlay = popup.addComponent(Graphics);
    overlay.fillColor = new Color(0, 0, 0, 160);
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 面板
    const panelW = 440;
    const panelH = 280;

    const panel = this.createGraphics(popup, 'Panel');
    panel.fillColor = withAlpha(C.text.primary, 255);
    panel.roundRect(-panelW / 2, -panelH / 2, panelW, panelH, 20);
    panel.fill();

    // 标题 + 锁图标
    const lockIcon = new Node('PopupLockIcon');
    lockIcon.setParent(popup);
    lockIcon.layer = UI_2D_LAYER;
    lockIcon.addComponent(UITransform).setContentSize(32, 32);
    lockIcon.setPosition(-72, panelH / 2 - 40, 0);
    const lockIconGfx = lockIcon.addComponent(Graphics);
    lockIconGfx.fillColor = C.brand.accent;
    lockIconGfx.strokeColor = C.brand.accent;
    lockIconGfx.lineWidth = 2.4;
    drawIcon(lockIconGfx, 'lock', 0, 0, 28);

    const titleLabel = this.createLabel(popup, 'Title', '未解锁', 36, C.text.onBrand);
    titleLabel.node.setPosition(22, panelH / 2 - 40, 0);

    // 解锁条件 — 分多行显示
    const reqText = getUnlockDescription(level);
    const lines = this.splitUnlockText(reqText);
    const lineGap = 38;
    const startY = 10 + (lines.length - 1) * lineGap / 2;

    lines.forEach((line, i) => {
      const lineLabel = this.createLabel(popup, `ReqLine${i}`, line, 28, new Color(200, 220, 255));
      lineLabel.node.setPosition(0, startY - i * lineGap, 0);
    });

    // 关闭按钮
    const closeBtn = this.createButton(popup, 'CloseBtn', '知道了', 160, 44, () => {
      this.clearTouchListenersRecursive(popup);
      this.lockInfoPopup = null;
      this.scheduleOnce(() => popup.destroy());
    });
    closeBtn.setPosition(0, -panelH / 2 + 35, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = withAlpha(C.text.secondary, 255);
      closeGfx.roundRect(-80, -22, 160, 44, 22);
      closeGfx.fill();
    }

    this.lockInfoPopup = popup;
  }

  /**
   * 拆分解锁文字为多行（按逗号、句号、顿号拆分）
   */
  private splitUnlockText(text: string): string[] {
    // 如果有"，"或"、"，按标点拆分成短句
    const parts = text.split(/[,、，]/);
    if (parts.length <= 1) return [text];

    // 将最后一段（通常是"均≥X★"）合并到前一段
    const result: string[] = [];
    let current = '';
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (current.length + trimmed.length < 14) {
        current += (current ? '、' : '') + trimmed;
      } else {
        result.push(current);
        current = trimmed;
      }
    }
    if (current) result.push(current);

    return result.length > 0 ? result : [text];
  }

  // ── 每日签到 ──────────────────────────────────────────────────

  private loadDailyData(): DailySignData {
    try {
      const raw = localStorage.getItem(DAILY_SIGN_KEY);
      return raw ? JSON.parse(raw) : { lastSignDate: '', streak: 0, totalRewards: [] };
    } catch { return { lastSignDate: '', streak: 0, totalRewards: [] }; }
  }

  private saveDailyData(data: DailySignData): void {
    try { localStorage.setItem(DAILY_SIGN_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  }

  private showDailySignIn(): void {
    const data = this.loadDailyData();
    const today = new Date().toISOString().split('T')[0];
    const canSign = data.lastSignDate !== today;

    const popup = new Node('DailySignIn');
    popup.layer = UI_2D_LAYER;
    const popupUT = popup.addComponent(UITransform);
    popupUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    popup.setPosition(0, 0, 0);
    popup.setParent(this.menuView);

    // 半透明遮罩（暖色调）
    const overlay = popup.addComponent(Graphics);
    overlay.fillColor = new Color(40, 35, 25, 200);
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 面板（统一暖米色渐变）
    const panelW = 620;
    const panelH = 400;
    const panelNode = new Node('Panel');
    panelNode.layer = UI_2D_LAYER;
    panelNode.setParent(popup);
    const panelUT = panelNode.addComponent(UITransform);
    panelUT.setContentSize(panelW, panelH);
    panelNode.setPosition(0, 0, 0);
    const panelGfx = panelNode.addComponent(Graphics);
    this.drawWarmPanelBackground(panelGfx, panelW, panelH, 20);

    // 标题
    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(panelNode);
    const titleUT = titleNode.addComponent(UITransform);
    titleUT.setContentSize(500, 60);
    titleNode.setPosition(0, panelH / 2 - 45, 0);
    const titleLbl = titleNode.addComponent(Label);
    titleLbl.string = `🎁 每日签到 (${data.streak}/7)`;
    titleLbl.fontSize = 36;
    titleLbl.color = new Color(160, 130, 20);
    titleLbl.horizontalAlign = HorizontalTextAlignment.CENTER;

    // 7天格子
    const slotSize = 70;
    const slotGap = 12;
    const totalWidth = 7 * slotSize + 6 * slotGap;
    const startX = -totalWidth / 2 + slotSize / 2;
    const slotY = 20;

    for (let i = 0; i < 7; i++) {
      const dayNode = new Node(`Day${i + 1}`);
      dayNode.layer = UI_2D_LAYER;
      dayNode.setParent(panelNode);
      const dayUT = dayNode.addComponent(UITransform);
      dayUT.setContentSize(slotSize, slotSize);
      dayNode.setPosition(startX + i * (slotSize + slotGap), slotY, 0);

      const dayGfx = dayNode.addComponent(Graphics);
      const signed = i < data.streak;
      const isToday = canSign && i === data.streak;
      if (signed) {
        dayGfx.fillColor = withAlpha(C.brand.primary, 200);
      } else if (isToday) {
        dayGfx.fillColor = new Color(255, 215, 0, 60);
        dayGfx.strokeColor = new Color(255, 215, 0, 200);
        dayGfx.lineWidth = 2;
      } else {
        dayGfx.fillColor = new Color(0, 0, 0, 18);
      }
      dayGfx.roundRect(-slotSize / 2, -slotSize / 2, slotSize, slotSize, 12);
      dayGfx.fill();
      if (isToday) dayGfx.stroke();

      const dayLblNode = new Node('DayLabel');
      dayLblNode.layer = UI_2D_LAYER;
      dayLblNode.setParent(dayNode);
      const dayLblUT = dayLblNode.addComponent(UITransform);
      dayLblUT.setContentSize(slotSize - 10, 20);
      dayLblNode.setPosition(0, 12, 0);
      const dayLbl = dayLblNode.addComponent(Label);
      dayLbl.string = `Day ${i + 1}`;
      dayLbl.fontSize = 16;
      dayLbl.color = signed ? Color.WHITE : new Color(120, 115, 105);
      dayLbl.horizontalAlign = HorizontalTextAlignment.CENTER;

      const rwdLblNode = new Node('RwdLabel');
      rwdLblNode.layer = UI_2D_LAYER;
      rwdLblNode.setParent(dayNode);
      const rwdLblUT = rwdLblNode.addComponent(UITransform);
      rwdLblUT.setContentSize(slotSize - 10, 18);
      rwdLblNode.setPosition(0, -14, 0);
      if (signed) {
        // 已签到：矢量对勾图标
        const checkGfx = rwdLblNode.addComponent(Graphics);
        checkGfx.fillColor = C.brand.primaryLight;
        checkGfx.strokeColor = C.brand.primaryLight;
        checkGfx.lineWidth = 2.6;
        drawIcon(checkGfx, 'check', 0, 0, 22);
      } else {
        const rwdLbl = rwdLblNode.addComponent(Label);
        rwdLbl.string = DAILY_REWARDS[i];
        rwdLbl.fontSize = 14;
        rwdLbl.color = withAlpha(C.text.primary, 150);
        rwdLbl.horizontalAlign = HorizontalTextAlignment.CENTER;
      }
    }

    // 签到按钮
    if (canSign) {
      const signBtn = new Node('SignBtn');
      signBtn.layer = UI_2D_LAYER;
      signBtn.setParent(panelNode);
      const signBtnUT = signBtn.addComponent(UITransform);
      signBtnUT.setContentSize(240, 50);
      signBtn.setPosition(0, -panelH / 2 + 55, 0);
      const signBtnGfx = signBtn.addComponent(Graphics);
      signBtnGfx.fillColor = C.brand.primary;
      signBtnGfx.roundRect(-120, -25, 240, 50, 25);
      signBtnGfx.fill();
      const signBtnLbl = this.createLabel(signBtn, 'Label', '签到领奖', 26, Color.WHITE);
      signBtnLbl.node.setPosition(0, 0, 0);

      signBtn.on(Node.EventType.TOUCH_END, () => {
        data.lastSignDate = today;
        data.streak = Math.min(data.streak + 1, 7);
        data.totalRewards.push(DAILY_REWARDS[data.streak - 1]);
        this.saveDailyData(data);
        // 替换显示
        this.clearTouchListenersRecursive(popup);
        this.scheduleOnce(() => popup.destroy());
        this.showDailySignIn();
      });
    }

    // 关闭按钮
    const closeBtn = new Node('CloseBtn');
    closeBtn.layer = UI_2D_LAYER;
    closeBtn.setParent(panelNode);
    const closeBtnUT = closeBtn.addComponent(UITransform);
    closeBtnUT.setContentSize(240, 50);
    closeBtn.setPosition(0, -panelH / 2 + 55, 0);
    const closeBtnGfx = closeBtn.addComponent(Graphics);
    closeBtnGfx.fillColor = withAlpha(C.text.secondary, 255);
    closeBtnGfx.roundRect(-120, -25, 240, 50, 25);
    closeBtnGfx.fill();
    const closeLbl = this.createLabel(closeBtn, 'Label', '关闭', 26, new Color(200, 200, 200));
    closeLbl.node.setPosition(0, 0, 0);
    if (canSign) {
      closeBtn.setPosition(0, -panelH / 2 + 110, 0);
    }

    closeBtn.on(Node.EventType.TOUCH_END, () => {
      this.clearTouchListenersRecursive(popup);
      this.scheduleOnce(() => popup.destroy());
    });

    // 遮罩点击关闭
    popup.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      const uiPos = e.getUILocation();
      if (uiPos.x < -panelW / 2 || uiPos.x > panelW / 2 || uiPos.y < -panelH / 2 || uiPos.y > panelH / 2) {
        this.clearTouchListenersRecursive(popup);
        this.scheduleOnce(() => popup.destroy());
      }
    });
  }

  // ==================== Play View ====================

  private showPlay(): void {
    this.state = GameState.Playing;
    this._finishing = false;
    this.hideAllViews();
    // 先销毁后激活：playView 当前处于非激活状态时清理旧子节点，
    // 确保触摸监听器被同步移除，避免处理器残留导致 _sort 访问 null camera 崩溃
    this.safeDestroyAllChildren(this.playView);
    // 销毁后重置对已销毁子节点的引用，避免 stale 引用导致 Color.copy(null) 崩溃
    this.pulseChargeNode = null;
    this.pulseChargeGraphics = null;
    this.crossFadeView(this.getCurrentView(), this.playView, 0.35);
    this.buildPlayUI();
    // 确保成就解锁通知在游戏中可见
    this.achievementPanel?.setToastParent(this.playView);

    const level = levelConfigs[this.currentLevelIndex];
    this.startTime = Date.now();
    this.mistakes = 0;
    this.longestCombo = 0;
    this.currentCombo = 0;
    this.comboBonusAccumulator.reset();
    this.overtimeUsed = 0;
    this._lastComboFlash = 0;
    this.lastCoverageMilestone = 0;
    this.doubledStars = false;
    this.undoStack = [];
    this.undoCount = 0;

    this.context.analytics.track('level_start', {
      level_id: level.id,
      chapter: level.chapter,
      theme: level.theme,
    });

    // 叙事系统：触发 level_start 叙事节点
    this.triggerNarrative({ type: 'level_start', levelId: level.chapter });

    const availableTools = toolConfigs.filter((t) => {
      const progress = this.context.loadProgress();
      return progress.totalStars >= t.unlockStars;
    });

    if (availableTools.length === 0) {
      availableTools.push(toolConfigs[0]);
    }

    this.selectedToolIndex = 0;

    const boardNode = new Node('ScratchBoard');
    boardNode.setParent(this.playView);
    boardNode.layer = UI_2D_LAYER;
    const boardUT = boardNode.addComponent(UITransform);
    boardUT.setContentSize(BOARD_SIZE, BOARD_SIZE);
    boardNode.setPosition(0, -30, 0);

    this.scratchBoard = boardNode.addComponent(ScratchBoard);
    this.scratchBoard.setup(
      level,
      availableTools,
      availableTools[0],
      BOARD_SIZE,
      {
        onCoverageUpdate: (coverage) => this.onCoverageUpdate(coverage),
        onToolUse: (toolType, isCorrect) => this.onToolUse(toolType, isCorrect),
        onMistake: () => this.onMistake(),
        onZoneMistake: (zoneId) => this.onZoneMistake(zoneId),
        onCombo: (combo) => this.onCombo(combo),
        onScreenShake: (intensity, duration) => this.shakeNode(this.playView, intensity, duration),
        onAbilityActivate: (abilityType, label, posX, posY) => this.showAbilityEffect(abilityType, label, posX, posY),
        onPulseChargeUpdate: (charge) => this.updatePulseChargeIndicator(charge),
      },
      this.context,
      this.themeTextures.get(level.theme) ?? null,
      this.achievementTracker,
    );

    this.updateToolButtons();

    // 清理旧的特效节点（避免重复创建）
    if (this.comboEffectsNode) {
      this.comboEffectsNode.destroy();
      this.comboEffectsNode = null;
    }
    if (this.celebrationEffectsNode) {
      this.celebrationEffectsNode.destroy();
      this.celebrationEffectsNode = null;
    }

    // 初始化连击特效
    this.comboEffectsNode = new Node('ComboEffects');
    this.comboEffectsNode.setParent(this.playView);
    this.comboEffectsNode.layer = UI_2D_LAYER;
    this.comboEffectsGraphics = this.comboEffectsNode.addComponent(Graphics);
    this.comboEffects = new ComboEffects();
    this.comboEffects.setGraphics(this.comboEffectsGraphics);
    // 传递主题给 ComboEffects（连击颜色梯度主题化）
    const currentLevel = levelConfigs[this.currentLevelIndex];
    this.comboEffects.setTheme(currentLevel.theme);

    // 初始化庆祝特效
    this.celebrationEffectsNode = new Node('CelebrationEffects');
    this.celebrationEffectsNode.setParent(this.playView);
    this.celebrationEffectsNode.layer = UI_2D_LAYER;
    this.celebrationEffectsGraphics = this.celebrationEffectsNode.addComponent(Graphics);
    this.celebrationEffects = new CelebrationEffects();
    this.celebrationEffects.setGraphics(this.celebrationEffectsGraphics);
    // 传递主题给 CelebrationEffects（烟花颜色主题化）
    this.celebrationEffects.setTheme(currentLevel.theme);

    // 叙事气泡节点（在游戏画面上层显示对话）
    const storyNode = new Node('StoryBubble');
    storyNode.setParent(this.playView);
    storyNode.layer = UI_2D_LAYER;
    const storyUT = storyNode.addComponent(UITransform);
    storyUT.setContentSize(DESIGN_WIDTH, 200);
    storyNode.setPosition(0, DESIGN_HEIGHT / 2 - 100, 0);
    this.storyBubble = storyNode.addComponent(StoryBubble);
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
    this.storyBubble.label = storyLabelComp;
    storyNode.active = false;

    // 伙伴系统UI：显示当前工具伙伴
    {
      const toolConfig = toolConfigs[this.selectedToolIndex];
      console.log('[GameApp] selectedToolIndex:', this.selectedToolIndex, 'toolConfig:', toolConfig?.id, 'companions size:', this.companions.size);
      const toolId = toolConfig.id;
      const companion = this.companions.get(toolId);
      console.log('[GameApp] companion:', companion);
      if (companion) {
        const companionNode = new Node('CompanionUI');
        companionNode.setParent(this.playView);
        companionNode.layer = UI_2D_LAYER;
        companionNode.setPosition(DESIGN_WIDTH / 2 - 60, DESIGN_HEIGHT / 2 - 280, 0);
        const companionUT = companionNode.addComponent(UITransform);
        companionUT.setContentSize(120, 120);
        console.log('[GameApp] CompanionUI class:', typeof CompanionUI, CompanionUI);
        try {
          // 优先尝试字符串方式（通用类名）
          this.companionUI = companionNode.addComponent('CompanionUI');
          console.log('[GameApp] this.companionUI after addComponent (string):', this.companionUI);
        } catch (e) {
          console.error('[GameApp] addComponent(CompanionUI) error with string:', e);
        }
        if (!this.companionUI) {
          // 备用尝试类方式
          try {
            this.companionUI = companionNode.addComponent(CompanionUI);
            console.log('[GameApp] this.companionUI after addComponent (class):', this.companionUI);
          } catch (e) {
            console.error('[GameApp] addComponent(CompanionUI) error with class:', e);
          }
        }
        if (this.companionUI) {
          this.companionUI.init(toolId, companion);
          this.companionUI.node.active = true;
          console.log('[GameApp] CompanionUI created successfully:', companion.getConfig().name);
        } else {
          console.error('[GameApp] addComponent(CompanionUI) returned null/undefined!');
          // 最后尝试直接生成实例（仅限测试诊断）
          this.companionUI = companionNode.addComponent('UITransform') as any;
          console.log('[GameApp] Fallback: created UITransform only');
        }
      } else {
        console.log('[GameApp] No companion found for toolId:', toolId, 'Map keys:', [...this.companions.keys()]);
      }
    }

    // 新手引导：第1关首次进入时
    if (this.currentLevelIndex === 0 && !this.tutorialShown) {
      this.tutorialShown = true;
      this.showTutorial();
      return;
    }

    // 非新手引导：开局倒计时
    this.startCountdown();
  }

  /**
   * 开局 "3-2-1-GO!" 倒计时遮罩
   */
  private startCountdown(): void {
    const overlay = new Node('CountdownOverlay');
    overlay.setParent(this.playView);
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
    label.overflow = Overflow.SHRINK_CONTENT;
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
      this.scheduleOnce(() => {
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
          this.shakeNode(this.playView, 4, 0.2);
          this.context.vibrate(30);
          this.scheduleOnce(() => {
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

  private showTutorial(): void {
    this.tutorialStep = 0;
    this.showTutorialStep();
  }

  private showTutorialStep(): void {
    if (this.tutorialOverlay) {
      this.tutorialOverlay.destroy();
    }

    // 引导遮罩只覆盖游戏板区域(600×600)，不覆盖顶部栏和工具栏
    const tutorialW = BOARD_SIZE;
    const tutorialH = BOARD_SIZE;

    const overlay = new Node('Tutorial');
    overlay.setParent(this.playView);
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

    const step = steps[this.tutorialStep];
    if (!step) {
      this.clearTouchListenersRecursive(overlay);
      this.scheduleOnce(() => overlay.destroy());
      return;
    }

    if (step.highlight) {
      const handIcon = this.createLabel(overlay, 'Hand', '👆', 64, new Color(255, 255, 255));
      handIcon.node.setPosition(0, -50, 0);
    }

    if (step.targetArea === 'coverage') {
      const arrow = this.createLabel(overlay, 'Arrow', '↑', 48, new Color(255, 200, 100));
      arrow.node.setPosition(0, tutorialH / 2 - 100, 0);
    }

    if (step.targetArea === 'tools') {
      const arrow = this.createLabel(overlay, 'Arrow', '↓', 48, new Color(255, 200, 100));
      arrow.node.setPosition(0, -tutorialH / 2 + 100, 0);
    }

    const titleLabel = this.createLabel(overlay, 'Title', step.title, 42, new Color(255, 255, 255));
    titleLabel.node.setPosition(0, step.y, 0);
    titleLabel.node.getComponent(UITransform).setContentSize(tutorialW - 40, 0);
    titleLabel.getComponent(Label).overflow = Overflow.CLAMP;

    const descLabel = this.createLabel(overlay, 'Desc', step.desc, 30, new Color(220, 220, 220));
    descLabel.node.setPosition(0, step.y - 55, 0);
    descLabel.node.getComponent(UITransform).setContentSize(tutorialW - 40, 0);
    descLabel.getComponent(Label).overflow = Overflow.CLAMP;

    const stepIndicator = this.createLabel(
      overlay,
      'Step',
      `${this.tutorialStep + 1} / ${steps.length}`,
      24,
      new Color(160, 160, 160),
    );
    stepIndicator.node.setPosition(0, -tutorialH / 2 + 70, 0);

    if (this.tutorialStep < steps.length - 1) {
      const nextLabel = this.createLabel(overlay, 'Next', '点击继续 →', 32, C.brand.primary);
      nextLabel.node.setPosition(0, -tutorialH / 2 + 35, 0);
    } else {
      const startLabel = this.createLabel(overlay, 'Start', '点击开始！', 36, C.brand.primary);
      startLabel.node.setPosition(0, -tutorialH / 2 + 35, 0);
    }

    this.tutorialOverlay = overlay;

    overlay.on(Node.EventType.TOUCH_END, () => {
      if (this.tutorialStep < steps.length - 1) {
        this.tutorialStep++;
        // 延迟到下一帧推进教程步骤，避免在 TOUCH_END 事件分发中
        // 销毁带触摸监听器的 overlay 节点导致指针处理器残留
        this.scheduleOnce(() => this.showTutorialStep());
      } else {
        // 同样的原因：不在 TOUCH_END 回调中直接 destroy
        const toDestroy = overlay;
        toDestroy.off(Node.EventType.TOUCH_END); // 先移除监听器
        this.tutorialOverlay = null;
        this.scheduleOnce(() => toDestroy.destroy());
      }
    });
  }

  private buildPlayUI(): void {
    const level = levelConfigs[this.currentLevelIndex];

    // 背景渐变 - 更丰富的层次感
    const bg = this.createGraphics(this.playView, 'Bg');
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
    const topBar = this.createGraphics(this.playView, 'TopBar');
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
    titleNode.setParent(this.playView);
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
    titleLabel.overflow = Overflow.SHRINK_CONTENT;

    // 计时器 - 更精致的胶囊样式
    const timerBg = this.createGraphics(this.playView, 'TimerBg');
    timerBg.fillColor = new Color(0, 0, 0, 150);
    timerBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 245, 135, 46, 23);
    timerBg.fill();
    // 计时器边框
    timerBg.strokeColor = new Color(255, 220, 100, 80);
    timerBg.lineWidth = 1;
    timerBg.roundRect(-DESIGN_WIDTH / 2 + 18, DESIGN_HEIGHT / 2 - 245, 135, 46, 23);
    timerBg.stroke();
    
    this.timerLabel = this.createLabel(this.playView, 'Timer', '0:00', 38, new Color(255, 220, 100));
    this.timerLabel.node.setPosition(-DESIGN_WIDTH / 2 + 85, DESIGN_HEIGHT / 2 - 222, 0);

    // 连击 - 更突出
    const comboNode = new Node('Combo');
    comboNode.setParent(this.playView);
    comboNode.layer = UI_2D_LAYER;
    const comboUT = comboNode.addComponent(UITransform);
    comboUT.setContentSize(150, 40);
    comboNode.setPosition(40, DESIGN_HEIGHT / 2 - 222, 0);
    this.comboLabel = comboNode.addComponent(Label);
    this.comboLabel.string = '';
    this.comboLabel.fontSize = 32;
    this.comboLabel.color = new Color(100, 255, 150);
    this.comboLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.comboLabel.verticalAlign = VerticalTextAlignment.CENTER;
    this.comboLabel.overflow = Overflow.SHRINK_CONTENT;

    // 暂停按钮 - 更精致
    const pauseBtn = this.createIconButton(this.playView, 'PauseBtn', '⏸', DESIGN_WIDTH / 2 - 55, DESIGN_HEIGHT / 2 - 222, () => this.showPause());

    // === 覆盖率进度条 - 更具层次感 ===
    const progressBarBg = this.createGraphics(this.playView, 'ProgressBg');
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

    this.coverageBar = this.createGraphics(this.playView, 'ProgressBar');
    this.coverageLabel = this.createLabel(this.playView, 'CoverageLabel', '0%', 16, new Color(255, 255, 255));
    this.coverageLabel.node.setPosition(-DESIGN_WIDTH / 2 + 310, DESIGN_HEIGHT / 2 - 311, 0);

    // === 连击进度条 - 更精致 ===
    const comboBarBg = this.createGraphics(this.playView, 'ComboBarBg');
    comboBarBg.fillColor = new Color(50, 58, 65);
    comboBarBg.roundRect(80, DESIGN_HEIGHT / 2 - 318, 225, 10, 5);
    comboBarBg.fill();
    // 进度条边框
    comboBarBg.strokeColor = new Color(255, 255, 255, 40);
    comboBarBg.lineWidth = 1;
    comboBarBg.roundRect(80, DESIGN_HEIGHT / 2 - 318, 225, 10, 5);
    comboBarBg.stroke();
    this.comboProgressBar = this.createGraphics(this.playView, 'ComboBar');
    this.comboProgressLabel = this.createLabel(this.playView, 'ComboBarLabel', '', 14, new Color(200, 220, 255));
    this.comboProgressLabel.node.setPosition(192, DESIGN_HEIGHT / 2 - 301, 0);

    // === 游戏板 ===

    // 机制提示 - 更美观的提示样式
    if (level.themeRule?.mechanicHint) {
      const hintBg = this.createGraphics(this.playView, 'HintBg');
      hintBg.fillColor = withAlpha(C.text.primary, 180);
      hintBg.roundRect(-250, DESIGN_HEIGHT / 2 - 375, 500, 32, 16);
      hintBg.fill();
      const hintLabel = this.createLabel(
        this.playView,
        'MechanicHint',
        `💡 ${level.themeRule.mechanicHint}`,
        16,
        new Color(200, 180, 100),
      );
      hintLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 359, 0);
    }

    // 阶段指示器 - 更美观的指示器
    if (level.stages && level.stages.length > 1) {
      const stageBg = this.createGraphics(this.playView, 'StageBg');
      stageBg.fillColor = withAlpha(C.text.primary, 180);
      stageBg.roundRect(DESIGN_WIDTH / 2 - 115, DESIGN_HEIGHT / 2 - 375, 100, 32, 16);
      stageBg.fill();
      const stageLabel = this.createLabel(
        this.playView,
        'StageHint',
        `阶段 1/${level.stages.length}`,
        14,
        new Color(100, 200, 255),
      );
      stageLabel.node.setPosition(DESIGN_WIDTH / 2 - 65, DESIGN_HEIGHT / 2 - 359, 0);
    }

    // === 底部操作区 ===
    // 撤销按钮 - 更精致
    this.undoButton = this.createButton(this.playView, 'UndoBtn', `↩ 撤销 (${this.MAX_UNDOS})`, 110, 40, () => this.performUndo());
    this.undoButton.setPosition(-200, -DESIGN_HEIGHT / 2 + 40, 0);
    const undoGfx = this.undoButton.getComponent(Graphics);
    if (undoGfx) {
      undoGfx.fillColor = new Color(80, 85, 95);
      undoGfx.roundRect(-55, -20, 110, 40, 20);
      undoGfx.fill();
      undoGfx.strokeColor = new Color(255, 255, 255, 60);
      undoGfx.lineWidth = 1;
      undoGfx.roundRect(-55, -20, 110, 40, 20);
      undoGfx.stroke();
    }

    // 完成按钮 - 更具吸引力
    const finishBtn = this.createButton(this.playView, 'FinishBtn', '完成修复', 160, 44,
      () => { this.scheduleOnce(() => this.finishLevel()); });
    finishBtn.setPosition(0, -DESIGN_HEIGHT / 2 + 40, 0);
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

  private buildToolbar(): void {
    const level = levelConfigs[this.currentLevelIndex];
    const progress = this.context.loadProgress();
    const availableTools = toolConfigs.filter((t) => progress.totalStars >= t.unlockStars);

    const toolbarBg = this.createGraphics(this.playView, 'ToolbarBg');
    toolbarBg.fillColor = withAlpha(C.text.primary, 255);
    toolbarBg.roundRect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, 220, 20);
    toolbarBg.fill();

    const toolbarLabel = this.createLabel(this.playView, 'ToolbarLabel', '工具', 28, new Color(200, 210, 220));
    toolbarLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 150, 0);

    this.toolButtons = [];
    this.toolbarBtnSize = 130;
    const btnSize = this.toolbarBtnSize;
    const gap = 16;
    const totalW = availableTools.length * btnSize + (availableTools.length - 1) * gap;
    const startX = -totalW / 2 + btnSize / 2;

    availableTools.forEach((tool, index) => {
      const isAllowed = level.allowedTools.includes(tool.type);
      const isSelected = index === this.selectedToolIndex;
      const btn = new Node(`Tool_${tool.type}`);
      btn.setParent(this.playView);
      btn.layer = UI_2D_LAYER;
      const ut = btn.addComponent(UITransform);
      ut.setContentSize(btnSize, btnSize + 30);
      btn.setPosition(startX + index * (btnSize + gap), -DESIGN_HEIGHT / 2 + 60, 0);

      const gfx = btn.addComponent(Graphics);

      // 选中时画发光边框
      if (isSelected) {
        gfx.strokeColor = withAlpha(C.brand.primary, 120);
        gfx.lineWidth = 4;
        gfx.roundRect(-btnSize / 2 - 4, -(btnSize + 30) / 2 - 4, btnSize + 8, btnSize + 38, 18);
        gfx.stroke();
        gfx.strokeColor = withAlpha(C.brand.primary, 255);
        gfx.lineWidth = 2;
        gfx.roundRect(-btnSize / 2 - 1, -(btnSize + 30) / 2 - 1, btnSize + 2, btnSize + 32, 15);
        gfx.stroke();
      }

      gfx.fillColor = isSelected
        ? C.brand.primary
        : withAlpha(C.text.secondary, 255);
      gfx.roundRect(-btnSize / 2, -(btnSize + 30) / 2, btnSize, btnSize + 30, 14);
      gfx.fill();

      if (!isAllowed) {
        gfx.fillColor = withAlpha(C.semantic.danger, 60);
        gfx.roundRect(-btnSize / 2, -(btnSize + 30) / 2, btnSize, btnSize + 30, 14);
        gfx.fill();
      }

      // 矢量工具图标（替代 emoji，跨平台渲染一致）
      const toolIcon = TOOL_ICONS[tool.type];
      if (toolIcon) {
        gfx.fillColor = C.text.onBrand;
        gfx.strokeColor = C.text.onBrand;
        gfx.lineWidth = 2.4;
        drawIcon(gfx, toolIcon, 0, 28, 46);
      }

      const nameLabel = this.createLabel(btn, 'Name', tool.displayName, 20, C.text.onBrand);
      nameLabel.node.setPosition(0, -8, 0);

      // 显示工具特殊能力标签 — 让玩家直观看到每个工具的独特之处
      const abilityColor = tool.specialAbility === 'precision' ? C.brand.accent :
                          tool.specialAbility === 'comboMaster' ? withAlpha(C.semantic.info, 220) :
                          tool.specialAbility === 'pulse' ? C.brand.primaryLight :
                          withAlpha(C.brand.coral, 220);
      const abilityLabel = this.createLabel(btn, 'Ability', `✦${tool.abilityLabel}`, 16, abilityColor);
      abilityLabel.node.setPosition(0, -32, 0);

      btn.on(Node.EventType.TOUCH_END, () => {
        // 切换前如果连击≥3，显示"连击已保存"提示
        if (this.currentCombo >= 3) {
          this.showToolSwitchComboSaved();
        }
        this.selectedToolIndex = index;
        this.scratchBoard?.switchTool(tool);
        this.updateToolButtons();
      });

      this.toolButtons.push(btn);
    });
  }

  private updateToolButtons(): void {
    const progress = this.context.loadProgress();
    const availableTools = toolConfigs.filter((t) => progress.totalStars >= t.unlockStars);
    const btnSize = this.toolbarBtnSize;

    this.toolButtons.forEach((btn, index) => {
      const gfx = btn.getComponent(Graphics);
      if (!gfx) return;

      const isSelected = index === this.selectedToolIndex;

      gfx.clear();

      // 选中时画发光边框（双层：外圈+内圈）
      if (isSelected) {
        gfx.strokeColor = withAlpha(C.brand.primary, 120);
        gfx.lineWidth = 4;
        gfx.roundRect(-btnSize / 2 - 4, -btnSize / 2 - 4, btnSize + 8, btnSize + 8, 18);
        gfx.stroke();
        gfx.strokeColor = withAlpha(C.brand.primary, 255);
        gfx.lineWidth = 2;
        gfx.roundRect(-btnSize / 2 - 1, -btnSize / 2 - 1, btnSize + 2, btnSize + 2, 15);
        gfx.stroke();
      }

      gfx.fillColor = isSelected
        ? C.brand.primary
        : withAlpha(C.text.secondary, 255);
      gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 14);
      gfx.fill();

      const level = levelConfigs[this.currentLevelIndex];
      const tool = availableTools[index];
      if (tool && !level.allowedTools.includes(tool.type)) {
        gfx.fillColor = new Color(255, 100, 100, 60);
        gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 14);
        gfx.fill();
      }
    });

    // 工具选中弹跳动画
    const selectedBtn = this.toolButtons[this.selectedToolIndex];
    if (selectedBtn) {
      selectedBtn.setScale(1, 1);
      tween(selectedBtn)
        .to(0.1, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'backOut' })
        .to(0.15, { scale: new Vec3(1, 1, 1) })
        .start();
    }
  }

  /** 阶段标签闪烁动画（波次推进感） */
  private flashStageLabel(level: LevelConfig): void {
    if (!level.stages || level.stages.length <= 1) return;
    const hintNode = this.playView.getChildByName('StageHint');
    if (!hintNode) return;
    hintNode.setScale(1, 1);
    tween(hintNode)
      .to(0.2, { scale: new Vec3(1.5, 1.5, 1) }, { easing: 'backOut' })
      .to(0.3, { scale: new Vec3(1, 1, 1) })
      .start();
  }

  private onCoverageUpdate(coverage: number): void {
    const level = levelConfigs[this.currentLevelIndex];
    const relativeProgress = Math.min(1, coverage / level.targetCoverage);
    const pctInt = Math.round(coverage * 100);
  
    // === 分段进度条渲染 ===
    if (this.coverageBar) {
      this.coverageBar.clear();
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
        this.coverageBar.fillColor = isComplete && relativeProgress >= 1.0 ? goldColor : segColors[seg];
        const rLeft = seg === 0 ? 10 : 0;
        const rRight = seg === 3 ? 10 : 0;
        this.coverageBar.roundRect(x, DESIGN_HEIGHT / 2 - 309, w, 14, Math.max(rLeft, rRight));
        this.coverageBar.fill();
      }
    }

    if (this.coverageLabel) {
      this.coverageLabel.string = `${pctInt}%`;
    }
  
    // === 覆盖率里程碑提示（增强版）===
    const milestonePct = Math.floor(coverage * 100);
    let shouldFlashStage = false;
    if (milestonePct >= 25 && this.lastCoverageMilestone < 25) {
      this.lastCoverageMilestone = 25;
      this.showMilestoneToast('💪 25% 完成！继续加油');
      this.shakeNode(this.playView, 2, 0.1);
      shouldFlashStage = true;
    } else if (milestonePct >= 50 && this.lastCoverageMilestone < 50) {
      this.lastCoverageMilestone = 50;
      this.showMilestoneToast('🔥 一半完成了！过半了！');
      this.shakeNode(this.playView, 3, 0.15);
      shouldFlashStage = true;
    } else if (milestonePct >= 75 && this.lastCoverageMilestone < 75) {
      this.lastCoverageMilestone = 75;
      this.showMilestoneToast('⚡ 75%！即将完成！');
      this.shakeNode(this.playView, 4, 0.15);
      shouldFlashStage = true;
    } else if (milestonePct >= 90 && this.lastCoverageMilestone < 90) {
      this.lastCoverageMilestone = 90;
      this.showMilestoneToast('🎯 90%！最后冲刺！');
      this.shakeNode(this.playView, 5, 0.2);
      // 90% 触发“最后冲刺”氛围：进度条标签变金色
      if (this.coverageLabel) {
        this.coverageLabel.color = withAlpha(C.brand.accent, 255);
      }
    }
  
    if (shouldFlashStage) {
      this.flashStageLabel(level);
    }
  
    // 叙事系统：覆盖率触发
    const chapter = levelConfigs[this.currentLevelIndex]?.chapter ?? 1;
    const pct = Math.round(coverage * 100);
    if (pct === 30 || pct === 60) {
      this.triggerNarrative({ type: 'coverage_reach', levelId: chapter, percent: pct });
    }

    // === 手动完成机制：100% 时显示”完成修复!”按钮，而非自动完成 ===
    const COVERAGE_EPSILON = 0.005;
    if (coverage >= level.targetCoverage - COVERAGE_EPSILON && this.state !== GameState.Result && !this._finishing) {
      // 检查是否已显示手动完成按钮
      const existingBtn = this.playView.getChildByName('ManualFinishBtn');
      if (!existingBtn) {
        this.showManualFinishButton();
      }
    }
  }

  // ── 叙事系统 ──────────────────────────────────────────────

  private triggerNarrative(trigger: import('../domain/narrative.ts').StoryTrigger): void {
    if (!this.narrativeEngine || !this.storyBubble) return;
    const beats = this.narrativeEngine.getTriggeredBeats(trigger);
    if (beats.length === 0) return;
    // 逐条显示（间隔 5 秒）
    beats.forEach((beat, i) => {
      this.scheduleOnce(() => {
        this.storyBubble?.show(beat.content.text, 4000);
        this.context.analytics.track('story_beat_viewed', { beatId: beat.id });
      }, i * 5);
    });
  }

  private saveSeenBeats(): void {
    if (!this.narrativeEngine) return;
    const progress = this.context.loadProgress();
    const seenIds = this.narrativeEngine.getSeenBeatIds();
    const updated = { ...progress, seenBeatIds: [...new Set([...progress.seenBeatIds, ...seenIds])] };
    this.context.saveProgress(updated);
  }

  private onToolUse(toolType: RepairToolType, isCorrect: boolean): void {
    this.context.analytics.track('tool_use', {
      tool: toolType,
      correct: isCorrect,
      level_id: levelConfigs[this.currentLevelIndex].id,
    });
    // 伙伴系统：记录每次刮除
    const toolId = toolConfigs[this.selectedToolIndex].id;
    const companion = this.companions.get(toolId);
    if (companion) {
      companion.recordStroke(isCorrect);
      this.companionUI?.onStroke(isCorrect);
      if (companion.checkSkillTrigger()) {
        this.context.analytics.track('companion_skill_triggered', { toolId, type: 'precision' });
      }
    }
  }

  private onMistake(): void {
    const wasCombo = this.currentCombo;
    this.mistakes++;
    this.currentCombo = 0;
    if (this.comboLabel) {
      this.comboLabel.string = '';
    }
    this.audio.playEffect('sfx-mistake', 0.5);

    // 错误震动反馈
    this.shakeNode(this.playView, 4, 0.12);

    // 红色闪烁反馈
    this.scratchBoard?.flashRed(0.15);

    // 连击断裂提示（仅 ≥3 连击时显示）
    if (wasCombo >= 3) {
      this.showComboBreakEffect();
    }

    // 连击断裂特效
    if (this.comboEffects) {
      this.comboEffects.onComboBreak();
    }
  }

  private onZoneMistake(zoneId: string): void {
    this.shakeNode(this.playView, 5, 0.2);
    this.scratchBoard?.flashRed(0.2);
    this.showZoneErrorFlash(zoneId);

    // 伙伴系统：buffer 技能触发（禁区点击时消耗充能）
    const toolId = toolConfigs[this.selectedToolIndex].id;
    const companion = this.companions.get(toolId);
    if (companion && companion.consumeBufferCharge()) {
      this.context.analytics.track('companion_skill_triggered', { toolId, type: 'buffer' });
    }
  }

  private showZoneErrorFlash(zoneId: string): void {
    // 简化版：仅显示浮动警告文字，无全屏红色闪烁
    const zone = levelConfigs[this.currentLevelIndex].zones?.find((z) => z.id === zoneId);
    const labelText = zone?.label ? `${zone.label}不能刮！` : '不能刮这里！';
    const warnLabel = this.createLabel(this.playView, 'ZoneWarn', labelText, 28, withAlpha(C.text.onBrand, 200));
    warnLabel.node.setPosition(0, 0, 0);

    // 0.3s 后移除文字
    this.scheduleOnce(() => {
      warnLabel.node.destroy();
    }, 0.3);
  }

  private comboFlashNode: Node | null = null;
  private comboFlashLabel: Label | null = null;

  /**
   * 覆盖率里程碑提示 — 纯文字，无背景遮罩
   */
  private showMilestoneToast(text: string): void {
    // 清理旧的toast
    this.playView.getChildByName('MilestoneToast')?.destroy();

    const toast = new Node('MilestoneToast');
    toast.setParent(this.playView);
    toast.layer = UI_2D_LAYER;
    const toastUT = toast.addComponent(UITransform);
    toastUT.setContentSize(DESIGN_WIDTH, 80);
    toast.setPosition(0, 0, 0);

    // 纯文字，无背景
    const label = this.createLabel(toast, 'ToastText', text, Tokens.fontSize.xxl, C.text.onBrand);
    label.node.setPosition(0, 0, 0);

    // 里程碑震动反馈
    this.shakeNode(this.playView, 2, 0.08);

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

    // 1.5秒后自动清理
    this.scheduleOnce(() => {
      toast.destroy();
    }, 1.5);
  }

  private onCombo(combo: number): void {
    this.currentCombo = combo;
    // 只更新最长连击记录，不做连击累加
    if (combo > this.longestCombo) {
      this.longestCombo = combo;
    }

    // 累计连击奖励积分（每次刮除基础分 10）
    this.comboBonusAccumulator.add(10, combo);

    // 伙伴系统：连击触发 spread 技能
    const toolId = toolConfigs[this.selectedToolIndex].id;
    const companion = this.companions.get(toolId);
    if (companion && companion.checkSpreadTrigger(combo)) {
      this.context.analytics.track('companion_skill_triggered', { toolId, type: 'spread', combo });
    }
    this.companionUI?.onComboReach(combo);

    // 更新连击进度条
    this.updateComboProgressBar(combo);

    // 连击特效
    if (this.comboEffects) {
      this.comboEffects.onComboUpdate(combo);
    }

    if (this.comboLabel) {
      if (combo >= 3) {
        const mult = getComboMultiplier(combo);
        this.comboLabel.string = mult > 1 ? `🔥 x${combo} (${mult}x)` : `🔥 x${combo}`;
        // 里程碑连击特效：统一使用 COMBO_MILESTONES，与 ComboEffects/comboRewards 保持一致
        if (COMBO_MILESTONES.includes(combo) && combo > (this._lastComboFlash || 0)) {
          this._lastComboFlash = combo;
          this.audio.playEffect('sfx-combo', 0.6);
          // 连击里程碑震动：级别越高震动越强
          const shakeIntensity = combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
          this.shakeNode(this.playView, shakeIntensity, 0.1);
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
        this.comboLabel.string = '';
        // 清空进度条
        this.updateComboProgressBar(0);
      }
      // combo 为 1 或 2 时保持当前显示不变，不闪烁
    }
  }

  /**
   * 更新连击进度条
   */
  private updateComboProgressBar(combo: number): void {
    if (!this.comboProgressBar) return;
    this.comboProgressBar.clear();

    if (combo < 3) {
      if (this.comboProgressLabel) this.comboProgressLabel.string = '';
      return;
    }

    const progress = getComboProgress(combo);

    // 根据连击等级着色
    const mult = getComboMultiplier(combo);
    const barColor = mult >= 5 ? new Color(255, 69, 0) :
                     mult >= 3 ? new Color(255, 140, 0) :
                     mult >= 2 ? new Color(255, 215, 0) :
                     new Color(100, 255, 150);

    this.comboProgressBar.fillColor = barColor;
    this.comboProgressBar.roundRect(80, DESIGN_HEIGHT / 2 - 309, 220 * Math.min(1, progress), 8, 4);
    this.comboProgressBar.fill();

    // 显示距离下一里程碑的进度
    const next = getNextMilestone(combo);
    if (next && this.comboProgressLabel) {
      this.comboProgressLabel.string = `距 x${next.nextMilestone} 还差 ${next.remaining}`;
    }
  }

  private _lastComboFlash = 0;

  /**
   * 连击特效：纯文字提示，无背景遮罩
   */
  private showComboFlash(combo: number): void {
    // 先清理旧的特效节点
    if (this.comboFlashNode) {
      this.comboFlashNode.destroy();
      this.comboFlashNode = null;
      this.comboFlashLabel = null;
    }

    const comboText = MILESTONE_LABELS[combo] ?? `${combo}连击！`;

    // 连击文字跟随最后刮除位置显示
    const pos = this.scratchBoard?.lastScratchPosition ?? { x: 0, y: 0 };
    this.comboFlashNode = new Node('ComboFlash');
    this.comboFlashNode.layer = UI_2D_LAYER;
    const flashUT = this.comboFlashNode.addComponent(UITransform);
    flashUT.setContentSize(DESIGN_WIDTH, 80);
    this.comboFlashNode.setPosition(pos.x, pos.y, 0);
    this.comboFlashNode.setParent(this.playView);

    this.comboFlashLabel = this.createLabel(this.comboFlashNode, 'ComboText', comboText, 48, new Color(255, 220, 80));
    this.comboFlashLabel.node.setPosition(0, 0, 0);

    // 1.2秒后自动清理
    this.scheduleOnce(() => {
      if (this.comboFlashNode) {
        this.comboFlashNode.destroy();
        this.comboFlashNode = null;
        this.comboFlashLabel = null;
      }
    }, 1.2);

    // 浮动上升文字（Juicy Text）
    this.showFloatingText(comboText, new Color(255, 220, 80), 0);
  }

  /**
   * 手动完成按钮：覆盖率100%时显示"完成修复!"大按钮，3秒未点击自动完成
   */
  private showManualFinishButton(): void {
    const btnNode = new Node('ManualFinishBtn');
    btnNode.setParent(this.playView);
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
    const label = this.createLabel(btnNode, 'FinishLabel', '✨ 完成修复! ✨', 44, new Color(255, 255, 255));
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
      this.finishLevel();
    });

    // 震动反馈
    this.context.vibrate(50);
    this.shakeNode(this.playView, 3, 0.15);

    // 3秒超时自动完成
    this.scheduleOnce(() => {
      if (this.playView.getChildByName('ManualFinishBtn')) {
        btnNode.destroy();
        this.finishLevel();
      }
    }, 3.0);
  }

  /**
   * 浮动文字效果：文字从指定位置放大→上升→淡出，提供"Juicy"视觉反馈
   */
  private showFloatingText(text: string, color: Color, fromY: number): void {
    const floater = new Node('FloatingText');
    floater.layer = UI_2D_LAYER;
    floater.setParent(this.playView);
    // 跟随最近的刮除位置（X 轴），Y 轴保持原参数
    const pos = this.scratchBoard?.lastScratchPosition ?? { x: 0, y: 0 };
    floater.setPosition(pos.x, Math.max(fromY, pos.y + 20), 0);

    const label = floater.addComponent(Label);
    label.string = text;
    label.fontSize = 52;
    label.color = color;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    label.verticalAlign = VerticalTextAlignment.CENTER;
    floater.addComponent(UITransform).setContentSize(400, 80);

    // 动画：放大→上升→淡出→销毁
    const origColor = color.clone();
    tween(floater)
      .to(0.15, { scale: new Vec3(1.3, 1.3, 1) }, { easing: 'backOut' })
      .to(0.6, {}, { easing: 'sineOut' })
      .start();
    tween(floater)
      .by(0.8, { position: new Vec3(0, 100, 0) })
      .start();

    // 淡出和销毁
    this.scheduleOnce(() => {
      const fadeObj = { alpha: 255 };
      tween(fadeObj)
        .to(0.3, { alpha: 0 }, {
          onUpdate: () => {
            label.color = new Color(origColor.r, origColor.g, origColor.b, Math.floor(fadeObj.alpha));
          },
        })
        .call(() => floater.destroy())
        .start();
    }, 0.5);
  }

  /** 脉冲充能进度指示器节点 */
  private pulseChargeNode: Node | null = null;
  private pulseChargeGraphics: Graphics | null = null;

  /** 创建脉冲充能进度指示器（在连击显示附近） */
  private ensurePulseChargeIndicator(): void {
    if (this.pulseChargeNode) return;
    this.pulseChargeNode = new Node('PulseCharge');
    this.pulseChargeNode.layer = UI_2D_LAYER;
    this.pulseChargeNode.setParent(this.playView);
    this.pulseChargeNode.setPosition(0, DESIGN_HEIGHT / 2 - 335, 0);
    this.pulseChargeGraphics = this.pulseChargeNode.addComponent(Graphics);
    this.pulseChargeNode.addComponent(UITransform).setContentSize(120, 12);
    this.pulseChargeNode.active = false;
  }

  /** 更新脉冲充能进度指示器 */
  private updatePulseChargeIndicator(charge: number): void {
    this.ensurePulseChargeIndicator();
    if (!this.pulseChargeGraphics || !this.pulseChargeNode) return;

    // 只有使用海绵时才显示
    const currentTool = this.scratchBoard?.currentTool;
    if (!currentTool || currentTool.specialAbility !== 'pulse') {
      this.pulseChargeNode.active = false;
      return;
    }

    this.pulseChargeNode.active = true;
    const gfx = this.pulseChargeGraphics;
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
    const labelNode = this.pulseChargeNode.getChildByName('PulseLabel');
    if (!labelNode) {
      const label = this.createLabel(this.pulseChargeNode, 'PulseLabel', '脉冲充能', 14, new Color(180, 255, 120));
      label.node.setPosition(0, 14, 0);
    }
  }

  /** 工具特殊能力激活时的视觉反馈 */
  private showAbilityEffect(abilityType: string, label: string, posX: number, posY: number): void {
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
    floater.setParent(this.playView);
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
    this.scheduleOnce(() => {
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
  private showPulseRipple(cx: number, cy: number): void {
    const rippleNode = new Node('PulseRipple');
    rippleNode.layer = UI_2D_LAYER;
    rippleNode.setParent(this.playView);
    rippleNode.setPosition(cx, cy, 0);

    const gfx = rippleNode.addComponent(Graphics);
    rippleNode.addComponent(UITransform).setContentSize(300, 300);

    let radius = 10;
    const maxRadius = 120;
    const expandSpeed = 4;

    const scheduleId = this.schedule(() => {
      // 节点已销毁则停止调度，避免访问已释放的 Graphics 组件
      if (!rippleNode || !rippleNode.isValid) {
        this.unschedule(scheduleId);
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
        this.unschedule(scheduleId);
        rippleNode.destroy();
      }
    }, 0.03);
  }

  /** 工具切换时连击保存提示 */
  private showToolSwitchComboSaved(): void {
    const tip = this.createLabel(
      this.playView, 'ComboSaved',
      `💾 连击 x${this.currentCombo} 已保存`,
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
    this.scheduleOnce(() => {
      tween(fadeObj)
        .to(0.3, { alpha: 0 }, {
          onUpdate: () => { tip.color = new Color(origColor.r, origColor.g, origColor.b, Math.floor(fadeObj.alpha)); },
        })
        .call(() => tip.node.destroy())
        .start();
    }, 1.0);
  }

  /** 连击断裂视觉提示 */
  private showComboBreakEffect(): void {
    const breakNode = new Node('ComboBreak');
    breakNode.layer = UI_2D_LAYER;
    breakNode.setParent(this.playView);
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
  private shakeNode(node: Node, intensity: number, duration: number): void {
    const origX = node.position.x;
    const origY = node.position.y;
    const shakes = 5;
    const interval = duration / shakes;

    for (let i = 0; i < shakes; i++) {
      this.scheduleOnce(() => {
        const ox = (Math.random() - 0.5) * intensity * 2;
        const oy = (Math.random() - 0.5) * intensity * 2;
        node.setPosition(origX + ox, origY + oy, node.position.z);
      }, i * interval);
    }
    this.scheduleOnce(() => {
      node.setPosition(origX, origY, node.position.z);
    }, duration);
  }

  private performUndo(): void {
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

  private finishLevel(): void {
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
   * 评分逻辑：与 domain/scoring.ts 保持一致，
   * 使用真实的游戏状态数据，错误率直接限制最高星数。
   */
  private scoreLevelResult(input: {
    level: LevelConfig;
    coverage: number;
    elapsedSeconds: number;
    mistakes: number;
    longestCombo: number;
    comboBonusScore?: number;
  }): LevelResult {
    const { level, coverage, elapsedSeconds, mistakes, longestCombo } = input;
    // 与 onCoverageUpdate 保持一致的容差比较（见上方 COVERAGE_EPSILON 说明）
    const COVERAGE_EPSILON = 0.005;
    const completed = coverage >= level.targetCoverage - COVERAGE_EPSILON;

    if (!completed) {
      return {
        levelId: level.id,
        coverage: Math.round(coverage * 100) / 100,
        elapsedSeconds,
        mistakes,
        longestCombo,
        stars: 0,
        completed: false,
        comboBonusScore: input.comboBonusScore ?? 0,
      };
    }

    // 错误率计算
    const maxAllowedMistakes = level.maxMistakesForFiveStars;
    const mistakeRatio = maxAllowedMistakes > 0
      ? mistakes / maxAllowedMistakes
      : mistakes > 0 ? 999 : 0;

    let stars = 1;

    // 章节难度：前 3 章为引导期，星级门槛放宽
    const isEasyChapter = (level.chapter ?? 1) <= 3;

    // 3星条件：时间控制在限制内 且 错误不超过允许值的2倍
    const timeOk = elapsedSeconds <= level.timeLimitSeconds;
    const mistakesOkFor3 = mistakes <= maxAllowedMistakes * 2 + 2;
    if (timeOk && mistakesOkFor3) {
      stars = 3;
    }

    // 4星条件：较好的时间 + 错误不超过允许值（引导期进一步放宽）
    if (mistakeRatio > 1.5) {
      stars = Math.min(stars, 3);
    } else {
      const fourStarTimeRatio = isEasyChapter ? 0.9 : 0.8;
      const fastEnough = elapsedSeconds <= level.timeLimitSeconds * fourStarTimeRatio;
      const fewMistakes = mistakes <= maxAllowedMistakes;
      if (fastEnough && fewMistakes) {
        stars = 4;
      }
    }

    // 5星条件：完成 + 失误少 + 有连击。治愈系不以"极限速通"作为满星门槛。
    // 引导期放弃严格时间限制；后期保留温和的时间要求。
    if (mistakeRatio > 1.0) {
      stars = Math.min(stars, 4);
    } else {
      const fiveStarTimeOk = isEasyChapter
        ? true
        : elapsedSeconds <= level.timeLimitSeconds * 0.8;
      const veryFewMistakes = mistakes <= maxAllowedMistakes;
      const hasCombo = longestCombo >= (isEasyChapter ? 3 : 5);
      if (fiveStarTimeOk && veryFewMistakes && hasCombo) {
        stars = 5;
      }
    }

    return {
      levelId: level.id,
      coverage: Math.round(coverage * 100) / 100,
      elapsedSeconds,
      mistakes,
      longestCombo,
      stars: Math.max(1, Math.min(5, stars)),
      completed: true,
      comboBonusScore: input.comboBonusScore ?? 0,
    };
  }

  // ==================== Pause View ====================

  private showPause(): void {
    if (this.state !== GameState.Playing) return; // 防止 Result 等状态误触发暂停
    this.state = GameState.Paused;
    this.pauseStartTime = Date.now(); // 记录暂停开始时间
    // 先销毁后激活：pauseView 当前处于非激活状态时清理旧子节点
    this.safeDestroyAllChildren(this.pauseView);
    this.pauseView.active = true; // pauseView 速度优先，不用过场动画
    this.buildPauseUI();
  }

  private buildPauseUI(): void {
    // 冷调绿灰遮罩（替代纯黑），更贴合治愈基调
    const overlay = this.createGraphics(this.pauseView, 'Overlay');
    overlay.fillColor = Tokens.color.overlay.modal;
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 近白卡片面板 + 品牌色微投影，与全局面板语言一致
    const panelW = 420;
    const panelH = 460;
    const panelShadow = this.createGraphics(this.pauseView, 'PanelShadow');
    panelShadow.fillColor = Tokens.color.shadow.medium;
    panelShadow.roundRect(-panelW / 2 + 4, -panelH / 2 - 8, panelW, panelH, Tokens.radius.lg);
    panelShadow.fill();

    const panel = this.createGraphics(this.pauseView, 'Panel');
    this.drawWarmPanelBackground(panel, panelW, panelH, Tokens.radius.lg);

    // 顶部品牌色短装饰条
    const accent = this.createGraphics(this.pauseView, 'Accent');
    accent.fillColor = C.brand.primary;
    accent.roundRect(-30, panelH / 2 - 26, 60, 5, 3);
    accent.fill();

    const title = this.createLabel(this.pauseView, 'Title', '游戏暂停', Tokens.fontSize.lg, C.text.primary);
    title.node.setPosition(0, panelH / 2 - 80, 0);

    const tip = this.createLabel(this.pauseView, 'Tip', '深呼吸，慢慢来', Tokens.fontSize.sm, C.text.muted);
    tip.node.setPosition(0, panelH / 2 - 122, 0);

    // 主按钮：继续游戏（品牌实心）
    const resumeBtn = this.createButton(this.pauseView, 'Resume', '继续游戏', 300, 58, () => this.resumeGame());
    resumeBtn.setPosition(0, 55, 0);
    const resumeGfx = resumeBtn.getComponent(Graphics);
    if (resumeGfx) {
      resumeGfx.fillColor = C.brand.primary;
      resumeGfx.roundRect(-150, -29, 300, 58, Tokens.radius.xl);
      resumeGfx.fill();
    }

    // 次要按钮：重新开始（凹陷底 + 次要文字）
    const restartBtn = this.createButton(this.pauseView, 'Restart', '重新开始', 300, 52, () => this.showPlay());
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
    const menuBtn = this.createButton(this.pauseView, 'Menu', '返回主页', 300, 52, () => this.showMenu());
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

  private resumeGame(): void {
    // 修复：补偿暂停期间的时间消耗
    if (this.pauseStartTime > 0) {
      const pauseDuration = Date.now() - this.pauseStartTime;
      this.startTime += pauseDuration; // 调整开始时间，补偿暂停时长
    }
    this.pauseView.active = false;
    this.state = GameState.Playing;
  }

  // ==================== Result View ====================

  private showResult(): void {
    // 防止 scheduleOnce 延迟期间重复触（如 timer 超时也调用 finishLevel）
    if (this.state === GameState.Result) return;

    this.state = GameState.Result;
    this._finishing = false; // 结算完成，重置动效标志
    // 隐藏除 playView 外的所有视图，保留 ScratchBoard 活跃以便修复前后对比
    this.loadingView.active = false;
    this.menuView.active = false;
    this.pauseView.active = false;
    this.collectionView.active = false;
    this.settingsView.active = false;
    // playView 保持活跃（ScratchBoard 在其子节点中）

    // 先销毁再激活：在 resultView 处于非激活状态时清理所有旧子节点，
    // 确保旧节点的触摸监听器在 PointerEventDispatcher 中被同步移除，
    // 防止节点在激活后又被标记销毁导致处理器残留，进而 _sort 访问 null camera 崩溃
    this.safeDestroyAllChildren(this.resultView);
    // resultView 从底部滑入（特殊过场，不与 crossFadeView 混用）
    this.resultView.active = true;
    this.resultView.setPosition(0, -DESIGN_HEIGHT, 0);
    tween(this.resultView)
      .to(0.3, { position: new Vec3(0, 0, 0) }, { easing: 'backOut' })
      .start();

    // 移除上一次可能残留的触摸拦截监听器
    if (this.resultSwallowTouch) {
      this.resultView.off(Node.EventType.TOUCH_START, this.resultSwallowTouch);
      this.resultView.off(Node.EventType.TOUCH_MOVE, this.resultSwallowTouch);
      this.resultView.off(Node.EventType.TOUCH_END, this.resultSwallowTouch);
    }

    // 激活结果页
    this.resultView.active = true;

    // 使用显式触摸事件拦截代替 BlockInputEvents
    // BlockInputEvents 销毁时引擎未同步清理指针处理器，导致 _sort 访问 null camera 崩溃
    // 确保 resultView 有 UITransform 组件，否则引擎的 _sortPointerEventProcessorList
    // 在缓存 cameraPriority 时调用 _getUITransformComp() 返回 null → trans!.cameraPriority 崩溃
    if (!this.resultView.getComponent(UITransform)) {
      this.resultView.addComponent(UITransform);
    }
    this.resultSwallowTouch = () => {};
    this.resultView.on(Node.EventType.TOUCH_START, this.resultSwallowTouch);
    this.resultView.on(Node.EventType.TOUCH_MOVE, this.resultSwallowTouch);
    this.resultView.on(Node.EventType.TOUCH_END, this.resultSwallowTouch);

    this.buildResultUI();
  }

  /**
   * 关卡失败动效：灰色遮罩 + 叹息浮动 + 强烈震动 + 失败音效
   */
  private showFailureEffect(): void {
    const failOverlay = new Node('FailOverlay');
    failOverlay.setParent(this.playView);
    failOverlay.layer = UI_2D_LAYER;
    const failUT = failOverlay.addComponent(UITransform);
    failUT.setContentSize(BOARD_SIZE, BOARD_SIZE);
    failOverlay.setPosition(0, -70, 0);

    const failGfx = failOverlay.addComponent(Graphics);
    failGfx.fillColor = new Color(100, 100, 100, 130);
    failGfx.roundRect(-BOARD_SIZE / 2, -BOARD_SIZE / 2, BOARD_SIZE, BOARD_SIZE, 12);
    failGfx.fill();

    // 叹息表情浮动 + 震动 + 音效
    this.showFloatingText('😢 还差一点...', new Color(255, 150, 150), 0);
    this.shakeNode(this.playView, 6, 0.3);
    this.audio.playEffect('sfx-lose', 0.6);

    // 1 秒后淡出移除
    this.scheduleOnce(() => {
      if (failOverlay && failOverlay.isValid) {
        tween(failOverlay)
          .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
          .call(() => failOverlay.destroy())
          .start();
      }
    }, 1.0);
  }

  /**
   * 通关仪式感动画：白屏闪光 + "修复完成!" 大字弹入，约 1 秒
   */
  private showCompleteCeremony(onDone: () => void): void {
    const flashOverlay = new Node('CompleteFlash');
    flashOverlay.setParent(this.playView);
    flashOverlay.layer = UI_2D_LAYER;
    const flashUT = flashOverlay.addComponent(UITransform);
    flashUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    flashOverlay.setPosition(0, 0, 0);

    const flashGfx = flashOverlay.addComponent(Graphics);
    flashGfx.fillColor = new Color(255, 255, 255, 0);
    flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    flashGfx.fill();

    const textNode = new Node('CompleteText');
    textNode.setParent(flashOverlay);
    textNode.layer = UI_2D_LAYER;
    const textUT = textNode.addComponent(UITransform);
    textUT.setContentSize(600, 200);
    textNode.setPosition(0, 0, 0);
    const textLabel = textNode.addComponent(Label);
    textLabel.string = '修复完成!';
    textLabel.fontSize = 72;
    textLabel.color = withAlpha(C.brand.primary, 0);
    textLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    textLabel.verticalAlign = VerticalTextAlignment.CENTER;
    textLabel.overflow = Overflow.SHRINK_CONTENT;

    const anim = { flashAlpha: 0, textAlpha: 0, textScale: 0.3 };
    tween(anim)
      .to(0.2, { flashAlpha: 180 }, {
        onUpdate: () => {
          flashGfx.clear();
          flashGfx.fillColor = new Color(255, 255, 255, Math.floor(anim.flashAlpha));
          flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
          flashGfx.fill();
        },
      })
      .to(0.1, { textAlpha: 255, textScale: 1 }, {
        onUpdate: () => {
          textLabel.color = withAlpha(C.brand.primary, Math.floor(anim.textAlpha));
          textNode.setScale(anim.textScale, anim.textScale);
        },
        easing: 'backOut',
      })
      .delay(0.5)
      .to(0.2, { flashAlpha: 0, textAlpha: 0 }, {
        onUpdate: () => {
          flashGfx.clear();
          flashGfx.fillColor = new Color(255, 255, 255, Math.floor(anim.flashAlpha));
          flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
          flashGfx.fill();
          textLabel.color = withAlpha(C.brand.primary, Math.floor(anim.textAlpha));
        },
      })
      .call(() => {
        flashOverlay.destroy();
        onDone();
      })
      .start();

    this.shakeNode(this.playView, 5, 0.3);
    this.audio.playEffect('sfx-reward', 0.8);
  }

  private buildResultUI(): void {
    // 重置修复前后对比状态（每次重建 UI 时恢复为"查看修复后"）
    this.showingBefore = false;

    const result = this.lastResult;
    if (!result) return;

    // 深墨绿沉浸背景（与近白主菜单形成对比，突出成就时刻）
    const bg = this.createGraphics(this.resultView, 'Bg');
    const bgSteps = 8;
    for (let i = 0; i < bgSteps; i++) {
      const t = i / bgSteps;
      bg.fillColor = lerpColor(C.text.primary, C.brand.primaryDark, t);
      const yTop = DESIGN_HEIGHT / 2 - (DESIGN_HEIGHT / bgSteps) * i;
      bg.rect(-DESIGN_WIDTH / 2, yTop - DESIGN_HEIGHT / bgSteps, DESIGN_WIDTH, DESIGN_HEIGHT / bgSteps + 1);
      bg.fill();
    }
    // 顶部品牌色微光
    gfxGlow(bg, -DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 220, DESIGN_WIDTH, 220, withAlpha(C.brand.primaryLight, 18));

    const panel = this.createGraphics(this.resultView, 'Panel');
    const panelW = 640;
    const panelH = 1080;
    // 面板：深墨绿渐变（比背景略亮）
    const panelSteps = 8;
    for (let i = 0; i < panelSteps; i++) {
      const t = i / panelSteps;
      panel.fillColor = lerpColor(C.brand.primaryDark, C.text.primary, t);
      const yTop = 520 - (panelH / panelSteps) * i;
      panel.rect(-panelW / 2, yTop - panelH / panelSteps, panelW, panelH / panelSteps + 1);
      panel.fill();
    }
    // 面板品牌色描边 + 顶部装饰条
    panel.strokeColor = withAlpha(C.brand.primaryLight, 90);
    panel.lineWidth = 1.5;
    panel.roundRect(-panelW / 2, -560, panelW, panelH, Tokens.radius.lg);
    panel.stroke();
    panel.fillColor = C.brand.primary;
    panel.roundRect(-40, 545, 80, 5, 3);
    panel.fill();

    // 标题
    const titleLabel = this.createLabel(
      panel.node,
      'ResultTitle',
      result.completed ? '修复完成!' : '再接再厉',
      Tokens.fontSize.xxl,
      result.completed ? C.brand.primaryLight : C.brand.coral,
    );
    titleLabel.node.setPosition(0, 420, 0);

    const level = levelConfigs[this.currentLevelIndex];
    const levelLabel = this.createLabel(this.resultView, 'LevelName', level.scenarioName ?? level.title, Tokens.fontSize.lg, C.text.onDark);
    levelLabel.node.setPosition(0, 365, 0);

    // 星星 — 点亮用琥珀令牌，未点亮用深墨灰
    const starsGfx = this.createGraphics(this.resultView, 'StarsGfx');
    const starSize = 80;
    const starGap = 20;
    const starTotal = 5 * starSize + 4 * starGap;
    for (let i = 0; i < 5; i++) {
      const x = -starTotal / 2 + i * (starSize + starGap) + starSize / 2;
      starsGfx.fillColor = i < result.stars ? C.brand.accent : new Color(66, 82, 74);
      const r = i < result.stars ? starSize / 2 + 5 : starSize / 2;
      this.drawStar(starsGfx, x, 270, r);
    }

    // 表现评语
    if (result.completed && result.stars > 0) {
      const comments: Record<number, string> = {
        1: '😅 勉强完成，继续加油',
        2: '🙂 不错，还有提升空间',
        3: '😊 干得漂亮！',
        4: '🤩 技术精湛！',
        5: '🏆 大师级修复！完美！',
      };
      const commentLabel = this.createLabel(
        this.resultView,
        'PerformanceComment',
        comments[result.stars] ?? '',
        Tokens.fontSize.lg,
        C.brand.accent,
      );
      commentLabel.node.setPosition(0, 190, 0);
    }

    // 统计数据 — 字体放大2倍，交替行背景
    const statsY = 80;
    const lineHeight = 55;
    const stats = [
      ['覆盖率', `${Math.round(result.coverage * 100)}%`],
      ['通关时间', `${result.elapsedSeconds}秒`],
      ['错误次数', `${result.mistakes}`],
      ['最长连击', `${result.longestCombo}`],
      ['连击奖励', `+${result.comboBonusScore}`],
    ];

    // 统计行交替背景
    const statsBg = this.createGraphics(this.resultView, 'StatsBg');
    stats.forEach((_, index) => {
      if (index % 2 === 0) {
        const y = statsY - index * lineHeight;
        statsBg.fillColor = withAlpha(C.brand.primaryLight, 16);
        statsBg.roundRect(-280, y - 22, 560, 44, Tokens.radius.sm);
        statsBg.fill();
      }
    });

    stats.forEach((stat, index) => {
      const y = statsY - index * lineHeight;
      const keyLabel = this.createLabel(this.resultView, `StatKey${index}`, stat[0], Tokens.fontSize.lg, withAlpha(C.text.onDark, 170));
      keyLabel.node.setPosition(-120, y, 0);
      keyLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 50);
      keyLabel.horizontalAlign = HorizontalTextAlignment.LEFT;

      const valLabel = this.createLabel(this.resultView, `StatVal${index}`, stat[1], Tokens.fontSize.lg, C.text.onBrand);
      valLabel.node.setPosition(140, y, 0);
      valLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 50);
      valLabel.horizontalAlign = HorizontalTextAlignment.RIGHT;
    });

    // 动态 Y 光标：从统计区下方开始，每添加一个元素就下移
    let rewardY = -190;

    if (result.completed) {
      const progress = this.context.loadProgress();
      const { progress: newProgress, unlocks } = applyLevelResult(progress, level, result, toolConfigs, levelConfigs);

      // 代币奖励
      const coinReward = calcLevelCoins(result, this.longestCombo);
      const progressWithCoins = { ...newProgress, coins: addCoins(newProgress.coins, coinReward) };
      // 持久化伙伴进度
      const companionSave: Record<string, CompanionSaveData> = {};
      for (const [id, comp] of this.companions) {
        const p = comp.getProgress();
        companionSave[id] = { level: p.level, exp: p.exp, favorability: p.favorability, strokeCount: p.strokeCount, lastFavorabilityDate: p.lastFavorabilityDate };
      }
      const progressWithCompanion = {
        ...progressWithCoins,
        companionProgress: companionSave,
        seenBeatIds: this.narrativeEngine?.getSeenBeatIds() ?? progressWithCoins.seenBeatIds,
      };
      this.context.saveProgress(progressWithCompanion);

      // 显示代币奖励
      if (coinReward > 0) {
        const coinLabel = this.createLabel(
          this.resultView, 'CoinReward',
          `金币 +${coinReward}`,
          Tokens.fontSize.lg, C.brand.accent,
        );
        coinLabel.node.setPosition(0, rewardY, 0);
        rewardY -= 40;
      }

      if (unlocks.newAlbumEntries.length > 0) {
        const unlockLabel = this.createLabel(
          this.resultView,
          'Unlock',
          `解锁图鉴: ${level.scenarioName ?? level.title}`,
          Tokens.fontSize.md,
          C.brand.primaryLight,
        );
        unlockLabel.node.setPosition(0, rewardY, 0);
        rewardY -= 40;
        unlocks.newAlbumEntries.forEach((entry) => {
          this.context.analytics.track('collection_unlock', { type: 'album', id: entry });
        });
      }

      if (unlocks.newToolSkins.length > 0) {
        const skinLabel = this.createLabel(
          this.resultView,
          'SkinUnlock',
          `解锁工具皮肤!`,
          Tokens.fontSize.md,
          C.semantic.info,
        );
        skinLabel.node.setPosition(0, rewardY, 0);
        rewardY -= 40;
        unlocks.newToolSkins.forEach((skin) => {
          this.context.analytics.track('collection_unlock', { type: 'toolSkin', id: skin });
        });
      }

      if (unlocks.newScenes.length > 0) {
        unlocks.newScenes.forEach((scene) => {
          this.context.analytics.track('collection_unlock', { type: 'scene', id: scene });
        });
      }

      this.context.analytics.track('level_complete', {
        level_id: level.id,
        stars: result.stars,
        coverage: result.coverage,
        elapsed: result.elapsedSeconds,
        mistakes: result.mistakes,
        longest_combo: result.longestCombo,
      });

      this.audio.playEffect('sfx-win', 0.7);
    } else {
      this.context.analytics.track('level_fail', {
        level_id: level.id,
        coverage: result.coverage,
        elapsed: result.elapsedSeconds,
      });
      this.audio.playEffect('sfx-lose', 0.6);
    }

    // 双倍星星广告按钮
    const canDoubleStars = result.completed && result.stars >= 1 && !this.doubledStars &&
      this.context.ads.canShowRewardedVideo('doubleStars');

    // 按钮区域从奖励区下方开始，确保不重叠
    let btnY = rewardY - 30;

    if (canDoubleStars) {
      const adBtn = this.createIconTextButton(
        this.resultView,
        'AdBtn',
        'sparkle',
        '看广告 · 双倍星星',
        360,
        64,
        () => this.watchAdForDoubleStars(),
      );
      adBtn.setPosition(0, btnY, 0);
      const adGfx = adBtn.getComponent(Graphics);
      if (adGfx) {
        adGfx.fillColor = C.brand.accent;
        adGfx.roundRect(-180, -32, 360, 64, Tokens.radius.xl);
        adGfx.fill();
      }
      btnY -= 80;
    }

    // 分享按钮
    const shareBtn = this.createIconTextButton(
      this.resultView,
      'ShareBtn',
      'share',
      '分享战绩',
      360,
      56,
      () => this.shareResult(),
    );
    shareBtn.setPosition(0, btnY, 0);
    const shareGfx = shareBtn.getComponent(Graphics);
    if (shareGfx) {
      shareGfx.fillColor = C.semantic.info;
      shareGfx.roundRect(-180, -28, 360, 56, Tokens.radius.xl);
      shareGfx.fill();
    }
    btnY -= 80;

    // 修复前后对比按钮（图标用独立子节点承载，便于后续切换文字时保持图标同步）
    const compareBtn = this.createButton(
      this.resultView,
      'CompareBtn',
      '查看修复前',
      360,
      56,
      () => this.toggleBeforeAfter(compareBtn),
    );
    compareBtn.setPosition(0, btnY, 0);
    const compareGfx = compareBtn.getComponent(Graphics);
    if (compareGfx) {
      compareGfx.fillColor = C.semantic.special;
      compareGfx.roundRect(-180, -28, 360, 56, Tokens.radius.xl);
      compareGfx.fill();
    }
    // 眼睛图标（文字左移让位）
    const compareIcon = new Node('CompareIcon');
    compareIcon.setParent(compareBtn);
    compareIcon.layer = UI_2D_LAYER;
    compareIcon.addComponent(UITransform).setContentSize(28, 28);
    compareIcon.setPosition(-92, 0, 0);
    const compareIconGfx = compareIcon.addComponent(Graphics);
    compareIconGfx.fillColor = C.text.onBrand;
    compareIconGfx.strokeColor = C.text.onBrand;
    compareIconGfx.lineWidth = 2;
    drawIcon(compareIconGfx, 'eye', 0, 0, 24);
    const compareLabel = compareBtn.getComponentInChildren(Label);
    if (compareLabel) {
      compareLabel.node.setPosition(20, 0, 0);
    }
    btnY -= 80;

    // 下一关/重试按钮 & 返回主页 — 并排显示
    const nextBtn = this.createIconTextButton(
      this.resultView,
      'NextBtn',
      result.completed ? 'play' : 'refresh',
      result.completed ? '下一关' : '重试',
      240,
      64,
      () => {
        if (result.completed && this.currentLevelIndex < levelConfigs.length - 1) {
          this.currentLevelIndex++;
        }
        this.showPlay();
      },
    );
    nextBtn.setPosition(-140, btnY, 0);
    const nextGfx = nextBtn.getComponent(Graphics);
    if (nextGfx) {
      nextGfx.fillColor = C.brand.primary;
      nextGfx.roundRect(-120, -32, 240, 64, Tokens.radius.xl);
      nextGfx.fill();
    }

    // 返回主页按钮
    const menuBtn = this.createIconTextButton(
      this.resultView,
      'MenuBtn',
      'home',
      '返回主页',
      240,
      64,
      () => this.showMenu(),
    );
    menuBtn.setPosition(140, btnY, 0);
    const menuGfx = menuBtn.getComponent(Graphics);
    if (menuGfx) {
      menuGfx.fillColor = withAlpha(C.text.onDark, 55);
      menuGfx.roundRect(-120, -32, 240, 64, Tokens.radius.xl);
      menuGfx.fill();
    }
    btnY -= 80;

    // “再来一次”按钮 — 通关时显示，位处最醒目位置
    if (result.completed) {
      const retryBtn = this.createIconTextButton(
        this.resultView,
        'RetryBtn',
        'refresh',
        '再来一次',
        360,
        64,
        () => {
          // 不改变关卡索引，直接重开当前关
          this.showPlay();
        },
      );
      retryBtn.setPosition(0, btnY, 0);
      const retryGfx = retryBtn.getComponent(Graphics);
      if (retryGfx) {
        retryGfx.fillColor = C.brand.coral;
        retryGfx.roundRect(-180, -32, 360, 64, Tokens.radius.xl);
        retryGfx.fill();
      }
    }

    // 交错入场动画：结果界面元素依次滑入
    this.animateResultEntrance();
  }

  /** 结算页元素交错滑入 */
  private animateResultEntrance(): void {
    const children = this.resultView.children.filter((c) => c.name !== 'Bg');
    children.forEach((child, index) => {
      const origY = child.position.y;
      child.setPosition(child.position.x, origY - 60, child.position.z);
      child.setScale(0.9, 0.9);

      tween(child)
        .delay(index * 0.06)
        .parallel(
          tween(child).to(0.35, { position: new Vec3(child.position.x, origY, child.position.z) }, { easing: 'backOut' }),
          tween(child).to(0.35, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }),
        )
        .start();
    });
  }

  /**
   * 时间耗尽时显示续命按钮（+5秒，最多 3 次）
   */
  private _overtimeBtnNode: Node | null = null;
  private _overtimeScheduled = false;
  private showOvertimeButton(): void {
    // 防止重复触发
    if (this._overtimeBtnNode?.isValid || this._overtimeScheduled) return;
    this._overtimeScheduled = true;

    const btnNode = new Node('OvertimeBtn');
    btnNode.layer = UI_2D_LAYER;
    btnNode.setParent(this.playView);
    const btnUT = btnNode.addComponent(UITransform);
    btnUT.setContentSize(300, 70);
    btnNode.setPosition(0, -BOARD_SIZE / 2 + 60, 0);

    const gfx = btnNode.addComponent(Graphics);
    gfx.fillColor = withAlpha(C.brand.accent, 255);
    gfx.roundRect(-150, -35, 300, 70, 35);
    gfx.fill();

    const label = this.createLabel(btnNode, 'Label', `⏱ +5秒 (${this.overtimeUsed}/${this.MAX_OVERTIME})`, 30, Color.WHITE);
    label.node.setPosition(0, 0, 0);

    this._overtimeBtnNode = btnNode;

    // 3 秒后自动消失并结算
    this.scheduleOnce(() => {
      if (btnNode.isValid) {
        btnNode.destroy();
        this._overtimeBtnNode = null;
      }
      this._overtimeScheduled = false;
      this.finishLevel();
    }, 3);

    btnNode.on(Node.EventType.TOUCH_END, () => {
      if (!btnNode.isValid) return;
      this.overtimeUsed++;
      // 延长 5 秒：将 startTime 向后推 5 秒
      this.startTime += 5000;
      btnNode.destroy();
      this._overtimeBtnNode = null;
      this._overtimeScheduled = false;
      this.context.vibrate(20);
      this.audio.playEffect('sfx-combo', 0.5);
    });
  }

  private watchAdForDoubleStars(): void {
    const adResult = this.context.ads.requestRewardedVideo('doubleStars');
    if (adResult === 'ready') {
      // 修复：双倍星星逻辑 - 直接给玩家额外星星，而不是重新apply
      if (this.lastResult && this.lastResult.completed) {
        this.doubledStars = true;
        
        // 直接给额外星星，不重复计算进度
        const progress = this.context.loadProgress();
        const level = levelConfigs[this.currentLevelIndex];
        
        // 创建奖励结果（额外星星）
        const bonusResult: import('../domain/types.ts').LevelResult = {
          ...this.lastResult,
          stars: this.lastResult.stars, // 保持原星星数
          completed: true,
          levelId: level.id,
          coverage: this.lastResult.coverage,
          elapsedSeconds: this.lastResult.elapsedSeconds,
          mistakes: this.lastResult.mistakes,
          longestCombo: this.lastResult.longestCombo,
          comboBonusScore: this.lastResult.comboBonusScore,
        };
        
        // 应用奖励（会额外增加星星到总星数）
        const { progress: newProgress } = applyLevelResult(progress, level, bonusResult, toolConfigs, levelConfigs);
        this.context.saveProgress(newProgress);
        
        this.audio.playEffect('sfx-reward', 0.7);
        
        // 刷新界面显示双倍成功
        this.buildResultUI();
      }
    }
  }

  /**
   * 修复前后对比切换
   */
  private toggleBeforeAfter(btnNode: Node): void {
    this.showingBefore = !this.showingBefore;
    this.scratchBoard?.setDirtVisible(this.showingBefore);

    // 隐藏/显示结算面板，露出背后的 ScratchBoard
    const panelNode = this.resultView.getChildByName('Panel');
    const bgNode = this.resultView.getChildByName('Bg');
    if (this.showingBefore) {
      // 查看修复前：隐藏面板和背景，露出 ScratchBoard（污渍层已设为可见）
      if (panelNode) panelNode.active = false;
      if (bgNode) bgNode.active = false;
    } else {
      // 查看修复后：恢复面板和背景
      if (panelNode) panelNode.active = true;
      if (bgNode) bgNode.active = true;
    }

    const label = btnNode.getComponentInChildren(Label);
    if (label) {
      label.string = this.showingBefore ? '查看修复后' : '查看修复前';
    }
  }

  private shareResult(): void {
    if (!this.lastResult) return;
    const level = levelConfigs[this.currentLevelIndex];
    const title = `我在《万能修复大师》${level.title}获得了${this.lastResult.stars}星！`;
    try {
      this.context?.share(
        title,
        level.shareCardAsset || '',
        `stars=${this.lastResult.stars}&level=${level.id}`,
      );
    } catch {
      // 用户取消分享或分享失败，静默处理
    }
  }

  // ==================== Collection View ====================

  private collectionPage = 0; // 图鉴页码
  private collectionTab: 'album' | 'skins' = 'album'; // 当前tab

  private showCollection(resetPage: boolean = true): void {
    this.state = GameState.Collection;
    if (resetPage) {
      this.collectionPage = 0;
      this.collectionTab = 'album';
    }
    this.hideAllViews();
    // 先销毁后激活：collectionView 处于非激活状态时清理旧子节点
    this.safeDestroyAllChildren(this.collectionView);
    this.crossFadeView(this.getCurrentView(), this.collectionView, 0.3);
    this.buildCollectionUI();
  }

  private buildCollectionUI(): void {
    const progress = this.context.loadProgress();
    const ITEMS_PER_PAGE = 6; // 2列×3行
    const cols = 2;
    const cardSize = 240;
    const gapX = 20;
    const gapY = 20;
    const startX = -((cols * cardSize + (cols - 1) * gapX) / 2) + cardSize / 2;
    const startY = 180;

    // 图鉴数据：关卡图鉴 + 工具皮肤
    const albumItems = levelConfigs.map((l) => ({
      id: `album.${l.id}`,
      name: l.scenarioName ?? l.title,
      icon: THEME_LABELS[l.theme] ?? l.theme,
      theme: l.theme,
      type: 'album' as const,
    }));
    const skinItems = toolConfigs.map((t) => ({
      id: t.skinId,
      name: t.displayName,
      icon: t.abilityLabel,
      theme: '',
      type: 'skins' as const,
    }));
    const items = albumItems.concat(skinItems);
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE);

    // === 背景渐变（统一暖米色）===
    const bg = this.createGraphics(this.collectionView, 'Bg');
    this.drawPageBackground(bg);

    // === 顶部标题栏（品牌渐变）===
    const titleBar = this.createGraphics(this.collectionView, 'TitleBar');
    this.drawTitleBarGradient(titleBar, 120);

    // 标题装饰线
    const titleDeco = this.createGraphics(this.collectionView, 'TitleDeco');
    titleDeco.fillColor = withAlpha(C.text.onBrand, 60);
    titleDeco.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 122, DESIGN_WIDTH, 2);
    titleDeco.fill();

    // 标题 + 书图标
    const titleIcon = new Node('CollectionTitleIcon');
    titleIcon.setParent(this.collectionView);
    titleIcon.layer = UI_2D_LAYER;
    titleIcon.addComponent(UITransform).setContentSize(36, 36);
    titleIcon.setPosition(-78, DESIGN_HEIGHT / 2 - 50, 0);
    const titleIconGfx = titleIcon.addComponent(Graphics);
    titleIconGfx.fillColor = C.text.onBrand;
    titleIconGfx.strokeColor = C.text.onBrand;
    titleIconGfx.lineWidth = 2.4;
    drawIcon(titleIconGfx, 'book', 0, 0, 32);

    const title = this.createLabel(this.collectionView, 'Title', '修复图鉴', 42, C.text.onBrand);
    title.node.setPosition(20, DESIGN_HEIGHT / 2 - 50, 0);

    // 进度统计（右上角）
    const albumUnlocked = progress.unlockedAlbumEntries.length;
    const albumTotal = levelConfigs.length;
    const progressStr = `${albumUnlocked}/${albumTotal}`;
    const progressLabel = this.createLabel(this.collectionView, 'Progress', progressStr, 24, new Color(255, 255, 255, 200));
    progressLabel.node.setPosition(DESIGN_WIDTH / 2 - 80, DESIGN_HEIGHT / 2 - 85, 0);

    // 返回按钮
    const backBtn = this.createButton(this.collectionView, 'Back', '← 返回', 140, 50, () => this.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 90, DESIGN_HEIGHT / 2 - 50, 0);
    const backGfx = backBtn.getComponent(Graphics);
    if (backGfx) {
      backGfx.fillColor = new Color(255, 255, 255, 40);
      backGfx.roundRect(-70, -25, 140, 50, 25);
      backGfx.fill();
    }

    // Tab切换按钮（圆角胶囊样式 + 矢量图标）
    const tabY = DESIGN_HEIGHT / 2 - 150;
    const albumTabBtn = this.createIconTextButton(
      this.collectionView, 'AlbumTab', 'book', '关卡图鉴', 200, 50,
      () => { this.collectionTab = 'album'; this.collectionPage = 0; this.showCollection(false); },
    );
    albumTabBtn.setPosition(-110, tabY, 0);
    const albumTabGfx = albumTabBtn.getComponent(Graphics);
    if (albumTabGfx) {
      if (this.collectionTab === 'album') {
        albumTabGfx.fillColor = withAlpha(C.text.onBrand, 50);
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.fill();
        albumTabGfx.strokeColor = withAlpha(C.text.onBrand, 100);
        albumTabGfx.lineWidth = 2;
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.stroke();
      } else {
        albumTabGfx.fillColor = withAlpha(C.text.onBrand, 15);
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.fill();
      }
    }

    const skinsTabBtn = this.createIconTextButton(
      this.collectionView, 'SkinsTab', 'palette', '工具皮肤', 200, 50,
      () => { this.collectionTab = 'skins'; this.collectionPage = 0; this.showCollection(false); },
    );
    skinsTabBtn.setPosition(110, tabY, 0);
    const skinsTabGfx = skinsTabBtn.getComponent(Graphics);
    if (skinsTabGfx) {
      if (this.collectionTab === 'skins') {
        skinsTabGfx.fillColor = withAlpha(C.text.onBrand, 50);
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.fill();
        skinsTabGfx.strokeColor = withAlpha(C.text.onBrand, 100);
        skinsTabGfx.lineWidth = 2;
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.stroke();
      } else {
        skinsTabGfx.fillColor = withAlpha(C.text.onBrand, 15);
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.fill();
      }
    }

    // 当前tab的items
    const currentItems = this.collectionTab === 'album' ? albumItems : skinItems;
    const currentTotalPages = Math.ceil(currentItems.length / ITEMS_PER_PAGE);
    const pageStart = this.collectionPage * ITEMS_PER_PAGE;
    const pageEnd = Math.min(pageStart + ITEMS_PER_PAGE, currentItems.length);
    const pageItems = currentItems.slice(pageStart, pageEnd);

    pageItems.forEach((item, pageIndex) => {
      const col = pageIndex % cols;
      const row = Math.floor(pageIndex / cols);
      const x = startX + col * (cardSize + gapX);
      const y = startY - row * (cardSize + gapY);

      const unlocked = this.collectionTab === 'album'
        ? progress.unlockedAlbumEntries.includes(item.id)
        : progress.unlockedToolSkins.includes(item.id);

      // 获取关卡星级（仅图鉴tab）
      let stars = 0;
      if (this.collectionTab === 'album') {
        const level = levelConfigs.find(l => `album.${l.id}` === item.id);
        if (level) {
          stars = progress.highestStarsByLevel[level.id] ?? 0;
        }
      }

      const card = this.createCollectionCard(
        this.collectionView, item.name, item.icon, unlocked, cardSize,
        item.theme || '', stars,
      );
      card.setPosition(x, y, 0);

      // 入场弹跳动画（交错延迟）
      card.setScale(0.3, 0.3, 1);
      tween(card)
        .delay(pageIndex * 0.06)
        .to(0.25, { scale: new Vec3(1.08, 1.08, 1) }, { easing: 'backOut' })
        .to(0.12, { scale: new Vec3(1, 1, 1) })
        .start();
    });

    // === 翻页导航 ===
    const pageLabel = this.createLabel(
      this.collectionView, 'PageLabel',
      `${this.collectionPage + 1} / ${currentTotalPages}`,
      28, new Color(200, 210, 220, 180),
    );
    pageLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 100, 0);

    if (this.collectionPage > 0) {
      const prevBtn = this.createButton(this.collectionView, 'PrevBtn', '← 上一页', 180, 50, () => {
        this.collectionPage--;
        this.showCollection(false);
      });
      prevBtn.setPosition(-150, -DESIGN_HEIGHT / 2 + 100, 0);
      const prevGfx = prevBtn.getComponent(Graphics);
      if (prevGfx) {
        prevGfx.fillColor = new Color(255, 255, 255, 30);
        prevGfx.roundRect(-90, -25, 180, 50, 25);
        prevGfx.fill();
        prevGfx.strokeColor = new Color(255, 255, 255, 60);
        prevGfx.lineWidth = 1.5;
        prevGfx.roundRect(-90, -25, 180, 50, 25);
        prevGfx.stroke();
      }
    }

    if (this.collectionPage < currentTotalPages - 1) {
      const nextBtn = this.createButton(this.collectionView, 'NextBtn', '下一页 →', 180, 50, () => {
        this.collectionPage++;
        this.showCollection(false);
      });
      nextBtn.setPosition(150, -DESIGN_HEIGHT / 2 + 100, 0);
      const nextGfx = nextBtn.getComponent(Graphics);
      if (nextGfx) {
        nextGfx.fillColor = withAlpha(C.brand.primary, 180);
        nextGfx.roundRect(-90, -25, 180, 50, 25);
        nextGfx.fill();
      }
    }
  }

  private createCollectionCard(
    parent: Node, name: string, icon: string, unlocked: boolean, size: number,
    theme: string = '', stars: number = 0,
  ): Node {
    const card = new Node(`Card_${name}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(size, size);

    const gfx = card.addComponent(Graphics);
    const half = size / 2;
    const radius = 20;

    if (unlocked) {
      // === 解锁卡片：主题渐变背景 ===
      const gradient = theme && THEME_CARD_GRADIENTS[theme]
        ? THEME_CARD_GRADIENTS[theme]
        : [new Color(120, 140, 160), new Color(80, 100, 120)];
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const r = Math.round(gradient[0].r + (gradient[1].r - gradient[0].r) * t);
        const g = Math.round(gradient[0].g + (gradient[1].g - gradient[0].g) * t);
        const b = Math.round(gradient[0].b + (gradient[1].b - gradient[0].b) * t);
        gfx.fillColor = new Color(r, g, b);
        const ySlice = half - (size / steps) * i;
        gfx.rect(-half, ySlice - size / steps, size, size / steps + 1);
        gfx.fill();
      }
      // 圆角裁剪效果：描边金色高光边框
      gfx.strokeColor = new Color(255, 215, 0, 120);
      gfx.lineWidth = 2.5;
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.stroke();

      // 顶部高光条
      gfx.fillColor = new Color(255, 255, 255, 35);
      gfx.roundRect(-half + 4, half - 28, size - 8, 24, 12);
      gfx.fill();
    } else {
      // === 未解锁卡片：深色半透明 ===
      gfx.fillColor = new Color(55, 62, 72, 220);
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.fill();
      // 虚线边框效果
      gfx.strokeColor = new Color(100, 110, 125, 100);
      gfx.lineWidth = 2;
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.stroke();
      // 内部暗纹
      gfx.fillColor = new Color(0, 0, 0, 25);
      gfx.roundRect(-half + 6, -half + 6, size - 12, size - 12, radius - 4);
      gfx.fill();
    }

    if (unlocked) {
      // 大图标（主题 emoji）
      const iconLabel = this.createLabel(card, 'Icon', icon, 56, new Color(255, 255, 255, 230));
      iconLabel.node.setPosition(0, 35, 0);

      // 名称 — 白色，更醒目
      const maxNameLen = 8;
      const displayName = name.length > maxNameLen ? name.slice(0, maxNameLen) + '…' : name;
      const nameLabel = this.createLabel(card, 'Name', displayName, 22, new Color(255, 255, 255, 240));
      nameLabel.node.setPosition(0, -half + 52, 0);

      // 星级显示（金色星星）
      if (stars > 0) {
        const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);
        const starsLabel = this.createLabel(card, 'Stars', starStr, 22, new Color(255, 215, 0));
        starsLabel.node.setPosition(0, -half + 28, 0);
      }
    } else {
      // 锁图标 + 未解锁文字（矢量锁，替代 emoji）
      const lockIcon = new Node('AlbumLockIcon');
      lockIcon.setParent(card);
      lockIcon.layer = UI_2D_LAYER;
      lockIcon.addComponent(UITransform).setContentSize(40, 40);
      lockIcon.setPosition(0, 25, 0);
      const lockIconGfx = lockIcon.addComponent(Graphics);
      lockIconGfx.fillColor = withAlpha(C.text.secondary, 160);
      lockIconGfx.strokeColor = withAlpha(C.text.secondary, 160);
      lockIconGfx.lineWidth = 2.6;
      drawIcon(lockIconGfx, 'lock', 0, 0, 34);

      const maxNameLen = 8;
      const displayName = name.length > maxNameLen ? name.slice(0, maxNameLen) + '…' : name;
      const nameLabel = this.createLabel(card, 'Name', displayName, 18, withAlpha(C.text.onDark, 140));
      nameLabel.node.setPosition(0, -half + 45, 0);
    }

    return card;
  }

  // ==================== Shop / Daily / Endless Popups ====================

  private showShop(): void {
    const progress = this.context.loadProgress();
    const popup = this.createPopupOverlay(this.menuView, '商店', 580, 700);

    // 代币余额
    const coinsLabel = this.createLabel(popup, 'Coins', `💰 ${progress.coins}`, 36, new Color(180, 140, 20));
    coinsLabel.node.setPosition(0, 280, 0);

    // 商品列表
    SHOP_ITEMS.forEach((item, i) => {
      const y = 200 - i * 120;
      const owned = !item.consumable && progress.purchasedItems.includes(item.id);

      // 物品行背景（浅白半透明）
      const rowBg = this.createGraphics(popup, `ShopRow${i}`);
      rowBg.fillColor = new Color(255, 255, 255, 120);
      rowBg.roundRect(-250, y - 40, 500, 90, 12);
      rowBg.fill();

      // 图标 + 名称
      const nameLabel = this.createLabel(popup, `ShopName${i}`, `${item.icon} ${item.displayName}`, 28, new Color(60, 50, 35));
      nameLabel.node.setPosition(-100, y + 15, 0);

      // 描述
      const descLabel = this.createLabel(popup, `ShopDesc${i}`, item.description, 20, new Color(120, 110, 95));
      descLabel.node.setPosition(-100, y - 15, 0);

      // 购买按钮
      const btnText = owned ? '已拥有' : `💰 ${item.cost}`;
      const buyBtn = this.createButton(popup, `BuyBtn${i}`, btnText, 120, 44, () => {
        const current = this.context.loadProgress();
        const newCoins = current.coins - item.cost;
        if (newCoins < 0) {
          this.showFloatingText('代币不足!', new Color(239, 68, 68), 0);
          return;
        }
        const updated = { ...current, coins: newCoins };
        if (!item.consumable) {
          updated.purchasedItems = [...current.purchasedItems, item.id];
        }
        this.context.saveProgress(updated);
        this.audio.playEffect('sfx-reward', 0.5);
        this.showFloatingText(`购买成功!`, C.brand.primary, 0);
        // 刷新商店
        this.dismissMenuPopup(popup);
        this.showShop();
      });
      buyBtn.setPosition(180, y, 0);
      const buyGfx = buyBtn.getComponent(Graphics);
      if (buyGfx) {
        buyGfx.fillColor = owned ? new Color(180, 175, 165) : C.brand.primary;
        buyGfx.roundRect(-60, -22, 120, 44, 22);
        buyGfx.fill();
      }
      // 已拥有时按钮文字改为深色
      if (owned) {
        const buyLbl = buyBtn.getChildByName('Label')?.getComponent(Label);
        if (buyLbl) buyLbl.color = new Color(80, 70, 55);
      }
    });

    // 关闭按钮
    const closeBtn = this.createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -300, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
  }

  private showDailyChallenge(): void {
    const progress = this.context.loadProgress();
    const todayStr = getTodayStr();
    const challengeType = getDailyChallengeType(todayStr);
    const levelIndex = getDailyChallengeLevelIndex(todayStr, levelConfigs.length);
    const info = CHALLENGE_INFO[challengeType];
    const alreadyDone = isDailyChallengeCompleted(progress.dailyChallenges, todayStr);

    const popup = this.createPopupOverlay(this.menuView, '每日挑战', 560, 500);

    // 挑战信息
    const titleLabel = this.createLabel(popup, 'ChallengeTitle', `${info.icon} ${info.name}`, 40, new Color(180, 120, 20));
    titleLabel.node.setPosition(0, 180, 0);

    const descLabel = this.createLabel(popup, 'ChallengeDesc', info.description, 28, new Color(90, 80, 65));
    descLabel.node.setPosition(0, 120, 0);

    const levelName = levelConfigs[levelIndex].scenarioName ?? levelConfigs[levelIndex].title;
    const levelLabel = this.createLabel(popup, 'LevelName', `关卡: ${levelName}`, 24, new Color(120, 110, 95));
    levelLabel.node.setPosition(0, 70, 0);

    if (alreadyDone) {
      const doneLabel = this.createLabel(popup, 'Done', '今日挑战已完成!', 32, C.brand.primary);
      doneLabel.node.setPosition(0, 10, 0);
    } else {
      const rewardLabel = this.createLabel(popup, 'Reward', `奖励: 💰50 + 经验`, 26, new Color(180, 140, 20));
      rewardLabel.node.setPosition(0, 10, 0);

      // 开始挑战按钮
      const startBtn = this.createButton(popup, 'StartChallenge', '开始挑战', 240, 56, () => {
        this.dismissMenuPopup(popup);
        this.currentLevelIndex = levelIndex;
        // 标记为每日挑战模式（简化处理：直接开始关卡）
        this.showPlay();
      });
      startBtn.setPosition(0, -60, 0);
      const startGfx = startBtn.getComponent(Graphics);
      if (startGfx) {
        startGfx.fillColor = new Color(234, 88, 12);
        startGfx.roundRect(-120, -28, 240, 56, 28);
        startGfx.fill();
      }
    }

    // 关闭按钮
    const closeBtn = this.createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -180, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
  }

  private showEndlessMode(): void {
    const progress = this.context.loadProgress();
    const popup = this.createPopupOverlay(this.menuView, '无尽模式', 560, 500);

    // 历史最高
    const highScoreLabel = this.createLabel(popup, 'HighScore', `🏆 最高分: ${progress.endlessHighScore}`, 32, new Color(180, 120, 20));
    highScoreLabel.node.setPosition(0, 160, 0);

    const descLabel = this.createLabel(popup, 'Desc', '从已有关卡中随机抽取\n时间越来越紧！', 26, new Color(90, 80, 65));
    descLabel.node.setPosition(0, 90, 0);

    // 开始按钮
    const startBtn = this.createButton(popup, 'StartEndless', '♾️ 开始挑战', 280, 64, () => {
      this.dismissMenuPopup(popup);
      // 简化处理：从随机关卡开始，进入普通游戏流程
      const rng = createEndlessRng();
      const baseLevel = pickRandomLevel(levelConfigs, rng);
      const endlessLevel = generateEndlessLevel(baseLevel, 1, rng);
      // 使用原始关卡索引开始游戏（简化）
      this.currentLevelIndex = levelConfigs.indexOf(baseLevel);
      this.showPlay();
    });
    startBtn.setPosition(0, -20, 0);
    const startGfx = startBtn.getComponent(Graphics);
    if (startGfx) {
      startGfx.fillColor = new Color(139, 92, 246);
      startGfx.roundRect(-140, -32, 280, 64, 32);
      startGfx.fill();
    }

    // 关闭按钮
    const closeBtn = this.createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -140, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
  }

  /** 通用弹窗背景容器（统一暖色调） */
  private createPopupOverlay(parent: Node, title: string, width: number, height: number): Node {
    // 防止重复点击：先销毁已有弹窗
    if (this.menuPopup && this.menuPopup.isValid) {
      this.menuPopup.destroy();
    }

    const popup = new Node('Popup');
    this.menuPopup = popup;
    popup.setParent(parent);
    popup.layer = UI_2D_LAYER;
    const popupUT = popup.addComponent(UITransform);
    popupUT.setContentSize(width, height);
    popup.setPosition(0, 0, 0);

    // 半透明遮罩（暖色调）
    const mask = this.createGraphics(popup, 'Mask');
    mask.fillColor = new Color(40, 35, 25, 200);
    mask.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    mask.fill();

    // 面板背景（统一暖米色渐变）
    const panel = this.createGraphics(popup, 'Panel');
    this.drawWarmPanelBackground(panel, width, height, 20);

    // 标题（深色文字，适配浅色背景）
    const titleLabel = this.createLabel(popup, 'PopupTitle', title, 36, new Color(80, 65, 40));
    titleLabel.node.setPosition(0, height / 2 - 40, 0);

    return popup;
  }

  /** 关闭菜单弹框并清理引用 */
  private dismissMenuPopup(popup: Node): void {
    if (this.menuPopup === popup) {
      this.menuPopup = null;
    }
    popup.destroy();
  }

  private showSettings(): void {
    this.state = GameState.Settings;
    this.hideAllViews();
    // 先销毁后激活：settingsView 处于非激活状态时清理旧子节点
    this.safeDestroyAllChildren(this.settingsView);
    this.crossFadeView(this.getCurrentView(), this.settingsView, 0.3);
    this.buildSettingsUI();
  }

  private buildSettingsUI(): void {
    const settings = this.context.getSettings();

    const bg = this.createGraphics(this.settingsView, 'Bg');
    this.drawPageBackground(bg);

    const titleBar = this.createGraphics(this.settingsView, 'TitleBar');
    this.drawTitleBarGradient(titleBar, 120);

    // 标题 + 齿轮图标（图标在文字左侧）
    const titleIcon = new Node('TitleIcon');
    titleIcon.setParent(this.settingsView);
    titleIcon.layer = UI_2D_LAYER;
    titleIcon.addComponent(UITransform).setContentSize(32, 32);
    titleIcon.setPosition(-62, DESIGN_HEIGHT / 2 - 60, 0);
    const titleIconGfx = titleIcon.addComponent(Graphics);
    titleIconGfx.fillColor = C.text.onBrand;
    titleIconGfx.strokeColor = C.text.onBrand;
    titleIconGfx.lineWidth = 2.2;
    drawIcon(titleIconGfx, 'settings', 0, 0, 28);

    const title = this.createLabel(this.settingsView, 'Title', '设置', 32, C.text.onBrand);
    title.node.setPosition(16, DESIGN_HEIGHT / 2 - 60, 0);

    const backBtn = this.createButton(this.settingsView, 'Back', '← 返回', 100, 44, () => this.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 70, DESIGN_HEIGHT / 2 - 60, 0);

    const soundToggle = this.createToggle(this.settingsView, '音效', settings.soundEnabled, (on) => {
      this.context.updateSettings({ soundEnabled: on });
      this.audio.updateSettings(this.context.getSettings());
      if (on) this.audio.playEffect('sfx-button', 0.5);
    }, 'speaker');
    soundToggle.setPosition(0, 100, 0);

    const vibrationToggle = this.createToggle(this.settingsView, '震动', settings.vibrationEnabled, (on) => {
      this.context.updateSettings({ vibrationEnabled: on });
      if (on) this.context.vibrate(20);
    }, 'vibrate');
    vibrationToggle.setPosition(0, 0, 0);

    // 重置进度按钮
    const resetBtn = this.createIconTextButton(
      this.settingsView, 'Reset', 'refresh', '重置游戏进度', 280, 50, () => this.confirmResetProgress(),
    );
    resetBtn.setPosition(0, -200, 0);
    const resetGfx = resetBtn.getComponent(Graphics);
    if (resetGfx) {
      resetGfx.fillColor = C.semantic.danger;
      resetGfx.roundRect(-140, -25, 280, 50, 25);
      resetGfx.fill();
    }

    const versionLabel = this.createLabel(this.settingsView, 'Version', '版本 1.0.0', 14, DT.textMuted);
    versionLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 50, 0);
  }

  private createToggle(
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

    const labelNode = this.createLabel(node, 'Label', label, 22, C.text.primary);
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

  private confirmResetProgress(): void {
    const overlay = new Node('ConfirmOverlay');
    overlay.setParent(this.settingsView);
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

    const title = this.createLabel(panelNode, 'CTitle', '确认重置？', Tokens.fontSize.md, C.text.onBrand);
    title.node.setPosition(0, 80, 0);

    const desc = this.createLabel(panelNode, 'CDesc', '所有关卡进度和图鉴将被清除', Tokens.fontSize.xs, withAlpha(C.text.onDark, 190));
    desc.node.setPosition(0, 30, 0);

    const yesBtn = this.createButton(panelNode, 'Yes', '确认重置', 180, 44, () => {
      GameContext.resetProgressForTesting(this.context);
      this.scheduleOnce(() => this.showMenu());
    });
    yesBtn.setPosition(-100, -60, 0);
    const yesGfx = yesBtn.getComponent(Graphics);
    if (yesGfx) {
      yesGfx.fillColor = C.semantic.danger;
      yesGfx.roundRect(-90, -22, 180, 44, 22);
      yesGfx.fill();
    }

    const noBtn = this.createButton(panelNode, 'No', '取消', 180, 44, () => {
      this.clearTouchListenersRecursive(overlay);
      this.scheduleOnce(() => overlay.destroy());
    });
    noBtn.setPosition(100, -60, 0);
  }

  // ==================== UI Helpers ====================

  /**
   * 递归移除节点及其所有子节点上的触摸事件监听器。
   * 必须在 destroyAllChildren() 之前调用，防止 Cocos 引擎的
   * PointerEventDispatcher 持有已销毁节点的残留处理器
   * 导致 _sortPointerEventProcessorList 访问 null camera 崩溃。
   */
  private clearTouchListenersRecursive(node: Node): void {
    node.off(Node.EventType.TOUCH_START);
    node.off(Node.EventType.TOUCH_MOVE);
    node.off(Node.EventType.TOUCH_END);
    node.off(Node.EventType.TOUCH_CANCEL);
    for (const child of node.children) {
      this.clearTouchListenersRecursive(child);
    }
  }

  /**
   * 安全销毁所有子节点：先递归移除触摸监听器，再销毁。
   */
  private safeDestroyAllChildren(node: Node): void {
    for (const child of node.children) {
      this.clearTouchListenersRecursive(child);
      tween(child).stop();
    }
    node.destroyAllChildren();
  }

  /**
   * 绘制品牌渐变标题栏（primary → primaryDark），全视图标题栏共享。
   * @param gfx 目标 Graphics
   * @param barHeight 标题栏高度（从屏幕顶部算起）
   */
  private drawTitleBarGradient(gfx: Graphics, barHeight: number): void {
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      gfx.fillColor = lerpColor(C.brand.primary, C.brand.primaryDark, t);
      const yTop = DESIGN_HEIGHT / 2 - (barHeight / steps) * i;
      gfx.rect(-DESIGN_WIDTH / 2, yTop - barHeight / steps, DESIGN_WIDTH, barHeight / steps + 1);
      gfx.fill();
    }
  }

  /**
   * 绘制统一冷调近白渐变页面背景（Tokens.color.surface.page → pageDark）
   * 8 段渐变 + 品牌色微光纹理，全页面共享，改此处即全局换肤。
   */
  private drawPageBackground(gfx: Graphics, width: number = DESIGN_WIDTH, height: number = DESIGN_HEIGHT): void {
    const from = C.surface.page;
    const to = C.surface.pageDark;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      gfx.fillColor = lerpColor(from, to, t);
      const yTop = height / 2 - (height / steps) * i;
      gfx.rect(-width / 2, yTop - height / steps, width, height / steps + 1);
      gfx.fill();
    }
    // 品牌色微光纹理点（替代原纯白点，更统一）
    gfx.fillColor = withAlpha(C.brand.primary, 8);
    for (let i = 0; i < 20; i++) {
      const x = -width / 2 + Math.random() * width;
      const y = -height / 2 + Math.random() * height;
      gfx.circle(x, y, 3 + Math.random() * 5);
      gfx.fill();
    }
    // 底部品牌色微投影
    gfx.fillColor = withAlpha(C.brand.primaryDark, 12);
    gfx.rect(-width / 2, -height / 2, width, height * 0.3);
    gfx.fill();
  }

  /**
   * 绘制统一冷调近白面板背景（与页面背景协调）
   * 用于弹框/浮层面板，品牌色描边 + 顶部高光，全浮层共享。
   */
  private drawWarmPanelBackground(gfx: Graphics, width: number, height: number, cornerRadius: number = Tokens.radius.lg): void {
    const from = C.surface.card;
    const to = C.surface.sunken;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      gfx.fillColor = lerpColor(from, to, t);
      const yTop = height / 2 - (height / steps) * i;
      gfx.rect(-width / 2, yTop - height / steps, width, height / steps + 1);
      gfx.fill();
    }
    // 品牌色细微描边
    gfx.strokeColor = withAlpha(C.brand.primary, 90);
    gfx.lineWidth = 1.5;
    gfx.roundRect(-width / 2, -height / 2, width, height, cornerRadius);
    gfx.stroke();
    // 顶部高光
    gfx.fillColor = withAlpha(C.surface.card, 210);
    gfx.roundRect(-width / 2 + 5, height / 2 - 5, width - 10, 10, 5);
    gfx.fill();
  }

  private createGraphics(parent: Node, name: string): Graphics {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    node.setPosition(0, 0, 0);
    return node.addComponent(Graphics);
  }

  private createLabel(parent: Node, name: string, text: string, fontSize: number, color: Color): Label {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(400, fontSize + 10);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.color = color;
    label.overflow = Overflow.NONE;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    label.verticalAlign = VerticalTextAlignment.CENTER;
    node.setPosition(0, 0, 0);
    return label;
  }

  /**
   * 创建带矢量图标的文字按钮（图标在文字左侧）。
   * 替代 emoji 前缀，跨平台渲染一致。
   * @param parent 父节点
   * @param name 节点名
   * @param icon 矢量图标名
   * @param text 按钮文字
   * @param w 按钮宽
   * @param h 按钮高
   * @param onClick 点击回调
   * @param iconSize 图标边长（默认按按钮高度自适应）
   * @param iconColor 图标颜色（默认白）
   */
  private createIconTextButton(
    parent: Node,
    name: string,
    icon: IconName,
    text: string,
    w: number,
    h: number,
    onClick: () => void,
    iconSize?: number,
    iconColor?: Color,
  ): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    node.addComponent(UITransform).setContentSize(w, h);

    const gfx = node.addComponent(Graphics);
    gfx.fillColor = C.text.secondary;
    gfx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    gfx.fill();

    // ── 排版：图标 + 文字作为一组整体居中 ──
    // 中文字符宽度约为字号的 1.0 倍，这里按 0.95 估算，宁可略窄也不要溢出按钮
    const size = iconSize ?? Math.min(h * 0.5, 30);
    const gap = size * 0.4;
    const textWidth = text.length * (Tokens.fontSize.md * 0.95);
    const groupWidth = size + gap + textWidth;
    // 整组左边缘（相对按钮中心）
    const groupLeft = -groupWidth / 2;
    const iconCenterX = groupLeft + size / 2;
    const labelCenterX = groupLeft + size + gap + textWidth / 2;

    const label = this.createLabel(node, 'Label', text, Tokens.fontSize.md, C.text.onBrand);
    label.node.setPosition(labelCenterX, 0, 0);
    label.node.getComponent(UITransform)!.setContentSize(Math.max(textWidth, 40), h);

    gfx.fillColor = iconColor ?? C.text.onBrand;
    gfx.strokeColor = iconColor ?? C.text.onBrand;
    gfx.lineWidth = 2.2;
    drawIcon(gfx, icon, iconCenterX, 0, size);

    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  private createButton(parent: Node, name: string, text: string, w: number, h: number, onClick: () => void): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(w, h);

    const gfx = node.addComponent(Graphics);
    gfx.fillColor = C.text.secondary;
    gfx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    gfx.fill();

    const label = this.createLabel(node, 'Label', text, Tokens.fontSize.md, C.text.onBrand);
    label.node.setPosition(0, 0, 0);

    // 统一按压微动效：按下回弹缩小，抬起/取消恢复（onClick 时机不变，保持游戏逻辑即时性）
    node.on(Node.EventType.TOUCH_START, () => {
      tween(node).stop();
      tween(node).to(Tokens.motion.fast, { scale: new Vec3(0.95, 0.95, 1) }, { easing: 'sineOut' }).start();
    });
    const release = () => {
      tween(node).stop();
      tween(node).to(Tokens.motion.normal, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    };
    node.on(Node.EventType.TOUCH_END, release);
    node.on(Node.EventType.TOUCH_CANCEL, release);
    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  private createIconButton(parent: Node, name: string, icon: string, x: number, y: number, onClick: () => void): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    // 纯图标按钮，无圆形背景，60x60 点击区域
    ut.setContentSize(60, 60);
    node.setPosition(x, y, 0);

    const label = this.createLabel(node, 'Icon', icon, 36, new Color(255, 255, 255));
    label.node.setPosition(0, 0, 0);

    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  /**
   * 创建带文字的图标按钮（用于"签到"等需要中文标签的 CTA）
   * 80x80 内部上下分两行：上图标(30pt) + 下文字(14pt)
   * 即使 emoji 渲染异常，文字依然可读
   */
  private createSignInIconButton(parent: Node, name: string, icon: string, text: string, x: number, y: number, onClick: () => void): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    // 纯图标+文字，无圆形背景，60x60 点击区域
    ut.setContentSize(60, 60);
    node.setPosition(x, y, 0);

    // 上半：图标
    const iconLabel = this.createLabel(node, 'Icon', icon, 30, new Color(255, 255, 255));
    iconLabel.node.setPosition(0, 10, 0);

    // 下半：文字
    const textLabel = this.createLabel(node, 'Text', text, 14, new Color(255, 220, 100));
    textLabel.node.setPosition(0, -16, 0);

    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  /**
   * 创建首页功能按钮（矢量图标 + 文字，带圆角玻璃质感背景）
   * 图标用 IconDrawer 自绘，跨平台一致；按钮内按钮节点自带 UITransform，触摸安全。
   */
  private createMenuFuncButton(parent: Node, icon: IconName, text: string, x: number, y: number, onClick: () => void): Node {
    const node = new Node(`FuncBtn_${text}`);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(160, 80);
    node.setPosition(x, y, 0);

    const gfx = node.addComponent(Graphics);
    // 底部投影
    gfx.fillColor = Tokens.color.shadow.soft;
    gfx.roundRect(-78, -40, 156, 76, Tokens.radius.md);
    gfx.fill();
    // 半透明玻璃底
    gfx.fillColor = withAlpha(C.surface.card, 40);
    gfx.roundRect(-78, -38, 156, 76, Tokens.radius.md);
    gfx.fill();
    // 品牌色细描边
    gfx.strokeColor = withAlpha(C.brand.primaryLight, 80);
    gfx.lineWidth = 1;
    gfx.roundRect(-78, -38, 156, 76, Tokens.radius.md);
    gfx.stroke();

    // 上半：矢量图标（白色）
    gfx.fillColor = C.text.onBrand;
    gfx.strokeColor = C.text.onBrand;
    gfx.lineWidth = 2.2;
    drawIcon(gfx, icon, 0, 12, 34);

    // 下半：文字
    const textLabel = this.createLabel(node, 'Text', text, Tokens.fontSize.base, C.text.onBrand);
    textLabel.node.setPosition(0, -23, 0);

    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  private drawStar(gfx: Graphics, cx: number, cy: number, r: number): void {
    const outerR = r;
    const innerR = r * 0.4;
    gfx.moveTo(cx, cy + outerR);
    for (let i = 1; i <= 10; i++) {
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? outerR : innerR;
      gfx.lineTo(cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad);
    }
    gfx.close();
    gfx.fill();
  }
}
