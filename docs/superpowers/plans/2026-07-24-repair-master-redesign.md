# Repair Master 重新设计实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 Repair Master 从单纯的"刮污渍小游戏"重构为"故事驱动的治愈系修复体验"，引入轻量叙事、工具伙伴成长、收藏图鉴升级、每日委托板、四维评分系统。

**Architecture:** Domain/Presentation 分层保持不变。新增 Domain 纯逻辑模块 `narrative.ts`、`companion.ts`、`dailyBoard.ts`、`scoringV2.ts`。GameApp 仅作生命周期与 UI 组装，核心系统通过 GameFlowController 解耦。所有数据驱动，资源存 JSON 热更。

**Tech Stack:** Cocos Creator 3.8 LTS + TypeScript 5.3 + Node 22 内置测试框架。无外部 npm 依赖。微信小游戏 4MB 首包限制。

## Global Constraints

- **TypeScript strict mode** (`tsconfig.json`: `strict: true`, `moduleResolution: "Bundler"`)
- **无外部 npm 依赖** — 仅使用 Cocos Creator 内置 API
- **不可变数据模式** — 所有 Domain 类型 `readonly`
- **Export 路径必须带 `.ts` 后缀** (如 `from '../config/levels.ts'`)
- **文件 ≤ 500 行**，单函数 ≤ 50 行，嵌套 ≤ 4 层
- **测试覆盖率 ≥ 80%** — 使用 `npm test` (Node `--test`)
- **设计分辨率 720×1280**，暖色系 DESIGN.md 规范
- **首包 ≤ 4MB** — 纹理 ASTC_6x6，音频 OGG 低码率

---

### Task 1: 重构 GameApp — 拆分 GameFlowController

**Files:**
- Create: `assets/scripts/cocos/GameFlowController.ts`
- Modify: `assets/scripts/cocos/GameApp.ts` (大幅删减)
- Test: `tests/gameFlowController.test.ts`

**Interfaces:**
- Consumes: 现有 `GameState` 枚举、场景加载回调
- Produces: `GameFlowController` 类，暴露 `changeState(newState: GameState): void`、`getState(): GameState`、`onStateChange: (cb: (s: GameState) => void) => void`

- [ ] **Step 1: Write the failing test**

```typescript
// tests/gameFlowController.test.ts
import { describe, it, assert } from 'node:test';
import { GameFlowController, GameState } from '../assets/scripts/cocos/GameFlowController.ts';

describe('GameFlowController', () => {
  it('initial state is Loading', () => {
    const ctrl = new GameFlowController();
    assert.strictEqual(ctrl.getState(), GameState.Loading);
  });

  it('can transition to Menu', () => {
    const ctrl = new GameFlowController();
    ctrl.changeState(GameState.Menu);
    assert.strictEqual(ctrl.getState(), GameState.Menu);
  });

  it('notifies subscribers on state change', () => {
    const ctrl = new GameFlowController();
    let received: GameState | null = null;
    ctrl.onStateChange(s => { received = s; });
    ctrl.changeState(GameState.Playing);
    assert.strictEqual(received, GameState.Playing);
  });

  it('rejects invalid transitions', () => {
    const ctrl = new GameFlowController();
    // Loading -> Menu -> Playing -> Paused -> Result -> Menu
    ctrl.changeState(GameState.Menu);
    ctrl.changeState(GameState.Playing);
    // 从 Playing 不能直接跳到 Result (需通过完成逻辑)
    // 这里只测试状态机本身允许的转换
    ctrl.changeState(GameState.Paused);
    assert.strictEqual(ctrl.getState(), GameState.Paused);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/gameFlowController.test.ts`
Expected: FAIL - `GameFlowController` not found

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/cocos/GameFlowController.ts
import { _decorator, Component, Node } from 'cc';
const { ccclass } = _decorator;

export enum GameState {
  Loading = 'Loading',
  Menu = 'Menu',
  Playing = 'Playing',
  Paused = 'Paused',
  Result = 'Result',
  Collection = 'Collection',
  Settings = 'Settings',
}

@ccclass('GameFlowController')
export class GameFlowController extends Component {
  private _state: GameState = GameState.Loading;
  private _listeners: ((state: GameState) => void)[] = [];

  getState(): GameState {
    return this._state;
  }

  changeState(newState: GameState): void {
    if (this._state === newState) return;
    this._state = newState;
    this._listeners.forEach(cb => cb(newState));
  }

  onStateChange(listener: (state: GameState) => void): () => void {
    this._listeners.push(listener);
    return () => {
      const idx = this._listeners.indexOf(listener);
      if (idx >= 0) this._listeners.splice(idx, 1);
    };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/gameFlowController.test.ts`
Expected: PASS

- [ ] **Step 5: Move existing GameApp state logic to GameFlowController**

Edit `assets/scripts/cocos/GameApp.ts`:
- 删除 `private _state: GameState` 等状态字段
- 删除 `changeState()`、`getState()` 方法
- 注入 `GameFlowController` 实例：`private flowCtrl: GameFlowController;`
- 在 `onLoad()` 中获取：`this.flowCtrl = this.getComponent(GameFlowController)!;`
- 所有 `this.changeState(x)` 改为 `this.flowCtrl.changeState(x)`
- 所有 `this._state` 读取改为 `this.flowCtrl.getState()`
- 保留 UI 构建、输入处理、游戏逻辑协调职责

- [ ] **Step 6: Run all tests to verify no regression**

Run: `npm test`
Expected: 145 tests PASS

- [ ] **Step 7: Commit**

```bash
git add assets/scripts/cocos/GameFlowController.ts assets/scripts/cocos/GameApp.ts tests/gameFlowController.test.ts
git commit -m "refactor: extract GameFlowController from GameApp, state machine decoupled"
```

---

### Task 2: 新增 Domain 纯逻辑文件 — narrative.ts、companion.ts、dailyBoard.ts、scoringV2.ts

**Files:**
- Create: `assets/scripts/domain/narrative.ts`
- Create: `assets/scripts/domain/companion.ts`
- Create: `assets/scripts/domain/dailyBoard.ts`
- Create: `assets/scripts/domain/scoringV2.ts`
- Test: `tests/narrative.test.ts`, `tests/companion.test.ts`, `tests/dailyBoard.test.ts`, `tests/scoringV2.test.ts`

**Interfaces:**
- Consumes: `LevelConfig` (from `types.ts`)、`ProgressData` (from `types.ts`)
- Produces: 四个核心类/函数，供 GameApp/上层调用

---

#### 2.1 narrative.ts

- [ ] **Step 1: Write failing tests**

```typescript
// tests/narrative.test.ts
import { describe, it, assert } from 'node:test';
import { NarrativeEngine, StoryBeat, StoryTrigger, StoryContent } from '../assets/scripts/domain/narrative.ts';

describe('NarrativeEngine', () => {
  const mockBeats: StoryBeat[] = [
    { id: 'lv1_intro', trigger: { type: 'level_start', levelId: 1 }, content: { character: 'narrator', text: '开始故事' } },
    { id: 'lv1_mid_30', trigger: { type: 'coverage_reach', levelId: 1, percent: 30 }, content: { character: 'tool_scraper', text: '30%了' } },
    { id: 'lv1_outro', trigger: { type: 'level_complete', levelId: 1, stars: 3 }, content: { character: 'narrator', text: '结束' } },
  ];

  it('returns intro beat on level_start', () => {
    const engine = new NarrativeEngine(mockBeats);
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.strictEqual(beats.length, 1);
    assert.strictEqual(beats[0].id, 'lv1_intro');
  });

  it('returns mid beat when coverage reaches threshold', () => {
    const engine = new NarrativeEngine(mockBeats);
    const beats = engine.getTriggeredBeats({ type: 'coverage_reach', levelId: 1, percent: 30 });
    assert.strictEqual(beats.length, 1);
    assert.strictEqual(beats[0].id, 'lv1_mid_30');
  });

  it('does not repeat already seen beats', () => {
    const engine = new NarrativeEngine(mockBeats);
    engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }); // 第一次
    const beats = engine.getTriggeredBeats({ type: 'level_start', levelId: 1 }); // 第二次
    assert.strictEqual(beats.length, 0);
  });

  it('marks beats as seen after retrieval', () => {
    const engine = new NarrativeEngine(mockBeats);
    engine.getTriggeredBeats({ type: 'level_start', levelId: 1 });
    assert.deepStrictEqual(engine.getSeenBeatIds(), ['lv1_intro']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/narrative.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/domain/narrative.ts
import type { LevelConfig } from './types.ts';

export interface StoryContent {
  readonly character: 'narrator' | 'tool_scraper' | 'tool_brush' | 'tool_sponge' | 'tool_roller' | 'client';
  readonly text: string;
  readonly portrait?: string;
  readonly voiceLine?: string;
}

export interface StoryReward {
  readonly type: 'coin' | 'collection' | 'tool_skin' | 'bgm' | 'dialogue';
  readonly id: string;
  readonly amount?: number;
}

export type StoryTrigger =
  | { readonly type: 'level_start'; readonly levelId: number }
  | { readonly type: 'coverage_reach'; readonly levelId: number; readonly percent: number }
  | { readonly type: 'level_complete'; readonly levelId: number; readonly stars: number }
  | { readonly type: 'tool_unlock'; readonly toolId: string; readonly stars: number }
  | { readonly type: 'collection_unlock'; readonly collectionId: string };

export interface StoryBeat {
  readonly id: string;
  readonly trigger: StoryTrigger;
  readonly content: StoryContent;
  readonly rewards?: readonly StoryReward[];
}

export class NarrativeEngine {
  private readonly beatsByTrigger: Map<string, StoryBeat[]>;
  private readonly seenBeats: Set<string> = new Set();

  constructor(allBeats: readonly StoryBeat[]) {
    this.beatsByTrigger = new Map();
    for (const beat of allBeats) {
      const key = this.triggerToKey(beat.trigger);
      const arr = this.beatsByTrigger.get(key) ?? [];
      arr.push(beat);
      this.beatsByTrigger.set(key, arr);
    }
  }

  private triggerToKey(trigger: StoryTrigger): string {
    switch (trigger.type) {
      case 'level_start': return `level_start:${trigger.levelId}`;
      case 'coverage_reach': return `coverage_reach:${trigger.levelId}:${trigger.percent}`;
      case 'level_complete': return `level_complete:${trigger.levelId}`;
      case 'tool_unlock': return `tool_unlock:${trigger.toolId}`;
      case 'collection_unlock': return `collection_unlock:${trigger.collectionId}`;
    }
  }

  getTriggeredBeats(trigger: StoryTrigger): readonly StoryBeat[] {
    const key = this.triggerToKey(trigger);
    const beats = this.beatsByTrigger.get(key) ?? [];
    return beats.filter(b => !this.seenBeats.has(b.id));
  }

  markBeatsSeen(beats: readonly StoryBeat[]): void {
    for (const b of beats) this.seenBeats.add(b.id);
  }

  getSeenBeatIds(): readonly string[] {
    return [...this.seenBeats];
  }

  restoreSeenBeats(ids: readonly string[]): void {
    this.seenBeats.clear();
    for (const id of ids) this.seenBeats.add(id);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/narrative.test.ts`
Expected: PASS

---

#### 2.2 companion.ts

- [ ] **Step 1: Write failing tests**

```typescript
// tests/companion.test.ts
import { describe, it, assert } from 'node:test';
import { ToolCompanion, CompanionConfig, CompanionSkillType } from '../assets/scripts/domain/companion.ts';

describe('ToolCompanion', () => {
  const config: CompanionConfig = {
    toolId: 'scraper',
    name: '小锋',
    unlockStars: 0,
    skill: { type: 'precision', params: { interval: 10 } },
    maxLevel: 10,
  };

  it('starts at level 1 with 0 exp', () => {
    const c = new ToolCompanion(config);
    assert.strictEqual(c.getLevel(), 1);
    assert.strictEqual(c.getExp(), 0);
  });

  it('gains exp and levels up', () => {
    const c = new ToolCompanion(config);
    c.addExp(100); // 假设 100 exp 升一级
    assert.strictEqual(c.getLevel(), 2);
  });

  it('precision skill triggers every N strokes', () => {
    const c = new ToolCompanion(config);
    for (let i = 0; i < 9; i++) c.recordStroke(true);
    assert.strictEqual(c.checkSkillTrigger(), false);
    c.recordStroke(true); // 第 10 次
    assert.strictEqual(c.checkSkillTrigger(), true); // 触发精准打击
    c.recordStroke(true); // 第 11 次，计数重置
    assert.strictEqual(c.checkSkillTrigger(), false);
  });

  it('favorability increases daily', () => {
    const c = new ToolCompanion(config);
    c.addDailyFavorability();
    assert.strictEqual(c.getFavorability(), 1);
    // 100 好感度解锁皮肤
    for (let i = 0; i < 99; i++) c.addDailyFavorability();
    assert.strictEqual(c.canUnlockExclusiveSkin(), true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/companion.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/domain/companion.ts
export type CompanionSkillType = 'precision' | 'buffer' | 'spread' | 'steamroll';

export interface SkillParams {
  readonly interval?: number;       // precision: 每 N 次触发
  readonly chargesPerGame?: number; // buffer: 每局充能次数
  readonly comboThreshold?: number; // spread: 连击阈值
  readonly spreadBonus?: number;    // spread: 范围加成倍率
  readonly cooldownSeconds?: number; // steamroll: CD
  readonly clearPercent?: number;   // steamroll: 清理百分比
}

export interface CompanionConfig {
  readonly toolId: string;
  readonly name: string;
  readonly unlockStars: number;
  readonly skill: { readonly type: CompanionSkillType; readonly params: SkillParams };
  readonly maxLevel: number;
  readonly expPerLevel: number; // 基础经验需求
}

export interface CompanionProgress {
  readonly level: number;
  readonly exp: number;
  readonly favorability: number;
  readonly strokeCount: number; // 用于 precision 计数
  readonly lastFavorabilityDate: string; // YYYY-MM-DD
}

export class ToolCompanion {
  private progress: CompanionProgress;

  constructor(
    private readonly config: CompanionConfig,
    initialProgress?: Partial<CompanionProgress>
  ) {
    this.progress = {
      level: 1,
      exp: 0,
      favorability: 0,
      strokeCount: 0,
      lastFavorabilityDate: '',
      ...initialProgress,
    };
  }

  getConfig(): CompanionConfig { return this.config; }
  getProgress(): CompanionProgress { return { ...this.progress }; }
  getLevel(): number { return this.progress.level; }
  getExp(): number { return this.progress.exp; }
  getFavorability(): number { return this.progress.favorability; }

  addExp(amount: number): void {
    this.progress.exp += amount;
    while (this.progress.level < this.config.maxLevel &&
           this.progress.exp >= this.getExpForLevel(this.progress.level + 1)) {
      this.progress.level++;
    }
  }

  private getExpForLevel(level: number): number {
    return this.config.expPerLevel * level * (level - 1) / 2; // 三角数增长
  }

  recordStroke(hitTarget: boolean): void {
    if (hitTarget) this.progress.strokeCount++;
  }

  checkSkillTrigger(): boolean {
    const { type, params } = this.config.skill;
    switch (type) {
      case 'precision': {
        const interval = params.interval ?? 10;
        if (this.progress.strokeCount % interval === 0 && this.progress.strokeCount > 0) {
          return true;
        }
        return false;
      }
      case 'buffer':
      case 'spread':
      case 'steamroll':
        // 这些由外部逻辑触发（buffer 在 hitForbidden 时、spread 在 combo 达标时、steamroll 在按钮点击时）
        return false;
    }
  }

  consumeBufferCharge(): boolean {
    if (this.config.skill.type !== 'buffer') return false;
    // 实际消耗逻辑在 GameApp 中结合 ZoneHitEvent 处理
    return true;
  }

  checkSpreadTrigger(combo: number): boolean {
    if (this.config.skill.type !== 'spread') return false;
    const threshold = this.config.skill.params.comboThreshold ?? 5;
    return combo >= threshold;
  }

  getSpreadBonus(): number {
    if (this.config.skill.type !== 'spread') return 1;
    return this.config.skill.params.spreadBonus ?? 1.3;
  }

  canUseSteamroll(): boolean {
    if (this.config.skill.type !== 'steamroll') return false;
    // CD 检查在 GameApp 层做
    return true;
  }

  getSteamrollClearPercent(): number {
    if (this.config.skill.type !== 'steamroll') return 0;
    return this.config.skill.params.clearPercent ?? 0.15;
  }

  addDailyFavorability(): void {
    const today = new Date().toISOString().slice(0, 10);
    if (this.progress.lastFavorabilityDate !== today) {
      this.progress.favorability = Math.min(100, this.progress.favorability + 1);
      this.progress.lastFavorabilityDate = today;
    }
  }

  canUnlockExclusiveSkin(): boolean {
    return this.progress.favorability >= 100;
  }

  // 用于存档恢复
  setProgress(p: CompanionProgress): void {
    this.progress = { ...p };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/companion.test.ts`
Expected: PASS

---

#### 2.3 dailyBoard.ts

- [ ] **Step 1: Write failing tests**

```typescript
// tests/dailyBoard.test.ts
import { describe, it, assert } from 'node:test';
import { DailyBoard, CommissionTemplate, CommissionVariant } from '../assets/scripts/domain/dailyBoard.ts';

describe('DailyBoard', () => {
  const templates: CommissionTemplate[] = [
    { id: 'normal_1', type: 'normal', weight: 50, baseLevelId: 1, defaultRewards: { coins: 50, companionExp: 10 } },
    { id: 'timed_1', type: 'timed', weight: 25, baseLevelId: 2, defaultRewards: { coins: 100, companionExp: 20 } },
    { id: 'restricted_1', type: 'restricted', weight: 15, baseLevelId: 3, defaultRewards: { coins: 150, companionExp: 30 } },
    { id: 'tool_specific_1', type: 'tool_specific', weight: 10, baseLevelId: 4, defaultRewards: { coins: 200, companionExp: 40 } },
  ];

  it('generates 3 commissions per day', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    assert.strictEqual(commissions.length, 3);
  });

  it('same date returns same commissions', () => {
    const board = new DailyBoard(templates);
    const c1 = board.generateCommissions('2026-07-24');
    const c2 = board.generateCommissions('2026-07-24');
    assert.strictEqual(c1[0].id, c2[0].id);
    assert.strictEqual(c1[1].id, c2[1].id);
    assert.strictEqual(c1[2].id, c2[2].id);
  });

  it('different dates generate different commissions', () => {
    const board = new DailyBoard(templates);
    const c1 = board.generateCommissions('2026-07-24');
    const c2 = board.generateCommissions('2026-07-25');
    const ids1 = c1.map(x => x.id).sort();
    const ids2 = c2.map(x => x.id).sort();
    // 概率上不相同，至少允许不同
    assert.ok(!(ids1[0] === ids2[0] && ids1[1] === ids2[1] && ids1[2] === ids2[2]));
  });

  it('commission has correct variant overrides', () => {
    const board = new DailyBoard(templates);
    const commissions = board.generateCommissions('2026-07-24');
    for (const c of commissions) {
      assert.ok(c.variant !== undefined);
      if (c.template.type === 'timed') assert.ok(c.variant.timeLimit !== undefined);
      if (c.template.type === 'restricted') assert.ok(c.variant.forbiddenMistakes === 0);
      if (c.template.type === 'tool_specific') assert.ok(c.variant.forcedToolId !== undefined);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/dailyBoard.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/domain/dailyBoard.ts
export type CommissionType = 'normal' | 'timed' | 'restricted' | 'tool_specific';

export interface CommissionRewards {
  readonly coins: number;
  readonly companionExp: number;
  readonly fragmentId?: string; // 收藏碎片
}

export interface CommissionTemplate {
  readonly id: string;
  readonly type: CommissionType;
  readonly weight: number; // 权重，总和建议 100
  readonly baseLevelId: number;
  readonly defaultRewards: CommissionRewards;
  readonly variantOverrides?: CommissionVariant;
}

export interface CommissionVariant {
  readonly targetCoverage?: number;
  readonly timeLimit?: number; // 秒
  readonly forbiddenMistakes?: number;
  readonly forcedToolId?: string;
  readonly zoneOverrides?: readonly { readonly zoneId: string; readonly type: string }[];
}

export interface DailyCommission {
  readonly id: string; // commission_YYYYMMDD_N
  readonly date: string; // YYYY-MM-DD
  readonly template: CommissionTemplate;
  readonly variant: CommissionVariant;
  readonly rewards: CommissionRewards;
  completed: boolean;
  claimed: boolean;
}

export class DailyBoard {
  constructor(private readonly templates: readonly CommissionTemplate[]) {}

  generateCommissions(date: string): DailyCommission[] {
    // 确定性随机：基于日期的种子
    const seed = this.dateToSeed(date);
    const rng = this.mulberry32(seed);
    const result: DailyCommission[] = [];

    for (let i = 0; i < 3; i++) {
      const template = this.weightedRandom(this.templates, rng);
      const variant = this.generateVariant(template, rng, i);
      const commission: DailyCommission = {
        id: `commission_${date.replace(/-/g, '')}_${i}`,
        date,
        template,
        variant,
        rewards: template.defaultRewards,
        completed: false,
        claimed: false,
      };
      result.push(commission);
    }
    return result;
  }

  private dateToSeed(date: string): number {
    // YYYY-MM-DD -> 数字种子
    const parts = date.split('-').map(Number);
    return parts[0] * 10000 + parts[1] * 100 + parts[2];
  }

  private mulberry32(seed: number): () => number {
    let t = seed += 0x6D2B79F5;
    return () => {
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private weightedRandom<T extends { weight: number }>(items: readonly T[], rng: () => number): T {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let random = rng() * totalWeight;
    for (const item of items) {
      random -= item.weight;
      if (random <= 0) return item;
    }
    return items[items.length - 1];
  }

  private generateVariant(template: CommissionTemplate, rng: () => number, index: number): CommissionVariant {
    const base = template.variantOverrides ?? {};
    const variant: CommissionVariant = { ...base };

    switch (template.type) {
      case 'timed':
        variant.timeLimit ??= 180; // 3 分钟默认
        break;
      case 'restricted':
        variant.forbiddenMistakes ??= 0;
        break;
      case 'tool_specific':
        // 强制工具：根据 baseLevelId 的 allowedTools 选第一个
        // 实际工具 ID 需要从 LevelConfig 获取，这里留空由上层填充
        variant.forcedToolId ??= '';
        break;
    }
    return variant;
  }

  // 用于存档恢复
  restoreCommissions(commissions: DailyCommission[]): DailyCommission[] {
    return commissions.map(c => ({ ...c }));
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/dailyBoard.test.ts`
Expected: PASS

---

#### 2.4 scoringV2.ts

- [ ] **Step 1: Write failing tests**

```typescript
// tests/scoringV2.test.ts
import { describe, it, assert } from 'node:test';
import { scoreLevelV2, ScoreBreakdown } from '../assets/scripts/domain/scoringV2.ts';
import { createMockLevelConfig } from './testUtils.ts'; // 需自行创建或内联

describe('ScoringV2', () => {
  const level = createMockLevelConfig({
    id: 'test_1',
    chapter: 1,
    targetCoverage: 0.7,
    timeLimitSeconds: 120,
    maxMistakesForFiveStars: 3,
  });

  it('gives 1 star for just completing', () => {
    const result = scoreLevelV2({
      level,
      coverage: 0.7,
      elapsedSeconds: 119,
      mistakes: 5,
      longestCombo: 0,
    });
    assert.strictEqual(result.stars, 1);
    assert.strictEqual(result.completed, true);
  });

  it('gives 2 stars for decent completion', () => {
    const result = scoreLevelV2({
      level,
      coverage: 0.75,
      elapsedSeconds: 100,
      mistakes: 3,
      longestCombo: 2,
    });
    assert.strictEqual(result.stars, 2);
  });

  it('gives 3 stars when time/mistake/combo any one meets threshold', () => {
    // 时间达标
    const r1 = scoreLevelV2({ level, coverage: 0.7, elapsedSeconds: 80, mistakes: 10, longestCombo: 0 });
    assert.strictEqual(r1.stars, 3);
    // 失误达标
    const r2 = scoreLevelV2({ level, coverage: 0.7, elapsedSeconds: 119, mistakes: 2, longestCombo: 0 });
    assert.strictEqual(r2.stars, 3);
    // 连击达标
    const r3 = scoreLevelV2({ level, coverage: 0.7, elapsedSeconds: 119, mistakes: 10, longestCombo: 8 });
    assert.strictEqual(r3.stars, 3);
  });

  it('gives 4 stars for balanced excellence', () => {
    const result = scoreLevelV2({
      level,
      coverage: 0.8,
      elapsedSeconds: 70, // < 75% time
      mistakes: 1,
      longestCombo: 5,
    });
    assert.strictEqual(result.stars, 4);
  });

  it('gives 5 stars for near perfect', () => {
    const result = scoreLevelV2({
      level,
      coverage: 0.9,
      elapsedSeconds: 50, // < 60% time (chapter 1 easy mode uses 75%)
      mistakes: 0,
      longestCombo: 10,
    });
    assert.strictEqual(result.stars, 5);
  });

  it('perfection bonus requires no mistakes AND combo >= 10', () => {
    const r1 = scoreLevelV2({ level, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 10 });
    assert.ok(r1.breakdown.perfectionBonus === 20);
    const r2 = scoreLevelV2({ level, coverage: 0.9, elapsedSeconds: 50, mistakes: 1, longestCombo: 10 });
    assert.ok(r2.breakdown.perfectionBonus === 0);
    const r3 = scoreLevelV2({ level, coverage: 0.9, elapsedSeconds: 50, mistakes: 0, longestCombo: 9 });
    assert.ok(r3.breakdown.perfectionBonus === 0);
  });

  it('returns score breakdown with all 5 dimensions', () => {
    const result = scoreLevelV2({ level, coverage: 0.8, elapsedSeconds: 80, mistakes: 1, longestCombo: 8 });
    assert.ok('completion' in result.breakdown);
    assert.ok('timeEfficiency' in result.breakdown);
    assert.ok('mistakeControl' in result.breakdown);
    assert.ok('comboMastery' in result.breakdown);
    assert.ok('perfectionBonus' in result.breakdown);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/scoringV2.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/domain/scoringV2.ts
import type { LevelConfig } from './types.ts';

export interface ScoreInputV2 {
  readonly level: LevelConfig;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
}

export interface ScoreBreakdown {
  readonly completion: number;      // 0-100
  readonly timeEfficiency: number;  // 0-100
  readonly mistakeControl: number;  // 0-100
  readonly comboMastery: number;    // 0-100
  readonly perfectionBonus: number; // 0 or 20
}

export interface ScoreResultV2 {
  readonly levelId: string;
  readonly coverage: number;
  readonly elapsedSeconds: number;
  readonly mistakes: number;
  readonly longestCombo: number;
  readonly stars: number; // 1-5
  readonly completed: boolean;
  readonly breakdown: ScoreBreakdown;
  readonly totalScore: number; // 综合分，用于排行榜等
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(v: number, min: number, max: number): number {
  return clamp((v - min) / (max - min), 0, 1);
}

export function scoreLevelV2(input: ScoreInputV2): ScoreResultV2 {
  const { level, coverage, elapsedSeconds, mistakes, longestCombo } = input;
  const completed = coverage >= level.targetCoverage;

  if (!completed) {
    return {
      levelId: level.id,
      coverage,
      elapsedSeconds,
      mistakes,
      longestCombo,
      stars: 0,
      completed: false,
      breakdown: { completion: 0, timeEfficiency: 0, mistakeControl: 0, comboMastery: 0, perfectionBonus: 0 },
      totalScore: 0,
    };
  }

  // 基准参数
  const timeLimit = level.timeLimitSeconds;
  const maxMistakes = level.maxMistakesForFiveStars;
  const chapter = level.chapter ?? 1;
  const isEasyChapter = chapter <= 3; // 前 3 章放宽

  // 理论最大连击估算：目标区域格子数 / 工具半径大致比例
  // 简化：用关卡难度评级 * 2 作为理论最大连击
  const theoreticalMaxCombo = Math.max(10, (level.difficultyRating ?? 5) * 2);

  // ── 五维评分 ──────────────────────────────────────────────
  // 1. 完成度 (0-100)：覆盖率 / 目标覆盖率，上限 100
  const completion = Math.min(100, (coverage / level.targetCoverage) * 100);

  // 2. 时间效率 (0-100)：1 = 瞬间完成，0 = 超时
  // 易章：95% 时间得 100 分，60% 时间得 0 分
  // 普章：90% 时间得 100 分，60% 时间得 0 分
  const timeRatioThreshold = isEasyChapter ? 0.95 : 0.90;
  const timeEfficiency = clamp(100 * (1 - lerp(elapsedSeconds / timeLimit, timeRatioThreshold, 1.0)), 0, 100);

  // 3. 失误控制 (0-100)：0 失误=100，允许最大失误数=0
  // 易章：允许 maxMistakes * 2；普章：允许 maxMistakes * 2 + 2
  const mistakeAllowance = isEasyChapter
    ? maxMistakes * 2
    : maxMistakes * 2 + 2;
  const mistakeControl = mistakeAllowance > 0
    ? clamp(100 * (1 - mistakes / mistakeAllowance), 0, 100)
    : mistakes === 0 ? 100 : 0;

  // 4. 连击掌握 (0-100)：最长连击 / 理论最大连击
  const comboMastery = clamp((longestCombo / theoreticalMaxCombo) * 100, 0, 100);

  // 5. 完美奖励 (0 或 20)：零失误 + 连击 ≥ 10
  const perfectionBonus = (mistakes === 0 && longestCombo >= 10) ? 20 : 0;

  const breakdown: ScoreBreakdown = {
    completion,
    timeEfficiency,
    mistakeControl,
    comboMastery,
    perfectionBonus,
  };

  // ── 星级判定 ──────────────────────────────────────────────
  const totalScore = completion * 0.2 + timeEfficiency * 0.25 + mistakeControl * 0.25 + comboMastery * 0.2 + perfectionBonus;
  // 权重：完成度20% 时间25% 失误25% 连击20% 完美奖励额外

  let stars = 1;
  if (totalScore >= 40) stars = 2;   // 基本整洁
  if (totalScore >= 55) stars = 3;   // 高效/少失误/高连击 任一达标
  if (totalScore >= 70) stars = 4;   // 三维均衡优秀
  if (totalScore >= 85) stars = 5;   // 接近完美

  // 兜底：如果完成但极差，至少 1 星
  stars = clamp(stars, 1, 5);

  return {
    levelId: level.id,
    coverage,
    elapsedSeconds,
    mistakes,
    longestCombo,
    stars,
    completed: true,
    breakdown,
    totalScore,
  };
}

// 导出旧接口兼容层（可选）
export function scoreLevel(input: ScoreInputV2) {
  const r = scoreLevelV2(input);
  return {
    levelId: r.levelId,
    coverage: r.coverage,
    elapsedSeconds: r.elapsedSeconds,
    mistakes: r.mistakes,
    longestCombo: r.longestCombo,
    stars: r.stars,
    completed: r.completed,
    comboBonusScore: 0,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/scoringV2.test.ts`
Expected: PASS

---

#### 2.5 更新 types.ts 扩展 ProgressData

- [ ] **Step 1: Edit types.ts**

```typescript
// assets/scripts/domain/types.ts - 在 ProgressData interface 中添加
export interface ProgressData {
  // ... 现有字段保持不变
  readonly seenStoryBeats: readonly string[];
  readonly companionProgress: Record<string, CompanionProgress>; // key = toolId
  readonly dailyCommissions: readonly DailyCommission[];
  readonly lastCommissionRefresh: string; // YYYY-MM-DD
  readonly collectionCards: readonly string[]; // 已解锁卡片 ID
}
```

- [ ] **Step 2: Run all tests**

Run: `npm test`
Expected: 145+4=149 tests PASS

- [ ] **Step 3: Commit**

```bash
git add assets/scripts/domain/narrative.ts assets/scripts/domain/companion.ts assets/scripts/domain/dailyBoard.ts assets/scripts/domain/scoringV2.ts assets/scripts/domain/types.ts tests/narrative.test.ts tests/companion.test.ts tests/dailyBoard.test.ts tests/scoringV2.test.ts
git commit -m "feat: add Domain pure logic modules (narrative, companion, dailyBoard, scoringV2)"
```

---

### Task 3: 资源管线 — JSON 热更加载器

**Files:**
- Create: `assets/scripts/cocos/ResourceLoader.ts`
- Test: `tests/resourceLoader.test.ts`

**Interfaces:**
- Consumes: Cocos `resources.load`
- Produces: `ResourceLoader.loadJson<T>(path: string): Promise<T>`

- [ ] **Step 1: Write failing test**

```typescript
// tests/resourceLoader.test.ts
import { describe, it, assert, mock } from 'node:test';
import { ResourceLoader } from '../assets/scripts/cocos/ResourceLoader.ts';

// Mock cc.resources
const mockLoad = mock.fn((path: string, cb: (err: Error | null, data: any) => void) => {
  if (path === 'stories/1') cb(null, { json: { beats: [] } });
  else cb(new Error('Not found'), null);
});

describe('ResourceLoader', () => {
  it('loads JSON and parses', async () => {
    const loader = new ResourceLoader(mockLoad);
    const data = await loader.loadJson<{ beats: any[] }>('stories/1');
    assert.deepStrictEqual(data, { beats: [] });
  });

  it('rejects on error', async () => {
    const loader = new ResourceLoader(mockLoad);
    await assert.rejects(loader.loadJson('invalid'), /Not found/);
  });

  it('caches loaded resources', async () => {
    const loader = new ResourceLoader(mockLoad);
    await loader.loadJson('stories/1');
    await loader.loadJson('stories/1');
    assert.strictEqual(mockLoad.mock.callCount(), 1); // 只调用一次
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/resourceLoader.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```typescript
// assets/scripts/cocos/ResourceLoader.ts
import { resources, JsonAsset } from 'cc';

type LoadCallback<T> = (err: Error | null, asset: JsonAsset | null) => void;

export class ResourceLoader {
  private cache: Map<string, any> = new Map();
  private loading: Map<string, Promise<any>> = new Map();

  constructor(private readonly loader: (path: string, cb: LoadCallback<any>) => void = resources.load.bind(resources)) {}

  async loadJson<T>(path: string): Promise<T> {
    // 返回缓存
    if (this.cache.has(path)) return this.cache.get(path) as T;

    // 去重并发请求
    if (this.loading.has(path)) return this.loading.get(path)! as Promise<T>;

    const promise = new Promise<T>((resolve, reject) => {
      this.loader(path, (err, asset) => {
        if (err || !asset) {
          this.loading.delete(path);
          reject(err ?? new Error(`Resource not found: ${path}`));
          return;
        }
        const data = asset.json as T;
        this.cache.set(path, data);
        this.loading.delete(path);
        resolve(data);
      });
    });

    this.loading.set(path, promise);
    return promise;
  }

  clearCache(path?: string): void {
    if (path) this.cache.delete(path);
    else this.cache.clear();
  }
}

// 单例导出
export const resourceLoader = new ResourceLoader();
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/resourceLoader.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add assets/scripts/cocos/ResourceLoader.ts tests/resourceLoader.test.ts
git commit -m "feat: add ResourceLoader for JSON hot-reload"
```

---

### Task 4: 叙事系统集成 — NarrativeEngine + StoryBubble UI

**Files:**
- Create: `assets/scripts/cocos/StoryBubble.ts`
- Modify: `assets/scripts/cocos/GameApp.ts` (集成 NarrativeEngine)
- Test: `tests/storyBubble.test.ts` (可选，UI 测试难度大，可跳过)

**Interfaces:**
- Consumes: `NarrativeEngine`、`StoryBeat`、`ResourceLoader`
- Produces: `StoryBubble` 组件，`GameApp` 在关卡开始/覆盖率/通关时触发

- [ ] **Step 1: Create story data files for Lv1-Lv5**

```json
// assets/resources/stories/1.json
{
  "beats": [
    { "id": "lv1_intro", "trigger": { "type": "level_start", "levelId": 1 }, "content": { "character": "narrator", "text": "奶奶最爱在这做红烧肉，油烟十年积成了这层\"锦绣\"..." } },
    { "id": "lv1_mid_30", "trigger": { "type": "coverage_reach", "levelId": 1, "percent": 30 }, "content": { "character": "tool_scraper", "text": "*刮刀轻哼*：这油污顽固，得顺着纹路来，别急..." } },
    { "id": "lv1_mid_60", "trigger": { "type": "coverage_reach", "levelId": 1, "percent": 60 }, "content": { "character": "client", "text": "哎呀，这瓷砖底下藏着我画的小猫呢！轻点刮..." } },
    { "id": "lv1_outro", "trigger": { "type": "level_complete", "levelId": 1, "stars": 3 }, "content": { "character": "narrator", "text": "油污退去，记忆浮现。奶奶的红烧肉，又可以做给孙子吃了。" } }
  ]
}
```
(同理创建 2.json ~ 5.json，内容根据关卡主题调整文案)

- [ ] **Step 2: Create StoryBubble component**

```typescript
// assets/scripts/cocos/StoryBubble.ts
import { _decorator, Component, Node, Label, UITransform, v3, Tween, tween } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('StoryBubble')
export class StoryBubble extends Component {
  @property(Label) label: Label | null = null;
  @property(UITransform) bg: UITransform | null = null;

  private hideTimer: number = 0;

  show(text: string, duration: number = 4000): void {
    if (!this.label) return;
    this.label.string = text;
    this.node.active = true;
    this.node.setScale(v3(0.8, 0.8, 1));
    tween(this.node).to(0.2, { scale: v3(1, 1, 1) }, { easing: 'backOut' }).start();

    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), duration);
  }

  hide(): void {
    if (!this.node.active) return;
    tween(this.node).to(0.15, { scale: v3(0.8, 0.8, 1), opacity: 0 })
      .call(() => { this.node.active = false; this.node.opacity = 255; })
      .start();
  }

  onDestroy(): void {
    if (this.hideTimer) clearTimeout(this.hideTimer);
  }
}
```

- [ ] **Step 3: Integrate into GameApp**

In `GameApp.ts`:
- 添加 `private narrativeEngine: NarrativeEngine | null = null;`
- 添加 `private storyBubble: StoryBubble | null = null;`
- 在 `onLoad()` 初始化：创建 `StoryBubble` 节点挂载到 Canvas，加载 Lv1-Lv5 故事数据构建 `NarrativeEngine`
- 在 `startLevel(levelId)` 时：`this.triggerStory({ type: 'level_start', levelId })`
- 在刮除更新覆盖率时：检查 30%/60%/90% 阈值，触发 `coverage_reach`
- 在关卡完成时：触发 `level_complete`
- `triggerStory(trigger)` 方法：获取 beats → 依次显示（或只显示第一个）→ 标记 seen

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: 149+ tests PASS

- [ ] **Step 5: Manual verify in Cocos Creator**
- 打开 main.scene，运行 Lv1
- 观察：关卡开始出现气泡、30% 覆盖率出现气泡、通关出现气泡
- 二周目进入不重复显示

- [ ] **Step 6: Commit**

```bash
git add assets/resources/stories/1.json assets/resources/stories/2.json assets/resources/stories/3.json assets/resources/stories/4.json assets/resources/stories/5.json assets/scripts/cocos/StoryBubble.ts assets/scripts/cocos/GameApp.ts
git commit -m "feat: integrate NarrativeEngine + StoryBubble UI for Lv1-5"
```

---

### Task 5: 伙伴系统集成 — ToolCompanion + UI 升级

**Files:**
- Modify: `assets/scripts/config/tools.ts` (添加伙伴配置)
- Create: `assets/scripts/cocos/CompanionUI.ts` (工具栏头像/等级/技能按钮)
- Modify: `assets/scripts/cocos/GameApp.ts` (集成伙伴逻辑、技能触发)
- Test: `tests/companionUI.test.ts` (可选)

- [ ] **Step 1: Extend tools.ts with companion config**

```typescript
// assets/scripts/config/tools.ts - 在每个 toolConfig 中添加
export const toolConfigs: readonly ToolConfig[] = [
  {
    // ... 现有字段
    companion: {
      name: '小锋',
      unlockStars: 0,
      skill: { type: 'precision', params: { interval: 10 } },
      maxLevel: 10,
      expPerLevel: 100,
    },
  },
  {
    // 软毛刷
    companion: {
      name: '阿毛',
      unlockStars: 5,
      skill: { type: 'buffer', params: { chargesPerGame: 3 } },
      maxLevel: 10,
      expPerLevel: 150,
    },
  },
  {
    // 清洁海绵
    companion: {
      name: '泡泡',
      unlockStars: 12,
      skill: { type: 'spread', params: { comboThreshold: 5, spreadBonus: 1.3 } },
      maxLevel: 10,
      expPerLevel: 200,
    },
  },
  {
    // 修复滚筒
    companion: {
      name: '滚滚',
      unlockStars: 20,
      skill: { type: 'steamroll', params: { cooldownSeconds: 60, clearPercent: 0.15 } },
      maxLevel: 10,
      expPerLevel: 300,
    },
  },
];
```

- [ ] **Step 2: Create CompanionUI component**

```typescript
// assets/scripts/cocos/CompanionUI.ts
import { _decorator, Component, Node, Sprite, Label, Button, UITransform, v3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('CompanionUI')
export class CompanionUI extends Component {
  @property(Sprite) avatar: Sprite | null = null;
  @property(Label) levelLabel: Label | null = null;
  @property(Node) skillButton: Node | null = null; // 仅滚滚显示
  @property(Label) skillCdLabel: Label | null = null;

  private toolId: string = '';
  private companion: ToolCompanion | null = null;
  private cdTimer: number = 0;

  init(toolId: string, companion: ToolCompanion): void {
    this.toolId = toolId;
    this.companion = companion;
    this.refresh();
    if (companion.getConfig().skill.type === 'steamroll') {
      this.skillButton?.once('click', () => this.onSkillClick());
    }
  }

  refresh(): void {
    if (!this.companion) return;
    const p = this.companion.getProgress();
    this.levelLabel && (this.levelLabel.string = `Lv.${p.level}`);
    // avatar 可根据 toolId 设置不同 spriteFrame
  }

  onStroke(hitTarget: boolean): void {
    this.companion?.recordStroke(hitTarget);
    if (this.companion?.checkSkillTrigger()) {
      this.showSkillEffect('precision');
    }
  }

  onComboReach(combo: number): void {
    if (this.companion?.checkSpreadTrigger(combo)) {
      this.showSkillEffect('spread');
    }
  }

  onForbiddenHit(): boolean {
    // buffer 技能：返回 true 表示消耗了充能，不算失误
    return this.companion?.consumeBufferCharge() ?? false;
  }

  private onSkillClick(): void {
    if (!this.companion?.canUseSteamroll()) return;
    // 发射事件通知 GameApp 执行蒸汽冲刷
    this.node.emit('steamroll-request', this.toolId);
    this.startCd();
  }

  private startCd(): void {
    const cd = this.companion?.getConfig().skill.params.cooldownSeconds ?? 60;
    this.skillButton!.getComponent(Button)!.interactable = false;
    let remain = cd;
    this.cdTimer = setInterval(() => {
      remain--;
      this.skillCdLabel && (this.skillCdLabel.string = `${remain}s`);
      if (remain <= 0) {
        clearInterval(this.cdTimer);
        this.skillButton!.getComponent(Button)!.interactable = true;
        this.skillCdLabel && (this.skillCdLabel.string = '');
      }
    }, 1000);
  }

  private showSkillEffect(type: string): void {
    // 播放粒子/音效/语音提示
    this.node.emit('skill-triggered', { toolId: this.toolId, type });
  }

  onDestroy(): void {
    if (this.cdTimer) clearInterval(this.cdTimer);
  }
}
```

- [ ] **Step 3: Integrate into GameApp**

In `GameApp.ts`:
- 创建 `Map<string, ToolCompanion> companions`
- 从 `ProgressData.companionProgress` 恢复或新建
- 每个工具栏按钮挂载 `CompanionUI`，调用 `init(toolId, companion)`
- 监听 `steamroll-request` 事件：执行全屏清理 15% (调用 `ScratchBoard.clearArea(0.15)`)
- 监听 `skill-triggered`：播放对应特效/音效
- 刮除命中目标时：`companionUI.onStroke(true)`
- 刮除命中禁区时：`if (companionUI.onForbiddenHit()) return;` // 不计入失误
- 连击更新时：`companionUI.onComboReach(combo)`
- 关卡完成结算时：给使用过的工具加经验 `companion.addExp(area * 10 + stars * 50)`
- 每日登录/首次使用工具：`companion.addDailyFavorability()`

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: 149+ tests PASS

- [ ] **Step 5: Manual verify in Cocos Creator**
- 解锁软毛刷 → 出现"伙伴加入"提示（可后续补全动画）
- 使用滚滚 → 点击技能按钮 → 全屏清理 15% → CD 60s
- 使用小锋刮除 10 次 → 第 10 次触发精准特效
- 禁区误触时阿毛 buffer 生效

- [ ] **Step 6: Commit**

```bash
git add assets/scripts/config/tools.ts assets/scripts/cocos/CompanionUI.ts assets/scripts/cocos/GameApp.ts
git commit -m "feat: integrate ToolCompanion system with UI and skills"
```

---

### Task 6: 收藏图鉴 V2 — CollectionV2 数据 + UI

**Files:**
- Create: `assets/resources/collections/cards.json`
- Create: `assets/scripts/cocos/CollectionV2.ts` (数据管理)
- Modify: `assets/scripts/cocos/GameApp.ts` (图鉴 UI 重构)
- Test: `tests/collectionV2.test.ts`

- [ ] **Step 1: Create cards.json**

```json
// assets/resources/collections/cards.json
{
  "cards": [
    { "id": "card_lv1_recipe", "levelId": 1, "type": "recipe", "title": "奶奶的红烧肉", "description": "色泽红亮，酥而不烂", "backContent": "食材：五花肉500g、冰糖、生抽、老抽、料酒、姜葱...", "unlockCondition": "通关 Lv1", "rarity": "common", "tags": ["食谱", "奶奶", "红烧肉"] },
    { "id": "card_lv2_sketch", "levelId": 2, "type": "sketch", "title": "贴纸设计草稿", "description": "熊孩子的创意源泉", "backContent": "小猫、小狗、星星、爱心...每一张都画得认真。", "unlockCondition": "通关 Lv2", "rarity": "common", "tags": ["草稿", "贴纸", "熊孩子"] },
    ...
    { "id": "card_perfect_5", "levelId": 0, "type": "badge", "title": "完美主义者", "description": "无伤通关 5 关", "backContent": "一丝不苟，修复大师的标志。", "unlockCondition": "无伤通关 5 关", "rarity": "epic", "tags": ["勋章", "无伤"] },
    { "id": "card_all_5star", "levelId": 0, "type": "note", "title": "修复师手记·完结篇", "description": "全 5 星解锁", "backContent": "从入门到大师，见证每一次刮除的温柔。", "unlockCondition": "全关卡 5 星", "rarity": "legendary", "tags": ["手记", "完结"] }
  ]
}
```

- [ ] **Step 2: Create CollectionV2 manager**

```typescript
// assets/scripts/cocos/CollectionV2.ts
import { resourceLoader } from './ResourceLoader.ts';
import type { CollectionCard } from '../domain/types.ts';

export class CollectionV2 {
  private cards: CollectionCard[] = [];
  private unlocked: Set<string> = new Set();

  async init(unlockedIds: readonly string[]): Promise<void> {
    const data = await resourceLoader.loadJson<{ cards: CollectionCard[] }>('collections/cards');
    this.cards = data.cards;
    this.unlocked = new Set(unlockedIds);
  }

  getAllCards(): readonly CollectionCard[] {
    return this.cards;
  }

  getUnlockedCards(): readonly CollectionCard[] {
    return this.cards.filter(c => this.unlocked.has(c.id));
  }

  getCardById(id: string): CollectionCard | undefined {
    return this.cards.find(c => c.id === id);
  }

  unlockCard(id: string): boolean {
    if (this.unlocked.has(id)) return false;
    this.unlocked.add(id);
    return true;
  }

  isUnlocked(id: string): boolean {
    return this.unlocked.has(id);
  }

  getUnlockedIds(): readonly string[] {
    return [...this.unlocked];
  }

  // 检查解锁条件（由 GameApp 在合适时机调用）
  checkUnlocks(progress: ProgressData): string[] {
    const newlyUnlocked: string[] = [];
    for (const card of this.cards) {
      if (this.unlocked.has(card.id)) continue;
      if (this.evaluateCondition(card.unlockCondition, progress)) {
        this.unlocked.add(card.id);
        newlyUnlocked.push(card.id);
      }
    }
    return newlyUnlocked;
  }

  private evaluateCondition(condition: string, progress: ProgressData): boolean {
    // 简化：解析常见条件字符串
    if (condition.startsWith('通关 Lv')) {
      const levelId = parseInt(condition.match(/Lv(\d+)/)?.[1] ?? '0');
      return progress.highestStarsByLevel[`${levelId}`] ?? 0 > 0;
    }
    if (condition === 'Lv1 5星') {
      return (progress.highestStarsByLevel['1'] ?? 0) >= 5;
    }
    if (condition === '全关卡 5 星') {
      return Object.values(progress.highestStarsByLevel).every(s => s >= 5);
    }
    if (condition === '无伤通关 5 关') {
      // 需额外记录无伤关卡数，暂时返回 false
      return false;
    }
    if (condition.startsWith('好感度')) {
      // 由 companion 系统处理
      return false;
    }
    return false;
  }
}
```

- [ ] **Step 3: Refactor GameApp collection UI**
- 将现有图鉴页面拆分为两个 Tab：`关卡图鉴` / `工具皮肤`
- 关卡图鉴：列表显示卡片，点击翻面显示 `backContent`
- 已解锁显示全彩，未解锁显示剪影+解锁条件
- 稀有度颜色标签：common=灰、rare=蓝、epic=紫、legendary=金

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: 149+ tests PASS

- [ ] **Step 5: Commit**

```bash
git add assets/resources/collections/cards.json assets/scripts/cocos/CollectionV2.ts assets/scripts/cocos/GameApp.ts
git commit -m "feat: CollectionV2 with flip cards, rarity, and unlock conditions"
```

---

### Task 7: 委托板系统 — DailyBoard + UI

**Files:**
- Create: `assets/resources/commissions/templates.json`
- Create: `assets/scripts/cocos/DailyBoardUI.ts`
- Modify: `assets/scripts/cocos/GameApp.ts` (主菜单入口、委托游戏流程)
- Test: `tests/dailyBoardUI.test.ts` (可选)

- [ ] **Step 1: Create templates.json**

```json
// assets/resources/commissions/templates.json
{
  "templates": [
    { "id": "normal_1", "type": "normal", "weight": 50, "baseLevelId": 1, "defaultRewards": { "coins": 50, "companionExp": 10 } },
    { "id": "normal_2", "type": "normal", "weight": 30, "baseLevelId": 3, "defaultRewards": { "coins": 60, "companionExp": 12 } },
    { "id": "timed_1", "type": "timed", "weight": 25, "baseLevelId": 2, "defaultRewards": { "coins": 100, "companionExp": 20 } },
    { "id": "timed_2", "type": "timed", "weight": 15, "baseLevelId": 5, "defaultRewards": { "coins": 120, "companionExp": 25 } },
    { "id": "restricted_1", "type": "restricted", "weight": 15, "baseLevelId": 4, "defaultRewards": { "coins": 150, "companionExp": 30 } },
    { "id": "tool_specific_1", "type": "tool_specific", "weight": 10, "baseLevelId": 6, "defaultRewards": { "coins": 200, "companionExp": 40 } }
  ]
}
```

- [ ] **Step 2: Create DailyBoardUI**

```typescript
// assets/scripts/cocos/DailyBoardUI.ts
import { _decorator, Component, Node, Label, Button, ScrollView, Prefab, instantiate, v3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('DailyBoardUI')
export class DailyBoardUI extends Component {
  @property(ScrollView) scrollView: ScrollView | null = null;
  @property(Prefab) commissionItemPrefab: Prefab | null = null;
  @property(Node) emptyNode: Node | null = null;

  private board: DailyBoard | null = null;
  private commissions: DailyCommission[] = [];

  async init(board: DailyBoard): Promise<void> {
    this.board = board;
    await this.refresh();
  }

  async refresh(): Promise<void> {
    if (!this.board) return;
    const today = new Date().toISOString().slice(0, 10);
    this.commissions = this.board.generateCommissions(today);
    this.render();
  }

  private render(): void {
    const content = this.scrollView?.content;
    if (!content || !this.commissionItemPrefab) return;
    content.destroyAllChildren();

    if (this.commissions.length === 0) {
      this.emptyNode?.setActive(true);
      return;
    }
    this.emptyNode?.setActive(false);

    for (const commission of this.commissions) {
      const item = instantiate(this.commissionItemPrefab);
      content.addChild(item);
      this.setupItem(item, commission);
    }
  }

  private setupItem(item: Node, commission: DailyCommission): void {
    const typeLabel = item.getChildByName('TypeLabel')?.getComponent(Label);
    const rewardLabel = item.getChildByName('RewardLabel')?.getComponent(Label);
    const acceptBtn = item.getChildByName('AcceptBtn')?.getComponent(Button);
    const claimedMark = item.getChildByName('ClaimedMark');

    typeLabel && (typeLabel.string = this.getTypeLabel(commission.template.type));
    rewardLabel && (rewardLabel.string = `金币 ${commission.rewards.coins} | 经验 ${commission.rewards.companionExp}`);

    if (commission.completed && !commission.claimed) {
      acceptBtn && (acceptBtn.node.active = true);
      acceptBtn?.node.once('click', () => this.onClaim(commission));
      claimedMark?.setActive(false);
    } else if (commission.claimed) {
      acceptBtn && (acceptBtn.node.active = false);
      claimedMark?.setActive(true);
    } else {
      acceptBtn && (acceptBtn.node.active = true);
      acceptBtn?.node.once('click', () => this.onAccept(commission));
      claimedMark?.setActive(false);
    }
  }

  private getTypeLabel(type: CommissionType): string {
    switch (type) {
      case 'normal': return '📋 日常清理';
      case 'timed': return '⏱ 限时挑战';
      case 'restricted': return '🚫 特殊要求';
      case 'tool_specific': return '🛠 伙伴指定';
    }
  }

  private onAccept(commission: DailyCommission): void {
    this.node.emit('commission-accepted', commission);
  }

  private onClaim(commission: DailyCommission): void {
    this.node.emit('commission-claim', commission);
  }
}
```

- [ ] **Step 3: Integrate into GameApp**
- 主菜单添加"委托板"按钮，有红点 (未领取奖励时)
- 点击打开 `DailyBoardUI` 面板
- 监听 `commission-accepted`：启动对应关卡，应用 `variant` 覆盖参数
- 监听 `commission-claim`：发放奖励 (金币、伙伴经验、碎片)、标记 `claimed=true`、持久化
- 每日 04:00 自动刷新：监听日期变化或登录时检查 `lastCommissionRefresh`

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: 149+ tests PASS

- [ ] **Step 5: Commit**

```bash
git add assets/resources/commissions/templates.json assets/scripts/cocos/DailyBoardUI.ts assets/scripts/cocos/GameApp.ts assets/scripts/domain/dailyBoard.ts
git commit -m "feat: DailyBoard commission system with UI"
```

---

### Task 8: 评分系统重做 — ScoringV2 替换 scoring.ts

**Files:**
- Modify: `assets/scripts/domain/scoring.ts` (替换为 scoringV2 实现，保留旧导出兼容)
- Modify: `assets/scripts/cocos/GameApp.ts` (结算界面使用新 breakdown)
- Test: `tests/scoring.test.ts` (更新现有测试)

- [ ] **Step 1: Replace scoring.ts with scoringV2 implementation**

Edit `assets/scripts/domain/scoring.ts`:
- 保留 `ScoreInput`、`LevelResult` 导出（兼容现有调用）
- 内部实现调用 `scoreLevelV2` 并转换返回格式
- 新增导出 `scoreLevelV2`、`ScoreBreakdown`、`ScoreResultV2`

- [ ] **Step 2: Update GameApp result UI**
- 结算面板显示五维雷达图或条形图 (completion/time/mistake/combo/perfection)
- 评价文案改为主题化：根据 `level.theme` 选取不同文案库

- [ ] **Step 3: Update existing scoring tests**

Edit `tests/scoring.test.ts` (或 domain.test.ts 中相关测试)：
- 更新断言匹配新星级阈值
- 新增测试覆盖四维评分和完美奖励

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: 145+ tests PASS (旧测试可能需要调整断言)

- [ ] **Step 5: Commit**

```bash
git add assets/scripts/domain/scoring.ts assets/scripts/cocos/GameApp.ts tests/scoring.test.ts
git commit -m "feat: ScoringV2 with 5-dimension breakdown and thematic remarks"
```

---

### Task 9: 数据持久化迁移 — ProgressStore 兼容新字段

**Files:**
- Modify: `assets/scripts/services/ProgressStore.ts`
- Test: `tests/progressStoreMigration.test.ts`

- [ ] **Step 1: Add migration logic**

```typescript
// assets/scripts/services/ProgressStore.ts - 在 load() 中
const CURRENT_VERSION = 2; // 升级版本号

function migrate(data: any): ProgressData {
  if (!data.version) data.version = 1;
  if (data.version === 1) {
    // v1 -> v2: 添加新字段默认值
    data.seenStoryBeats = data.seenStoryBeats ?? [];
    data.companionProgress = data.companionProgress ?? {};
    data.dailyCommissions = data.dailyCommissions ?? [];
    data.lastCommissionRefresh = data.lastCommissionRefresh ?? '';
    data.collectionCards = data.collectionCards ?? [];
    data.version = 2;
  }
  return data;
}
```

- [ ] **Step 2: Test migration**

```typescript
// tests/progressStoreMigration.test.ts
import { describe, it, assert } from 'node:test';
import { ProgressStore } from '../assets/scripts/services/ProgressStore.ts';

describe('ProgressStore migration', () => {
  it('migrates v1 data to v2 with defaults', () => {
    const store = new ProgressStore();
    // 模拟 v1 数据
    const v1Data = { version: 1, completedLevels: {}, totalStars: 10 };
    const migrated = store['migrate'](v1Data);
    assert.ok('seenStoryBeats' in migrated);
    assert.ok('companionProgress' in migrated);
    assert.ok('dailyCommissions' in migrated);
    assert.strictEqual(migrated.version, 2);
  });
});
```

- [ ] **Step 3: Run all tests**

Run: `npm test`
Expected: 145+ tests PASS

- [ ] **Step 4: Commit**

```bash
git add assets/scripts/services/ProgressStore.ts tests/progressStoreMigration.test.ts
git commit -m "feat: ProgressStore v2 migration for narrative/companion/dailyBoard data"
```

---

### Task 10: 埋点扩展 — Analytics 新事件

**Files:**
- Modify: `assets/scripts/domain/types.ts` (AnalyticsEventName 新增)
- Modify: `assets/scripts/services/Analytics.ts` (上报新事件)
- Test: `tests/analytics.test.ts`

- [ ] **Step 1: Extend AnalyticsEventName**

```typescript
// assets/scripts/domain/types.ts
export type AnalyticsEventName =
  | 'level_start'
  | 'level_complete'
  | 'level_fail'
  | 'share_click'
  | 'collection_unlock'
  | 'tool_use'
  // 新增:
  | 'story_beat_viewed'
  | 'companion_unlocked'
  | 'companion_level_up'
  | 'companion_skill_triggered'
  | 'commission_accepted'
  | 'commission_completed'
  | 'commission_claimed'
  | 'card_unlocked';
```

- [ ] **Step 2: Add tracking calls in GameApp**
- 叙事 beat 显示时：`analytics.track('story_beat_viewed', { beatId, levelId })`
- 伙伴解锁/升级/技能触发时：对应事件
- 委托接受/完成/领奖时：对应事件
- 卡片解锁时：`analytics.track('card_unlocked', { cardId })`

- [ ] **Step 3: Run all tests**

Run: `npm test`
Expected: 145+ tests PASS

- [ ] **Step 4: Commit**

```bash
git add assets/scripts/domain/types.ts assets/scripts/services/Analytics.ts assets/scripts/cocos/GameApp.ts
git commit -m "feat: Analytics events for narrative, companion, commission, collection"
```

---

### Task 11: 打磨与性能优化 — 包体、内存、帧率

**Files:**
- 无新文件，修改现有资源配置、代码优化

- [ ] **Step 1: 纹理压缩**
- Cocos Creator 中所有主题纹理设置为 ASTC_6x6 (Android) / ASTC_6x6 (iOS)
- UI 图集合并，启用 "合并图块集"

- [ ] **Step 2: 代码分包**
- `GameApp`、特效系统、场景渲染器 分别配置为分包
- `settings.js` 配置 `subpackages`

- [ ] **Step 3: 内存/帧率 Profile**
- 真机测试：连续玩 10 关，观察内存增长 < 20MB、帧率稳 60fps
- `ScratchBoard` 局部重绘优化：仅重绘脏格子
- `ParticleSystem` 对象池复用，避免频繁 GC

- [ ] **Step 4: 微信审核清单核对**
- 对照 `docs/wechat-launch-checklist.md` 逐项确认
- 隐私协议、用户协议、备案信息、无违规内容

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "perf: texture compression, subpackages, memory optimization, launch checklist"
```

---

## Execution Handoff

**Plan complete and saved to `docs/superpowers/plans/2026-07-24-repair-master-redesign.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**