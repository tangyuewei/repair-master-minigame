# 关卡视觉优化设计文档 — 卡通趣味场景系统

> **日期：** 2026-07-02
> **状态：** 待实施
> **前置依赖：** 视觉特效系统（ParticleSystem + ScratchEffects + ComboEffects + CelebrationEffects）

## 1. 背景与目标

### 1.1 问题

当前 21 个关卡的视觉体验高度同质化：

- **同主题关卡视觉无差异：** "厨房油污大战"（Lv1）和"别墅外墙大翻新"（Lv17）都是 `wall` 主题，看到的污渍颜色和背景几乎一样
- **缺少场景辨识度：** 玩家无法通过视觉感知"我在修厨房"还是"我在修浴室"
- **刮除前后无对比感：** 刮掉污渍后露出的是纯色反色，没有"修复前 vs 修复后"的成就感
- **标题与视觉脱节：** 关卡标题写着"爷爷的老藤椅"，但画面上看不到任何藤椅元素

### 1.2 目标

在不增加包体（微信小游戏 4MB 限制，零贴图资源）的前提下，通过程序化 Graphics 绘制实现：

1. **每个关卡有独特的视觉场景** — 卡通趣味风格的背景装饰和干净表面
2. **污渍配色与场景匹配** — 厨房油污是黄褐色、浴室水垢是灰绿色
3. **刮除前后有强烈对比** — 刮掉污渍后看到干净场景的简笔画，配合闪亮粒子效果
4. **提升通关成就感** — 覆盖率越高画面越明亮，完成时有闪光效果

### 1.3 不做的事（YAGNI）

- 不做关卡间过渡动画
- 不做背景音效变化
- 不做动态背景（飘动的窗帘等）
- 不改变刮除核心机制和覆盖率计算逻辑

## 2. 架构设计

### 2.1 三层渲染架构

改造 ScratchBoard 的渲染层级：

```
ScratchBoard 渲染层级（从底到顶）：
┌─────────────────────────────────────┐
│ 5. TouchLayer（触摸事件）            │  现有，不变
│ 4. ToolCursor（工具光标）            │  现有，不变
│ 3. DirtRender（污渍覆盖层）          │  改造：颜色从 sceneConfig 读取
│ 2. ZoneOverlay（区域可视化）         │  现有，不变
│ 1. CleanLayer（干净场景层）          │  ★ 改造：SceneRenderer 绘制干净场景
│ 0. BackgroundLayer（背景装饰层）     │  ★ 新增：场景氛围背景
└─────────────────────────────────────┘
```

- **BackgroundLayer（新增）：** 在 ScratchBoard 底层绘制场景氛围背景色和边框装饰
- **CleanLayer（改造）：** 从当前的纯色反色 → SceneRenderer 绘制的干净场景简笔画
- **DirtRender（改造）：** 污渍颜色从 sceneConfig 的 `stainPalette` 读取，而非固定的 `THEME_DIRTY_COLORS`

### 2.2 核心组件

```
SceneRenderer（主渲染器）
├── sceneConfigs.ts（21 关场景配置数据）
├── decorationDrawers.ts（装饰元素绘制函数库）
└── SparkleEffects.ts（刮除闪亮粒子效果）
```

**零 Cocos 依赖原则：** 所有新文件均为纯 TypeScript，使用 `ParticleColor` 和 `ParticleGraphics` 接口（与现有特效系统一致）。只有 ScratchBoard.ts 中创建 Graphics 组件并注入。

### 2.3 数据流

```
sceneConfigs.ts → SceneConfig（每关配置）
                        ↓
              SceneRenderer.renderCleanLayer(config, graphics)
              SceneRenderer.renderBackground(config, graphics)
                        ↓
              StainGenerator 读取 config.stainPalette 生成污渍颜色
                        ↓
              SparkleEffects 在刮除时发射闪亮粒子
```

## 3. 场景配置设计

### 3.1 SceneConfig 接口

```typescript
interface SceneConfig {
  /** 关卡 ID */
  levelId: string;
  /** 主题 */
  theme: RepairTheme;
  /** 关卡标题 */
  title: string;

  /** 背景层主色调 */
  bgColor: ParticleColor;
  /** 背景层辅助色（边框/装饰） */
  bgAccentColor: ParticleColor;

  /** 干净表面主色 */
  cleanColor: ParticleColor;
  /** 干净表面线条色 */
  cleanLineColor: ParticleColor;

  /** 污渍配色方案 */
  stainPalette: StainPalette;

  /** 场景装饰元素列表 */
  decorations: SceneDecoration[];
}

interface StainPalette {
  /** 污渍基色 */
  baseColor: ParticleColor;
  /** 污渍团块色（更深/更脏） */
  blobColor: ParticleColor;
  /** 污渍散点色（霉点/顽固污渍） */
  speckleColor: ParticleColor;
}

interface SceneDecoration {
  /** 装饰类型，对应 decorationDrawers 中的绘制函数 */
  type: string;
  /** 归一化位置 (0~1) */
  position: { x: number; y: number };
  /** 归一化尺寸 (0~1) */
  size: { w: number; h: number };
  /** 装饰主色 */
  color: ParticleColor;
  /** 装饰线条色 */
  lineColor: ParticleColor;
}
```

### 3.2 21 关场景配置表

#### 第 1 章：入门（家庭场景）

| 关卡 | 场景 | 背景色 | 干净表面 | 装饰元素 |
|------|------|--------|----------|----------|
| Lv1 厨房油污 | 厨房 | 暖米黄 `#F5E6C8` | 白色瓷砖 `#FAFAFA` | 灶台轮廓、锅铲架、暖光灯 |
| Lv2 贴纸杰作 | 儿童房 | 浅粉蓝 `#D4E8F0` | 淡蓝墙面 `#E8F4F8` | 星星墙贴、玩具熊、气球 |
| Lv3 墙上窟窿 | 客厅 | 暖灰白 `#EDE8E0` | 米白墙面 `#F8F4EE` | 相框、沙发轮廓、盆栽 |
| Lv4 地板痕迹 | 客厅地板 | 深木棕 `#8B6914` | 亮木色 `#D4A84B` | 木纹纹理线条、踢脚线 |
| Lv5 老藤椅 | 书房 | 深棕暖色 `#5C4033` | 原木色 `#C4A882` | 书架轮廓、椅腿雕花、台灯 |

#### 第 2 章：进阶

| 关卡 | 场景 | 背景色 | 干净表面 | 装饰元素 |
|------|------|--------|----------|----------|
| Lv6 浴室瓷砖 | 浴室 | 浅蓝绿 `#B8D8D8` | 白色瓷砖 `#F0F8F8` | 浴缸轮廓、花洒、镜子 |
| Lv7 车窗贴纸 | 车内 | 深灰蓝 `#3A4A5C` | 透明玻璃色 `#C8D8E8` | 车窗框、后视镜、阳光 |
| Lv8 裂缝修补 | 老房外墙 | 暖灰 `#B0A898` | 乳白墙面 `#F0E8DC` | 砖缝纹理、藤蔓、壁灯 |
| Lv9 木地板重生 | 阳台 | 天蓝灰 `#A8C0D0` | 暖木色 `#C89858` | 花盆、栏杆、晾衣绳 |
| Lv10 梳妆台 | 卧室 | 玫瑰粉 `#E8C8C8` | 象牙白 `#FFF8F0` | 镜面反光、化妆品轮廓、花瓶 |

#### 第 3 章：精通

| 关卡 | 场景 | 背景色 | 干净表面 | 装饰元素 |
|------|------|--------|----------|----------|
| Lv11 手机碎屏 | 桌面 | 深蓝灰 `#2C3E50` | 亮银灰 `#D0D8E0` | 手机边框、耳机、铅笔 |
| Lv12 外墙涂鸦 | 街角 | 砖红 `#A0522D` | 米白墙面 `#F0E8D8` | 砖墙纹理、窗户、树 |
| Lv13 冰箱贴纸 | 厨房 | 银白 `#E0E4E8` | 不锈钢色 `#C8CCD0` | 磁铁、便签、水果磁贴 |
| Lv14 天花板漏水 | 客厅 | 灰蓝 `#7088A0` | 纯白 `#F8F8FF` | 水渍痕迹、吸顶灯、蛛网 |
| Lv15 楼梯扶手 | 楼道 | 暖棕 `#8B7355` | 抛光木色 `#C8A870` | 栏杆柱、挂画、壁灯 |

#### 第 4 章：大师

| 关卡 | 场景 | 背景色 | 干净表面 | 装饰元素 |
|------|------|--------|----------|----------|
| Lv16 平板清洁 | 办公桌 | 科技蓝 `#1A2A40` | 镜面黑 `#1A1A2E` | 键盘轮廓、鼠标、咖啡杯 |
| Lv17 别墅外墙 | 别墅 | 暖石色 `#C8B898` | 乳白外墙 `#F8F0E0` | 窗框×3、花坛、大门 |
| Lv18 全屋地板 | 全屋 | 深胡桃 `#4A3520` | 亮橡木 `#B8860B` | 木纹方向线、门槛、地暖标识 |
| Lv19 百年古宅 | 古宅 | 暗红棕 `#4A2020` | 古木色 `#8B6914` | 灯笼×2、雕花窗、古锁 |
| Lv20 神殿壁画 | 神殿 | 暗金 `#2A2010` | 砂岩色 `#D2B48C` | 石柱×2、壁画框、神秘符文 |
| Lv21 芯片级修复 | 实验室 | 深蓝黑 `#0A0A1A` | 镜面银 `#C0C8D0` | 显微镜、芯片图案、电路纹 |

### 3.3 污渍配色差异化

同主题不同关卡的污渍颜色反映不同的"脏"法：

| 关卡 | 污渍基色 | 团块色 | 散点色 | 脏的类型 |
|------|----------|--------|--------|----------|
| Lv1 厨房 | 黄褐 `(180,150,80)` | 深棕 `(120,90,40)` | 暗黄 `(150,120,50)` | 油渍 |
| Lv6 浴室 | 灰绿 `(140,160,140)` | 深绿 `(80,100,80)` | 白灰 `(180,180,170)` | 水垢 |
| Lv12 外墙 | 灰白 `(200,195,185)` | 多彩偏移 `±40 RGB` | 深色残迹 `(80,75,70)` | 喷漆涂鸦（基色为墙面灰，团块叠加彩色偏移模拟喷漆残留） |
| Lv14 天花板 | 灰蓝 `(100,110,130)` | 深蓝灰 `(60,70,90)` | 暗绿 `(80,100,80)` | 水渍发霉 |
| Lv19 古宅 | 暗棕 `(80,50,30)` | 深黑棕 `(40,25,15)` | 灰绿 `(70,80,60)` | 年代积尘 |

## 4. 刮除前后对比效果

### 4.1 CleanLayer 改造

CleanLayer 由 SceneRenderer 绘制干净场景的卡通简笔画：

**绘制规则：**
- 底色：使用 `cleanColor` 填充整个面板
- 场景元素：使用 `cleanLineColor` 绘制简洁的几何线条（线宽 2-3px）
- 风格：圆润、可爱、简约（卡通趣味风）
- 元素数量：每关 5-12 个装饰对象

**示例 — Lv1 厨房干净层：**
- 底色：白色瓷砖（细网格线 `#E8E0D0`，间距 30px）
- 灶台：两个同心圆（炉灶）+ 矩形（灶台边框）
- 角落：小瓷砖花纹（十字形装饰）
- 整体感觉：干净、明亮、令人愉悦

### 4.2 BackgroundLayer 氛围背景

在 ScratchBoard 底层绘制场景氛围：
- 使用 `bgColor` 填充整个面板作为底色
- 四角绘制 `bgAccentColor` 的装饰花纹（简单的弧线/圆点组合）
- 边框使用 `bgAccentColor` 绘制圆角矩形框线（线宽 3px）

### 4.3 刮除闪亮效果（SparkleEffects）

当一块污渍被刮掉时，在刮除区域边缘产生闪亮粒子：

```typescript
class SparkleEffects {
  // 粒子上限 30
  // 形状：star（星形）
  // 颜色：白色/金色交替
  // 大小：4-8px → 0px
  // 生命周期：200-400ms
  // 速度：30-60px/s（缓慢飘散）
  // 重力：0（无重力，纯飘散）
}
```

触发时机：每次 `processScratch()` 成功刮除 ≥5 个格子时，在刮除中心点发射 2-3 个闪亮粒子。

### 4.4 覆盖率亮度渐变

CleanLayer 的亮度随覆盖率提高而增加：

| 覆盖率 | CleanLayer 亮度系数 | 视觉效果 |
|--------|---------------------|----------|
| 0-30% | 0.70 | 略暗，"还没怎么清理" |
| 30-70% | 0.85 | 中等亮度，"正在变干净" |
| 70-100% | 1.00 | 完全明亮，"焕然一新！" |

实现方式：在 SceneRenderer 绘制 CleanLayer 时，所有颜色乘以亮度系数。覆盖率变化时重新绘制 CleanLayer（仅在覆盖率跨越阈值时触发，不是每帧重绘）。

### 4.5 通关闪光效果

通关瞬间（coverage >= target）由 `ScratchBoard` 触发闪光效果：
- 使用 ScratchBoard 已有的 `dirtRenderGfx`（或新增一个 `flashGfx` Graphics 组件）绘制白色半透明覆盖层
- alpha 从 0.6 → 0（300ms 淡出，通过 `update(dt)` 驱动）
- 配合已有的 CelebrationEffects 烟花效果
- 闪光状态由 ScratchBoard 内部的 `flashAlpha` 字段控制，`update(dt)` 中递减至 0 后停止绘制

## 5. 文件清单

### 5.1 新增文件

| 文件路径 | 职责 | 预估行数 |
|----------|------|----------|
| `assets/scripts/cocos/scene/SceneRenderer.ts` | 主渲染器，读取 SceneConfig 绘制 BackgroundLayer 和 CleanLayer | ~150 行 |
| `assets/scripts/cocos/scene/sceneConfigs.ts` | 21 关的场景配置数据（SceneConfig 数组） | ~300 行 |
| `assets/scripts/cocos/scene/decorationDrawers.ts` | 装饰元素绘制函数库（灶台、浴缸、木纹等 20+ 种） | ~250 行 |
| `assets/scripts/cocos/effects/SparkleEffects.ts` | 刮除闪亮粒子效果 | ~80 行 |
| `tests/sceneRenderer.test.ts` | SceneRenderer 单元测试 | ~100 行 |
| `tests/sparkleEffects.test.ts` | SparkleEffects 单元测试 | ~60 行 |

### 5.2 修改文件

| 文件路径 | 改动内容 |
|----------|----------|
| `assets/scripts/cocos/ScratchBoard.ts` | 引入 SceneRenderer，新增 BackgroundLayer，改造 CleanLayer，集成 SparkleEffects |
| `assets/scripts/cocos/StainGenerator.ts` | 污渍颜色从 SceneConfig.stainPalette 读取 |
| `assets/scripts/cocos/GameApp.ts` | THEME_COLORS 更新为关卡级颜色，传递 sceneConfig 给 ScratchBoard |

### 5.3 不变文件

- `assets/scripts/cocos/effects/ParticleSystem.ts` — 粒子引擎不变
- `assets/scripts/cocos/effects/ScratchEffects.ts` — 刮除碎片特效不变
- `assets/scripts/cocos/effects/ComboEffects.ts` — 连击特效不变
- `assets/scripts/cocos/effects/CelebrationEffects.ts` — 庆祝特效不变
- `assets/scripts/domain/*` — 域逻辑完全不变

## 6. 性能约束

- **零贴图资源：** 全部 Graphics API 程序化绘制，不增加包体
- **一次性绘制：** CleanLayer 和 BackgroundLayer 在 `setup()` 时绘制一次，不在 `update()` 中重绘
- **亮度重绘：** 仅在覆盖率跨越 30%/70% 阈值时重绘 CleanLayer（最多 2 次）
- **装饰元素上限：** 每关 5-12 个装饰对象，每个对象 3-8 条 Graphics 指令
- **SparkleEffects 粒子上限：** 30 个（远少于其他特效的 60-100）
- **sceneConfigs.ts 数据量：** ~300 行纯数据，编译后约 8KB

## 7. 测试策略

### 7.1 新增测试

- `tests/sceneRenderer.test.ts`：
  - 验证每个 sceneConfig 的 bgColor/cleanColor 不为空
  - 验证 decorations 数组非空且位置在 0~1 范围内
  - 验证 stainPalette 颜色值在 0~255 范围内
  - Mock Graphics 验证绘制调用次数

- `tests/sparkleEffects.test.ts`：
  - 验证粒子发射（emit 后 particleCount > 0）
  - 验证粒子上限 30
  - 验证 clear 清除所有粒子
  - 验证 update 推进粒子生命周期

### 7.2 回归测试

- 现有 84 个测试全部保持通过
- StainGenerator 的改动不破坏现有污渍生成逻辑（通过 stainPalette 向后兼容）

## 8. 实施顺序（建议）

1. **SparkleEffects** — 最小独立单元，纯特效，不影响现有逻辑
2. **SceneRenderer + sceneConfigs + decorationDrawers** — 核心渲染系统
3. **ScratchBoard 集成** — 引入 SceneRenderer，改造 CleanLayer，新增 BackgroundLayer
4. **StainGenerator 改造** — 污渍颜色从 sceneConfig 读取
5. **覆盖率亮度渐变 + 通关闪光** — 最后添加视觉反馈增强
