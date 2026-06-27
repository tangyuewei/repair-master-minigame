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
  Mask,
  Camera,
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
  // Cocos Creator 3.8 Mask(stencil)：stencil 形状由挂载 Mask 组件的节点本身的 Graphics 定义
  // 子节点会被 stencil 裁剪，inverted=true 时子节点在 stencil 形状外可见、形状内不可见
  private maskNode!: Node;
  private maskStencilGfx!: Graphics; // 挂载在 maskNode 上的 Graphics，用于定义 stencil 形状
  private dirtyGraphics!: Graphics; // 污渍层（maskNode 的子节点，被 stencil 裁剪）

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
    // Cocos Creator 3.8：Mask 的 stencil 由挂载 Mask 组件的节点本身的 Graphics 定义
    // 子节点会被 stencil 裁剪；inverted=true 时子节点在 stencil 形状外可见、形状内不可见
    this.maskNode = new Node('MaskLayer');
    this.maskNode.layer = UI_2D_LAYER;

    const mask = this.maskNode.addComponent(Mask);
    mask.type = 1; // STENCIL
    mask.inverted = true; // 反向：stencil 形状内子节点不可见（露出底部 CleanLayer）

    const maskTransform = this.maskNode.getComponent(UITransform) || this.maskNode.addComponent(UITransform);
    maskTransform.setContentSize(this.boardSize, this.boardSize);

    // 在 maskNode 本身上添加 Graphics，用于定义 stencil 形状（刮除时在此画圆形）
    // 初始不画任何形状 → stencil 为空 → inverted=true 时子节点（DirtyLayer）全程可见
    this.maskStencilGfx = this.maskNode.addComponent(Graphics);
    this.maskStencilGfx.fillColor = new Color(255, 255, 255, 255); // 不透明，stencil 生效

    // 在 Mask 下创建污渍层（会被 stencil 裁剪）
    this.createDirtyLayer();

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
    // 锚点保持默认 (0.5,0.5)，与 boardNode 一致，位置 (0,0) 即完全重叠
    touchNode.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    touchNode.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    touchNode.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    touchNode.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    touchNode.setParent(this.node);
    touchNode.setSiblingIndex(2);
  }

  /**
   * 将触摸事件坐标转换为 ScratchBoard 本地归一化坐标 (0~1)
   * Cocos Creator 3.8 正确做法：
   *   1. getLocation() 返回屏幕像素坐标（左下角原点）
   *   2. Camera.screenToWorld() 将屏幕坐标转换为世界坐标
   *   3. UITransform.convertToNodeSpaceAR() 将世界坐标转换为节点本地坐标
   */
  private convertTouchToLocal(event: EventTouch): { x: number; y: number } | null {
    const uiTransform = this.node.getComponent(UITransform);
    if (!uiTransform) return null;

    // 获取 UI 相机（场景中的第一个 Camera）
    const camera = this.node.scene?.getComponentInChildren(Camera);
    if (!camera) {
      // 后备方案：假设 Canvas 在世界原点，直接用 getUILocation 做近似转换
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

    // 标准路径：通过 Camera 转换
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
    const localPos = this.convertTouchToLocal(event);
    if (localPos) {
      this.lastTouchPos = localPos;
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
    // 在 Mask 节点的 Graphics 上画圆形（定义 stencil 形状）
    // Cocos Creator 3.8：Mask(stencil) 使用挂载 Mask 组件的节点本身的 Graphics 作为 stencil
    // inverted=true 时，stencil 形状内子节点（DirtyLayer）不可见，露出底部 CleanLayer
    const halfSize = this.boardSize / 2;
    const x = -halfSize + nx * this.boardSize; // 归一化坐标(0~1) → 本地坐标(-half~+half)
    const y = -halfSize + ny * this.boardSize;
    const r = radius * this.boardSize;

    this.maskStencilGfx.circle(x, y, r);
    this.maskStencilGfx.fill();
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
    
    // 清除 Mask stencil 上的所有"挖洞"图形（恢复初始状态：stencil 为空，DirtyLayer 全程可见）
    this.maskStencilGfx.clear();
    // 重新设置 fillColor（clear() 会重置 Graphics 状态）
    this.maskStencilGfx.fillColor = new Color(255, 255, 255, 255);
    
    // 重新生成污渍（因为每次reset后可能进入下一关）
    this.dirtyGraphics.clear();
    this.generateStainPattern();
  }
}
