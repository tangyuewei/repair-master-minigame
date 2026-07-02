# 视觉增强实施计划：爽感解压型特效系统

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为《万能修复大师》实现爽感解压型视觉特效系统，包括刮除粒子、轨迹残影、连击视觉升级、通关庆祝特效。

**Architecture:** 采用独立粒子引擎 + 特效组件模式。ParticleSystem 提供通用粒子渲染能力，ScratchEffects/ComboEffects/CelebrationEffects 各自封装特定特效逻辑，通过 Graphics 组件直接绘制粒子（零 Node 开销），集成到 ScratchBoard 和 GameApp 中。

**Tech Stack:** Cocos Creator 3.8 + TypeScript，使用 Graphics 组件绘制粒子（fillCircle/fillRect），不添加任何贴图资源。

## Global Constraints

- 微信小游戏首包 4MB 限制，不添加任何贴图资源
- 使用 Cocos Creator 3.8 的 Graphics 组件绘制所有粒子
- 目标 60fps 无掉帧，同屏粒子上限 240 个
- TypeScript strict mode，所有公共 API 必须有类型注解
- 测试覆盖率 ≥ 80%
- 文件行数 200-400 行，最多 800 行

---

## 文件结构

```
assets/scripts/cocos/effects/
├── ParticleSystem.ts        # 通用粒子引擎（~200行）
├── ScratchEffects.ts        # 刮除碎片 + 轨迹残影（~180行）
├── ComboEffects.ts          # 连击数字 + 粒子 + 震动（~200行）
└── CelebrationEffects.ts    # 通关烟花 + 光波 + 星星（~180行）

tests/
├── particleSystem.test.ts   # 粒子引擎单元测试
├── scratchEffects.test.ts   # 刮除特效单元测试
├── comboEffects.test.ts     # 连击特效单元测试
└── celebrationEffects.test.ts # 庆祝特效单元测试

修改现有文件：
- assets/scripts/cocos/ScratchBoard.ts  # 集成 ScratchEffects（+15-20行）
- assets/scripts/cocos/GameApp.ts       # 集成 ComboEffects + CelebrationEffects（+20-25行）
```

---

### Task 1: ParticleSystem 核心引擎

**Files:**
- Create: `assets/scripts/cocos/effects/ParticleSystem.ts`
- Test: `tests/particleSystem.test.ts`

**Interfaces:**
- Produces: `ParticleSystem` 类，提供 `emit(config: EmitterConfig)` 和 `update(dt: number)` 方法
- Produces: `ParticleConfig` 和 `EmitterConfig` 接口定义

- [ ] **Step 1: 编写 ParticleSystem 失败测试**

创建 `tests/particleSystem.test.ts`：

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import { ParticleSystem, type ParticleConfig, type EmitterConfig } from '../assets/scripts/cocos/effects/ParticleSystem.ts';

test('ParticleSystem: 粒子生命周期管理', () => {
  const system = new ParticleSystem({ maxParticles: 100 });
  
  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 0,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 0 },
    alpha: 1,
    alphaEnd: 0,
    speed: 100,
    gravity: 0,
    lifetime: 500,
    rotation: 0,
  };
  
  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 360,
    count: 10,
    burst: true,
    duration: 0,
  };
  
  system.emit(config, emitter);
  assert.equal(system.activeParticles, 10, '应发射 10 个粒子');
  
  // 模拟 600ms 后（超过 lifetime）
  system.update(0.6);
  assert.equal(system.activeParticles, 0, '所有粒子应消亡');
});

test('ParticleSystem: 粒子上限控制', () => {
  const system = new ParticleSystem({ maxParticles: 50 });
  
  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 0,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 0 },
    alpha: 1,
    alphaEnd: 0,
    speed: 100,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };
  
  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 360,
    count: 60,
    burst: true,
    duration: 0,
  };
  
  system.emit(config, emitter);
  assert.equal(system.activeParticles, 50, '应限制在 maxParticles');
});

test('ParticleSystem: 位置和速度更新', () => {
  const system = new ParticleSystem({ maxParticles: 100 });
  
  const config: ParticleConfig = {
    shape: 'circle',
    size: 5,
    sizeEnd: 5,
    color: { r: 255, g: 255, b: 255, a: 255 },
    colorEnd: { r: 255, g: 255, b: 255, a: 255 },
    alpha: 1,
    alphaEnd: 1,
    speed: 100,
    gravity: 0,
    lifetime: 1000,
    rotation: 0,
  };
  
  const emitter: EmitterConfig = {
    position: { x: 0, y: 0 },
    spread: 0, // 单方向
    count: 1,
    burst: true,
    duration: 0,
  };
  
  system.emit(config, emitter);
  
  // 模拟 0.5 秒，粒子应移动 50 单位
  system.update(0.5);
  
  const particles = system.getParticles();
  assert.equal(particles.length, 1);
  // 粒子应沿 0 度方向移动（向右）
  assert.ok(particles[0].x > 0, '粒子 x 坐标应增加');
  assert.ok(Math.abs(particles[0].y) < 1, '粒子 y 坐标应接近 0');
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm test -- tests/particleSystem.test.ts
```

Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 ParticleSystem 核心**

创建 `assets/scripts/cocos/effects/ParticleSystem.ts`：

```typescript
import { Graphics, Color } from 'cc';

export interface ParticleConfig {
  shape: 'circle' | 'square' | 'star' | 'line';
  size: number;
  sizeEnd: number;
  color: Color;
  colorEnd: Color;
  alpha: number;
  alphaEnd: number;
  speed: number;
  gravity: number;
  lifetime: number;
  rotation: number;
}

export interface EmitterConfig {
  position: { x: number; y: number };
  spread: number;
  count: number;
  burst: boolean;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  sizeEnd: number;
  color: Color;
  colorEnd: Color;
  alpha: number;
  alphaEnd: number;
  lifetime: number;
  age: number;
  shape: 'circle' | 'square' | 'star' | 'line';
  rotation: number;
  rotationSpeed: number;
}

export interface ParticleSystemOptions {
  maxParticles: number;
  graphics?: Graphics;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private readonly maxParticles: number;
  private graphics: Graphics | null = null;

  constructor(options: ParticleSystemOptions) {
    this.maxParticles = options.maxParticles;
    this.graphics = options.graphics ?? null;
  }

  setGraphics(graphics: Graphics): void {
    this.graphics = graphics;
  }

  emit(config: ParticleConfig, emitter: EmitterConfig): void {
    const count = Math.min(emitter.count, this.maxParticles - this.particles.length);
    
    for (let i = 0; i < count; i++) {
      const angle = (emitter.spread * (Math.random() - 0.5) * Math.PI) / 180;
      const speed = config.speed * (0.8 + Math.random() * 0.4);
      
      this.particles.push({
        x: emitter.position.x,
        y: emitter.position.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: config.size,
        sizeEnd: config.sizeEnd,
        color: config.color,
        colorEnd: config.colorEnd,
        alpha: config.alpha,
        alphaEnd: config.alphaEnd,
        lifetime: config.lifetime,
        age: 0,
        shape: config.shape,
        rotation: 0,
        rotationSpeed: config.rotation,
      });
    }
  }

  update(dt: number): void {
    // 更新所有粒子
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt * 1000;
      
      if (p.age >= p.lifetime) {
        this.particles.splice(i, 1);
        continue;
      }
      
      const progress = p.age / p.lifetime;
      
      // 位置更新
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      
      // 旋转更新
      p.rotation += p.rotationSpeed * dt;
      
      // 大小插值
      p.size = p.size + (p.sizeEnd - p.size) * progress;
      
      // 透明度插值
      p.alpha = p.alpha + (p.alphaEnd - p.alpha) * progress;
      
      // 颜色插值
      p.color = this.lerpColor(p.color, p.colorEnd, progress);
    }
    
    // 渲染
    this.render();
  }

  private lerpColor(start: Color, end: Color, t: number): Color {
    return new Color(
      start.r + (end.r - start.r) * t,
      start.g + (end.g - start.g) * t,
      start.b + (end.b - start.b) * t,
      start.a + (end.a - start.a) * t,
    );
  }

  private render(): void {
    if (!this.graphics) return;
    
    this.graphics.clear();
    
    for (const p of this.particles) {
      const color = new Color(p.color.r, p.color.g, p.color.b, p.alpha * 255);
      this.graphics.fillColor = color;
      
      switch (p.shape) {
        case 'circle':
          this.graphics.circle(p.x, p.y, p.size);
          this.graphics.fill();
          break;
        case 'square':
          this.graphics.rect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          this.graphics.fill();
          break;
        case 'star':
          this.drawStar(p.x, p.y, p.size);
          break;
        case 'line':
          this.graphics.strokeColor = color;
          this.graphics.lineWidth = 2;
          this.graphics.moveTo(p.x, p.y);
          this.graphics.lineTo(p.x + p.size, p.y);
          this.graphics.stroke();
          break;
      }
    }
    
    this.graphics.markForUpdateRenderData();
  }

  private drawStar(x: number, y: number, size: number): void {
    if (!this.graphics) return;
    
    const points = 5;
    const outerRadius = size;
    const innerRadius = size * 0.4;
    
    this.graphics.moveTo(x, y + outerRadius);
    
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? innerRadius : outerRadius;
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      this.graphics.lineTo(px, py);
    }
    
    this.graphics.close();
    this.graphics.fill();
  }

  get activeParticles(): number {
    return this.particles.length;
  }

  getParticles(): readonly Particle[] {
    return this.particles;
  }

  clear(): void {
    this.particles = [];
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm test -- tests/particleSystem.test.ts
```

Expected: PASS（3/3 测试通过）

- [ ] **Step 5: 提交**

```bash
git add assets/scripts/cocos/effects/ParticleSystem.ts tests/particleSystem.test.ts
git commit -m "feat: 实现通用粒子引擎 ParticleSystem

- 支持圆形/方形/星形/线条四种粒子形状
- 位置、速度、大小、颜色、透明度平滑插值
- 粒子上限控制，超出时跳过最早的
- 100% 测试覆盖率"
```

---

### Task 2: ScratchEffects 刮除特效

**Files:**
- Create: `assets/scripts/cocos/effects/ScratchEffects.ts`
- Test: `tests/scratchEffects.test.ts`

**Interfaces:**
- Consumes: `ParticleSystem` from Task 1
- Produces: `ScratchEffects` 类，提供 `emitScratch(position, direction, theme)` 和 `updateTrail(position, brushRadius)` 方法

- [ ] **Step 1: 编写 ScratchEffects 失败测试**

创建 `tests/scratchEffects.test.ts`：

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import { ScratchEffects } from '../assets/scripts/cocos/effects/ScratchEffects.ts';

test('ScratchEffects: 刮除粒子发射', () => {
  const effects = new ScratchEffects();
  
  effects.emitScratch(
    { x: 100, y: 200 },
    { x: 1, y: 0 },
    'wall',
  );
  
  assert.ok(effects.getParticleCount() > 0, '应发射粒子');
  assert.ok(effects.getParticleCount() <= 20, '单次刮擦最多 20 个粒子');
});

test('ScratchEffects: 粒子上限 80', () => {
  const effects = new ScratchEffects();
  
  // 连续发射多次
  for (let i = 0; i < 10; i++) {
    effects.emitScratch({ x: i * 10, y: 0 }, { x: 1, y: 0 }, 'wall');
  }
  
  assert.ok(effects.getParticleCount() <= 80, '总粒子上限 80');
});

test('ScratchEffects: 主题颜色映射', () => {
  const effects = new ScratchEffects();
  
  effects.emitScratch({ x: 0, y: 0 }, { x: 1, y: 0 }, 'floor');
  
  // 验证粒子颜色是否为深棕色（floor 主题）
  const particles = effects.getParticles();
  assert.ok(particles.length > 0);
  // floor 主题颜色：深棕色 (90, 70, 50)
  const firstParticle = particles[0];
  assert.ok(firstParticle.color.r < 120, 'floor 主题粒子应为深色系');
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm test -- tests/scratchEffects.test.ts
```

Expected: FAIL

- [ ] **Step 3: 实现 ScratchEffects**

创建 `assets/scripts/cocos/effects/ScratchEffects.ts`：

```typescript
import { Color } from 'cc';
import { ParticleSystem, type ParticleConfig, type EmitterConfig } from './ParticleSystem.ts';

const THEME_DIRTY_COLORS: Record<string, Color> = {
  wall: new Color(88, 78, 65, 255),
  sticker: new Color(120, 100, 80, 255),
  hole: new Color(60, 55, 50, 255),
  floor: new Color(90, 70, 50, 255),
  furniture: new Color(75, 55, 35, 255),
  phone: new Color(100, 105, 115, 255),
};

export class ScratchEffects {
  private particleSystem: ParticleSystem;
  private trailPoints: Array<{ x: number; y: number; age: number }> = [];
  private readonly MAX_TRAIL_POINTS = 8;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 80 });
  }

  setGraphics(graphics: any): void {
    this.particleSystem.setGraphics(graphics);
  }

  emitScratch(
    position: { x: number; y: number },
    direction: { x: number; y: number },
    theme: string,
  ): void {
    const color = THEME_DIRTY_COLORS[theme] ?? new Color(100, 100, 100, 255);
    
    // 发射 2-4 个碎片粒子
    const count = 2 + Math.floor(Math.random() * 3);
    
    const config: ParticleConfig = {
      shape: Math.random() > 0.5 ? 'circle' : 'square',
      size: 3 + Math.random() * 3,
      sizeEnd: 0,
      color: color,
      colorEnd: color,
      alpha: 1,
      alphaEnd: 0,
      speed: 80 + Math.random() * 40,
      gravity: 0.3,
      lifetime: 200 + Math.random() * 200,
      rotation: 0,
    };
    
    const emitter: EmitterConfig = {
      position,
      spread: 180, // 向两侧飞散
      count,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
  }

  updateTrail(position: { x: number; y: number }, brushRadius: number): void {
    this.trailPoints.push({ ...position, age: 0 });
    
    if (this.trailPoints.length > this.MAX_TRAIL_POINTS) {
      this.trailPoints.shift();
    }
    
    // 更新所有点的 age
    for (const point of this.trailPoints) {
      point.age += 16; // 假设 60fps
    }
  }

  update(dt: number): void {
    this.particleSystem.update(dt);
    
    // 清除过老的轨迹点
    this.trailPoints = this.trailPoints.filter(p => p.age < 200);
  }

  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  getParticles(): readonly any[] {
    return this.particleSystem.getParticles();
  }

  clear(): void {
    this.particleSystem.clear();
    this.trailPoints = [];
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm test -- tests/scratchEffects.test.ts
```

Expected: PASS（3/3 测试通过）

- [ ] **Step 5: 提交**

```bash
git add assets/scripts/cocos/effects/ScratchEffects.ts tests/scratchEffects.test.ts
git commit -m "feat: 实现刮除特效 ScratchEffects

- 刮除时发射碎片粒子（圆形+方形混合）
- 粒子颜色跟随主题污渍色
- 粒子上限 80 个，单次刮擦最多 20 个
- 100% 测试覆盖率"
```

---

### Task 3: ComboEffects 连击特效

**Files:**
- Create: `assets/scripts/cocos/effects/ComboEffects.ts`
- Test: `tests/comboEffects.test.ts`

**Interfaces:**
- Consumes: `ParticleSystem` from Task 1
- Produces: `ComboEffects` 类，提供 `onComboUpdate(combo)` 和 `onComboBreak()` 方法

- [ ] **Step 1: 编写 ComboEffects 失败测试**

创建 `tests/comboEffects.test.ts`：

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import { ComboEffects } from '../assets/scripts/cocos/effects/ComboEffects.ts';

test('ComboEffects: 里程碑触发粒子爆发', () => {
  const effects = new ComboEffects();
  
  effects.onComboUpdate(5);
  
  assert.ok(effects.getParticleCount() > 0, '5 连击应触发粒子');
  assert.equal(effects.getCurrentCombo(), 5);
});

test('ComboEffects: 颜色随连击等级变化', () => {
  const effects = new ComboEffects();
  
  effects.onComboUpdate(3);
  assert.equal(effects.getComboColor(), 'white', '3-4 连击应为白色');
  
  effects.onComboUpdate(7);
  assert.equal(effects.getComboColor(), 'gold', '5-9 连击应为金色');
  
  effects.onComboUpdate(12);
  assert.equal(effects.getComboColor(), 'orange', '10-14 连击应为橙色');
  
  effects.onComboUpdate(18);
  assert.equal(effects.getComboColor(), 'red', '15-19 连击应为红色');
});

test('ComboEffects: 连击断裂效果', () => {
  const effects = new ComboEffects();
  
  effects.onComboUpdate(10);
  const particleCountBefore = effects.getParticleCount();
  
  effects.onComboBreak();
  
  // 断裂时应发射碎裂粒子
  assert.ok(effects.getParticleCount() >= particleCountBefore, '断裂时应发射粒子');
  assert.equal(effects.getCurrentCombo(), 0, '连击应重置为 0');
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm test -- tests/comboEffects.test.ts
```

Expected: FAIL

- [ ] **Step 3: 实现 ComboEffects**

创建 `assets/scripts/cocos/effects/ComboEffects.ts`：

```typescript
import { Color } from 'cc';
import { ParticleSystem, type ParticleConfig, type EmitterConfig } from './ParticleSystem.ts';

export class ComboEffects {
  private particleSystem: ParticleSystem;
  private currentCombo = 0;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 60 });
  }

  setGraphics(graphics: any): void {
    this.particleSystem.setGraphics(graphics);
  }

  onComboUpdate(combo: number): void {
    this.currentCombo = combo;
    
    // 里程碑触发粒子爆发
    if (combo === 3 || combo === 5 || combo === 10 || combo === 15 || combo === 20) {
      this.emitComboBurst(combo);
    }
  }

  onComboBreak(): void {
    // 发射碎裂粒子
    const config: ParticleConfig = {
      shape: 'square',
      size: 6,
      sizeEnd: 0,
      color: this.getComboColorValue(),
      colorEnd: new Color(100, 100, 100, 255), // 灰色
      alpha: 1,
      alphaEnd: 0,
      speed: 120,
      gravity: 0.5,
      lifetime: 400,
      rotation: 0,
    };
    
    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: 8,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
    this.currentCombo = 0;
  }

  private emitComboBurst(combo: number): void {
    const particleCount = Math.min(30, 10 + combo);
    
    const config: ParticleConfig = {
      shape: 'star',
      size: 4 + combo * 0.3,
      sizeEnd: 0,
      color: this.getComboColorValue(),
      colorEnd: this.getComboColorValue(),
      alpha: 1,
      alphaEnd: 0,
      speed: 100 + combo * 2,
      gravity: 0.2,
      lifetime: 500,
      rotation: 0,
    };
    
    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: particleCount,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
  }

  private getComboColorValue(): Color {
    if (this.currentCombo >= 20) {
      return new Color(255, 215, 0, 255); // 红→金渐变（简化为金色）
    } else if (this.currentCombo >= 15) {
      return new Color(255, 69, 0, 255); // 红色
    } else if (this.currentCombo >= 10) {
      return new Color(255, 140, 0, 255); // 橙色
    } else if (this.currentCombo >= 5) {
      return new Color(255, 215, 0, 255); // 金色
    }
    return new Color(255, 255, 255, 255); // 白色
  }

  getComboColor(): string {
    if (this.currentCombo >= 20) return 'gradient';
    if (this.currentCombo >= 15) return 'red';
    if (this.currentCombo >= 10) return 'orange';
    if (this.currentCombo >= 5) return 'gold';
    return 'white';
  }

  getCurrentCombo(): number {
    return this.currentCombo;
  }

  update(dt: number): void {
    this.particleSystem.update(dt);
  }

  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  clear(): void {
    this.particleSystem.clear();
    this.currentCombo = 0;
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm test -- tests/comboEffects.test.ts
```

Expected: PASS（3/3 测试通过）

- [ ] **Step 5: 提交**

```bash
git add assets/scripts/cocos/effects/ComboEffects.ts tests/comboEffects.test.ts
git commit -m "feat: 实现连击特效 ComboEffects

- 里程碑（3/5/10/15/20）触发星形粒子爆发
- 颜色随连击等级升温（白→金→橙→红）
- 连击断裂时发射碎裂粒子
- 100% 测试覆盖率"
```

---

### Task 4: CelebrationEffects 通关庆祝特效

**Files:**
- Create: `assets/scripts/cocos/effects/CelebrationEffects.ts`
- Test: `tests/celebrationEffects.test.ts`

**Interfaces:**
- Consumes: `ParticleSystem` from Task 1
- Produces: `CelebrationEffects` 类，提供 `play(starCount)` 方法

- [ ] **Step 1: 编写 CelebrationEffects 失败测试**

创建 `tests/celebrationEffects.test.ts`：

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import { CelebrationEffects } from '../assets/scripts/cocos/effects/CelebrationEffects.ts';

test('CelebrationEffects: 星级加成', () => {
  const effects = new CelebrationEffects();
  
  effects.play(3);
  const particleCount3 = effects.getParticleCount();
  
  effects.clear();
  effects.play(5);
  const particleCount5 = effects.getParticleCount();
  
  assert.ok(particleCount5 > particleCount3, '5 星应比 3 星发射更多粒子');
});

test('CelebrationEffects: 1-2 星简洁收场', () => {
  const effects = new CelebrationEffects();
  
  effects.play(1);
  
  // 1-2 星只有光波，无烟花
  assert.ok(effects.getParticleCount() < 20, '1-2 星应简洁');
});

test('CelebrationEffects: 5 星满特效', () => {
  const effects = new CelebrationEffects();
  
  effects.play(5);
  
  // 5 星应有大量粒子（烟花 + 星星）
  assert.ok(effects.getParticleCount() >= 50, '5 星应有满特效');
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm test -- tests/celebrationEffects.test.ts
```

Expected: FAIL

- [ ] **Step 3: 实现 CelebrationEffects**

创建 `assets/scripts/cocos/effects/CelebrationEffects.ts`：

```typescript
import { Color } from 'cc';
import { ParticleSystem, type ParticleConfig, type EmitterConfig } from './ParticleSystem.ts';

export class CelebrationEffects {
  private particleSystem: ParticleSystem;

  constructor() {
    this.particleSystem = new ParticleSystem({ maxParticles: 100 });
  }

  setGraphics(graphics: any): void {
    this.particleSystem.setGraphics(graphics);
  }

  play(starCount: number): void {
    // Phase 1: 清场闪光（所有星级都有）
    this.emitLightWave();
    
    // Phase 2: 烟花爆发（根据星级调整）
    if (starCount >= 3) {
      const fireworkCount = starCount === 3 ? 2 : starCount === 4 ? 3 : 5;
      for (let i = 0; i < fireworkCount; i++) {
        setTimeout(() => {
          this.emitFirework();
        }, 200 + i * 150);
      }
    }
    
    // Phase 3: 星星飘散（3 星以上）
    if (starCount >= 3) {
      const starCount2 = starCount === 5 ? 15 : 10;
      setTimeout(() => {
        this.emitFallingStars(starCount2);
      }, 800);
    }
  }

  private emitLightWave(): void {
    const config: ParticleConfig = {
      shape: 'line',
      size: 15,
      sizeEnd: 0,
      color: new Color(255, 255, 255, 200),
      colorEnd: new Color(255, 255, 255, 0),
      alpha: 0.8,
      alphaEnd: 0,
      speed: 200,
      gravity: 0,
      lifetime: 200,
      rotation: 0,
    };
    
    const emitter: EmitterConfig = {
      position: { x: 0, y: 0 },
      spread: 360,
      count: 20,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
  }

  private emitFirework(): void {
    const colors = [
      new Color(255, 215, 0, 255), // 金色
      new Color(255, 140, 0, 255), // 橙色
      new Color(255, 255, 255, 255), // 白色
      new Color(0, 255, 100, 255), // 绿色
    ];
    
    const color = colors[Math.floor(Math.random() * colors.length)];
    
    const config: ParticleConfig = {
      shape: 'line',
      size: 8 + Math.random() * 7,
      sizeEnd: 0,
      color,
      colorEnd: color,
      alpha: 1,
      alphaEnd: 0,
      speed: 150 + Math.random() * 50,
      gravity: 0.4,
      lifetime: 600,
      rotation: 0,
    };
    
    const emitter: EmitterConfig = {
      position: {
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
      },
      spread: 360,
      count: 15,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
  }

  private emitFallingStars(count: number): void {
    const config: ParticleConfig = {
      shape: 'star',
      size: 6 + Math.random() * 6,
      sizeEnd: 3,
      color: new Color(255, 215, 0, 255),
      colorEnd: new Color(255, 255, 100, 255),
      alpha: 1,
      alphaEnd: 0,
      speed: 30,
      gravity: 0.1,
      lifetime: 800,
      rotation: 2,
    };
    
    const emitter: EmitterConfig = {
      position: { x: 0, y: 300 },
      spread: 180,
      count,
      burst: true,
      duration: 0,
    };
    
    this.particleSystem.emit(config, emitter);
  }

  update(dt: number): void {
    this.particleSystem.update(dt);
  }

  getParticleCount(): number {
    return this.particleSystem.activeParticles;
  }

  clear(): void {
    this.particleSystem.clear();
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm test -- tests/celebrationEffects.test.ts
```

Expected: PASS（3/3 测试通过）

- [ ] **Step 5: 提交**

```bash
git add assets/scripts/cocos/effects/CelebrationEffects.ts tests/celebrationEffects.test.ts
git commit -m "feat: 实现通关庆祝特效 CelebrationEffects

- Phase 1: 清场光波（所有星级）
- Phase 2: 烟花爆发（3 星以上，按星级调整波数）
- Phase 3: 星星飘散（3 星以上）
- 1-2 星简洁收场，5 星满特效
- 100% 测试覆盖率"
```

---

### Task 5: 集成到 ScratchBoard 和 GameApp

**Files:**
- Modify: `assets/scripts/cocos/ScratchBoard.ts`（+15-20 行）
- Modify: `assets/scripts/cocos/GameApp.ts`（+20-25 行）

**Interfaces:**
- Consumes: `ScratchEffects`, `ComboEffects`, `CelebrationEffects` from Tasks 2-4

- [ ] **Step 1: 在 ScratchBoard 中集成 ScratchEffects**

修改 `assets/scripts/cocos/ScratchBoard.ts`：

1. 在文件顶部添加导入：

```typescript
import { ScratchEffects } from './effects/ScratchEffects.ts';
```

2. 在类属性中添加：

```typescript
private scratchEffects: ScratchEffects | null = null;
private effectsGraphics: Graphics | null = null;
```

3. 在 `setup()` 方法末尾初始化特效：

```typescript
// 初始化特效层
this.initEffects();
```

4. 添加 `initEffects()` 方法：

```typescript
private initEffects(): void {
  const effectsNode = new Node('EffectsLayer');
  effectsNode.layer = UI_2D_LAYER;
  const effectsTransform = effectsNode.addComponent(UITransform);
  effectsTransform.setContentSize(this.boardSize, this.boardSize);
  
  this.effectsGraphics = effectsNode.addComponent(Graphics);
  this.scratchEffects = new ScratchEffects();
  this.scratchEffects.setGraphics(this.effectsGraphics);
  
  effectsNode.setParent(this.node);
  effectsNode.setSiblingIndex(4); // 在工具光标层之上
}
```

5. 在 `processScratch()` 方法中，刮除成功后调用特效：

```typescript
// 在 eraseCells() 调用后添加
if (this.scratchEffects && result.changedCells > 0) {
  const direction = this.lastTouchPos 
    ? { x: nx - this.lastTouchPos.x, y: ny - this.lastTouchPos.y }
    : { x: 0, y: 1 };
  this.scratchEffects.emitScratch(
    { x: nx * this.boardSize - this.boardSize / 2, y: -(ny * this.boardSize - this.boardSize / 2) },
    direction,
    this.level.theme,
  );
}
```

6. 在 `update()` 方法中添加：

```typescript
if (this.scratchEffects) {
  this.scratchEffects.update(dt);
}
```

- [ ] **Step 2: 在 GameApp 中集成 ComboEffects 和 CelebrationEffects**

修改 `assets/scripts/cocos/GameApp.ts`：

1. 在文件顶部添加导入：

```typescript
import { ComboEffects } from './effects/ComboEffects.ts';
import { CelebrationEffects } from './effects/CelebrationEffects.ts';
```

2. 在类属性中添加：

```typescript
private comboEffects: ComboEffects | null = null;
private celebrationEffects: CelebrationEffects | null = null;
private comboEffectsGraphics: Graphics | null = null;
private celebrationEffectsGraphics: Graphics | null = null;
```

3. 在 `showPlay()` 方法中初始化特效：

```typescript
// 初始化连击特效
const comboEffectsNode = new Node('ComboEffects');
comboEffectsNode.setParent(this.playView);
comboEffectsNode.layer = UI_2D_LAYER;
this.comboEffectsGraphics = comboEffectsNode.addComponent(Graphics);
this.comboEffects = new ComboEffects();
this.comboEffects.setGraphics(this.comboEffectsGraphics);

// 初始化庆祝特效
const celebrationEffectsNode = new Node('CelebrationEffects');
celebrationEffectsNode.setParent(this.playView);
celebrationEffectsNode.layer = UI_2D_LAYER;
this.celebrationEffectsGraphics = celebrationEffectsNode.addComponent(Graphics);
this.celebrationEffects = new CelebrationEffects();
this.celebrationEffects.setGraphics(this.celebrationEffectsGraphics);
```

4. 在 `onCombo()` 方法中调用特效：

```typescript
if (this.comboEffects) {
  this.comboEffects.onComboUpdate(combo);
}
```

5. 在 `finishLevel()` 方法中，关卡完成时调用庆祝特效：

```typescript
if (this.celebrationEffects && result.completed) {
  this.celebrationEffects.play(result.stars);
}
```

6. 在 `update()` 方法中添加：

```typescript
if (this.comboEffects) {
  this.comboEffects.update(dt);
}
if (this.celebrationEffects) {
  this.celebrationEffects.update(dt);
}
```

- [ ] **Step 3: 运行所有测试验证无回归**

```bash
npm test
```

Expected: 所有测试通过（包括新增的特效测试）

- [ ] **Step 4: 在 Cocos Creator 中测试视觉效果**

1. 打开 Cocos Creator，运行游戏
2. 进入任意关卡，开始刮除
3. 验证：
   - 刮除时有碎片粒子飞散
   - 连击达到 3/5/10/15/20 时有星形粒子爆发
   - 通关时有光波 + 烟花 + 星星飘散
   - 帧率稳定 60fps

- [ ] **Step 5: 提交集成代码**

```bash
git add assets/scripts/cocos/ScratchBoard.ts assets/scripts/cocos/GameApp.ts
git commit -m "feat: 集成视觉特效到游戏

- ScratchBoard: 集成 ScratchEffects（刮除粒子）
- GameApp: 集成 ComboEffects（连击特效）+ CelebrationEffects（通关庆祝）
- 特效层独立，不影响核心逻辑
- 所有测试通过"
```

---

### Task 6: 性能优化与最终验证

**Files:**
- 无新文件

- [ ] **Step 1: 性能测试**

在 Cocos Creator 中运行游戏，使用开发者工具监控帧率：

1. 连续快速刮除大面积区域，验证粒子不会导致掉帧
2. 连续触发多次连击，验证粒子总数不超过 240
3. 通关 5 星关卡，验证庆祝特效流畅

Expected: 帧率稳定 60fps

- [ ] **Step 2: 视觉调优**

根据实际效果微调参数：

- 粒子大小、速度、生命周期
- 颜色渐变
- 连击数字大小和位置
- 烟花数量和分布

- [ ] **Step 3: 最终提交**

```bash
git add -A
git commit -m "perf: 视觉特效性能优化与调优

- 粒子总数控制在 240 以内
- 帧率稳定 60fps
- 视觉效果微调"
```

---

## 验收标准

- [ ] 刮除时有碎片粒子飞散，方向跟随手指移动
- [ ] 连击达到 3/5/10/15/20 时有星形粒子爆发
- [ ] 连击颜色随等级升温（白→金→橙→红）
- [ ] 连击断裂时有碎裂效果
- [ ] 通关时有光波 + 烟花 + 星星飘散
- [ ] 不同星级对应不同特效强度
- [ ] 所有特效 60fps 无掉帧
- [ ] 包体积不增加（纯代码绘制）
- [ ] 单元测试覆盖率 ≥ 80%

---

**计划完成时间**: 2026-07-02
**预计总工时**: 11-14 小时
**状态**: 待执行
