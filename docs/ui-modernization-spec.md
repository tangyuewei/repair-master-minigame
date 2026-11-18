# UI 现代化改造规范（v2 · 温润墨绿）

> 本文是《修复大师》UI 改造的**使用规范**，供后续新增 UI 时遵循。
> 运行时色值真源：`assets/scripts/cocos/design/DesignTokens.ts`（改色改那里，不要改视图代码）。
> 契约对照：`DESIGN.md`。

## 一、核心原则

| 原则 | 说明 |
|---|---|
| 单一真源 | 所有色值/字号/圆角来自 `DesignTokens.ts`，视图层禁止 `new Color(...)` 硬编码 |
| 令牌派生 | 需要变体色用 `withAlpha(令牌, alpha)` / `lerpColor(a, b, t)`，**不修改令牌实例** |
| 治愈基调 | 冷调近白底 + 墨绿主色 + 琥珀强调。深色仅用于结算页等"沉浸时刻" |
| 语义先行 | 颜色按语义命名（`brand.primary` / `text.muted`），不按外观命名（`green` / `gray`） |
| 可验证 | 改布局必须跑 `scripts/render-menu-preview.mjs` 渲染验证，不能只靠推理 |

## 二、色彩令牌

### 品牌
| 令牌 | 值 | 用途 |
|---|---|---|
| `brand.primary` | `#1F7A5C` | 主按钮、标题栏、CTA、站点圆点 |
| `brand.primaryDark` | `#12563F` | 标题栏装饰条、深色面板底 |
| `brand.primaryLight` | `#7FC9A6` | 高亮、呼吸动画、描边 |
| `brand.accent` | `#E8A13A` | 星星、奖励、通关金框 |
| `brand.accentDark` | `#B8761E` | 白底上的金色文字 |
| `brand.coral` | `#E4785F` | 热度、连击、"再来一次" |

### 表面 / 文字
| 令牌 | 值 | 用途 |
|---|---|---|
| `surface.page` | `#F6F8F4` | 页面背景（渐变起点） |
| `surface.pageDark` | `#E9EEE8` | 页面背景（渐变终点） |
| `surface.card` | `#FFFFFF` | 卡片表面 |
| `surface.sunken` | `#EEF2EC` | 凹陷态、禁用态、次要按钮底 |
| `text.primary` | `#20302A` | 主文字 |
| `text.secondary` | `#5C6B63` | 次要文字 |
| `text.muted` | `#8A9B91` | 弱化文字、未解锁提示 |
| `text.onBrand` | `#FFFFFF` | 品牌底上的白字 |
| `text.onDark` | `#E0E9E4` | 深色面板上的浅字 |

### 语义
`semantic.success` `#1F7A5C`｜`semantic.danger` `#D9574F`｜`semantic.warning` `#E4913C`｜`semantic.info` `#3A7ABE`｜`semantic.special` `#7E5FBE`

## 三、字号（8 级）

`xs 14`｜`sm 18`｜`base 22`｜`md 26`｜`lg 32`｜`xl 40`｜`xxl 52`｜`display 64`

用 `Tokens.fontSize.*`，不要写字面量。

## 四、圆角与间距

- 圆角：`sm 8`｜`md 14`｜`lg 18`｜`xl 26`｜`nav 32`｜`full 999`
- 间距：`s1 4`｜`s2 8`｜`s3 12`｜`s4 16`｜`s5 20`｜`s6 24`｜`s8 32`
- 卡片统一 `radius.lg`；胶囊按钮 `radius.xl`；主按钮 `radius.full`

## 五、组件规范

### 标题栏
- 高 100px，底部 3px `brand.primaryDark` 装饰条 + 2px 阴影
- 渐变用 `drawTitleBarGradient()`，不要自己算色
- 标题 `fontSize.lg` 白字居中，副标题 `fontSize.sm` `brand.primaryLight`

### 主按钮
- 实心 `brand.primary`，圆角 `radius.full`，白字 `fontSize.md`
- 尺寸 280×58 或 240×64

### 次要按钮
- 底 `surface.sunken`，字 `text.primary`
- 文字色需手动覆盖（`createButton` 默认白字）

### 玻璃质感功能按钮
`createMenuFuncButton()`：半透明白底 `withAlpha(surface.card, 40)` + `brand.primaryLight` 描边 + 矢量图标

### 关卡旅程卡（P2 新）
- 尺寸 560×108，间距 12，圆角 `radius.lg`
- 卡片中心 x=40（左边缘 -240 / 右边缘 320，安全区 ±360）
- 站点圆点独立节点，位于 x=-251（卡片左边缘外侧 11px）
- 已通关 3★+ 金色描边 `brand.accent`；未解锁 `surface.sunken` 灰底 + 空心站点

## 六、矢量图标

`IconDrawer.ts` 提供 27 个图标，24×24 基准网格，调用前设置好 `gfx.fillColor` / `strokeColor` / `lineWidth`。

```ts
import { drawIcon, type IconName } from './design/IconDrawer.ts';

gfx.fillColor = C.text.onBrand;
gfx.strokeColor = C.text.onBrand;
gfx.lineWidth = 2.2;
drawIcon(gfx, 'settings', 0, 12, 34);
```

**功能类**：`settings` `gift` `trophy` `book` `lock` `coin` `calendar` `infinity` `shop` `play` `refresh` `home` `eye` `share`
**工具类**：`scraper` `brush` `sponge` `roller`
**状态类**：`diamond` `bolt` `check` `timer` `palette` `sparkle` `speaker` `vibrate` `music`

新增图标步骤：① `IconName` 加成员 → ② `switch` 加 case → ③ `ALL_ICON_NAMES` 加名字 → ④ 更新 `tests/iconDrawer.test.ts` 期望值。

### 图标+文字按钮

```ts
this.createIconTextButton(parent, 'Name', 'shop', '商店', 200, 50, onClick);
```

排版规则：**图标+文字作为一组整体居中**

```
size       = min(h * 0.5, 30)
gap        = size * 0.4
textWidth  = text.length * (fontSize.md * 0.95)
groupWidth = size + gap + textWidth
groupLeft  = -groupWidth / 2
iconCenter = groupLeft + size / 2
labelCenter= groupLeft + size + gap + textWidth / 2
```

⚠️ 常见错误：把「相对偏移」当「绝对坐标」用 → 图标飞出按钮 80~300px。

## 七、Cocos 新建节点三铁律

1. **同一 Node 不可重复 `addComponent` 同类型**——第二次返回 `null`，后续赋值直接 TypeError 崩溃。
   需要第二套绘制就用独立子节点（参考 `createJourneyStation`）。
2. **必须 `setParent(parent)`**——漏掉不报错，但节点不在场景里，整块 UI 静默不可见。
3. **坐标系 y 向上**——布局必须自上而下锚定基准点，不要凭感觉给 Y 值。

### 菜单垂直基准点（720×1280）
```
标题栏底      535
功能按钮中心  479   （高 80）
统计栏中心    405   （高 44）
模式按钮中心  346   （高 50，底 321）
章节标题中心  272   （高 56）
首张卡片中心  176
末张卡片底   -358
翻页导航中心 -540   （高 64）
```

## 八、动效

`Tokens.motion`：`fast 0.15`｜`normal 0.25`｜`slow 0.35`｜`celebrate 0.5`

- 按钮按压：`TOUCH_START` 缩至 0.95（fast/sineOut），`TOUCH_END`/`TOUCH_CANCEL` 恢复（normal/backOut）
- **按压动效不得改变 onClick 的触发时机**，保持游戏逻辑即时性
- 进场动效用 `backOut`；用 `tween(node).stop()` 避免与既有动画冲突

## 九、验证流程

```bash
npm test                                    # 199 例，domain 层
node --experimental-strip-types --check <file>   # 语法层（无 tsc 项目）
node scripts/render-menu-preview.mjs        # 布局层，生成 SVG 预览并检查越界
```

改菜单布局后务必跑第 3 条，并把生成的图看一眼——**静态推理抓不到布局错误**。

## 十、待办

- 数据配置层（`shopConfig.ts` / `achievements.ts` / `dailyChallenge.ts`）仍有 emoji —— 属内容文案标识符，改动会牵连 domain 测试断言，暂保留
- 成就面板已解锁项仍用 `def.icon`（配置里的 emoji），可后续映射到矢量图标
- 章节地图替代分页后，隐藏关卡（level.21）仍在末页底部，未并入旅程路线
- 结算页深墨绿面板与菜单近白面板的对比度需真机观感确认
- 微信首包 4MB 需重新构建验证（矢量图标不增包体，反而略减）
- **Cocos 层改动必须在编辑器确认编译**（项目无 tsc，CLI 只能做语法级验证）
