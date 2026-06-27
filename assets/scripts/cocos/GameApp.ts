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
  director,
} from 'cc';
import { levelConfigs } from '../config/levels.ts';
import { toolConfigs } from '../config/tools.ts';
import { LevelRunner } from '../domain/levelRunner.ts';
import { applyLevelResult, isLevelUnlocked } from '../domain/progress.ts';
import { ScratchBoard } from './ScratchBoard.ts';
import { GameContext, defaultSettings } from './GameContext.ts';
import { AudioManager } from './AudioManager.ts';
import type { LevelConfig, LevelResult, RepairToolType, ToolConfig } from '../domain/types.ts';

const { ccclass } = _decorator;

const DESIGN_WIDTH = 720;
const DESIGN_HEIGHT = 1280;
const BOARD_SIZE = 600;
const UI_2D_LAYER = 1 << 25;

const THEME_LABELS: Record<string, string> = {
  wall: '旧墙翻新',
  sticker: '贴纸清理',
  hole: '墙洞修补',
  floor: '木地板护理',
  furniture: '家具翻新',
  phone: '手机屏幕清洁',
};

const THEME_COLORS: Record<string, Color> = {
  wall:      new Color(180, 165, 140),
  sticker:   new Color(200, 180, 150),
  hole:      new Color(160, 150, 135),
  floor:     new Color(140, 110, 75),
  furniture: new Color(130, 90, 55),
  phone:     new Color(200, 210, 225),
};

const TOOL_ICONS: Record<RepairToolType, string> = {
  scraper: '🪚',
  brush: '🖌',
  sponge: '🧽',
  roller: '🎨',
};

enum GameState {
  Loading,
  Menu,
  Playing,
  Paused,
  Result,
  Collection,
  Settings,
}

@ccclass('GameApp')
export class GameApp extends Component {
  private state: GameState = GameState.Loading;
  private currentLevelIndex = 0;
  private context!: GameContext;
  private audio!: AudioManager;
  private runner: LevelRunner | null = null;
  private startTime = 0;
  private selectedToolIndex = 0;
  private mistakes = 0;
  private longestCombo = 0;
  private currentCombo = 0;
  private lastResult: LevelResult | null = null;
  private doubledStars = false;

  private themeTextures = new Map<string, SpriteFrame>();
  private texturesLoaded = false;
  private gameStarted = false;
  private tutorialShown = false;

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
    this.context = new GameContext();
    this.audio = AudioManager.create(this.node);
    this.audio.setup(this.context.getSettings());
    this.context.audioManager = this.audio;

    this.ensureCanvas();
    this.showLoading();
    this.preloadTextures();
  }

  private ensureCanvas(): void {
    const scene = director.getScene();
    if (!scene) return;

    let canvasNode: Node | null = scene.getChildByName('Canvas');

    if (!canvasNode) {
      const cameraNode = new Node('UICamera');
      cameraNode.layer = UI_2D_LAYER;
      const camera = cameraNode.addComponent(Camera);
      camera.projection = 0;
      camera.orthoHeight = DESIGN_HEIGHT / 2;
      camera.near = 1;
      camera.far = 2000;
      camera.priority = 1 << 30;
      camera.visibility = UI_2D_LAYER;
      cameraNode.setPosition(0, 0, 1000);
      cameraNode.setParent(scene);

      canvasNode = new Node('Canvas');
      canvasNode.layer = UI_2D_LAYER;
      const canvas = canvasNode.addComponent(Canvas);
      canvas.cameraComponent = camera;
      const canvasUT = canvasNode.addComponent(UITransform);
      canvasUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
      canvasNode.setParent(scene);
    }

    if (this.node.parent !== canvasNode) {
      this.node.setParent(canvasNode);
    }
    this.node.layer = UI_2D_LAYER;

    const ut = this.node.getComponent(UITransform) || this.node.addComponent(UITransform);
    ut.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);

    for (const view of [this.loadingView, this.menuView, this.playView, this.pauseView, this.resultView, this.collectionView, this.settingsView]) {
      view.layer = UI_2D_LAYER;
      view.setParent(this.node);
      view.active = false;
    }
    this.loadingView.active = true;
  }

  // ==================== Loading ====================

  private showLoading(): void {
    this.state = GameState.Loading;
    this.hideAllViews();
    this.loadingView.active = true;
    this.loadingView.destroyAllChildren();

    const bg = this.createGraphics(this.loadingView, 'Bg');
    bg.fillColor = new Color(245, 240, 232);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const title = this.createLabel(this.loadingView, 'Title', '万能修复大师', 48, new Color(16, 185, 129));
    title.node.setPosition(0, 100, 0);

    const subtitle = this.createLabel(this.loadingView, 'Sub', 'Repair Master', 22, new Color(120, 130, 140));
    subtitle.node.setPosition(0, 50, 0);

    const tipLabel = this.createLabel(this.loadingView, 'Tip', '正在准备修复工具...', 18, new Color(140, 145, 150));
    tipLabel.node.setPosition(0, -100, 0);

    const barBg = this.createGraphics(this.loadingView, 'BarBg');
    barBg.fillColor = new Color(220, 215, 205);
    barBg.roundRect(-150, -200, 300, 16, 8);
    barBg.fill();

    const bar = this.createGraphics(this.loadingView, 'Bar');
    barBg.fillColor = new Color(16, 185, 129);
    bar.roundRect(-150, -200, 0, 16, 8);
    bar.fill();
  }

  private updateLoadingProgress(pct: number): void {
    const bar = this.loadingView.getChildByName('Bar')?.getComponent(Graphics);
    if (!bar) return;
    bar.clear();
    bar.fillColor = new Color(16, 185, 129);
    bar.roundRect(-150, -200, 300 * pct, 16, 8);
    bar.fill();
  }

  private preloadTextures(): void {
    const themes = ['wall', 'sticker', 'hole', 'floor', 'furniture', 'phone'];
    let loaded = 0;
    const total = themes.length;

    const onProgress = () => {
      loaded++;
      this.updateLoadingProgress(loaded / total);
      if (loaded >= total) {
        this.texturesLoaded = true;
        this.startGame();
      }
    };

    for (const theme of themes) {
      resources.load(
        `textures/themes/${theme}/spriteFrame`,
        SpriteFrame,
        (err, spriteFrame) => {
          if (!err && spriteFrame) {
            this.themeTextures.set(theme, spriteFrame);
          }
          onProgress();
        },
      );
    }

    this.scheduleOnce(() => {
      if (!this.gameStarted) {
        this.startGame();
      }
    }, 3);
  }

  private startGame(): void {
    if (this.gameStarted) return;
    this.gameStarted = true;
    this.audio.playMusic('bgm-menu');
    this.showMenu();
  }

  update(): void {
    if (this.state === GameState.Playing && this.runner) {
      const elapsed = (Date.now() - this.startTime) / 1000;
      const level = levelConfigs[this.currentLevelIndex];
      const remaining = Math.max(0, level.timeLimitSeconds - elapsed);
      if (this.timerLabel) {
        const min = Math.floor(remaining / 60);
        const sec = Math.floor(remaining % 60);
        this.timerLabel.string = `${min}:${sec.toString().padStart(2, '0')}`;
        if (remaining <= 15) {
          this.timerLabel.color = new Color(239, 68, 68);
        } else {
          this.timerLabel.color = new Color(255, 200, 100);
        }
      }
      if (remaining <= 0) {
        this.finishLevel();
      }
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

  // ==================== Menu View ====================

  private showMenu(): void {
    this.state = GameState.Menu;
    this.hideAllViews();
    this.menuView.active = true;
    this.menuView.destroyAllChildren();
    this.buildMenuUI();
    this.audio.playMusic('bgm-menu');
  }

  private buildMenuUI(): void {
    const progress = this.context.loadProgress();

    const bg = this.createGraphics(this.menuView, 'Bg');
    bg.fillColor = new Color(245, 240, 232);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const titleBar = this.createGraphics(this.menuView, 'TitleBar');
    titleBar.fillColor = new Color(16, 185, 129);
    titleBar.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 180, DESIGN_WIDTH, 180);
    titleBar.fill();

    const titleLabel = this.createLabel(this.menuView, 'Title', '万能修复大师', 42, new Color(255, 255, 255));
    titleLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 90, 0);

    const subtitleLabel = this.createLabel(this.menuView, 'Subtitle', 'Repair Master', 20, new Color(200, 255, 230));
    subtitleLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 130, 0);

    const starsLabel = this.createLabel(this.menuView, 'Stars', `★ ${progress.totalStars}`, 24, new Color(245, 158, 11));
    starsLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 200, 0);

    // 右上角设置按钮
    const settingsBtn = this.createIconButton(this.menuView, 'SettingsBtn', '⚙', -DESIGN_WIDTH / 2 + 50, DESIGN_HEIGHT / 2 - 90, () => this.showSettings());
    // 左上角图鉴按钮
    const collectionBtn = this.createIconButton(this.menuView, 'CollectionBtn', '📖', DESIGN_WIDTH / 2 - 50, DESIGN_HEIGHT / 2 - 90, () => this.showCollection());

    const cols = 3;
    const cardW = 200;
    const cardH = 160;
    const gapX = 15;
    const gapY = 15;
    const startX = -((cols * cardW + (cols - 1) * gapX) / 2) + cardW / 2;
    const startY = DESIGN_HEIGHT / 2 - 350;

    levelConfigs.forEach((level, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY - row * (cardH + gapY);

      const unlocked = isLevelUnlocked(progress, level);
      const bestStars = progress.highestStarsByLevel[level.id] ?? 0;

      const card = this.createLevelCard(this.menuView, level, index, unlocked, bestStars);
      card.setPosition(x, y, 0);

      if (unlocked) {
        card.on(Node.EventType.TOUCH_END, () => {
          this.currentLevelIndex = index;
          this.showPlay();
        });
      }
    });
  }

  private createLevelCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
  ): Node {
    const card = new Node(`Level_${index + 1}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(200, 160);

    const gfx = card.addComponent(Graphics);
    if (unlocked) {
      gfx.fillColor = THEME_COLORS[level.theme] ?? new Color(200, 200, 200);
    } else {
      gfx.fillColor = new Color(180, 180, 180);
    }
    gfx.roundRect(-100, -80, 200, 160, 12);
    gfx.fill();

    gfx.strokeColor = new Color(255, 255, 255, 80);
    gfx.lineWidth = 3;
    gfx.roundRect(-100, -80, 200, 160, 12);
    gfx.stroke();

    const levelNum = this.createLabel(card, 'Num', `${index + 1}`, 36, new Color(255, 255, 255));
    levelNum.node.setPosition(0, 40, 0);

    const themeLabel = this.createLabel(card, 'Theme', THEME_LABELS[level.theme] ?? level.theme, 16, new Color(255, 255, 255, 220));
    themeLabel.node.setPosition(0, 5, 0);

    if (unlocked) {
      const starsStr = '★'.repeat(bestStars) + '☆'.repeat(5 - bestStars);
      const starsLabel = this.createLabel(card, 'Stars', starsStr, 16, new Color(255, 220, 100));
      starsLabel.node.setPosition(0, -30, 0);

      if (bestStars === 0) {
        const playLabel = this.createLabel(card, 'Play', '点击开始', 14, new Color(255, 255, 255, 200));
        playLabel.node.setPosition(0, -58, 0);
      }
    } else {
      const lockLabel = this.createLabel(card, 'Lock', '🔒', 28, new Color(255, 255, 255, 180));
      lockLabel.node.setPosition(0, -30, 0);
      const reqStars = (level.chapter - 1) * 8;
      const reqLabel = this.createLabel(card, 'Req', `需${reqStars}★`, 12, new Color(255, 255, 255, 160));
      reqLabel.node.setPosition(0, -58, 0);
    }

    return card;
  }

  // ==================== Play View ====================

  private showPlay(): void {
    this.state = GameState.Playing;
    this.hideAllViews();
    this.playView.active = true;
    this.playView.destroyAllChildren();
    this.buildPlayUI();

    const level = levelConfigs[this.currentLevelIndex];
    this.runner = new LevelRunner({ level, tools: toolConfigs });
    this.runner.start();
    this.startTime = Date.now();
    this.mistakes = 0;
    this.longestCombo = 0;
    this.currentCombo = 0;
    this.doubledStars = false;

    this.context.analytics.track('level_start', {
      level_id: level.id,
      chapter: level.chapter,
      theme: level.theme,
    });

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
    boardNode.setPosition(0, 80, 0);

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
        onCombo: (combo) => this.onCombo(combo),
      },
      this.themeTextures.get(level.theme) ?? null,
      this.context,
      this.audio,
    );

    this.updateToolButtons();

    // 新手引导：第1关首次进入时
    if (this.currentLevelIndex === 0 && !this.tutorialShown) {
      this.tutorialShown = true;
      this.showTutorial();
    }
  }

  private showTutorial(): void {
    const overlay = new Node('Tutorial');
    overlay.setParent(this.playView);
    overlay.layer = UI_2D_LAYER;
    const overlayUT = overlay.addComponent(UITransform);
    overlayUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.setPosition(0, 0, 0);

    const bg = overlay.addComponent(Graphics);
    bg.fillColor = new Color(0, 0, 0, 180);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const tip1 = this.createLabel(overlay, 'Tip1', '👆 拖动手指刮除污渍', 28, new Color(255, 255, 255));
    tip1.node.setPosition(0, 120, 0);

    const tip2 = this.createLabel(overlay, 'Tip2', '刮到目标覆盖率即可通关', 20, new Color(220, 220, 220));
    tip2.node.setPosition(0, 70, 0);

    const tip3 = this.createLabel(overlay, 'Tip3', '⚠ 红色高亮的工具不适用于本关', 18, new Color(255, 200, 150));
    tip3.node.setPosition(0, 20, 0);

    const tip4 = this.createLabel(overlay, 'Tip4', '点击空白处开始', 22, new Color(16, 185, 129));
    tip4.node.setPosition(0, -80, 0);

    overlay.on(Node.EventType.TOUCH_END, () => {
      overlay.destroy();
    });
  }

  private buildPlayUI(): void {
    const level = levelConfigs[this.currentLevelIndex];

    const bg = this.createGraphics(this.playView, 'Bg');
    bg.fillColor = new Color(30, 35, 40);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const topBar = this.createGraphics(this.playView, 'TopBar');
    topBar.fillColor = new Color(40, 48, 55);
    topBar.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 100, DESIGN_WIDTH, 100);
    topBar.fill();

    const levelTitle = this.createLabel(this.playView, 'LevelTitle', level.title, 24, new Color(255, 255, 255));
    levelTitle.node.setPosition(0, DESIGN_HEIGHT / 2 - 35, 0);

    this.timerLabel = this.createLabel(this.playView, 'Timer', '0:00', 28, new Color(255, 200, 100));
    this.timerLabel.node.setPosition(-DESIGN_WIDTH / 2 + 60, DESIGN_HEIGHT / 2 - 35, 0);

    this.comboLabel = this.createLabel(this.playView, 'Combo', '', 20, new Color(100, 255, 150));
    this.comboLabel.node.setPosition(DESIGN_WIDTH / 2 - 60, DESIGN_HEIGHT / 2 - 35, 0);

    const progressBarBg = this.createGraphics(this.playView, 'ProgressBg');
    progressBarBg.fillColor = new Color(60, 68, 75);
    progressBarBg.roundRect(-280, DESIGN_HEIGHT / 2 - 85, 560, 24, 12);
    progressBarBg.fill();

    this.coverageBar = this.createGraphics(this.playView, 'ProgressBar');
    this.coverageLabel = this.createLabel(this.playView, 'CoverageLabel', '0%', 16, new Color(255, 255, 255));
    this.coverageLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 73, 0);

    const targetLabel = this.createLabel(
      this.playView,
      'TargetLabel',
      `目标: ${Math.round(level.targetCoverage * 100)}%`,
      14,
      new Color(180, 180, 180),
    );
    targetLabel.node.setPosition(0, DESIGN_HEIGHT / 2 - 110, 0);

    const pauseBtn = this.createButton(this.playView, 'PauseBtn', '⏸ 暂停', 100, 44, () => this.showPause());
    pauseBtn.setPosition(0, -DESIGN_HEIGHT / 2 + 40, 0);

    const finishBtn = this.createButton(this.playView, 'FinishBtn', '完成修复', 200, 50, () => this.finishLevel());
    finishBtn.setPosition(0, -DESIGN_HEIGHT / 2 + 100, 0);
    const finishGfx = finishBtn.getComponent(Graphics);
    if (finishGfx) {
      finishGfx.fillColor = new Color(16, 185, 129);
      finishGfx.roundRect(-100, -25, 200, 50, 25);
      finishGfx.fill();
    }

    this.buildToolbar();
  }

  private buildToolbar(): void {
    const level = levelConfigs[this.currentLevelIndex];
    const progress = this.context.loadProgress();
    const availableTools = toolConfigs.filter((t) => progress.totalStars >= t.unlockStars);

    const toolbarBg = this.createGraphics(this.playView, 'ToolbarBg');
    toolbarBg.fillColor = new Color(40, 48, 55);
    toolbarBg.roundRect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, 140, 20);
    toolbarBg.fill();

    const toolbarLabel = this.createLabel(this.playView, 'ToolbarLabel', '工具', 14, new Color(150, 160, 170));
    toolbarLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 115, 0);

    this.toolButtons = [];
    const btnSize = 80;
    const gap = 20;
    const totalW = availableTools.length * btnSize + (availableTools.length - 1) * gap;
    const startX = -totalW / 2 + btnSize / 2;

    availableTools.forEach((tool, index) => {
      const isAllowed = level.allowedTools.includes(tool.type);
      const btn = new Node(`Tool_${tool.type}`);
      btn.setParent(this.playView);
      btn.layer = UI_2D_LAYER;
      const ut = btn.addComponent(UITransform);
      ut.setContentSize(btnSize, btnSize);
      btn.setPosition(startX + index * (btnSize + gap), -DESIGN_HEIGHT / 2 + 60, 0);

      const gfx = btn.addComponent(Graphics);
      gfx.fillColor = index === 0 ? new Color(16, 185, 129) : new Color(60, 68, 75);
      gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 10);
      gfx.fill();

      if (!isAllowed) {
        gfx.fillColor = new Color(255, 100, 100, 60);
        gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 10);
        gfx.fill();
      }

      const iconLabel = this.createLabel(btn, 'Icon', TOOL_ICONS[tool.type] ?? '?', 32, new Color(255, 255, 255));
      iconLabel.node.setPosition(0, 8, 0);

      const nameLabel = this.createLabel(btn, 'Name', tool.displayName, 11, new Color(255, 255, 255, 200));
      nameLabel.node.setPosition(0, -22, 0);

      btn.on(Node.EventType.TOUCH_END, () => {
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

    this.toolButtons.forEach((btn, index) => {
      const gfx = btn.getComponent(Graphics);
      if (!gfx) return;

      gfx.clear();
      gfx.fillColor = index === this.selectedToolIndex
        ? new Color(16, 185, 129)
        : new Color(60, 68, 75);
      const btnSize = 80;
      gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 10);
      gfx.fill();

      const level = levelConfigs[this.currentLevelIndex];
      const tool = availableTools[index];
      if (tool && !level.allowedTools.includes(tool.type)) {
        gfx.fillColor = new Color(255, 100, 100, 60);
        gfx.roundRect(-btnSize / 2, -btnSize / 2, btnSize, btnSize, 10);
        gfx.fill();
      }
    });
  }

  private onCoverageUpdate(coverage: number): void {
    if (this.coverageBar) {
      this.coverageBar.clear();
      const pct = Math.min(1, coverage);
      this.coverageBar.fillColor = new Color(16, 185, 129);
      this.coverageBar.roundRect(-280, DESIGN_HEIGHT / 2 - 85, 560 * pct, 24, 12);
      this.coverageBar.fill();
    }
    if (this.coverageLabel) {
      this.coverageLabel.string = `${Math.round(coverage * 100)}%`;
    }

    const level = levelConfigs[this.currentLevelIndex];
    if (coverage >= level.targetCoverage) {
      this.finishLevel();
    }
  }

  private onToolUse(toolType: RepairToolType, isCorrect: boolean): void {
    this.context.analytics.track('tool_use', {
      tool: toolType,
      correct: isCorrect,
      level_id: levelConfigs[this.currentLevelIndex].id,
    });
  }

  private onMistake(): void {
    this.mistakes++;
    this.currentCombo = 0;
    if (this.comboLabel) {
      this.comboLabel.string = '';
    }
    this.audio.playEffect('sfx-mistake', 0.5);
  }

  private onCombo(combo: number): void {
    this.currentCombo = combo;
    this.longestCombo = Math.max(this.longestCombo, combo);
    if (this.comboLabel && combo >= 3) {
      this.comboLabel.string = `连击 x${combo}`;
      if (combo === 3 || combo === 5 || combo === 10) {
        this.audio.playEffect('sfx-combo', 0.6);
      }
    } else if (this.comboLabel) {
      this.comboLabel.string = '';
    }
  }

  private finishLevel(): void {
    if (!this.runner) return;
    this.lastResult = this.runner.finish();
    this.showResult();
  }

  // ==================== Pause View ====================

  private showPause(): void {
    this.state = GameState.Paused;
    this.pauseView.active = true;
    this.pauseView.destroyAllChildren();
    this.buildPauseUI();
  }

  private buildPauseUI(): void {
    const overlay = this.createGraphics(this.pauseView, 'Overlay');
    overlay.fillColor = new Color(0, 0, 0, 180);
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    const panel = this.createGraphics(this.pauseView, 'Panel');
    panel.fillColor = new Color(40, 48, 55);
    panel.roundRect(-200, -220, 400, 440, 20);
    panel.fill();

    const title = this.createLabel(this.pauseView, 'Title', '游戏暂停', 32, new Color(255, 255, 255));
    title.node.setPosition(0, 150, 0);

    const resumeBtn = this.createButton(this.pauseView, 'Resume', '继续游戏', 280, 56, () => this.resumeGame());
    resumeBtn.setPosition(0, 60, 0);
    const resumeGfx = resumeBtn.getComponent(Graphics);
    if (resumeGfx) {
      resumeGfx.fillColor = new Color(16, 185, 129);
      resumeGfx.roundRect(-140, -28, 280, 56, 28);
      resumeGfx.fill();
    }

    const restartBtn = this.createButton(this.pauseView, 'Restart', '重新开始', 280, 50, () => this.showPlay());
    restartBtn.setPosition(0, -10, 0);

    const menuBtn = this.createButton(this.pauseView, 'Menu', '返回主页', 280, 50, () => this.showMenu());
    menuBtn.setPosition(0, -80, 0);
  }

  private resumeGame(): void {
    this.pauseView.active = false;
    this.state = GameState.Playing;
    // 调整 startTime 补偿暂停期间的时间消耗（简化处理）
    this.startTime = Date.now() - (this.runner ? 0 : 0);
  }

  // ==================== Result View ====================

  private showResult(): void {
    this.state = GameState.Result;
    this.hideAllViews();
    this.resultView.active = true;
    this.resultView.destroyAllChildren();
    this.buildResultUI();
  }

  private buildResultUI(): void {
    const result = this.lastResult;
    if (!result) return;

    const bg = this.createGraphics(this.resultView, 'Bg');
    bg.fillColor = new Color(25, 30, 35);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const panel = this.createGraphics(this.resultView, 'Panel');
    panel.fillColor = new Color(40, 48, 55);
    panel.roundRect(-320, -480, 640, 960, 20);
    panel.fill();

    const titleLabel = this.createLabel(
      this.resultView,
      'ResultTitle',
      result.completed ? '修复完成!' : '修复失败',
      36,
      result.completed ? new Color(16, 185, 129) : new Color(239, 68, 68),
    );
    titleLabel.node.setPosition(0, 400, 0);

    const level = levelConfigs[this.currentLevelIndex];
    const levelLabel = this.createLabel(this.resultView, 'LevelName', level.title, 22, new Color(200, 210, 220));
    levelLabel.node.setPosition(0, 350, 0);

    const starsGfx = this.createGraphics(this.resultView, 'StarsGfx');
    const starSize = 50;
    const starGap = 15;
    const starTotal = 5 * starSize + 4 * starGap;
    for (let i = 0; i < 5; i++) {
      const x = -starTotal / 2 + i * (starSize + starGap) + starSize / 2;
      starsGfx.fillColor = i < result.stars
        ? new Color(245, 158, 11)
        : new Color(70, 75, 80);
      this.drawStar(starsGfx, x, 280, starSize / 2);
    }

    const statsY = 190;
    const lineHeight = 45;
    const stats = [
      ['覆盖率', `${Math.round(result.coverage * 100)}%`],
      ['通关时间', `${result.elapsedSeconds}秒`],
      ['错误次数', `${result.mistakes}`],
      ['最长连击', `${result.longestCombo}`],
    ];

    stats.forEach((stat, index) => {
      const y = statsY - index * lineHeight;
      const keyLabel = this.createLabel(this.resultView, `StatKey${index}`, stat[0], 18, new Color(160, 170, 180));
      keyLabel.node.setPosition(-120, y, 0);
      keyLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 30);
      keyLabel.horizontalAlign = HorizontalTextAlignment.LEFT;

      const valLabel = this.createLabel(this.resultView, `StatVal${index}`, stat[1], 20, new Color(255, 255, 255));
      valLabel.node.setPosition(120, y, 0);
      valLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 30);
      valLabel.horizontalAlign = HorizontalTextAlignment.RIGHT;
    });

    if (result.completed) {
      const progress = this.context.loadProgress();
      const { progress: newProgress, unlocks } = applyLevelResult(progress, level, result, toolConfigs);
      this.context.saveProgress(newProgress);

      if (unlocks.newAlbumEntries.length > 0) {
        const unlockLabel = this.createLabel(
          this.resultView,
          'Unlock',
          `🎉 解锁图鉴: ${level.title}`,
          16,
          new Color(100, 255, 150),
        );
        unlockLabel.node.setPosition(0, -10, 0);
        unlocks.newAlbumEntries.forEach((entry) => {
          this.context.analytics.track('collection_unlock', { type: 'album', id: entry });
        });
      }

      if (unlocks.newToolSkins.length > 0) {
        const skinLabel = this.createLabel(
          this.resultView,
          'SkinUnlock',
          `🎨 解锁工具皮肤!`,
          16,
          new Color(100, 200, 255),
        );
        skinLabel.node.setPosition(0, -40, 0);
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

    // 双倍星星广告按钮（仅当广告开启且本关3星以上）
    const canDoubleStars = result.completed && result.stars >= 1 && !this.doubledStars &&
      this.context.ads.canShowRewardedVideo('doubleStars');
    if (canDoubleStars) {
      const adBtn = this.createButton(
        this.resultView,
        'AdBtn',
        '📺 看广告双倍星星',
        280,
        50,
        () => this.watchAdForDoubleStars(),
      );
      adBtn.setPosition(0, -110, 0);
      const adGfx = adBtn.getComponent(Graphics);
      if (adGfx) {
        adGfx.fillColor = new Color(245, 158, 11);
        adGfx.roundRect(-140, -25, 280, 50, 25);
        adGfx.fill();
      }
    }

    // 分享按钮
    const shareBtn = this.createButton(
      this.resultView,
      'ShareBtn',
      '📤 分享战绩',
      280,
      44,
      () => this.shareResult(),
    );
    shareBtn.setPosition(0, -170, 0);
    const shareGfx = shareBtn.getComponent(Graphics);
    if (shareGfx) {
      shareGfx.fillColor = new Color(59, 130, 246);
      shareGfx.roundRect(-140, -22, 280, 44, 22);
      shareGfx.fill();
    }

    const nextBtn = this.createButton(
      this.resultView,
      'NextBtn',
      result.completed ? '下一关' : '重试',
      200,
      50,
      () => {
        if (result.completed && this.currentLevelIndex < levelConfigs.length - 1) {
          this.currentLevelIndex++;
        }
        this.showPlay();
      },
    );
    nextBtn.setPosition(0, -240, 0);
    const nextGfx = nextBtn.getComponent(Graphics);
    if (nextGfx) {
      nextGfx.fillColor = new Color(16, 185, 129);
      nextGfx.roundRect(-100, -25, 200, 50, 25);
      nextGfx.fill();
    }

    const menuBtn = this.createButton(
      this.resultView,
      'MenuBtn',
      '返回主页',
      200,
      44,
      () => this.showMenu(),
    );
    menuBtn.setPosition(0, -310, 0);
    const menuGfx = menuBtn.getComponent(Graphics);
    if (menuGfx) {
      menuGfx.fillColor = new Color(60, 68, 75);
      menuGfx.roundRect(-100, -22, 200, 44, 22);
      menuGfx.fill();
    }
  }

  private watchAdForDoubleStars(): void {
    const adResult = this.context.ads.requestRewardedVideo('doubleStars');
    if (adResult === 'ready') {
      // 广告已就位，模拟奖励发放（实际环境由平台回调）
      this.doubledStars = true;
      // 重新结算：在原基础上叠加同样星数
      if (this.lastResult && this.lastResult.completed) {
        const progress = this.context.loadProgress();
        const level = levelConfigs[this.currentLevelIndex];
        const bonusResult: LevelResult = {
          ...this.lastResult,
          stars: this.lastResult.stars,
        };
        // 双倍奖励：额外再 apply 一次
        const { progress: newProgress } = applyLevelResult(progress, level, bonusResult, toolConfigs);
        this.context.saveProgress(newProgress);
        this.audio.playEffect('sfx-reward', 0.7);
        // 刷新界面
        this.buildResultUI();
      }
    }
  }

  private shareResult(): void {
    if (!this.lastResult) return;
    const level = levelConfigs[this.currentLevelIndex];
    const title = `我在《万能修复大师》${level.title}获得了${this.lastResult.stars}星！`;
    this.context.share(
      title,
      level.shareCardAsset || '',
      `stars=${this.lastResult.stars}&level=${level.id}`,
    );
  }

  // ==================== Collection View ====================

  private showCollection(): void {
    this.state = GameState.Collection;
    this.hideAllViews();
    this.collectionView.active = true;
    this.collectionView.destroyAllChildren();
    this.buildCollectionUI();
  }

  private buildCollectionUI(): void {
    const progress = this.context.loadProgress();

    const bg = this.createGraphics(this.collectionView, 'Bg');
    bg.fillColor = new Color(245, 240, 232);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const titleBar = this.createGraphics(this.collectionView, 'TitleBar');
    titleBar.fillColor = new Color(16, 185, 129);
    titleBar.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 120, DESIGN_WIDTH, 120);
    titleBar.fill();

    const title = this.createLabel(this.collectionView, 'Title', '📖 修复图鉴', 32, new Color(255, 255, 255));
    title.node.setPosition(0, DESIGN_HEIGHT / 2 - 60, 0);

    const backBtn = this.createButton(this.collectionView, 'Back', '← 返回', 100, 44, () => this.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 70, DESIGN_HEIGHT / 2 - 60, 0);

    // 图鉴条目（每关一个）
    const section1Title = this.createLabel(this.collectionView, 'S1', '🏆 关卡图鉴', 22, new Color(60, 70, 80));
    section1Title.node.setPosition(0, DESIGN_HEIGHT / 2 - 180, 0);

    const albumCols = 4;
    const albumCardSize = 130;
    const albumGap = 10;
    const albumStartY = DESIGN_HEIGHT / 2 - 230;

    levelConfigs.forEach((level, index) => {
      const col = index % albumCols;
      const row = Math.floor(index / albumCols);
      const x = -((albumCols * albumCardSize + (albumCols - 1) * albumGap) / 2) + col * (albumCardSize + albumGap) + albumCardSize / 2;
      const y = albumStartY - row * (albumCardSize + albumGap) - albumCardSize / 2;

      const unlocked = progress.unlockedAlbumEntries.includes(`album.${level.id}`);
      const card = this.createCollectionCard(this.collectionView, level.title, THEME_LABELS[level.theme] ?? '', unlocked, albumCardSize);
      card.setPosition(x, y, 0);
    });

    // 工具皮肤
    const skinY = albumStartY - Math.ceil(levelConfigs.length / albumCols) * (albumCardSize + albumGap) - 40;
    const section2Title = this.createLabel(this.collectionView, 'S2', '🎨 工具皮肤', 22, new Color(60, 70, 80));
    section2Title.node.setPosition(0, skinY, 0);

    toolConfigs.forEach((tool, index) => {
      const x = -((toolConfigs.length * 130 + (toolConfigs.length - 1) * 10) / 2) + index * 140 + 65;
      const y = skinY - 90;
      const unlocked = progress.unlockedToolSkins.includes(tool.skinId);
      const card = this.createCollectionCard(this.collectionView, tool.displayName, TOOL_ICONS[tool.type] ?? '', unlocked, 130);
      card.setPosition(x, y, 0);
    });

    // 统计信息
    const statsY = skinY - 200;
    const statsBox = this.createGraphics(this.collectionView, 'StatsBox');
    statsBox.fillColor = new Color(255, 255, 255, 200);
    statsBox.roundRect(-300, statsY - 80, 600, 100, 12);
    statsBox.fill();

    const statsText = `总星数: ${progress.totalStars}   图鉴: ${progress.unlockedAlbumEntries.length}/20   皮肤: ${progress.unlockedToolSkins.length}/${toolConfigs.length}`;
    const statsLabel = this.createLabel(this.collectionView, 'Stats', statsText, 16, new Color(60, 70, 80));
    statsLabel.node.setPosition(0, statsY - 30, 0);
  }

  private createCollectionCard(parent: Node, name: string, icon: string, unlocked: boolean, size: number): Node {
    const card = new Node(`Card_${name}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(size, size);

    const gfx = card.addComponent(Graphics);
    if (unlocked) {
      gfx.fillColor = new Color(255, 255, 255);
    } else {
      gfx.fillColor = new Color(200, 200, 200);
    }
    gfx.roundRect(-size / 2, -size / 2, size, size, 10);
    gfx.fill();

    const iconLabel = this.createLabel(card, 'Icon', unlocked ? icon : '❓', unlocked ? 36 : 28, new Color(60, 70, 80));
    iconLabel.node.setPosition(0, 15, 0);

    const nameLabel = this.createLabel(card, 'Name', unlocked ? name : '???', 13, new Color(80, 85, 90));
    nameLabel.node.setPosition(0, -30, 0);

    return card;
  }

  // ==================== Settings View ====================

  private showSettings(): void {
    this.state = GameState.Settings;
    this.hideAllViews();
    this.settingsView.active = true;
    this.settingsView.destroyAllChildren();
    this.buildSettingsUI();
  }

  private buildSettingsUI(): void {
    const settings = this.context.getSettings();

    const bg = this.createGraphics(this.settingsView, 'Bg');
    bg.fillColor = new Color(245, 240, 232);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const titleBar = this.createGraphics(this.settingsView, 'TitleBar');
    titleBar.fillColor = new Color(16, 185, 129);
    titleBar.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 120, DESIGN_WIDTH, 120);
    titleBar.fill();

    const title = this.createLabel(this.settingsView, 'Title', '⚙ 设置', 32, new Color(255, 255, 255));
    title.node.setPosition(0, DESIGN_HEIGHT / 2 - 60, 0);

    const backBtn = this.createButton(this.settingsView, 'Back', '← 返回', 100, 44, () => this.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 70, DESIGN_HEIGHT / 2 - 60, 0);

    const soundToggle = this.createToggle(this.settingsView, '🔊 音效', settings.soundEnabled, (on) => {
      this.context.updateSettings({ soundEnabled: on });
      this.audio.updateSettings(this.context.getSettings());
      if (on) this.audio.playEffect('sfx-button', 0.5);
    });
    soundToggle.setPosition(0, 100, 0);

    const vibrationToggle = this.createToggle(this.settingsView, '📳 震动', settings.vibrationEnabled, (on) => {
      this.context.updateSettings({ vibrationEnabled: on });
      if (on) this.context.vibrate(20);
    });
    vibrationToggle.setPosition(0, 0, 0);

    // 重置进度按钮
    const resetBtn = this.createButton(this.settingsView, 'Reset', '⚠ 重置游戏进度', 280, 50, () => this.confirmResetProgress());
    resetBtn.setPosition(0, -200, 0);
    const resetGfx = resetBtn.getComponent(Graphics);
    if (resetGfx) {
      resetGfx.fillColor = new Color(239, 68, 68);
      resetGfx.roundRect(-140, -25, 280, 50, 25);
      resetGfx.fill();
    }

    const versionLabel = this.createLabel(this.settingsView, 'Version', '版本 1.0.0', 14, new Color(140, 145, 150));
    versionLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 50, 0);
  }

  private createToggle(parent: Node, label: string, value: boolean, onToggle: (on: boolean) => void): Node {
    const node = new Node(`Toggle_${label}`);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(500, 80);

    const bg = node.addComponent(Graphics);
    bg.fillColor = new Color(255, 255, 255);
    bg.roundRect(-250, -40, 500, 80, 12);
    bg.fill();

    const labelNode = this.createLabel(node, 'Label', label, 22, new Color(60, 70, 80));
    labelNode.node.setPosition(-120, 0, 0);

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
      switchGfx.fillColor = current ? new Color(16, 185, 129) : new Color(180, 185, 190);
      switchGfx.roundRect(-40, -20, 80, 40, 20);
      switchGfx.fill();
      switchGfx.fillColor = new Color(255, 255, 255);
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
    bg.fillColor = new Color(0, 0, 0, 180);
    bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    bg.fill();

    const panel = overlay.addComponent(Graphics);
    panel.fillColor = new Color(40, 48, 55);
    panel.roundRect(-250, -150, 500, 300, 20);
    panel.fill();

    const title = this.createLabel(overlay, 'CTitle', '确认重置？', 26, new Color(255, 255, 255));
    title.node.setPosition(0, 80, 0);

    const desc = this.createLabel(overlay, 'CDesc', '所有关卡进度和图鉴将被清除', 16, new Color(200, 200, 200));
    desc.node.setPosition(0, 30, 0);

    const yesBtn = this.createButton(overlay, 'Yes', '确认重置', 180, 44, () => {
      GameContext.resetProgressForTesting(this.context);
      overlay.destroy();
      this.showMenu();
    });
    yesBtn.setPosition(-100, -60, 0);
    const yesGfx = yesBtn.getComponent(Graphics);
    if (yesGfx) {
      yesGfx.fillColor = new Color(239, 68, 68);
      yesGfx.roundRect(-90, -22, 180, 44, 22);
      yesGfx.fill();
    }

    const noBtn = this.createButton(overlay, 'No', '取消', 180, 44, () => overlay.destroy());
    noBtn.setPosition(100, -60, 0);
  }

  // ==================== UI Helpers ====================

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

  private createButton(parent: Node, name: string, text: string, w: number, h: number, onClick: () => void): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(w, h);

    const gfx = node.addComponent(Graphics);
    gfx.fillColor = new Color(60, 68, 75);
    gfx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    gfx.fill();

    const label = this.createLabel(node, 'Label', text, 18, new Color(255, 255, 255));
    label.node.setPosition(0, 0, 0);

    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
  }

  private createIconButton(parent: Node, name: string, icon: string, x: number, y: number, onClick: () => void): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    const ut = node.addComponent(UITransform);
    ut.setContentSize(60, 60);
    node.setPosition(x, y, 0);

    const gfx = node.addComponent(Graphics);
    gfx.fillColor = new Color(255, 255, 255, 60);
    gfx.roundRect(-30, -30, 60, 60, 30);
    gfx.fill();

    const label = this.createLabel(node, 'Icon', icon, 28, new Color(255, 255, 255));
    label.node.setPosition(0, 0, 0);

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
