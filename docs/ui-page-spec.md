# 《万能修复大师》全页面 UI 设计规范（Cocos Creator 3.8 / 720×1280）

> 文档性质：前端实现的技术契约，非灵感稿。坐标、令牌名、图标名、函数名均为可执行值，原则上不要"猜"。
> 适用范围：7 个全屏视图 + 6 个弹窗/浮层，共 13 个页面。
> 真源优先级：`DesignTokens.ts`（运行时唯一真源）> `uiPrimitives.ts`（原语）> `IconDrawer.ts`（图标）> `DESIGN.md`（对照说明）> 本文。
> 本文是对现状的规范化重构蓝图；文中"⚠ 现状"标注来自对现有代码的逐行审读，是必须修正的错乱根因。
> **本次修订（P0 弹窗修复）**：新增 §5「弹窗与浮层统一架构（P0 修复）」，专治用户截图中的"弹窗叠加 / 透出 / 截断"。§5 是对 §2.4、§4.8–4.14 的细化与修订（含对已修一轮代码的现状纠正），**不推翻 §2 的全屏视图编排**；原「验收清单」顺延为 §6。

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
- **错位风险点**：⚠ 商品数量 ×120 步长需保证末行不越过面板底 -350；⚠ `createPopupOverlay` 压栈/挂载顺序（§2.4）；⚠ 购买成功后 `dismissMenuPopup(popup); showShop()` 重建，需确保旧弹窗先出栈销毁。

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

## 6. 验收清单

### 6.1 编译与静态检查
- [ ] `npm run typecheck`（`tsc -p tsconfig.check.json`）零错误；`npm test` 全绿。
- [ ] 全仓搜索 `new Color(`，视图层（views/、GameApp.ts、AchievementPanel.ts）应为 0 处（令牌文件/原语/测试除外）。
- [ ] 搜索 `addComponent(Graphics)`，确认无同节点重复调用；每个 `new Node` 后都有 `setParent` + `UITransform`。
- [ ] 搜索 `on(Node.EventType.TOUCH_*`，确认对应节点有 `UITransform`，销毁路径有 `clearTouchListenersRecursive` 或成对 `off`。
- [ ] `UIManager.show()` 内无 `scale` tween；`activateNow()` 含 `setScale(1,1,1)`/`setPosition(0,0,0)`；过场期不再静默 `return`。
- [ ] **弹窗专项静态断言全部通过（见 §5.6.2 的 grep 清单）**：无裸 `destroy()`、无 `scheduleOnce destroy`、无 `achievementPanel.toggle()`、无 `showMenu` 里 build 成就面板、无弹窗挂视图节点。

### 6.2 逐页视觉（设计分辨率 720×1280，FIXED_WIDTH）
- [ ] 13 个页面逐页对照 §4 的锚点 Y/尺寸，无元素重叠、无越界（x∈[-360,360]，y∈[-640,640]）。
- [ ] 标题栏/面板背景/按钮圆角与令牌一致，字号来自 `Tokens.fontSize`。
- [ ] 图标全部矢量，无 emoji 渲染差异（星级 ★☆ 与教程强调符号除外）。
- [ ] 深墨绿结算页与近白菜单页对比符合"成就时刻"层次规则。

### 6.3 交互
- [ ] 主菜单 4 功能入口、3 模式入口、关卡卡、翻页均可点击且反馈正确。
- [ ] 游戏页工具切换、撤销、完成修复、暂停/继续、倒计时、续命按钮正常。
- [ ] 结算页 6 类按钮（广告/分享/对比/下一关/主页/再来一次）功能正确，前后对比能露出 ScratchBoard。
- [ ] 各弹窗关闭按钮、遮罩点击关闭、吞触摸（点击弹窗不会触发下层关卡卡）正常。

### 6.4 无叠加穿透（核心回归）
- [ ] 快速连续点击"下一关/返回主页/关卡卡"，页面不出现两个全屏视图同时可见。
- [ ] 从菜单打开商店 → 直接 `showPlay()` → 返回菜单，商店弹窗不残留。
- [ ] 成就面板打开时点击面板外，只关闭成就面板，不触发下层卡片。
- [ ] 暂停 → 继续 → 再暂停，pauseView scale/position 始终为 1/(0,0)，无缩小变形。
- [ ] 结算页被打断（广告刷新、快速重开）后，resultView position 复位 (0,0,0)，无空白/偏移。
- [ ] 翻页动画期间切换视图，无错位卡片残留、无 `_sort` 访问 null camera 崩溃。
- [ ] 所有视图 show 前后 `ui.getCurrentName()` 与实际 active 视图一致；`ui.hasPopup()` 与实际弹窗一致。
- [ ] **弹窗层的 10 项专项回归逐项通过（见 §5.6.1）**：商店连购无叠加、成就反复开关无残留、切视图后无浮层、Toast 不随面板销毁。

### 6.5 真机/性能
- [ ] 微信小游戏真机：无 Graphics 层级错乱、无 Label 被 UITransform 裁切（大字号节点 contentSize 足够）。
- [ ] 对象池（飘字/Toast）与特效节点在视图切换后无 stale 引用、无内存泄漏（反复进出 10 次不增长）。
