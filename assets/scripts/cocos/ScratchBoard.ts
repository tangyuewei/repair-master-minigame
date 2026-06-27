import {
  _decorator,
  Component,
  Node,
  Graphics,
  UITransform,
  Color,
  Vec3,
  EventTouch,
  Sprite,
  SpriteFrame,
  Mask,
} from 'cc';
import { ScratchCoverage } from '../domain/scratchCoverage.ts';
import type { LevelConfig, RepairToolType, StrokePoint, ToolConfig } from '../domain/types.ts';

const { ccclass } = _decorator;

const MASK_CELLS = 96; // 与域逻辑一致
const UI_2D_LAYER = 1 << 25;

const THEME_DIRTY_COLORS: Record<string, Color> = {
  wall:      new Color(88, 78, 65, 255),
  sticker:   new Color(120, 100, 80, 255),
  hole:      new Color(60, 55, 50, 255),
  floor:     new Color(90, 70, 50, 255),
  furniture: new Color(75, 55, 35, 255),
  phone:     new Color(100, 105, 115, 255),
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
  private coverage!: ScratchCoverage;
  private level!: LevelConfig;
  private availableTools: ToolConfig[] = [];
  private currentTool!: ToolConfig;
  private currentCombo = 0;
  private isTouching = false;
  private lastTouchPos: { x: number; y: number } | null = null;
  private callbacks: ScratchBoardCallbacks | null = null;
  private context: ScratchBoardContext | null = null;
  private themeSpriteFrame: SpriteFrame | null = null;
  
  // 使用 Mask 组件实现高效的刮除效果
  private maskNode!: Node;
  private maskGraphics!: Graphics; // 用于刮除的 Graphics（在 Mask 上画圆形）
  private dirtyGraphics!: Graphics; // 污渍层

  setup(
    level: LevelConfig,
    tools: ToolConfig[],
    selectedTool: ToolConfig,
    boardSize: number,
    callbacks: ScratchBoardCallbacks,
    context?: ScratchBoardContext,
    themeSpriteFrame?: SpriteFrame | null,
  ): void {
    this.level = level;
    this.availableTools = tools;
    this.currentTool = selectedTool;
    this.boardSize = boardSize;
    this.callbacks = callbacks;
    this.context = context ?? null;
    this.currentCombo = 0;
    this.themeSpriteFrame = themeSpriteFrame ?? null;

    this.coverage = new ScratchCoverage({
      widthCells: MASK_CELLS,
      heightCells: MASK_CELLS,
    });

    this.buildBoard();
  }

  private buildBoard(): void {
    this.node.removeAllChildren();

    const transform = this.node.getComponent(UITransform);
    if (transform) {
      transform.setContentSize(this.boardSize, this.boardSize);
    }
    this.node.layer = UI_2D_LAYER;

    // 1. 底层：干净的表面（修复后）
    this.createCleanLayer();

    // 2. 中层：Mask + 污渍（需要刮除的部分）
    this.createMaskLayer();

    // 3. 顶层：触摸层（接收触摸事件）
    this.createTouchLayer();
  }

  private createCleanLayer(): void {
    const cleanNode = new Node('CleanLayer');
    cleanNode.layer = UI_2D_LAYER;
    
    if (this.themeSpriteFrame) {
      const sprite = cleanNode.addComponent(Sprite);
      sprite.spriteFrame = this.themeSpriteFrame;
      sprite.type = 0; // SIMPLE
      sprite.sizeMode = 1; // CUSTOM
      const spriteTransform = cleanNode.getComponent(UITransform) || cleanNode.addComponent(UITransform);
      spriteTransform.setContentSize(this.boardSize, this.boardSize);
    } else {
      const colors = THEME_DIRTY_COLORS;
      const cleanColor = new Color(
        255 - (colors[this.level.theme]?.r || 200),
        255 - (colors[this.level.theme]?.g || 200),
        255 - (colors[this.level.theme]?.b || 200),
        255
      );
      const gfx = cleanNode.addComponent(Graphics);
      gfx.fillColor = cleanColor;
      gfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
      gfx.fill();
    }
    
    cleanNode.setParent(this.node);
    cleanNode.setSiblingIndex(0);
  }

  private createMaskLayer(): void {
    // 创建 Mask 节点（反向蒙版）
    this.maskNode = new Node('MaskLayer');
    this.maskNode.layer = UI_2D_LAYER;
    
    const mask = this.maskNode.addComponent(Mask);
    mask.type = 1; // STENCIL
    mask.inverted = true; // 反向：Mask 形状外的内容可见
    
    const maskTransform = this.maskNode.getComponent(UITransform) || this.maskNode.addComponent(UITransform);
    maskTransform.setContentSize(this.boardSize, this.boardSize);
    
    // 在 Mask 下创建污渍层
    this.createDirtyLayer();
    
    // 创建用于刮除的 Graphics（在 Mask 上画圆形，实现"挖洞"）
    const eraseNode = new Node('EraseGraphics');
    eraseNode.layer = UI_2D_LAYER;
    this.maskGraphics = eraseNode.addComponent(Graphics);
    this.maskGraphics.fillColor = new Color(255, 255, 255, 255);
    eraseNode.setParent(this.maskNode);
    
    this.maskNode.setParent(this.node);
    this.maskNode.setSiblingIndex(1);
  }

  private createDirtyLayer(): void {
    const dirtyNode = new Node('DirtyLayer');
    dirtyNode.layer = UI_2D_LAYER;
    
    this.dirtyGraphics = dirtyNode.addComponent(Graphics);
    
    // 根据关卡配置生成污渍图案
    this.generateStainPattern();
    
    dirtyNode.setParent(this.maskNode);
  }

  private generateStainPattern(): void {
    const dirtyColor = THEME_DIRTY_COLORS[this.level.theme] || new Color(100, 100, 100, 255);
    this.dirtyGraphics.fillColor = dirtyColor;

    // 根据关卡难度生成不同的污渍图案
    const levelNumber = parseInt(this.level.id.replace('level', ''));
    const complexity = Math.floor(levelNumber / 5); // 0-3，随章节递增

    if (complexity <= 1) {
      // 第1-2章：简单污渍（大块区域）
      this.generateSimpleStains(complexity);
    } else {
      // 第3-4章：复杂污渍（小块 + 涂鸦）
      this.generateComplexStains(complexity);
    }
  }

  private generateSimpleStains(complexity: number): void {
    // 生成 3-6 个大块污渍
    const stainCount = 3 + complexity * 2;
    const halfSize = this.boardSize / 2;

    for (let i = 0; i < stainCount; i++) {
      const x = -halfSize + Math.random() * this.boardSize;
      const y = -halfSize + Math.random() * this.boardSize;
      const radius = 60 + Math.random() * 80;

      this.dirtyGraphics.fillColor = new Color(
        Math.min(255, dirtyColor.r + Math.random() * 60),
        Math.min(255, dirtyColor.g + Math.random() * 60),
        Math.min(255, dirtyColor.b + Math.random() * 60),
        255
      );

      this.dirtyGraphics.ellipse(x, y, radius, radius * (0.7 + Math.random() * 0.6));
      this.dirtyGraphics.fill();
    }
  }

  private generateComplexStains(complexity: number): void {
    const smallStainCount = 10 + complexity * 5;
    const halfSize = this.boardSize / 2;

    // 小块污渍
    for (let i = 0; i < smallStainCount; i++) {
      const x = -halfSize + Math.random() * this.boardSize;
      const y = -halfSize + Math.random() * this.boardSize;
      const size = 20 + Math.random() * 40;

      this.dirtyGraphics.fillColor = new Color(
        Math.min(255, dirtyColor.r + Math.random() * 80),
        Math.min(255, dirtyColor.g + Math.random() * 80),
        Math.min(255, dirtyColor.b + Math.random() * 80),
        255
      );

      this.dirtyGraphics.rect(x - size / 2, y - size / 2, size, size);
      this.dirtyGraphics.fill();
    }

    // 涂鸦线条
    const scratchCount = 5 + complexity * 3;
    for (let i = 0; i < scratchCount; i++) {
      const startX = -halfSize + Math.random() * this.boardSize;
      const startY = -halfSize + Math.random() * this.boardSize;
      const endX = startX + (Math.random() - 0.5) * 200;
      const endY = startY + (Math.random() - 0.5) * 200;

      this.dirtyGraphics.strokeColor = new Color(
        Math.min(255, dirtyColor.r + Math.random() * 100),
        Math.min(255, dirtyColor.g + Math.random() * 100),
        Math.min(255, dirtyColor.b + Math.random() * 100),
        255
      );
      this.dirtyGraphics.lineWidth = 3 + Math.random() * 5;
      this.dirtyGraphics.moveTo(startX, startY);
      this.dirtyGraphics.lineTo(endX, endY);
      this.dirtyGraphics.stroke();
    }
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
    touchNode.setSiblingIndex(2);
  }

  private onTouchStart(event: EventTouch): void {
    this.isTouching = true;
    const pos = event.getUILocation();
    const localPos = this.convertToLocal(pos.x, pos.y);
    if (localPos) {
      this.lastTouchPos = localPos;
      this.processScratch(localPos.x, localPos.y);
    }
  }

  private onTouchMove(event: EventTouch): void {
    if (!this.isTouching) return;
    const pos = event.getUILocation();
    const localPos = this.convertToLocal(pos.x, pos.y);
    if (localPos && this.lastTouchPos) {
      this.interpolatePoints(this.lastTouchPos, localPos);
      this.lastTouchPos = localPos;
    }
  }

  private onTouchEnd(): void {
    this.isTouching = false;
    this.lastTouchPos = null;
  }

  private convertToLocal(x: number, y: number): { x: number; y: number } | null {
    const camera = this.node.scene?.getComponentInChildren(Camera);
    if (!camera) return null;
    const screenPos = new Vec3(x, y, 0);
    const worldPos = camera.screenToWorld(screenPos);
    const localPos3 = this.node.inverseTransformPoint(worldPos);
    return {
      x: (localPos3.x + this.boardSize / 2) / this.boardSize,
      y: (localPos3.y + this.boardSize / 2) / this.boardSize,
    };
  }

  private interpolatePoints(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const step = 0.02;
    const steps = Math.ceil(distance / step);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.processScratch(from.x + dx * t, from.y + dy * t);
    }
  }

  private processScratch(nx: number, ny: number): void {
    const isCorrectTool = this.level.allowedTools.includes(this.currentTool.type);
    if (!isCorrectTool) {
      this.currentCombo = 0;
      this.callbacks?.onMistake();
      this.callbacks?.onToolUse(this.currentTool.type, false);
      this.context?.vibrate(50);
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
      
      // 震动反馈
      this.context?.vibrate(this.currentTool.vibrationMs);
      
      // 音效
      this.context?.playEffect('sfx-scratch', 0.4);

      // 在 Mask 上画圆形（"挖洞"，显示干净图片）
      this.eraseAt(nx, ny, this.currentTool.brushRadius);
    } else {
      this.currentCombo = 0;
    }

    this.callbacks?.onCoverageUpdate(result.coverage);
  }

  private eraseAt(nx: number, ny: number, radius: number): void {
    // 在 Mask 的 Graphics 上画圆形，实现"挖洞"效果
    const halfSize = this.boardSize / 2;
    const x = -halfSize + nx * this.boardSize;
    const y = -halfSize + ny * this.boardSize;
    const r = radius * this.boardSize;

    this.maskGraphics.circle(x, y, r);
    this.maskGraphics.fill();
  }

  switchTool(tool: ToolConfig): void {
    this.currentTool = tool;
  }

  getCoverage(): number {
    return this.coverage.coverage;
  }

  reset(): void {
    this.coverage.reset();
    this.currentCombo = 0;
    
    // 清除 Mask 上的所有"挖洞"图形
    this.maskGraphics.clear();
    
    // 重新生成污渍（因为每次reset后可能进入下一关）
    this.dirtyGraphics.clear();
    this.generateStainPattern();
  }
}
