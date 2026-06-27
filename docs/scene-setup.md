# 万能修复大师 - Cocos Creator 场景设置指南

## 🎯 快速开始（3步搞定）

### 方式A：使用预置场景（推荐）

1. **打开场景文件**：在 Cocos Creator 左侧「资源管理器」中，双击 `assets/scenes/main.scene`
2. **等待编译**：编辑器底部状态栏显示编译完成
3. **点击运行** ▶ 按钮

场景中已预置：
- Canvas (720×1280 竖屏)
- Camera (正交投影，orthoHeight=640)
- GameRoot 节点（已挂载 GameApp 脚本）

### 方式B：手动创建（备用）

如果预置场景无法打开，按以下步骤：

1. 菜单「文件 → 新建场景 → 选择 2D」
2. 在层级管理器中，右键 Canvas → 创建空节点 → 命名 `GameRoot`
3. 选中 GameRoot → 属性检查器 → 添加组件 → 搜索 `GameApp`
4. 点击 ▶ 运行

## 🎮 游戏玩法

### 主菜单
- 20个关卡以3列网格排列
- 第1-5关默认解锁（第1章）
- 后续关卡需要累计星数：第2章需8★，第3章需16★，第4章需24★
- 点击关卡卡片进入游玩

### 游玩界面
- 中央600×600修复面板
- 底层显示修复后的干净图片（AI生成的主题纹理）
- 上层24×24网格瓦片（深色污渍）
- **用鼠标/手指拖动**面板即可刮除污渍瓦片
- 顶部进度条显示覆盖率
- 达到目标覆盖率自动通关

### 工具系统
- 底部工具栏显示已解锁的工具
- 第1关可用：基础刮刀、软毛刷
- 累计8★解锁：软毛刷
- 累计18★解锁：清洁海绵
- 累计32★解锁：修复滚筒
- 使用非关卡允许的工具会触发"错误"

### 结算界面
- 1-5星评分动画
- 显示覆盖率、时间、错误数、连击数
- 通关后可解锁图鉴/皮肤/场景
- 点击「下一关」继续

## 🖼️ 图片素材

6种主题修复后图片已生成到 `assets/resources/textures/themes/`：
- `wall.png` - 墙壁翻新（暖米色油漆墙）
- `sticker.png` - 贴纸清理（浅橡木面板）
- `hole.png` - 墙洞修补（白色石膏墙）
- `floor.png` - 地板护理（蜜色橡木地板）
- `furniture.png` - 家具翻新（胡桃木家具）
- `phone.png` - 手机清洁（蓝紫渐变壁纸屏幕）

图片通过 `resources.load()` 动态加载。如果加载失败（如编辑器未导入资源），游戏自动回退到纯色 Graphics 背景。

## 📁 文件结构

```
assets/
├── scenes/
│   ├── main.scene           # 预置场景（含Canvas+Camera+GameRoot+GameApp）
│   └── main.scene.meta
├── resources/
│   └── textures/
│       └── themes/          # 6张主题图片
│           ├── wall.png
│           ├── sticker.png
│           ├── hole.png
│           ├── floor.png
│           ├── furniture.png
│           └── phone.png
└── scripts/
    └── cocos/
        ├── GameApp.ts       # 主控制器（自动创建Canvas/Camera、加载图片、构建UI）
        ├── ScratchBoard.ts  # 刮除面板（支持Sprite图片+瓦片隐藏）
        └── RepairGameRoot.ts # 原型组件（保留）
```

## ⚠️ 常见问题

### Q: 打开 main.scene 后黑屏？
A: 等待编辑器编译完成（底部状态栏）。如果仍黑屏，检查 GameRoot 节点上是否有 GameApp 组件。

### Q: 图片没有显示，只有纯色背景？
A: 确认 `assets/resources/textures/themes/` 目录下有6张PNG图片。Cocos 需要导入资源后才能加载。在编辑器中右键 resources 文件夹 → 刷新。

### Q: 触摸/鼠标没有反应？
A: 确认 GameRoot 节点在 Canvas 下，且 layer 设置为 UI_2D (33554432)。

### Q: TypeScript 编译报错？
A: 确保使用 Cocos Creator 3.8.x。如果 `.ts` 扩展名 import 报错，尝试在 tsconfig.json 中将 `moduleResolution` 改为 `"node"`。

### Q: 运行后看到 "Cannot read property 'cameraComponent' of null"？
A: 场景中可能没有 Camera 节点。GameApp 的 `ensureCanvas()` 方法会自动创建 Camera，但如果手动修改了场景，请确保 Canvas 下有 Camera 节点。

## 🔧 技术细节

### 自动 Canvas 创建
GameApp 在 `onLoad()` 中调用 `ensureCanvas()`：
1. 检查场景中是否已有 Canvas 节点
2. 如果没有，自动创建 UICamera (正交投影) + Canvas (引用相机)
3. 将 GameRoot 节点设为 Canvas 的子节点

### 图片异步加载
GameApp 在 `onLoad()` 中调用 `preloadTextures()`：
1. 并行加载6张主题图片的 SpriteFrame
2. 加载完成后自动进入主菜单
3. 如果3秒内未加载完成，强制进入主菜单（使用纯色回退）

### 刮除机制
ScratchBoard 使用两层结构：
- **底层 (cleanLayer)**：Sprite 组件显示主题图片（或 Graphics 纯色回退）
- **上层 (dirtyLayer)**：24×24 网格瓦片，每个有 UIOpacity 组件
- 手指/鼠标拖动时，对应区域的瓦片 opacity 设为0，露出底层图片
- 覆盖率通过 ScratchCoverage 96×96 精度网格计算
