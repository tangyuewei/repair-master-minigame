# 关卡视觉优化实施计划 — 卡通趣味场景系统

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 21 个关卡实现独特的卡通趣味场景视觉系统，包括场景背景、干净表面简笔画、污渍配色差异化、刮除闪亮效果，提升玩家通关成就感。

**Architecture:** 新增 SceneRenderer 系统，通过 sceneConfigs 配置驱动程序化绘制。ScratchBoard 新增 BackgroundLayer 和改造 CleanLayer，StainGenerator 从 sceneConfig 读取污渍颜色，SparkleEffects 提供刮除闪亮粒子效果。所有新代码零 Cocos 依赖，使用 ParticleColor/ParticleGraphics 接口。

**Tech Stack:** TypeScript (strict mode), Cocos Creator 3.8 Graphics API, Node.js --test framework

## Global Constraints

- 微信小游戏 4MB 包体限制 → 零贴图资源，全部 Graphics API 程序化绘制
- 零 Cocos 依赖原则 → 新文件使用 ParticleColor/ParticleGraphics 接口（从 ParticleSystem.ts 导入）
- 性能约束 → CleanLayer/BackgroundLayer 在 setup() 时一次性绘制，不在 update() 中重绘
- 亮度重绘仅在覆盖率跨越 30%/70% 阈值时触发（最多 2 次）
- 装饰元素上限：每关 5-12 个，每个对象 3-8 条 Graphics 指令
- SparkleEffects 粒子上限：30 个
- 文件行数约束：单文件不超过 800 行
- 测试覆盖率：新增代码 80%+ 覆盖
- 现有 84 个测试全部保持通过

---

## File Structure

### 新增文件

| 文件路径 | 职责 | 预估行数 |
|----------|------|----------|
| `assets/scripts/cocos/scene/SceneRenderer.ts` | 主渲染器，读取 SceneConfig 绘制 BackgroundLayer 和 CleanLayer | ~150 行 |
| `assets/scripts/cocos/scene/sceneConfigs.ts` | 21 关的场景配置数据（SceneConfig 数组） | ~300 行 |
| `assets/scripts/cocos/scene/decorationDrawers.ts` | 装饰元素绘制函数库（灶台、浴缸、木纹等 20+ 种） | ~250 行 |
| `assets/scripts/cocos/effects/SparkleEffects.ts` | 刮除闪亮粒子效果 | ~80 行 |
| `tests/sceneRenderer.test.ts` | SceneRenderer 单元测试 | ~100 行 |
| `tests/sparkleEffects.test.ts` | SparkleEffects 单元测试 | ~60 行 |

### 修改文件

| 文件路径 | 改动内容 |
|----------|----------|
| `assets/scripts/cocos/ScratchBoard.ts` | 引入 SceneRenderer，新增 BackgroundLayer，改造 CleanLayer，集成 SparkleEffects，添加覆盖率亮度渐变和通关闪光 |
| `assets/scripts/cocos/StainGenerator.ts` | 污渍颜色从 SceneConfig.stainPalette 读取（新增参数） |
| `assets/scripts/cocos/GameApp.ts` | THEME_COLORS 更新为关卡级颜色（可选，非必须） |

---

## Task 1: SparkleEffects — 刮除闪亮粒子效果

**Files:**
- Create: `assets/scripts/cocos/effects/SparkleEffects.ts`
- Test: `tests/sparkleEffects.test.ts`

**Interfaces:**
- Consumes: `ParticleSystem`, `ParticleConfig`, `EmitterConfig`, `ParticleColor`, `ParticleGraphics`, `ParticleState` (from `./ParticleSystem.ts`)
- Produces: `SparkleEffects` class with `emitSparkles(position)`, `update(dt)`, `getParticleCount()`, `clear()` methods

**Context:**
SparkleEffects 是一个独立的粒子特效类，与 ScratchEffects/ComboEffects/CelebrationEffects 并列。当玩家刮除污渍时，在刮除区域发射闪亮星形粒子，营造"变干净"的视觉反馈。

**Specifications:**
- 粒子上限：30 个（maxParticles: 30）
- 粒子形状：`star`（星形）
- 粒子颜色：白色 `{ r: 255, g: 255, b: 255, a: 255 }` 和金色 `{ r: 255, g: 215, b: 0, a: 255 }` 交替
- 粒子大小：4-8px → 0px（sizeEnd: 0）
- 生命周期：200-400ms
- 速度：30-60px/s（缓慢飘散）
- 重力：0（无重力，纯飘散）
- 发射数量：每次 2-3 个粒子

- [ ] **Step 1: Write failing test — 粒子发射**

```typescript
// tests/sparkleEffects.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { SparkleEffects } from '../assets/scripts/cocos/effects/SparkleEffects.ts';

test('SparkleEffects: 发射闪亮粒子', () => {
  const effects = new SparkleEffects();
  
  effects.emitSparkles({ x: 100, y: 200 });
  
  assert.ok(effects.getParticleCount() > 0, '应发射粒子');
  assert.ok(effects.getParticleCount() <= 3, '单次发射最多 3 个粒子');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/sparkleEffects.test.ts`
Expected: FAIL with "SparkleEffects is not defined"

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/cocos/effects/SparkleEffects.ts
import {
  ParticleSystem,
  type ParticleConfig,
  type EmitterConfig,
  type ParticleColor,
  type ParticleGraphics,
  type ParticleState,
} from './ParticleSystem.ts';

/** 闪亮颜色池（白色和金色交替） */
const SPARKLE_COLORS: readonly ParticleColor[] = [
  { r: 255, g: 255, b: 255, a: 255 }, // 白色
  { r: 255, g: 215, b: 0, a: 255 },   // 金色
] as const;

export class SparkleEffects {
  private readonly particleSystem: ParticleSystem;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 30 });
  }

  /** 注入渲染目标（Cocos Graphics 组件或 mock） */
  setGraphics(graphics: ParticleGraphics): void {
    this.particleSystem.setGraphics(graphics);
  }

  /**
   * 在指定位置发射闪亮粒子
   * @param position - 发射位置
   */
  emitSparkles(position: { x: number; y: number }): void {
    const count = 2 + Math.floor(Math.random() * 2); // 2-3 个

    for (let i = 0; i < count; i++) {
      const colorIndex = Math.floor(Math.random() * SPARKLE_COLORS.length);
      const color = SPARKLE_COLORS[colorIndex];

      const config: ParticleConfig = {
        shape: 'star',
        size: 4 + Math.random() * 4,       // 4-8px
        sizeEnd: 0,                          // 缩小到 0
        color: { ...color },
        colorEnd: { ...color },
        alpha: 1,
        alphaEnd: 0,                         // 淡出
        speed: 30 + Math.random() * 30,     // 30-60px/s
        gravity: 0,                          // 无重力
        lifetime: 200 + Math.random() * 200, // 200-400ms
        rotation: 0,
      };

      const emitter: EmitterConfig = {
        position,
        spread: 360,  // 全方向飘散
        count: 1,
      };

      this.particleSystem.emit(config, emitter);
    }
  }

  /** 推进时间，更新粒子系统 */
  update(dt: number): void {
    this.particleSystem.update(dt);
  }

  /** 当前活跃粒子数量 */
  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  /** 获取所有活跃粒子（只读） */
  getParticles(): readonly ParticleState[] {
    return this.particleSystem.getParticles();
  }

  /** 清除所有粒子 */
  clear(): void {
    this.particleSystem.clear();
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/sparkleEffects.test.ts`
Expected: PASS

- [ ] **Step 5: Write additional tests**

```typescript
// tests/sparkleEffects.test.ts (追加)
test('SparkleEffects: 粒子上限 30', () => {
  const effects = new SparkleEffects();

  // 连续发射多次
  for (let i = 0; i < 20; i++) {
    effects.emitSparkles({ x: i * 10, y: 0 });
  }

  assert.ok(effects.getParticleCount() <= 30, '总粒子上限 30');
});

test('SparkleEffects: clear 清除粒子', () => {
  const effects = new SparkleEffects();

  effects.emitSparkles({ x: 0, y: 0 });
  assert.ok(effects.getParticleCount() > 0, '应有粒子');

  effects.clear();

  assert.strictEqual(effects.getParticleCount(), 0, '粒子应被清除');
  const particles = effects.getParticles();
  assert.strictEqual(particles.length, 0, '粒子数组应为空');
});

test('SparkleEffects: update 推进粒子生命周期', () => {
  const effects = new SparkleEffects();

  effects.emitSparkles({ x: 0, y: 0 });
  const initialCount = effects.getParticleCount();
  assert.ok(initialCount > 0, '应有粒子');

  // 推进 500ms（超过最大生命周期 400ms）
  effects.update(0.5);

  assert.strictEqual(effects.getParticleCount(), 0, '粒子应全部消亡');
});
```

- [ ] **Step 6: Run all tests to verify**

Run: `npm test`
Expected: All tests pass (84 existing + 4 new = 88 total)

- [ ] **Step 7: Commit**

```bash
git add assets/scripts/cocos/effects/SparkleEffects.ts tests/sparkleEffects.test.ts
git commit -m "feat: 实现刮除闪亮粒子效果 SparkleEffects"
```

---

## Task 2: SceneRenderer + sceneConfigs + decorationDrawers

**Files:**
- Create: `assets/scripts/cocos/scene/SceneRenderer.ts`
- Create: `assets/scripts/cocos/scene/sceneConfigs.ts`
- Create: `assets/scripts/cocos/scene/decorationDrawers.ts`
- Test: `tests/sceneRenderer.test.ts`

**Interfaces:**
- Consumes: `ParticleColor`, `ParticleGraphics` (from `../effects/ParticleSystem.ts`), `RepairTheme` (from `../../domain/types.ts`)
- Produces: `SceneConfig`, `StainPalette`, `SceneDecoration` interfaces; `SceneRenderer` class with `renderBackground(config, graphics, boardSize)`, `renderCleanLayer(config, graphics, boardSize, brightness)` methods; `getSceneConfig(levelId)` function

**Context:**
SceneRenderer 是核心渲染器，根据 SceneConfig 绘制场景背景和干净表面。sceneConfigs.ts 包含 21 关的配置数据。decorationDrawers.ts 提供 20+ 种装饰元素的绘制函数。

**Specifications:**

### SceneConfig 接口

```typescript
interface SceneConfig {
  levelId: string;
  theme: RepairTheme;
  title: string;
  bgColor: ParticleColor;
  bgAccentColor: ParticleColor;
  cleanColor: ParticleColor;
  cleanLineColor: ParticleColor;
  stainPalette: StainPalette;
  decorations: SceneDecoration[];
}

interface StainPalette {
  baseColor: ParticleColor;
  blobColor: ParticleColor;
  speckleColor: ParticleColor;
}

interface SceneDecoration {
  type: string;  // 对应 decorationDrawers 中的函数名
  position: { x: number; y: number };  // 归一化 0~1
  size: { w: number; h: number };      // 归一化 0~1
  color: ParticleColor;
  lineColor: ParticleColor;
}
```

### ParticleGraphics 接口扩展

SceneRenderer 的 `renderBackground` 使用 `roundRect`，但现有 `ParticleGraphics` 接口没有此方法。需要在 Task 2 之前先扩展接口：

```typescript
// 在 ParticleSystem.ts 的 ParticleGraphics 接口中添加：
roundRect(x: number, y: number, width: number, height: number, radius: number): void;
```

**注意：** Cocos Creator 的 `Graphics` 组件已原生支持 `roundRect`，所以只需在接口声明中添加即可，不需要修改 Cocos 侧代码。

### SceneRenderer 方法

```typescript
class SceneRenderer {
  /**
   * 绘制 BackgroundLayer
   * @param config - 场景配置
   * @param graphics - Graphics 渲染目标
   * @param boardSize - 画板尺寸（像素）
   */
  renderBackground(config: SceneConfig, graphics: ParticleGraphics, boardSize: number): void;

  /**
   * 绘制 CleanLayer
   * @param config - 场景配置
   * @param graphics - Graphics 渲染目标
   * @param boardSize - 画板尺寸（像素）
   * @param brightness - 亮度系数 (0.7~1.0)
   */
  renderCleanLayer(config: SceneConfig, graphics: ParticleGraphics, boardSize: number, brightness: number): void;
}
```

### sceneConfigs.ts 数据

- 21 个 SceneConfig 对象，按设计文档 Section 3.2 的表格填充
- 每关 5-12 个装饰元素
- 污渍配色按设计文档 Section 3.3 差异化

### decorationDrawers.ts 绘制函数

- 导出 20+ 个绘制函数，每个函数接收 `(graphics, x, y, w, h, color, lineColor)` 参数
- 函数名与 SceneDecoration.type 对应（如 `drawStove`, `drawBathtub`, `drawWoodGrain`）
- 每个函数 3-8 条 Graphics 指令

- [ ] **Step 1: Write failing test — SceneConfig 验证**

```typescript
// tests/sceneRenderer.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { getSceneConfig, sceneConfigs } from '../assets/scripts/cocos/scene/sceneConfigs.ts';

test('SceneConfig: 所有 21 关都有配置', () => {
  assert.strictEqual(sceneConfigs.length, 21, '应有 21 个场景配置');
});

test('SceneConfig: 每个配置的颜色值在 0~255 范围内', () => {
  for (const config of sceneConfigs) {
    const colors = [
      config.bgColor,
      config.bgAccentColor,
      config.cleanColor,
      config.cleanLineColor,
      config.stainPalette.baseColor,
      config.stainPalette.blobColor,
      config.stainPalette.speckleColor,
    ];

    for (const color of colors) {
      assert.ok(color.r >= 0 && color.r <= 255, `${config.levelId} bgColor.r 超出范围`);
      assert.ok(color.g >= 0 && color.g <= 255, `${config.levelId} bgColor.g 超出范围`);
      assert.ok(color.b >= 0 && color.b <= 255, `${config.levelId} bgColor.b 超出范围`);
      assert.ok(color.a >= 0 && color.a <= 255, `${config.levelId} bgColor.a 超出范围`);
    }
  }
});

test('SceneConfig: 装饰元素位置在 0~1 范围内', () => {
  for (const config of sceneConfigs) {
    for (const deco of config.decorations) {
      assert.ok(deco.position.x >= 0 && deco.position.x <= 1, `${config.levelId} decoration.position.x 超出范围`);
      assert.ok(deco.position.y >= 0 && deco.position.y <= 1, `${config.levelId} decoration.position.y 超出范围`);
      assert.ok(deco.size.w >= 0 && deco.size.w <= 1, `${config.levelId} decoration.size.w 超出范围`);
      assert.ok(deco.size.h >= 0 && deco.size.h <= 1, `${config.levelId} decoration.size.h 超出范围`);
    }
  }
});

test('SceneConfig: getSceneConfig 返回正确配置', () => {
  const config = getSceneConfig('level.01');
  assert.strictEqual(config.levelId, 'level.01');
  assert.strictEqual(config.theme, 'wall');
  assert.ok(config.decorations.length >= 5, 'Lv1 应至少有 5 个装饰元素');
});

test('SceneConfig: getSceneConfig 未知 ID 抛出错误', () => {
  assert.throws(() => getSceneConfig('level.99'), /Unknown scene config/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/sceneRenderer.test.ts`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Write sceneConfigs.ts with 21 level configs**

```typescript
// assets/scripts/cocos/scene/sceneConfigs.ts
import type { RepairTheme } from '../../domain/types.ts';
import type { ParticleColor } from '../effects/ParticleSystem.ts';

export interface StainPalette {
  baseColor: ParticleColor;
  blobColor: ParticleColor;
  speckleColor: ParticleColor;
}

export interface SceneDecoration {
  type: string;
  position: { x: number; y: number };
  size: { w: number; h: number };
  color: ParticleColor;
  lineColor: ParticleColor;
}

export interface SceneConfig {
  levelId: string;
  theme: RepairTheme;
  title: string;
  bgColor: ParticleColor;
  bgAccentColor: ParticleColor;
  cleanColor: ParticleColor;
  cleanLineColor: ParticleColor;
  stainPalette: StainPalette;
  decorations: SceneDecoration[];
}

/** 辅助函数：创建 ParticleColor */
const color = (r: number, g: number, b: number, a: number = 255): ParticleColor => ({ r, g, b, a });

export const sceneConfigs: readonly SceneConfig[] = [
  // Lv1: 厨房油污大战
  {
    levelId: 'level.01',
    theme: 'wall',
    title: '厨房油污大战',
    bgColor: color(245, 230, 200),        // 暖米黄 #F5E6C8
    bgAccentColor: color(220, 180, 120),  // 深米色
    cleanColor: color(250, 250, 250),     // 白色瓷砖 #FAFAFA
    cleanLineColor: color(232, 224, 208), // 瓷砖线 #E8E0D0
    stainPalette: {
      baseColor: color(180, 150, 80),     // 黄褐（油渍）
      blobColor: color(120, 90, 40),      // 深棕
      speckleColor: color(150, 120, 50),  // 暗黄
    },
    decorations: [
      { type: 'stove', position: { x: 0.5, y: 0.7 }, size: { w: 0.3, h: 0.2 }, color: color(200, 200, 200), lineColor: color(150, 150, 150) },
      { type: 'potRack', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.1 }, color: color(180, 140, 100), lineColor: color(120, 90, 60) },
      { type: 'lamp', position: { x: 0.8, y: 0.15 }, size: { w: 0.1, h: 0.08 }, color: color(255, 240, 200), lineColor: color(200, 180, 140) },
      { type: 'tilePattern', position: { x: 0.1, y: 0.9 }, size: { w: 0.08, h: 0.08 }, color: color(240, 235, 225), lineColor: color(220, 210, 195) },
      { type: 'tilePattern', position: { x: 0.9, y: 0.9 }, size: { w: 0.08, h: 0.08 }, color: color(240, 235, 225), lineColor: color(220, 210, 195) },
    ],
  },
  // Lv2-Lv21: [继续填充其余 20 关配置，按设计文档 Section 3.2 表格]
  // ... (完整配置见实施时补充，此处省略以控制篇幅)
];

export function getSceneConfig(levelId: string): SceneConfig {
  const config = sceneConfigs.find(c => c.levelId === levelId);
  if (!config) {
    throw new Error(`Unknown scene config: ${levelId}`);
  }
  return config;
}
```

**注意：** 完整 21 关配置数据量较大（~300 行），实施时按设计文档 Section 3.2 表格逐关填充。每关 5-12 个装饰元素，装饰类型对应 decorationDrawers.ts 中的函数。

- [ ] **Step 4: Write decorationDrawers.ts with 20+ drawer functions**

```typescript
// assets/scripts/cocos/scene/decorationDrawers.ts
import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';

/**
 * 装饰元素绘制函数库
 * 每个函数接收 (graphics, centerX, centerY, width, height, color, lineColor)
 * 所有坐标均为像素坐标（已乘以 boardSize）
 */

/** 灶台 — 两个同心圆（炉灶）+ 矩形边框 */
export function drawStove(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 灶台边框
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.stroke();

  // 左炉灶
  gfx.strokeColor = lineColor;
  gfx.circle(cx - w * 0.25, cy, h * 0.3);
  gfx.stroke();
  gfx.circle(cx - w * 0.25, cy, h * 0.15);
  gfx.stroke();

  // 右炉灶
  gfx.circle(cx + w * 0.25, cy, h * 0.3);
  gfx.stroke();
  gfx.circle(cx + w * 0.25, cy, h * 0.15);
  gfx.stroke();
}

/** 锅铲架 — 横线 + 几个小圆（挂钩） */
export function drawPotRack(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();

  // 挂钩
  for (let i = 0; i < 3; i++) {
    const x = cx - w / 2 + (w / 2) * i;
    gfx.circle(x, cy + h * 0.3, h * 0.1);
    gfx.stroke();
  }
}

/** 暖光灯 — 圆形灯罩 + 几条光线 */
export function drawLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();

  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy, w * 0.4);
  gfx.stroke();

  // 光线
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const x1 = cx + Math.cos(angle) * w * 0.5;
    const y1 = cy + Math.sin(angle) * w * 0.5;
    const x2 = cx + Math.cos(angle) * w * 0.7;
    const y2 = cy + Math.sin(angle) * w * 0.7;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
}

/** 瓷砖花纹 — 十字形装饰 */
export function drawTilePattern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;

  // 十字
  gfx.moveTo(cx - w * 0.3, cy);
  gfx.lineTo(cx + w * 0.3, cy);
  gfx.stroke();
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy + h * 0.3);
  gfx.stroke();
}

// ... [其余 16+ 个绘制函数：drawBathtub, drawShowerHead, drawMirror, drawWindowFrame, drawRearviewMirror, drawSun, drawBrickWall, drawVine, drawWallLamp, drawFlowerPot, drawRailing, drawClothesline, drawMakeup, drawVase, drawPhone, drawHeadphones, drawPencil, drawMagnet, drawStickyNote, drawFruitMagnet, drawCeilingLight, drawSpiderWeb, drawStaircase, drawPainting, drawKeyboard, drawMouse, drawCoffeeCup, drawFlowerBed, drawDoor, drawWoodGrain, drawThreshold, drawHeatingVent, drawLantern, drawCarvedWindow, drawAncientLock, drawPillar, drawMuralFrame, drawRune, drawMicroscope, drawChip, drawCircuit]
```

**注意：** 完整 20+ 个绘制函数实施时逐个实现，每个函数 3-8 条 Graphics 指令。函数名与 sceneConfigs.ts 中的 decoration.type 对应。

- [ ] **Step 5: Extend ParticleGraphics interface**

在 `assets/scripts/cocos/effects/ParticleSystem.ts` 的 `ParticleGraphics` 接口中添加 `roundRect` 方法：

```typescript
export interface ParticleGraphics {
  clear(): void;
  circle(x: number, y: number, radius: number): void;
  rect(x: number, y: number, width: number, height: number): void;
  roundRect(x: number, y: number, width: number, height: number, radius: number): void;  // 新增
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  close(): void;
  fill(): void;
  stroke(): void;
  markForUpdateRenderData(): void;
  fillColor: ParticleColor;
  strokeColor: ParticleColor;
  lineWidth: number;
}
```

- [ ] **Step 6: Write SceneRenderer.ts**

```typescript
// assets/scripts/cocos/scene/SceneRenderer.ts
import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';
import type { SceneConfig } from './sceneConfigs.ts';
import * as drawers from './decorationDrawers.ts';

/**
 * 场景渲染器 — 根据 SceneConfig 绘制 BackgroundLayer 和 CleanLayer
 * 纯 TypeScript 实现，零 Cocos 依赖
 */
export class SceneRenderer {
  /**
   * 绘制 BackgroundLayer（场景氛围背景）
   */
  renderBackground(
    config: SceneConfig,
    graphics: ParticleGraphics,
    boardSize: number,
  ): void {
    // 底色填充
    graphics.fillColor = config.bgColor;
    graphics.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    graphics.fill();

    // 四角装饰花纹（简单弧线）
    const cornerSize = boardSize * 0.08;
    const offset = boardSize * 0.05;
    graphics.strokeColor = config.bgAccentColor;
    graphics.lineWidth = 2;

    // 左上角
    graphics.moveTo(-boardSize / 2 + offset, -boardSize / 2 + offset + cornerSize);
    graphics.lineTo(-boardSize / 2 + offset, -boardSize / 2 + offset);
    graphics.lineTo(-boardSize / 2 + offset + cornerSize, -boardSize / 2 + offset);
    graphics.stroke();

    // 右上角
    graphics.moveTo(boardSize / 2 - offset - cornerSize, -boardSize / 2 + offset);
    graphics.lineTo(boardSize / 2 - offset, -boardSize / 2 + offset);
    graphics.lineTo(boardSize / 2 - offset, -boardSize / 2 + offset + cornerSize);
    graphics.stroke();

    // 左下角
    graphics.moveTo(-boardSize / 2 + offset, boardSize / 2 - offset - cornerSize);
    graphics.lineTo(-boardSize / 2 + offset, boardSize / 2 - offset);
    graphics.lineTo(-boardSize / 2 + offset + cornerSize, boardSize / 2 - offset);
    graphics.stroke();

    // 右下角
    graphics.moveTo(boardSize / 2 - offset - cornerSize, boardSize / 2 - offset);
    graphics.lineTo(boardSize / 2 - offset, boardSize / 2 - offset);
    graphics.lineTo(boardSize / 2 - offset, boardSize / 2 - offset - cornerSize);
    graphics.stroke();

    // 边框（使用 roundRect）
    graphics.strokeColor = config.bgAccentColor;
    graphics.lineWidth = 3;
    graphics.roundRect(-boardSize / 2, -boardSize / 2, boardSize, boardSize, 16);
    graphics.stroke();

    graphics.markForUpdateRenderData();
  }

  /**
   * 绘制 CleanLayer（干净场景层）
   */
  renderCleanLayer(
    config: SceneConfig,
    graphics: ParticleGraphics,
    boardSize: number,
    brightness: number = 1.0,
  ): void {
    // 应用亮度系数
    const adjustedCleanColor = this.applyBrightness(config.cleanColor, brightness);
    const adjustedLineColor = this.applyBrightness(config.cleanLineColor, brightness);

    // 底色填充
    graphics.fillColor = adjustedCleanColor;
    graphics.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    graphics.fill();

    // 绘制装饰元素
    for (const deco of config.decorations) {
      const drawerFn = (drawers as any)[`draw${this.capitalize(deco.type)}`];
      if (!drawerFn) continue;

      const cx = (deco.position.x - 0.5) * boardSize;
      const cy = -(deco.position.y - 0.5) * boardSize; // Y 轴翻转
      const w = deco.size.w * boardSize;
      const h = deco.size.h * boardSize;

      const decoColor = this.applyBrightness(deco.color, brightness);
      const decoLineColor = this.applyBrightness(deco.lineColor, brightness);

      drawerFn(graphics, cx, cy, w, h, decoColor, decoLineColor);
    }

    graphics.markForUpdateRenderData();
  }

  /**
   * 应用亮度系数到颜色
   */
  private applyBrightness(color: ParticleColor, brightness: number): ParticleColor {
    return {
      r: Math.min(255, Math.round(color.r * brightness)),
      g: Math.min(255, Math.round(color.g * brightness)),
      b: Math.min(255, Math.round(color.b * brightness)),
      a: color.a,
    };
  }

  /**
   * 首字母大写（用于动态调用绘制函数）
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}
```

- [ ] **Step 6: Run tests to verify**

Run: `npm test -- tests/sceneRenderer.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 7: Run all tests to verify no regressions**

Run: `npm test`
Expected: All tests pass (88 + 5 new = 93 total)

- [ ] **Step 8: Commit**

```bash
git add assets/scripts/cocos/scene/ tests/sceneRenderer.test.ts
git commit -m "feat: 实现 SceneRenderer 场景渲染系统和 21 关配置"
```

---

## Task 3: ScratchBoard 集成 SceneRenderer + SparkleEffects

**Files:**
- Modify: `assets/scripts/cocos/ScratchBoard.ts`

**Interfaces:**
- Consumes: `SceneRenderer`, `getSceneConfig`, `SparkleEffects`
- Produces: 改造后的 ScratchBoard 支持 BackgroundLayer、CleanLayer 亮度渐变、通关闪光、刮除闪亮

**Context:**
ScratchBoard 是核心刮除面板（759 行），需要集成 SceneRenderer 和 SparkleEffects。改造点：
1. 新增 BackgroundLayer（在 buildBoard 中创建）
2. 改造 CleanLayer（使用 SceneRenderer 绘制）
3. 集成 SparkleEffects（在 processScratch 中触发）
4. 添加覆盖率亮度渐变（30%/70% 阈值重绘 CleanLayer）
5. 添加通关闪光效果（flashAlpha 字段 + update 驱动）

**Specifications:**

### 新增属性

```typescript
private sceneRenderer: SceneRenderer | null = null;
private sceneConfig: SceneConfig | null = null;
private backgroundGfx: Graphics | null = null;
private sparkleEffects: SparkleEffects | null = null;
private sparkleGfx: Graphics | null = null;
private currentBrightness: number = 0.7;
private flashAlpha: number = 0;
```

### setup() 改造

```typescript
setup(...): void {
  // ... 现有代码 ...
  
  // 加载场景配置
  this.sceneConfig = getSceneConfig(level.id);
  this.sceneRenderer = new SceneRenderer();
  
  this.buildBoard();
  this.initEffects();
  this.initSparkleEffects();
}
```

### buildBoard() 改造

```typescript
private buildBoard(): void {
  this.node.removeAllChildren();
  
  // 0. BackgroundLayer（新增）
  this.createBackgroundLayer();
  
  // 1. CleanLayer（改造）
  this.createCleanLayer();
  
  // 2. ZoneOverlay（不变）
  this.createZoneOverlayLayer();
  
  // 3. DirtRender（不变）
  this.createDirtRenderLayer();
  
  // 4. ToolCursor（不变）
  this.createToolCursorLayer();
  
  // 5. TouchLayer（不变）
  this.createTouchLayer();
  
  // 6. SparkleEffects（新增）
  this.createSparkleLayer();
}
```

### createBackgroundLayer()

```typescript
private createBackgroundLayer(): void {
  const bgNode = new Node('BackgroundLayer');
  bgNode.layer = UI_2D_LAYER;
  const bgTransform = bgNode.addComponent(UITransform);
  bgTransform.setContentSize(this.boardSize, this.boardSize);
  
  this.backgroundGfx = bgNode.addComponent(Graphics);
  
  if (this.sceneRenderer && this.sceneConfig) {
    this.sceneRenderer.renderBackground(this.sceneConfig, this.backgroundGfx, this.boardSize);
  }
  
  bgNode.setParent(this.node);
  bgNode.setSiblingIndex(0);
}
```

### createCleanLayer() 改造

```typescript
private createCleanLayer(): void {
  const cleanNode = new Node('CleanLayer');
  cleanNode.layer = UI_2D_LAYER;
  
  if (this.themeSpriteFrame) {
    // 如果有纹理贴图，继续使用（向后兼容）
    const sprite = cleanNode.addComponent(Sprite);
    sprite.spriteFrame = this.themeSpriteFrame;
    sprite.type = 0;
    sprite.sizeMode = 1;
    const spriteTransform = cleanNode.getComponent(UITransform) || cleanNode.addComponent(UITransform);
    spriteTransform.setContentSize(this.boardSize, this.boardSize);
  } else if (this.sceneRenderer && this.sceneConfig) {
    // 使用 SceneRenderer 绘制干净场景
    const gfx = cleanNode.addComponent(Graphics);
    this.sceneRenderer.renderCleanLayer(this.sceneConfig, gfx, this.boardSize, this.currentBrightness);
  } else {
    // 降级：纯色（向后兼容）
    const colors = THEME_DIRTY_COLORS;
    const cleanColor = new Color(
      255 - (colors[this.level.theme]?.r ?? 200),
      255 - (colors[this.level.theme]?.g ?? 200),
      255 - (colors[this.level.theme]?.b ?? 200),
      255,
    );
    const gfx = cleanNode.addComponent(Graphics);
    gfx.fillColor = cleanColor;
    gfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
    gfx.fill();
  }
  
  cleanNode.setParent(this.node);
  cleanNode.setSiblingIndex(1);
}
```

### initSparkleEffects()

```typescript
private initSparkleEffects(): void {
  const sparkleNode = new Node('SparkleLayer');
  sparkleNode.layer = UI_2D_LAYER;
  const sparkleTransform = sparkleNode.addComponent(UITransform);
  sparkleTransform.setContentSize(this.boardSize, this.boardSize);
  
  this.sparkleGfx = sparkleNode.addComponent(Graphics);
  this.sparkleEffects = new SparkleEffects();
  this.sparkleEffects.setGraphics(this.sparkleGfx);
  
  sparkleNode.setParent(this.node);
  sparkleNode.setSiblingIndex(5); // 在 TouchLayer 之上
}
```

### update(dt) 改造

```typescript
update(dt: number): void {
  if (this.scratchEffects) {
    this.scratchEffects.update(dt);
  }
  if (this.sparkleEffects) {
    this.sparkleEffects.update(dt);
  }
  
  // 通关闪光淡出
  if (this.flashAlpha > 0) {
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2); // 300ms 淡出
    this.renderFlashOverlay();
  }
}
```

### processScratch() 改造 — 触发闪亮粒子

```typescript
private processScratch(nx: number, ny: number): void {
  // ... 现有代码 ...
  
  // 计算本次刮除的格子数
  const erasedCount = /* 现有逻辑计算 */ 0;
  
  // 如果刮除 ≥5 个格子，发射闪亮粒子
  if (erasedCount >= 5 && this.sparkleEffects) {
    const pixelX = (nx - 0.5) * this.boardSize;
    const pixelY = -(ny - 0.5) * this.boardSize;
    this.sparkleEffects.emitSparkles({ x: pixelX, y: pixelY });
  }
  
  // ... 现有代码 ...
}
```

### onCoverageUpdate() 改造 — 亮度渐变

```typescript
private onCoverageUpdate(coverage: number): void {
  // ... 现有代码 ...
  
  // 覆盖率亮度渐变
  const newBrightness = coverage >= 0.7 ? 1.0 : coverage >= 0.3 ? 0.85 : 0.7;
  if (newBrightness !== this.currentBrightness) {
    this.currentBrightness = newBrightness;
    this.redrawCleanLayer();
  }
  
  // ... 现有代码 ...
}

private redrawCleanLayer(): void {
  if (!this.sceneRenderer || !this.sceneConfig) return;
  
  const cleanNode = this.node.getChildByName('CleanLayer');
  if (!cleanNode) return;
  
  const gfx = cleanNode.getComponent(Graphics);
  if (!gfx) return;
  
  gfx.clear();
  this.sceneRenderer.renderCleanLayer(this.sceneConfig, gfx, this.boardSize, this.currentBrightness);
}
```

### 通关闪光效果

```typescript
private triggerFlashEffect(): void {
  this.flashAlpha = 0.6;
  this.renderFlashOverlay();
}

private renderFlashOverlay(): void {
  if (!this.dirtRenderGfx) return;
  
  // 在 DirtRenderLayer 上绘制白色半透明覆盖层
  // 注意：这会在下次 redrawDirtyCells() 时被清除
  if (this.flashAlpha > 0) {
    this.dirtRenderGfx.fillColor = new Color(255, 255, 255, Math.round(this.flashAlpha * 255));
    this.dirtRenderGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
    this.dirtRenderGfx.fill();
  }
}
```

### finishLevel() 触发闪光

在 ScratchBoard 的某个回调或方法中（可能需要 GameApp 调用），当 coverage >= targetCoverage 时调用 `triggerFlashEffect()`。

- [ ] **Step 1: 修改 ScratchBoard.ts — 新增属性和导入**

在文件顶部添加导入：

```typescript
import { SceneRenderer } from './scene/SceneRenderer.ts';
import { getSceneConfig, type SceneConfig } from './scene/sceneConfigs.ts';
import { SparkleEffects } from './effects/SparkleEffects.ts';
```

在 ScratchBoard 类中添加属性：

```typescript
private sceneRenderer: SceneRenderer | null = null;
private sceneConfig: SceneConfig | null = null;
private backgroundGfx: Graphics | null = null;
private sparkleEffects: SparkleEffects | null = null;
private sparkleGfx: Graphics | null = null;
private currentBrightness: number = 0.7;
private flashAlpha: number = 0;
```

- [ ] **Step 2: 修改 setup() — 加载场景配置**

在 `setup()` 方法中，`this.buildBoard()` 之前添加：

```typescript
this.sceneConfig = getSceneConfig(level.id);
this.sceneRenderer = new SceneRenderer();
```

- [ ] **Step 3: 修改 buildBoard() — 新增 BackgroundLayer 和 SparkleLayer**

```typescript
private buildBoard(): void {
  this.node.removeAllChildren();

  const transform = this.node.getComponent(UITransform);
  if (transform) {
    transform.setContentSize(this.boardSize, this.boardSize);
  }
  this.node.layer = UI_2D_LAYER;

  // 0. BackgroundLayer（新增）
  this.createBackgroundLayer();

  // 1. CleanLayer（改造）
  this.createCleanLayer();

  // 2. ZoneOverlay（不变）
  this.createZoneOverlayLayer();

  // 3. DirtRender（不变）
  this.createDirtRenderLayer();

  // 4. ToolCursor（不变）
  this.createToolCursorLayer();

  // 5. TouchLayer（不变）
  this.createTouchLayer();

  // 6. SparkleLayer（新增）
  this.createSparkleLayer();
}
```

- [ ] **Step 4: 实现 createBackgroundLayer()**

```typescript
private createBackgroundLayer(): void {
  const bgNode = new Node('BackgroundLayer');
  bgNode.layer = UI_2D_LAYER;
  const bgTransform = bgNode.addComponent(UITransform);
  bgTransform.setContentSize(this.boardSize, this.boardSize);

  this.backgroundGfx = bgNode.addComponent(Graphics);

  if (this.sceneRenderer && this.sceneConfig) {
    this.sceneRenderer.renderBackground(this.sceneConfig, this.backgroundGfx, this.boardSize);
  }

  bgNode.setParent(this.node);
  bgNode.setSiblingIndex(0);
}
```

- [ ] **Step 5: 改造 createCleanLayer()**

替换现有的 `createCleanLayer()` 方法：

```typescript
private createCleanLayer(): void {
  const cleanNode = new Node('CleanLayer');
  cleanNode.layer = UI_2D_LAYER;

  if (this.themeSpriteFrame) {
    const sprite = cleanNode.addComponent(Sprite);
    sprite.spriteFrame = this.themeSpriteFrame;
    sprite.type = 0;
    sprite.sizeMode = 1;
    const spriteTransform = cleanNode.getComponent(UITransform) || cleanNode.addComponent(UITransform);
    spriteTransform.setContentSize(this.boardSize, this.boardSize);
  } else if (this.sceneRenderer && this.sceneConfig) {
    const gfx = cleanNode.addComponent(Graphics);
    this.sceneRenderer.renderCleanLayer(this.sceneConfig, gfx, this.boardSize, this.currentBrightness);
  } else {
    const colors = THEME_DIRTY_COLORS;
    const cleanColor = new Color(
      255 - (colors[this.level.theme]?.r ?? 200),
      255 - (colors[this.level.theme]?.g ?? 200),
      255 - (colors[this.level.theme]?.b ?? 200),
      255,
    );
    const gfx = cleanNode.addComponent(Graphics);
    gfx.fillColor = cleanColor;
    gfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
    gfx.fill();
  }

  cleanNode.setParent(this.node);
  cleanNode.setSiblingIndex(1);
}
```

- [ ] **Step 6: 实现 createSparkleLayer() 和 initSparkleEffects()**

```typescript
private createSparkleLayer(): void {
  const sparkleNode = new Node('SparkleLayer');
  sparkleNode.layer = UI_2D_LAYER;
  const sparkleTransform = sparkleNode.addComponent(UITransform);
  sparkleTransform.setContentSize(this.boardSize, this.boardSize);

  this.sparkleGfx = sparkleNode.addComponent(Graphics);
  this.sparkleEffects = new SparkleEffects();
  this.sparkleEffects.setGraphics(this.sparkleGfx);

  sparkleNode.setParent(this.node);
  sparkleNode.setSiblingIndex(6); // 在 TouchLayer 之上
}
```

- [ ] **Step 7: 修改 update(dt) — 更新 SparkleEffects 和闪光**

```typescript
update(dt: number): void {
  if (this.scratchEffects) {
    this.scratchEffects.update(dt);
  }
  if (this.sparkleEffects) {
    this.sparkleEffects.update(dt);
  }

  // 通关闪光淡出
  if (this.flashAlpha > 0) {
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2); // 300ms 淡出
    this.renderFlashOverlay();
  }
}
```

- [ ] **Step 8: 修改 processScratch() — 触发闪亮粒子**

在 `processScratch()` 方法中，找到刮除格子的逻辑，添加闪亮粒子发射：

```typescript
// 在刮除成功后添加
const erasedCount = /* 计算本次刮除的格子数 */ 0;
if (erasedCount >= 5 && this.sparkleEffects) {
  const pixelX = (nx - 0.5) * this.boardSize;
  const pixelY = -(ny - 0.5) * this.boardSize;
  this.sparkleEffects.emitSparkles({ x: pixelX, y: pixelY });
}
```

**注意：** 需要在 processScratch 中计算本次刮除的格子数。查看现有代码，找到 `dirtyCells` 或类似变量，计算其大小。

- [ ] **Step 9: 添加覆盖率亮度渐变**

在 `onCoverageUpdate()` 回调中（或在 ScratchBoard 内部监听 coverage 变化），添加：

```typescript
private checkBrightnessUpdate(coverage: number): void {
  const newBrightness = coverage >= 0.7 ? 1.0 : coverage >= 0.3 ? 0.85 : 0.7;
  if (newBrightness !== this.currentBrightness) {
    this.currentBrightness = newBrightness;
    this.redrawCleanLayer();
  }
}

private redrawCleanLayer(): void {
  if (!this.sceneRenderer || !this.sceneConfig) return;

  const cleanNode = this.node.getChildByName('CleanLayer');
  if (!cleanNode) return;

  const gfx = cleanNode.getComponent(Graphics);
  if (!gfx) return;

  gfx.clear();
  this.sceneRenderer.renderCleanLayer(this.sceneConfig, gfx, this.boardSize, this.currentBrightness);
}
```

在 coverage 更新的地方调用 `checkBrightnessUpdate(coverage)`。

- [ ] **Step 10: 添加通关闪光效果**

```typescript
triggerFlashEffect(): void {
  this.flashAlpha = 0.6;
  this.renderFlashOverlay();
}

private renderFlashOverlay(): void {
  if (!this.dirtRenderGfx) return;

  if (this.flashAlpha > 0) {
    this.dirtRenderGfx.fillColor = new Color(255, 255, 255, Math.round(this.flashAlpha * 255));
    this.dirtRenderGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
    this.dirtRenderGfx.fill();
  }
}
```

在 GameApp 的 `finishLevel()` 中调用 `this.scratchBoard?.triggerFlashEffect()`。

- [ ] **Step 11: Run all tests to verify**

Run: `npm test`
Expected: All tests pass (93 total)

- [ ] **Step 12: Commit**

```bash
git add assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: ScratchBoard 集成 SceneRenderer 和 SparkleEffects"
```

---

## Task 4: StainGenerator 改造 — 从 sceneConfig 读取污渍颜色

**Files:**
- Modify: `assets/scripts/cocos/StainGenerator.ts`

**Interfaces:**
- Consumes: `StainPalette` (from `./scene/sceneConfigs.ts`)
- Produces: `generateStainGrid()` 新增可选参数 `stainPalette?: StainPalette`

**Context:**
StainGenerator 当前接收 `themeColors: Record<string, Color>` 参数（从 ScratchBoard 传入 `THEME_DIRTY_COLORS`）。改造后，优先使用 sceneConfig.stainPalette，降级使用 themeColors。

**Specifications:**

### generateStainGrid() 签名改造

```typescript
static generateStainGrid(
  visualGrid: Uint8Array,
  stainColors: Uint8Array[],
  levelTheme: string,
  levelId: string,
  themeColors: Record<string, Color>,
  stainPalette?: StainPalette  // 新增可选参数
): Color
```

### 污渍颜色逻辑

```typescript
// 如果提供了 stainPalette，使用它；否则降级使用 themeColors
if (stainPalette) {
  // 使用 stainPalette.baseColor 作为基色
  // 使用 stainPalette.blobColor 作为团块色
  // 使用 stainPalette.speckleColor 作为散点色
} else {
  // 现有逻辑：使用 themeColors[levelTheme]
}
```

- [ ] **Step 1: 修改 StainGenerator.ts — 新增 stainPalette 参数**

```typescript
import type { StainPalette } from './scene/sceneConfigs.ts';

static generateStainGrid(
  visualGrid: Uint8Array,
  stainColors: Uint8Array[],
  levelTheme: string,
  levelId: string,
  themeColors: Record<string, Color>,
  stainPalette?: StainPalette
): Color {
  visualGrid.fill(1);

  // 确定污渍基色
  let baseR: number, baseG: number, baseB: number;
  if (stainPalette) {
    baseR = stainPalette.baseColor.r;
    baseG = stainPalette.baseColor.g;
    baseB = stainPalette.baseColor.b;
  } else {
    const currentDirtyColor = themeColors[levelTheme] || new Color(100, 100, 100, 255);
    baseR = currentDirtyColor.r;
    baseG = currentDirtyColor.g;
    baseB = currentDirtyColor.b;
  }

  // 基础颜色填充
  for (let i = 0; i < visualGrid.length; i++) {
    const r = Math.min(255, baseR + (Math.random() - 0.5) * 20);
    const g = Math.min(255, baseG + (Math.random() - 0.5) * 20);
    const b = Math.min(255, baseB + (Math.random() - 0.5) * 20);
    stainColors[i][0] = r;
    stainColors[i][1] = g;
    stainColors[i][2] = b;
    stainColors[i][3] = 255;
  }

  // 团块
  const levelNumber = parseInt(levelId.replace('level', '').replace('.', ''));
  const complexity = Math.floor(levelNumber / 5);
  StainGenerator.paintStainBlobs(stainColors, stainPalette, baseR, baseG, baseB, complexity);

  // 返回基色（用于 ScratchBoard 的 currentDirtyColor）
  return new Color(baseR, baseG, baseB, 255);
}
```

### paintStainBlobs() 改造

```typescript
private static paintStainBlobs(
  stainColors: Uint8Array[],
  stainPalette: StainPalette | undefined,
  baseR: number,
  baseG: number,
  baseB: number,
  complexity: number
): void {
  const blobCount = 5 + complexity * 3;

  // 确定团块色
  let blobR: number, blobG: number, blobB: number;
  if (stainPalette) {
    blobR = stainPalette.blobColor.r;
    blobG = stainPalette.blobColor.g;
    blobB = stainPalette.blobColor.b;
  } else {
    blobR = Math.max(0, baseR - 30 - Math.random() * 40);
    blobG = Math.max(0, baseG - 30 - Math.random() * 40);
    blobB = Math.max(0, baseB - 30 - Math.random() * 40);
  }

  for (let b = 0; b < blobCount; b++) {
    // ... 现有团块绘制逻辑，使用 blobR/blobG/blobB ...
  }

  // 散点
  if (complexity >= 2) {
    const speckleCount = 50 + complexity * 30;
    
    // 确定散点色
    let speckleR: number, speckleG: number, speckleB: number;
    if (stainPalette) {
      speckleR = stainPalette.speckleColor.r;
      speckleG = stainPalette.speckleColor.g;
      speckleB = stainPalette.speckleColor.b;
    } else {
      speckleR = 0;
      speckleG = 0;
      speckleB = 0;
    }

    for (let i = 0; i < speckleCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      
      if (stainPalette) {
        stainColors[idx][0] = speckleR + (Math.random() - 0.5) * 30;
        stainColors[idx][1] = speckleG + (Math.random() - 0.5) * 30;
        stainColors[idx][2] = speckleB + (Math.random() - 0.5) * 30;
      } else {
        stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 20 - Math.random() * 30);
        stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 20 - Math.random() * 30);
        stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 20 - Math.random() * 30);
      }
    }
  }
}
```

- [ ] **Step 2: 修改 ScratchBoard.ts — 传递 stainPalette**

在 `generateStainGrid()` 方法中：

```typescript
private generateStainGrid(): void {
  this.currentDirtyColor = StainGenerator.generateStainGrid(
    this.visualGrid,
    this.stainColors,
    this.level.theme,
    this.level.id,
    THEME_DIRTY_COLORS,
    this.sceneConfig?.stainPalette  // 新增参数
  );
}
```

- [ ] **Step 3: Run all tests to verify**

Run: `npm test`
Expected: All tests pass (93 total)

- [ ] **Step 4: Commit**

```bash
git add assets/scripts/cocos/StainGenerator.ts assets/scripts/cocos/ScratchBoard.ts
git commit -m "feat: StainGenerator 支持从 sceneConfig 读取污渍颜色"
```

---

## Task 5: GameApp 集成 — 触发通关闪光

**Files:**
- Modify: `assets/scripts/cocos/GameApp.ts`

**Interfaces:**
- Consumes: `ScratchBoard.triggerFlashEffect()`
- Produces: 通关时触发闪光效果

**Context:**
GameApp 的 `finishLevel()` 方法在 coverage >= targetCoverage 时被调用。需要在此处触发 ScratchBoard 的闪光效果。

**Specifications:**

### finishLevel() 改造

```typescript
private finishLevel(): void {
  // ... 现有代码 ...
  
  // 触发通关闪光
  this.scratchBoard?.triggerFlashEffect();
  
  // ... 现有代码 ...
}
```

- [ ] **Step 1: 修改 GameApp.ts — 触发闪光**

在 `finishLevel()` 方法中，添加：

```typescript
this.scratchBoard?.triggerFlashEffect();
```

- [ ] **Step 2: Run all tests to verify**

Run: `npm test`
Expected: All tests pass (93 total)

- [ ] **Step 3: Commit**

```bash
git add assets/scripts/cocos/GameApp.ts
git commit -m "feat: 通关时触发闪光效果"
```

---

## Task 6: 完整 21 关场景配置数据填充

**Files:**
- Modify: `assets/scripts/cocos/scene/sceneConfigs.ts`

**Interfaces:**
- Consumes: 无
- Produces: 完整的 21 个 SceneConfig 对象

**Context:**
Task 2 中 sceneConfigs.ts 只填充了 Lv1 的配置，其余 20 关需要按设计文档 Section 3.2 表格逐个填充。

**Specifications:**

按设计文档 Section 3.2 的表格，为 Lv2-Lv21 填充完整的 SceneConfig 数据：
- 每关 5-12 个装饰元素
- 装饰类型对应 decorationDrawers.ts 中的函数名
- 颜色值按设计文档中的十六进制色值转换为 ParticleColor

- [ ] **Step 1: 填充 Lv2-Lv21 配置**

按设计文档 Section 3.2 表格，逐个填充 20 关配置。每关格式：

```typescript
{
  levelId: 'level.XX',
  theme: '...',
  title: '...',
  bgColor: color(...),
  bgAccentColor: color(...),
  cleanColor: color(...),
  cleanLineColor: color(...),
  stainPalette: {
    baseColor: color(...),
    blobColor: color(...),
    speckleColor: color(...),
  },
  decorations: [
    { type: '...', position: { x: ..., y: ... }, size: { w: ..., h: ... }, color: color(...), lineColor: color(...) },
    // ... 5-12 个装饰元素
  ],
}
```

- [ ] **Step 2: Run tests to verify**

Run: `npm test -- tests/sceneRenderer.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 3: Commit**

```bash
git add assets/scripts/cocos/scene/sceneConfigs.ts
git commit -m "feat: 完成 21 关场景配置数据"
```

---

## Task 7: 完整装饰元素绘制函数库

**Files:**
- Modify: `assets/scripts/cocos/scene/decorationDrawers.ts`

**Interfaces:**
- Consumes: 无
- Produces: 20+ 个绘制函数

**Context:**
Task 2 中 decorationDrawers.ts 只实现了 4 个绘制函数（drawStove, drawPotRack, drawLamp, drawTilePattern），其余 16+ 个需要实现。

**Specifications:**

实现以下绘制函数（函数名对应 sceneConfigs.ts 中的 decoration.type）：

- drawBathtub（浴缸）
- drawShowerHead（花洒）
- drawMirror（镜子）
- drawWindowFrame（车窗框）
- drawRearviewMirror（后视镜）
- drawSun（阳光）
- drawBrickWall（砖墙纹理）
- drawVine（藤蔓）
- drawWallLamp（壁灯）
- drawFlowerPot（花盆）
- drawRailing（栏杆）
- drawClothesline（晾衣绳）
- drawMakeup（化妆品）
- drawVase（花瓶）
- drawPhone（手机）
- drawHeadphones（耳机）
- drawPencil（铅笔）
- drawMagnet（磁铁）
- drawStickyNote（便签）
- drawFruitMagnet（水果磁贴）
- drawCeilingLight（吸顶灯）
- drawSpiderWeb（蛛网）
- drawStaircase（楼梯）
- drawPainting（挂画）
- drawKeyboard（键盘）
- drawMouse（鼠标）
- drawCoffeeCup（咖啡杯）
- drawFlowerBed（花坛）
- drawDoor（大门）
- drawWoodGrain（木纹）
- drawThreshold（门槛）
- drawHeatingVent（地暖口）
- drawLantern（灯笼）
- drawCarvedWindow（雕花窗）
- drawAncientLock（古锁）
- drawPillar（石柱）
- drawMuralFrame（壁画框）
- drawRune（符文）
- drawMicroscope（显微镜）
- drawChip（芯片）
- drawCircuit（电路纹）

每个函数 3-8 条 Graphics 指令，风格简约卡通。

- [ ] **Step 1: 实现剩余 16+ 个绘制函数**

按上述列表逐个实现，每个函数格式：

```typescript
export function drawXxx(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 3-8 条 Graphics 指令
}
```

- [ ] **Step 2: Run all tests to verify**

Run: `npm test`
Expected: All tests pass (93 total)

- [ ] **Step 3: Commit**

```bash
git add assets/scripts/cocos/scene/decorationDrawers.ts
git commit -m "feat: 完成 20+ 种装饰元素绘制函数"
```

---

## Task 8: 最终测试与文档更新

**Files:**
- Modify: `README.md` (可选)

**Context:**
所有功能已实现，需要验证完整性和性能。

**Specifications:**

- [ ] **Step 1: 运行完整测试套件**

Run: `npm test`
Expected: All 93 tests pass

- [ ] **Step 2: 检查文件行数**

```bash
wc -l assets/scripts/cocos/scene/*.ts
wc -l assets/scripts/cocos/effects/SparkleEffects.ts
```

Expected: 所有文件 < 800 行

- [ ] **Step 3: 检查零 Cocos 依赖**

```bash
grep -r "from 'cc'" assets/scripts/cocos/scene/
grep "from 'cc'" assets/scripts/cocos/effects/SparkleEffects.ts
```

Expected: 无输出（零 Cocos 依赖）

- [ ] **Step 4: 提交最终版本**

```bash
git add .
git commit -m "feat: 关卡视觉优化完成 — 卡通趣味场景系统"
```

---

## 实施顺序总结

1. **Task 1:** SparkleEffects（独立特效，不影响现有逻辑）
2. **Task 2:** SceneRenderer + sceneConfigs + decorationDrawers（核心渲染系统）
3. **Task 3:** ScratchBoard 集成（引入 SceneRenderer 和 SparkleEffects）
4. **Task 4:** StainGenerator 改造（污渍颜色从 sceneConfig 读取）
5. **Task 5:** GameApp 集成（触发通关闪光）
6. **Task 6:** 完整 21 关场景配置数据填充
7. **Task 7:** 完整 20+ 种装饰元素绘制函数
8. **Task 8:** 最终测试与文档更新

---

## 关键注意事项

1. **sceneConfigs.ts 和 decorationDrawers.ts 数据量大：** Task 2 只实现框架和 Lv1 配置，Task 6 和 Task 7 分别填充完整数据和绘制函数。实施时可以合并 Task 2/6/7 一次性完成。

2. **ScratchBoard 改造复杂：** Task 3 涉及 ScratchBoard 多处修改，建议分步骤实施，每步运行测试确保不破坏现有功能。

3. **processScratch 中计算 erasedCount：** 需要在 processScratch 中找到刮除格子的逻辑，计算本次刮除的格子数。查看现有代码中的 `dirtyCells` 或类似变量。

4. **覆盖率亮度渐变的触发点：** 需要在 coverage 更新时调用 `checkBrightnessUpdate()`。可以在 ScratchBoard 的 `processScratch()` 末尾，或在 GameApp 的 `onCoverageUpdate()` 中调用。

5. **通关闪光的实现：** 当前设计在 DirtRenderLayer 上绘制白色半透明覆盖层。注意这会在下次 `redrawDirtyCells()` 时被清除，所以闪光效果需要在 update(dt) 中持续重绘直到 flashAlpha 归零。
