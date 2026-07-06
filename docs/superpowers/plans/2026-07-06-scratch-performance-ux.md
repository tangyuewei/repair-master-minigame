# 擦除性能优化 & 禁区可视化 实现计划

**设计文档**: `docs/superpowers/specs/2026-07-06-scratch-performance-ux-design.md`  
**创建日期**: 2026-07-06  
**预估工作量**: 2-3 天

---

## 目标

解决小程序上擦除不实时、画面抖动、禁区不可见的问题：

1. **擦除不实时** → Canvas 纹理擦除（像素级实时）
2. **画面抖动** → 简化粒子效果 + 移除全屏闪烁
3. **禁区不可见** → 污渍仅覆盖 target 区域
4. **效果过强** → 粒子数量减半 + 简化错误反馈

---

## 任务概览

| 任务 | 描述 | 预估时间 | 依赖 |
|------|------|----------|------|
| 1 | 预计算禁区掩码（forbiddenMask） | 30 分钟 | 无 |
| 2 | 污渍生成时过滤禁区 | 20 分钟 | 任务 1 |
| 3 | 实现 Canvas 纹理擦除系统 | 2 小时 | 任务 2 |
| 4 | 简化 ZoneOverlayRenderer | 40 分钟 | 任务 2 |
| 5 | 简化错误反馈（移除全屏闪烁） | 20 分钟 | 任务 4 |
| 6 | 削减粒子效果数量 | 30 分钟 | 无 |
| 7 | 集成测试 + 性能验证 | 1 小时 | 任务 1-6 |

**总计**: 约 5 小时实现 + 1 小时测试

---

## 任务 1：预计算禁区掩码（forbiddenMask）

**目标**: 创建一个 54×54 的 `Uint8Array`，标记每个视觉格子是否在禁区内。

**文件**:
- 修改: `assets/scripts/cocos/ScratchBoard.ts`

**步骤**:

### 1.1 添加 forbiddenMask 属性

在 `ScratchBoard` 类中添加：

```typescript
// ---- 禁区掩码（预计算） ----
// forbiddenMask[cellY * VISUAL_GRID + cellX] = 1 表示该格在禁区内
private forbiddenMask!: Uint8Array;
```

### 1.2 实现预计算方法

添加方法 `computeForbiddenMask()`：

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

### 1.3 在 setup() 中调用

在 `setup()` 方法的 `this.coverage = new ZoneScratchCoverage(...)` 之后调用：

```typescript
this.computeForbiddenMask();
```

### 1.4 在 reset() 中调用

在 `reset()` 方法的 `this.coverage.reset()` 之后调用：

```typescript
this.computeForbiddenMask();
```

### 1.5 验证

运行测试：

```bash
npm test
```

确保没有破坏现有功能。

**提交**:

```bash
git add assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: 预计算禁区掩码（forbiddenMask）"
```

---

## 任务 2：污渍生成时过滤禁区

**目标**: 修改 `StainGenerator.generateStainGrid()`，使其跳过禁区格子。

**文件**:
- 修改: `assets/scripts/cocos/StainGenerator.ts`
- 修改: `assets/scripts/cocos/ScratchBoard.ts`

**步骤**:

### 2.1 修改 StainGenerator 接口

在 `StainGenerator.generateStainGrid()` 中添加 `forbiddenMask` 参数：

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
  
  // ... 后续代码保持不变
}
```

### 2.2 修改 ScratchBoard 调用

在 `ScratchBoard.generateStainGrid()` 中传递 `forbiddenMask`：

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

### 2.3 验证

运行测试：

```bash
npm test
```

手动验证：在 Cocos Creator 中运行游戏，确认禁区格子没有污渍。

**提交**:

```bash
git add assets/scripts/cocos/StainGenerator.ts assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: 污渍生成时过滤禁区"
```

---

## 任务 3：实现 Canvas 纹理擦除系统

**目标**: 用离屏 Canvas 替代 Graphics 逐格绘制，实现像素级实时擦除。

**文件**:
- 修改: `assets/scripts/cocos/ScratchBoard.ts`

**步骤**:

### 3.1 添加 Canvas 纹理相关属性

```typescript
// ---- Canvas 纹理擦除系统 ----
private offscreenCanvas: HTMLCanvasElement | null = null;
private offscreenCtx: CanvasRenderingContext2D | null = null;
private dirtTexture: Texture2D | null = null;
private dirtSprite: Sprite | null = null;
private readonly CANVAS_SIZE = 512; // 离屏 Canvas 尺寸
```

### 3.2 导入 Texture2D

在文件顶部添加：

```typescript
import { Texture2D } from 'cc';
```

### 3.3 修改 createDirtRenderLayer()

替换原有的 Graphics 逐格绘制逻辑：

```typescript
private createDirtRenderLayer(): void {
  const dirtNode = new Node('DirtRenderLayer');
  dirtNode.layer = UI_2D_LAYER;
  const dirtTransform = dirtNode.addComponent(UITransform);
  dirtTransform.setContentSize(this.boardSize, this.boardSize);

  // 创建离屏 Canvas
  this.initOffscreenCanvas();
  
  // 创建 Sprite 显示 Canvas 纹理
  this.dirtSprite = dirtNode.addComponent(Sprite);
  this.dirtSprite.sizeMode = Sprite.SizeMode.CUSTOM;
  this.dirtSprite.type = Sprite.Type.SIMPLE;
  
  dirtNode.setParent(this.node);
  dirtNode.setSiblingIndex(3); // 在区域覆盖层之上

  this.generateStainGrid();
  this.renderDirtToCanvas(); // 初始渲染污渍到 Canvas
}
```

### 3.4 实现离屏 Canvas 初始化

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

### 3.5 实现污渍渲染到 Canvas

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
  // 注意：这里需要根据 Cocos 版本调整 API
  this.dirtTexture.uploadData(this.offscreenCanvas);
}
```

### 3.6 修改 eraseCells() 实现 Canvas 擦除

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

### 3.7 删除旧的 redrawDirtyCells()

删除整个 `redrawDirtyCells()` 方法（不再需要）。

### 3.8 修改 undo() 方法

在 `undo()` 中，替换 `this.redrawDirtyCells()` 为 `this.renderDirtToCanvas()`：

```typescript
undo(): boolean {
  if (this.undoStack.length === 0) return false;
  
  // ... 现有代码 ...
  
  // 重绘污渍层
  this.renderDirtToCanvas(); // 替换 redrawDirtyCells()
  
  // ... 后续代码 ...
}
```

### 3.9 修改 reset() 方法

在 `reset()` 中，替换 `this.redrawDirtyCells()` 为 `this.renderDirtToCanvas()`：

```typescript
reset(): void {
  // ... 现有代码 ...
  
  this.generateStainGrid();
  this.renderDirtToCanvas(); // 替换 redrawDirtyCells()
}
```

### 3.10 验证

运行测试：

```bash
npm test
```

手动验证：
1. 在 Cocos Creator 中运行游戏
2. 测试擦除是否实时（应该非常流畅）
3. 测试撤销功能
4. 测试重置功能

**提交**:

```bash
git add assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: 实现 Canvas 纹理擦除系统"
```

---

## 任务 4：简化 ZoneOverlayRenderer

**目标**: 移除脉动动画和警告闪烁，改为按需重绘 + 固定 alpha 边框。

**文件**:
- 修改: `assets/scripts/cocos/ZoneOverlayRenderer.ts`

**步骤**:

### 4.1 移除脉动相关属性

删除以下属性：

```typescript
private pulsePhase: number = 0;
private isWarning: boolean = false;
private warningTimer: number = 0;
```

### 4.2 简化 update() 方法

移除每帧重绘逻辑：

```typescript
update(dt: number): void {
  // 不再每帧重绘，改为按需重绘
  // 这个方法现在什么都不做
}
```

### 4.3 简化 render() 方法

移除警告闪烁效果：

```typescript
render(zones: ScratchZone[] | undefined): void {
  if (!this.zoneOverlayGfx || !zones || zones.length === 0) return;
  
  this.zones = zones;
  this.zoneOverlayGfx.clear();
  const halfBoard = this.boardSize / 2;
  
  for (const zone of zones) {
    if (zone.type === 'target') continue;
    
    const cx = zone.polygon.reduce((s, p) => s + p.x, 0) / zone.polygon.length * this.boardSize - halfBoard;
    const cy = -(zone.polygon.reduce((s, p) => s + p.y, 0) / zone.polygon.length * this.boardSize - halfBoard);
    
    // 绘制固定 alpha 0.3 的虚线边框
    this.drawDashedBorder(zone, halfBoard);
    
    // 绘制标签
    this.drawZoneLabel(zone, cx, cy);
    
    // 移除警告闪烁效果
  }
  
  this.zoneOverlayGfx.markForUpdateRenderData();
}
```

### 4.4 简化 drawDashedBorder() 方法

移除脉动 alpha 计算：

```typescript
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
  
  // ... 后续虚线绘制代码保持不变
}
```

### 4.5 删除 drawWarningEffect() 方法

完全删除这个方法。

### 4.6 删除 triggerWarning() 方法

完全删除这个方法。

### 4.7 验证

运行测试：

```bash
npm test
```

手动验证：
1. 禁区边框应该是固定透明度，不闪烁
2. 擦到禁区时不应该有快速闪烁效果

**提交**:

```bash
git add assets/scripts/cocos/ZoneOverlayRenderer.ts
git commit -m "feat: 简化 ZoneOverlayRenderer（移除脉动和警告闪烁）"
```

---

## 任务 5：简化错误反馈（移除全屏闪烁）

**目标**: 移除 `GameApp.showZoneErrorFlash()` 中的全屏红色闪烁覆盖层。

**文件**:
- 修改: `assets/scripts/cocos/GameApp.ts`

**步骤**:

### 5.1 简化 showZoneErrorFlash() 方法

替换原有实现：

```typescript
private showZoneErrorFlash(zoneId: string): void {
  // 不再创建全屏红色覆盖层
  // 仅通过 ZoneOverlayRenderer 的边框反馈（已在任务 4 中简化）
  
  // 保留浮动警告文字（但降低透明度）
  // ... 如果有浮动文字逻辑，降低 alpha 从 255 → 180
}
```

或者完全删除这个方法（如果只有全屏覆盖层逻辑）。

### 5.2 移除相关调用

在 `ScratchBoard.ts` 中，移除对 `zoneOverlayRenderer.triggerWarning()` 的调用：

```typescript
// 删除这两行
// if (this.zoneOverlayRenderer) {
//   this.zoneOverlayRenderer.triggerWarning();
// }
```

### 5.3 验证

运行测试：

```bash
npm test
```

手动验证：
1. 擦到禁区时不应该有全屏红色闪烁
2. 禁区边框应该有轻微反馈（如果实现了边框变亮）

**提交**:

```bash
git add assets/scripts/cocos/GameApp.ts assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: 简化错误反馈（移除全屏闪烁）"
```

---

## 任务 6：削减粒子效果数量

**目标**: 将所有粒子系统的数量减半，降低视觉强度。

**文件**:
- 修改: `assets/scripts/cocos/effects/ScratchEffects.ts`
- 修改: `assets/scripts/cocos/effects/ComboEffects.ts`
- 修改: `assets/scripts/cocos/effects/CelebrationEffects.ts`
- 修改: `assets/scripts/cocos/effects/SparkleEffects.ts`
- 修改: `assets/scripts/cocos/effects/ToolTrail.ts`

**步骤**:

### 6.1 ScratchEffects

修改构造函数：

```typescript
constructor() {
  this.particleSystem = new ParticleSystem({ maxParticles: 40 }); // 从 80 降到 40
}
```

修改 `emitScratch()` 中的粒子数量：

```typescript
// 基础数量 2-3（从 4-6 降低）
const baseCount = 2 + Math.floor(Math.random() * 2);
```

### 6.2 ComboEffects

修改构造函数：

```typescript
constructor() {
  this.particleSystem = new ParticleSystem({ maxParticles: 30 }); // 从 60 降到 30
}
```

修改 `emitComboBurst()` 中的粒子数量：

```typescript
const particleCount = Math.min(15, 5 + combo); // 从 30 降到 15
```

### 6.3 CelebrationEffects

修改构造函数：

```typescript
constructor() {
  this.particleSystem = new ParticleSystem({ maxParticles: 60 }); // 从 100 降到 60
}
```

修改 `FIREWORK_COUNTS` 和 `FALLING_STAR_COUNTS`：

```typescript
const FIREWORK_COUNTS: Record<number, number> = {
  3: 1,  // 从 2 降到 1
  4: 2,  // 从 3 降到 2
  5: 3,  // 从 5 降到 3
};

const FALLING_STAR_COUNTS: Record<number, number> = {
  3: 5,  // 从 10 降到 5
  4: 6,  // 从 12 降到 6
  5: 8,  // 从 15 降到 8
};
```

### 6.4 SparkleEffects

修改构造函数：

```typescript
constructor() {
  this.particleSystem = new ParticleSystem({ maxParticles: 15 }); // 从 30 降到 15
}
```

修改 `emitSparkles()` 中的粒子数量：

```typescript
const count = 1 + Math.floor(Math.random() * 1); // 从 2-3 降到 1-2
```

### 6.5 ToolTrail

修改 `maxPoints`：

```typescript
private maxPoints = 12; // 从 20 降到 12
```

### 6.6 验证

运行测试：

```bash
npm test
```

手动验证：
1. 粒子效果应该明显减少
2. 画面不应该过于刺眼

**提交**:

```bash
git add assets/scripts/cocos/effects/
git commit -m "feat: 削减粒子效果数量"
```

---

## 任务 7：集成测试 + 性能验证

**目标**: 验证所有改动集成正常，性能达到目标。

**步骤**:

### 7.1 运行所有测试

```bash
npm test
```

确保所有测试通过。

### 7.2 手动测试

在 Cocos Creator 中运行游戏，测试：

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

### 7.3 性能测试

在微信开发者工具中测试：

1. 打开性能面板
2. 测试擦除时的帧率（目标：60fps）
3. 测试擦除时的 CPU/GPU 占用

### 7.4 修复问题

如果发现任何问题，修复后重新测试。

### 7.5 提交最终版本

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

## 后续优化

1. **如果 Canvas 纹理方案不够快**：
   - 升级到 WebGL 渲染（用 Shader 实现擦除）
   - 或使用 Cocos Creator 的 `Mask` 组件（如果跨平台问题已修复）

2. **如果禁区过滤影响性能**：
   - 用空间索引（如四叉树）加速点在多边形内的判断
   - 或预计算禁区多边形的光栅化结果

3. **如果粒子效果仍过强**：
   - 进一步削减粒子数量
   - 或使用 Cocos Creator 的粒子系统（如果性能更好）

---

**最后更新**: 2026-07-06  
**版本**: 1.0.0
