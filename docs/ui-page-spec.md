# 《万能修复大师》全页面 UI 设计规范（Cocos Creator 3.8 / 720×1280）

> 文档性质：前端实现的技术契约，非灵感稿。坐标、令牌名、图标名、函数名均为可执行值，原则上不要"猜"。
> 适用范围：7 个全屏视图 + 6 个弹窗/浮层，共 13 个页面。
> 真源优先级：`DesignTokens.ts`（运行时唯一真源）> `uiPrimitives.ts`（原语）> `IconDrawer.ts`（图标）> `DESIGN.md`（对照说明）> 本文。
> 本文是对现状的规范化重构蓝图；文中"⚠ 现状"标注来自对现有代码的逐行审读，是必须修正的错乱根因。
> **本次修订（P0 弹窗修复）**：新增 §5「弹窗与浮层统一架构（P0 修复）」，专治用户截图中的"弹窗叠加 / 透出 / 截断"。§5 是对 §2.4、§4.8–4.14 的细化与修订（含对已修一轮代码的现状纠正），**不推翻 §2 的全屏视图编排**；原「验收清单」的编号见下行（本次已再顺延为 §7，现为 §8）。
> **本次再修订（P0 商店列表）**：新增 §6「商店列表展示方案（P0 修复）」，以"按类别分页"替换溢出列表，专治用户截图中的"商品溢出面板 / 显示不全 / 错乱 / 关闭按钮压住商品"。原「验收清单」再顺延为 **§7**（现为 §8）。§6 是 §4.8 的升级版，商店实现**以 §6 为准**。
> **本次三修订（P0 布局溢出统一防护）**：新增 §7「布局溢出统一防护（P0 修复）」，把结算页按钮链溢出（真 BUG）与 createLabel 无兜底、解锁文案/遗留卡片/解锁弹窗行数溢出（潜在风险）一次性收口为"固定槽位 + 边界不变式 + 文本宽度约束"。原「验收清单」顺延为 **§8**。§7 的数值覆盖 §4.5 表中"动态光标"描述，商店/成就/图鉴/菜单旅程等已修页面以各自章节为准、不再改动。

---

## 1. 设计语言总纲

### 1.1 品牌个性与视觉方向

治愈系卡通修复模拟游戏。"温润墨绿 · 精致治愈"：冷调近白底 + 墨绿主色 + 琥珀强调 + 清晰字阶。全程序化 UI（Graphics + Label），禁止外部图片。

### 1.2 色彩令牌（唯一真源 `DesignTokens.ts / Tokens.color`）

| 语义 | 令牌名（代码） | 值 | 用途 |
|---|---|---|---|
| 主色 | `C.brand.primary` | `#1F7A5C` (31,122,92) | 主按钮、标题栏、CTA、进度达标 |
| 深主色 | `C.brand.primaryDark` | `#12563F` (18,86,63) | 标题栏渐变末端、阴影、结算页底 |
| 浅主色 | `C.brand.primaryLight` | `#7FC9A6` (127,201,166) | 高亮、呼吸动画、完成态文字 |
| 琥珀 | `C.brand.accent` | `#E8A13A` (232,161,58) | 星星、金币、成就金、奖励 |
| 深琥珀 | `C.brand.accentDark` | `#B8761E` (184,122,30) | 白底上的金色文字（保证可读） |
| 珊瑚 | `C.brand.coral` | `#E4785F` (228,120,95) | 热度、连击、"再来一次" |
| 页面底 | `C.surface.page` | `#F6F8F4` (246,248,244) | 菜单/设置/图鉴背景 |
| 页面底深端 | `C.surface.pageDark` | `#E9EEE8` (233,238,232) | 页面渐变下端 |
| 卡片 | `C.surface.card` | `#FFFFFF` | 卡片表面、玻璃按钮底 |
| 凹陷 | `C.surface.sunken` | `#EEF2EC` (238,242,236) | 未解锁、次要按钮底 |
| 主文字 | `C.text.primary` | `#20302A` (32,48,42) | 标题、正文 |
| 次文字 | `C.text.secondary` | `#5C6B63` (92,107,99) | 次要信息 |
| 弱文字 | `C.text.muted` | `#8A9B91` (138,155,145) | 版本号、页码 |
| 品牌底白字 | `C.text.onBrand` | `#FFFFFF` | 绿色/深色按钮上的文字 |
| 深色底浅字 | `C.text.onDark` | `#E0E9E4` (224,233,228) | 结算/弹窗深色面板文字 |
| 金色数值 | `C.text.gold` | `#FFD882` (255,216,130) | 深色底金币/星星数值 |
| 成功 | `C.semantic.success` | `#1F7A5C` | 完成、正确 |
| 危险 | `C.semantic.danger` | `#D9574F` (217,87,79) | 重置、不可用工具 |
| 警告 | `C.semantic.warning` | `#E4913C` (228,145,60) | 每日挑战、注意 |
| 信息 | `C.semantic.info` | `#3A7ABE` (58,122,190) | 商店、分享 |
| 特殊 | `C.semantic.special` | `#7E5FBE` (126,95,190) | 无尽模式、前后对比 |
| 遮罩 | `C.overlay.modal` | rgba(18,34,28,0.59) | 弹窗遮罩 |
| 柔和阴影 | `C.shadow.soft` | rgba(18,54,40,0.10) | 卡片微投影 |
| 中阴影 | `C.shadow.medium` | rgba(18,54,40,0.18) | 面板投影 |
| 主题色 | `C.theme.dots[theme]` / `C.theme.gradients[theme]` | 见令牌文件 | 6 主题站点/图鉴卡片 |

需不同透明度时用 `withAlpha(base, alpha)` 或 `lerpColor(a, b, t)` 派生**新实例**；禁止就地改令牌分量的 alpha。

### 1.3 字阶（`Tokens.fontSize`）

| 令牌 | pt | 用途 |
|---|---|---|
| `xs` | 14 | 版本号、页码小字 |
| `sm` | 18 | 副标题、提示 |
| `base` | 22 | 场景名、按钮文字 |
| `md` | 26 | 星数/金币、功能按钮文字（`createLabel` 默认即此阶） |
| `lg` | 32 | 页面标题、结算数据 |
| `xl` | 40 | 翻页数字、成就标题 |
| `xxl` | 52 | 关卡编号、结算大标题 |
| `display` | 64 | 倒计时等超大数字（当前倒计时硬编码 180，属特例，见 §4.9） |

> 注意：`DESIGN.md` 的字阶表（sm=22 / base=26 / md=30 …）与运行时真源 `DesignTokens.ts` 不同。**以实现 `Tokens.fontSize` 为准**（sm=18 / base=22 / md=26 …）。

### 1.4 间距与圆角

- 间距 `Tokens.space`：s1=4 / s2=8 / s3=12 / s4=16 / s5=20 / s6=24 / s8=32。
- 圆角 `Tokens.radius`：sm=8 / md=14 / lg=18 / xl=26 / nav=32 / full=999。
- 统一节奏：模块间 ≥ s6(24)，元素间 s3~s4，卡片内边距 s4。

### 1.5 视觉层次规则（从下到上 6 层）

1. **页面背景层**：`drawPageBackground()`（菜单/设置/图鉴）或深色渐变（游戏页/结算页），全屏 720×1280，节点名 `Bg`。
2. **结构条层**：标题栏 `drawTitleBarGradient()`、模式条、分隔线、工具栏底。
3. **内容卡片层**：关卡卡、图鉴卡、统计行、商品行；白色/主题渐变表面 + 品牌色微投影。
4. **交互控件层**：`createButton` / `createIconTextButton` / `createMenuFuncButton` / 开关；主按钮实心 `primary`，次按钮 `sunken` + 主文字，危险按钮 `danger`。
5. **反馈浮层层**：Toast、飘字、倒计时、新手引导、连击特效；挂在对应视图根节点**最后**，必要时 `setSiblingIndex(children.length-1)`。
6. **遮罩弹窗层**：独立弹窗栈节点（见 §2.4），全屏遮罩必须吞触摸（TOUCH_START/MOVE/END 均 `e.propagationStopped = true`）。

**禁止同层元素在垂直方向重叠**：每个区块用"上一块底边 - 间距 = 下一块中心±半高"推导 Y 坐标（现状 MenuView 已有良好示范，见 §4.2）。

### 1.6 令牌使用纪律（铁律）

- **禁止在视图层 `new Color(...)` 硬编码**。⚠ 现状中 `CollectionView`（渐变卡、锁卡、星级）、`ModalHost`（商品行、关闭按钮、签到格）、`AchievementPanel`（全部面板色）、`MenuView`（阴影、装饰、主题卡）、`PlayView`（HUD 灰阶、进度条段色）、`GameApp.showLoading` 存在数十处硬编码 `new Color`。这是视觉不一致与换肤失效的根因之一，必须逐页替换为令牌或 `withAlpha/lerpColor` 派生。
- 共享 `Color` 实例只读，不就地修改分分量。
- 图标一律 `drawIcon(gfx, IconName, cx, cy, size)`，**优先于 emoji**。⚠ 现状残留 emoji：`💰`（MenuView/ModalHost）、`★☆`（星级，属符号可接受但建议令牌化）、`⏸`（暂停按钮）、`🎁/🏆/♾️/✕`、教程 `👆/💡/🔥/⚡/🎯` 等；除"星级 ★☆"与教程强调符号外，其余用 `IconDrawer` 的 27 个图标替换（`coin/trophy/gift/infinity/check/close` 等）。
- 所有新建 UI 节点必须 `setParent` + 设置 `layer = UI_2D_LAYER` + `addComponent(UITransform)`。
- 注册触摸事件的节点必须有 `UITransform`（引擎 `_sortPointerEventProcessorList` 会读 `getUITransformComp()`，缺失会崩）。

---

## 2. 视图编排契约（最关键 · 修复错乱的核心）

### 2.1 节点树标准结构

```
Canvas (UITransform 720×1280)
└─ GameRoot  (this.node, UITransform 720×1280, layer=UI_2D_LAYER)
   ├─ LoadingView      ┐
   ├─ MenuView         │
   ├─ PlayView         ├─ 7 个全屏视图：互斥，同一时刻仅一个 active
   ├─ PauseView        │  （PauseView 语义例外，见 §2.2 / §2.6）
   ├─ ResultView       │
   ├─ CollectionView   │
   ├─ SettingsView     ┘
   └─ PopupLayer       ┐ 建议新增：唯一弹窗父节点（UITransform 720×1280）
      ├─ Popup(商店)    │
      ├─ Popup(每日挑战)│ 所有弹窗挂这里，由 UIManager 栈统一管理
      ├─ Popup(签到)    │
      └─ …             ┘
```

`ensureCanvas()` 中七个视图 `setParent(this.node)`、初始 `active=false`、仅 `loadingView.active=true`，这部分现状正确，保留。

### 2.2 全屏视图互斥表

| 视图名（注册名） | 节点 | 性质 | 进入方法 | 过场 |
|---|---|---|---|---|
| `loading` | `loadingView` | 全屏 | `showLoading()` | 无（冷启动直接激活） |
| `menu` | `menuView` | 全屏 | `showMenu()` | 轻量淡入/位移 ≤40px |
| `play` | `playView` | 全屏 | `showPlay()` | 轻量淡入/位移 ≤40px |
| `pause` | `pauseView` | **浮层语义**（盖在 play 上） | `showPause()` | 无，`activateNow` |
| `result` | `resultView` | 全屏（需保留 play 做前后对比） | `showResult()` | 底部上滑（仅 position tween） |
| `collection` | `collectionView` | 全屏 | `showCollection()` | 轻量淡入/位移 |
| `settings` | `settingsView` | 全屏 | `showSettings()` | 轻量淡入/位移 |

> 规则：除 `pause`/`result` 的明确例外外，**同一时刻只有一个全屏视图 `active=true`**。任何时刻切换全屏视图，必须先 `hideAll()`（它同时把 `currentName=null`）。

### 2.3 全屏视图 show 统一流程（所有 show* 方法必须遵守）

```
showXxx():
  1. app.state = GameState.Xxx               // 状态先行，防止重入
  2. app.hideAllViews()                      // -> ui.hideAll()：全部视图 active=false, currentName=null
  3. ui.clearPopups()                        // 视图切换默认清空弹窗栈（防止弹窗穿透到新视图）
  4. safeDestroyAllChildren(viewNode)        // 先递归 off 触摸监听 + tween.stop，再 destroyAllChildren
  5. 复位视图节点 transform：
       tween(viewNode).stop()
       viewNode.setScale(1, 1, 1)
       viewNode.setPosition(0, 0, 0)
  6. ui.activateNow('xxx')                   // active=true, currentName='xxx', transitioning=false
  7. buildXxxUI()                            // 重建内容（createGraphics/createLabel/...）
  8. 轻量过场（可选）：对内容根节点做 opacity 淡入或 ≤40px 位移，结束回调复位 transform
```

要点：
- 第 4 步必须在激活**之前**做（现状各视图已遵循"先销毁后激活"，保留）。原因：节点在非激活态销毁时，引擎能同步移除 PointerEventDispatcher 中的处理器，避免"激活后节点被标记销毁 → `_sort` 访问 null camera 崩溃"。
- 第 5 步是本次重构新增的**强制项**：`activateNow` 必须同时复位 scale/position（见 §2.5）。
- ⚠ 现状违背：`showLoading()` 用 `hideAllViews()` 后直接 `loadingView.active = true`，未走 UIManager 注册状态（`currentName` 仍为 null）；统一后应 `ui.activateNow('loading')`。

### 2.4 弹窗归属规则（修复"叠加穿透"）

| 弹窗 | 现状父节点 | 目标父节点 | 压栈方式（现状 → 目标） |
|---|---|---|---|
| 商店 `showShop` | `menuView` | `PopupLayer` | `pushPopup` ✅ → 保持 |
| 每日挑战 `showDailyChallenge` | `menuView` | `PopupLayer` | `pushPopup` ✅ → 保持 |
| 无尽模式 `showEndlessMode` | `menuView` | `PopupLayer` | `pushPopup` ✅ → 保持 |
| 每日签到 `showDailySignIn` | `menuView` | `PopupLayer` | ❌ 手动字段/scheduleOnce → **改走 `pushPopup`** |
| 解锁信息 `showLockInfoPopup` | `menuView` | `PopupLayer` | ❌ `app.lockInfoPopup` 引用 → **改走 `pushPopup`** |
| 成就面板 `AchievementPanel` | `menuView`（独立 root） | `PopupLayer` | ❌ `toggle()` 自管 → **暴露 root 走 `pushPopup/popPopup`** |

规则细则：
1. **单一入口**：所有弹窗统一挂 `PopupLayer`（GameRoot 子节点），统一 `ui.pushPopup(node)` / `ui.popPopup(node)` / `ui.clearPopups()`。禁止"弹窗字段 + `scheduleOnce(() => destroy())`"双轨制。
2. **挂载顺序**：先 `popup.setParent(PopupLayer)`，再 `ui.pushPopup(popup)`。⚠ 现状 `createPopupOverlay` 是先 `pushPopup(popup)` 后 `setParent(parent)`——压栈时节点尚无父节点，语义不自洽，必须调换顺序。
3. **同屏单弹窗**：`pushPopup(popup, true)`（默认 `replaceTop=true`）会先 `popPopup()` 关掉旧栈顶，保证同时只有一个弹窗可见。需要叠层时传 `false`。
4. **关闭流程**（每个弹窗的关闭按钮/遮罩点击都必须）：
   ```
   clearTouchListenersRecursive(popup)   // 先 off 所有触摸监听
   ui.popPopup(popup)                    // 内部 target.destroy()，并出栈
   // 不直接 xxxNode = null 后 scheduleOnce destroy（绕过栈会导致栈残引用）
   ```
   现状 `showDailySignIn` 签到后 `clearTouchListenersRecursive(popup); scheduleOnce(() => popup.destroy()); this.showDailySignIn();` —— 旧弹窗销毁与新弹窗构建同帧发生，易出现双遮罩闪烁，改为 `popPopup` 后重建。
5. **遮罩吞触摸**：每个全屏弹窗根节点必须 `addComponent(UITransform).setContentSize(720,1280)`，并监听 TOUCH_START/MOVE/END 置 `e.propagationStopped = true`；点击遮罩区域（面板外）关闭。
6. **成就面板 Toast 例外**：解锁通知 Toast 挂 `playView`（游戏中可见），由 `setToastParent(playView)` 设置，不进弹窗栈；销毁时先 `tween.stop()` 再 `destroy()`，并在 `showPlay()` 里重置引用。

> **本节只定义"归属与谁压栈"**。弹窗的**生命周期时序**（尤其 `destroy()` 延迟到帧末导致的同帧双遮罩叠加）是另一层病根，详见 §5.2 的 `retirePopup()` 机制。仅做归属迁移而不改时序，截图1 的叠加仍会复现。

### 2.5 过场动画规范（禁止 scale 过场）

**根因**：`UIManager.show()` 当前对整棵视图根节点做 `setScale(0.95)` + `tween(... scale → 1, backOut)`。在 FIXED_WIDTH 适配下这会带动所有子节点缩放，产生**子元素错位、缩小变形**；一旦 tween 被打断（见 §2.6 transitioning 吞切换），scale 永久残留 0.95。

**新规范**：
- ❌ 禁止对任何视图根节点（Loading/Menu/Play/Pause/Result/Collection/Settings）做 `scale` 过场。
- ✅ 允许且仅允许：
  - **透明度淡入/淡出**：对根节点 `UIOpacity` 组件 tween `opacity`（结束复位 255）。
  - **轻量位移**：对根节点做 ≤40px 的 Y 位移 tween，结束回调强制 `setPosition(0,0,0)`。
  - **ResultView 特例**：底部上滑 `setPosition(0,-1280)` → `tween position → (0,0,0)`（现状代码已是位移，正确；但必须配合 scale 复位）。
- `activateNow(name)` **必须复位**（当前实现缺失，是"activateNow 不复位"根因）：
  ```
  const to = views.get(name)
  tween(to).stop()
  to.setScale(1,1,1)          // 新增
  to.setPosition(0,0,0)       // 新增（若该视图有位移特例由调用方在之后重设）
  to.active = true
  currentName = name
  transitioning = false
  ```
- 对**内容子节点**的入场动画（如 ResultView.animateResultEntrance 的 scale 0.9→1、CollectionView 卡片 0.3→1.08→1、AchievementPanel 项滑入）允许保留，但必须在动画链最后一环显式复位到 `scale(1,1,1)` / 原始 position，且 `safeDestroyAllChildren` 前 `tween(child).stop()`。

### 2.6 视图切换状态机

状态：`IDLE`（稳定）/ `TRANSITIONING`（轻量过场中）/ `POPUP`（有弹窗）/ `PAUSED`（游戏暂停）。

| 当前状态 | 事件 | 处理 | 新状态 |
|---|---|---|---|
| IDLE | `showXxx(同名)` | 忽略（防重建） | IDLE |
| IDLE | `showXxx(异名)` | 走 §2.3 流程；不吞切换（见下） | TRANSITIONING → IDLE |
| TRANSITIONING | 新的 `showXxx` | **强制 finalize 当前过场**（stop tween + 复位 transform + 设 transitioning=false），立即切换；禁止静默 return | TRANSITIONING → IDLE |
| IDLE | `pushPopup` | 挂载 PopupLayer + `ui.pushPopup` | POPUP |
| POPUP | 点击遮罩/关闭 | `clearTouchListenersRecursive` + `ui.popPopup` | IDLE（栈空） |
| POPUP | `showXxx`（视图切换） | `ui.clearPopups()` 先清栈再切视图 | IDLE |
| PLAYING | `showPause` | `activateNow('pause')`（play 保留 active 作为背景） | PAUSED |
| PAUSED | `resumeGame` | `tween(pause).stop(); pause.setScale(1); pause.active=false; ui.setCurrent('play')` | PLAYING |
| PLAYING | `showResult` | `activateNow('result')`（play 保留 active 供前后对比），result 底部上滑 | IDLE(result) |

> ⚠ 现状 `UIManager.show()` 在过场期间 `if (this.transitioning) return;` **静默吞掉切换**，是"旧视图没隐藏、新视图没激活 → 叠加穿透"的直接原因；且 `transitioning=true` 时 `currentName` 已提前改新名，状态与显示不一致。新规范：过场期间收到新请求要 finalize 上一过渡再切，绝不丢弃。

### 2.7 除 UIManager 之外的其他错乱根因（审读结论）

1. **ResultView 手动管理 active + 双重 `activateNow('result')`**（`ResultView.ts:34-82`）：手动把 5 个视图置 false、play 保留 active，再连续两次 `activateNow`。UIManager 的 `currentName='result'` 与实际 active 集合（play+result 同时 active）不一致，这是"全屏视图叠加穿透"的典型；前后对比需求应显式建模为"result 覆盖 play"，而不是靠散落的 active 赋值。
2. **PauseView 语义错位**（`PauseView.ts:32-40` / `resumeGame:107-115`）：pause 注册为全屏视图却当作浮层盖在 play 上；`resumeGame` 直接 `pauseView.active=false`，未同步 UIManager 的 `currentName`，导致返回后 UIManager 仍认为当前是 pause。
3. **弹窗双轨制**：签到/解锁信息/成就面板绕过 `ui.pushPopup`，用 `app.lockInfoPopup` 字段 + `scheduleOnce destroy` 自管；与商店/每日挑战/无尽模式的栈管理并存，导致弹窗可相互叠加、无法统一清理（叠加穿透）。
4. **`hideAll()` 不清弹窗栈**：`ui.hideAll()` 只隐藏视图，不 `clearPopups()`；从菜单打开商店后 `showPlay()`，商店弹窗仍挂在 menuView 上，回菜单时残留。
5. **硬编码 `new Color` 遍布各视图**（见 §1.6）：破坏令牌单一真源，换肤/主题化失效，也是各页面视觉不统一的根因。
6. **`animatePageTransition` 与 UIManager 过场互相干扰**（`MenuView.ts:888-918`）：翻页动画期间 `safeDestroyAllChildren(menuView); buildMenuUI()`，若此时 UIManager 正在过场，rebuild 的节点会被旧 tween 引用持有，产生错位。
7. **`AchievementPanel.build()` 每次 `buildMenuUI()` 都重建**（`MenuView.ts:325-329`）：每次建新 `AchievementRoot` 并覆盖内部引用；虽被 `safeDestroyAllChildren` 销毁，但 `system.onUnlock` 在构造时只注册一次、Toast 父节点却在 `showPlay` 时切换，存在生命周期错位风险。

---

## 3. 可复用组件清单

### 3.1 现有原语（`uiPrimitives.ts`）与各页复用矩阵

| 原语 | 能力 | 应复用的页面 |
|---|---|---|
| `createGraphics(parent, name)` | 建节点(带 UITransform/UI layer)并返回 Graphics | 全部 13 页 |
| `createLabel(parent, name, text, fontSize, color)` | 居中 Label(node 400× fontSize+10) | 全部 13 页 |
| `createButton(parent, name, text, w, h, onClick)` | 胶囊按钮 + 按压回弹 | 暂停/设置/图鉴/结算/菜单翻页 |
| `createIconTextButton(parent, name, icon, text, w, h, onClick, iconSize?, iconColor?)` | 矢量图标+文字按钮 | 菜单模式入口/图鉴 Tab/结算广告/分享/下一关/设置重置 |
| `createIconButton(parent, name, icon, x, y, onClick)` | 纯图标 60×60 按钮 | 游戏页暂停（⚠ icon 参数现传 emoji，应改矢量） |
| `createMenuFuncButton(parent, icon, text, x, y, onClick)` | 160×80 玻璃质感首页功能按钮 | 菜单四个功能入口 |
| `createSignInIconButton(...)` | 图标+中文双行 | 菜单签到（可选） |
| `drawPageBackground(gfx)` | 冷调近白 8 段渐变 + 微光 + 底投影 | 菜单/设置/图鉴/加载页底 |
| `drawTitleBarGradient(gfx, barHeight)` | 品牌渐变标题栏 | 菜单(100)/设置(120)/图鉴(120) |
| `drawWarmPanelBackground(gfx, w, h, radius)` | 近白面板 + 品牌描边 + 顶部高光 | 暂停/所有弹窗面板/签到面板 |
| `drawIcon(gfx, name, cx, cy, size)` | 27 个矢量图标 | 全部页面（替代 emoji） |
| `drawStar(gfx, cx, cy, r)` | 五角星 | 结算页星级、图鉴、菜单卡 |
| `gfxGlow(gfx, x, y, w, h, color)` | 顶部微光块 | 结算页顶部 |
| `safeDestroyAllChildren(node)` | 递归 off 触摸 + tween.stop + destroyAllChildren | 所有视图 show 前、翻页重建前 |
| `clearTouchListenersRecursive(node)` | 递归 off 四种触摸事件 | 所有弹窗关闭前 |
| `splitUnlockText(text)` | 解锁条件断行 | 解锁信息弹窗 |

### 3.2 建议补充的原语（只提建议，不改代码）

| 建议原语 | 签名（建议） | 解决的问题 |
|---|---|---|
| `setNodeTransform(node, opts)` | `({scale?, pos?, active?}) => void` | 集中复位 scale/position，杜绝 `activateNow` 不复位 |
| `createOverlayMask(parent, onTapOutside, panelW, panelH)` | 统一全屏遮罩 + 吞触摸 + 点外关闭 | 6 个弹窗重复写遮罩逻辑，且部分没吞触摸 |
| `createDangerButton / createSecondaryButton` | 基于 `createButton` 的配色预设 | 危险/次要按钮配色散落硬编码 |
| `createStars(gfx, count, cx, cy, size, gap, filledColor, emptyColor)` | 星星序列 | 结算/图鉴/菜单卡三处重复画星 |
| `createToggleSwitch(parent, label, value, onToggle, icon?)` | 抽出现有 `SettingsView.createToggle` | 供设置页复用并令牌化 |
| `createBadge(parent, text, color)` | NEW/传说/已完成徽章 | 菜单卡 NewBadge 与成就 Toast 复用 |
| `withUIOpacityFade(node, from, to, sec)` | 统一淡入淡出 | 替代被禁止的 scale 过场 |

---

## 4. 逐页面规范（13 个）

> 坐标系：720×1280，原点在屏幕中心，x 右为正（-360…360），y 上为正（-640…640）。
> "锚点 Y"给出中心坐标；组件自身尺寸见括号。所有按钮层级：**主**=`C.brand.primary` 实心；**次**=`C.surface.sunken`/半透明 + `C.text.primary`；**危险**=`C.semantic.danger`；**信息/特殊**=`C.semantic.info`/`C.semantic.special`。

### 4.1 LoadingView（加载页）

- **用途**：冷启动阶段化进度展示（Boot：环境→音频→资源→系统→菜单）。
- **视觉结构**（现状 `GameApp.showLoading:375-408`，Y 自上而下）：
  - `Bg` 全屏矩形 `rect(-360,-640,720,1280)` → 改 `drawPageBackground(bg)`。
  - 标题 `万能修复大师` `fontSize=48 / C.brand.primary` @ y=+100。
  - 副标题 `Repair Master` `fontSize=28` @ y=+50。
  - 提示 `正在准备修复工具...` `fontSize=24` @ y=-100。
  - 进度条底 `roundRect(-150,-200,300,16,8)`，填充 `roundRect(-150,-200,300*pct,16,8)`，色 `C.brand.primary`。
  - 百分比 `0%` `fontSize=28` @ y=-230。
- **令牌**：`C.surface.page/pageDark`、`C.brand.primary`、`C.text.secondary/muted`；`updateLoadingProgress(pct)` 更新 `Bar` 宽与 `ProgressText.string`。
- **图标**：无（加载页保持极简）。
- **按钮层级**：无交互按钮。
- **文案风格**：品牌名 + 英文副标 + 温柔进度提示，无技术术语。
- **错位风险点**：⚠ `showLoading` 第 402 行 `barBg.fillColor = C.brand.primary`（误给底条上色，填充条 `bar` 初始无 fillColor）应在初始化就设 `bar.fillColor`；`showLoading` 未走 `ui.activateNow('loading')`，`currentName` 不同步。

### 4.2 MenuView（主菜单 · 章节旅程地图）

- **用途**：章节关卡选择 + 功能入口（设置/签到/成就/图鉴）+ 模式入口（每日挑战/无尽/商店）+ 翻页。
- **视觉结构**（现状 `buildMenuUI:45-330`，Y 自上而下，推导链见代码注释）：

| 区块 | 锚点 Y | 尺寸/说明 | 令牌/图标 |
|---|---|---|---|
| `Bg` | 0 | 全屏 | `drawPageBackground` |
| `TitleBar` | +590 (顶) | 高 100，渐变 | `drawTitleBarGradient(gfx,100)` |
| 装饰条 + 阴影 | +537 / +535 | 高 3 / 2 | `DT.brandPrimaryDark` / `withAlpha(primary,25)` |
| 主标题 `万能修复大师` | +598 | 36pt | `C.text.onBrand` |
| 副标题 `Repair Master` | +566 | `fontSize.sm` | `C.brand.primaryLight` |
| 功能按钮栏 | +479 | 4 个 160×80，x=-240/-80/80/240 | `settings/gift/trophy/book` 矢量图标 |
| 统计胶囊 `StatBg` | +405 | 320×44 圆角 22 | `★ totalStars` / `coin coins`（改矢量 coin） |
| 模式按钮 | +346 | 3 个 200×50，x=-215/0/215 | `bolt|check`(每日,完成后 check)/`infinity`/`shop` |
| 分隔线 | +309 | 1px | `withAlpha(C.text.primary,15)` |
| 章标题条 `ChapterHeader` | +272 | 500×56，左侧 6px 品牌竖条，收窄至 ±250 避开竖线 | `C.brand.primary` 系 |
| 旅程竖线 `JourneyPath` | x=-251 | 从首卡顶到末卡底，3px | `withAlpha(C.brand.primary,70)` |
| 关卡卡 `Journey_N` | +176 起，步长 120 | 560×108，中心 x=40（左缘 -240/右缘 320） | 主题竖条 `C.theme.dots` |
| 站点圆点 `JourneyStation` | 同卡片 Y | 28×28，圆心 x=-251 | 完成=实心 primary+白芯；未完成=空心 |
| 隐藏关 `SecretLevel` | -460 | 280×200，仅解锁后显示 | `sparkle` 图标/金色 |
| 翻页导航 | -540 | 页码 40pt @ y=-536；上一页/下一页 220×64 @ x=∓170 | `DT.neutral700`/`C.brand.primary` |
| 成就面板 root | 0 | 最后构建，覆盖卡片之上 | 见 §4.12 |

- **令牌/图标**：标题栏、统计胶囊、模式按钮语义色见 §1.2；功能按钮 4 个矢量图标；模式按钮用 `semantic.warning/special/info`。
- **按钮层级**：关卡卡=主交互（触摸进入）；功能按钮=次；模式按钮=次（语义色）；翻页上一页=次、下一页=主。
- **文案风格**：章节名 `第N章 · {CHAPTER_NAMES}`，卡内 `序号 + 关卡名 + 主题标签 + ★★☆`，未解锁显示"锁"（建议改矢量 `lock`）。
- **错位风险点**：
  - ⚠ 卡片中心 x=40 使左缘 -240、右缘 320；站点竖线 x=-251 必须始终在卡片左缘外 11px，不能在卡片节点内 `addComponent(Graphics)` 画站点（会与卡片 Graphics 重复），需独立 `createJourneyStation` 节点（现状正确）。
  - ⚠ 章标题条收窄至 ±250，避免与 x=-251 竖线相交（现状已处理）。
  - ⚠ `animatePageTransition` 翻页时 `safeDestroyAllChildren(menuView)` 会连成就面板 root 一起销毁，重建时 `buildMenuUI` 末尾重新 build；必须保证 `achievementPanel` 单例内部引用被正确重建且 Toast 父节点不被误绑。
  - ⚠ 大量硬编码 `new Color`（装饰阴影、主题卡渐变、星级、NewBadge）需令牌化。

### 4.3 PlayView（游戏页）

- **用途**：刮除修复主玩法 + HUD（计时/覆盖率/连击/工具/暂停）。
- **视觉结构**（现状 `buildPlayUI:500-681` + `buildToolbar:683-771`）：

| 区块 | 锚点 Y | 尺寸/说明 |
|---|---|---|
| `Bg` | 0 | 深灰渐变（现状硬编码 30/35/40 → 建议改用 `C.text.primary` 系深墨绿） |
| `TopBar` | +390 顶 | 高 170 深色渐变，下沿高光 |
| `LevelTitle` | +452 | 关卡场景名 22pt |
| `TimerBg`/`Timer` | +395 / +418 | 胶囊 135×46 @ x=-342；计时 38pt |
| `Combo` | +418 | 150×40 @ x=40，32pt |
| `PauseBtn` | +418 | `createIconButton` @ x=+305，⚠ emoji `⏸` 需改矢量（`IconDrawer` 无 pause 图标，建议补 `pause`） |
| `ProgressBg`/`ProgressLabel` | +320 / +329 | 285×20 @ x=-342；覆盖率文字 16pt @ x=-50 |
| `ComboBarBg`/`ComboBarLabel` | +322 / +339 | 225×10 @ x=80；14pt |
| `MechanicHint`/`StageHint` | +265 | 500×32 / 100×32 胶囊提示 |
| `ScratchBoard` | -30 | 600×600（核心玩法区，程序化渲染，`setContentSize(BOARD_SIZE,BOARD_SIZE)`） |
| `UndoBtn`/`FinishBtn` | -600 | 110×40 @ x=-200 / 160×44 @ x=0 |
| `ToolbarBg` | -640 底 | 720×220，圆角 20 |
| 工具按钮 | -580 | btnSize=130，contentSize(130,160)，步长 146；图标 @ y=+28、名称 @-8、能力 @-32 |
| `StoryBubble` | +540 | 720×200，Label 640×120，默认 active=false |
| `CompanionUI` | (+300,+360) | 120×120 |
| `CountdownOverlay` | 0 | 全屏，`setSiblingIndex(last)`，圆环+3/2/1/GO 大字 180pt |
| `Tutorial` overlay | -70 | 600×600（仅覆盖棋盘，不盖顶栏/工具栏） |
| 特效节点 | 0 | `ComboEffects`/`CelebrationEffects` 全屏 Graphics |

- **令牌/图标**：进度条分段色 0-25% 橙 / 25-50% 黄 / 50-75% 亮绿 / 75-100% `C.brand.primary` / 达标金色 `C.brand.accent`；工具图标 `TOOL_ICONS[type]`（scraper/brush/sponge/roller）；计时警告色 `C.semantic.danger`。
- **按钮层级**：完成修复=主（`primary`）；撤销=次；工具选择=主交互；暂停=图标次按钮。
- **文案风格**：短促鼓励式里程碑提示（"25% 完成！继续加油"），教程口语化。
- **错位风险点**：
  - ⚠ HUD 大量硬编码 `new Color`（灰阶、计时胶囊、进度条段色）需令牌化。
  - ⚠ `createIconButton` 的 `icon` 参数是 `string` 且传 emoji；统一改矢量。
  - ⚠ `CountdownOverlay` 用 `setSiblingIndex(children.length-1)` 置顶，但后续创建的 Toast/成就 Toast 可能排到它上面；建议所有浮层统一"最后创建/最后挂载"。
  - ⚠ `showPlay` 中 `safeDestroyAllChildren(playView)` 会销毁对象池节点引用（floatPool/toastPool），池的 `isValid` 校验会过滤，但 `pulseChargeNode/pulseChargeGraphics` 必须像现状一样置 null，否则 stale 引用崩溃。
  - ⚠ 计时器最后 10 秒对 `timerLabel.node.setScale(1.15)` 属**内容节点**动画，允许保留，但需在回到 >10 秒时复位 1。

### 4.4 PauseView（暂停页）

- **用途**：游戏中暂停，继续/重开/返回主页。
- **视觉结构**（现状 `buildPauseUI:42-105`）：
  - 全屏遮罩 `C.overlay.modal`（吞触摸）。
  - `PanelShadow` 420×460，`C.shadow.medium`。
  - `Panel` 420×460，`drawWarmPanelBackground`。
  - 顶部装饰条 60×5 @ y=+204，`C.brand.primary`。
  - 标题 `游戏暂停` `fontSize.lg` @ y=+150；提示 `深呼吸，慢慢来` `fontSize.sm / C.text.muted` @ y=+108。
  - 主按钮 `继续游戏` 300×58 @ y=+55，`C.brand.primary`。
  - 次按钮 `重新开始` 300×52 @ y=-22，`C.surface.sunken` + `C.text.primary`。
  - 次按钮 `返回主页` 300×52 @ y=-98，同上。
- **按钮层级**：继续游戏=主；重新开始/返回主页=次。
- **文案风格**：安抚式，避免责备。
- **错位风险点**：
  - ⚠ `showPause()` 用 `activateNow('pause')` 但未 `hideAll()`（play 保留作背景，符合浮层语义）；`resumeGame()` 直接 `pauseView.active=false` **必须改为**：`tween(pause).stop(); pause.setScale(1,1,1); pause.active=false;` 并同步 UIManager 当前视图回 `play`（否则 `currentName` 停留在 pause）。
  - ⚠ `buildPauseUI` 对按钮 `getComponent(Graphics)` 后再次 `roundRect+fill`，与 `createButton` 内部绘制叠加；因两者共用同一 Graphics 实例，第二次绘制是"覆盖重画"而非重复组件，可用，但建议改为令牌化预设原语。

### 4.5 ResultView（结算页）

- **用途**：关卡结算（星级/数据/奖励/下一关/分享/前后对比/看广告双倍）。
- **视觉结构**（现状 `buildResultUI:183-540`）：

| 区块 | 锚点 Y | 尺寸/说明 |
|---|---|---|
| `Bg` | 0 | 深墨绿 8 段渐变 `lerp(C.text.primary→C.brand.primaryDark)` |
| `Panel` | 0 | 640×1080，深墨绿渐变，品牌描边，顶部装饰 80×5 @ +545 |
| 大标题 | +420 | `修复完成!`/`再接再厉`，`fontSize.xxl`，完成=浅主色，失败=珊瑚 |
| 关卡名 | +365 | `fontSize.lg / C.text.onDark` |
| 星星 | +270 | 5 颗，size80/gap20，总宽 480；点亮 `C.brand.accent`，未亮 `withAlpha(C.surface.sunken,.8)`（现硬编码 66,82,74） |
| 表现评语 | +190 | 1-5 星对应文案，`fontSize.lg / C.brand.accent` |
| 统计区 | +80 起，步长 -55 | 5 行（覆盖率/时间/错误/最长连击/连击奖励），交替行底 `withAlpha(primaryLight,16)` |
| 奖励区 | -190 起 | 金币/解锁图鉴/解锁皮肤，每行 -40（动态光标 `rewardY`） |
| 按钮区 | `rewardY-30` 起 | 广告(360×64)/分享(360×56)/前后对比(360×56)/下一关|返回主页(240×64 并排)/再来一次(360×64)，每步 -80（动态光标 `btnY`） |

- **令牌/图标**：广告 `sparkle`+`C.brand.accent`；分享 `share`+`C.semantic.info`；前后对比 `eye`+`C.semantic.special`；下一关 `play`/失败 `refresh`+`C.brand.primary`；返回主页 `home`+次色；再来一次 `refresh`+`C.brand.coral`。
- **按钮层级**：下一关/再来一次=主；广告=强调（琥珀）；分享/对比=信息/特殊；返回主页=次。
- **文案风格**：完成"修复完成! 大师级修复！完美！"；失败"再接再厉"+温柔文案；奖励明确数值。
- **错位风险点**：
  - ⚠ `showResult` 手动置 5 个视图 active=false、保留 play，再**两次** `activateNow('result')`；须统一为 §2.3 流程，且把"result 覆盖 play 做前后对比"显式化，去掉重复调用。
  - ⚠ `resultView.setPosition(0,-1280)` 上滑后若被打断，position 残留导致空白屏；`activateNow` 必须复位 position，再重设起始位。
  - ⚠ `animateResultEntrance` 对子节点做 `scale 0.9→1`；交错动画期间若触发重开（`watchAdForDoubleStars → buildResultUI`），旧 tween 仍在跑：重建前必须 `tween(child).stop()`（`safeDestroyAllChildren` 已含）。
  - ⚠ `resultSwallowTouch` 空函数在 `showResult` 注册/移除，必须成对，防止残留；`resultView` 的 `UITransform` 必须存在（现状已有兜底 `addComponent`，保留）。
  - ⚠ 奖励/按钮 Y 用动态光标累加，新增奖励项时必须确认 `btnY` 不会越过 -640 底边。

### 4.6 CollectionView（图鉴页）

- **用途**：关卡图鉴 + 工具皮肤两 Tab，2×3 分页浏览。
- **视觉结构**（现状 `buildCollectionUI:47-248`）：

| 区块 | 锚点 Y | 尺寸/说明 |
|---|---|---|
| `Bg` | 0 | `drawPageBackground` |
| `TitleBar` | +580 顶 | 高 120 |
| `TitleDeco` | +518 | 2px 装饰线 |
| 标题 `修复图鉴` | +590 | 42pt，`book` 图标 @ x=-78 |
| 进度 `x/total` | +555 | 24pt @ x=+280 |
| 返回按钮 | +590 | 140×50 @ x=-270，半透明白 |
| Tab 按钮 | +490 | 2×200×50 @ x=∓110，`book`/`palette` 图标 |
| 卡片网格 | 首行 +180，步长 -260 | cardSize=240，gapX/Y=20，col0=-130/col1=+130，行 Y=180/-80/-340 |
| 页码 | -540 | 28pt |
| 上一页/下一页 | -540 | 180×50 @ x=∓150 |

- **令牌/图标**：卡片解锁态用 `C.theme.gradients[theme]` 渐变 + 金色描边；未解锁用 `withAlpha(C.text.primary,.86)` + 矢量 `lock`；星级用 `drawStar`/`C.brand.accent`；Tab 选中态 `withAlpha(C.text.onBrand,.2)` + 描边。
- **按钮层级**：Tab=次（选中态高亮）；下一页=主（`C.brand.primary`）；上一页=次；返回=次。
- **文案风格**：卡名最多 8 字 + 省略号；"关卡图鉴/工具皮肤"Tab 标签明确。
- **错位风险点**：
  - ⚠ `createCollectionCard` 大量硬编码 `new Color`（渐变回退、金色描边、锁卡、星级、名称）需令牌化；未解锁卡的 `icon` 字段实际是中文主题标签（albumItems.icon=THEME_LABELS），**不应作为图标绘制**，应改矢量主题图标。
  - ⚠ Tab 切换调用 `showCollection(false)` → `hideAllViews + ui.show('collection',0.3)`，会触发整视图 scale 过场并与卡片入场 `scale 0.3→1.08→1` 叠加错位；按 §2.5 改为轻量过场，且 Tab 切换不应重建整个视图（只重建卡片区）。
  - ⚠ 卡片入场 `setScale(0.3)` 后 tween，必须在末环复位 1（现状已复位）。

### 4.7 SettingsView（设置页）

- **用途**：音效/震动开关、重置进度、版本号。
- **视觉结构**（现状 `buildSettingsUI:43-97`）：

| 区块 | 锚点 Y | 尺寸/说明 |
|---|---|---|
| `Bg` | 0 | `drawPageBackground` |
| `TitleBar` | +580 顶 | 高 120 |
| 标题 `设置` | +580 | 32pt @ x=+16，`settings` 图标 @ x=-62 |
| 返回 `← 返回` | +580 | 100×44 @ x=-290 |
| 音效开关 | +100 | 500×80，`speaker` 图标 |
| 震动开关 | 0 | 500×80，`vibrate` 图标 |
| 重置进度 | -200 | 280×50，`refresh` 图标 + `C.semantic.danger` |
| 版本号 | -590 | 14pt `C.text.muted` |

- **开关组件** `createToggle`（现状 `99-162`）：卡片 500×80 圆角 12，图标 @x=-215、标签 @x=-100/-120、开关 80×40 @x=+150；开=`C.brand.primary`/关=`C.text.muted`，滑块白色。
- **按钮层级**：重置=危险；返回=次；开关=主交互。
- **文案风格**：直白功能名 + 确认弹窗"所有关卡进度和图鉴将被清除"。
- **错位风险点**：
  - ⚠ `confirmResetProgress`（`164-215`）再次印证铁律：面板必须独立子节点承载 Graphics，同一节点不可重复 `addComponent(Graphics)`（源码注释已写明）。确认弹窗目前直接挂 `settingsView`、手动管理，按 §2.4 应改走 `PopupLayer + pushPopup`。
  - ⚠ 重置按钮用 `createIconTextButton` 默认底再覆盖 danger 色，建议用统一 `createDangerButton` 原语。
  - ⚠ 版本号文案硬编码 "版本 1.0.0"，建议读取配置常量。

### 4.8 商店 showShop（弹窗）

- **用途**：代币购买道具/皮肤。
- **视觉结构**（现状 `ModalHost.showShop:36-108`）：
  - `createPopupOverlay(menuView, '商店', 580, 700)` → 目标挂 PopupLayer。
  - 代币余额 @ y=+280，36pt（💰 → 改 `coin` 图标 + `C.brand.accentDark`）。
  - 商品行 i：`y = 200 - i*120`；行底 500×90 @ x 居中；名称 28pt @ x=-100,y+15；描述 20pt @ x=-100,y-15；购买按钮 120×44 @ x=+180。
  - 关闭按钮 200×50 @ y=-300。
- **令牌/图标**：行底 `withAlpha(C.surface.card,.47)`；已拥有按钮=灰、购买按钮=`C.brand.primary`；代币不足飘字 `C.semantic.danger`。
- **按钮层级**：购买=主（代币足）/禁用次（已拥有）；关闭=次。
- **文案风格**：价格 `💰{cost}`（改矢量 coin）；"购买成功!"/"代币不足!"短反馈。
- **错位风险点**：⚠ 商品数量 ×120 步长需保证末行不越过面板底 -350；⚠ `createPopupOverlay` 压栈/挂载顺序（§2.4）；⚠ 购买成功后 `dismissMenuPopup(popup); showShop()` 重建，需确保旧弹窗先出栈销毁。**→ 上述三项已由 §6 的"按类别分页 + 固定 4 槽位 + 页码存实例字段 + replacePopup 重建"彻底解决；商店实现以 §6 为准，本节仅保留为改造前的现状对照。**

### 4.9 成就面板 AchievementPanel（浮层）

- **用途**：成就列表（可拖拽滚动）+ 解锁 Toast。
- **视觉结构**（现状 `AchievementPanel.build:38-203`）：
  - 全屏 `AchievementRoot`（720×1280）+ 遮罩（⚠ 硬编码 40,35,25,200 → 改 `C.overlay.modal`）。
  - `AchievementPanel` 600×600：`drawWarmPanelBackground` 风格（⚠ 现硬编码暖米渐变 → 令牌化）；头部 600×110 @ y=+245（⚠ 现用 16,185,129 绿色渐变 → 改 `drawTitleBarGradient`）；标题 `成就` 40pt + `trophy` 图标（琥珀）；进度统计 `已解锁 x/y` @ y=+215；关闭按钮 44×44 @ (+260,+260)。
  - 列表 `AchievementList` 600×2000，项 `itemWidth=560, itemHeight=80, gap=8, startY=170`；手动裁剪 `cullListItems`（替代 Mask，避免模糊）。
  - Toast 440×85，从 y=+350 滑入到 +280 停留 2.5s 滑出，挂 `playView`。
- **按钮层级**：关闭=图标次按钮；列表项=信息展示（非按钮）。
- **错位风险点**：
  - ⚠ 遮罩点击判断用 `e.getUILocation()` 与 `boardSize/2=300` 比较（面板 600×600 居中，合理），但须确认与设计分辨率坐标一致。
  - ⚠ `showUnlockToast` 的 `def.icon` 是 emoji，建议映射矢量图标；Toast 文字 `${def.icon} ${def.title}`。
  - ⚠ 面板用 `addComponent(Graphics)` 多处硬编码色，统一令牌。
  - ⚠ `build()` 每次 `buildMenuUI` 重建、字段自管、不进弹窗栈——这是截图2 的主因。**P0 改造见 §5.3（迁移到 push/pop 栈）与 §5.5（列表截断修复）**，本节视觉尺寸仅作为改造时的布局输入。

### 4.10 每日签到 showDailySignIn（弹窗）

- **用途**：7 日连续签到领奖。
- **视觉结构**（现状 `ModalHost.showDailySignIn:318-483`）：
  - 全屏 popup（720×1280）+ 遮罩（⚠ 硬编码 → `C.overlay.modal`）。
  - 面板 620×400，`drawWarmPanelBackground`。
  - 标题 `🎁 每日签到 (streak/7)` 36pt @ y=+155（🎁 → `gift` 图标）。
  - 7 天格：slotSize=70/gap=12，总宽 562，startX=-246，slotY=+20；已签=`C.brand.primary`，今日=琥珀描边，未签=凹陷。
  - 签到按钮 240×50 @ y=-145（`C.brand.primary`）；未签到时关闭按钮同位置或下移 55。
- **按钮层级**：签到=主；关闭=次。
- **文案风格**：`Day N` + 奖励文案 `DAILY_REWARDS`（`⏱ +5秒` 等，建议图标化）。
- **错位风险点**：⚠ 签到按钮与关闭按钮在 `canSign` 两种分支下的 Y 坐标必须互斥（现状有 `closeBtn.setPosition(0,-panelH/2+110)` 分支，保留并测试）；⚠ 未走弹窗栈，改为 `pushPopup`（§2.4）；⚠ `clearTouchListenersRecursive + scheduleOnce destroy + 立即 rebuild` 同帧双遮罩 → 改 `popPopup` 后重建。

### 4.11 每日挑战 showDailyChallenge（弹窗）

- **用途**：展示当日挑战类型、关卡与奖励，一键开始。
- **视觉结构**（现状 `ModalHost.showDailyChallenge:110-165`）：
  - `createPopupOverlay(menuView, '每日挑战', 560, 500)` → 目标挂 PopupLayer。
  - 挑战标题 y=+180，40pt，`{info.icon} {info.name}`（⚠ emoji → 矢量图标）。
  - 描述 y=+120，28pt；关卡名 y=+70，24pt。
  - 状态/奖励 y=+10：已完成=`今日挑战已完成!`（`C.brand.primary`）；未完成=`奖励: 💰50 + 经验`（→ coin 图标）。
  - 主按钮 `开始挑战` 240×56 @ y=-60，`C.semantic.warning`。
  - 关闭按钮 200×50 @ y=-180。
- **令牌/图标**：标题琥珀系；主按钮 `C.semantic.warning`；完成态 `C.semantic.success`。
- **按钮层级**：开始挑战=主；关闭=次。
- **文案风格**：`今日挑战已完成!` 明确当日状态；奖励用具体数值。
- **错位风险点**：⚠ 面板 500 高（±250），关闭按钮 y=-180 距底仅 70，勿越界；⚠ 主按钮点击后 `dismissMenuPopup(popup); app.showPlay()`，`showPlay` 内已 `clearPopups()`，双重清理要保证不重复 destroy（`popPopup` 对无效节点安全）。

### 4.12 无尽模式 showEndlessMode（弹窗）

- **用途**：展示历史最高分与规则，开始无尽随机关卡。
- **视觉结构**（现状 `ModalHost.showEndlessMode:167-208`）：
  - `createPopupOverlay(menuView, '无尽模式', 560, 500)` → 目标挂 PopupLayer。
  - 最高分 y=+160，32pt，`🏆 最高分: {endlessHighScore}`（🏆 → `trophy` 图标 / `C.brand.accentDark`）。
  - 描述 y=+90，26pt，"从已有关卡中随机抽取\n时间越来越紧！"。
  - 主按钮 `♾️ 开始挑战` 280×64 @ y=-20，`C.semantic.special`（♾️ → `infinity` 矢量图标）。
  - 关闭按钮 200×50 @ y=-140。
- **令牌/图标**：主按钮 `C.semantic.special`（无尽模式专属紫）；最高分 `C.brand.accentDark`。
- **按钮层级**：开始挑战=主（特殊色）；关闭=次。
- **文案风格**：突出"最高分"与紧张感，按钮用无尽专属色。
- **错位风险点**：⚠ 关闭按钮 y=-140 距面板底 -250 有 110，注意多行描述不与之重叠；⚠ 与每日挑战共用 `createPopupOverlay`，修改容器需同步回归两页。

### 4.13 解锁信息 showLockInfoPopup（弹窗）

- **用途**：点击未解锁关卡时展示解锁条件。
- **视觉结构**（现状 `ModalHost.showLockInfoPopup:246-316`）：
  - popup 全屏 + 遮罩（⚠ 硬编码 0,0,0,160 → `C.overlay.modal`）。
  - 面板 440×280，深色 `withAlpha(C.text.primary,255)`，圆角 20。
  - 标题 `未解锁` 36pt @ x=+22,y=+100 + `lock` 图标（琥珀）@ x=-72。
  - 解锁条件：按 `splitUnlockText` 断行，28pt，行距 38，居中。
  - 关闭 `知道了` 160×44 @ y=-105。
- **令牌/图标**：`lock` 矢量图标、`C.text.onBrand` 标题、条件行浅蓝字（⚠ 硬编码 200,220,255 → `C.text.onDark`）。
- **按钮层级**：知道了=主（次色底，唯一出口）。
- **错位风险点**：⚠ 多行条件时 `startY = 10 + (lines.length-1)*19`，需确认最多行数不超出面板 ±140；⚠ 现用 `app.lockInfoPopup` 引用 + `scheduleOnce destroy`，改走弹窗栈。

### 4.14 通用弹窗容器 createPopupOverlay（基础设施）

- **用途**：商店/每日挑战/无尽模式的统一容器。
- **规范签名**：`createPopupOverlay(parent, title, width, height): Node`。
- **结构**：
  1. `new Node('Popup')` → `setParent(PopupLayer)` → `UITransform(width,height)` → `ui.pushPopup(popup)`（顺序按 §2.4）。
  2. `Mask` 子节点：`drawPageBackground` 之外用全屏矩形 `C.overlay.modal` + 吞触摸。
  3. `Panel` 子节点：`drawWarmPanelBackground(panel, width, height, Tokens.radius.lg)`。
  4. `PopupTitle`：`fontSize=36`，`C.text.primary`（浅底深字），@ y=`height/2 - 40`。
- **错位风险点**：⚠ 现状 `createGraphics(popup,'Mask')` 的 Graphics 覆盖整屏（rect 用 DESIGN_WIDTH/HEIGHT），而 popup 自身 contentSize 是 width×height（如 580×700）——Graphics 绘制坐标相对 popup 节点中心，rect 全屏可以显示，但 popup 的 UITransform 尺寸小于遮罩尺寸会影响触摸命中与子节点裁剪；建议遮罩挂到独立全屏节点或把 popup contentSize 设为 720×1280、面板单独子节点承载（与签到/lock 一致）。

---

## 5. 弹窗与浮层统一架构（P0 修复）

> 本章专治用户截图中的"弹窗叠加 / 透出 / 截断"，是**弹窗/浮层层**的契约；§2 解决的是**全屏视图层**。81f2194 已修好视图 scale 过场，但弹窗层三套生命周期并存，故实测仍错乱。
> 约定：720×1280 设计分辨率，原点在屏幕中心，y 向上；`UI_2D_LAYER = 1<<25`；所有尺寸为设计像素。

### 5.1 弹窗分类与唯一入口

#### 5.1.1 三层模型（一个节点只能属于一层）

| 层 | 语义 | 父节点 | 生命周期 | 成员 |
|---|---|---|---|---|
| L1 全屏视图 | 互斥，同一时刻仅一个 active | `GameRoot`（见 §2.1） | `ui.show/activateNow/hideAll` | loading/menu/play/pause/result/collection/settings（pause/result 例外见 §2.2） |
| L2 叠加弹窗 | 全屏遮罩吞触摸，同屏最多一个（产品语义） | **`PopupLayer`**（GameRoot 子节点，在 7 视图之后创建，见 `GameApp.ts:369-377`） | `ui.pushPopup/popPopup/clearPopups` | 商店、每日挑战、无尽、签到、解锁信息、成就、重置确认（7 个） |
| L3 瞬时浮层 | 不进栈、不吞全屏、tween 结束即销毁 | 对应视图根节点**最后**（必要时 `setSiblingIndex(children.length-1)`） | `tween.stop(); off(); destroy()` | 解锁 Toast、飘字、倒计时、连击特效 |

- **禁止**弹窗挂到 `menuView/playView/settingsView`（截图2 的根因之一）；**禁止** Toast 进弹窗栈；**禁止**把弹窗节点存成 `GameApp` 字段来显隐。

#### 5.1.2 唯一入口 API（UIManager 对外只暴露这些）

```
app.ui.pushPopup(node, replaceTop = true): void      // 打开：完整构建 → active=true → 压栈
app.ui.popPopup(node?): void                          // 关闭：立即隐藏 + off + 出栈 + 帧末销毁
app.ui.replacePopup(build: () => Node): Node          // 新增：同帧"先关后开"原子替换
app.ui.clearPopups(): void                            // 视图切换：全部立即隐藏 + 出栈
app.ui.hasPopup(): boolean / topPopup(): Node | null  // 状态查询（回归断言用）
```

**禁止清单（可直接 grep）**：
- `app.lockInfoPopup` / `xxxPopup` 类字段持有弹窗节点
- `scheduleOnce(() => xxx.destroy())` 作为弹窗关闭手段
- `achievementPanel.toggle()` 直接改 `active`
- `showMenu()` / `buildMenuUI()` 里 `achievementPanel.build(...)`
- 弹窗 `setParent(this.app.menuView | playView | settingsView)`

#### 5.1.3 七个弹窗归属与责任方（精确）

| 弹窗 | 当前父节点（代码现状） | 目标父节点 | 打开方 / 压栈 | 关闭方 / 出栈 | 81f2194 后状态 |
|---|---|---|---|---|---|
| 商店 `showShop` | `createPopupOverlay(menuView,…)` 传参，**实际已挂 popupLayer** | `PopupLayer` | `ModalHost.showShop` → `pushPopup` | `dismissPopup`；购买刷新→`replacePopup` | 归属已改，**时序未修** |
| 每日挑战 `showDailyChallenge` | 同上（实际已挂 popupLayer） | `PopupLayer` | `ModalHost.showDailyChallenge` → `pushPopup` | `dismissPopup` | 归属已改，**时序未修** |
| 无尽 `showEndlessMode` | 同上（实际已挂 popupLayer） | `PopupLayer` | `ModalHost.showEndlessMode` → `pushPopup` | `dismissPopup` | 归属已改，**时序未修** |
| 签到 `showDailySignIn` | **已挂 popupLayer**（ModalHost.ts:321） | `PopupLayer` | `ModalHost.showDailySignIn` → `pushPopup` | `dismissPopup`；签到成功→`replacePopup` | 归属已改，**时序未修** |
| 解锁信息 `showLockInfoPopup` | **已挂 popupLayer**（ModalHost.ts:250） | `PopupLayer` | `ModalHost.showLockInfoPopup` → `pushPopup` | `dismissPopup` | 归属已改，**时序未修** |
| 成就 `AchievementPanel` | `menuView` + 字段自管（`toggle()`） | `PopupLayer` | `AchievementPanel.show()` → `pushPopup` | `AchievementPanel.hide()` → `popPopup` | **完全未迁移（截图2 主因）** |
| 重置确认 `confirmResetProgress` | `settingsView` + `scheduleOnce destroy` | `PopupLayer` | `SettingsView.confirmResetProgress` → `pushPopup` | `dismissPopup`（确认后先出栈再 `showMenu`） | **完全未迁移** |

> 结论：81f2194 只把前 5 个弹窗的**父节点**挪到了 PopupLayer，**没有改 UIManager 的销毁时序**；后 2 个连父节点都没挪。所以必须同时做 §5.2（时序）和 §5.3/§5.4（迁移）。

### 5.2 destroy 延迟问题的架构级对策（最关键）

#### 5.2.1 截图1 的精确复现链

1. `UIManager.popPopup` 现状（`UIManager.ts:172-174`）是 `target.destroy()`。Cocos 3.8 的 `destroy()` 只打 `ToDestroy` 标记，**真正从场景移除在帧末**；这期间 `node.isValid` 仍为 `true`、节点照常渲染。
2. 商店购买回调（`ModalHost.ts:80-81`）：`dismissMenuPopup(popup); this.showShop();` —— 旧弹窗已出栈但仍在渲染，新弹窗同帧压栈。
3. 于是**两个全屏 Mask 同帧叠加**：灰底叠加变深；旧弹窗正在被拆解的残缺绘制（白圆环 + 8 根放射线）与"✕ 关闭"透在新面板上，看起来像"同一份列表的不同位置"（用户放大核实的现象）。
4. `pushPopup(replaceTop=true)`（`UIManager.ts:151-156`）和 `clearPopups()`（`191-196`）同理，都是裸 `destroy()`。

**这是生命周期错，不是绘制错。** 现状关闭路径里的 `clearTouchListenersRecursive(popup)` 只 `off` 监听，**不隐藏节点**，救不了场。

#### 5.2.2 核心机制：`retirePopup()` —— 立即隐藏 → 再延迟销毁

在 `UIManager` 内新增**唯一销毁出口**，所有出栈路径必须经它：

```
private readonly retiring = new WeakSet<Node>();

/** 唯一弹窗销毁出口：当帧立即不可见 + 不可交互，再让引擎帧末回收。 */
private retirePopup(node: Node | undefined | null): void {
  if (!node || !node.isValid) return;
  if (this.retiring.has(node)) return;        // 幂等：挡住"关闭 + clearPopups"双重 retire
  this.retiring.add(node);
  node.active = false;                         // ① 当帧立即停止渲染（destroy 做不到，这步是关键）
  clearTouchListenersRecursive(node);          // ② 递归 off TOUCH_START/MOVE/END/CANCEL，解引用 dispatcher
  tween(node).stop();                          // ③ 停节点自身 tween（按钮按压回弹等）
  node.destroy();                              // ④ 仍走引擎延迟回收，但此刻已无视觉/交互副作用
}
```

铁律要点：
- ①② 必须在 ④ **之前同步执行**，顺序不可颠倒。
- **关闭回调不要依赖 destroy 的时序**：点了关闭就当作已关闭（当帧 `active=false`），不要 `scheduleOnce` 后再判断 `isValid`，更不要在回调里"等一帧"再重建。
- `isValid` 只能用于"是否可安全调用引擎 API"，**不得用于判断弹窗是否可见**（帧末前它恒为 true）。

#### 5.2.3 UIManager 三个方法的目标伪代码语义

```
pushPopup(popup, replaceTop = true):
  assert popup.parent === popupLayer              // 必须已完整挂载（见 §5.2.4）
  assert popup.active === true                    // 禁止半构建节点入栈
  if replaceTop and stack.length > 0:
    retirePopup(stack.pop())                      // ← 立即隐藏旧栈顶，不再裸 destroy
  stack.push(popup)

popPopup(popup?):
  target = popup ? removeFromStack(popup) : stack.pop()
  if not target and popup: target = popup          // 兼容"传入节点已不在栈中"的重复关闭
  retirePopup(target)                              // ← 统一出口（WeakSet 幂等）

clearPopups():
  while stack.length > 0:
    retirePopup(stack.pop())                      // ← 全部立即隐藏，当帧绝无残留遮罩

topPopup():
  while stack 非空 and 栈顶已 retire: 弹出它        // 防止已 retire 节点被当栈顶返回
  return stack 末元素 or null
```

新增 `replacePopup(build)` —— 专治"先关后开"同帧双遮罩（商店购买、签到成功）：

```
replacePopup(build: () => Node): Node:
  const next = build()          // 先在新节点上完成完整构建（挂 popupLayer/UITransform/遮罩/面板/监听），此时先不 push
  this.clearPopups()            // 同步 retire 全部旧弹窗：当帧立即隐藏
  next.active = true
  this.pushPopup(next, false)   // 栈已空，无需再 replace
  return next
```

为什么"先 build 再 clear"：中间无帧渲染，不出现空窗；且新节点构建不依赖旧节点的 `isValid`。

调用方改造示例（购买回调）：
```
// ❌ 现状（ModalHost.ts:80-81）
this.dismissMenuPopup(popup); this.showShop();
// ✅ 目标：showShop 拆成 buildShopPopup(): Node + 统一 push，回调改：
this.app.ui.replacePopup(() => this.buildShopPopup());
```

#### 5.2.4 容器与关闭的配套契约

- `createPopupOverlay` 现状顺序（`ModalHost.ts:214-218`）为 `setParent(popupLayer)` → `pushPopup` → `addComponent(UITransform)`。**改为**：
  ```
  new Node('Popup') → setParent(popupLayer) → layer=UI_2D_LAYER
  → addComponent(UITransform).setContentSize(720,1280)   // 根节点全屏，遮罩/面板都做子节点
  → 构建遮罩/面板/标题/关闭 → active=true
  → 由调用方 pushPopup                                   // 完整构建后才入栈
  ```
  禁止半构建节点入栈，否则 `topPopup()`/`clearPopups()` 会拿到无 UITransform 的节点。现状"遮罩 Graphics 用全屏 rect、popup contentSize 却是 580×700"的口径不一（§4.14），借此次统一为根节点 720×1280、面板独立子节点。
- 所有关闭路径收敛到统一 Helper，**调用方不再自己写 off**（集中在 `retirePopup`，避免遗漏/重复）：
  ```
  dismissPopup(node): void { this.app.ui.popPopup(node) }
  ```
- 遮罩点击关闭：用 `e.getUILocation()` 与**面板 contentSize 半宽高**比较（不要硬编码 `boardSize/2=300`），面板外 → `dismissPopup`。
- 铁律：同节点不可重复 `addComponent(Graphics)`。遮罩、面板背景、标题各自独立子节点（`createGraphics(popup,'Mask')`/`'Panel'` 现状正确；`showLockInfoPopup`/`showDailySignIn` 在 popup 上 `addComponent(Graphics)` 画遮罩、面板另建节点，也合法，保持）。

### 5.3 AchievementPanel 改造方案

#### 5.3.1 决策：改成"每次打开新建 rootNode + pushPopup，关闭 popPopup 销毁"（推荐）

理由：① 天然无状态残留（0/16 → 解锁后的列表、滚动位置、拖拽状态全部重新初始化）；② 与其余 6 个弹窗同构，能被 `clearPopups()` 一并清理；③ 不再与 `showMenu()` 的 `safeDestroyAllChildren(menuView)` 抢生命周期（现状 `build()` 每次 new 节点挂 menuView，从不自行销毁）。

#### 5.3.2 字段与职责拆分

```
长生命周期字段（保留）: system, toastParent, TOAST_DURATION
会话级字段（每次 show 重建，close 置 null）:
  rootNode, panelNode, listContent, isDragging, scrollMinY, scrollMaxY,
  dragStartScreenY, contentStartY
```

- **移除公开方法 `toggle(visible?)`**（铁律：不留兼容壳）。`MenuView.ts:128` 改为 `onClick: () => this.app.achievementPanel?.show()`。
- `system.onUnlock(cb)` **只在 constructor 注册一次**；回调 `showUnlockToast` 不得引用 `rootNode`（迁移后它是会话级），生命周期才安全。

#### 5.3.3 目标接口伪代码

```
/** 构建一帧新的成就弹窗子树，返回已挂 PopupLayer 的 root（不 push） */
private buildPopup(parent, screenW, screenH, board): Node {
  const root = new Node('AchievementRoot')
  root.setParent(parent)                 // parent = app.popupLayer
  root.layer = UI_2D_LAYER
  root.addComponent(UITransform).setContentSize(screenW, screenH)
  root.setPosition(0,0,0)
  // 遮罩用 C.overlay.modal，TOUCH_START/MOVE/END 均 e.propagationStopped=true
  // 点击面板外 → this.hide()（面板半宽高由 5.5 的视口推导，不用 300 硬编码）
  // 面板/头部/标题/关闭按钮/列表容器全部作为 root 子节点构建（尺寸沿用 §4.9）
  this.rootNode = root
  this.panelNode = ...
  this.listContent = ...
  this.setupDragScroll()
  this.renderList()
  return root
}

show(): void {
  if (this.app.ui.hasPopup()) return       // 防连点 / 防嵌套
  const root = this.buildPopup(this.app.popupLayer, DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE)
  root.active = true
  this.app.ui.pushPopup(root, true)        // 若仍有旧栈则 retire（当帧隐藏）
}

hide(): void {
  if (!this.rootNode) return
  this.app.ui.popPopup(this.rootNode)      // 内部 retire：active=false + off + destroy
  this.rootNode = null
  this.panelNode = null
  this.listContent = null
  this.isDragging = false
}
```

- 遮罩点击、右上角 `CloseBtn` 的回调一律 `() => this.hide()`（现状是 `toggle(false)`，只隐藏不销毁 → 状态残留）。
- `showUnlockToast` 的父节点强制取 `this.toastParent`（由 `setToastParent(playView)` 显式设置，`PlayView.ts:151` 已有调用）；**删掉** `?? (this.rootNode ? this.rootNode.parent : null)` 回退——迁移后 rootNode 是会话级，回退会把 Toast 挂到已 retire 的节点上。Toast 销毁仍需 `tween.stop()` 后再 `destroy()`。

#### 5.3.4 build() 调用时机（关键改动）

- **从 `MenuView.showMenu()` 链路彻底移除**：删除 `buildMenuUI()` 末尾 `MenuView.ts:326-330`（`if (!this.app.achievementPanel) new AchievementPanel(...)` + `achievementPanel.build(menuView, ...)`）。
- `buildMenuUI()` 只保留入口按钮 `onClick: () => this.app.achievementPanel?.show()`（`MenuView.ts:128`）。
- 单例构造上移到 `GameApp` 初始化区（与 `achievementSystem` 同处），或首次 `show()` 时懒创建；**绝不放 `buildMenuUI()`**。
- 只在 `show()` 内 `buildPopup(...)`；关闭即销毁，下次打开全新建。`safeDestroyAllChildren(menuView)` 不再间接决定成就面板的生死。

### 5.4 逐弹窗迁移清单

| # | 弹窗 | 当前机制（代码现状） | 目标机制 | 改动文件 | 风险点 |
|---|---|---|---|---|---|
| 1 | 商店 | 已挂 popupLayer + `pushPopup`；购买用 `dismissMenuPopup + showShop` 同帧重建 | `showShop` 拆出 `buildShopPopup(): Node`；购买改 `ui.replacePopup(() => buildShopPopup())`；关闭走 `dismissPopup` | `UIManager.ts`（retire/replace）、`views/ModalHost.ts:36-108,211-243` | 旧节点帧末前 `isValid=true`，替换判定必须靠 `active=false`，不能靠 `isValid`；商品行 ×120 步长勿越面板底 |
| 2 | 每日挑战 | `createPopupOverlay` 已挂 popupLayer + `pushPopup`；`dismissMenuPopup` 后 `showPlay()` 双清理 | 保持 `pushPopup`；关闭统一 `dismissPopup`；`replacePopup` 幂等兜双重清理 | `views/ModalHost.ts:110-165`、`UIManager.ts` | 面板高 500（±250），关闭按钮 y=-180 距底 70；`showPlay` 内 `clearPopups()` 与 dismiss 重复，retire 必须幂等 |
| 3 | 无尽模式 | 同每日挑战 | 同每日挑战 | `views/ModalHost.ts:167-208` | 与每日挑战共用 `createPopupOverlay`，改容器须两页同回归；关闭按钮 y=-140 勿与多行描述重叠 |
| 4 | 每日签到 | 已挂 popupLayer + `pushPopup`；签到回调 `clearTouchListenersRecursive + popPopup + showDailySignIn` 同帧双遮罩 | 签到成功改 `ui.replacePopup(() => buildSignInPopup())`；关闭走 `dismissPopup`；去掉调用方自写 off | `views/ModalHost.ts:311-477`、`UIManager.ts` | `canSign` 两分支下签到/关闭按钮 Y 必须互斥（现状 -145 / -200 分支保留并测试）；遮罩点击判定用 panelW/panelH 半宽高 |
| 5 | 解锁信息 | 已挂 popupLayer + `pushPopup`；关闭回调自写 off + `popPopup` | 关闭统一 `dismissPopup`；去掉自写 off | `views/ModalHost.ts:248-309` | 多行条件 `startY = 10 + (lines.length-1)*19`，确认最多行数不超面板 ±140 |
| 6 | 成就面板 | 字段自管 `rootNode` + `toggle()`，挂 menuView，从不在自己生命周期销毁；`build()` 在 `showMenu` 每次调用 | 按 §5.3：`show()/hide()` 走 `pushPopup/popPopup`，每次新建 rootNode，关闭即销毁；`buildMenuUI` 移除 build | `cocos/AchievementPanel.ts`、`views/MenuView.ts:128,326-330`、`GameApp.ts:143`（构造上移）、`views/PlayView.ts:151`（Toast 父节点保留） | 入口连点（`hasPopup` 防重）；`showUnlockToast` 父节点回退失效；`onUnlock` 不得重复注册；滚动/拖拽会话状态必须随 root 重建 |
| 7 | 重置确认 | 挂 `settingsView` + `scheduleOnce(overlay.destroy())`，完全绕栈 | 按 §5.1.2 挂 popupLayer + `pushPopup`；确认后先 `dismissPopup` 再 `showMenu()` | `views/SettingsView.ts:165-216` | 确认按钮里 `showMenu()` 会再 `clearPopups()`，retire 幂等兜底；面板独立子节点承载 Graphics（铁律，现状已遵守） |

### 5.5 成就列表截断修复

#### 5.5.1 病根

- `cullListItems`（`AchievementPanel.ts:206-221`）用 `boardSize=600` 固定算 `visibleTop=+300 / visibleBottom=-300`，再加 `margin=50` → 实际保留到 `y=-350`，比面板底 `-300` 多 50px；没有 Mask，这些项就"半个身子"露在面板外的深遮罩上 → 截图2"最后一项连击新手被底边硬截断，显示一半"。
- 三处 `const boardSize = 600`（`build`/`cullListItems`/`renderList`）是硬编码；滚动边界用 `visibleBottom = -boardSize/2 + 40 = -260`，与 cull 的 `-300±50` **口径不一致**。
- `renderList` 的 `startY = 170`，首项顶 `210` 与头部（中心 245，占 190–300）重叠约 20px。

#### 5.5.2 对齐方案：单一视口真源

```
// 从 uiPrimitives 导入 BOARD_SIZE，删除三处 magic number
private readonly BOARD = BOARD_SIZE;          // 600
private readonly HEADER_H = 110;
private readonly LIST_PAD_TOP = 12;
private readonly LIST_PAD_BOTTOM = 16;

/** 列表可视区（面板坐标系，y 向上）—— cull 与滚动边界共用同一真源 */
private getListViewport(): { top: number; bottom: number } {
  return {
    top:    this.BOARD / 2 - this.HEADER_H - this.LIST_PAD_TOP,  // 178
    bottom: -this.BOARD / 2 + this.LIST_PAD_BOTTOM,             // -284
  };
}
```

- `renderList`：`startY = viewport.top - itemHeight/2`（=138，首项顶恰落在 `viewport.top`，不再压头部）；`visibleSpan = viewport.top - viewport.bottom`；`totalListSpan = itemCount*itemHeight + (itemCount-1)*gap`；`scrollMaxY = max(0, totalListSpan - visibleSpan)`。
- `cullListItems(contentY)`：可见区改用 `getListViewport()`；**`margin = 0`（最多 1px 容差）**；判定改为"整项落在视口内才显示"：
  ```
  child.active = (itemTop <= viewport.top + 1) && (itemBottom >= viewport.bottom - 1)
  ```
  任何项都不会越过面板边界；滚到底时最后一项底 = `viewport.bottom = -284`，距面板底 `-300` 还有 16px 安全余量 → **最后一项完整显示且不出面板**。
- 若产品要求"边缘半项"的平滑裁切（整项显隐不够顺滑），在 `listContent` 外包一层 `Mask`（`type = RECT`，`UITransform` 尺寸 = 视口宽高），cull 退化为粗筛；**禁止用负 margin 换半项显示**——那正是当前截断成因。
- 备注：截图2 中 16 项统一灰锁图标在 0/16 解锁时是合理的，本次不改；`def.icon` emoji 按 §1.6 映射矢量图标属于后续令牌化，不属 P0。

### 5.6 回归验证清单

#### 5.6.1 编辑器逐项验证（不再叠加 / 不再透出 / 切视图无残留）

1. 商店连续购买 3 次：无深灰遮罩叠加、无白圆环+放射线残留、无第二个"✕ 关闭"。
2. 商店打开 → 直接点关卡卡进 `play` → 返回 `menu`：无残留遮罩，列表不重复。
3. 成就打开/关闭反复 10 次：无半透明面板叠加，列表项数恒定 16，滚动位置每次从顶部开始。
4. 成就打开 → 点面板外 → 只关成就，**不下发**下层关卡卡点击；右上角 ✕ 同样生效。
5. 成就滚到底：最后一项"连击新手"完整显示，底部与面板底边有可见间距（约 16px），不越界、不被截断。
6. 游戏中解锁成就：Toast 出现在 `playView` 顶部；此刻打开成就面板，Toast 不跑进面板/不随面板销毁。
7. 解锁信息开→关→再开、签到点击刷新：全程无双遮罩闪烁。
8. 重置确认：取消 → 面板消失；确认 → 回菜单后无 `ConfirmOverlay` 残留。
9. 依次 `menu→play→collection→settings→menu` 并在每页尝试开弹窗：始终 `ui.hasPopup()===false` 且无可见浮层。
10. 连点成就入口 5 次：只打开一个成就面板（`hasPopup()` 防重生效）。

#### 5.6.2 静态 grep 断言（可作为 CI / review 检查）

```
# 1. UIManager 内不得再有裸 destroy（必须统一 retirePopup）
grep -n "target.destroy\|\.destroy()" assets/scripts/core/UIManager.ts        # 期望：仅 retirePopup 一处
# 2. 弹窗关闭不得再靠 scheduleOnce destroy
grep -rn "scheduleOnce(.*destroy" assets/scripts/cocos                        # 期望：0
# 3. 成就面板不得字段自管 toggle / 在菜单里 build
grep -rn "achievementPanel?.toggle\|achievementPanel.toggle" assets/scripts   # 期望：0
grep -rn "achievementPanel.build\|AchievementPanel.*build" assets/scripts/cocos/views/MenuView.ts  # 期望：0
# 4. 弹窗不得挂到视图节点
grep -rn "setParent(this.app.menuView)\|setParent(this.app.settingsView)" assets/scripts/cocos/views/ModalHost.ts assets/scripts/cocos/views/SettingsView.ts  # 期望：0
# 5. AchievementRoot 只在 buildPopup 里 new 一次
grep -rn "new Node('AchievementRoot')" assets/scripts                          # 期望：1
# 6. 所有关闭路径都走 ui.popPopup / dismissPopup
grep -rn "clearTouchListenersRecursive(popup)" assets/scripts/cocos/views     # 期望：0（集中到 retirePopup）
# 7. 视口真源：不得再有硬编码 boardSize=600 参与 cull
grep -n "const boardSize = 600" assets/scripts/cocos/AchievementPanel.ts      # 期望：0
```

#### 5.6.3 项目铁律复核（改造后逐条确认）

- 同节点未重复 `addComponent(Graphics)`（遮罩/面板/标题各独立子节点）。
- 每个 `new Node` 都有 `setParent` + `UITransform` + `layer = UI_2D_LAYER`。
- 注册 `TOUCH_*` 的节点都有 `UITransform`。
- 销毁前先 `off` 监听——现统一在 `retirePopup()` 内完成，调用方不再手写一个漏网的。

---

## 6. 商店列表展示方案（P0 修复）

> 本章专治用户截图的"商品溢出面板、显示不全、错乱、✕关闭压住商品"。
> §5 管弹窗**生命周期**（怎么活、怎么死、怎么原子重建），本章管商店**内容层**（12 件商品怎么摆、怎么翻、怎么重绘）。两者叠加才完整：**任何重建都必须走 §5.2.3 的 `ui.replacePopup(...)`，不得另起炉灶。**
> 约定同 §5：720×1280，原点屏幕中心，y 向上；面板内元素坐标以**面板中心**为原点。
> 真源：`shopConfig.ts`（SHOP_ITEMS 12 项）、`DesignTokens.ts`（令牌）、`IconDrawer.ts`（27 图标）、`uiPrimitives.ts`（原语签名）。
> 现状病根（用户已核实，作为设计输入）：12 项以 `y = 200 - i*120` 绘制，i=11 时 y=-1120；面板仅 580×700（可视 y∈[-350,350]），i=5..11 全溢出且无裁剪；关闭按钮 y=-300 与第 5 项（y=-280，占 -325~-235）重叠。

### 6.1 方案选型：明确推荐"分页"

#### 6.1.1 两种方案在 Cocos 程序化 UI 下的成本/风险对比

| 维度 | 滚动条（拖拽列表） | 分页（推荐） |
|---|---|---|
| 视口裁剪 | 无 ScrollView/prefab，无 Mask 组件可用；需手写 cull（只渲染可见项）。§5.5 已记录成就列表因手写 cull 的 `margin` 口径不一致，导致"最后一项被底边截断"——**同类 bug 会在商店复现** | 每页只 build 4 个槽位，天然不溢出，**零裁剪代码、零越界风险** |
| 触摸事件 | 需在列表节点上手写 TOUCH_START/MOVE/END 跟踪 `getUILocation().y` 偏移，还要处理惯性/边界回弹；而 `createPopupOverlay` 已在 popup 根节点吞掉 TOUCH_START/MOVE/END 并 `propagationStopped=true`（`ModalHost.ts:242-244`），拖拽手势会被吞或与"点面板外关闭"判定互相误触发 | 只有"上一页/下一页/关闭/购买"点击，全部复用现有 `createButton` 的成熟 TOUCH_END 回调与按压回弹（`uiPrimitives.ts:298-326`）；**不引入任何新触摸节点** |
| 与项目历史崩溃的关系 | 项目多次因"触摸节点无 UITransform / 销毁时序"崩溃（§2.3 第4步、§5.2）。滚动需新建拖拽节点 → 每建一个就多一个 `UITransform` + `off` 监听的合规检查点，且 `replacePopup` 整树重建时拖拽中指状态必须清零，否则悬空引用 | 无新增触摸节点、无拖拽状态；重建前后状态只有一个数字 `shopPage`，易保证合规 |
| 购买后重建保持 | 需保存浮点滚动偏移，重建后重设 content 位置并重新触发 cull；偏移与 cull 口径稍有不一致就会"重建后错位/空白" | 只需保存页索引（0..3），重建时按索引 slice 即可，**天然稳定** |
| 与商品数据的契合 | 12 项混合 4 类，滚动是扁平长列表，类别信息只能靠行内角标弱提示 | `type` 天然分 4 组（消耗4/永久3/礼包2/特殊3）→ **恰好 4 页**，每页一个明确类别标题，信息架构更清楚 |
| 实现/回归成本 | 高（裁剪 + 手势 + 边界 + 惯性 + 重建偏移 5 处新逻辑） | 低（约 1 处状态 + 3 个按钮回调，复用全部现有原语） |

#### 6.1.2 结论

**选分页，且按 `SHOP_ITEMS.type` 分成 4 页。** 理由三句话：① 12 项刚好按类别分成 4/3/2/3 四组，分页后每页最多 4 行，从根上消灭溢出与裁剪需求；② 项目无 ScrollView、无 Mask，且历史多次因触摸节点/销毁时序崩溃，分页不新增任何拖拽手势节点，风险远低于滚动；③ 用户明说"滚动条或下一页更好"，分页在 Cocos 程序化 UI 下是**成本更低、回归更稳、信息更清晰**的那一个，并天然满足"购买后整树重建仍保持位置"。

### 6.2 分页数据模型

#### 6.2.1 分组与页序（4 页，12 项全覆盖）

在 `ModalHost.ts` 模块级派生页定义（**不改 shopConfig.ts**，它保持纯数据）：

```
const SHOP_PAGE_DEFS = [
  { title: '消耗道具', icon: 'refresh',  color: C.semantic.info,     types: ['extraUndo','extraTime','comboProtect'] },
  { title: '永久升级', icon: 'infinity', color: C.semantic.special,  types: ['permanent'] },
  { title: '礼包',     icon: 'gift',     color: C.brand.accentDark,  types: ['bundle'] },
  { title: '特殊道具', icon: 'diamond',  color: C.brand.coral,       types: ['special'] },
] as const;
// 每页 items = SHOP_ITEMS.filter(i => def.types.includes(i.type))；页内顺序沿用 SHOP_ITEMS 原顺序。
```

| 页索引 | 类别标题 | type | 项数 | 商品 id（页内顺序） | 组图标 / 组色 |
|---|---|---|---|---|---|
| 0 | 消耗道具 | extraUndo / extraTime / comboProtect | 4 | extra_undo, extra_time, combo_shield, combo_boost | `refresh` / `C.semantic.info` |
| 1 | 永久升级 | permanent | 3 | permanent_undo, permanent_time, permanent_combo | `infinity` / `C.semantic.special` |
| 2 | 礼包 | bundle | 2 | starter_bundle, mastery_bundle | `gift` / `C.brand.accentDark` |
| 3 | 特殊道具 | special | 3 | scoring_boost, level_skip, reward_multiplier | `diamond` / `C.brand.coral` |

- 总页数：`SHOP_PAGE_DEFS.length = 4`。
- 每页条数：2~4，**统一预留 4 个槽位**（不足的槽位不 build，留白），保证页码导航/关闭按钮位置恒定不跳动。
- 全覆盖断言：`SHOP_PAGE_DEFS.flatMap(d => d.items).length === SHOP_ITEMS.length`（=12），且 id 集合相等（见 §6.7.2）。

#### 6.2.2 页码存储位置（关键 · 最易错）

**必须存 `ModalHost` 实例字段，绝不存 popup 局部变量或节点。**

```
class ModalHost {
  private shopPage = 0;   // ← 唯一真源，会话级；buildShopPopup / 回调都读它
  ...
}
```

原因链：
- `replacePopup(() => this.buildShopPopup())`（`ModalHost.ts:81`、`§5.2.3`）每次都 `new` 一棵新 popup 子树；任何 `const page = ...` / `let page = ...` 写在 `buildShopPopup` 里都会随旧节点 retire 一起丢失，购买后必然弹回第 0 页。
- `ModalHost` 由 `GameApp` 长生命周期持有，实例字段跨 `replacePopup` 存活；`shopPage` 只是一个 0..3 的整数，无悬空引用风险。
- 翻页与购买**统一改同一字段、走同一重建路径**：

```
// 翻页
const gotoPage = (next: number) => {
  if (next < 0 || next >= SHOP_PAGE_DEFS.length || next === this.shopPage) return;
  this.shopPage = next;                                   // ① 先改实例字段
  this.app.ui.replacePopup(() => this.buildShopPopup());  // ② 整棵重建，build 内读 this.shopPage
};

// 购买成功（沿用 §5.2.3，勿改回 dismiss+showShop）
this.app.ui.replacePopup(() => this.buildShopPopup());    // this.shopPage 不变 → 页码保持
```

- `buildShopPopup()` **禁止**出现 `const page` / `let page` / 从节点读页码；开头只允许 `const def = SHOP_PAGE_DEFS[this.shopPage]`。
- 重置时机：默认**不重置**（会话内保持上次浏览页，体验更好）。若某业务要求"每次打开从第 0 页开始"，只在 `showShop()` 入口显式 `this.shopPage = 0`，**不要**在关闭回调里重置（关闭后实例字段仍有效）。

#### 6.2.3 页边界与禁用态

- 上一页：`gotoPage(this.shopPage - 1)`；`shopPage === 0` 时按钮置禁用（底 `C.surface.sunken`、文字 `C.text.muted`），点击 no-op 或飘字"已是第一页"。
- 下一页：`gotoPage(this.shopPage + 1)`；`shopPage === 3` 时禁用。
- 页码指示：`第 ${this.shopPage + 1} / ${SHOP_PAGE_DEFS.length} 页`，`Tokens.fontSize.base`(22) / `C.text.secondary`。

### 6.3 面板尺寸与逐行坐标

#### 6.3.1 面板尺寸

`this.createPopupOverlay(this.app.menuView, '商店', 640, 920)` → 挂 `PopupLayer`（§5.2.4），可视 y∈[-460,460]，x∈[-320,320]。
放大面板（原 580×700）是为容纳"4 行 + 导航 + 关闭"且不重叠；`createPopupOverlay` 的"点面板外关闭"判定用传入的 `width/2,height/2`（`ModalHost.ts:247`），会随 640×920 自动同步——**禁止再硬编码 `boardSize/2=300`**。

#### 6.3.2 可用区推导链（自顶向下，单位 px）

```
面板顶 +460
  → 标题 y=420（height/2-40，字号36，与 `createPopupOverlay` 一致）
  → 代币余额 y=368（coin 图标 + 数值，30pt）
  → 分隔线 y=338（560×2）
  → 分类标签 y=306（组图标 24 + 标题 22pt / base）
  → 列表槽位区：行0=232 / 行1=114 / 行2=-4 / 行3=-122（步长118，行高100）
       行3 底边 = -122-50 = -172
  → 页码导航 y=-232（上一页/下一页 180×52，页码指示居中）
       导航顶边 = -232+26 = -206  → 与行3底 -172 留 34px 间隙 ✓
  → 关闭按钮 y=-360（200×52）
       关闭顶边 = -360+26 = -334 < 导航底边 -258 ✓
       关闭底边 = -360-26 = -386 > 面板底 -460（余量74）✓
面板底 -460
```

#### 6.3.3 每页商品逐行 y 坐标（固定 4 槽位）

| 槽位 | 中心 y | 行底（roundRect 相对行节点） | 占用 y 区间 | 令牌 |
|---|---|---|---|---|
| 0 | **232** | `roundRect(-280,-50,560,100,14)` | [182, 282] | 行底 `withAlpha(C.surface.card,220)` + 描边 `withAlpha(C.brand.primary,40)` |
| 1 | **114** | 同上 | [64, 164] | 同上 |
| 2 | **-4** | 同上 | [-54, 46] | 同上 |
| 3 | **-122** | 同上 | [-172, -72] | 同上 |

- 行步长 = 118，行高 = 100，**行间距 = 18**。
- 实现：建一个 `ListRoot` 节点（UITransform 560×720，`setParent(popup)`，`setPosition(0,0,0)`——仅作容器不做布局偏移）；4 行节点 `RowK` 作为其子节点 `setPosition(0, slotY, 0)`，slotY 直接用上表面板坐标；**翻页不手动删子节点**，整棵 `replacePopup` 重建（§6.2.2）。
- 页内第 k 件商品 → 槽位 k（k=0..items.length-1）；items.length<4 时高位槽位不 build，留白。

### 6.4 分类标签、页码导航、关闭按钮

#### 6.4.1 分类标签（分组标题）

每页顶部一行，中心 (0, 306)：
- 组图标：独立子节点 `Graphics`，`drawIcon(gfx, def.icon, -70, 306, 24)`，色 `def.color`（图标右缘 -58，距 4 字标题左缘约 -44 留 14px）。
- 标题：`createLabel(popup, 'CategoryTitle', def.title, Tokens.fontSize.base /*22*/, def.color)`，`node.setPosition(0, 306, 0)`（图标与文字整体居中，图标可放文字左侧 x≈-70，按文字宽微调）。
- 可选：右侧显示该页数量 `(${pageItems.length})`，`Tokens.fontSize.sm`(18) / `C.text.muted` @ x≈+180。
- 4 页的 `def.icon`/`def.color` 见 §6.2.1 表；类别色同时驱动该页商品图标着色（§6.5.1）。

#### 6.4.2 页码导航（y=-232）

| 元素 | x | y | 尺寸 | 令牌 / 图标 |
|---|---|---|---|---|
| 上一页 `PrevPage` | -200 | -232 | 180×52 | `createButton`；常态底 `C.text.secondary` / 文字 `C.text.onBrand` "上一页"；禁用底 `C.surface.sunken` / 文字 `C.text.muted`。回调 `() => gotoPage(this.shopPage-1)` |
| 页码指示 `PageIndicator` | 0 | -232 | 宽 200 | `createLabel(..., Tokens.fontSize.base /*22*/, C.text.secondary)`，文本 `第 n / 4 页` |
| 下一页 `NextPage` | +200 | -232 | 180×52 | `createButton`；常态底 `C.brand.primary` / 文字 `C.text.onBrand` "下一页"；禁用态同上。回调 `() => gotoPage(this.shopPage+1)` |

- 图标说明：`IconDrawer` 现有 27 图标**无左右箭头、无 close**（见 `ALL_ICON_NAMES`），故导航与关闭一律用**纯中文文字**（"上一页/下一页/关闭"），不用 emoji、也不强行套用不相干图标；待后续补 `arrowLeft/arrowRight/close` 图标再替换（§1.6 的 ✕ 矢量化目标届时统一处理）。
- 布局校验：上一页占 x∈[-290,-110]，页码指示约 [-100,100]，下一页占 [110,290]，互不重叠且都在面板半宽 320 内 ✓。

#### 6.4.3 关闭按钮（新位置，不与列表冲突）

| 元素 | x | y | 尺寸 | 令牌 |
|---|---|---|---|---|
| 关闭 `Close` | 0 | **-360** | 200×52 | `createButton(popup,'Close','关闭',200,52,()=>this.dismissMenuPopup(popup))`；底 `withAlpha(C.text.secondary,255)` / 文字 `C.text.primary`；用 `getComponent(Graphics)` 重画 `roundRect(-100,-26,200,52,Tokens.radius.full)`（现存写法可保留，注意与 createButton 共用同一 Graphics，属覆盖重画非重复 addComponent） |

- 与列表底（-172）、导航底（-258）均留 ≥76px 间隙，彻底解决"✕关闭压住永久记忆"。
- 沿用 §5.2.4：关闭走 `dismissMenuPopup` → `ui.popPopup` → 内部 `retirePopup` 统一 off + 延迟销毁；调用方不再手写 `clearTouchListenersRecursive`。

### 6.5 商品行重绘规范

#### 6.5.1 id → IconName 映射（12 项，全部用矢量图标替代 emoji）

映射原则：优先取**语义**而非 emoji 字面；`IconDrawer` 无 `shield/rocket/star` 图标时取最接近的现有图标（见 §6.1.1 对"读全文件"的要求）。

| id | 名称 | 原 emoji | → IconName | 理由 |
|---|---|---|---|---|
| `extra_undo` | 时光倒流 | ⏪ | `refresh` | 回转/撤销语义 |
| `extra_time` | 时间宝石 | 💎 | `timer` | "+30 秒"时间语义优先于宝石字面（`diamond` 留给稀有项） |
| `combo_shield` | 连击护盾 | 🛡️ | `lock` | 库无 shield；"保留 70% 连击"=锁定，取 `lock` |
| `combo_boost` | 连击狂热 | 🔥 | `bolt` | 2x 加成/狂热 = 闪电 |
| `permanent_undo` | 永久记忆 | 🧠 | `book` | 永久记录 = 记忆手册 |
| `permanent_time` | 时间扭曲 | ⏳ | `infinity` | 永久 +15 秒，∞ 表永久 |
| `permanent_combo` | 连击大师 | ⚡ | `trophy` | 大师/精通 = 奖杯 |
| `starter_bundle` | 新手礼包 | 🎁 | `gift` | 礼包 |
| `mastery_bundle` | 精通礼包 | 🏆 | `sparkle` | 进阶礼包（`gift/trophy` 已用于更贴切项） |
| `scoring_boost` | 双倍积分 | ✨ | `diamond` | 稀有加倍 |
| `level_skip` | 跳关卡 | 🚀 | `play` | 直接进入下一关（库无 rocket） |
| `reward_multiplier` | 赏金猎人 | 💰 | `coin` | 金币 x3 |

建议集中成映射表 `const SHOP_ICON: Record<string, IconName> = {...}`；显示层**只读 `SHOP_ICON[item.id]`，不再读 `item.icon`（那是 emoji 字段）**。

#### 6.5.2 行内元素、字号/颜色令牌、已拥有态

行内所有元素都 `setParent(RowK)`，坐标相对**行中心**（`RowK` 自身 `setPosition(0, slotY, 0)`，slotY 取 §6.3.3 的面板坐标）。层级如下，每个 `new Node` 都带 `UITransform` + `layer=UI_2D_LAYER`：

```
popup
└─ ListRoot (UITransform 560×720, setPosition(0,0,0))
   └─ RowK    (UITransform 560×100, setPosition(0, slotY, 0))
      ├─ Bg   createGraphics(RowK,...)   → roundRect(-280,-50,560,100,14)
      ├─ Icon createGraphics(RowK,'Icon') → drawIcon(gfx, SHOP_ICON[id], -240, 0, 48)
      ├─ Name createLabel(RowK,...)      → setPosition(-40, 22, 0)
      ├─ Desc createLabel(RowK,...)      → setPosition(-40, -22, 0)
      └─ Buy  createIconTextButton(RowK,...) → setPosition(205, 0, 0)
```

下表坐标均相对 `RowK` 中心：

| 元素 | 相对 x | 相对 y | 尺寸 | 令牌 / 图标 |
|---|---|---|---|---|
| 行底 | 0 | 0 | 560×100 圆角14 | `createGraphics(RowK,\`Bg_${id}\`)`；`fillColor=withAlpha(C.surface.card,220)`；描边 `withAlpha(C.brand.primary,40)`、lineWidth 1.5 |
| 商品图标 | -240 | 0 | size 48 | **独立子节点** `Icon` 的 `Graphics`：`createGraphics(RowK,'Icon')` 取 gfx；`fillColor=strokeColor=def.color`（本页组色）；`drawIcon(gfx, SHOP_ICON[id], -240, 0, 48)` |
| 名称 | -40（node 中心） | +22 | contentSize 320×40，左对齐 | `createLabel(RowK, ...)` 后设 `horizontalAlign=HorizontalTextAlignment.LEFT`；`Tokens.fontSize.md`(26) / `C.text.primary`；文本 `item.displayName`；`recommended` 项右侧可加 `sparkle` 小图标(size20, `C.brand.accent`) |
| 描述 | -40（node 中心） | -22 | contentSize 320×36，左对齐 | `createLabel(RowK, ...)`，`Tokens.fontSize.sm`(18) / `C.text.secondary`；文本 `item.description` |
| 价格按钮 | +205 | 0 | 140×48 | `createIconTextButton(RowK,\`Buy_${id}\`,'coin',\`${item.cost}\`,140,48,onBuy)` 后 `node.setPosition(205,0,0)`；按钮底 `C.brand.primary` / 文字 `C.text.onBrand` |

- **左对齐落地写法**（`createLabel` 默认居中，必须改）：`const lbl = createLabel(RowK, 'Name', item.displayName, Tokens.fontSize.md, C.text.primary); lbl.horizontalAlign = HorizontalTextAlignment.LEFT; lbl.node.getComponent(UITransform)!.setContentSize(320,40); lbl.node.setPosition(-40, 22, 0);` → 文字左边缘落在 x=-200，与图标右缘(-216)留 16px；文字右缘 x=120，与价格按钮左缘(135)留 15px ✓。
- **图标必须画在独立子节点**：`uiPrimitives.ts:279-282` 注释明确——调用方常对按钮父节点 `getComponent(Graphics)` 追加底色会盖住同节点图标；子节点渲染晚于父节点，图标才稳定可见。本方案行底已是独立 `Graphics` 节点，图标另起 `Icon` 子节点最稳。
- **已拥有态**（仅 `consumable===false` 且 `progress.purchasedItems.includes(item.id)`）：价格按钮改为 `createButton(RowK,\`Owned_${id}\`,'已拥有',140,48,()=>{})`，底 `C.surface.sunken`、文字 `C.text.muted`，点击 no-op（或飘字"已拥有"）；图标 `withAlpha(def.color,140)` 降饱和；行底 `withAlpha(C.surface.sunken,160)`。判定沿用现有 `const owned = !item.consumable && progress.purchasedItems.includes(item.id)`（`ModalHost.ts:48`）。
- **代币不足**：点击不扣款，`app.showFloatingText('代币不足!', C.semantic.danger, 0)`；余额与购买逻辑沿用 `ModalHost.ts:66-82`，仅把末尾重建改成 `replacePopup`（§6.2.2）。
- **铁律**：以上每个 `new Node` 都 `setParent` + `layer=UI_2D_LAYER` + `UITransform`（`createGraphics/createLabel/createButton/createIconTextButton` 已内置）；触摸节点均有 UITransform；不重复 `addComponent(Graphics)`（行底/图标分节点）；回调不直接 destroy，统一 `replacePopup`/`dismissMenuPopup`。

### 6.6 逐项坐标总表（可直接照抄）

面板 640×920，以下均为**面板中心原点**坐标；令牌缩写见 §1.2/§1.3。

| 元素 | 节点名 | x | y | w | h | 字号/令牌 | 图标 |
|---|---|---|---|---|---|---|---|
| 面板 | Popup / Panel | 0 | 0 | 640 | 920 | `drawWarmPanelBackground(gfx,640,920,Tokens.radius.lg)` | — |
| 标题 | PopupTitle | 0 | **420** | — | — | 36 / `C.text.primary`（`createPopupOverlay` 内 `height/2-40`） | — |
| 代币余额 | Coins | 0 | **368** | — | — | `createLabel(popup,'Coins',\`${progress.coins}\`,30,C.brand.accentDark)` @ x=+30 | `coin` 图标 `drawIcon(gfx,'coin',-50,368,32)` 独立子节点 / 同色 |
| 分隔线 | Divider | 0 | **338** | 560 | 2 | `withAlpha(C.brand.primary,30)` | — |
| 分类标签 | CategoryTitle | 0 | **306** | — | — | 22 / `def.color` | `def.icon` size24 @ x≈-70 |
| 列表槽位0 | RowSlot0 | 0 | **232** | 560 | 100 | 见 §6.5.2 | `SHOP_ICON[id]` size48 @ x=-240 |
| 列表槽位1 | RowSlot1 | 0 | **114** | 560 | 100 | 同上 | 同上 |
| 列表槽位2 | RowSlot2 | 0 | **-4** | 560 | 100 | 同上 | 同上 |
| 列表槽位3 | RowSlot3 | 0 | **-122** | 560 | 100 | 同上 | 同上 |
| ├ 行内名称 | Name | -40 | 行y+22 | 320 | 40 | 26(`md`) / `C.text.primary`，LEFT | — |
| ├ 行内描述 | Desc | -40 | 行y-22 | 320 | 36 | 18(`sm`) / `C.text.secondary`，LEFT | — |
| └ 价格按钮 | Buy / Owned | +205 | 行y | 140 | 48 | 按钮 `C.brand.primary`+`C.text.onBrand`；已拥有 `C.surface.sunken`+`C.text.muted` | `coin`（仅未拥有） |
| 上一页 | PrevPage | -200 | **-232** | 180 | 52 | 次色 / `C.text.onBrand`；禁用 `C.text.muted` | 无（纯文字） |
| 页码指示 | PageIndicator | 0 | **-232** | 200 | — | 22(`base`) / `C.text.secondary` | 无 |
| 下一页 | NextPage | +200 | **-232** | 180 | 52 | 主色 `C.brand.primary` / `C.text.onBrand`；禁用灰 | 无（纯文字） |
| 关闭 | Close | 0 | **-360** | 200 | 52 | `withAlpha(C.text.secondary,255)` / `C.text.primary` | 无（纯文字） |

### 6.7 回归验证清单

#### 6.7.1 编辑器逐项验证（改完后人工过一遍）

1. **12 项全部可达**：从第 0 页逐页点"下一页"翻到第 3 页，记录每页商品 id；4 页合集应恰好等于 `SHOP_ITEMS` 的 12 个 id，无重复无遗漏；第 3 页"下一页"禁用，第 0 页"上一页"禁用。
2. **无溢出**：每页最底行（行3，底边 -172）完整显示，面板底 -460 到它之间有明显空白；灰色遮罩上不再出现任何半透明商品行。
3. **关闭按钮不压商品**：关闭按钮顶边 -334 < 最底行底边 -172、且 < 导航底边 -258；截图位置不再出现"✕关闭"叠在商品上。
4. **购买后页码保持**：翻到第 3 页买一件"赏金猎人"，购买成功后仍显示"第 4 / 4 页"，余额减少，飘字"购买成功!"，且**无双遮罩/无第二个关闭按钮**（§5.2 验收）。
5. **已拥有态**：第 1 页（永久升级）买"永久记忆"后重建，该项价格按钮变灰"已拥有"且不可再扣款；再回第 1 页仍为已拥有。
6. **代币不足**：把余额调到不足后点购买，飘红字"代币不足!"，余额不变、不重建。
7. **切视图无残留**：商店打开 → 直接点关卡卡进 `play` → 返回 `menu`；无残留遮罩、无商品行、无"关闭"按钮。
8. **关闭/遮罩点击**：点"关闭"与点面板外（|x|>320 或 |y|>460）均能关闭，且不误触发下层关卡卡（§5.2.4 吞触摸仍生效）。
9. **无 emoji 残留**：12 行商品图标均为矢量图标，不再出现 ⏪💎🛡️🔥🧠⏳⚡🎁🏆✨🚀💰 等 emoji 渲染差异。

#### 6.7.2 静态 grep / 计算断言（可入 CI / review）

```
# A. 旧溢出代码必须清零
grep -n "200 - i \* 120" assets/scripts/cocos/views/ModalHost.ts              # 期望 0
grep -n "SHOP_ITEMS.forEach" assets/scripts/cocos/views/ModalHost.ts          # 期望 0（改为按页 slice）

# B. 页码存实例字段，不存 popup 局部
grep -n "private shopPage" assets/scripts/cocos/views/ModalHost.ts            # 期望 1（类体）
grep -nE "const page|let page" assets/scripts/cocos/views/ModalHost.ts        # 期望 0（buildShopPopup 内无局部页码）

# C. 翻页/购买统一走 replacePopup，不得手动 push/showShop/destroy
grep -nE "dismissMenuPopup\(popup\); *this\.showShop\(\)" ModalHost.ts        # 期望 0
grep -nc "replacePopup(() => this.buildShopPopup())" ModalHost.ts            # 期望 ≥2（购买 + 翻页各一处）

# D. 显示层不读 emoji 字段
grep -n "item\.icon" assets/scripts/cocos/views/ModalHost.ts                 # 期望 0（用 SHOP_ICON[item.id]）
grep -n "drawIcon(.*item.icon" assets/scripts/cocos/views/ModalHost.ts       # 期望 0

# E. 图标名必须存在于 IconDrawer（12 个映射逐一校验，期望全部命中）
node -e "const {ALL_ICON_NAMES}=require('./assets/scripts/design/IconDrawer.ts'); \
  const used=['refresh','timer','lock','bolt','book','infinity','trophy','gift','sparkle','diamond','play','coin']; \
  console.log(used.filter(n=>!ALL_ICON_NAMES.includes(n)))"                    # 期望 []

# F. 坐标不越界 / 不重叠（数值断言，写死在 review 清单）
PANEL_H=920; PANEL_W=640; ROW_H=100; NAV_Y=-232; NAV_H=52; CLOSE_Y=-360; CLOSE_H=52; TITLE_Y=420
ROW_Y=[232,114,-4,-122]
  # 行3底 -172 > 导航顶 -206            → 34px 间隙，不重叠
  # 导航底 -258 > 关闭顶 -334           → 76px 间隙，不重叠
  # 关闭底 -386 > 面板底 -460           → 74px 余量，不出面板
  # 标题顶 420+18=438 < 面板顶 460      → 不出面板
  # 行底半宽 280 < 面板半宽 320         → 不出面板
  # 所有 ROW_Y 落在中国区 [面板底+ROW_H/2, 面板顶-ROW_H/2] = [-410,410] ✓

# G. 铁律复核
grep -n "addComponent(Graphics)" 商店相关节点                                # 同节点不得重复
grep -n "on(Node.EventType.TOUCH" 商店相关节点                               # 对应节点必须有 UITransform
```

#### 6.7.3 项目铁律复核（商店改造后逐条确认）

- [ ] 每个 `new Node` 都有 `setParent` + `layer=UI_2D_LAYER` + `UITransform`（原语已内置；自建 `ListRoot`/`Icon` 子节点需自查）。
- [ ] 同节点未重复 `addComponent(Graphics)`：行底、`Icon`、`Divider` 各独立节点。
- [ ] 注册 `TOUCH_*` 的按钮节点都有 `UITransform`（`createButton/createIconTextButton` 自带）。
- [ ] 销毁前 off 监听集中在 §5.2.2 的 `retirePopup()`，调用方不再手写；回调里不直接 `destroy`，只调 `replacePopup`/`dismissMenuPopup`。
- [ ] 面板 640×920 的遮罩点击判定用 `width/2,height/2`（`createPopupOverlay` 已自动同步），无 `boardSize/2=300` 硬编码回潮。

---

## 7. 布局溢出统一防护（P0 修复）

> 本章对前几轮"视图编排 / 弹窗 / 绘制 / 商店分页"之后的**同类残余问题**统一收口：凡是"动态元素线性铺开、无下限钳制"的布局，一律改为**固定槽位 + 边界不变式 + 文本宽度约束**。
> 不推翻 §2–§6；本章数值**优先覆盖** §4.5 表中"奖励区 -190 起 / 按钮区 rewardY-30"的描述。商店/成就/图鉴/菜单旅程等已修页面见 §7.1.3，不再改动。

### 7.1 防护总则

#### 7.1.1 边界不变式（invariant）

坐标系：720×1280，中心原点，x∈[-360,360]，y 向上∈[-640,640]（见 §4 开头）。

设容器面板 P 中心 `(ox,oy)`、尺寸 `(pw,ph)`，记：

```
PL = ox - pw/2    PR = ox + pw/2    PB = oy - ph/2    PT = oy + ph/2
```

任一可见子元素 e，UITransform 内容尺寸 `(w,h)`、局部中心 `(cx,cy)`，其包围盒为
`[cx-w/2, cx+w/2] × [cy-h/2, cy+h/2]`。必须满足以下四条不变式：

| 编号 | 不变式 | 约束 | 常量 |
|---|---|---|---|
| I1 | 面板内 | `cx-w/2 ≥ PL+M` 且 `cx+w/2 ≤ PR-M` 且 `cy-h/2 ≥ PB+M` 且 `cy+h/2 ≤ PT-M` | `M = Tokens.space.s4 = 16`，记 `LAYOUT_MARGIN` |
| I2 | 画布内 | 元素不得越过 `[-360,360]×[-640,640]`；面板小于画布时 **I1 已蕴含 I2，面板即裁剪边界**，不得依赖画布兜底 | 画布底 -640 |
| I3 | 不重叠 | 同层相邻元素中心距 `d ≥ (h₁+h₂)/2 + MIN_GAP` | `MIN_GAP = Tokens.space.s2 = 8` |
| I4 | 文本有界 | 任何 Label 必须同时具备 (a) 明确 `contentSize`、(b) 明确 `overflow` 策略；禁止"400×单行 + NONE"裸奔 | 见 §7.2 |

> 关键认知：**I1/I3 靠"位置与槽位"保证，I4 靠"字形约束"保证，两者不可互相替代。** `Overflow.SHRINK` 只缩放字形、不改节点位置，节点若被放在面板外，SHRINK 完全无效——这正是结算页按钮链（位置问题）不能被 createLabel 改造（文本问题）治好的原因。

#### 7.1.2 文本纪律（全局）

1. 默认：`createLabel` 默认 `Overflow.SHRINK`（§7.2），保证文字逃不出自身 `contentSize`。
2. 长文本：`字数 × 字号 > 框宽` 时必须显式传 `width`，或拆分/截断；SHRINK 只缩字形，**不把节点拉回面板**。
3. 多行文本：必须显式 `Overflow.CLAMP` + 足够 `height`；现有 4 处 CLAMP 保持不动。
4. 反向禁令：不得因为"加了 SHRINK"就省略 I1 的坐标计算。

#### 7.1.3 已确认安全页面（对齐边界即可，本次不动）

| 页面 | 现有防溢出机制 | 边界真源 | 本章动作 |
|---|---|---|---|
| 商店 4 页分页 | 12 项分 4 页，固定 4 槽位 | §6.3 面板 + 页码 | 无 |
| 成就面板 | scroll + cull | §5.5 单一视口真源 | 无 |
| 图鉴 | 6 项/页分页 | §4.6 | 无 |
| 菜单旅程 | 5 项/页分页 | §4.2 | 无 |
| 工具栏 / 签到 / 每日挑战 / 无尽 | 4 按钮 / 7 格 / 固定行 | §4.3 / §4.10–4.12 | 无 |
| 结算统计 5 行 | 固定行，步长 -55 | §4.5 | 无（仅复用其底边 -165） |
| 叙事气泡 | `Overflow.CLAMP`（PlayView.ts:256） | §4.3 | 无 |

### 7.2 createLabel 全局改造决策（最关键）

#### 7.2.1 现状

`uiPrimitives.ts:222-237`：

```ts
ut.setContentSize(400, fontSize + 10);   // 固定 400×单行
label.overflow = Overflow.NONE;          // 不裁剪 / 不换行 / 不缩放
```

`Overflow.NONE` 下文本按自然宽度绘制，**超过 400px 即向外扩张**，无视 UITransform 边界。全仓 `.overflow =` 赋值共 **12 处**：`createLabel` 内 1 处默认 NONE + 11 处显式 SHRINK/CLAMP（清单见 §7.2.3）；其余**几十个** `createLabel()` 调用点无任何兜底。这是全局架构隐患（P1 根因）。

#### 7.2.2 三方案评估

| 方案 | 做法 | 好处 | 风险 |
|---|---|---|---|
| A | 全局默认改为 `SHRINK` | 一处改动，几十个裸调用点全部获得兜底，长文本自动缩放不溢出 | SHRINK 会把字号压小；对**期望换行/多行**的文本，若框高只有 `fontSize+10`（单行高），会被压成一行且字号骤降（"压扁"）；且不改变节点位置 |
| B | 仅新增可选参数，默认仍 `NONE` | 不动存量行为，调用点自主声明 | 没改到的调用点仍是 P1；要靠"记得改"来保证，漏一处就是一个溢出 BUG |
| C | **A+B 结合** | 默认 SHRINK 兜底 + 可选参数让长文本/多行文本显式声明，11 处存量声明行为不变 | 唯一代价：默认行为变化，需在回归中确认没有站点依赖 NONE 的"自然撑开" |

**结论：采用 C。** 理由：本项目裸调用点数量远大于可枚举范围，只有"改默认值"才能一次性根治；同时必须给 CLAMP 多行站点和长文本站点一个显式出口，否则 A 的"压扁"风险无法规避。

#### 7.2.3 目标函数签名与默认值

```ts
export interface LabelLayoutOptions {
  overflow?: Overflow;                              // 默认 Overflow.SHRINK
  width?: number;                                   // 默认 400
  height?: number;                                  // 默认 fontSize + 10
  hAlign?: HorizontalTextAlignment;                 // 默认 CENTER
  vAlign?: VerticalTextAlignment;                   // 默认 CENTER
}

export function createLabel(
  parent: Node,
  name: string,
  text: string,
  fontSize: number,
  color: Color,
  options?: LabelLayoutOptions,                     // 新增第 6 个可选参数
): Label {
  const {
    overflow = Overflow.SHRINK,
    width = 400,
    height = fontSize + 10,
    hAlign = HorizontalTextAlignment.CENTER,
    vAlign = VerticalTextAlignment.CENTER,
  } = options ?? {};
  // …原逻辑：setParent / layer / UITransform / Label / string / fontSize / color
  ut.setContentSize(width, height);                 // 用 options 值
  label.overflow = overflow;                        // 默认 SHRINK，不再 NONE
  label.horizontalAlign = hAlign;
  label.verticalAlign = vAlign;
  return label;
}
```

- **兼容性**：现有全部 5 参调用合法；现有 11 处 `label.overflow = ...` 后置赋值仍**后写覆盖**、行为不变。
- **迁移（可选，非本次强制）**：11 处逐步改传 `{ overflow: ... }`，值保持不变。清单：

| 文件:行号 | 当前 | 迁移后 |
|---|---|---|
| PlayView.ts:256 / 459 / 464 | `CLAMP` | `{ overflow: Overflow.CLAMP }`（多行，保持） |
| PlayView.ts:346 / 549 / 578 | `SHRINK` | `{ overflow: Overflow.SHRINK }` |
| ResultView.ts:144 | `SHRINK` | `{ overflow: Overflow.SHRINK }` |
| MenuView.ts:101 / 116 / 400 / 410 | `SHRINK` | `{ overflow: Overflow.SHRINK }` |

- **长文本站点**必须同时传 `width`（如 P2 传 400×36、P3 传 268×32、P4 传 `panelW-2M`×34）。
- 副作用说明：`createIconTextButton` 在 `uiPrimitives.ts:277` 会把子 Label 宽度改成 `max(textWidth,40)`；改为 SHRINK 后若 `textWidth` 估算偏小，文字会**缩小而非溢出**，是正向收益。

### 7.3 结算页按钮链重构（真 BUG）

#### 7.3.1 病根复算

`ResultView.ts:304-536` 用共享游标线性铺开：

```
rewardY = -190;  每 1 个奖励 -40（金币/图鉴/皮肤，最多 3）
btnY    = rewardY - 30;
广告(可选) / 分享 / 对比 / 下一关|返回 / 再来一次(可选)：每步 -80
```

最坏正常路径（首次通关 + 金币 + 图鉴解锁 + 皮肤解锁 + 广告可做）：

| 元素 | 中心 y | 高度 | 底边 |
|---|---|---|---|
| rewardY 末值 | -310 | — | — |
| btnY 初值 | -340 | — | — |
| 广告 | -340 | 64 | -372 |
| 分享 | -420 | 56 | -448 |
| 对比 | -500 | 56 | -528 |
| 下一关 / 返回主页 | -580 | 64 | -612 |
| 再来一次 | -660 | 64 | **-692** |

对照：面板 `roundRect(-320,-560,640,1080)` → 可视 y∈[-560,520]，**-692 超面板底 132px**；画布底 -640，**超画布底 52px**。与商店溢出完全同类：动态元素线性铺开、无下限钳制。

#### 7.3.2 方案决策：固定槽位表（自底向上）+ 行合并

- ❌ **单纯钳制下限**：只能保证不越界，仍会与奖励/统计重叠，且相邻间距不可控。
- ❌ **单纯压缩间距**：5 行按钮 + 3 行奖励约需 532px，而统计区底(-165) 到面板底+margin(-544) 仅 379px，**物理上放不下**。
- ✅ **采用固定槽位表**：取消 `rewardY`/`btnY` 游标；奖励压到 2 行（图鉴+皮肤合并为一行，见 §7.4.1），按钮压到 4 行（分享+对比并排）；所有槽位是常量，**某元素缺席只跳过该槽，绝不重排其他元素**。

#### 7.3.3 关键边界常量与固定槽位表

| 常量 | 值 | 来源 |
|---|---|---|
| `LAYOUT_MARGIN (M)` | 16 | `Tokens.space.s4` |
| `MIN_GAP` | 8 | `Tokens.space.s2` |
| 面板 | 640×1080，`PB=-560 / PT=520 / PL=-320 / PR=320` | `ResultView.ts:204-218` |
| `STATS_BOTTOM` | **-165** | 第 5 行 y=-140，Label 盒 200×50 → 底 -165（比背景底 -162 更严） |

| 槽位 | 元素 | 固定中心 y | 尺寸(宽×高) | 中心 x | 存在条件 |
|---|---|---|---|---|---|
| R0 | 金币奖励 | **-194** | Label 400×36 | 0 | `coinReward > 0` |
| R1 | 解锁汇总（图鉴+皮肤合并） | **-236** | Label 400×30 | 0 | 有任一解锁 |
| B0 | 看广告·双倍星星 | **-296** | 360×64 | 0 | `canDoubleStars` |
| B1 | 分享 \| 查看修复前（并排） | **-368** | 290×56 ×2 | ∓150 | 恒存在 |
| B2 | 下一关/重试 \| 返回主页（并排） | **-440** | 240×64 ×2 | ∓140 | 恒存在 |
| B3 | 再来一次 | **-512** | 360×64 | 0 | `result.completed` |

> 并排按钮的行内 Label 必须收紧宽度以守 I1：`createButton` 创建的对比按钮子 Label 在 `uiPrimitives.ts:310` 默认 400px，需显式 `setContentSize(220, 56)` 并置于 x=+12（眼睛图标在 x=-92）；`createIconTextButton` 的行内 Label 已由 `uiPrimitives.ts:277` 按 `textWidth` 收紧，无需再改。

#### 7.3.4 坐标算法（可直接照抄的伪代码）

```ts
const LAYOUT_MARGIN = Tokens.space.s4;          // 16
const PANEL_BOTTOM  = -560;
const STATS_BOTTOM  = -140 - 25;                // -165（统计 Label 盒底）
const REWARD_SLOTS  = { coin: -194, unlock: -236 } as const;
const BTN_SLOTS     = { ad: -296, dual: -368, nav: -440, retry: -512 } as const;

// 开发期断言（见 §7.5.1）：
// BTN_SLOTS.retry - 64/2 >= PANEL_BOTTOM + LAYOUT_MARGIN   → -544 >= -544 ✓
// BTN_SLOTS.ad    + 64/2 <= STATS_BOTTOM - LAYOUT_MARGIN   → -264 <= -181 ✓

// 统一落位函数：只 setPosition，不读写任何共享游标
function place(node: Node, x: number, y: number): void {
  node.setPosition(x, y, 0);
}

// 奖励（最多 2 行）
if (coinReward > 0) place(coinLabel, 0, REWARD_SLOTS.coin);
if (hasAnyUnlock)   place(unlockLabel, 0, REWARD_SLOTS.unlock);   // 合并行，见 §7.4.1

// 按钮（缺席留空槽，不重排）
if (canDoubleStars) place(adBtn, 0, BTN_SLOTS.ad);
place(shareBtn,   -150, BTN_SLOTS.dual);
place(compareBtn,  150, BTN_SLOTS.dual);
place(nextBtn,     -140, BTN_SLOTS.nav);
place(menuBtn,      140, BTN_SLOTS.nav);
if (result.completed) place(retryBtn, 0, BTN_SLOTS.retry);
```

#### 7.3.5 最坏路径验算（全部奖励 + 全部按钮）

| 元素 | 中心 y | 顶边 | 底边 |
|---|---|---|---|
| R0 金币 | -194 | -176 | -212 |
| R1 解锁汇总 | -236 | -221 | -251 |
| B0 广告 | -296 | -264 | -328 |
| B1 分享/对比 | -368 | -340 | -396 |
| B2 下一关/返回 | -440 | -408 | -472 |
| B3 再来一次 | -512 | -480 | **-544** |

- **底边 -544** = 面板底 -560 + M16 ✓（旧值 -692，改善 **148px**）；离画布底 -640 仍有 96px。
- **顶边 -264** ≤ 统计区底 -165 - M16 = -181 ✓（余量 99px，中间由 R0/R1 填充）。
- 相邻间距：R0↔R1 = `-212-(-221)=9`；R1↔B0 = `-251-(-264)=13`；B0↔B1 = `-328-(-340)=12`；B1↔B2 = `-396-(-408)=12`；B2↔B3 = `-472-(-480)=8`。**全部 ≥ MIN_GAP 8** ✓。
- x 边界：并排各 290×56 外缘 ±(150+145)=±295 ≤ 320-16=304 ✓；240×64 外缘 ±(140+120)=±260 ✓。
- 缺席组合（无广告 / 失败无奖励无再来一次）只会产生空槽，上述不变式仍成立。

### 7.4 P2 / P3 / P4 逐项对策

| 编号 | 文件:行号 | 现状 | 改法 | 改后断言 |
|---|---|---|---|---|
| P2 | ResultView.ts:339-352、354-367 | `解锁图鉴: ${scenarioName}` 用默认 400×NONE（最长约 14 字 364px 勉强够，关卡名再长即压相邻）；皮肤另占一行 | 两行合并为 1 行，落在 `REWARD_SLOTS.unlock=-236`；文案 `解锁图鉴「${scenario}」 · 工具皮肤`（按实际解锁拼接）；显式 `{ width:400, height:30, overflow:Overflow.SHRINK }` | 奖励 Label 数 ≤2；R1 底 -251 |
| P3 | MenuView.ts:604-606（主题名）；GameApp.ts:703（委托入口） | `createLevelCard` 未解锁/已解锁卡的 `themeLabel` 用默认 400 宽 + NONE，而 `cardW=300`，左右各溢出 50px | 改为 `createLabel(card,'Theme', text, 24, color, { width: cardW - 2*Tokens.space.s4 /*=268*/, height:32, overflow:Overflow.SHRINK })`；y 保持 `-halfH+42` | `themeLabel.UITransform.width ≤ 268` |
| P4 | ModalHost.ts:446-455；uiPrimitives.ts:424-445 | `lineGap=38`、`startY=10+(n-1)*19` 自顶向下；n=4 末行底 -66 距关闭钮顶 -83 仅 17px，n≥5 重叠 | 改自底向上 + 降字号 + 限 4 行（下方代码） | 末行底 -71 ≥ 关闭钮顶 -83 + 12；首行顶 65 ≤ 标题底 77 - 12 |

#### 7.4.1 P2 具体替换（ResultView.ts:339-367）

```ts
// 合并图鉴 + 皮肤为一行，固定槽位，不再累加 rewardY
const unlockParts: string[] = [];
if (unlocks.newAlbumEntries.length > 0) {
  unlockParts.push(`解锁图鉴「${level.scenarioName ?? level.title}」`);
  unlocks.newAlbumEntries.forEach((e) => this.app.context.analytics.track('collection_unlock', { type: 'album', id: e }));
}
if (unlocks.newToolSkins.length > 0) {
  unlockParts.push('工具皮肤');
  unlocks.newToolSkins.forEach((s) => this.app.context.analytics.track('collection_unlock', { type: 'toolSkin', id: s }));
}
if (unlockParts.length > 0) {
  const unlockLabel = createLabel(
    this.app.resultView, 'Unlock', unlockParts.join(' · '),
    Tokens.fontSize.md, C.brand.primaryLight,
    { width: 400, height: 30, overflow: Overflow.SHRINK },   // P2 关键：显式宽度 + SHRINK
  );
  unlockLabel.node.setPosition(0, REWARD_SLOTS.unlock, 0);   // -236，不再用 rewardY
}
// newScenes 仍只上报 analytics，不占布局（保持现状 369-373 行语义）
```

#### 7.4.2 P3 说明

`createLevelCard` 当前**未被 `buildMenuUI` 调用**，仅 `GameApp.ts:703` 保留委托入口。本次**先硬化该 Label**（即使暂为死代码，也应满足 I4/I1，防止未来复用时复发）。若后续确认 `GameApp.ts:703` 也无外部调用，再连同该方法一起删除——删除不在本 P0 范围。

#### 7.4.3 P4 具体替换（ModalHost.ts:446-455）

现状数值：`panelH=280 → PB=-140`；关闭钮 y=`-140+35=-105`、高 44 → 顶 **-83**；标题 y=`140-40=100`、字号 36 → 底 **77**。

```ts
const MAX_REQ_LINES = 4;
const REQ_FONT      = 24;                              // 原 28，降一档换取 4 行 breathing room
const REQ_LINE_H    = REQ_FONT + 10;                   // 34
const REQ_LINE_GAP  = 34;                              // 原 38
const CLOSE_TOP     = -panelH / 2 + 35 + 44 / 2;       // -83
const CONTENT_BOTTOM = CLOSE_TOP + Tokens.space.s3;    // -71
const lines = splitUnlockText(reqText, MAX_REQ_LINES); // 见下方签名扩展
const lastCenterY = CONTENT_BOTTOM + REQ_LINE_H / 2;   // -54

lines.forEach((line, i) => {
  const y = lastCenterY + (lines.length - 1 - i) * REQ_LINE_GAP;
  const lineLabel = createLabel(
    popup, `ReqLine${i}`, line, REQ_FONT, new Color(200, 220, 255),
    { width: panelW - 2 * Tokens.space.s4, height: REQ_LINE_H, overflow: Overflow.SHRINK },
  );
  lineLabel.node.setPosition(0, y, 0);                 // 自底向上，不再 startY - i*gap
});
```

行数验算（n=4）：中心 `48 / 14 / -20 / -54`；首行顶 `48+17=65 ≤ 77-12=65` ✓；末行底 `-54-17=-71 ≥ -83+12=-71` ✓。n>4 由 `splitUnlockText` 截断并加省略号。

`splitUnlockText` 签名扩展（`uiPrimitives.ts:424-445`，保持原合并逻辑，仅改末行返回）：

```ts
export function splitUnlockText(text: string, maxLines: number = 4): string[] {
  // …原第 425-443 行的拆分/合并逻辑生成 result…
  const capped = result.slice(0, maxLines);
  if (result.length > maxLines && capped.length > 0) capped[capped.length - 1] += '…';
  return capped.length > 0 ? capped : [text];
}
```

> 注：`new Color(200,220,255)` 是 §1.6 已登记的遗留硬编码，本次沿用（避免范围蔓延），后续按令牌化专项统一处理。

### 7.5 回归验证清单

#### 7.5.1 静态 grep / 数值断言（可入 CI / review）

```bash
# 1. createLabel 默认非 NONE（期望：uiPrimitives.ts 中 0 条 Overflow.NONE）
grep -n "Overflow.NONE" assets/scripts/cocos/ui/uiPrimitives.ts
# 2. 默认已是 SHRINK（期望：1 条）
grep -n "overflow = Overflow.SHRINK" assets/scripts/cocos/ui/uiPrimitives.ts
# 3. 结算页累加游标清零（期望：0 条）
grep -n "rewardY\|btnY" assets/scripts/cocos/views/ResultView.ts
# 4. 固定槽位常量已落地（期望：4 条命中）
grep -n "REWARD_SLOTS\|BTN_SLOTS\|LAYOUT_MARGIN\|STATS_BOTTOM" assets/scripts/cocos/views/ResultView.ts
# 5. 11 处显式声明仍在（期望：11；4 CLAMP + 7 SHRINK）
grep -rn "overflow = Overflow\." assets/scripts/cocos/views | wc -l
# 6. 解锁弹窗限行（期望：ModalHost 1 条 MAX_REQ_LINES + uiPrimitives 1 条 maxLines 默认参数）
grep -n "MAX_REQ_LINES" assets/scripts/cocos/views/ModalHost.ts
grep -n "maxLines: number = 4" assets/scripts/cocos/ui/uiPrimitives.ts
# 7. P3 宽度约束（期望：≥1 条）
grep -n "cardW - 2 \* Tokens.space.s4\|268" assets/scripts/cocos/views/MenuView.ts
# 8. 铁律：无同节点重复 addComponent / 触摸节点有 UITransform / 销毁前 off（复核 §1.6、§5.6.3）
```

数值断言表（写死在 review 清单，任意一条 FAIL 即打回）：

| 断言 | 公式 | 期望 | 结果 |
|---|---|---|---|
| A1 结算最坏底边 | `BTN_SLOTS.retry - 64/2` | `-544 ≥ -560+16` | PASS |
| A2 结算最坏顶边 | `BTN_SLOTS.ad + 64/2` | `-264 ≤ -165-16` | PASS |
| A3 相邻不重叠 | 各相邻 `(上底 - 下顶)` | `≥ 8`（最小为 B2↔B3 的 8） | PASS |
| A4 奖励不压统计 | `R0顶 - STATS_BOTTOM` | `-176 - (-165) = -11` → 间距 11 ≥ 8 | PASS |
| A5 解锁弹窗末行 | `-54 - 17` | `-71 ≥ -83+12` | PASS |
| A6 解锁弹窗首行 | `48 + 17` | `65 ≤ 77-12` | PASS |
| A7 P3 卡片文本 | `cardW - 2*M` | `268 < 300` | PASS |

#### 7.5.2 编辑器逐项验证

1. **组合矩阵**：奖励 0/1/2 行 × 广告 有/无 × 完成/失败（远程配置或临时 mock 控制 `canDoubleStars` 与解锁集合），逐组合打开结算页。
2. 每组合核对 6 点：① 最底按钮不越面板底、② 最顶元素不压统计区、③ 任意相邻按钮不重叠、④ 并排按钮不出面板左右边、⑤ 文字不被截字/缩到不可读、⑥ 入场动画结束后节点 position 复位（见 §4.5 的 `animateResultEntrance` 风险）。
3. **关键用例**：首次通关 + 金币 + 图鉴解锁 + 皮肤解锁 + 广告可做 → 底边应为 **-544**（现场量 y 坐标），不再是 -692；关闭按钮/返回主页仍可点。
4. **解锁弹窗**：构造 1/2/3/4/5/6 行解锁文案，确认 4 行时末行不压"知道了"、5+ 行被截为 4 行且末行带 `…`。
5. **遗留卡片**：临时启用 `createLevelCard`，塞入 16 字超长关卡名，确认主题名不越出卡片 268px 边界。
6. 回归 §5.6.1 / §6.7.1 的既有检查项，确认弹窗与商店分页未被本轮改动波及。

### 7.6 防复发测试建议

#### 7.6.1 纯数据层（优先，零 `cc` 依赖）

新建 `assets/scripts/cocos/ui/layoutMath.ts`，**禁止 import 'cc'**，只放常量与纯函数并导出：

- 常量：`LAYOUT_MARGIN / MIN_GAP / PANEL_BOTTOM / STATS_BOTTOM / REWARD_SLOTS / BTN_SLOTS`（与 §7.3.3 逐一对应）。
- `clamp(v, lo, hi): number`
- `boxOf(cx,cy,w,h): Rect`、`violatesInvariant(box, panel, margin): boolean`
- `checkButtonDeck(presence: { ad:boolean; retry:boolean }): { ok:boolean; bottom:number; top:number; minEdgeGap:number }`
- `splitUnlockText(text, maxLines)`（从 `uiPrimitives.ts` 下沉，便于纯测；原语改为 re-export）
- `estimateTextWidth(text, fontSize): number`（CJK≈1.0×字号、ASCII≈0.55×字号）

用 Node 内建 `node:test` 锁定以下契约：

| 用例 | 断言 | 价值 |
|---|---|---|
| 槽位快照 | `BTN_SLOTS` / `REWARD_SLOTS` 深度等于冻结值 | 防止"改一个数字又溢出" |
| 按钮组合穷举 | 对 2²=4 种 ad/retry × 2²=4 种奖励组合，`checkButtonDeck().ok===true`、`bottom===-544`、`top===-264`、`minEdgeGap≥8` | 锁死 I1/I3 |
| 边界值 | `violatesInvariant` 对"恰好等于边界"为 false、"越 1px"为 true | 锁死 margin 语义 |
| 解锁行 | `splitUnlockText(长文本,4).length ≤ 4` 且末行以 `…` 结尾 | 锁死 P4 |
| 文案宽度 | `estimateTextWidth('解锁图鉴「14字」 · 工具皮肤', 26) ≤ 400` | 锁死 P2 |

> 把坐标/拆分逻辑抽成纯函数是本轮最重要的防复发投资：`ResultView` / `createLabel` 依赖 `cc`，测试成本高；而真正会回归的**数字与规则**都是纯数据，应在纯函数层锁死。

#### 7.6.2 依赖 `cc` 的集成冒烟（仅在必要时做 shim）

仅两个用例值得付 shim 成本：

1. `createLabel(parent,'t','x',26,color)` → 断言 `label.overflow === Overflow.SHRINK` 且 `node.getComponent(UITransform).contentSize.width === 400`。
2. `buildResultUI` 最坏路径 → 断言所有按钮节点 `position.y - h/2 ≥ -544`。

shim 方案：`tests/shims/cc.ts` 导出最小 `Node / UITransform / Graphics / Label / Color / Size / Vec3 / Overflow`（`Overflow` 用 enum `{NONE,CLAMP,SHRINK,RESIZE}`）、`tween()` 返回 no-op 链、`Node.children`/`setParent`/`addComponent`/`getComponent`/`setPosition` 最小实现；用 `tsconfig.test.json` 的 `compilerOptions.paths` 把 `cc` 映射到该 shim。**不建议**给每个 view 做 DOM 级测试——成本高、收益低，契约锁在纯函数层即可。

#### 7.6.3 项目铁律复核（每次改动后逐条确认）

- [ ] 同节点未重复 `addComponent(Graphics)`：按钮底、`Icon`、`Divider` 各独立节点（见 §1.6、§5.6.3）。
- [ ] 新建节点均 `setParent` + `layer = UI_2D_LAYER` + `addComponent(UITransform)`。
- [ ] 注册 `TOUCH_*` 的节点都有 `UITransform`（`createButton/createIconTextButton` 自带；并排按钮的图标若新增子节点也要带）。
- [ ] 销毁/重建前 `off` 监听集中在 `clearTouchListenersRecursive` / `retirePopup()`，无裸 `destroy()`。

---

## 8. 验收清单

### 8.1 编译与静态检查
- [ ] `npm run typecheck`（`tsc -p tsconfig.check.json`）零错误；`npm test` 全绿。
- [ ] 全仓搜索 `new Color(`，视图层（views/、GameApp.ts、AchievementPanel.ts）应为 0 处（令牌文件/原语/测试除外）。
- [ ] 搜索 `addComponent(Graphics)`，确认无同节点重复调用；每个 `new Node` 后都有 `setParent` + `UITransform`。
- [ ] 搜索 `on(Node.EventType.TOUCH_*`，确认对应节点有 `UITransform`，销毁路径有 `clearTouchListenersRecursive` 或成对 `off`。
- [ ] `UIManager.show()` 内无 `scale` tween；`activateNow()` 含 `setScale(1,1,1)`/`setPosition(0,0,0)`；过场期不再静默 `return`。
- [ ] **弹窗专项静态断言全部通过（见 §5.6.2 的 grep 清单）**：无裸 `destroy()`、无 `scheduleOnce destroy`、无 `achievementPanel.toggle()`、无 `showMenu` 里 build 成就面板、无弹窗挂视图节点。
- [ ] **布局溢出专项静态断言全部通过（见 §7.5.1 的 A1–A7）**：`Overflow.NONE` 清零、结算页无 `rewardY/btnY`、最坏底边 ≥ -544、解锁弹窗限 4 行。

### 8.2 逐页视觉（设计分辨率 720×1280，FIXED_WIDTH）
- [ ] 13 个页面逐页对照 §4 的锚点 Y/尺寸，无元素重叠、无越界（x∈[-360,360]，y∈[-640,640]）。
- [ ] 标题栏/面板背景/按钮圆角与令牌一致，字号来自 `Tokens.fontSize`。
- [ ] 图标全部矢量，无 emoji 渲染差异（星级 ★☆ 与教程强调符号除外）。
- [ ] 深墨绿结算页与近白菜单页对比符合"成就时刻"层次规则。

### 8.3 交互（含本轮布局溢出专项）
- [ ] 主菜单 4 功能入口、3 模式入口、关卡卡、翻页均可点击且反馈正确。
- [ ] 游戏页工具切换、撤销、完成修复、暂停/继续、倒计时、续命按钮正常。
- [ ] 结算页 6 类按钮（广告/分享/对比/下一关/主页/再来一次）功能正确，前后对比能露出 ScratchBoard。
- [ ] 各弹窗关闭按钮、遮罩点击关闭、吞触摸（点击弹窗不会触发下层关卡卡）正常。
- [ ] **布局溢出专项回归逐项通过（见 §7.5.2）**：结算页奖励×广告组合矩阵无越界/重叠，最坏路径底边 -544，解锁弹窗 5+ 行截断且末行带 `…`，遗留卡片超长文本不越 268px。

### 8.4 无叠加穿透（核心回归）
- [ ] 快速连续点击"下一关/返回主页/关卡卡"，页面不出现两个全屏视图同时可见。
- [ ] 从菜单打开商店 → 直接 `showPlay()` → 返回菜单，商店弹窗不残留。
- [ ] 成就面板打开时点击面板外，只关闭成就面板，不触发下层卡片。
- [ ] 暂停 → 继续 → 再暂停，pauseView scale/position 始终为 1/(0,0)，无缩小变形。
- [ ] 结算页被打断（广告刷新、快速重开）后，resultView position 复位 (0,0,0)，无空白/偏移。
- [ ] 翻页动画期间切换视图，无错位卡片残留、无 `_sort` 访问 null camera 崩溃。
- [ ] 所有视图 show 前后 `ui.getCurrentName()` 与实际 active 视图一致；`ui.hasPopup()` 与实际弹窗一致。
- [ ] **弹窗层的 10 项专项回归逐项通过（见 §5.6.1）**：商店连购无叠加、成就反复开关无残留、切视图后无浮层、Toast 不随面板销毁。

### 8.5 真机/性能
- [ ] 微信小游戏真机：无 Graphics 层级错乱、无 Label 被 UITransform 裁切（大字号节点 contentSize 足够）。
- [ ] 对象池（飘字/Toast）与特效节点在视图切换后无 stale 引用、无内存泄漏（反复进出 10 次不增长）。
