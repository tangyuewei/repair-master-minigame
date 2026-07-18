# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## Project Overview

**万能修复大师 (Repair Master)** — Cocos Creator 3.8 LTS + TypeScript 微信小游戏。治愈系刮除修复模拟游戏，玩家刮除污渍恢复物品表面。v1.0.0，20+1 关卡，4 种工具，连击/撤销/图鉴/广告预埋。

## Building & Development

```bash
# 测试（Node 22+ 内置 test runner）
npm test                                    # 全部测试（47 个）
npm test -- tests/domain.test.ts            # 单个测试文件
npm test -- --test-name-pattern="coverage"  # 按名称过滤
npm test -- --verbose                       # 详细输出

# 运行游戏：Cocos Creator 3.8 打开 → assets/scenes/main.scene → ▶ 运行
# 构建微信小游戏：Cocos Creator → 项目 → 构建发布 → 微信小游戏平台
```

**无 CLI lint/build 命令** — Cocos Creator 编辑器负责编译。`npm test` 是唯一 CLI 验证手段，每次改动后必须运行。

### 开发环境要求

- **Node.js 22+**（测试使用内置 `--test` runner 和 type stripping）
- **Cocos Creator 3.8.x**（项目引擎版本 3.8.8）
- **微信开发者工具**（构建后预览/调试用，打开 `build/wechatgame/`）
- 无外部 npm 依赖，Cocos Creator 提供所有运行时 API

### 构建产物

- 构建输出目录：`build/wechatgame/`
- 构建模板：`build-templates/wechatgame/`（自定义微信小游戏配置）
- 微信小游戏首包限制 **4MB**，主题纹理需压缩（ASTC_6x6 或 ETC2_RGB8）

## Common Tasks

### 添加新关卡

1. 在 `config/levels.ts` 中向 `levelConfigs` 数组添加 `LevelConfig` 对象
2. 配置：id、chapter、title、theme、zones（区域定义）、stages（多阶段，可选）、targetCoverage、timeLimitSeconds
3. 如需新主题纹理，放入 `assets/resources/textures/themes/`
4. 运行 `npm test` 确认无回归

### 添加新工具

1. 在 `domain/types.ts` 的 `RepairToolType` 联合类型中新增类型
2. 在 `config/tools.ts` 的 `toolConfigs` 数组中添加 `ToolConfig`（brushRadius、erasePower、unlockStars 等）
3. 在 `cocos/GameApp.ts` 中确认工具栏 UI 渲染新工具
4. 编写测试覆盖新工具的刮除行为

### 修改评分/进度逻辑

1. 评分算法在 `domain/scoring.ts`，进度模型在 `domain/progress.ts`
2. 这些是纯函数/纯数据，直接编写 `tests/` 中的测试用例进行 TDD
3. **不要**在 domain 文件中引入 `cc` 模块

### 修改 UI

1. 所有 UI 在 `cocos/GameApp.ts` 中程序化构建（无 prefab）
2. 使用 `Graphics`、`Label`、`Node`、`UITransform` 等 Cocos API
3. 设计分辨率 720×1280，`BOARD_SIZE = 600`

### 调试微信小游戏

1. Cocos Creator 构建微信小游戏
2. 微信开发者工具打开 `build/wechatgame/`
3. 使用开发者工具的 Console 和 Debugger 调试
4. `PlatformBridge` 接口抽象平台差异，`WeChatBridge.ts` 为微信实现

## Known Issues

- **纹理体积超限**：6 张主题纹理约 8MB，微信首包限制 4MB。必须在 Cocos Creator 中设置纹理压缩格式（ASTC_6x6 / ETC2_RGB8）后再构建，否则包体超标
- **无 prefab/场景编辑器**：全部 UI 由 `GameApp.ts`（3100+ 行）代码构建，修改 UI 需直接编辑代码，无法可视化拖拽
- **Cocos Mask 组件不可用**：跨平台兼容性差，项目改用 54×54 视觉网格程序化绘制刮除效果。不要尝试用 Mask 组件实现刮除
- **无 CLI 编译检查**：TypeScript 编译由 Cocos Creator 编辑器执行，CLI 端只能靠 `npm test` 验证 domain 层逻辑。修改 cocos 层代码后需在编辑器中确认编译通过
- **广告默认关闭**：`config/monetization.ts` 中 `adsEnabled: false`，上线前需手动开启并配置微信广告位 ID

## Code Style & Patterns

### 类型系统

- **TypeScript strict mode**，`moduleResolution: "Bundler"`，`target: ES2020`
- 所有共享类型定义在 `domain/types.ts`，其他模块通过 `import type` 引用
- 数据对象全部使用 `readonly` 修饰符（`ProgressData`、`LevelResult`、`LevelConfig` 等）
- 联合类型用于枚举值：`RepairToolType = 'scraper' | 'brush' | 'sponge' | 'roller'`

### 导入规范

- **导入路径必须使用 `.ts` 扩展名**：`from '../config/levels.ts'`（非 `.js` 或无扩展名）
- 使用 `import type` 导入纯类型：`import type { LevelConfig } from '../domain/types.ts'`
- domain 层文件之间可互相导入；cocos 层可导入 domain 层；domain 层**禁止**导入 cocos 层

### 架构模式

- **Domain/Presentation 分层**：domain 层是纯 TypeScript 无框架依赖，cocos 层负责渲染和输入
- **Platform Bridge 模式**：`PlatformBridge` 接口定义平台能力，`WeChatBridge` 和 `BrowserPlatformBridge` 分别实现，`GameContext.detectPlatform()` 运行时自动选择
- **程序化 UI**：不使用 Cocos prefab，所有界面元素通过 `Graphics`/`Label`/`Node` API 代码构建
- **双网格系统**：逻辑层 96×96（覆盖率计算），视觉层 54×54（渲染），两套网格独立运作
- **状态机驱动**：`GameApp` 管理 7 个游戏状态，`LevelRunner` 管理关卡内状态（start → stroke → finish）

### 测试模式

- 使用 Node 内置 `node:test`（非 Jest/Mocha/Vitest）
- 测试文件放 `tests/` 目录，命名 `*.test.ts`
- domain 层逻辑直接测试；cocos 层通过 mock `PlatformBridge` 接口测试集成
- `ProgressStore` 使用 `MemoryStorage`（内存实现）进行测试，不依赖 localStorage
- TDD 流程：先写 domain 测试 → 实现 domain 逻辑 → 在 cocos 层接入

### 配置模式

- 游戏配置（关卡、工具、广告）以 `readonly` 常量数组/对象定义在 `config/` 目录
- 配置对象类型来自 `domain/types.ts`（如 `LevelConfig`、`ToolConfig`）
- 新增关卡/工具只需添加配置数据，不需修改引擎代码
