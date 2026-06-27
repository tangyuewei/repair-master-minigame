# 万能修复大师

Cocos Creator 3.8 LTS + TypeScript 微信小游戏，一款治愈系修复模拟游戏。

## 项目状态

✅ **功能完整可上线** — 所有核心系统已实现并通过测试，可直接在 Cocos Creator 中运行。

| 模块 | 状态 | 说明 |
|---|---|---|
| 关卡配置 | ✅ 20关 | 4章×5关，6种修复主题轮换 |
| 工具系统 | ✅ 4种 | 刮刀/刷子/海绵/滚筒，星级解锁 |
| 刮除引擎 | ✅ 完成 | 网格瓦片实时刮除，覆盖率计算 |
| 星级评分 | ✅ 完成 | 速度+准确度+连击，5星评级 |
| 收集图鉴 | ✅ 完成 | 20关图鉴+4工具皮肤+场景解锁 |
| 进度存储 | ✅ 完成 | PlatformBridge 持久化，微信/浏览器双环境 |
| 数据分析 | ✅ 完成 | 6项埋点事件（level_start/complete/fail/tool_use/share/collection） |
| 广告系统 | ✅ 预埋 | 双倍星星入口，默认关闭 |
| 分享功能 | ✅ 完成 | 微信分享战绩卡片 |
| 震动反馈 | ✅ 完成 | 刮除触觉反馈，按工具配置 |
| 设置面板 | ✅ 完成 | 声效/震动开关+重置进度 |
| 暂停菜单 | ✅ 完成 | 继续/重开/返回主页 |
| 加载界面 | ✅ 完成 | 资源预加载进度条 |
| 新手引导 | ✅ 完成 | 第1关首次进入操作提示 |

## 本地验证

```bash
npm test
```

15个测试全部通过，覆盖域逻辑、平台集成、广告逻辑、进度持久化。

```bash
# 运行测试并查看覆盖率
npm test -- --verbose
```

## Cocos Creator 运行

### 方式一：直接打开场景（推荐）

1. 用 Cocos Creator 3.8 打开项目
2. 在资源管理器中双击 `assets/scenes/main.scene`
3. 点击顶部 ▶ 运行按钮

场景已预置：Canvas（720×1280）+ Camera + GameRoot（已挂载 GameApp）

### 方式二：手动挂载

如果场景文件格式不兼容：

1. 菜单「文件 → 新建场景 → 2D」
2. 右键 Canvas → 创建空节点 → 命名 `GameRoot`
3. 选中 GameRoot → 添加组件 → 搜索 `GameApp`
4. 点 ▶ 运行

## 项目结构

```
assets/
├── scenes/
│   └── main.scene              # 主场景（可直接运行）
├── scripts/
│   ├── cocos/                  # Cocos 组件
│   │   ├── GameApp.ts         # 主控制器（程序化构建全部UI）
│   │   ├── ScratchBoard.ts    # 刮除面板组件
│   │   ├── GameContext.ts     # 平台服务集成层
│   │   └── AudioManager.ts    # 音频管理器
│   ├── config/                 # 游戏配置
│   │   ├── levels.ts         # 20关配置
│   │   ├── tools.ts          # 4种工具配置
│   │   └── monetization.ts   # 广告配置（默认关闭）
│   ├── domain/                 # 纯逻辑层（无Cocos依赖）
│   │   ├── levelRunner.ts    # 关卡运行器
│   │   ├── scratchCoverage.ts # 刮除覆盖率计算
│   │   ├── scoring.ts        # 星级评分
│   │   └── progress.ts       # 进度模型
│   ├── platform/               # 平台桥接
│   │   ├── PlatformBridge.ts  # 存储/分享/震动接口
│   │   └── WeChatBridge.ts    # 微信小游戏实现
│   ├── services/               # 服务层
│   │   ├── ProgressStore.ts   # 进度存储
│   │   └── Analytics.ts       # 数据分析
│   └── monetization/           # 商业化
│       └── AdService.ts       # 广告服务
└── resources/
    └── textures/
        └── themes/             # 6张主题修复后图片
            ├── wall.png        # 墙面
            ├── sticker.png     # 贴纸
            ├── hole.png        # 墙洞
            ├── floor.png       # 地板
            ├── furniture.png   # 家具
            └── phone.png       # 手机

outputs/
└── screenshots/                # 上架截图（见下方）

docs/
├── wechat-launch-checklist.md  # 微信上线核对清单
└── scene-setup.md              # Cocos 场景设置指南
```

## 上架素材

`outputs/screenshots/` 包含微信小游戏发布和备案所需全部图片：

| 文件 | 用途 | 尺寸 |
|---|---|---|
| `icon-144x144.png` | 小游戏图标 | 144×144 |
| `screenshot-main-menu.png` | 发布截屏1：主菜单 | 1080×1920 |
| `screenshot-gameplay.png` | 发布截屏2：游戏核心 | 1080×1920 |
| `screenshot-result.png` | 发布截屏3：结算界面 | 1080×1920 |
| `screenshot-collection.png` | 发布截屏4：图鉴系统 | 1080×1920 |
| `screenshot-tools.png` | 发布截屏5：工具展示 | 1080×1920 |
| `screenshot-settings.png` | 备案用：设置界面 | 1080×1920 |

> **注意**：截图由 Pillow 生成的高保真模拟图，正式上架前建议在真机上运行游戏后重新截图。

## 发布信息

详见 `outputs/release-info.html`（名称/图标/描述/类目/关键词/版本信息/提审流程）。

## 备案信息

详见 `outputs/record-filing.html`（场景描述/玩法说明/系统功能说明，可直接复制粘贴到备案表单）。

## 微信小游戏构建

1. Cocos Creator 菜单「项目 → 构建发布」
2. 平台选择「微信小游戏」
3. 填入小游戏 AppID
4. 点击「构建」
5. 构建完成后用微信开发者工具打开 `build/wechatgame/` 目录
6. 预览 → 真机测试 → 上传 → 提交审核

## 技术栈

- **引擎**：Cocos Creator 3.8 LTS
- **语言**：TypeScript（Node 22 内置类型擦除，无外部编译依赖）
- **测试**：Node内置测试框架（`--test`）
- **存储**：wx.setStorageSync（微信）/ localStorage（浏览器）
- **分析**：自定义 Analytics 模块，6项核心事件
- **广告**：AdService 预埋，首发全部关闭

## 游戏设计

### 核心循环

```
选择关卡 → 刮除污渍 → 达标结算 → 星级评分 → 解锁下关/收集
```

### 操作方式

- 手指拖动刮除污渍
- 底部工具栏切换工具（选对工具效率更高）
- 覆盖率达标（70%）自动通关

### 策略深度

- 每种污渍有最佳工具（用错不计数）
- 连击数提升评分
- 错误操作扣除连击
- 时间影响星级

## 备案合规

- ✅ 无虚拟货币
- ✅ 无商城/内购
- ✅ 无VIP/会员
- ✅ 无红包/抽奖
- ✅ 广告代码预埋但首发全关闭
- ✅ 无诱导分享/关注
- ✅ 无品牌侵权内容

## 开发者

修复大师工作室

## 版本历史

- **v1.0.0** (2026-06-28) — 首发完整版，全部功能实现，15/15测试通过
- **v0.9.0** (2026-06-27) — 域逻辑完成，7/7测试通过
