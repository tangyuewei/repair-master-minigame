# Data Model Changes: 游戏体验与主题匹配度整体优化

**Date**: 2026-07-06
**Feature**: [spec.md](./spec.md)
**Plan**: [plan.md](./plan.md)

## Overview

本次优化**不新增任何数据实体**。所有变更均为现有数据结构的值调整或新增常量表。

## 变更清单

### 1. 新增常量表（themeColors.ts 扩展）

**文件**: `assets/scripts/cocos/theme/themeColors.ts`

新增两个主题颜色映射表：

```typescript
/** 主题庆祝烟花颜色（每主题 2-3 色） */
export const THEME_CELEBRATION_COLORS: Record<RepairTheme, readonly ParticleColor[]> = { ... };

/** 主题连击颜色梯度（每主题 4 级） */
export const THEME_COMBO_GRADIENTS: Record<RepairTheme, readonly ParticleColor[]> = { ... };
```

** rationale**: 将主题颜色集中管理，便于维护和调优。

### 2. ScratchEffects 配置扩展

**文件**: `assets/scripts/cocos/effects/ScratchEffects.ts`

现有 `ScratchEffectsConfig` 接口新增字段：

```typescript
interface ScratchEffectsConfig {
  // 新增：关卡污渍调色板（用于粒子颜色）
  stainPalette?: StainPalette;
  // 现有字段保持不变
  theme: RepairTheme;
  // ...
}
```

**向后兼容**: `stainPalette` 为可选字段。未提供时，回退到现有的 `THEME_DIRTY_COLORS`。

### 3. ComboEffects 配置扩展

**文件**: `assets/scripts/cocos/effects/ComboEffects.ts`

现有 `ComboEffectsConfig` 接口新增字段：

```typescript
interface ComboEffectsConfig {
  // 新增：主题连击颜色梯度
  theme: RepairTheme;
  // 现有字段保持不变
  // ...
}
```

**颜色梯度映射**:
- 3-4 combo: `gradient[0]`（白色）
- 5-9 combo: `gradient[1]`（主题色 1）
- 10-14 combo: `gradient[2]`（主题色 2）
- 15+ combo: `gradient[3]`（主题色 3）

### 4. CelebrationEffects 配置扩展

**文件**: `assets/scripts/cocos/effects/CelebrationEffects.ts`

现有 `CelebrationEffectsConfig` 接口新增字段：

```typescript
interface CelebrationEffectsConfig {
  // 新增：主题庆祝颜色
  theme: RepairTheme;
  // 现有字段保持不变
  // ...
}
```

### 5. scoring.ts 参数调整

**文件**: `assets/scripts/domain/scoring.ts`

3 星判定参数根据关卡编号动态调整：

```typescript
// 前 10 关（chapter <= 2）的 3 星条件
const EASY_THREE_STAR = {
  timeRatio: 0.95,        // 原 0.90
  mistakeMultiplier: 2.0, // 原 2.0 + 2（改为纯倍数）
} as const;

// 11+ 关的 3 星条件（保持不变）
const NORMAL_THREE_STAR = {
  timeRatio: 0.90,
  mistakeMultiplier: 2.0,
  mistakeBonus: 2,        // 额外 +2 容错
} as const;
```

### 6. levels.ts 解锁条件调整

**文件**: `assets/scripts/config/levels.ts`

第 2 章（Lv6-10）解锁条件从 `minStars: 3` 改为 `minStars: 2`：

```typescript
// Lv6-10: 从 ≥3★ 降为 ≥2★
unlockRequirement: unlock([lv(4), lv(5)], 2),  // 原为 3
```

### 7. 难度评级校验

**文件**: `assets/scripts/config/levels.ts`

确保相邻关卡难度差值 ≤ 2（FR-006）：

| 关卡 | 当前难度 | 调整后 | 差值 |
|------|----------|--------|------|
| Lv1  | 1        | 1      | -    |
| Lv2  | 2        | 2      | 1    |
| Lv3  | 2        | 2      | 0    |
| Lv4  | 3        | 3      | 1    |
| Lv5  | 3        | 3      | 0    |
| Lv6  | 4        | 4      | 1    |
| Lv7  | 4        | 4      | 0    |
| Lv8  | 5        | 5      | 1    |
| Lv9  | 5        | 5      | 0    |
| Lv10 | 6        | 6      | 1    |
| Lv11 | 6        | 6      | 0    |
| Lv12 | 7        | 7      | 1    |
| Lv13 | 7        | 7      | 0    |
| Lv14 | 8        | 8      | 1    |
| Lv15 | 8        | 8      | 0    |
| Lv16 | 8        | 8      | 0    |
| Lv17 | 9        | 9      | 1    |
| Lv18 | 9        | 9      | 0    |
| Lv19 | 10       | 10     | 1    |
| Lv20 | 10       | 10     | 0    |
| Lv21 | 10       | 10     | 0    |

**结论**: 当前难度评级已满足 FR-006（差值 ≤ 2），无需调整。

## 数据流变更

```
┌─────────────────────────────────────────────────────────────┐
│ GameApp.ts                                                  │
│   - 加载 levelConfig + sceneConfig                          │
│   - 传递 theme 给 ComboEffects / CelebrationEffects         │
│   - 传递 stainPalette 给 ScratchBoard                       │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ ScratchBoard.ts                                             │
│   - 接收 stainPalette                                       │
│   - 传递 stainPalette 给 ScratchEffects                     │
│   - 传递 stainPalette 给 StainGenerator（已有）             │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ ScratchEffects.ts                                           │
│   - 从 stainPalette.baseColor 读取粒子主色                  │
│   - 从 stainPalette.blobColor 读取粒子次色                  │
│   - 回退：THEME_DIRTY_COLORS（如果 stainPalette 未提供）    │
└─────────────────────────────────────────────────────────────┘
```

## 测试策略

| 变更 | 测试类型 | 测试文件 |
|------|----------|----------|
| scoring.ts 3 星放宽 | 单元测试 | `tests/scoring.test.ts`（新增） |
| ScratchEffects 关卡级颜色 | 单元测试 | `tests/scratchEffects.test.ts`（修改） |
| ComboEffects 主题梯度 | 单元测试 | `tests/comboEffects.test.ts`（修改） |
| CelebrationEffects 主题颜色 | 单元测试 | `tests/celebrationEffects.test.ts`（修改） |
| levels.ts 解锁条件 | 单元测试 | `tests/domain.test.ts`（修改） |
| 难度评级差值 | 配置校验 | `tests/levelConfig.test.ts`（新增） |

## 向后兼容性

- 所有新增字段均为可选（`stainPalette?`, `theme?`）
- 未提供时回退到现有行为
- 不修改现有数据结构（`LevelConfig`, `SceneConfig`, `StainPalette`）
- 不影响存档数据（`ProgressData` 不变）
