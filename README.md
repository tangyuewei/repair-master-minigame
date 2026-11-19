# 万能修复大师 (Repair Master)

> Cocos Creator 3.8 LTS + TypeScript 微信小游戏 — 一款治愈系修复模拟游戏

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-301%20passing-green.svg)](tests/)
[![Version](https://img.shields.io/badge/version-1.2.0-orange.svg)](#版本历史)

---

## 体验
![输入图片说明](assets/resources/screenshots/wnxfds.jpg)

## 📱 游戏简介

《万能修复大师》是一款治愈风格的模拟修复小游戏。玩家扮演一名修复师，通过刮除污渍、清理贴纸、修补裂缝等方式，将各种破旧的物品恢复原貌。游戏涵盖日常生活中的多种修复场景，给玩家带来满满的成就感和满足感。

**核心循环**: 选择关卡 → 刮除污渍 → 达标结算 → 星级评分 → 解锁下关/收集

---

## ✨ 游戏特色

### 🎮 20+1 精心关卡
- **4 个章节**：入门、进阶、精通、大师，难度逐步递增
- **6 大修复主题**：旧墙翻新、贴纸清理、墙洞修补、木地板护理、家具翻新、手机屏幕清洁
- **每关独特场景**：厨房油污大战、熊孩子的贴纸杰作、百年古宅修复等
- **隐藏传说关卡**：完成全部关卡且获得 5 星即可解锁第 21 关

### 🔧 4 种修复工具
| 工具 | 图标 | 特点 | 解锁条件 |
|------|------|------|---------|
| 基础刮刀 | 🪚 | 精准小范围 | 默认解锁 |
| 软毛刷 | 🖌 | 适中范围 | 累计 5★ |
| 清洁海绵 | 🧽 | 大面积清理 | 累计 12★ |
| 修复滚筒 | 🎨 | 超大范围 | 累计 20★ |

每种工具拥有不同的作用半径和刮除效率，选对工具事半功倍！

### ⭐ 智能评价系统
- 根据完成时间、错误次数、最长连击综合评定 1-5 星
- 星级记录取最高值，可重复挑战刷新纪录
- 结算页面显示表现评语：从"😅 勉强完成"到"🏆 大师级修复！"

### 🔥 连击系统
- 连续在正确区域刮除污渍可累积连击
- 达到 3/5/10/15/20 连击时触发特效和音效
- 最长连击记录影响星级评分
- 2 秒内未操作、切换工具或刮到禁区会重置连击

### 🎯 区域判定系统
- **目标区域**：需要刮除的污渍区域 ✅
- **禁区**：不可刮，刮到算失误（红色闪烁警告）❌
- **敏感区域**：允许刮但重置连击（警告性惩罚）⚠️
- **保留区域**：装饰物/雕花等不可破坏 🛡️

### 💡 多阶段修复
- 部分关卡需要按顺序完成多个阶段
- 每阶段限定特定可用工具
- 例如："清理洞口 → 填充修补 → 打磨平整"

---

## 📋 系统功能说明

### 关卡系统
游戏包含20+1个精心设计的修复关卡，分为4个章节（入门、进阶、精通、大师）。每关都有独特的场景名称、主题类型、目标覆盖率和时间限制。完成关卡可获得1-5星评价，累计星数解锁后续关卡。第21关为隐藏传说关卡，需完成前20关且全部5星解锁。

### 工具系统
游戏提供4种修复工具：基础刮刀、软毛刷、清洁海绵、修复滚筒。每种工具拥有不同的作用半径和刮除效率，工具按钮实时显示效果范围。随着累计星数增加，逐步解锁更多工具。玩家可在游戏过程中随时切换工具使用。

### 连击系统
连续在正确区域刮除污渍可累积连击数。连击达到3、5、10、15、20时会触发金色文字特效和音效提示。最长连击记录会结算展示并影响星级评分。切换工具、刮到禁区或超过2秒未操作会重置连击。

### 评价系统
每关根据完成时间、错误次数、最长连击综合评定1-5星。基础通关得1星，时间控制内完成得3星，快速完成且少失误得4星，极速完成且连击达标得5星。最高星数会被记录并用于解锁后续关卡和道具。

### 撤销系统
每局游戏提供3次撤销机会，误操作后可点击撤销按钮回退上一步刮除状态。撤销按钮实时显示剩余次数，次数用尽后按钮变灰。撤销功能不影响连击状态，帮助玩家纠正失误。

### 修复图鉴系统
图鉴分为"关卡图鉴"和"工具皮肤"两个分页，支持分页浏览和Tab切换。完成关卡后解锁对应的图鉴条目，展示关卡名称和主题图标。累计星数解锁新的工具皮肤外观，所有解锁内容永久记录。

### 进度存储系统
游戏进度通过本地存储自动保存，包括每关最高星数、总星数、已解锁关卡、已解锁图鉴和工具皮肤。支持版本管理和数据损坏容错机制，异常数据自动恢复为初始状态，保证玩家进度不丢失。

### 多阶段修复系统
部分关卡需要按顺序完成多个阶段，每个阶段限定特定可用工具。第一阶段完成后自动切换到下一阶段，阶段进度以标签形式显示。使用错误工具会被判定为失误。例如"清理洞口→填充修补→打磨平整"的多阶段流程。

### 区域判定系统
每个关卡定义了多种区域类型：目标区域（可刮除）、禁区（不可刮，算失误）、敏感区域（允许刮但重置连击）、保留区域（等同于禁区）。命中禁区会触发红色全屏闪烁和警告文字提示，错误区域根据权重影响最终评分。

### 暂停系统
游戏过程中可点击右上角暂停按钮暂停游戏。暂停后时间停止计时，提供"继续游戏"、"重新开始"、"返回主页"三个选项。恢复游戏时自动补偿暂停期间的时间消耗，确保计时公平。

### 音频系统
支持音效和背景音乐开关设置。不同操作对应不同音效：刮除音效、错误音效、连击音效、撤销音效、胜利音效等。加载完成后自动播放菜单背景音乐。玩家可在设置页面随时开启或关闭音效和震动功能。

### 震动反馈系统
不同操作提供不同强度的震动反馈：基础刮擦轻微震动，错误操作较强震动，切换工具明显震动，命中禁区最强震动。玩家可在设置页面开启或关闭震动功能，适配不同设备的震动硬件支持。

### 设置系统
提供音效开关、震动开关、重置游戏进度等设置选项。开关采用滑动切换样式，实时生效。重置进度需要二次确认，清除所有关卡进度和图鉴数据后返回主菜单。

### 分享系统
结算页面提供分享战绩功能，可生成包含关卡名称和获得星数的分享内容，用于微信好友分享。分享按钮在结算界面与操作按钮并列展示。

### 新手引导系统
首次进入第一关时自动弹出5步操作引导：欢迎介绍、基本操作、覆盖率目标、工具选择、开始提示。引导覆盖整个游戏板区域，点击屏幕逐步推进，避免遮挡顶部状态栏和底部工具栏。

---

## 🏗️ 项目结构

```
repair-master-minigame/
├── assets/
│   ├── scenes/
│   │   └── main.scene              # 主场景
│   ├── scripts/
│   │   ├── cocos/                  # Cocos 组件层
│   │   │   ├── GameApp.ts          # 主控制器（视图编排 + 状态机，~770 行）
│   │   │   ├── RepairGameRoot.ts   # 游戏根节点 / 生命周期管理
│   │   │   ├── GameFlowController.ts # 关卡流程状态机
│   │   │   ├── ScratchBoard.ts     # 刮除面板组件
│   │   │   ├── GameContext.ts      # 平台服务集成层
│   │   │   ├── AudioManager.ts     # 音频管理器
│   │   │   ├── AchievementPanel.ts # 成就面板
│   │   │   ├── CollectionV2.ts     # 收藏图鉴 V2
│   │   │   ├── CompanionUI.ts      # 工具伙伴 UI
│   │   │   ├── DailyBoardUI.ts     # 每日挑战 / 委托 UI
│   │   │   ├── StoryBubble.ts      # 叙事气泡 UI
│   │   │   ├── ZoneOverlayRenderer.ts # 区域叠加渲染
│   │   │   ├── StainGenerator.ts   # 污渍生成器
│   │   │   ├── design/             # 设计系统（视觉真源）
│   │   │   │   ├── DesignTokens.ts    # 设计令牌（色彩/字号/间距/圆角/动效）
│   │   │   │   └── IconDrawer.ts      # 矢量图标库（27 图标，零 cc 依赖）
│   │   │   ├── views/              # 七大视图类（程序化 UI）
│   │   │   │   ├── MenuView.ts        # 首页（标题/旅程卡/模式卡/功能按钮）
│   │   │   │   ├── PlayView.ts        # 游戏页（状态栏/工具栏/操作区）
│   │   │   │   ├── ModalHost.ts       # 弹窗宿主（商店/每日挑战/无尽/确认）
│   │   │   │   ├── ResultView.ts      # 结算页
│   │   │   │   ├── PauseView.ts       # 暂停页
│   │   │   │   ├── CollectionView.ts  # 图鉴页
│   │   │   │   └── SettingsView.ts    # 设置页
│   │   │   ├── ui/                 # 通用 UI 组件
│   │   │   │   ├── uiPrimitives.ts    # 基础绘制原语（createLabel/createButton 等）
│   │   │   │   ├── ScrollList.ts      # 通用滚动列表（拖拽/裁剪/滚动条）
│   │   │   │   ├── scrollMath.ts      # 滚动纯数值层（可独立测试）
│   │   │   │   └── layoutMath.ts      # 布局契约纯函数（行布局/间距断言）
│   │   │   ├── effects/            # 视觉特效系统（纯 TS，零 Cocos 依赖）
│   │   │   │   ├── ParticleSystem.ts  # 通用粒子引擎
│   │   │   │   ├── ScratchEffects.ts  # 刮除粒子（关卡级主题色）
│   │   │   │   ├── ComboEffects.ts    # 连击特效（主题化梯度）
│   │   │   │   ├── CelebrationEffects.ts # 通关庆祝（主题化烟花）
│   │   │   │   ├── SparkleEffects.ts   # 环境闪光点
│   │   │   │   └── ToolTrail.ts        # 工具拖尾特效
│   │   │   └── scene/              # 场景渲染
│   │   │       ├── SceneRenderer.ts    # 场景渲染器（背景/表面/装饰/区域图案）
│   │   │       ├── sceneConfigs.ts     # 21 关场景配置（含 stainPalette）
│   │   │       ├── decorationDrawers.ts # 装饰元素绘制库
│   │   │       └── BrightnessController.ts # 表面亮度控制
│   │   ├── core/                   # 跨领域基础设施（纯逻辑可测）
│   │   │   ├── EventBus.ts         # 事件总线（配合 events.ts 事件目录）
│   │   │   ├── events.ts           # 事件名唯一真源（禁止裸字符串）
│   │   │   ├── UIManager.ts        # 视图/弹窗显隐管理
│   │   │   ├── ObjectPool.ts       # 对象池（高频特效节点）
│   │   │   ├── Boot.ts             # 启动引导
│   │   │   ├── DeviceTier.ts       # 设备分级
│   │   │   └── RemoteConfig.ts     # 远程配置
│   │   ├── config/                 # 游戏配置
│   │   │   ├── levels.ts           # 21 关配置（含隐藏关卡）
│   │   │   ├── tools.ts            # 4 种工具配置
│   │   │   ├── achievements.ts     # 成就配置
│   │   │   ├── storyBeats.ts       # 叙事节拍配置（故事真源，勿建 JSON 双轨）
│   │   │   └── monetization.ts     # 广告配置（默认关闭）
│   │   ├── domain/                 # 纯逻辑层（无 Cocos 依赖，可独立测试）
│   │   │   ├── types.ts            # 共享类型定义
│   │   │   ├── levelRunner.ts      # 关卡运行器
│   │   │   ├── scratchCoverage.ts   # 刮除覆盖率计算（96×96 网格）
│   │   │   ├── scoring.ts          # 星级评分唯一真源（scoreLevel + explainScore）
│   │   │   ├── scoringV2.ts        # 星级评分算法（V2）
│   │   │   ├── progress.ts         # 进度模型
│   │   │   ├── zoneCoverage.ts     # 区域判定引擎
│   │   │   ├── comboRewards.ts     # 连击里程碑文案
│   │   │   ├── achievement.ts      # 成就定义
│   │   │   ├── achievementTracker.ts # 成就追踪
│   │   │   ├── coinSystem.ts       # 金币 / 商店货币
│   │   │   ├── companion.ts        # 工具伙伴逻辑
│   │   │   ├── dailyBoard.ts       # 每日挑战看板
│   │   │   ├── dailyChallenge.ts   # 每日挑战逻辑
│   │   │   ├── endlessMode.ts      # 无尽模式
│   │   │   ├── gameFlow.ts         # 游戏流程状态
│   │   │   ├── narrative.ts        # 叙事引擎
│   │   │   └── shopConfig.ts       # 商店配置
│   │   ├── platform/               # 平台桥接
│   │   │   ├── PlatformBridge.ts   # 存储/分享/震动接口
│   │   │   ├── WeChatBridge.ts     # 微信小游戏实现
│   │   │   └── OpenDataContext.ts  # 开放数据域（好友排行）
│   │   ├── services/               # 服务层
│   │   │   ├── ProgressStore.ts    # 进度存储（V2 迁移 + 防抖写入）
│   │   │   └── Analytics.ts        # 数据分析（6 项核心事件）
│   │   └── monetization/           # 商业化（默认关闭）
│   │       └── AdService.ts        # 广告服务
│   └── resources/
│       ├── stories/                # 关卡叙事 JSON（Lv1-5）
│       ├── collections/            # 收藏卡片 JSON
│       ├── commissions/            # 委托模板 JSON
│       ├── screenshots/            # 截图资源
│       └── textures/               # 图标 / 主题纹理
├── build-templates/
│   └── wechatgame/                 # 微信小游戏构建模板
├── scripts/                        # 工具脚本
│   ├── e2e-smoke.mjs               # E2E 冒烟
│   ├── render-menu-preview.mjs     # 菜单 SVG 预览（布局目检）
│   ├── render-popup-layout-preview.mjs # 弹窗布局 SVG 预览
│   └── render-ui-redesign-preview.mjs  # UI 重设计 SVG 预览
├── tests/                          # 40 个测试文件，301 个测试用例
│   ├── domain.test.ts / integration.test.ts
│   ├── scoring.test.ts / explainScore.test.ts / unlock.test.ts
│   ├── zoneCoverage.test.ts / forbiddenMask.test.ts / zoneOverlay.test.ts
│   ├── multiStage.test.ts / levelConfig.test.ts
│   ├── narrative.test.ts / narrativeIntegration.test.ts / storyBeats.test.ts
│   ├── companion.test.ts / dailyBoard.test.ts / gameFlowController.test.ts
│   ├── progressStoreMigration.test.ts / progressStoreDebounce.test.ts
│   ├── analytics.test.ts / boot.test.ts / deviceTier.test.ts
│   ├── eventBus.test.ts / uiManager.test.ts / objectPool.test.ts / remoteConfig.test.ts
│   ├── sceneRenderer.test.ts / stainGeneratorForbidden.test.ts
│   ├── particleSystem.test.ts / particleReduction.test.ts
│   ├── scratchEffects.test.ts / comboEffects.test.ts
│   ├── celebrationEffects.test.ts / sparkleEffects.test.ts
│   ├── canvasTexture.test.ts / iconDrawer.test.ts
│   ├── scrollMath.test.ts / layoutOverflow.test.ts / popupLayout.test.ts
│   ├── shopConfig.test.ts / errorFeedback.test.ts
│   └── helpers/                    # cc-shim 等测试辅助
├── outputs/                        # 上架 / 调试素材
│   ├── screenshots/                # 发布 / 备案截图
│   ├── ai-themes/                  # AI 主题资源
│   ├── release-info.html           # 发布信息
│   ├── record-filing.html          # 备案信息
│   └── minigame-avatar.svg         # 小游戏头像
├── DESIGN.md                       # 设计契约（色板/字号/间距/组件规格）
└── docs/                           # 文档
    ├── wechat-launch-checklist.md  # 微信上线核对清单
    ├── scene-setup.md              # Cocos 场景设置指南
    ├── asset-pipeline.md           # 资源流水线说明
    ├── release-pack.md             # 上架打包说明
    ├── test-report.md              # 测试报告
    ├── ui-page-spec.md             # 页面布局规格
    └── plans/                      # 规划文档
```

---

## 🚀 快速开始

### 本地运行（Cocos Creator）

1. 用 **Cocos Creator 3.8** 打开项目
2. 双击 `assets/scenes/main.scene` 打开场景
3. 点击顶部 ▶ 运行按钮

### 运行测试

```bash
npm test              # 运行全部测试
npm run typecheck     # TypeScript 类型检查（tsconfig.check.json）
npm run check         # typecheck + test 一键验证
npm test -- --verbose # 详细输出
```

**301 个测试全部通过**（40 个测试文件），覆盖：域逻辑、覆盖率计算、星级评分（含 explainScore 评语）、进度解锁、多阶段运行器、区域判定、叙事引擎、伙伴系统、成就、每日挑战、进度持久化、事件总线、UI 管理、对象池、滚动/布局数学契约（scrollMath/layoutMath）、图标绘制等。

---

## 📦 微信小游戏构建

1. Cocos Creator 菜单 → **项目** → **构建发布**
2. 平台选择 **微信小游戏**
3. 填入小游戏 AppID
4. 构建设置：
   - **压缩纹理** ✅ 开启
   - **合并图块集** ✅ 开启
   - **JS 压缩** → `压缩`
   - **Source Maps** ❌ 关闭
5. 点击 **构建**
6. 用微信开发者工具打开 `build/wechatgame/` 目录
7. 预览 → 真机测试 → 上传 → 提交审核

### ⚠️ 包体积注意

微信小游戏首包限制 **4MB**。主题纹理图片较大（约 8MB），建议在 Cocos Creator 中设置纹理压缩格式（ASTC_6x6 或 ETC2_RGB8）后再构建。

---

## 🎯 操作方式

| 操作 | 说明 |
|------|------|
| 拖动刮除 | 按住屏幕并拖动，刮除污渍区域 |
| 切换工具 | 点击底部工具栏切换不同修复工具 |
| 撤销 | 点击撤销按钮回退上一步（每局3次） |
| 完成修复 | 点击"完成修复"按钮或覆盖率达标自动通关 |
| 暂停 | 点击右上角 ⏸ 按钮暂停游戏 |

---

## 🛡️ 备案合规

| 项目 | 状态 | 说明 |
|------|------|------|
| 虚拟货币 | ❌ 无 | 游戏内无元宝/金币/钻石等虚拟货币 |
| 商城系统 | ❌ 无 | 无内购商城 |
| 兑换码 | ❌ 无 | 无兑换码功能 |
| 会员/VIP | ❌ 无 | 无会员/VIP订阅 |
| 红包/抽奖 | ❌ 无 | 无红包或抽奖功能 |
| 广告 | ⚙️ 预埋 | AdService 已预埋，首发默认关闭 |
| 诱导分享 | ❌ 无 | 无诱导分享/关注功能 |
| 品牌侵权 | ❌ 无 | 无品牌侵权内容 |

---

## 📐 技术架构

### Domain / Presentation 分层

```
domain/        ← 纯 TypeScript，零 Cocos 依赖，可直接测试
    ↓
cocos/         ← Cocos 组件层（views/ 视图类 + ui/ 通用组件 + design/ 设计系统）
    ↓
platform/      ← 平台桥接，隔离微信/浏览器差异
```

### 设计系统与布局契约

- **设计令牌**：`design/DesignTokens.ts` 是色彩/字号/间距/圆角的运行时真源，与 `DESIGN.md` 同步维护；新增视觉代码必须走令牌，禁止硬编码 `new Color(...)`
- **矢量图标**：`design/IconDrawer.ts` 提供 27 个图标（24×24 基准网格），零 cc 依赖可独立测试
- **布局契约**：`ui/layoutMath.ts` 将弹窗/卡片行布局抽为纯函数（`labelHeight = fontSize + 10`、MIN_GAP = 8px 净距），`tests/popupLayout.test.ts` 锁定行间不重叠
- **滚动组件**：`ui/ScrollList.ts` + `ui/scrollMath.ts`（纯数值层），严格整项裁剪避免半截项溢出面板

### 刮除渲染方案

放弃 Cocos 的 Mask 组件（跨平台兼容性差），改用 **54×54 视觉网格** 直接绘制：
- 覆盖率计算使用 96×96 逻辑网格（domain 层）
- 视觉渲染使用 54×54 网格（cocos 层）
- 刮除时标记受影响的格子并局部重绘，性能优异

---

## 📊 数据分析

内置 Analytics 模块，追踪 6 项核心事件：

| 事件 | 触发时机 |
|------|---------|
| `level_start` | 开始关卡 |
| `level_complete` | 完成关卡 |
| `level_fail` | 关卡失败（超时/未达标） |
| `tool_use` | 使用工具刮除 |
| `share_click` | 点击分享 |
| `collection_unlock` | 解锁图鉴/皮肤 |

---

## 📝 版本历史

- **v1.2.0** (2026-11-19) — 架构重构与 UI 布局体系
  - 视图拆分：GameApp 3100+ 行 → 770 行编排 + 7 个视图类（views/）
  - 基础设施层：core/（EventBus·UIManager·ObjectPool·Boot·DeviceTier·RemoteConfig）
  - 设计系统：DesignTokens 令牌真源 + IconDrawer 矢量图标库（27 图标）
  - UI 组件层：uiPrimitives + ScrollList 通用滚动 + scrollMath/layoutMath 纯函数布局契约
  - 全仓布局审计修复：4 CRITICAL + 11 HIGH 字体/元素重叠（每日挑战、游戏页工具栏、隐藏卡、成就面板等 17+ 处）
  - 弹窗统一 640×920，成就滚动严格整项裁剪，商店图标 Tab 分类
  - 首页功能按钮语义色重设计（accent 参数）
  - 测试 195 → 301（40 个测试文件，新增 popupLayout/scrollMath/layoutOverflow/iconDrawer/eventBus/uiManager/objectPool 等）
  - 验证流程升级：npm run check（typecheck + test）+ SVG 预览脚本布局目检

- **v1.1.0** (2026-08-01) — 系统扩展与体验重构
  - 叙事系统：NarrativeEngine + StoryBubble（Lv1-5 故事 JSON）
  - 工具伙伴系统：ToolCompanion + CompanionUI
  - 成就系统：achievements 配置 + AchievementPanel + 成就追踪
  - 每日挑战 / 委托系统：dailyChallenge / dailyBoard + commissions JSON
  - 收藏图鉴 V2：CollectionV2 + collections 卡片 JSON
  - 评分系统 V2：scoringV2 + ProgressStore v2 迁移
  - 商店 / 金币系统：shopConfig + coinSystem
  - 无尽模式：endlessMode
  - 设计系统重构：暖米色统一、首页重设计、对齐 DESIGN.md 契约
  - 测试 47 → 195（27 个测试文件）

- **v1.0.0** (2026-06-28) — 首发完整版
  - 20+1 关卡，4 种工具，6 种主题
  - 连击系统（2秒时间窗口，最小面积5格）
  - 撤销系统（3次/局，10层快照）
  - 多阶段修复流程
  - 区域判定（目标/禁区/敏感/保留）
  - 修复图鉴 + 工具皮肤收集
  - 进度持久化（版本管理 + 容错）
  - 音频 + 震动反馈
  - 新手引导
  - 广告预埋（默认关闭）
  - 47/47 测试通过

- **v0.9.0** (2026-06-27) — 域逻辑完成，7/7 测试通过

---

## 👨‍💻 开发者

修复大师工作室

## 📄 License

MIT
