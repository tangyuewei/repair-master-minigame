# Research: 游戏体验与主题匹配度整体优化

**Date**: 2026-07-06
**Feature**: [spec.md](./spec.md)
**Plan**: [plan.md](./plan.md)

## Research Questions

### RQ-1: 现有粒子颜色系统如何工作？

**Decision**: 复用 `stainPalette.baseColor` 作为粒子主色

**Rationale**:
- `StainGenerator` 已从 `sceneConfig.stainPalette` 读取颜色
- `ScratchEffects` 当前使用主题级 `THEME_DIRTY_COLORS`（6 种）
- 改为关卡级（21 种）只需传递 `stainPalette` 给 `ScratchEffects`
- 无需新增配置结构，改动最小

**Alternatives considered**:
- 保持主题级（6 种）：差异化不足，无法满足 FR-002（同主题 RGB 差值 ≥ 30）
- 新增 `particlePalette`：过度设计，`stainPalette` 已足够

**Implementation approach**:
```typescript
// ScratchEffects.ts
interface ScratchEffectsConfig {
  stainPalette: StainPalette; // 新增
  // ... existing fields
}

// 粒子颜色从 stainPalette 读取
const primaryColor = config.stainPalette.baseColor;
const secondaryColor = config.stainPalette.blobColor;
```

---

### RQ-2: 庆祝效果如何实现主题化？

**Decision**: 为 6 种主题定义专属烟花颜色组（每主题 2-3 色）

**Rationale**:
- 当前 `CelebrationEffects` 使用固定 6 色（金、橙、白、绿、粉、天蓝）
- 主题化后，厨房用暖色（黄/橙），浴室用冷色（蓝/绿），手机用科技色（银/蓝）
- 符合场景直觉，增强沉浸感

**Alternatives considered**:
- 保持固定颜色：无法满足 FR-009（庆祝效果与场景匹配）
- 关卡级颜色（从 bgColor 提取）：过于复杂，主题级已足够

**Color mapping**:
```typescript
// themeColors.ts
export const THEME_CELEBRATION_COLORS = {
  wall: [
    { r: 255, g: 200, b: 50 },  // 金黄
    { r: 255, g: 140, b: 50 },  // 橙色
  ],
  sticker: [
    { r: 255, g: 180, b: 220 }, // 粉色
    { r: 200, g: 220, b: 255 }, // 浅蓝
  ],
  hole: [
    { r: 100, g: 180, b: 220 }, // 蓝色
    { r: 150, g: 220, b: 180 }, // 绿色
  ],
  floor: [
    { r: 200, g: 160, b: 80 },  // 木色
    { r: 180, g: 140, b: 100 }, // 深木
  ],
  furniture: [
    { r: 160, g: 120, b: 80 },  // 棕色
    { r: 140, g: 100, b: 60 },  // 深棕
  ],
  phone: [
    { r: 180, g: 200, b: 220 }, // 银灰
    { r: 100, g: 180, b: 220 }, // 科技蓝
  ],
};
```

---

### RQ-3: 连击特效如何主题化？

**Decision**: 完全主题化，每主题独立颜色梯度（4 级）

**Rationale**:
- 当前 `ComboEffects` 使用固定梯度（白→金→橙→红）
- 主题化后，wall 用暖色梯度，hole 用海色梯度，phone 用科技梯度
- 满足 FR-010（连击特效完全由主题决定）

**Alternatives considered**:
- 保持固定梯度：无法满足 FR-010
- 主题点缀色（保持固定 + 添加点缀）：差异化不足

**Gradient mapping**:
```typescript
// themeColors.ts
export const THEME_COMBO_GRADIENTS = {
  wall: [
    { r: 255, g: 255, b: 255 }, // 白（3-4 combo）
    { r: 255, g: 220, b: 100 }, // 黄（5-9 combo）
    { r: 255, g: 160, b: 50 },  // 橙（10-14 combo）
    { r: 255, g: 80, b: 50 },   // 红（15+ combo）
  ],
  sticker: [
    { r: 255, g: 255, b: 255 }, // 白
    { r: 255, g: 200, b: 220 }, // 粉
    { r: 255, g: 150, b: 200 }, // 深粉
    { r: 220, g: 100, b: 180 }, // 紫粉
  ],
  hole: [
    { r: 255, g: 255, b: 255 }, // 白
    { r: 180, g: 220, b: 240 }, // 浅蓝
    { r: 100, g: 180, b: 220 }, // 蓝
    { r: 50, g: 120, b: 180 },  // 深蓝
  ],
  floor: [
    { r: 255, g: 255, b: 255 }, // 白
    { r: 220, g: 200, b: 150 }, // 浅木
    { r: 200, g: 160, b: 80 },  // 木色
    { r: 160, g: 120, b: 60 },  // 深木
  ],
  furniture: [
    { r: 255, g: 255, b: 255 }, // 白
    { r: 200, g: 180, b: 140 }, // 浅棕
    { r: 160, g: 120, b: 80 },  // 棕
    { r: 120, g: 80, b: 40 },   // 深棕
  ],
  phone: [
    { r: 255, g: 255, b: 255 }, // 白
    { r: 200, g: 220, b: 240 }, // 银
    { r: 100, g: 200, b: 220 }, // 青
    { r: 150, g: 100, b: 200 }, // 紫
  ],
};
```

---

### RQ-4: 前 10 关 3 星门槛如何放宽？

**Decision**: 3 星条件放宽至时间 ≤95% 且错误 ≤2 倍上限，5 星条件保持不变

**Rationale**:
- 当前 `scoring.ts` 已有 easy mode（前 15 关），5 星条件使用 `EASY_MULT`
- 3 星条件当前为：时间 ≤90%，错误 ≤ maxAllowed×2 + 2
- 放宽至：时间 ≤95%，错误 ≤ maxAllowed×2（前 10 关）
- 满足 FR-005（前 10 关 3 星条件放宽）

**Alternatives considered**:
- 保持现状：无法满足 FR-005
- 全面放宽（3/4/5 星都调整）：过度，影响高星挑战

**Implementation approach**:
```typescript
// scoring.ts
export function calculateStarRating(
  coverage: number,
  time: number,
  mistakes: number,
  maxMistakes: number,
  levelId: string
): number {
  const levelNum = parseInt(levelId.split('.')[1]);
  const isFirst10Levels = levelNum <= 10;

  // 3 星条件（前 10 关放宽）
  const threeStarTimeThreshold = isFirst10Levels ? 0.95 : 0.90;
  const threeStarMistakeThreshold = isFirst10Levels
    ? maxMistakes * 2
    : maxMistakes * 2 + 2;

  if (coverage >= 0.7 && time <= threeStarTimeThreshold && mistakes <= threeStarMistakeThreshold) {
    return 3;
  }

  // 4 星、5 星逻辑保持不变...
}
```

---

### RQ-5: 解锁条件如何联动调整？

**Decision**: 第 2 章解锁从 ≥3★ 降为 ≥2★，第 3-4 章保持 ≥4★/≥5★ 不变

**Rationale**:
- 当前 `levels.ts` 中第 2 章（Lv6-10）解锁要求第 1 章关卡 ≥3★
- 放宽至 ≥2★，降低新玩家进入第 2 章的门槛
- 第 3-4 章保持高要求，确保挑战性

**Alternatives considered**:
- 不调整：星级放宽后，解锁条件可能过严
- 全面降低（第 3 章 ≥3★，第 4 章 ≥4★）：过度，影响后续章节挑战性

**Implementation approach**:
```typescript
// levels.ts
export const LEVELS: LevelConfig[] = [
  // 第 1 章（Lv1-5）：无解锁要求
  { id: 'level.01', chapter: 1, unlockRequirement: null, ... },

  // 第 2 章（Lv6-10）：从 ≥3★ 降为 ≥2★
  { id: 'level.06', chapter: 2, unlockRequirement: { levelId: 'level.05', minStars: 2 }, ... },
  { id: 'level.07', chapter: 2, unlockRequirement: { levelId: 'level.05', minStars: 2 }, ... },

  // 第 3 章（Lv11-15）：保持 ≥4★
  { id: 'level.11', chapter: 3, unlockRequirement: { levelId: 'level.10', minStars: 4 }, ... },

  // 第 4 章（Lv16-20）：保持 ≥5★
  { id: 'level.16', chapter: 4, unlockRequirement: { levelId: 'level.15', minStars: 5 }, ... },
];
```

---

## Summary of Decisions

| 问题 | 决策 | 影响文件 |
|------|------|----------|
| 粒子颜色粒度 | 关卡级（复用 stainPalette） | ScratchEffects.ts, ScratchBoard.ts |
| 庆祝效果主题化 | 主题级颜色组（6 主题 × 2-3 色） | CelebrationEffects.ts, themeColors.ts |
| 连击特效主题化 | 完全主题化（6 主题 × 4 级梯度） | ComboEffects.ts, themeColors.ts |
| 前 10 关 3 星门槛 | 时间 ≤95%，错误 ≤2 倍 | scoring.ts |
| 解锁条件联动 | 第 2 章 ≥3★→≥2★ | levels.ts |

## Next Steps

1. 创建 `data-model.md`（数据模型变更）
2. 创建 `quickstart.md`（验证指南）
3. 更新 `CLAUDE.md` agent context
4. 完成规划，准备进入 `/speckit-tasks`
