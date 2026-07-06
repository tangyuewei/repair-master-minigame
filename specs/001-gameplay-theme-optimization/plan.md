# Implementation Plan: 游戏体验与主题匹配度整体优化

**Branch**: `001-gameplay-theme-optimization` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-gameplay-theme-optimization/spec.md`

## Summary

优化 21 关的游戏体验与主题匹配度，涉及三个方面：
1. **视觉主题化**：粒子颜色关卡级差异化（复用 stainPalette）、庆祝/连击效果主题化
2. **难度平滑化**：前 10 关 3 星门槛放宽、第 2 章解锁条件降低、难度评级校验
3. **文案一致性**：主题规则提示文案与场景匹配校验

所有改动均为配置层和效果层调整，不触及核心刮除引擎和覆盖率计算。

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode)
**Primary Dependencies**: Cocos Creator 3.8 LTS (无外部 npm 依赖)
**Storage**: localStorage / WeChat wx.setStorageSync (ProgressStore)
**Testing**: Node 22+ 内置 `--test` 框架 (10 个测试文件)
**Target Platform**: 微信小游戏 (4MB 首包限制)
**Project Type**: 休闲小游戏 (Cocos Creator + TypeScript)
**Performance Goals**: 60fps, 同屏粒子上限 240 个
**Constraints**: 零贴图资源新增，纯 Graphics 程序化绘制
**Scale/Scope**: 21 关卡, 6 主题, 4 工具类型, ~35 源文件

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原则 | 状态 | 说明 |
|------|------|------|
| I. 领域/表现分离 | ✅ PASS | 评分逻辑变更在 domain/scoring.ts（纯 TS），效果变更在 cocos/effects/（Cocos 层） |
| II. 零外部依赖 | ✅ PASS | 不引入任何 npm 包，仅修改现有文件 |
| III. 不可变数据模式 | ✅ PASS | 新增配置均为 readonly，不修改现有数据结构 |
| IV. 配置驱动 | ✅ PASS | 所有变更通过配置数据实现（stainPalette、主题颜色表、星级参数） |
| V. 测试驱动 | ✅ PASS | domain 层变更（scoring.ts）先写测试，效果层变更通过配置校验测试覆盖 |
| VI. 文件大小限制 | ✅ PASS | 所有修改文件均在 800 行以内 |

**Post-Design Re-check**: 见 Phase 1 末尾。

## Project Structure

### Documentation (this feature)

```text
specs/001-gameplay-theme-optimization/
├── plan.md              # This file
├── research.md          # Phase 0 — 技术调研
├── data-model.md        # Phase 1 — 数据模型变更
├── quickstart.md        # Phase 1 — 验证指南
└── tasks.md             # Phase 2 — 任务列表 (by /speckit-tasks)
```

### Source Code (repository root)

```text
assets/scripts/
├── domain/
│   ├── scoring.ts                # [修改] 前 10 关 3 星门槛放宽
│   └── progress.ts               # [无变更]
├── cocos/
│   ├── effects/
│   │   ├── ScratchEffects.ts     # [修改] 粒子颜色从 stainPalette 读取
│   │   ├── ComboEffects.ts       # [修改] 连击颜色梯度主题化
│   │   └── CelebrationEffects.ts # [修改] 烟花颜色主题化
│   ├── theme/
│   │   └── themeColors.ts        # [新增/修改] 主题颜色常量表（庆祝+连击）
│   ├── ScratchBoard.ts           # [修改] 传递 stainPalette 给 ScratchEffects
│   └── GameApp.ts                # [修改] 传递 theme 给 ComboEffects/CelebrationEffects
├── config/
│   └── levels.ts                 # [修改] 解锁条件放宽 + 难度评级校验 + 提示文案校验
tests/
├── scoring.test.ts               # [新增] 前 10 关 3 星放宽测试
├── scratchEffects.test.ts        # [修改] 关卡级粒子颜色测试
├── comboEffects.test.ts          # [修改] 主题化连击颜色测试
├── celebrationEffects.test.ts    # [修改] 主题化烟花颜色测试
└── domain.test.ts                # [修改] 解锁条件变更测试
```

**Structure Decision**: 沿用现有单项目结构。所有改动在 `assets/scripts/` 内，测试在 `tests/` 内。

## Complexity Tracking

> 无宪法违反，此表留空。
