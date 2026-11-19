# AGENTS.md

This file provides guidance to AI coding agents (Qoder / CodeBuddy / Cursor 等) when working with code in this repository.

## Project Overview

**万能修复大师 (Repair Master)** — Cocos Creator 3.8 LTS + TypeScript 微信小游戏。治愈系刮除修复模拟游戏，玩家刮除污渍恢复物品表面。v1.2.0，20+1 关卡，4 种工具，连击/撤销/图鉴/成就/每日挑战/商店/无尽模式/广告预埋。

## Building & Development

```bash
# 验证（每次改动后必须运行）
npm run typecheck                               # TypeScript 类型检查（tsconfig.check.json，0 错误）
npm test                                        # 全部测试（301 个）
npm run check                                   # typecheck + test 一键验证
npm test -- tests/popupLayout.test.ts           # 单个测试文件
npm test -- --test-name-pattern="coverage"      # 按名称过滤
npm test -- --verbose                           # 详细输出

# 运行游戏：Cocos Creator 3.8 打开 → assets/scenes/main.scene → ▶ 运行
# 构建微信小游戏：Cocos Creator → 项目 → 构建发布 → 微信小游戏平台
```

**无 CLI lint/build 命令** — Cocos Creator 编辑器负责编译。`npm run check` 是唯一 CLI 验证手段（typecheck 走 `temp/declarations` 的 cc 类型声明）。历史上曾隐藏 61 个类型错误（node --test 不查类型），改 cocos 层务必跑 typecheck。

### 开发环境要求

- **Node.js 22+**（测试使用内置 `--test` runner 和 type stripping）
- **Cocos Creator 3.8.x**（项目引擎版本 3.8.8）
- **微信开发者工具**（构建后预览/调试用，打开 `build/wechatgame/`）
- 无外部 npm 运行时依赖，Cocos Creator 提供所有运行时 API

### 构建产物

- 构建输出目录：`build/wechatgame/`
- 构建模板：`build-templates/wechatgame/`（自定义微信小游戏配置）
- 微信小游戏首包限制 **4MB**，主题纹理需压缩（ASTC_6x6 或 ETC2_RGB8）

## Architecture

### 分层（自下而上）

```
core/       ← 跨领域基础设施（EventBus·UIManager·ObjectPool·Boot·DeviceTier·RemoteConfig），纯逻辑可测
domain/     ← 纯 TypeScript，零 Cocos 依赖（星级唯一真源 scoring.ts）
cocos/      ← GameApp（编排）+ views/（7 视图类）+ ui/（通用组件）+ design/（设计系统）+ effects/ + scene/
services/   ← ProgressStore（防抖持久化）、Analytics
platform/   ← PlatformBridge 接口 + WeChatBridge / OpenDataContext 实现
```

### 关键契约

- **EventBus**：跨模块通信走 `core/EventBus.ts`，事件名定义在 `core/events.ts`，**禁止裸字符串事件名**
- **UIManager**：视图显隐/弹窗统一走 `GameApp.ui`（core/UIManager.ts）
- **星级规则**：只在 `domain/scoring.ts`（scoreLevel + explainScore），GameApp.scoreLevelResult 仅是门面；改规则先改 scoring 测试
- **数据配置**：`config/*.ts`（故事在 `storyBeats.ts`，勿建 JSON 双轨）
- **ObjectPool**：高频特效节点（粒子/拖尾）必须走对象池

## Common Tasks

### 添加新关卡

1. 在 `config/levels.ts` 中向 `levelConfigs` 数组添加 `LevelConfig` 对象
2. 配置：id、chapter、title、theme、zones（区域定义）、stages（多阶段，可选）、targetCoverage、timeLimitSeconds
3. 场景视觉配置在 `cocos/scene/sceneConfigs.ts`（stainPalette 等）
4. 运行 `npm run check` 确认无回归

### 添加新工具

1. 在 `domain/types.ts` 的 `RepairToolType` 联合类型中新增类型
2. 在 `config/tools.ts` 的 `toolConfigs` 数组中添加 `ToolConfig`（brushRadius、erasePower、unlockStars 等）
3. 在 `cocos/views/PlayView.ts` 中确认工具栏 UI 渲染新工具（`updateToolButtons`）
4. 编写测试覆盖新工具的刮除行为

### 修改评分/进度逻辑

1. 评分算法在 `domain/scoring.ts`，进度模型在 `domain/progress.ts`
2. 这些是纯函数/纯数据，直接编写 `tests/` 中的测试用例进行 TDD
3. **不要**在 domain 文件中引入 `cc` 模块

### 修改 UI

1. UI 按视图类拆分在 `cocos/views/`（MenuView/PlayView/ModalHost/ResultView/PauseView/CollectionView/SettingsView），GameApp.ts 只做编排
2. 通用原语在 `cocos/ui/uiPrimitives.ts`（createLabel/createButton/createIconTextButton）
3. **视觉必须走设计令牌** `cocos/design/DesignTokens.ts`（`C` 是 `Tokens.color` 短别名），禁止硬编码 `new Color(...)`
4. **垂直布局走 `ui/layoutMath.ts` 契约**：`labelHeight(fs) = fs + 10`（SHRINK 盒高），MIN_GAP = 8px 净距，`rowsClear(boxes, minGap)` 断言不重叠——新弹窗/卡片行布局先在 layoutMath 补纯函数并加测试
5. 滚动列表用 `ui/ScrollList.ts`（严格整项裁剪，避免半截项溢出面板）
6. 新增图标在 `design/IconDrawer.ts`（`IconName` 联合类型 + switch + `ALL_ICON_NAMES` + 更新测试期望）
7. 布局目检可用 `scripts/render-*-preview.mjs` 生成 SVG 后看图（静态推理抓不到布局错误）

### 调试微信小游戏

1. Cocos Creator 构建微信小游戏
2. 微信开发者工具打开 `build/wechatgame/`
3. 使用开发者工具的 Console 和 Debugger 调试
4. `PlatformBridge` 接口抽象平台差异，`WeChatBridge.ts` 为微信实现

## Known Issues

- **纹理体积超限**：6 张主题纹理约 8MB，微信首包限制 4MB。必须在 Cocos Creator 中设置纹理压缩格式（ASTC_6x6 / ETC2_RGB8）后再构建，否则包体超标
- **无 prefab/场景编辑器**：全部 UI 由代码程序化构建（无可视化拖拽），修改 UI 需直接编辑 views/ 代码
- **Cocos Mask 组件不可用**：跨平台兼容性差，项目改用 54×54 视觉网格程序化绘制刮除效果。不要尝试用 Mask 组件实现刮除
- **node --test 不查类型**：测试全绿 ≠ 类型正确，合并前必须 `npm run typecheck`
- **广告默认关闭**：`config/monetization.ts` 中 `adsEnabled: false`，上线前需手动开启并配置微信广告位 ID

## Code Style & Patterns

### 类型系统

- **TypeScript strict mode**，`moduleResolution: "Bundler"`，`target: ES2020`
- 所有共享类型定义在 `domain/types.ts`，其他模块通过 `import type` 引用
- 数据对象全部使用 `readonly` 修饰符（`ProgressData`、`LevelResult`、`LevelConfig` 等）
- 联合类型用于枚举值：`RepairToolType = 'scraper' | 'brush' | 'sponge' | 'roller'`
- **禁止 TS parameter properties**（`constructor(private x)`）：node --test 的 type stripping 不支持；core/ 与 tests/ 可测模块须显式字段赋值

### 导入规范

- **导入路径必须使用 `.ts` 扩展名**：`from '../config/levels.ts'`（非 `.js` 或无扩展名）
- 使用 `import type` 导入纯类型：`import type { LevelConfig } from '../domain/types.ts'`
- domain 层文件之间可互相导入；cocos 层可导入 domain 层；domain 层**禁止**导入 cocos 层

### Cocos UI 铁律

1. **同一 Node 不能重复 `addComponent` 同类型**：第二次返回 `null` → 后续赋值 TypeError 崩溃；需要第二套绘制就用独立子节点
2. **必须 `setParent(parent)`**：漏掉不报错但 UI 静默不可见（最难排查）
3. **坐标系 y 向上**，布局自上而下锚定基准点；`Graphics.rect(x, y, w, h)` 的 y 是**底**边
4. **注册触摸事件的节点必须有 UITransform**，否则 `_sortPointerEventProcessorList` 崩溃（`createButton` 已自动添加；swallow overlay 须在 `on()` 前 `addComponent(UITransform)`）
5. **销毁前先 off()**：`destroyAllChildren()` 前先移除触摸监听（用 `safeDestroyAllChildren`）；事件回调中销毁须 `scheduleOnce` 延迟

### 测试模式

- 使用 Node 内置 `node:test`（非 Jest/Mocha/Vitest）
- 测试文件放 `tests/` 目录，命名 `*.test.ts`；cc 依赖走 `tests/helpers/cc-shim.mjs`
- domain 层逻辑直接测试；布局/滚动数学抽纯函数（layoutMath/scrollMath）后独立测试
- `ProgressStore` 使用 `MemoryStorage`（内存实现）进行测试，不依赖 localStorage
- TDD 流程：先写 domain 测试 → 实现 domain 逻辑 → 在 cocos 层接入

### 配置模式

- 游戏配置（关卡、工具、广告、故事）以 `readonly` 常量数组/对象定义在 `config/` 目录
- 配置对象类型来自 `domain/types.ts`（如 `LevelConfig`、`ToolConfig`）
- 新增关卡/工具只需添加配置数据，不需修改引擎代码

### 验证手段（无 CLI 编译项目）

- 类型级：`npm run typecheck`
- 领域级：`npm test`（301 例，覆盖 domain/core/布局数学）
- 布局级：`scripts/render-*-preview.mjs` 生成 SVG 渲染真实布局常量 + 越界断言，目检确认

## 规格文档

当前规划见 `specs/001-gameplay-theme-optimization/plan.md`，相关产物：`specs/001-gameplay-theme-optimization/tasks.md`、`specs/001-gameplay-theme-optimization/spec.md`。
