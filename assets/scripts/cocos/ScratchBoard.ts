import {
  _decorator,
  Component,
  Node,
  Graphics,
  UITransform,
  UIOpacity,
  Color,
  Vec3,
  EventTouch,
  Sprite,
  SpriteFrame,
} from 'cc';
import { ScratchCoverage } from '../domain/scratchCoverage.ts';
import type { LevelConfig, RepairToolType, StrokePoint, ToolConfig } from '../domain/types.ts';

const { ccclass } = _decorator;

const TILE_COLS = 24;
const TILE_ROWS = 24;
const UI_2D_LAYER = 1 << 25;

const THEME_COLORS: Record<string, { clean: Color; dirty: Color; accent: Color }> = {
  wall:      { clean: new Color(232, 221, 198), dirty: new Color(88, 78, 65),   accent: new Color(180, 165, 140) },
  sticker:   { clean: new Color(245, 235, 220), dirty: new Color(120, 100, 80),  accent: new Color(200, 180, 150) },
  hole:      { clean: new Color(220, 210, 195), dirty: new Color(60, 55, 50),    accent: new Color(160, 150, 135) },
  floor:     { clean: new Color(180, 140, 95),  dirty: new Color(90, 70, 50),    accent: new Color(140, 110, 75) },
  furniture: { clean: new Color(160, 110, 70),  dirty: new Color(75, 55, 35),    accent: new Color(130, 90, 55) },
  phone:     { clean: new Color(240, 245, 250), dirty: new Color(100, 105, 115), accent: new Color(200, 210, 225) },
};

export interface ScratchBoardCallbacks {
  onCoverageUpdate: (coverage: number) => void;
  onToolUse: (toolType: RepairToolType, isCorrect: boolean) => void;
  onMistake: () => void;
  onCombo: (combo: number) => void;
}

export interface ScratchBoardContext {
  vibrate(durationMs: number): void;
  playEffect(name: string, volume?: number): void;
}

@ccclass('ScratchBoard')
export class ScratchBoard extends Component {
  private boardSize = 600;
  private tiles: Node[] = [];
  private tileOpacities: UIOpacity[] = [];
  private coverage!: ScratchCoverage;
  private level!: LevelConfig;
  private currentTool!: ToolConfig;
  private availableTools: ToolConfig[] = [];
  private callbacks: ScratchBoardCallbacks | null = null;
  private context: ScratchBoardContext | null = null;
  private themeSpriteFrame: SpriteFrame | null = null;

  private cleanLayer: Node;
  private dirtyLayer: Node;
  private touchLayer: Node;

  private currentCombo = 0;
  private isTouching = false;
  private lastTouchPos: { x: number; y: number } | null = null;

  constructor() {
    super();
    this.cleanLayer = new Node('CleanLayer');
    this.dirtyLayer = new Node('DirtyLayer');
    this.touchLayer = new Node('TouchLayer');
  }

  setup(
    level: LevelConfig,
    tools: ToolConfig[],
    selectedTool: ToolConfig,
    boardSize: number,
    callbacks: ScratchBoardCallbacks,
    themeSpriteFrame?: SpriteFrame | null,
    context?: ScratchBoardContext | null,
  ): void {
    this.level = level;
    this.availableTools = tools;
    this.currentTool = selectedTool;
    this.boardSize = boardSize;
    this.callbacks = callbacks;
    this.context = context ?? null;
    this.currentCombo = 0;
    this.themeSpriteFrame = themeSpriteFrame ?? null;

    this.coverage = new ScratchCoverage({ widthCells: 96, heightCells: 96 });

    this.node.layer = UI_2D_LAYER;
    const ut = this.node.getComponent(UITransform) || this.node.addComponent(UITransform);
    ut.setContentSize(boardSize, boardSize);

    this.buildLayers();
    this.buildTiles();
    this.setupTouch();
  }

  private buildLayers(): void {
    const theme = THEME_COLORS[this.level.theme] ?? THEME_COLORS.wall;

    this.cleanLayer.setParent(this.node);
    this.cleanLayer.layer = UI_2D_LAYER;
    this.cleanLayer.setPosition(0, 0, 0);
    const cleanUT = this.cleanLayer.addComponent(UITransform);
    cleanUT.setContentSize(this.boardSize, this.boardSize);

    if (this.themeSpriteFrame) {
      const sprite = this.cleanLayer.addComponent(Sprite);
      sprite.spriteFrame = this.themeSpriteFrame;
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    } else {
      const cleanGfx = this.cleanLayer.addComponent(Graphics);
      cleanGfx.fillColor = theme.clean;
      cleanGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
      cleanGfx.fill();

      const accentGfx = this.cleanLayer.addComponent(Graphics);
      accentGfx.fillColor = theme.accent;
      const stripeSpacing = this.boardSize / 8;
      for (let i = 0; i < 8; i++) {
        const y = -this.boardSize / 2 + i * stripeSpacing;
        accentGfx.rect(-this.boardSize / 2, y, this.boardSize, stripeSpacing * 0.3);
      }
      accentGfx.fill();
    }

    this.dirtyLayer.setParent(this.node);
    this.dirtyLayer.layer = UI_2D_LAYER;
    this.dirtyLayer.setPosition(0, 0, 0);
    const dirtyUT = this.dirtyLayer.addComponent(UITransform);
    dirtyUT.setContentSize(this.boardSize, this.boardSize);

    this.touchLayer.setParent(this.node);
    this.touchLayer.layer = UI_2D_LAYER;
    this.touchLayer.setPosition(0, 0, 0);
    const touchUT = this.touchLayer.addComponent(UITransform);
    touchUT.setContentSize(this.boardSize, this.boardSize);
  }

  private buildTiles(): void {
    const theme = THEME_COLORS[this.level.theme] ?? THEME_COLORS.wall;
    const tileSize = this.boardSize / TILE_COLS;

    for (let row = 0; row < TILE_ROWS; row++) {
      for (let col = 0; col < TILE_COLS; col++) {
        const tile = new Node(`Tile_${col}_${row}`);
        tile.setParent(this.dirtyLayer);
        tile.layer = UI_2D_LAYER;

        const ut = tile.addComponent(UITransform);
        ut.setContentSize(tileSize + 1, tileSize + 1);

        const x = -this.boardSize / 2 + col * tileSize + tileSize / 2;
        const y = -this.boardSize / 2 + row * tileSize + tileSize / 2;
        tile.setPosition(x, y, 0);

        const gfx = tile.addComponent(Graphics);
        const noise = (Math.random() - 0.5) * 30;
        gfx.fillColor = new Color(
          Math.max(0, Math.min(255, theme.dirty.r + noise)),
          Math.max(0, Math.min(255, theme.dirty.g + noise)),
          Math.max(0, Math.min(255, theme.dirty.b + noise)),
          255,
        );
        gfx.rect(-tileSize / 2, -tileSize / 2, tileSize + 1, tileSize + 1);
        gfx.fill();

        const opacity = tile.addComponent(UIOpacity);
        opacity.opacity = 255;

        this.tiles.push(tile);
        this.tileOpacities.push(opacity);
      }
    }
  }

  private setupTouch(): void {
    this.touchLayer.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.touchLayer.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.touchLayer.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.touchLayer.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  private onTouchStart(event: EventTouch): void {
    this.isTouching = true;
    const pos = this.getNormalizedPos(event);
    if (pos) {
      this.lastTouchPos = pos;
      this.processScratch(pos.x, pos.y);
    }
  }

  private onTouchMove(event: EventTouch): void {
    if (!this.isTouching) return;
    const pos = this.getNormalizedPos(event);
    if (!pos) return;

    if (this.lastTouchPos) {
      const dx = pos.x - this.lastTouchPos.x;
      const dy = pos.y - this.lastTouchPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(1, Math.ceil(dist / 0.015));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        this.processScratch(
          this.lastTouchPos.x + dx * t,
          this.lastTouchPos.y + dy * t,
        );
      }
    } else {
      this.processScratch(pos.x, pos.y);
    }
    this.lastTouchPos = pos;
  }

  private onTouchEnd(): void {
    this.isTouching = false;
    this.lastTouchPos = null;
  }

  private getNormalizedPos(event: EventTouch): { x: number; y: number } | null {
    const uiPos = event.getUILocation();
    const transform = this.node.getComponent(UITransform);
    if (!transform) return null;

    const worldPos = new Vec3(uiPos.x, uiPos.y, 0);
    const localPos = transform.convertToNodeSpaceAR(worldPos);

    const half = this.boardSize / 2;
    if (localPos.x < -half || localPos.x > half || localPos.y < -half || localPos.y > half) {
      return null;
    }

    return {
      x: (localPos.x + half) / this.boardSize,
      y: (localPos.y + half) / this.boardSize,
    };
  }

  private processScratch(nx: number, ny: number): void {
    const isCorrectTool = this.level.allowedTools.includes(this.currentTool.type);
    if (!isCorrectTool) {
      this.currentCombo = 0;
      this.callbacks?.onMistake();
      this.callbacks?.onToolUse(this.currentTool.type, false);
      this.context?.vibrate(this.currentTool.vibrationMs);
      return;
    }

    const points: StrokePoint[] = [{ x: nx, y: ny }];
    const result = this.coverage.applyStroke(
      points,
      this.currentTool.brushRadius * this.currentTool.erasePower,
    );

    if (result.changedCells > 0) {
      this.currentCombo++;
      this.callbacks?.onCombo(this.currentCombo);
      this.callbacks?.onToolUse(this.currentTool.type, true);
      this.context?.vibrate(this.currentTool.vibrationMs);
      this.context?.playEffect('sfx-scratch', 0.4);
      this.revealTiles(nx, ny, this.currentTool.brushRadius);
    } else {
      this.currentCombo = 0;
    }

    this.callbacks?.onCoverageUpdate(result.coverage);
  }

  private revealTiles(nx: number, ny: number, normalizedRadius: number): void {
    const col = Math.floor(nx * TILE_COLS);
    const row = Math.floor(ny * TILE_ROWS);
    const radius = Math.max(1, Math.ceil(normalizedRadius * TILE_COLS * 1.5));

    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= TILE_ROWS || c < 0 || c >= TILE_COLS) continue;

        const dist = Math.sqrt(dc * dc + dr * dr);
        if (dist > radius) continue;

        const idx = r * TILE_COLS + c;
        const opacity = this.tileOpacities[idx];
        if (opacity && opacity.opacity > 0) {
          opacity.opacity = 0;
        }
      }
    }
  }

  switchTool(tool: ToolConfig): void {
    this.currentTool = tool;
  }

  getCoverage(): number {
    return this.coverage?.coverage ?? 0;
  }

  clear(): void {
    this.touchLayer.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.touchLayer.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.touchLayer.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.touchLayer.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);

    for (const tile of this.tiles) {
      tile.destroy();
    }
    this.tiles = [];
    this.tileOpacities = [];

    this.cleanLayer.destroyAllChildren();
    this.dirtyLayer.destroyAllChildren();
  }
}
