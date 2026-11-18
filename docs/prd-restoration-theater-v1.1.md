# 时光修复铺 PRD v1.1（限时对决）

## 1. 文档信息

| 项目 | 内容 |
|------|------|
| 产品名 | 时光修复铺（对外沿用「万能修复大师」） |
| 版本 | v1.1 方向稿 |
| 撰写日期 | 2026-11-18 |
| 状态 | 待确认后拆开发任务 |
| 取代 | v1.0「挂机自动对决」方向稿（保留为决策存档，不再执行） |
| 本版结论 | 保留"能输的对决"，但胜负必须由玩家的手决定。删商店消耗品，工具＝出战装备。 |

### 1.1 相对 v1.0 改了什么

| 维度 | v1.0 | v1.1 | 原因 |
|------|------|------|------|
| 谁在打 | 施工队自动打，玩家看两条血条 | 玩家的刮除动作产生伤害 | 微信畅玩榜「收纳/找物」爆款（《不停找找找》#2、《疯狂收杂物》#3、《指尖快消》#9，2026-11-10）全部靠手指密集操作 + 乱→净即时对比，不是靠读数值 |
| 单局时长 | 15–25 秒自动播放 | 45–90 秒手动修完 | 看片在第 3 单就滑走；手上有事做才留得住 |
| 成长 | 三槽装备 + 三合一合成 + +10 强化 | 出战选 1 把主工具，靠星级解锁 | IAA 单用户日广告收入 0.02–0.09 元，装备深度不带来一分钱收入，只带来开发量 |
| 失败设计 | 第 4 单强制必输 | 第 4 单"你这把刮刀撑不到修完" | 失败要指向一件玩家马上能换的东西，不是"再练练" |
| 广告位 | 只加倍尘土/加速演出 | 复活续修、试用未解锁工具、双倍星 | v1.0 把最有效的广告位写进了"不做"，IAA 就没了收入模型 |
| 涂刮代码 | "等新战斗成为首页入口后再删" | 一行不动，它就是战斗引擎 | 现有 `ScratchBoard` + 54×54 网格 + `eraseAt` 是项目唯一已验证资产 |

**一句话**：v1.0 想解决"看片没人玩"，诊断对了，但解法是把玩家的手拿走了。v1.1 把手放回去，胜负挂在手上。

## 2. 一句话玩法

**一分钟内把污损修干净就算修好，修不完物件就裂。工具换得对，同一单从"撑不到"变成"刚好修完"。**

## 3. 目标与指标

### 3.1 目标

- 用户目标：开修前知道自己这把工具够不够；修的时候手上一直有活；输了知道差在哪把工具。
- 业务目标：第 1 章出现至少一次「打不过 → 换工具 → 打过」，而不是五关一路平推。
- 体验目标：完成态插画就是舞台，污损在一层层被自己的手擦掉。

### 3.2 成功指标

| 指标 | 目标 | 说明 |
|------|------|------|
| 首单胜率 | ≥ 90% | Lv1 是教学胜，让玩家看懂两条条 |
| 第 1 章至少输过 1 次的用户占比 | 40%–70% | 太低说明没对决，太高说明数值劝退 |
| 失败后 10 分钟内重试率 | ≥ 60% | 输了想立刻再来，玩法才成立 |
| 复活广告点击率（曝光口径） | ≥ 25% | 参照激励视频行业正面率；低于 15% 说明复活给得不够 |
| 次日留存 | ≥ 30% | 行业休闲品类基准 25–35%，v1.0 写的 35% 是优秀档，不作为及格线 |
| 换工具率 | ≥ 70% 的通关用户在第 1 章换过 1 把 | 验证"工具＝装备"是否被接住 |

指标口径说明：留存基线取自 2026 年行业公开基准（休闲益智次留 25–35%，超休闲 20–30%）。**v1.0 的次留 35% 及格线已下调**，避免用优秀档当及格线自我否定。

## 4. 战斗规则

### 4.1 两条资源

| 资源 | 起始 | 谁在改 | 到 0 时 |
|------|------|--------|---------|
| 污损 | `stainMaxHp` = 1000 | 玩家刮除，与覆盖率**严格同源** | 玩家胜 |
| 物件完整度 | `integrityMax` = 1000 | 时间侵蚀 + 禁区误伤 | 玩家负 |

**污损值不单独记账**，直接由现有覆盖率派生：

```
stainHp = round((1 - coverage) * stainMaxHp)
```

覆盖率是唯一真源。这样 `ScratchCoverage` 的 54×54 网格、`eraseAt`、撤销快照、纹理重绘全部不需要改，只是把 `coverageRatio` 换个读法显示。这是本版最重要的技术决定：**不新增第二套进度模型**。

### 4.2 侵蚀

```
erosionPerSec = integrityMax / (parSeconds * grace)
effectiveErosion = erosionPerSec * clamp(1 - combo * 0.02, 0.6, 1)
```

- `parSeconds`：本关目标时长（策划配）。
- `grace`：容错倍率。玩家比 par 慢 `grace` 倍，完整度刚好归零。
- 连击压制：连击越高侵蚀越慢，20 连击打满 0.6 倍。**这是"打得准"的唯一奖励**，也是手感的落点。

### 4.3 禁区误伤

沿用现有 `ScratchZone` 的 `mistakeWeight`：

```
integrity -= mistakeWeight * 8
```

| 区域类型 | 现有默认 weight | 单次扣完整度 |
|---------|----------------|------------|
| forbidden | 2 | 16 |
| sensitive | 1 | 8 |
| preserve | 3 | 24 |

`ZoneScratchCoverage.applyStrokeWithZones()` 已经在返回 `zoneMistake` 和 `mistakeWeight`，直接接。

### 4.4 胜负判定

- `stainHp <= 0` → 胜。
- `integrity <= 0` → 负。
- 同帧双归零 → **判负**。宁严不宽，保证"必须修干净才算修好"。

### 4.5 开场预测

不靠模拟，用解析式。工具速度指数：

```
speedIndex = brushRadius² * erasePower
```

| 工具 | brushRadius | erasePower | speedIndex | 相对刮刀 |
|------|------------|-----------|-----------|---------|
| 精密刮刀 | 0.032 | 1.2 | 0.001229 | 1.00× |
| 连击大师（毛刷） | 0.055 | 1.0 | 0.003025 | 2.46× |
| 脉冲海绵 | 0.080 | 0.9 | 0.005760 | 4.69× |
| 蒸汽滚筒 | 0.130 | 0.65 | 0.010985 | 8.94× |

```
estimatedClear   = parSeconds * (refSpeedIndex / playerSpeedIndex)
survival         = parSeconds * grace
```

| 条件 | 预测文案 |
|------|---------|
| `estimatedClear <= survival * 0.7` | 稳：修完还剩大半完整度 |
| `estimatedClear <= survival` | 险：手别停就能修完 |
| 否则 | 撑不到：这把工具修不完 |

**预测必须真实**：Lv4 用初始刮刀是"撑不到"，换毛刷变"险"。这一条用单测断言，不靠试玩。

### 4.6 复活（唯一付费/广告型续命）

完整度归零的**那一帧**弹复活，不是等结算页：

- 看激励视频 → `integrity = integrityMax * 0.4`，污损保持当前值，计时继续。
- 每关 1 次。
- 复活后的胜利最高 4 星（不给 5 星）。

理由：IAA 的转化峰値在"我差一点"的瞬间。挪到结算页，玩家已经接受了失败，点击率会掉一个量级。

## 5. 第 1 章编排

沿用现有 `level.01`–`level.05` 的题材与区域定义，只加对决参数。

| 关 | 现有标题/主题 | refTool | par | grace | 刮刀预测 | 毛刷预测 | 设计意图 |
|----|--------------|---------|-----|-------|---------|---------|---------|
| 1 | 厨房油污大战 / wall | scraper | 55 | 1.60 | 稳 | 稳 | 看懂两条条；教学胜 |
| 2 | 熊孩子的贴纸杰作 / sticker | scraper | 60 | 1.50 | 稳 | 稳 | 禁区＝扣完整度 |
| 3 | 墙上的神秘窟窿 / hole | scraper | 65 | 1.20 | 险 | 稳 | 连击压制开始有用 |
| 4 | 客厅地板的岁月痕迹 / floor | brush | 55 | 1.05 | **撑不到** | 险 | 第一次必须换工具 |
| 5 | 爷爷的老藤椅 / furniture | brush | 70 | 1.15 | 撑不到 | 险 | 章末；preserve 区不能刮 |

推导核对（公式见 4.5）：

| 关 | survival | 刮刀 estimatedClear | 毛刷 estimatedClear |
|----|---------|--------------------|--------------------|
| 1 | 88.0 | 55.0 → 稳 | 22.4 → 稳 |
| 2 | 90.0 | 60.0 → 稳 | 24.4 → 稳 |
| 3 | 78.0 | 65.0 → 险 | 26.4 → 稳 |
| 4 | 57.8 | 135.0 → 撑不到 | 55.0 → 险 |
| 5 | 80.5 | 172.0 → 撑不到 | 70.0 → 险 |

**解锁前置**：毛刷现有 `unlockStars = 5`。Lv1/Lv2 保底各 1 星只有 2 星，可能卡在第 3 关。因此改为：**Lv1、Lv2 首次通关保底 3 星**（完成即 3 星，不影响 4/5 星判定），玩家打完前两关必有 6 星 → 解锁毛刷。

**海绵（12 星）解锁后 Lv4/Lv5 都会变"稳"，这是有意的**，不算数值失效：它对应"你把前三关练出来了"的确认反馈。若要恢复章末张力，只在 V1.2 的第 2 章重新抬 `parSeconds`，不要靠收回工具。

这是本版唯一的解锁曲线改动，`scoring.ts` 里加一个 chapter≤1 且 levelId ∈ {level.01, level.02} 的保底分支。

**par / grace 是初值**，必须真机测 3 局校准。上面表格的算术是自洽的，但"玩家实际多久能清完 54×54 网格"只能实测。校准方法见 §9。

## 6. 成长：工具即装备

### 6.1 MVP 只做一个槽

出战时选 1 把主工具，关卡内**不能换**（删掉现有关卡内工具栏）。

| 现状 | 改动 |
|------|------|
| 4 把工具按星解锁，关卡内可切换 | 保留星解锁；改为出战前选择，关卡内锁定 |
| 工具差异是半径与 power | 不变，这正是速度差与手感差 |
| — | HUD 左上角显示当前工具图标，不可点 |

**不做三槽、不做合成、不做强化、不做分解、不做离线尘土。** 理由：这套是 IAP 形状的深度系统（v1.0 占了近一半篇幅），但本项目只有 IAA 收入（单用户日 0.02–0.09 元），装备深度不增加广告曝光次数，只增加开发量和 UI 面积。等第 1 章验证完"失败后 10 分钟重试率 ≥ 60%"之后再谈。

### 6.2 工具就是四条手感

现有四把工具与新角色对齐，不改数值，只改表达：

| 名字 | type | 手感 | 什么时候该换它 |
|------|------|------|--------------|
| 小锋 | scraper | 窄、精、单点快 | 面积小、禁区多的单（Lv1、Lv2） |
| 阿毛 | brush | 均衡扇形 | 通用主力（Lv3 起） |
| 泡泡 | sponge | 大水渍、揭得快 | 面积大、污损厚 |
| 滚滚 | roller | 横光、超大覆盖 | 极端面积单 |

## 7. 结算与星级

### 7.1 星级（仅对决关卡启用）

| 星 | 条件 |
|----|------|
| 0 | 负 |
| 1 | 胜 |
| 2 | 胜 且 剩余完整度 ≥ 25% |
| 3 | 胜 且 ≥ 40% 且 误伤 ≤ `maxMistakesForFiveStars` |
| 4 | 胜 且 ≥ 55% 且 最长连击 ≥ 8 |
| 5 | 胜 且 ≥ 70% 且 误伤 ≤ `maxMistakesForFiveStars * 0.5` 且 连击 ≥ 15 且 未用复活 |

对决关卡走新规则，未配 `duel` 的关卡继续走现有 `scoreLevel`（兼容，不破坏其余 16 关）。

### 7.2 胜

1. 1.5 秒修前 / 修后对比（复用 `ResultView.toggleBeforeAfter`）。
2. 成品卡上墙。
3. 星数入账，可能解锁下一把工具。
4. 按钮：下一单、回铺。

### 7.3 负

失败页必须回答"差多少"，不能只说"失败了"：

1. 完成态裂开（复用 `ResultView.showFailureEffect`）。
2. 一行诊断，按优先级只显示一条：
   - 污损剩 > 30%：`「还差 34%，这把刮刀太窄」` → 指向换工具
   - 完整度被禁区打穿：`「碰了插座 3 次」` → 指向禁区
   - 两者都接近：`「差 6% 修完，手别停」` → 指向节奏
3. 按钮：**换个工具**（进工具选择）、**再来一次**（不扣体力）。
4. 不上墙。

## 8. 商业化

第 1 章无体力、无强制插屏。

| 点位 | 优先级 | 触发 | 奖励 | 现有 placement id |
|------|--------|------|------|------------------|
| 复活续修 | **P0** | 完整度归零瞬间 | 完整度回 40%，继续计时 | `reviveLevel` |
| 试用未解锁工具 | P1 | 出战前，工具锁着且预测"撑不到" | 本局临时用这把 | `trialTool` |
| 双倍星 | P1 | 结算页 | 星数 ×2 | `doubleStars` |

`reviveLevel`、`trialTool`、`doubleStars` 三个 id 已在 `config/monetization.ts` 里预留，不需要新增配置项。

**明确不卖**：跳关、直接获胜、永久加时包。这三样会把第 4 关的失败高潮买没。

## 9. 技术落点

### 9.1 新增

**`assets/scripts/domain/duel.ts`** — 纯 domain，不 import `cc`，可 TDD：

```ts
export interface DuelConfig {
  readonly stainMaxHp: number;
  readonly integrityMax: number;
  readonly parSeconds: number;
  readonly grace: number;
  readonly refTool: RepairToolType;
  readonly revivesPerLevel: number;
}

export interface DuelState {
  readonly stainHp: number;
  readonly integrity: number;
  readonly elapsedMs: number;
  readonly combo: number;
  readonly revivesUsed: number;
  readonly outcome: 'running' | 'win' | 'lose';
}

/** 唯一入口：吃 LevelRunner 已有的输出，不碰渲染 */
export function applyDuelStroke(state: DuelState, changedCells: number, coverage: number, zoneWeight: number): DuelState;

/** 每帧推进侵蚀；返回新状态，原地不改 */
export function tickDuel(state: DuelState, dtMs: number, config: DuelConfig): DuelState;

/** 开场预测，纯算术 */
export function forecastDuel(config: DuelConfig, tool: ToolConfig, tools: readonly ToolConfig[]): 'steady' | 'risky' | 'doomed';

/** 关键：把"必输"变成可断言的测试，而不是口号 */
export function simulateDuel(config: DuelConfig, tool: ToolConfig, speedRatio: number): 'win' | 'lose';
```

`simulateDuel` 是 MVP 的核心交付物之一。它把 §5 的编排变成 CI 断言，不用人肉试玩。

**`tests/duel.test.ts`** — 至少覆盖：

```ts
// Lv4 初始刮刀必输
expect(simulateDuel(LV4.duel, scraper, 1.0)).toBe('lose');
// Lv4 换毛刷可赢
expect(simulateDuel(LV4.duel, brush, 1.0)).toBe('win');
// Lv1 刮刀稳胜
expect(forecastDuel(LV1.duel, scraper, allTools)).toBe('steady');
// 连击压制生效：20 连击侵蚀降到 0.6 倍
// 同帧双归零判负
// 复活后完整度 40%，且 5 星资格作废
```

### 9.2 改动

| 文件 | 改什么 | 风险 |
|------|--------|------|
| `domain/types.ts` | `LevelConfig` 加 `duel?: DuelConfig`；`AnalyticsEventName` 加 `duel_forecast` / `duel_revive` / `duel_result` | 低，纯可选字段 |
| `config/levels.ts` | Lv1–5 各加一段 `duel` 配置 | 低，其余 16 关不受影响 |
| `cocos/views/PlayView.ts` | `onCoverageUpdate` 的单条覆盖率 → 双条 HUD（污损 / 完整度）；删 `buildToolbar` 的关卡内切换；新增复活弹窗 | 中，`buildToolbar` 别处可能引用 |
| `cocos/views/ResultView.ts` | 失败页加 §7.3 的诊断行与"换个工具"按钮 | 低 |
| `domain/scoring.ts` | 对决关卡走 §7.1 新星级；Lv1/Lv2 首次通关保底 3 星 | 中，会改变现有星级，需回归测试 |
| `cocos/GameApp.ts` | 出战前工具选择入口；把 `LevelRunner` 的 `recordStroke` 返回值转喂 `applyDuelStroke` | 中，主流程 |
| `domain/shopConfig.ts` | 整表删除前先只摘掉商店入口，数据保留一个版本 | 低 |

### 9.3 一行不动

**`cocos/ScratchBoard.ts`（1386 行）**、`StainGenerator.ts`、`effects/*`、`scene/*`。

涂刮渲染、纹理脏标记、撤销快照、拖尾/星光/粒子、场景图案全留。v1.0 计划删掉的东西，正是这里。

### 9.4 数据流

```
玩家触摸 → ScratchBoard.eraseAt → ScratchCoverage（54×54，真源）
                                  ↓ changedCells / coverage
                          LevelRunner.recordStroke（已有）
                                  ↓
                          applyDuelStroke（新增，纯函数）
                                  ↓ DuelState
                          PlayView 双条 + 复活判定
```

`tickDuel` 由 `PlayView.update(dt)` 驱动，与渲染同帧。无新增定时器，避免与 Cocos 的 `scheduleOnce` 抢时序。

## 10. 埋点

| 事件 | 时机 | 属性 | 优先级 |
|------|------|------|--------|
| `duel_forecast` | 点开始 | level_id, tool_id, forecast, estimated_clear, survival | P0 |
| `duel_result` | 胜或负 | level_id, result, elapsed_ms, integrity_left, stain_left, combo_max, revives | P0 |
| `duel_revive` | 复活弹窗 | level_id, action(showed/accepted/declined), integrity_at_0 | P0 |
| `tool_equip` | 出战选工具 | level_id, tool_id, from_tool_id | P0 |
| `level_fail` | 负 | 已有事件，补 `differ_reason` 属性 | P0 |
| `ad_requested` | 已有 | 补 placement 属性 | P1 |

首周漏斗：`Lv1 胜 → Lv3 险 → Lv4 负 → 换工具 → Lv4 胜 → 次日回来`。
**Lv4 负之后既没换工具也没重试 = 失败反馈没把"差哪把工具"说清楚**，这是本版第一优先要盯的断点。

## 11. 版本

| 版本 | 范围 | 过关标准 |
|------|------|---------|
| MVP | `duel.ts` + 单测；Lv1–Lv5 五场对决；双条 HUD；出战选工具；复活广告位；失败诊断 | `npm test` 里"Lv4 刮刀必输 / 毛刷可赢"断言通过；8 人抽测里 ≥ 6 人说得清第 4 单为什么输 |
| V1.1 | 四把工具的手感差异（弹道表现）；试用工具广告；星级全章贯通 | 失败后 10 分钟重试率 ≥ 60% 再开第 2 章 |
| V1.2 | 第 2 章 5 单；第 2 把可选主工具 | 换工具率 ≥ 70% 再扩 |

开发顺序：先写 `duel.ts` 和它的测试（不碰 UI，跑 `npm test` 就能证明数值成立），再接 `PlayView` 双条，最后做失败诊断。

## 12. 风险

| 风险 | 应对 |
|------|------|
| 变成"限时赶工"，紧张感破坏治愈感 | Lv1 grace 1.60、Lv2 1.50，前两关不可能输；紧张只从第 3 关开始 |
| 连击压制让高手碾压，中期全变"稳" | 压制上限锁 0.6 倍，且只影响侵蚀不影响修速；每关 `parSeconds` 独立配 |
| par/grace 数值拍不准 | `simulateDuel` 把编排变成断言；上线前真机测 3 局校准，允许 ±15% 调整 |
| 双条 HUD 挤占舞台 | 舞台保持竖屏中部 62%；两条各 8px 高、贴近舞台下沿，不新增面板 |
| 5 关内容量撑不住次留 | 不做"每日委托"这类补丁；内容是第 2 章，先验证重试率再扩 |
| 首包超 4MB | 第 1 章 5 张完成态压缩进首包，后续分包；本版不新增美术资源，只加 HUD |

## 13. 验收清单

- [ ] `npm test` 通过，其中断言：Lv4 + 初始刮刀 = 必输；Lv4 + 毛刷 = 可赢；Lv1 + 初始刮刀 = 稳。
- [ ] Lv1–Lv2 用初始刮刀，任何人都不可能输（grace ≥ 1.5）。
- [ ] 完整度归零那一帧弹复活，不是结算页。
- [ ] 失败页能说出"差多少百分比 / 差哪把工具"，文字不超过 20 字。
- [ ] 关卡内没有工具栏，不能换工具。
- [ ] 商店里不存在撤销、加时、连击护盾、跳关、积分倍率类物品（入口已摘）。
- [ ] 胜利上墙，失败不上墙，失败不扣体力。
- [ ] `ScratchBoard.ts` 零改动（`git diff` 可验证）。
- [ ] 画面上没有棋盘格，也没有格子边界。
