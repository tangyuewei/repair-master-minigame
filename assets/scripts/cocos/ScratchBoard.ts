import { EventBus } from '../core/EventBus.ts';
import type { GameEvents } from '../core/events.ts';
import {
  _decorator,
  Component,
  Node,
  Graphics,
  UITransform,
  Vec3,
  Color,
  EventTouch,
  Sprite,
  SpriteFrame,
  Camera,
  Texture2D,
} from 'cc';
import { ZoneScratchCoverage } from '../domain/zoneCoverage.ts';
import type { LevelConfig, RepairToolType, StrokePoint, ToolConfig } from '../domain/types.ts';
import { AchievementTracker } from '../domain/achievementTracker.ts';
import { ScratchEffects } from './effects/ScratchEffects.ts';
import { ToolTrail } from './effects/ToolTrail.ts';
import { StainGenerator } from './StainGenerator.ts';
import { SceneRenderer } from './scene/SceneRenderer.ts';
import { getSceneConfig, type SceneConfig } from './scene/sceneConfigs.ts';
import { SparkleEffects } from './effects/SparkleEffects.ts';
import { BrightnessController } from './scene/BrightnessController.ts';
import { ZoneOverlayRenderer } from './ZoneOverlayRenderer.ts';
import { RevealProgress, revealStageAlpha, type RevealStage } from '../domain/reveal.ts';
import { drawRevealArt } from './scene/RevealDrawer.ts';

const { ccclass } = _decorator;

/** 撤销快照 — 保存视觉网格、逻辑网格和覆盖率状态 */
interface UndoSnapshot {
  readonly visualGrid: Uint8Array;
  readonly stainColors: Uint8Array[];
  readonly coverage: number;
  readonly dirtyCells: ReadonlySet<number>; // 被此次刮擦影响的视觉格子索引
  readonly logicState: import('../domain/scratchCoverage.ts').ScratchCoverageState; // 逻辑网格状态
}

const MASK_CELLS = 54; // 与视觉网格对齐： solved "板子刮干净了覆盖率卡在55%"（逻辑/视觉橡皮半径不再错位）
const VISUAL_GRID = 54; // 视觉渲染精度：54x54（每格约 11px，2916 格，兼具精细度与性能）
const UI_2D_LAYER = 1 << 25;

const THEME_DIRTY_COLORS: Record<string, Color> = {
  wall:      new Color(55, 42, 28, 255),     // 深棕油污 — 与干净层(245,230,200)高对比
  sticker:   new Color(80, 60, 45, 255),     // 深褐胶渍 — 与干净层(232,244,248)高对比
  hole:      new Color(45, 40, 35, 255),     // 近黑碎屑 — 与干净层(248,244,238)高对比
  floor:     new Color(50, 35, 15, 255),     // 深木污垢 — 与干净层(212,168,75)高对比
  furniture: new Color(40, 28, 15, 255),     // 深棕磨损 — 与干净层(196,168,130)高对比
  phone:     new Color(55, 60, 70, 255),     // 深灰指纹 — 与干净层(220,230,240)高对比
};

export interface ScratchBoardContext {
  vibrate(durationMs: number): void;
  playEffect(name: string, volume?: number): void;
}

/**
 * 网格化刮除渲染方案
 *
 * 背景：Cocos Creator 3.8 的 Mask(GRAPHICS_MASK/STENCIL) 在动态追加 Graphics
 *       ���形时，蒙版不一定能即时刷新，导致刮除视觉效果缺失。
 *
 * 方案：放弃 Mask 组件，改用 54x54 视觉网格直接绘制污渍。
 *   - VisualGrid: 54x54（2916 格，每格约 11px），0=干净，1=污渍
 *   - StainColorGrid: 存储每格的污渍颜色（带 α 区分已刮除）
 *   - DirtRenderLayer（Graphics）：初次渲染时逐格绘制非纯色污渍
 *   - 刮除时：计算影响的格子→清空→重绘仅受影响区域
 *
 * 优势：100% 可控，不依赖引擎 Mask 渲染管线，跨平台一致。
 */
@ccclass('ScratchBoard')
export class ScratchBoard extends Component {
  private boardSize = 600;
  private coverage!: ZoneScratchCoverage;
  private level!: LevelConfig;
  private availableTools: ToolConfig[] = [];
  private currentTool!: ToolConfig;

  /** 供外部（GameApp）只读访问当前工具 */
  getCurrentTool(): ToolConfig | null {
    return this.currentTool ?? null;
  }

  /** P2-2：机型分档调参（雷达刷新间隔） */
  setRadarInterval(frames: number): void {
    this.radarIntervalFrames = Math.max(1, frames);
  }
  private currentCombo = 0;
  private lastScratchTimestamp = 0;
  private readonly BASE_COMBO_TIME_WINDOW_MS = 2000; // 基础连击时间窗口：2秒
  private readonly MIN_CELLS_FOR_COMBO = 3; // 最小连击面积：3个格子（原5过高，正常刮除很难累积连击）
  /** 脉冲海绵：累计连击数用于触发脉冲波 */
  private pulseAccumulatedCombo = 0;
  private readonly PULSE_TRIGGER_INTERVAL = 5; // 每5次连击触发一次脉冲波（降低阈值增强存在感）
  private isTouching = false;
  private lastTouchPos: { x: number; y: number } | null = null;
  private bus: EventBus<GameEvents> | null = null;
  private context: ScratchBoardContext | null = null;
  private themeSpriteFrame: SpriteFrame | null = null;
  private achievementTracker: AchievementTracker | null = null;
  private lastVibrateTime = 0;
  private lastSoundTime = 0;
  private readonly FEEDBACK_INTERVAL_MS = 50; // 震动/音效最小间隔，避免过于频繁

  // ---- 性能：帧批处理状态 ----
  /** 帧末纹理上传脏标记。避免每个插值点都做 512×512 getImageData + uploadData（约 1MB/次） */
  private dirtTextureDirty = false;
  /** 每笔划只保存一次撤销快照。避免逐插值点深拷贝 2916 个 Uint8Array（最多 200 次/帧） */
  private strokeSnapshotSaved = false;
  /** 每笔划的禁区/敏感区惩罚只报一次，避免一次滑动累计几十次失误 */
  private strokeMistakeReported = false;
  /** 雷达脉冲降频计数器：每 3 帧更新一次，降低全量重绘频率 */
  private radarFrameCounter = 0;
  /** 雷达刷新间隔（帧）—— 由 DeviceTier 决定，低端机更稀疏 */
  private radarIntervalFrames = 3;

  // ---- 网格渲染方案 ----
  // visualGrid[cellY * VISUAL_GRID + cellX] = 1 表示该格有污渍，0 表示已刮除
  private visualGrid!: Uint8Array;
  // 污渍颜色网格（含 α：alpha=255 = 未刮除，alpha=0 = 已刮除）
  private stainColors!: Uint8Array[]; // [r, g, b, a] × gridSize²
  private currentDirtyColor!: Color;

  // ---- Canvas 纹理擦除系统 ----
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | null = null;
  private dirtTexture: Texture2D | null = null;
  private dirtSprite: Sprite | null = null;
  private readonly CANVAS_SIZE = 512; // 离屏 Canvas 尺寸

  // ---- 区域渲染 ----
  private zoneOverlayRenderer: ZoneOverlayRenderer = new ZoneOverlayRenderer();

  // ---- 工具光标渲染 ----
  private toolCursorGfx!: Graphics;
  private lastCursorPos: { x: number; y: number } | null = null;
  /** 最近刮除位置（棋盘坐标，相对棋盘中心），供 GameApp 连击浮动文字定位 */
  public lastScratchPosition: { x: number; y: number } = { x: 0, y: 0 };

  // ---- 特效层 ----
  private effectsGraphics: Graphics | null = null;
  private scratchEffects: ScratchEffects | null = null;
  private toolTrail: ToolTrail | null = null;
  private toolTrailGraphics: Graphics | null = null;

  // ---- 场景渲染层 ----
  private sceneRenderer: SceneRenderer | null = null;
  private sceneConfig: SceneConfig | null = null;
  private cleanLayerGfx: Graphics | null = null;
  private sparkleEffects: SparkleEffects | null = null;
  private brightnessController: BrightnessController = new BrightnessController();

  // ---- 分层显影（修复考古）----
  private revealProgress: RevealProgress = new RevealProgress();

  // ---- 禁区掩码（预计算） ----
  // forbiddenMask[cellY * VISUAL_GRID + cellX] = 1 表示该格在禁区内
  private forbiddenMask!: Uint8Array;

  // ---- 撤销系统 ----
  private undoStack: UndoSnapshot[] = [];
  private readonly MAX_UNDO_STACK = 10; // 最多保存10个撤销点

  // ---- 污渍雷达系统（90%+ 脉冲高亮剩余污渍）----
  private radarActive = false;
  private radarTime = 0;
  private readonly RADAR_THRESHOLD = 0.25; // 覆盖率超过 25% 即激活雷达（更早提示剩余污渍）
  private readonly RADAR_PULSE_SPEED = 4.0; // 脉冲速度（弧度/秒）

  // ---- 触摸波纹效果 ----
  private rippleGraphics: Graphics | null = null;
  private ripples: Array<{ x: number; y: number; radius: number; alpha: number; maxR: number }> = [];

  setup(
    level: LevelConfig,
    tools: ToolConfig[],
    selectedTool: ToolConfig,
    boardSize: number,
    bus: EventBus<GameEvents> | null,
    context?: ScratchBoardContext,
    themeSpriteFrame?: SpriteFrame | null,
    achievementTracker?: AchievementTracker | null,
  ): void {
    this.level = level;
    this.availableTools = tools;
    this.currentTool = selectedTool;
    this.boardSize = boardSize;
    this.bus = bus;
    this.context = context ?? null;
    this.currentCombo = 0;
    this.pulseAccumulatedCombo = 0;
    this.themeSpriteFrame = themeSpriteFrame ?? null;
    this.achievementTracker = achievementTracker ?? null;
    this.revealProgress.reset();

    // 初始化场景渲染器
    try {
      this.sceneConfig = getSceneConfig(level.id);
      this.sceneRenderer = new SceneRenderer();
      // 设置区域信息，用于绘制区域图案
      if (this.sceneRenderer && level.zones) {
        this.sceneRenderer.setZones(level.zones);
      }
    } catch {
      // 如果没有场景配置，降级使用原有逻辑
      this.sceneConfig = null;
      this.sceneRenderer = null;
    }

    this.coverage = new ZoneScratchCoverage({
      widthCells: MASK_CELLS,
      heightCells: MASK_CELLS,
      zones: level.zones,
    });

    // 预计算禁区掩码
    this.computeForbiddenMask();

    // 初始化视觉网格
    this.visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    this.stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < this.stainColors.length; i++) {
      this.stainColors[i] = new Uint8Array(4);
    }

    this.buildBoard();
    this.initEffects();
  }

  // ============ 特效层 ============

  private initEffects(): void {
    // 拖尾层（在粒子层之下）
    const trailNode = new Node('TrailLayer');
    trailNode.layer = UI_2D_LAYER;
    const trailTransform = trailNode.addComponent(UITransform);
    trailTransform.setContentSize(this.boardSize, this.boardSize);
    this.toolTrailGraphics = trailNode.addComponent(Graphics);
    this.toolTrail = new ToolTrail();
    this.toolTrail.setGraphics(this.toolTrailGraphics);
    this.toolTrail.setColor(200, 220, 255); // 淡蓝色拖尾
    trailNode.setParent(this.node);
    trailNode.setSiblingIndex(7); // 在 SparkleLayer 之上，EffectsLayer 之下

    // 粒子层（最顶层）
    const effectsNode = new Node('EffectsLayer');
    effectsNode.layer = UI_2D_LAYER;
    const effectsTransform = effectsNode.addComponent(UITransform);
    effectsTransform.setContentSize(this.boardSize, this.boardSize);
    this.effectsGraphics = effectsNode.addComponent(Graphics);
    this.scratchEffects = new ScratchEffects();
    this.scratchEffects.setGraphics(this.effectsGraphics);
    // 传递 stainPalette 给 ScratchEffects（关卡级粒子颜色差异化）
    if (this.sceneConfig?.stainPalette) {
      this.scratchEffects.setStainPalette(this.sceneConfig.stainPalette);
    }
    effectsNode.setParent(this.node);
    effectsNode.setSiblingIndex(9); // 最顶层：刮除特效（RippleLayer 是 8，EffectsLayer 是 9）
  }

  update(dt: number): void {
    if (this.scratchEffects) {
      this.scratchEffects.update(dt);
    }
    if (this.toolTrail) {
      this.toolTrail.update(dt);
    }
    if (this.sparkleEffects) {
      this.sparkleEffects.update(dt);
    }
    if (this.zoneOverlayRenderer) {
      this.zoneOverlayRenderer.update(dt);
    }

    // 通关闪光淡出（委托给 BrightnessController）
    this.brightnessController.updateFlash(dt);

    // 触摸波纹动画
    this.updateRipples(dt);

    // 污渍雷达：降频到每 3 帧一次（内部全量重绘 2916 格 + 1MB 纹理上传，无需每帧执行）
    // 传入累计 dt 保持脉冲动画速度一致
    this.radarFrameCounter++;
    if (this.radarFrameCounter >= this.radarIntervalFrames) {
      this.updateRadar(dt * this.radarFrameCounter);
      this.radarFrameCounter = 0;
    }

    // 帧末统一上传污渍纹理：一帧最多 1 次，兑现"每帧 1 次纹理上传"设计约束
    // 快速滑动时可避免 63~200 次/帧的 1MB 同步纹理回传
    if (this.dirtTextureDirty) {
      this.updateDirtTexture();
      this.dirtTextureDirty = false;
    }
  }

  // ============ 构建三层结构 ============

  private buildBoard(): void {
    this.node.removeAllChildren();

    const transform = this.node.getComponent(UITransform);
    if (transform) {
      transform.setContentSize(this.boardSize, this.boardSize);
    }
    this.node.layer = UI_2D_LAYER;

    // 0. 背景层（场景氛围背景）
    this.createBackgroundLayer();

    // 1. 干净表面层（修复后的表面）
    this.createCleanLayer();

    // 2. 区域覆盖层（forbidden/sensitive/preserve 区域可视化）
    this.createZoneOverlayLayer();

    // 3. 污渍渲染层（网格绘制，替换原 Mask 方案）
    this.createDirtRenderLayer();

    // 4. 闪光叠加层（在污渍层之上，工具光标层之下）
    this.createFlashOverlayLayer();

    // 5. 工具光标层（显示当前工具的作用范围）
    this.createToolCursorLayer();

    // 6. 触摸层（接收触摸事件，在工具光标层之上）
    this.createTouchLayer();

    // 7. 闪亮特效层（在触摸层之上，刮除特效层之下）
    this.createSparkleLayer();

    // 7.5. 触摸波纹层（在 SparkleLayer 之上，EffectsLayer 之下）
    this.createRippleLayer();

    // 注意：EffectsLayer（siblingIndex=8）在 setup() 中通过 initEffects() 创建
  }

  private createBackgroundLayer(): void {
    const bgNode = new Node('BackgroundLayer');
    bgNode.layer = UI_2D_LAYER;
    const bgTransform = bgNode.addComponent(UITransform);
    bgTransform.setContentSize(this.boardSize, this.boardSize);

    const bgGfx = bgNode.addComponent(Graphics);

    if (this.sceneRenderer && this.sceneConfig) {
      this.sceneRenderer.renderBackground(this.sceneConfig, bgGfx, this.boardSize);
    }

    bgNode.setParent(this.node);
    bgNode.setSiblingIndex(0);
  }

  private createCleanLayer(): void {
    const cleanNode = new Node('CleanLayer');
    cleanNode.layer = UI_2D_LAYER;

    if (this.themeSpriteFrame) {
      // 向后兼容：如果有纹理贴图，继续使用
      const sprite = cleanNode.addComponent(Sprite);
      sprite.spriteFrame = this.themeSpriteFrame;
      sprite.type = 0; // SIMPLE
      sprite.sizeMode = 1; // CUSTOM
      const spriteTransform = cleanNode.getComponent(UITransform) || cleanNode.addComponent(UITransform);
      spriteTransform.setContentSize(this.boardSize, this.boardSize);
    } else if (this.sceneRenderer && this.sceneConfig) {
      // 使用 SceneRenderer 绘制干净场景
      this.cleanLayerGfx = cleanNode.addComponent(Graphics);
      this.sceneRenderer.renderCleanLayer(this.sceneConfig, this.cleanLayerGfx, this.boardSize, this.brightnessController.getBrightness());
      // 分层显影：干净表面下埋显影图案（初始阶段 0 淡显，随覆盖率逐步清晰）
      this.drawRevealOnCleanLayer(this.cleanLayerGfx, this.revealProgress.getStage());
    } else {
      // 降级：纯色（向后兼容）
      const colors = THEME_DIRTY_COLORS;
      const cleanColor = new Color(
        255 - (colors[this.level.theme]?.r ?? 200),
        255 - (colors[this.level.theme]?.g ?? 200),
        255 - (colors[this.level.theme]?.b ?? 200),
        255,
      );
      this.cleanLayerGfx = cleanNode.addComponent(Graphics);
      this.cleanLayerGfx.fillColor = cleanColor;
      this.cleanLayerGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
      this.cleanLayerGfx.fill();
    }

    cleanNode.setParent(this.node);
    cleanNode.setSiblingIndex(1);
  }

  /**
   * 区域覆盖层 — 可视化 forbidden/sensitive/preserve 区域
   * 用半透明颜色覆盖特殊区域，给玩家明确的视觉提示
   */
  private createZoneOverlayLayer(): void {
    this.zoneOverlayRenderer.createLayer(this.node, this.boardSize);
    this.zoneOverlayRenderer.render(this.level.zones);
  }

  /**
   * 污渍覆盖层 — Canvas 纹理方案，替代原 Graphics 逐格绘制
   */
  private createDirtRenderLayer(): void {
    const dirtNode = new Node('DirtRenderLayer');
    dirtNode.layer = UI_2D_LAYER;
    const dirtTransform = dirtNode.addComponent(UITransform);
    dirtTransform.setContentSize(this.boardSize, this.boardSize);

    // 创建 Sprite 用于显示 Canvas 纹理
    this.dirtSprite = dirtNode.addComponent(Sprite);
    this.dirtSprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.dirtSprite.type = Sprite.Type.SIMPLE;

    dirtNode.setParent(this.node);
    dirtNode.setSiblingIndex(3); // 在区域覆盖层之上

    // 初始化离屏 Canvas
    this.initOffscreenCanvas();

    this.generateStainGrid();
    this.renderDirtToCanvas(); // 初始渲染污渍到 Canvas
  }

  /**
   * 初始化离屏 Canvas
   */
  private initOffscreenCanvas(): void {
    // Cocos Creator 3.8 引擎已封装微信小游戏 Canvas 兼容层
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCanvas.width = this.CANVAS_SIZE;
    this.offscreenCanvas.height = this.CANVAS_SIZE;

    this.offscreenCtx = this.offscreenCanvas.getContext('2d');
    if (!this.offscreenCtx) {
      console.error('Failed to get 2D context from offscreen canvas');
      return;
    }

    // 创建 Cocos Texture2D 并初始化为 RGBA8888 格式
    this.dirtTexture = new Texture2D();
    this.dirtTexture.reset({
      width: this.CANVAS_SIZE,
      height: this.CANVAS_SIZE,
      format: Texture2D.PixelFormat.RGBA8888,
    });

    // 创建 SpriteFrame 并绑定到 Sprite
    const spriteFrame = new SpriteFrame();
    spriteFrame.texture = this.dirtTexture;

    if (this.dirtSprite) {
      this.dirtSprite.spriteFrame = spriteFrame;
    }
  }

  /**
   * 将污渍渲染到离屏 Canvas
   */
  private renderDirtToCanvas(): void {
    if (!this.offscreenCtx) return;

    const ctx = this.offscreenCtx;
    const cellSize = this.CANVAS_SIZE / VISUAL_GRID;

    // 清除 Canvas
    ctx.clearRect(0, 0, this.CANVAS_SIZE, this.CANVAS_SIZE);

    // 绘制所有 dirty 格子
    // 注意：Canvas Y轴从顶部开始，需要翻转以匹配 Cocos 坐标系
    for (let gy = 0; gy < VISUAL_GRID; gy++) {
      for (let gx = 0; gx < VISUAL_GRID; gx++) {
        const idx = gy * VISUAL_GRID + gx;
        if (this.visualGrid[idx] === 0) continue; // 已刮除，跳过

        const c = this.stainColors[idx];
        ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] / 255})`;

        const x = gx * cellSize;
        // 翻转 Y 轴：Canvas 顶部对应 Cocos 底部
        const y = this.CANVAS_SIZE - (gy + 1) * cellSize;

        // 绘制略大于格子的矩形消除接缝
        ctx.fillRect(x - 0.5, y - 0.5, cellSize + 1, cellSize + 1);
      }
    }

    // 更新纹理
    this.updateDirtTexture();
  }

  /**
   * 上传 Canvas 像素数据到 GPU 纹理
   */
  private updateDirtTexture(): void {
    if (!this.dirtTexture || !this.offscreenCtx || !this.offscreenCanvas) return;

    // 从 Canvas 读取 RGBA 像素数据并直接上传到纹理
    // 这比创建 ImageAsset 更可靠，因为 ImageAsset 可能不会触 GPU 纹理更新
    const imageData = this.offscreenCtx.getImageData(0, 0, this.CANVAS_SIZE, this.CANVAS_SIZE);
    this.dirtTexture.uploadData(imageData.data);
  }

  /**
   * 工具光标层 — 显示当前工具的刮除范围圆圈
   * 让玩家直观看到不同工具的效果差异
   */
  private createToolCursorLayer(): void {
    const cursorNode = new Node('ToolCursorLayer');
    cursorNode.layer = UI_2D_LAYER;
    const cursorTransform = cursorNode.addComponent(UITransform);
    cursorTransform.setContentSize(this.boardSize, this.boardSize);

    this.toolCursorGfx = cursorNode.addComponent(Graphics);

    cursorNode.setParent(this.node);
    cursorNode.setSiblingIndex(5); // 在闪光叠加层之上，触摸层之下

    this.updateToolCursor();
  }

  /**
   * 更新工具光标 — 擦除时不显示光标圆圈（擦除本身已提供视觉反馈）
   * 仅在未触摸时在画板中心显示微弱提示
   */
  private updateToolCursor(): void {
    if (!this.toolCursorGfx) return;
    this.toolCursorGfx.clear();
    // 触摸中不绘制光标圆圈，避免"圆点跟随"干扰擦除体验
    if (this.isTouching) {
      this.toolCursorGfx.markForUpdateRenderData();
      return;
    }
    // 未触摸时：在中心显示微弱的小圆点提示工具位置
    const cursorColor = this.getToolCursorColor();
    this.toolCursorGfx.fillColor = new Color(cursorColor.r, cursorColor.g, cursorColor.b, 60);
    this.toolCursorGfx.circle(0, 0, 4);
    this.toolCursorGfx.fill();
    this.toolCursorGfx.markForUpdateRenderData();
  }

  private getToolCursorColor(): Color {
    switch (this.currentTool.type) {
      case 'scraper':
        return new Color(200, 200, 200, 180);  // 白色/金属色
      case 'brush':
        return new Color(180, 140, 100, 180);  // 棕色/毛刷色
      case 'sponge':
        return new Color(100, 200, 180, 180);  // 青绿色/海绵色
      case 'roller':
        return new Color(180, 100, 200, 180);  // 紫色/滚筒色
      default:
        return new Color(255, 255, 255, 180);
    }
  }

  private createFlashOverlayLayer(): void {
    const flashNode = new Node('FlashOverlay');
    flashNode.layer = UI_2D_LAYER;
    const flashTransform = flashNode.addComponent(UITransform);
    flashTransform.setContentSize(this.boardSize, this.boardSize);

    const flashGfx = flashNode.addComponent(Graphics);
    this.brightnessController.setFlashGraphics(flashGfx, this.boardSize);

    flashNode.setParent(this.node);
    flashNode.setSiblingIndex(4); // 在污渍层之上，工具光标层之下
  }

  private createSparkleLayer(): void {
    const sparkleNode = new Node('SparkleLayer');
    sparkleNode.layer = UI_2D_LAYER;
    const sparkleTransform = sparkleNode.addComponent(UITransform);
    sparkleTransform.setContentSize(this.boardSize, this.boardSize);

    const sparkleGfx = sparkleNode.addComponent(Graphics);
    this.sparkleEffects = new SparkleEffects();
    this.sparkleEffects.setGraphics(sparkleGfx);

    sparkleNode.setParent(this.node);
    sparkleNode.setSiblingIndex(7); // 在触摸层之上，特效层之下
  }

  private createTouchLayer(): void {
    const touchNode = new Node('TouchLayer');
    touchNode.layer = UI_2D_LAYER;
    const touchTransform = touchNode.getComponent(UITransform) || touchNode.addComponent(UITransform);
    touchTransform.setContentSize(this.boardSize, this.boardSize);
    touchNode.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    touchNode.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    touchNode.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    touchNode.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    touchNode.setParent(this.node);
    touchNode.setSiblingIndex(6); // 在工具光标层之上，闪亮特效层之下
  }

  private createRippleLayer(): void {
    const rippleNode = new Node('RippleLayer');
    rippleNode.layer = UI_2D_LAYER;
    const rippleTransform = rippleNode.addComponent(UITransform);
    rippleTransform.setContentSize(this.boardSize, this.boardSize);
    this.rippleGraphics = rippleNode.addComponent(Graphics);
    rippleNode.setParent(this.node);
    rippleNode.setSiblingIndex(8); // SparkleLayer 是 7，EffectsLayer 是 8，RippleLayer 设为 8 后 EffectsLayer 推为 9
  }

  // ============ 污渍网格生成 ============

  private generateStainGrid(): void {
    this.currentDirtyColor = StainGenerator.generateStainGrid(
      this.visualGrid,
      this.stainColors,
      this.level.theme,
      this.level.id,
      THEME_DIRTY_COLORS,
      this.sceneConfig?.stainPalette,
      this.forbiddenMask
    );
  }

  // ============ 禁区掩码 ============

  /**
   * 预计算禁区掩码 — 标记每个视觉格子是否在禁区内
   * 使用射线法（ray-casting）判断点是否在多边形内
   */
  private computeForbiddenMask(): void {
    this.forbiddenMask = new Uint8Array(VISUAL_GRID * VISUAL_GRID);

    if (!this.level.zones || this.level.zones.length === 0) {
      return; // 没有禁区数据
    }

    for (let gy = 0; gy < VISUAL_GRID; gy++) {
      for (let gx = 0; gx < VISUAL_GRID; gx++) {
        // 格子中心点（归一化坐标 0~1）
        const nx = (gx + 0.5) / VISUAL_GRID;
        const ny = (gy + 0.5) / VISUAL_GRID;

        // 检查是否在任何非 target 区域内
        for (const zone of this.level.zones) {
          if (zone.type === 'target') continue;

          if (this.isPointInPolygon(nx, ny, zone.polygon)) {
            this.forbiddenMask[gy * VISUAL_GRID + gx] = 1;
            break; // 只需命中一个禁区即可
          }
        }
      }
    }
  }

  /**
   * 射线法判断点是否在多边形内
   * @param px 点 X 坐标（归一化 0~1）
   * @param py 点 Y 坐标（归一化 0~1）
   * @param polygon 多边形顶点数组（归一化坐标）
   */
  private isPointInPolygon(
    px: number,
    py: number,
    polygon: ReadonlyArray<{ x: number; y: number }>
  ): boolean {
    let inside = false;
    const n = polygon.length;

    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;

      // 判断射线是否穿过边
      const intersect = ((yi > py) !== (yj > py)) &&
                        (px < (xj - xi) * (py - yi) / (yj - yi) + xi);

      if (intersect) inside = !inside;
    }

    return inside;
  }

  // ============ 触摸处理 ============

  /**
   * 将触摸事件坐标转换为 ScratchBoard 本地归一化坐标 (0~1)
   */
  private convertTouchToLocal(event: EventTouch): { x: number; y: number } | null {
    const uiTransform = this.node.getComponent(UITransform);
    if (!uiTransform) return null;

    const camera = this.node.scene?.getComponentInChildren(Camera);
    if (!camera) {
      const uiLoc = event.getUILocation();
      const parentUT = this.node.parent?.getComponent(UITransform);
      if (!parentUT) return null;
      const worldPos = new Vec3(uiLoc.x, uiLoc.y, 0);
      const localPos = new Vec3();
      uiTransform.convertToNodeSpaceAR(worldPos, localPos);
      const half = this.boardSize / 2;
      return {
        x: Math.max(0, Math.min(1, (localPos.x + half) / this.boardSize)),
        y: Math.max(0, Math.min(1, (localPos.y + half) / this.boardSize)),
      };
    }

    const screenPos = new Vec3(event.getLocation().x, event.getLocation().y, 0);
    const worldPos = camera.screenToWorld(screenPos);
    const localPos = new Vec3();
    uiTransform.convertToNodeSpaceAR(worldPos, localPos);

    const half = this.boardSize / 2;
    const nx = Math.max(0, Math.min(1, (localPos.x + half) / this.boardSize));
    const ny = Math.max(0, Math.min(1, (localPos.y + half) / this.boardSize));
    return { x: nx, y: ny };
  }

  private onTouchStart(event: EventTouch): void {
    this.isTouching = true;
    // 新笔划开始：重置撤销快照与惩罚标记，均整笔划只处理一次
    this.strokeSnapshotSaved = false;
    this.strokeMistakeReported = false;
    const localPos = this.convertTouchToLocal(event);
    if (localPos) {
      this.lastTouchPos = localPos;
      // 发射触摸波纹
      this.emitTouchRipple(localPos.x, localPos.y);
      this.processScratch(localPos.x, localPos.y);
    }
  }

  private onTouchMove(event: EventTouch): void {
    if (!this.isTouching) return;
    const localPos = this.convertTouchToLocal(event);
    if (localPos && this.lastTouchPos) {
      this.interpolatePoints(this.lastTouchPos, localPos);
      this.lastTouchPos = localPos;
    }
  }

  private onTouchEnd(): void {
    this.isTouching = false;
    this.lastTouchPos = null;
    this.lastCursorPos = null;
    this.updateToolCursor(); // 回到中心光标
    // 松手后稍等一会儿再清除拖尾（让拖尾自然淡出）
    // 不立即清除，让 ToolTrail.update() 自然衰减
  }

  /**
   * 触摸波纹效果：手指按下时从接触点扩散淡出圆环
   */
  private emitTouchRipple(nx: number, ny: number): void {
    const cellSize = this.boardSize / VISUAL_GRID;
    const halfBoard = this.boardSize / 2;
    const px = nx * this.boardSize - halfBoard;
    const py = ny * this.boardSize - halfBoard;
    const baseRadius = cellSize * 1.5;

    for (let i = 0; i < 1; i++) {
      this.scheduleOnce(() => {
        this.ripples.push({
          x: px, y: py,
          radius: baseRadius,
          alpha: 80 - i * 40,
          maxR: baseRadius * 3,
        });
      }, i * 0.04);
    }
  }

  /**
   * 波纹动画：每帧扩散并淡出
   */
  private updateRipples(dt: number): void {
    if (this.ripples.length === 0) return;

    const gfx = this.rippleGraphics;
    if (!gfx) return;

    gfx.clear();
    const alive: typeof this.ripples = [];

    for (const ripple of this.ripples) {
      ripple.radius += dt * 200; // 扩散速度
      ripple.alpha -= dt * 500;   // 淡出速度

      if (ripple.alpha <= 0 || ripple.radius >= ripple.maxR) continue;

      alive.push(ripple);

      const a = Math.max(0, Math.min(255, Math.floor(ripple.alpha)));
      gfx.strokeColor = new Color(255, 255, 255, a);
      gfx.lineWidth = 2;
      gfx.circle(ripple.x, ripple.y, ripple.radius);
      gfx.stroke();
    }

    this.ripples = alive;
  }

  // ============ 污渍雷达系统 ============

  /**
   * 污渍雷达：覆盖率超过 80% 时，剩余污渍格子做脉冲高亮闪烁
   * 让玩家在 90%+ 时仍能清楚看到哪些地方没有擦除干净
   */
  private updateRadar(dt: number): void {
    const coverage = this.coverage.coverageRatio;
    const shouldActivate = coverage >= this.RADAR_THRESHOLD;

    // 检查是否有剩余污渍
    if (shouldActivate) {
      let hasDirty = false;
      for (let i = 0; i < this.visualGrid.length; i++) {
        if (this.visualGrid[i] === 1) { hasDirty = true; break; }
      }
      if (!hasDirty) {
        // 全部清洁完毕，关闭雷达
        if (this.radarActive) {
          this.radarActive = false;
          this.renderDirtToCanvas(); // 清除高亮
        }
        return;
      }
    }

    if (shouldActivate && !this.radarActive) {
      this.radarActive = true;
      this.radarTime = 0;
    } else if (!shouldActivate && this.radarActive) {
      this.radarActive = false;
      this.renderDirtToCanvas(); // 清除高亮
      return;
    }

    if (!this.radarActive || !this.offscreenCtx) return;

    this.radarTime += dt;
    const cellSize = this.CANVAS_SIZE / VISUAL_GRID;
    const ctx = this.offscreenCtx;

    // 先重绘基础污渍（清除上一帧的高亮）
    this.renderDirtBaseToCanvas();

    // 脉冲因子：sin 波 0.3~1.0
    const pulse = Math.sin(this.radarTime * this.RADAR_PULSE_SPEED) * 0.35 + 0.65;
    const highlightAlpha = Math.floor(pulse * 120); // 0~120 范围的橙色叠加

    // 对每个 dirty 格子叠加脉冲高亮色（亮橙色）
    for (let gy = 0; gy < VISUAL_GRID; gy++) {
      for (let gx = 0; gx < VISUAL_GRID; gx++) {
        const idx = gy * VISUAL_GRID + gx;
        if (this.visualGrid[idx] === 0) continue;

        const x = gx * cellSize;
        const y = this.CANVAS_SIZE - (gy + 1) * cellSize;

        // 叠加亮橙色脉冲
        ctx.fillStyle = `rgba(255, 100, 0, ${highlightAlpha / 255})`;
        ctx.fillRect(x - 0.5, y - 0.5, cellSize + 1, cellSize + 1);
      }
    }

    // 雷达高亮绘制完成，标记纹理待上传（帧末统一执行一次）
    this.dirtTextureDirty = true;
  }

  /**
   * 渲染基础污渍到 Canvas（不含雷达高亮，供雷达系统每帧重绘）
   */
  private renderDirtBaseToCanvas(): void {
    if (!this.offscreenCtx) return;

    const ctx = this.offscreenCtx;
    const cellSize = this.CANVAS_SIZE / VISUAL_GRID;

    ctx.clearRect(0, 0, this.CANVAS_SIZE, this.CANVAS_SIZE);

    for (let gy = 0; gy < VISUAL_GRID; gy++) {
      for (let gx = 0; gx < VISUAL_GRID; gx++) {
        const idx = gy * VISUAL_GRID + gx;
        if (this.visualGrid[idx] === 0) continue;

        const c = this.stainColors[idx];
        ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] / 255})`;

        const x = gx * cellSize;
        const y = this.CANVAS_SIZE - (gy + 1) * cellSize;
        ctx.fillRect(x - 0.5, y - 0.5, cellSize + 1, cellSize + 1);
      }
    }
  }

  private interpolatePoints(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    // 步长 0.02（≈12px，接近视觉网格单格 11px），兼顾无断层与性能
    // 原 0.008 会把一次滑动拆成 200+ 个插值点，逐点触发纹理上传与快照深拷贝
    const baseStep = 0.02;
    const toolRadius = this.currentTool.brushRadius * this.currentTool.erasePower;
    // 工具半径越大，步长越小，确保边缘覆盖完整
    const step = Math.min(baseStep, toolRadius * 0.3);
    const steps = Math.ceil(distance / step);
    // 防止极端情况（steps 过大导致卡顿）
    const MAX_STEPS = 40;
    const actualSteps = Math.min(steps, MAX_STEPS);
    for (let i = 1; i <= actualSteps; i++) {
      // 用 actualSteps 而非 steps：原写法在 steps>MAX_STEPS 时 t 永远到不了 1，
      // 导致快速甩动的插值点无法抵达真实触点（"越擦越跟不上手"）
      const t = i / actualSteps;
      this.processScratch(from.x + dx * t, from.y + dy * t);
    }
  }

  // ============ 核心刮除逻辑 ============

  private processScratch(nx: number, ny: number): void {
    // 更新光标位置
    this.lastCursorPos = { x: nx, y: ny };
    // 更新最后一次刮除位置（供 GameApp 连击浮动文字跟随显示）
    this.lastScratchPosition = {
      x: (nx - 0.5) * this.boardSize,
      y: (ny - 0.5) * this.boardSize,
    };
    this.updateToolCursor();

    // 添加拖尾点
    if (this.toolTrail && this.isTouching) {
      const pixelX = (nx - 0.5) * this.boardSize;
      const pixelY = (ny - 0.5) * this.boardSize;
      const trailRadius = this.currentTool.brushRadius * this.currentTool.erasePower * this.boardSize * 0.5;
      this.toolTrail.addPoint(pixelX, pixelY, Math.max(trailRadius, 2));
    }

    const now = Date.now();

    // 检查连击时间窗口 — 超过窗口未刮擦,连击归零
    // 连击大师(brush)工具延长50%时间窗口
    const comboWindow = this.currentTool?.specialAbility === 'comboMaster'
      ? this.BASE_COMBO_TIME_WINDOW_MS * 1.5
      : this.BASE_COMBO_TIME_WINDOW_MS;
    if (now - this.lastScratchTimestamp > comboWindow) {
      if (this.currentCombo > 0) {
        // 蒸汽滚筒特殊能力：连击超时只减半不归零
        if (this.currentTool?.specialAbility === 'steamroll') {
          const oldCombo = this.currentCombo;
          this.currentCombo = Math.ceil(this.currentCombo / 2);
          const px = (nx - 0.5) * this.boardSize;
          const py = (ny - 0.5) * this.boardSize;
          this.bus?.emit('scratch:ability', { abilityType: 'steamroll', label: `蒸汽续命! ${oldCombo}→${this.currentCombo}`, x: px, y: py });
        } else {
          this.currentCombo = 0;
        }
        this.pulseAccumulatedCombo = 0;
        this.bus?.emit('scratch:pulse-charge', { charge: 0 });
        this.bus?.emit('scratch:combo', { combo: this.currentCombo });
      }
    }

    const isCorrectTool = this.level.allowedTools.includes(this.currentTool.type);
    if (!isCorrectTool) {
      this.currentCombo = 0;
      this.pulseAccumulatedCombo = 0;
      this.lastScratchTimestamp = 0; // 重置时间窗口
      if (!this.strokeMistakeReported) {
        this.strokeMistakeReported = true;
        this.bus?.emit('scratch:mistake', {});
        this.bus?.emit('scratch:tool', { toolType: this.currentTool.type, isCorrect: false });
        this.achievementTracker?.onMistake();
        this.context?.vibrate(50);
      }
      return;
    }

    const points: StrokePoint[] = [{ x: nx, y: ny }];
    const result = this.coverage.applyStrokeWithZones(
      points,
      this.currentTool.brushRadius * this.currentTool.erasePower,
    );

    // 区域错误检测 — 拒绝刮擦，不改变覆盖率
    if (result.zoneMistake) {
      this.currentCombo = 0;
      this.pulseAccumulatedCombo = 0;
      this.lastScratchTimestamp = 0;
      // 一次划过会拆成多个插值点，失误计数/惩罚整笔划只报一次
      if (!this.strokeMistakeReported) {
        this.strokeMistakeReported = true;
        this.bus?.emit('scratch:mistake', {});
        if (result.hitForbiddenZones.length > 0) {
          this.bus?.emit('scratch:zone-mistake', { zoneId: result.hitForbiddenZones[0] });
        }
        this.context?.vibrate(80);
        this.context?.playEffect('sfx-mistake', 0.5);
      }

      // 不更新覆盖率，不擦除视觉 — 完全拒绝
      return;
    }

    // 敏感区域警告 — 允许刮擦但重置连击(警告性惩罚)
    if (result.hitSensitiveZones.length > 0) {
      this.currentCombo = 0;
      this.pulseAccumulatedCombo = 0;
      this.lastScratchTimestamp = now; // 记录时间但重置连击
      this.bus?.emit('scratch:combo', { combo: 0 });
      if (!this.strokeMistakeReported) {
        this.strokeMistakeReported = true;
        this.achievementTracker?.onMistake();
        this.context?.vibrate(20);
        this.context?.playEffect('sfx-mistake', 0.3);
      }

      // 保存撤销快照（敏感区域刮擦也应可撤销）
      const affectedCells = this.collectAffectedCells(nx, ny, this.currentTool.brushRadius * this.currentTool.erasePower);
      if (affectedCells.size > 0) {
        this.saveUndoSnapshot(affectedCells);
        this.eraseCells(affectedCells);
      }
      this.emitCoverageUpdate();
      this.bus?.emit('scratch:tool', { toolType: this.currentTool.type, isCorrect: true });
      return;
    }

    if (result.changedCells > 0) {
      this.lastScratchTimestamp = now;

      // 成就：记录刮除
      this.achievementTracker?.onScratch();

      // 保存撤销快照（在视觉擦除之前）
      const affectedCells = this.collectAffectedCells(nx, ny, this.currentTool.brushRadius * this.currentTool.erasePower);
      if (affectedCells.size > 0) {
        this.saveUndoSnapshot(affectedCells);
      }

      // 连击判定: 连续有效刮擦 + 有足够面积 + 在时间窗口内
      // changedCells 过少说明只是蹭到边缘或手抖，不计入连击
      if (result.changedCells >= this.MIN_CELLS_FOR_COMBO) {
        // 精密刮刀特殊能力：每次刮擦连击+2（奖励精准操作）
        const comboGain = this.currentTool.specialAbility === 'precision' ? 2 : 1;
        this.currentCombo += comboGain;
        this.bus?.emit('scratch:combo', { combo: this.currentCombo });
        this.achievementTracker?.onCombo(this.currentCombo);

        // 脉冲海绵特殊能力：每 PULSE_TRIGGER_INTERVAL 次连击触发脉冲波
        if (this.currentTool.specialAbility === 'pulse') {
          this.pulseAccumulatedCombo++;
          // 通知脉冲充能进度
          this.bus?.emit('scratch:pulse-charge', { charge: this.pulseAccumulatedCombo / this.PULSE_TRIGGER_INTERVAL });
          if (this.pulseAccumulatedCombo >= this.PULSE_TRIGGER_INTERVAL) {
            this.pulseAccumulatedCombo = 0;
            this.bus?.emit('scratch:pulse-charge', { charge: 0 });
            this.triggerPulseWave(nx, ny);
            // 能力激活视觉反馈
            const px = (nx - 0.5) * this.boardSize;
            const py = (ny - 0.5) * this.boardSize;
            this.bus?.emit('scratch:ability', { abilityType: 'pulse', label: '脉冲波!', x: px, y: py });
          }
        }

        // 精密刮刀特殊能力：连击+2（不显示特效，避免干扰）
      }
      // 小面积刮擦不重置连击，也不增加 — 保持当前连击状态
      this.bus?.emit('scratch:tool', { toolType: this.currentTool.type, isCorrect: true });

      if (now - this.lastVibrateTime >= this.FEEDBACK_INTERVAL_MS) {
        this.context?.vibrate(this.currentTool.vibrationMs);
        this.lastVibrateTime = now;
      }
      if (now - this.lastSoundTime >= this.FEEDBACK_INTERVAL_MS) {
        this.context?.playEffect('sfx-scratch', 0.4);
        this.lastSoundTime = now;
      }

      // 视觉擦除：标记视觉网格并重绘（使用 brushRadius * erasePower 确保视觉与覆盖率一致）
      this.eraseCells(affectedCells);

      // 发射刮除特效
      if (this.scratchEffects) {
        const direction = this.lastTouchPos
          ? { x: nx - this.lastTouchPos.x, y: ny - this.lastTouchPos.y }
          : { x: 0, y: 1 };
        this.scratchEffects.emitScratch(
          { x: nx * this.boardSize - this.boardSize / 2, y: ny * this.boardSize - this.boardSize / 2 },
          direction,
          this.level.theme,
          this.currentCombo,
        );
      }

      // 发射闪亮粒子（刮除少量格子即可，增强即时正反馈）
      const erasedCount = affectedCells.size;
      if (erasedCount >= 3 && this.sparkleEffects) {
        const pixelX = (nx - 0.5) * this.boardSize;
        const pixelY = (ny - 0.5) * this.boardSize;
        this.sparkleEffects.emitSparkles({ x: pixelX, y: pixelY });
      }

      // 大面积刮除时的屏幕微震反馈（≥6 格触发）
      if (erasedCount >= 6) {
        const intensity = Math.min(1.5, 0.4 + erasedCount * 0.1);
        this.bus?.emit('scratch:screen-shake', { intensity, duration: 0.08 });
      }
    }
    // 注意：刮到已清理区域（changedCells === 0）不重置连击
    // 这是正常操作，不是错误 — 只有 mistakes 才会重置连击

    this.emitCoverageUpdate();

    // 更新亮度（覆盖率阈值：30%/70%）
    this.checkBrightnessUpdate(this.coverage.coverageRatio);
  }

  /**
   * 脉冲海绵特殊能力：触发脉冲波，清除周围一圈格子
   */
  private triggerPulseWave(nx: number, ny: number): void {
    const pulseRadius = this.currentTool.brushRadius * 2.5; // 脉冲范围是工具半径的2.5倍
    const pulseCells = this.collectAffectedCells(nx, ny, pulseRadius);

    if (pulseCells.size > 0) {
      // 保存撤销快照
      this.saveUndoSnapshot(pulseCells);
      // 擦除脉冲范围内的格子
      this.eraseCells(pulseCells);
      // 更新覆盖率
      this.emitCoverageUpdate();
      // 脉冲视觉反馈：更强的屏幕震动
      {
        this.bus?.emit('scratch:screen-shake', { intensity: 3, duration: 0.12 });
      }
      // 震动反馈
      this.context?.vibrate(30);
    }
  }

  /**
   * 收集指定区域影响的格子索引（不执行擦除，仅收集）
   */
  private collectAffectedCells(nx: number, ny: number, radius: number): ReadonlySet<number> {
    const centerGX = nx * VISUAL_GRID;
    // 视觉网格 Y 轴与触摸坐标一致：ny=0 是底部 → gy=0 是底部，ny=1 是顶部 → gy=VISUAL_GRID
    const centerGY = ny * VISUAL_GRID;
    const radiusG = Math.max(1, Math.ceil(radius * VISUAL_GRID));

    const minGX = Math.max(0, Math.floor(centerGX - radiusG));
    const maxGX = Math.min(VISUAL_GRID - 1, Math.ceil(centerGX + radiusG));
    const minGY = Math.max(0, Math.floor(centerGY - radiusG));
    const maxGY = Math.min(VISUAL_GRID - 1, Math.ceil(centerGY + radiusG));

    const affected = new Set<number>();

    for (let gy = minGY; gy <= maxGY; gy++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        const dx = (gx - centerGX) / radiusG;
        const dy = (gy - centerGY) / radiusG;
        if (dx * dx + dy * dy > 1) continue;

        const idx = gy * VISUAL_GRID + gx;
        if (this.visualGrid[idx] === 1) {
          affected.add(idx);
        }
      }
    }

    return affected;
  }

  /**
   * 擦除指定的格子 — 在 Canvas 上用径向渐变柔和擦除
   * 参考清理达人：柔和边缘过渡，而非硬边圆形
   */
  private eraseCells(cells: ReadonlySet<number>): void {
    if (cells.size === 0 || !this.offscreenCtx) return;

    const ctx = this.offscreenCtx;
    const cellSize = this.CANVAS_SIZE / VISUAL_GRID;

    // 设置混合模式为 destination-out（擦除）
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)'; // 纯色擦除，性能远优于径向渐变

    // 批量擦除 — 使用纯色圆形替代径向渐变，性能提升 5-10x
    for (const idx of cells) {
      const gx = idx % VISUAL_GRID;
      const gy = Math.floor(idx / VISUAL_GRID);

      const cx = (gx + 0.5) * cellSize;
      const cy = this.CANVAS_SIZE - (gy + 0.5) * cellSize;
      const radius = cellSize * 0.75; // 略小于格子，避免边缘过度擦除

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      this.visualGrid[idx] = 0;
    }

    ctx.globalCompositeOperation = 'source-over';
    // 不再每次擦除都上传纹理：置脏标记，由 update() 帧末统一上传一次
    this.dirtTextureDirty = true;
  }

  /**
   * 保存撤销快照 — 深拷贝当前视觉网格和污渍颜色
   */
  private saveUndoSnapshot(dirtyCells: ReadonlySet<number>): void {
    if (dirtyCells.size === 0) return;
    // 每笔划只保存一次：避免一个快速滑动的 200 个插值点产生 200 份全网格深拷贝
    // （每份含 2916 个 Uint8Array 对象 + 9216 字节逻辑网格，是 GC 抖动的主因）
    if (this.strokeSnapshotSaved) return;
    this.strokeSnapshotSaved = true;

    const visualGridCopy = new Uint8Array(this.visualGrid);
    const stainColorsCopy = this.stainColors.map(c => {
      const copy = new Uint8Array(4);
      copy.set(c);
      return copy;
    });

    const snapshot: UndoSnapshot = {
      visualGrid: visualGridCopy,
      stainColors: stainColorsCopy,
      coverage: this.coverage.coverageRatio,
      dirtyCells,
      logicState: this.coverage.exportLogicState(),
    };

    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.MAX_UNDO_STACK) {
      this.undoStack.shift();
    }
  }

  // ============ 外部接口 ============

  switchTool(tool: ToolConfig): void {
    this.currentTool = tool;
    this.pulseAccumulatedCombo = 0;
    this.bus?.emit('scratch:pulse-charge', { charge: 0 });
    this.updateToolCursor();
    // 成就：记录工具切换
    this.achievementTracker?.onToolSwitch();
    // 切换工具时更新拖尾颜色
    if (this.toolTrail) {
      const c = this.getToolCursorColor();
      this.toolTrail.setColor(c.r, c.g, c.b);
      this.toolTrail.clear(); // 切换工具时清除旧拖尾
    }
    // 切换工具时给一个明显的震动反馈 + 连击归零(切换工具打断连击节奏)
    this.currentCombo = 0;
    this.pulseAccumulatedCombo = 0;
    this.lastScratchTimestamp = 0;
    this.bus?.emit('scratch:combo', { combo: 0 });
    this.context?.vibrate(tool.vibrationMs * 4); // 切换震动是正常使用的4倍
    this.context?.playEffect(tool.soundAsset, 0.5);
  }

  getCoverage(): number {
    return this.coverage.coverageRatio;
  }

  /** 切换污渍层可见性（用于修复前后对比） */
  setDirtVisible(visible: boolean): void {
    const dirtNode = this.node.getChildByName('DirtRenderLayer');
    if (dirtNode) dirtNode.active = visible;
  }

  /** 红色闪烁反馈（错误/禁区触碰时） */
  flashRed(duration: number = 0.15): void {
    this.brightnessController.setFlashColor(new Color(255, 50, 50, 100), duration);
  }

  /** 污渍溶解动画：从中心向外 radial destination-out 擦除 */
  playDirtDissolve(onDone: () => void): void {
    if (!this.offscreenCtx || !this.offscreenCanvas) {
      onDone();
      return;
    }
    const ctx = this.offscreenCtx;
    const center = this.offscreenCanvas.width / 2;
    const maxRadius = Math.sqrt(2) * center;
    const dissolveSteps = 20;
    const stepDuration = 0.025;

    let step = 0;
    const stepFn = () => {
      if (step >= dissolveSteps) {
        try { this.updateDirtTexture(); } catch { /* ignore */ }
        onDone();
        return;
      }
      try {
        const r = maxRadius * (step / dissolveSteps);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(center, center, r, 0, Math.PI * 2);
        ctx.fill();
      } catch { /* canvas op failed, skip */ }
      ctx.globalCompositeOperation = 'source-over';
      step++;
      try { this.updateDirtTexture(); } catch { /* ignore */ }
      this.scheduleOnce(stepFn, stepDuration);
    };
    stepFn();
  }

  reset(): void {
    this.coverage.reset();
    this.computeForbiddenMask();
    this.currentCombo = 0;
    this.pulseAccumulatedCombo = 0;
    this.lastScratchTimestamp = 0;
    this.undoStack = [];
    this.lastCursorPos = null;
    this.revealProgress.reset();

    // 重建污渍网格
    this.visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    this.stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < this.stainColors.length; i++) {
      this.stainColors[i] = new Uint8Array(4);
    }

    this.generateStainGrid();
    this.renderDirtToCanvas();
  }

  undo(): boolean {
    if (this.undoStack.length === 0) return false;

    // 成就：记录撤销
    this.achievementTracker?.onUndo();

    const snapshot = this.undoStack.pop()!;

    // 恢复视觉网格
    this.visualGrid = new Uint8Array(snapshot.visualGrid);
    this.stainColors = snapshot.stainColors;

    // 恢复逻辑网格（与视觉网格同为 54×54）— 确保撤销后覆盖率与视觉一致
    this.coverage.restoreLogicState(snapshot.logicState);

    // 重绘污渍层
    this.renderDirtToCanvas();

    // 同步回调通知（让GameApp更新撤销按钮UI）+ 显影进度随覆盖率回退降阶
    this.emitCoverageUpdate(snapshot.coverage);

    // 撤销时重新检查亮度
    this.checkBrightnessUpdate(snapshot.coverage);

    return true;
  }

  // ============ 亮度渐变与闪光效果（委托给 BrightnessController） ============

  /**
   * 检查并更新亮度（覆盖率阈值：30%/70%）
   * 注意：不把 cleanLayerGfx 交给 BrightnessController 重绘——那条路径会把显影层抹掉；
   * 亮度变化时由 redrawCleanWithReveal() 统一重绘（干净表面 + 显影图案）。
   */
  private checkBrightnessUpdate(coverage: number): void {
    const changed = this.brightnessController.checkBrightnessUpdate(
      coverage,
      this.sceneRenderer,
      this.sceneConfig,
      null,
    );
    if (changed) {
      this.redrawCleanWithReveal();
    }
  }

  // ============ 分层显影（修复考古） ============

  /** 在干净表面 Graphics 上叠加显影图案 */
  private drawRevealOnCleanLayer(gfx: Graphics, stage: RevealStage): void {
    if (!this.level.revealArt) return;
    drawRevealArt(
      gfx,
      this.boardSize,
      this.level.revealArt,
      revealStageAlpha(stage),
      this.brightnessController.getBrightness(),
    );
    gfx.markForUpdateRenderData();
  }

  /** 全量重绘干净表面层（场景 + 显影图案），用于显影阶段跃迁 / 亮度变化 */
  private redrawCleanWithReveal(): void {
    if (!this.sceneRenderer || !this.sceneConfig || !this.cleanLayerGfx) return;
    this.cleanLayerGfx.clear();
    this.sceneRenderer.renderCleanLayer(
      this.sceneConfig,
      this.cleanLayerGfx,
      this.boardSize,
      this.brightnessController.getBrightness(),
    );
    this.drawRevealOnCleanLayer(this.cleanLayerGfx, this.revealProgress.getStage());
    this.cleanLayerGfx.markForUpdateRenderData();
  }

  /**
   * 统一的覆盖率广播出口：发 scratch:coverage + 推进显影进度。
   * 所有覆盖率变化（刮除/脉冲波/撤销）都走这里，保证显影与叙事触发不漏。
   */
  private emitCoverageUpdate(coverageOverride?: number): void {
    const coverage = coverageOverride ?? this.coverage.coverageRatio;
    this.bus?.emit('scratch:coverage', { coverage });
    this.checkRevealUpdate(coverage);
  }

  /** 推进显影进度：阶段跃迁时重绘显影层并广播事件，碎片阈值广播 reveal:fragment */
  private checkRevealUpdate(coverage: number): void {
    const result = this.revealProgress.update(coverage);

    if (result.stageChanged) {
      this.redrawCleanWithReveal();
      this.bus?.emit('reveal:stage', { stage: result.stage, coverage });

      // 首显（阶段 0→1）：在小猫脸部位置放闪亮粒子，把视线拉向「底下有图案」
      if (result.stage === 1 && this.level.revealArt && this.sparkleEffects) {
        const s = this.boardSize / 600;
        this.sparkleEffects.emitSparkles({ x: 0, y: 42 * s });
      }
    }

    for (const threshold of result.crossed) {
      this.bus?.emit('reveal:fragment', { threshold, coverage });
    }
  }

  /**
   * 触发通关闪光效果（公开方法，供 GameApp 调用）
   */
  triggerFlashEffect(): void {
    this.brightnessController.triggerFlashEffect();
  }

  onDestroy(): void {
    // 清理触摸事件监听，防止 PointerEventDispatcher 在销毁后仍持有处理器引用
    // 导致 _sortPointerEventProcessorList 访问 null camera → crash
    const touchNode = this.node.getChildByName('TouchLayer');
    if (touchNode) {
      touchNode.targetOff(this);
    }
  }
}
