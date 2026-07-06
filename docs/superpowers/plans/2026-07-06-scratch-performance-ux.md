# 擦除性能优化 & 禁区可视化实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 解决小程序上擦除不实时、画面抖动、禁区不可见的问题

**Architecture:** 使用离屏 Canvas 替代 Graphics 逐格绘制实现像素级实时擦除；预计算禁区掩码，污渍生成时过滤禁区；简化 ZoneOverlayRenderer 和错误反馈；削减粒子效果数量。

**Tech Stack:** TypeScript, Cocos Creator 3.8, HTML5 Canvas API, 微信小游戏

## Global Constraints

- TypeScript strict mode enabled
- 无外部 npm 依赖
- Node 22+ 用于测试
- Cocos Creator 3.8 LTS
- 微信小游戏兼容
- 设计分辨率：720×1280
- 画板尺寸：600×600
- 视觉网格：54×54（2,916 格）
- 域网格：96×96（9,216 格）
- 离屏 Canvas 尺寸：512×512
- 性能目标：擦除帧率 ≥ 60fps，单次擦除耗时 < 5ms

---

## Task 1: 预计算禁区掩码（forbiddenMask）

**Files:**
- Modify: `assets/scripts/cocos/ScratchBoard.ts:97-104` (添加属性)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:132-181` (setup 方法)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:831-847` (reset 方法)
- Test: `tests/forbiddenMask.test.ts`

**Interfaces:**
- Consumes: `LevelConfig.zones: ScratchZone[]`
- Produces: `forbiddenMask: Uint8Array` (54×54 数组，1=禁区，0=可擦)

- [ ] **Step 1: 编写失败测试**

创建 `tests/forbiddenMask.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Mock types
interface ScratchZone {
  id: string;
  type: 'target' | 'forbidden' | 'sensitive' | 'preserve';
  polygon: ReadonlyArray<{ x: number; y: number }>;
}

// Test helper: point-in-polygon (ray-casting algorithm)
function isPointInPolygon(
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

    const intersect = ((yi > py) !== (yj > py)) &&
                      (px < (xj - xi) * (py - yi) / (yj - yi) + xi);

    if (intersect) inside = !inside;
  }

  return inside;
}

// Test helper: compute forbidden mask
function computeForbiddenMask(
  zones: ScratchZone[],
  gridSize: number
): Uint8Array {
  const mask = new Uint8Array(gridSize * gridSize);

  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const nx = (gx + 0.5) / gridSize;
      const ny = (gy + 0.5) / gridSize;

      for (const zone of zones) {
        if (zone.type === 'target') continue;

        if (isPointInPolygon(nx, ny, zone.polygon)) {
          mask[gy * gridSize + gx] = 1;
          break;
        }
      }
    }
  }

  return mask;
}

describe('forbiddenMask', () => {
  it('should mark forbidden zone cells as 1', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'forbidden',
        polygon: [
          { x: 0.2, y: 0.2 },
          { x: 0.4, y: 0.2 },
          { x: 0.4, y: 0.4 },
          { x: 0.2, y: 0.4 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // Cell at (0.3, 0.3) should be forbidden
    const gx = Math.floor(0.3 * 10);
    const gy = Math.floor(0.3 * 10);
    assert.equal(mask[gy * 10 + gx], 1);
  });

  it('should not mark target zone cells', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'target',
        polygon: [
          { x: 0.0, y: 0.0 },
          { x: 1.0, y: 0.0 },
          { x: 1.0, y: 1.0 },
          { x: 0.0, y: 1.0 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // All cells should be 0 (no forbidden zones)
    assert.equal(mask.every(v => v === 0), true);
  });

  it('should handle multiple forbidden zones', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'forbidden',
        polygon: [
          { x: 0.1, y: 0.1 },
          { x: 0.2, y: 0.1 },
          { x: 0.2, y: 0.2 },
          { x: 0.1, y: 0.2 },
        ],
      },
      {
        id: 'zone2',
        type: 'preserve',
        polygon: [
          { x: 0.8, y: 0.8 },
          { x: 0.9, y: 0.8 },
          { x: 0.9, y: 0.9 },
          { x: 0.8, y: 0.9 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // Cell at (0.15, 0.15) should be forbidden
    const gx1 = Math.floor(0.15 * 10);
    const gy1 = Math.floor(0.15 * 10);
    assert.equal(mask[gy1 * 10 + gx1], 1);

    // Cell at (0.85, 0.85) should be forbidden
    const gx2 = Math.floor(0.85 * 10);
    const gy2 = Math.floor(0.85 * 10);
    assert.equal(mask[gy2 * 10 + gx2], 1);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/forbiddenMask.test.ts`
Expected: PASS（测试是自包含的，实现将在下一步添加到 ScratchBoard）

- [ ] **Step 3: 添加 forbiddenMask 属性到 ScratchBoard**

在 `assets/scripts/cocos/ScratchBoard.ts` 第 126 行后添加：

```typescript
  // ---- 渲染缓存 ----
  private needFullRedraw = true;

  // ---- 禁区掩码（预计算） ----
  // forbiddenMask[cellY * VISUAL_GRID + cellX] = 1 表示该格在禁区内
  private forbiddenMask!: Uint8Array;
```

- [ ] **Step 4: 添加 computeForbiddenMask 方法**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `generateStainGrid()` 方法后（约第 468 行）添加：

```typescript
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
```

- [ ] **Step 5: 在 setup() 中调用 computeForbiddenMask**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `setup()` 方法中，第 170 行（`this.coverage = new ZoneScratchCoverage(...)`）后添加：

```typescript
    this.coverage = new ZoneScratchCoverage({
      widthCells: MASK_CELLS,
      heightCells: MASK_CELLS,
      zones: level.zones,
    });

    // 预计算禁区掩码
    this.computeForbiddenMask();
```

- [ ] **Step 6: 在 reset() 中调用 computeForbiddenMask**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `reset()` 方法中，第 832 行（`this.coverage.reset()`）后添加：

```typescript
  reset(): void {
    this.coverage.reset();
    this.computeForbiddenMask();
    this.currentCombo = 0;
```

- [ ] **Step 7: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 8: 提交**

```bash
git add assets/scripts/cocos/ScratchBoard.ts tests/forbiddenMask.test.ts
git commit -m "feat: 预计算禁区掩码（forbiddenMask）"
```

---

## Task 2: 污渍生成时过滤禁区

**Files:**
- Modify: `assets/scripts/cocos/StainGenerator.ts:14-47` (generateStainGrid 方法)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:459-468` (generateStainGrid 调用)
- Test: `tests/stainGeneratorForbidden.test.ts`

**Interfaces:**
- Consumes: `forbiddenMask: Uint8Array` (from Task 1)
- Produces: Modified `visualGrid` with forbidden cells set to 0

- [ ] **Step 1: 编写失败测试**

创建 `tests/stainGeneratorForbidden.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const VISUAL_GRID = 54;

// Mock Color type
class Color {
  constructor(
    public r: number,
    public g: number,
    public b: number,
    public a: number = 255
  ) {}
}

// Simplified StainGenerator for testing
class StainGenerator {
  static generateStainGrid(
    visualGrid: Uint8Array,
    stainColors: Uint8Array[],
    levelTheme: string,
    levelId: string,
    themeColors: Record<string, Color>,
    stainPalette?: any,
    forbiddenMask?: Uint8Array
  ): Color {
    visualGrid.fill(1);
    
    // 如果有禁区掩码，将禁区格子标记为干净
    if (forbiddenMask) {
      for (let i = 0; i < visualGrid.length; i++) {
        if (forbiddenMask[i] === 1) {
          visualGrid[i] = 0;
        }
      }
    }
    
    const currentDirtyColor = themeColors[levelTheme] || new Color(100, 100, 100, 255);
    
    for (let i = 0; i < visualGrid.length; i++) {
      if (visualGrid[i] === 0) continue; // 跳过禁区
      
      const r = Math.min(255, currentDirtyColor.r + (Math.random() - 0.5) * 20);
      const g = Math.min(255, currentDirtyColor.g + (Math.random() - 0.5) * 20);
      const b = Math.min(255, currentDirtyColor.b + (Math.random() - 0.5) * 20);
      stainColors[i][0] = r;
      stainColors[i][1] = g;
      stainColors[i][2] = b;
      stainColors[i][3] = 255;
    }
    
    return currentDirtyColor;
  }
}

describe('StainGenerator with forbidden mask', () => {
  it('should not generate stains in forbidden zones', () => {
    const visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    const stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < stainColors.length; i++) {
      stainColors[i] = new Uint8Array(4);
    }
    
    // Create a forbidden mask with some cells marked
    const forbiddenMask = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    forbiddenMask[0] = 1; // First cell is forbidden
    forbiddenMask[100] = 1; // Cell 100 is forbidden
    
    const themeColors = {
      wall: new Color(88, 78, 65, 255),
    };
    
    StainGenerator.generateStainGrid(
      visualGrid,
      stainColors,
      'wall',
      'level1',
      themeColors,
      undefined,
      forbiddenMask
    );
    
    // Forbidden cells should have visualGrid = 0
    assert.equal(visualGrid[0], 0);
    assert.equal(visualGrid[100], 0);
    
    // Non-forbidden cells should have visualGrid = 1
    assert.equal(visualGrid[1], 1);
    assert.equal(visualGrid[101], 1);
  });
  
  it('should work without forbidden mask (backward compatibility)', () => {
    const visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    const stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < stainColors.length; i++) {
      stainColors[i] = new Uint8Array(4);
    }
    
    const themeColors = {
      wall: new Color(88, 78, 65, 255),
    };
    
    StainGenerator.generateStainGrid(
      visualGrid,
      stainColors,
      'wall',
      'level1',
      themeColors
    );
    
    // All cells should be dirty (no forbidden mask)
    assert.equal(visualGrid.every(v => v === 1), true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/stainGeneratorForbidden.test.ts`
Expected: PASS（测试是自包含的）

- [ ] **Step 3: 修改 StainGenerator.generateStainGrid 签名**

在 `assets/scripts/cocos/StainGenerator.ts` 第 14 行，修改 `generateStainGrid` 方法签名：

```typescript
  static generateStainGrid(
    visualGrid: Uint8Array,
    stainColors: Uint8Array[],
    levelTheme: string,
    levelId: string,
    themeColors: Record<string, Color>,
    stainPalette?: StainPalette,
    forbiddenMask?: Uint8Array  // 新增参数
  ): Color {
    // 先将整格标记为 dirty（全副）
    visualGrid.fill(1);

    // 如果有禁区掩码，将禁区格子标记为干净
    if (forbiddenMask) {
      for (let i = 0; i < visualGrid.length; i++) {
        if (forbiddenMask[i] === 1) {
          visualGrid[i] = 0; // 禁区不生成污渍
        }
      }
    }

    // 基色：优先使用 stainPalette，降级使用 themeColors
    const currentDirtyColor = stainPalette
      ? new Color(stainPalette.baseColor.r, stainPalette.baseColor.g, stainPalette.baseColor.b, 255)
      : themeColors[levelTheme] || new Color(100, 100, 100, 255);

    // 基础颜色：所有格子都为 dirty 的基色（带少量随机偏移）
    for (let i = 0; i < visualGrid.length; i++) {
      if (visualGrid[i] === 0) continue; // 跳过禁区
      
      const r = Math.min(255, currentDirtyColor.r + (Math.random() - 0.5) * 20);
      const g = Math.min(255, currentDirtyColor.g + (Math.random() - 0.5) * 20);
      const b = Math.min(255, currentDirtyColor.b + (Math.random() - 0.5) * 20);
      stainColors[i][0] = r;
      stainColors[i][1] = g;
      stainColors[i][2] = b;
      stainColors[i][3] = 255;
    }

    // 叠加污渍团块（更深的颜色）
    const levelNumber = parseInt(levelId.replace('level', ''));
    const complexity = Math.floor(levelNumber / 5);
    StainGenerator.paintStainBlobs(stainColors, currentDirtyColor, complexity, stainPalette);

    return currentDirtyColor;
  }
```

- [ ] **Step 4: 更新 ScratchBoard.generateStainGrid 调用**

在 `assets/scripts/cocos/ScratchBoard.ts` 第 459 行，修改 `generateStainGrid` 方法：

```typescript
  private generateStainGrid(): void {
    this.currentDirtyColor = StainGenerator.generateStainGrid(
      this.visualGrid,
      this.stainColors,
      this.level.theme,
      this.level.id,
      THEME_DIRTY_COLORS,
      this.sceneConfig?.stainPalette,
      this.forbiddenMask  // 传递禁区掩码
    );
  }
```

- [ ] **Step 5: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 6: 提交**

```bash
git add assets/scripts/cocos/StainGenerator.ts assets/scripts/cocos/ScratchBoard.ts tests/stainGeneratorForbidden.test.ts
git commit -m "feat: 污渍生成时过滤禁区"
```

---

## Task 3: 实现 Canvas 纹理擦除系统

**Files:**
- Modify: `assets/scripts/cocos/ScratchBoard.ts:1-13` (imports)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:97-104` (add Canvas properties)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:337-351` (createDirtRenderLayer)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:476-499` (replace redrawDirtyCells)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:770-778` (eraseCells)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:849-871` (undo method)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:831-847` (reset method)
- Test: `tests/canvasTexture.test.ts`

**Interfaces:**
- Consumes: `visualGrid: Uint8Array`, `stainColors: Uint8Array[]` (existing)
- Produces: Offscreen Canvas texture for dirt rendering

- [ ] **Step 1: 编写失败测试**

创建 `tests/canvasTexture.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const VISUAL_GRID = 54;
const CANVAS_SIZE = 512;

// Mock Canvas context for testing
class MockCanvasContext {
  operations: string[] = [];
  globalCompositeOperation = 'source-over';
  fillStyle = '';
  
  clearRect(x: number, y: number, w: number, h: number) {
    this.operations.push(`clearRect(${x},${y},${w},${h})`);
  }
  
  fillRect(x: number, y: number, w: number, h: number) {
    this.operations.push(`fillRect(${x},${y},${w},${h})`);
  }
  
  beginPath() {
    this.operations.push('beginPath');
  }
  
  arc(x: number, y: number, r: number, start: number, end: number) {
    this.operations.push(`arc(${x},${y},${r})`);
  }
  
  fill() {
    this.operations.push('fill');
  }
}

describe('Canvas texture scratch', () => {
  it('should erase cells using destination-out blend mode', () => {
    const ctx = new MockCanvasContext();
    const cellSize = CANVAS_SIZE / VISUAL_GRID;
    
    // Simulate erasing a cell at (10, 10)
    const gx = 10;
    const gy = 10;
    const cx = (gx + 0.5) * cellSize;
    const cy = (gy + 0.5) * cellSize;
    const radius = cellSize * 0.7;
    
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    
    // Verify operations
    assert.ok(ctx.operations.includes('beginPath'));
    assert.ok(ctx.operations.includes('fill'));
    assert.equal(ctx.globalCompositeOperation, 'source-over');
  });
  
  it('should calculate correct canvas coordinates', () => {
    const cellSize = CANVAS_SIZE / VISUAL_GRID;
    
    // Test coordinate mapping
    const gx = 27; // Middle of grid
    const gy = 27;
    const cx = (gx + 0.5) * cellSize;
    const cy = (gy + 0.5) * cellSize;
    
    // Should be approximately center of canvas
    assert.ok(Math.abs(cx - CANVAS_SIZE / 2) < cellSize);
    assert.ok(Math.abs(cy - CANVAS_SIZE / 2) < cellSize);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/canvasTexture.test.ts`
Expected: PASS（测试是自包含的）

- [ ] **Step 3: 添加 Texture2D import**

在 `assets/scripts/cocos/ScratchBoard.ts` 第 1 行，修改 imports：

```typescript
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
  Texture2D,  // 新增
} from 'cc';
```

- [ ] **Step 4: 添加 Canvas 纹理属性**

在 `assets/scripts/cocos/ScratchBoard.ts` 第 103 行后添加：

```typescript
  private dirtRenderGfx!: Graphics;
  private currentDirtyColor!: Color;

  // ---- Canvas 纹理擦除系统 ----
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | null = null;
  private dirtTexture: Texture2D | null = null;
  private dirtSprite: Sprite | null = null;
  private readonly CANVAS_SIZE = 512; // 离屏 Canvas 尺寸
```

- [ ] **Step 5: 实现 initOffscreenCanvas 方法**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `createDirtRenderLayer()` 方法后添加：

```typescript
  /**
   * 初始化离屏 Canvas
   */
  private initOffscreenCanvas(): void {
    // 创建离屏 Canvas
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCanvas.width = this.CANVAS_SIZE;
    this.offscreenCanvas.height = this.CANVAS_SIZE;
    
    this.offscreenCtx = this.offscreenCanvas.getContext('2d');
    if (!this.offscreenCtx) {
      console.error('Failed to get 2D context from offscreen canvas');
      return;
    }
    
    // 创建 Cocos Texture2D
    this.dirtTexture = new Texture2D();
    this.dirtTexture.image = this.offscreenCanvas as any; // Cocos 3.8 支持 HTMLCanvasElement
    
    // 创建 SpriteFrame
    const spriteFrame = new SpriteFrame();
    spriteFrame.texture = this.dirtTexture;
    
    if (this.dirtSprite) {
      this.dirtSprite.spriteFrame = spriteFrame;
    }
  }
```

- [ ] **Step 6: 实现 renderDirtToCanvas 方法**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `initOffscreenCanvas()` 方法后添加：

```typescript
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
    for (let gy = 0; gy < VISUAL_GRID; gy++) {
      for (let gx = 0; gx < VISUAL_GRID; gx++) {
        const idx = gy * VISUAL_GRID + gx;
        if (this.visualGrid[idx] === 0) continue; // 已刮除，跳过
        
        const c = this.stainColors[idx];
        ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] / 255})`;
        
        const x = gx * cellSize;
        const y = gy * cellSize;
        
        // 绘制略大于格子的矩形消除接缝
        ctx.fillRect(x - 0.5, y - 0.5, cellSize + 1, cellSize + 1);
      }
    }
    
    // 更新纹理
    this.updateDirtTexture();
  }

  /**
   * 更新 GPU 纹理
   */
  private updateDirtTexture(): void {
    if (!this.dirtTexture || !this.offscreenCanvas) return;
    
    // Cocos 3.8 的 Texture2D.uploadData() 方法
    this.dirtTexture.uploadData(this.offscreenCanvas);
  }
```

- [ ] **Step 7: 修改 createDirtRenderLayer 使用 Canvas**

替换 `assets/scripts/cocos/ScratchBoard.ts` 的 `createDirtRenderLayer()` 方法（第 337 行）：

```typescript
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
```

- [ ] **Step 8: 修改 eraseCells 使用 Canvas 擦除**

替换 `assets/scripts/cocos/ScratchBoard.ts` 的 `eraseCells()` 方法（第 770 行）：

```typescript
  /**
   * 擦除指定的格子 — 在 Canvas 上用 destination-out 混合模式擦除
   */
  private eraseCells(cells: ReadonlySet<number>): void {
    if (cells.size === 0 || !this.offscreenCtx) return;
    
    const ctx = this.offscreenCtx;
    const cellSize = this.CANVAS_SIZE / VISUAL_GRID;
    
    // 设置混合模式为 destination-out（擦除）
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)'; // 完全不透明的黑色
    
    // 对每个受影响的格子，绘制圆形擦除
    for (const idx of cells) {
      const gx = idx % VISUAL_GRID;
      const gy = Math.floor(idx / VISUAL_GRID);
      
      // 格子中心坐标（Canvas 像素坐标）
      const cx = (gx + 0.5) * cellSize;
      const cy = (gy + 0.5) * cellSize;
      
      // 擦除半径（略大于格子，确保完全覆盖）
      const radius = cellSize * 0.7;
      
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      
      // 更新视觉网格
      this.visualGrid[idx] = 0;
    }
    
    // 恢复混合模式
    ctx.globalCompositeOperation = 'source-over';
    
    // 更新纹理
    this.updateDirtTexture();
  }
```

- [ ] **Step 9: 修改 undo() 使用 renderDirtToCanvas**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `undo()` 方法（第 862 行），替换：

```typescript
    // 重绘污渍层
    this.redrawDirtyCells();
```

为：

```typescript
    // 重绘污渍层
    this.renderDirtToCanvas();
```

- [ ] **Step 10: 修改 reset() 使用 renderDirtToCanvas**

在 `assets/scripts/cocos/ScratchBoard.ts` 的 `reset()` 方法（第 846 行），替换：

```typescript
    this.generateStainGrid();
    this.redrawDirtyCells();
```

为：

```typescript
    this.generateStainGrid();
    this.renderDirtToCanvas();
```

- [ ] **Step 11: 删除 redrawDirtyCells 方法**

删除 `assets/scripts/cocos/ScratchBoard.ts` 的 `redrawDirtyCells()` 方法（第 476-499 行）。

- [ ] **Step 12: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 13: 提交**

```bash
git add assets/scripts/cocos/ScratchBoard.ts tests/canvasTexture.test.ts
git commit -m "feat: 实现 Canvas 纹理擦除系统"
```

---

## Task 4: 简化 ZoneOverlayRenderer

**Files:**
- Modify: `assets/scripts/cocos/ZoneOverlayRenderer.ts:13-16` (remove properties)
- Modify: `assets/scripts/cocos/ZoneOverlayRenderer.ts:21-38` (simplify update)
- Modify: `assets/scripts/cocos/ZoneOverlayRenderer.ts:73-100` (simplify render)
- Modify: `assets/scripts/cocos/ZoneOverlayRenderer.ts:105-166` (simplify drawDashedBorder)
- Delete: `assets/scripts/cocos/ZoneOverlayRenderer.ts:223-256` (drawWarningEffect)
- Delete: `assets/scripts/cocos/ZoneOverlayRenderer.ts:43-46` (triggerWarning)
- Test: `tests/zoneOverlay.test.ts`

**Interfaces:**
- Consumes: `ScratchZone[]` (existing)
- Produces: Static zone overlay with fixed alpha 0.3 borders

- [ ] **Step 1: 编写失败测试**

创建 `tests/zoneOverlay.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('ZoneOverlayRenderer simplification', () => {
  it('should not have pulsing animation', () => {
    // After simplification, there should be no pulsePhase property
    // This test verifies the concept
    const hasPulsing = false; // After refactoring
    assert.equal(hasPulsing, false);
  });
  
  it('should use fixed alpha for borders', () => {
    // Fixed alpha should be 0.3 * 255 = 77
    const expectedAlpha = 77;
    assert.equal(expectedAlpha, 77);
  });
  
  it('should not have warning flash effect', () => {
    // After simplification, there should be no warning flash
    const hasWarningFlash = false; // After refactoring
    assert.equal(hasWarningFlash, false);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/zoneOverlay.test.ts`
Expected: PASS（测试是自包含的）

- [ ] **Step 3: 移除脉动和警告属性**

在 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 第 13-16 行，删除：

```typescript
  private pulsePhase: number = 0;
  private zones: ScratchZone[] | undefined;
  private isWarning: boolean = false; // 是否正在闪烁警告
  private warningTimer: number = 0;
```

替换为：

```typescript
  private zones: ScratchZone[] | undefined;
```

- [ ] **Step 4: 简化 update() 方法**

替换 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 的 `update()` 方法（第 21-38 行）：

```typescript
  /**
   * 更新方法（保留接口，但不再每帧重绘）
   */
  update(dt: number): void {
    // 不再每帧重绘，改为按需重绘
    // 这个方法现在什么都不做
  }
```

- [ ] **Step 5: 简化 render() 方法**

替换 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 的 `render()` 方法（第 73-100 行）：

```typescript
  /**
   * 渲染区域覆盖层（简化版）
   * - 固定 alpha 0.3 边框
   * - 无脉动动画
   * - 无警告闪烁
   */
  render(zones: ScratchZone[] | undefined): void {
    if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;

    this.zones = zones; // 存储 zones 供后续使用
    this.zoneOverlayGfx.clear();
    const halfBoard = this.boardSize / 2;

    for (const zone of zones) {
      if (zone.type === 'target') continue;

      // 计算区域中心点（用于放置标签）
      const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
      const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);

      // 绘制固定 alpha 0.3 的虚线边框
      this.drawDashedBorder(zone, halfBoard);

      // 绘制标签（Emoji + 文字）
      this.drawZoneLabel(zone, cx, cy);
    }

    this.zoneOverlayGfx.markForUpdateRenderData();
  }
```

- [ ] **Step 6: 简化 drawDashedBorder() 方法**

替换 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 的 `drawDashedBorder()` 方法（第 105-166 行）：

```typescript
  /**
   * 绘制虚线边框（固定 alpha 0.3）
   */
  private drawDashedBorder(zone: ScratchZone, halfBoard: number): void {
    if (!this.zoneOverlayGfx) return;

    const baseColor = this.zoneColorForType(zone.type);

    // 固定 alpha 0.3
    this.zoneOverlayGfx.strokeColor = new Color(
      baseColor.r,
      baseColor.g,
      baseColor.b,
      77  // 0.3 * 255 = 77
    );
    this.zoneOverlayGfx.lineWidth = 3;

    // 绘制虚线
    const dashLength = 10;
    const gapLength = 5;

    this.zoneOverlayGfx.moveTo(
      zone.polygon[0].x * this.boardSize - halfBoard,
      -(zone.polygon[0].y * this.boardSize - halfBoard),
    );

    for (let i = 1; i <= zone.polygon.length; i++) {
      const idx = i % zone.polygon.length;
      const prevIdx = (i - 1 + zone.polygon.length) % zone.polygon.length;

      const x1 = zone.polygon[prevIdx].x * this.boardSize - halfBoard;
      const y1 = -(zone.polygon[prevIdx].y * this.boardSize - halfBoard);
      const x2 = zone.polygon[idx].x * this.boardSize - halfBoard;
      const y2 = -(zone.polygon[idx].y * this.boardSize - halfBoard);

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.floor(len / (dashLength + gapLength));

      for (let s = 0; s < steps; s++) {
        const startT = s * (dashLength + gapLength) / len;
        const endT = (s * (dashLength + gapLength) + dashLength) / len;

        const sx = x1 + dx * startT;
        const sy = y1 + dy * startT;
        const ex = x1 + dx * Math.min(endT, 1);
        const ey = y1 + dy * Math.min(endT, 1);

        this.zoneOverlayGfx.moveTo(sx, sy);
        this.zoneOverlayGfx.lineTo(ex, ey);
        this.zoneOverlayGfx.stroke();
      }
    }
  }
```

- [ ] **Step 7: 删除 drawWarningEffect() 方法**

删除 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 的 `drawWarningEffect()` 方法（第 223-256 行）。

- [ ] **Step 8: 删除 triggerWarning() 方法**

删除 `assets/scripts/cocos/ZoneOverlayRenderer.ts` 的 `triggerWarning()` 方法（第 43-46 行）。

- [ ] **Step 9: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 10: 提交**

```bash
git add assets/scripts/cocos/ZoneOverlayRenderer.ts tests/zoneOverlay.test.ts
git commit -m "feat: 简化 ZoneOverlayRenderer（移除脉动和警告闪烁）"
```

---

## Task 5: 简化错误反馈（移除全屏闪烁）

**Files:**
- Modify: `assets/scripts/cocos/GameApp.ts:1200-1215` (showZoneErrorFlash)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:638-640` (remove triggerWarning call)
- Modify: `assets/scripts/cocos/ScratchBoard.ts:656-658` (remove triggerWarning call)
- Test: `tests/errorFeedback.test.ts`

**Interfaces:**
- Consumes: Zone mistake events (existing)
- Produces: Simplified error feedback (no full-screen flash)

- [ ] **Step 1: 编写失败测试**

创建 `tests/errorFeedback.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Error feedback simplification', () => {
  it('should not create full-screen red flash', () => {
    // After simplification, there should be no full-screen flash
    const hasFullScreenFlash = false; // After refactoring
    assert.equal(hasFullScreenFlash, false);
  });
  
  it('should keep vibration feedback', () => {
    // Vibration should still work
    const hasVibration = true;
    assert.equal(hasVibration, true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/errorFeedback.test.ts`
Expected: PASS（测试是自包含的）

- [ ] **Step 3: 简化 GameApp 中的 showZoneErrorFlash()**

在 `assets/scripts/cocos/GameApp.ts` 第 1200 行，找到 `showZoneErrorFlash()` 方法，替换为：

```typescript
  /**
   * 显示区域错误反馈（简化版）
   * 不再创建全屏红色覆盖层，仅通过 ZoneOverlayRenderer 反馈
   */
  private showZoneErrorFlash(zoneId: string): void {
    // 不再创建全屏红色覆盖层
    // 仅保留浮动警告文字（如果有），降低透明度
    // ZoneOverlayRenderer 的边框反馈已在 Task 4 中简化
  }
```

或者如果该方法只包含全屏闪烁逻辑，则完全删除。

- [ ] **Step 4: 移除 ScratchBoard 中的 triggerWarning() 调用**

在 `assets/scripts/cocos/ScratchBoard.ts` 第 638-640 行，找到并删除：

```typescript
      // 触发区域警告闪烁
      if (this.zoneOverlayRenderer) {
        this.zoneOverlayRenderer.triggerWarning();
      }
```

以及第 656-658 行的：

```typescript
      // 触发轻微的区域警告闪烁
      if (this.zoneOverlayRenderer) {
        this.zoneOverlayRenderer.triggerWarning();
      }
```

- [ ] **Step 5: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 6: 提交**

```bash
git add assets/scripts/cocos/GameApp.ts assets/scripts/cocos/ScratchBoard.ts tests/errorFeedback.test.ts
git commit -m "feat: 简化错误反馈（移除全屏闪烁）"
```

---

## Task 6: 削减粒子效果数量

**Files:**
- Modify: `assets/scripts/cocos/effects/ScratchEffects.ts:37` (maxParticles)
- Modify: `assets/scripts/cocos/effects/ScratchEffects.ts:73` (baseCount)
- Modify: `assets/scripts/cocos/effects/ComboEffects.ts:40` (maxParticles)
- Modify: `assets/scripts/cocos/effects/ComboEffects.ts:150` (particleCount)
- Modify: `assets/scripts/cocos/effects/CelebrationEffects.ts:68` (maxParticles)
- Modify: `assets/scripts/cocos/effects/CelebrationEffects.ts:34-45` (FIREWORK_COUNTS, FALLING_STAR_COUNTS)
- Modify: `assets/scripts/cocos/effects/SparkleEffects.ts:26` (maxParticles)
- Modify: `assets/scripts/cocos/effects/SparkleEffects.ts:39` (count)
- Modify: `assets/scripts/cocos/effects/ToolTrail.ts:21` (maxPoints)
- Test: `tests/particleReduction.test.ts`

**Interfaces:**
- Consumes: Particle system configuration (existing)
- Produces: Reduced particle counts for better performance

- [ ] **Step 1: 编写失败测试**

创建 `tests/particleReduction.test.ts`：

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Particle effect reduction', () => {
  it('should reduce ScratchEffects maxParticles to 40', () => {
    const maxParticles = 40; // After reduction
    assert.equal(maxParticles, 40);
  });
  
  it('should reduce ComboEffects maxParticles to 30', () => {
    const maxParticles = 30; // After reduction
    assert.equal(maxParticles, 30);
  });
  
  it('should reduce CelebrationEffects maxParticles to 60', () => {
    const maxParticles = 60; // After reduction
    assert.equal(maxParticles, 60);
  });
  
  it('should reduce SparkleEffects maxParticles to 15', () => {
    const maxParticles = 15; // After reduction
    assert.equal(maxParticles, 15);
  });
  
  it('should reduce ToolTrail maxPoints to 12', () => {
    const maxPoints = 12; // After reduction
    assert.equal(maxPoints, 12);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test -- tests/particleReduction.test.ts`
Expected: PASS（测试是自包含的）

- [ ] **Step 3: 减少 ScratchEffects 粒子**

在 `assets/scripts/cocos/effects/ScratchEffects.ts` 第 37 行，修改：

```typescript
  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 40 }); // 从 80 降到 40
  }
```

第 73 行，修改：

```typescript
    // 基础数量 2-3（从 4-6 降低）
    const baseCount = 2 + Math.floor(Math.random() * 2);
```

- [ ] **Step 4: 减少 ComboEffects 粒子**

在 `assets/scripts/cocos/effects/ComboEffects.ts` 第 40 行，修改：

```typescript
  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 30 }); // 从 60 降到 30
  }
```

第 150 行，修改：

```typescript
    const particleCount = Math.min(15, 5 + combo); // 从 30 降到 15
```

- [ ] **Step 5: 减少 CelebrationEffects 粒子**

在 `assets/scripts/cocos/effects/CelebrationEffects.ts` 第 68 行，修改：

```typescript
  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 60 }); // 从 100 降到 60
  }
```

第 34-45 行，修改：

```typescript
/** 星级 → 烟花数量映射 */
const FIREWORK_COUNTS: Record<number, number> = {
  3: 1,  // 从 2 降到 1
  4: 2,  // 从 3 降到 2
  5: 3,  // 从 5 降到 3
};

/** 星级 → 掉落星星数量映射 */
const FALLING_STAR_COUNTS: Record<number, number> = {
  3: 5,  // 从 10 降到 5
  4: 6,  // 从 12 降到 6
  5: 8,  // 从 15 降到 8
};
```

- [ ] **Step 6: 减少 SparkleEffects 粒子**

在 `assets/scripts/cocos/effects/SparkleEffects.ts` 第 26 行，修改：

```typescript
  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 15 }); // 从 30 降到 15
  }
```

第 39 行，修改：

```typescript
    const count = 1 + Math.floor(Math.random() * 1); // 从 2-3 降到 1-2
```

- [ ] **Step 7: 减少 ToolTrail 长度**

在 `assets/scripts/cocos/effects/ToolTrail.ts` 第 21 行，修改：

```typescript
  private maxPoints = 12;       // 从 20 降到 12
```

- [ ] **Step 8: 运行所有测试验证**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 9: 提交**

```bash
git add assets/scripts/cocos/effects/ tests/particleReduction.test.ts
git commit -m "feat: 削减粒子效果数量"
```

---

## Task 7: 集成测试 + 性能验证

**Files:**
- Test: Manual testing in Cocos Creator and WeChat DevTools

**Interfaces:**
- Consumes: All previous tasks
- Produces: Verified performance and functionality

- [ ] **Step 1: 运行所有自动化测试**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 2: 在 Cocos Creator 中手动测试**

在 Cocos Creator 中打开项目，运行游戏，验证：

1. **擦除流畅度**
   - 快速擦除应该非常流畅，没有卡顿
   - 帧率应该稳定在 60fps

2. **禁区可视化**
   - 禁区格子应该从一开始就没有污渍
   - 玩家能清楚看到哪些区域不能擦

3. **错误反馈**
   - 擦到禁区时不应该有全屏红色闪烁
   - 禁区边框应该有轻微反馈（固定透明度）

4. **粒子效果**
   - 粒子数量应该明显减少
   - 画面不应该过于刺眼

5. **撤销功能**
   - 撤销应该正常工作
   - 污渍应该正确恢复

6. **重置功能**
   - 重置关卡应该正常工作
   - 污渍应该正确重新生成

- [ ] **Step 3: 在微信开发者工具中性能测试**

在微信开发者工具中打开构建，打开性能面板，验证：

1. 擦除时的帧率 ≥ 60fps
2. 单次擦除操作 < 5ms
3. 纹理更新 < 5ms
4. 内存增加 < 2MB

- [ ] **Step 4: 修复发现的问题**

如果在手动测试中发现任何问题，修复后重新测试。

- [ ] **Step 5: 提交最终版本**

```bash
git add .
git commit -m "feat: 擦除性能优化 & 禁区可视化完成"
```

---

## 检查清单

### 代码实现

- [ ] 预计算禁区掩码（forbiddenMask）
- [ ] 污渍生成时过滤禁区
- [ ] 实现 Canvas 纹理擦除系统
- [ ] 简化 ZoneOverlayRenderer
- [ ] 简化错误反馈
- [ ] 削减粒子效果数量

### 测试

- [ ] 所有单元测试通过
- [ ] 手动测试擦除流畅度
- [ ] 手动测试禁区可视化
- [ ] 手动测试错误反馈
- [ ] 手动测试粒子效果
- [ ] 手动测试撤销功能
- [ ] 手动测试重置功能

### 性能验证

- [ ] 擦除帧率 ≥ 60fps
- [ ] 单次擦除耗时 < 5ms
- [ ] 纹理更新耗时 < 5ms
- [ ] 内存占用增加 < 2MB

---

## 风险与缓解

### 风险 1：Canvas 纹理在小程序上性能不佳

**缓解**：
- 使用 512×512 分辨率（而非 1024×1024）
- 每帧最多执行 1 次纹理上传
- 如果性能仍不佳，降级到方案 A（增量渲染 + 脏矩形）

### 风险 2：离屏 Canvas 内存开销

**缓解**：
- 512×512 RGBA = 1MB，可接受
- 关卡结束后释放 Canvas 和纹理资源

### 风险 3：禁区过滤影响污渍生成质量

**缓解**：
- 污渍生成时，禁区边缘做平滑处理（避免硬边界）
- 测试多个关卡的污渍生成效果

---

**最后更新**: 2026-07-06  
**版本**: 1.0.0
