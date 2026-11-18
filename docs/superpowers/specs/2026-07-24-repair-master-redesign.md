# Repair Master 重新设计规格文档

**版本**: 1.0
**日期**: 2026-07-24
**状态**: Draft - 待用户 Review
**作者**: Claude Code (Brainstorming 流程产出)

---

## 1. 核心体验目标

### North Star Metric
> **「每一局修复都像在听一个温暖的小故事，完成后想把成品分享给朋友」**

### 关键体验指标
| 指标 | 当前 | 目标 | 测量方式 |
|------|------|------|----------|
| 次日留存 | ~15% | **≥35%** | 微信小游戏后台 |
| 关卡完成率 (Lv1-5) | ~60% | **≥85%** | 埋点 `level_complete` |
| 图鉴收集率 (前 10 关) | ~10% | **≥40%** | `collection_unlock` 事件 |
| 平均游戏时长/日 | ~3 min | **≥12 min** | 微信后台 |
| 分享率 | ~2% | **≥8%** | `share_click` / `level_complete` |

---

## 2. 系统架构对比

### 当前架构（问题版）
```
GameApp (7 状态机)
    ├── ScratchBoard (54x54 视觉网格)
    ├── LevelRunner / MultiStageRunner (纯逻辑)
    ├── SceneRenderer (背景+装饰+区域)
    ├── ParticleSystem 系列特效
    └── ProgressStore (本地存储)
```
**痛点**：状态机臃肿、叙事/经营/伙伴系统零散挂载在 GameApp、无扩展接口

### 目标架构（分层 + 插件化）
```
┌─────────────────────────────────────────────────────────────┐
│                     GameApp (精简核心)                        │
│  状态机: Loading → Menu → Playing → Paused → Result → ...  │
│  职责: 生命周期、输入分发、UI 组装、平台桥接                │
└─────────────────────────────────────────────────────────────┘
          │                    │                    │
    ┌─────▼─────┐        ┌─────▼─────┐        ┌─────▼─────┐
    │  核心玩法  │        │  叙事系统  │        │  成长系统  │
    │  模块     │        │  模块     │        │  模块     │
    ├───────────┤        ├───────────┤        ├───────────┤
    │ScratchBoard    │        │NarrativeEngine    │        │ToolCompanion│
    │LevelRunner     │        │DialogueManager    │        │Collection   │
    │ZoneEngine      │◄──────►│StoryData (JSON)   │◄──────►│DailyBoard   │
    │ScoringV2       │        │ProgressTracker    │        │Shop (皮肤)  │
    └───────────────┘        └───────────────────┘        └─────────────┘
          │                    │                    │
    ┌─────▼────────────────────▼────────────────────▼─────┐
    │              Domain 纯逻辑层 (零 Cocos 依赖)           │
    │  types.ts | levelRunner.ts | scoring.ts | progress.ts │
    │  zoneCoverage.ts | scratchCoverage.ts | narrative.ts  │
    └────────────────────────────────────────────────────────┘
```
**优势**：
- 核心玩法/叙事/成长三模块**低耦合**，可独立开发/测试/替换
- `Domain` 层新增 `narrative.ts`、`companion.ts`、`dailyBoard.ts` 纯逻辑
- `GameApp` 仅作组装与生命周期，单文件 < 500 行

---

## 3. 四大核心系统详细设计

### 3.1 叙事系统 — NarrativeEngine

#### 3.1.1 数据结构
```typescript
// assets/scripts/domain/narrative.ts

interface StoryBeat {
  id: string;                    // 如 "lv1_intro", "lv1_mid_30", "lv1_outro"
  trigger: StoryTrigger;         // 触发条件
  content: StoryContent;         // 显示内容
  rewards?: StoryReward[];       // 完成奖励
}

type StoryTrigger =
  | { type: 'level_start'; levelId: number }
  | { type: 'coverage_reach'; levelId: number; percent: number }  // 30%/60%/90%
  | { type: 'level_complete'; levelId: number; stars: number }
  | { type: 'tool_unlock'; toolId: string; stars: number }
  | { type: 'collection_unlock'; collectionId: string };

interface StoryContent {
  character: 'narrator' | 'tool_scraper' | 'tool_brush' | 'tool_sponge' | 'tool_roller' | 'client';
  text: string;                  // 50-100 字，支持简单标记 <pause/> <emphasis/>
  portrait?: string;             // 角色立绘资源名（可选，MVP 无图）
  voiceLine?: string;            // 语音键名（可选）
}

interface StoryReward {
  type: 'coin' | 'collection' | 'tool_skin' | 'bgm' | 'dialogue';
  id: string;
  amount?: number;
}
```

#### 3.1.2 关卡故事模板（每关 3-4 个 Beat）
| Beat ID | 触发时机 | 角色 | 示例文本 (Lv1 厨房油污) |
|---------|----------|------|-------------------------|
| `lv1_intro` | 关卡开始 | narrator | "奶奶最爱在这做红烧肉，油烟十年积成了这层'锦绣'..." |
| `lv1_mid_30` | 覆盖率 30% | tool_scraper | "*刮刀轻哼*：这油污顽固，得顺着纹路来，别急..." |
| `lv1_mid_60` | 覆盖率 60% | client | "哎呀，这瓷砖底下藏着我画的小猫呢！轻点刮..." |
| `lv1_outro` | 通关 | narrator | "油污退去，记忆浮现。奶奶的红烧肉，又可以做给孙子吃了。" |

#### 3.1.3 实现要点
- **数据驱动**：所有文本存 `assets/resources/stories/{levelId}.json`，热更友好
- **非阻塞**：对话以轻量 Toast/气泡形式出现，**不暂停游戏**，玩家可忽略
- **进度记录**：`ProgressData.seenStoryBeats: string[]` 记录已看，二周目可跳过
- **工具解锁剧情化**：累计星数达标解锁新工具时，播放专属"伙伴加入"动画+对话

---

### 3.2 工具伙伴系统 — ToolCompanion

#### 3.2.1 伙伴定义
| 工具 | 伙伴名 | 性格标签 | 解锁星数 | 被动技能 (自动触发) |
|------|--------|----------|----------|---------------------|
| 基础刮刀 | **小锋** | 严谨、细腻、有洁癖 | 0 (默认) | **精准打击**：每 10 次刮除，下 1 次必定命中目标区域 (无视手抖) |
| 软毛刷 | **阿毛** | 温柔、慢热、爱发呆 | 5★ | **柔韧缓冲**：误触禁区不扣分、不重置连击，每局 3 次 |
| 清洁海绵 | **泡泡** | 乐天、贪吃、爱睡觉 | 12★ | **吸附扩散**：连击 ≥5 时，单次刮除范围临时 +30% |
| 修复滚筒 | **滚滚** | 豪爽、急性子、重情义 | 20★ | **蒸汽冲刷**：每局 1 次，点击技能按钮全屏清理 15% 污渍 (CD 60s) |

#### 3.2.2 升级/成长
- **经验值**：使用该工具刮除面积 + 通关星数 → 伙伴经验
- **等级上限**：Lv.10，每 2 级强化被动技能数值 (如小锋：10次→8次→6次)
- **好感度**：每日首次使用工具 +1，满 100 解锁专属皮肤/语音/背景故事

#### 3.2.3 UI 表现
- 工具栏图标右上角显示伙伴**小头像 + 等级徽章**
- 解锁新工具时：全屏"伙伴加入"卡片 (角色立绘 + 名字 + 技能介绍 + 语音)
- 技能触发时：屏幕边缘轻微特效 + 伙伴语音提示 (如"交给我吧！")

---

### 3.3 收藏/图鉴系统升级 — CollectionV2

#### 3.3.1 两层收藏结构
```
收藏图鉴 (Tab 1)
├── 关卡图鉴 (21 项)
│   ├── Lv1 厨房油污大战 → 解锁: "奶奶的红烧肉食谱卡" (翻面有做法)
│   ├── Lv2 熊孩子贴纸墙 → 解锁: "贴纸设计草稿" (可在自由模式贴纸库中使用)
│   └── ... 每关 = 1 物品卡 + 1 短文本故事
└── 隐藏图鉴 (5 项，需特定条件)
    ├── 全 5 星解锁: "修复师手记·完结篇"
    └── 无伤通关 5 关: "完美主义者勋章"

工具皮肤 (Tab 2) - 现有系统保留，新增：
├── 伙伴专属皮肤 (好感度 100 解锁)
├── 赛季/活动限定皮肤
└── 成品展示框皮肤 (自由模式用)
```

#### 3.3.2 物品卡数据结构
```typescript
interface CollectionCard {
  id: string;                 // "card_lv1_recipe"
  levelId: number;            // 来源关卡
  type: 'recipe' | 'sketch' | 'note' | 'photo' | 'badge';
  title: string;
  description: string;        // 正面展示文本
  backContent?: string;       // 翻面内容 (食谱步骤/设计草稿/日记等)
  unlockCondition: string;    // "通关 Lv1" / "Lv1 5星" / "好感度 100"
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  tags: string[];             // ["食谱", "奶奶", "红烧肉"] 用于筛选
}
```

---

### 3.4 轻量化「委托板」系统 — DailyBoard

#### 3.4.1 设计原则
- **入口**：主菜单右侧"委托板"图标，有红点提示
- **频次**：每日 04:00 刷新 3 个委托，**不做不影响主线**
- **时长**：单委托 1-2 分钟，复用现有关卡/生成变体
- **奖励**：金币 (用于商店买皮肤/BGM) + 收藏碎片 + 伙伴经验

#### 3.4.2 委托类型
| 类型 | 权重 | 示例 | 特殊规则 |
|------|------|------|----------|
| **日常清理** | 50% | "帮邻居阿姨刷刷阳台瓷砖" | 复用 Lv1 变体，目标覆盖率 60% |
| **限时挑战** | 25% | "5 分钟内修复 3 块旧木板" | 连续 3 个微关卡，总计时 |
| **特殊要求** | 15% | "不伤原漆：禁区 0 失误" | 禁区触发即失败，奖励 2 倍 |
| **伙伴指定** | 10% | "用软毛刷清理精致蕾丝窗帘" | 强制使用指定工具，给对应伙伴 3 倍经验 |

#### 3.4.3 数据结构
```typescript
interface DailyCommission {
  id: string;                 // "commission_20260724_01"
  date: string;               // "2026-07-24"
  type: 'normal' | 'timed' | 'restricted' | 'tool_specific';
  baseLevelId: number;        // 复用的关卡 ID
  variant: CommissionVariant; // 参数覆盖
  rewards: CommissionReward[];
  completed: boolean;
}

interface CommissionVariant {
  targetCoverage?: number;    // 覆盖率目标 (默认用关卡配置)
  timeLimit?: number;         // 秒，无则不限时
  forbiddenMistakes?: number; // 允许失误数 (0 = 无伤)
  forcedToolId?: string;      // 强制工具
  zoneOverrides?: ZoneOverride[]; // 额外禁区/敏感区
}
```

---

## 4. 评分系统升级 — ScoringV2

### 4.1 痛点修正
| 现状 | 问题 | 新设计 |
|------|------|--------|
| 前 15 关"简单模式"阈值极松 | 无挑战感，刷星无成就感 | **动态难度**：前 5 关引导期保留简单，Lv6+ 逐步收紧 |
| 5 星需"极速+高连击" | 逼迫速通，违背治愈初衷 | **多维评价**：时间/失误/连击/完美度 四维独立给星，综合取高 |
| 2 星 = 1 星 | 中间档位空缺 | **5 档有意义**：1=完成 2=整洁 3=高效 4=专业 5=大师 |

### 4.2 新评分公式
```typescript
// 每维度 0-100 分，加权求和
interface ScoreBreakdown {
  completion: number;    // 100 分 = 覆盖率达标
  timeEfficiency: number; // 0-100，基于关卡基准时间
  mistakeControl: number; // 0-100，失误越少越高
  comboMastery: number;   // 0-100，最高连击/关卡理论最大连击
  perfectionBonus: number; // 0 或 20，无伤+全程连击>10 给加分
}

// 星级映射
const STAR_THRESHOLDS = [
  { stars: 1, minScore: 40 },   // 仅完成
  { stars: 2, minScore: 55 },   // 完成 + 基本整洁
  { stars: 3, minScore: 70 },   // 效率/失误/连击 任一达标
  { stars: 4, minScore: 82 },   // 三维均衡优秀
  { stars: 5, minScore: 92 },   // 接近完美
];
```

### 4.3 评价文案 (按星级 + 关卡主题动态)
| 星级 | 通用前缀 | 主题化后缀示例 (Lv1 厨房) |
|------|----------|---------------------------|
| 1 | "勉强完成" | "油污虽去，锅底还黑着呢" |
| 2 | "基本整洁" | "瓷砖露白了，奶奶会点头的" |
| 3 | "高效修复" | "手法利落，连油渍都服气" |
| 4 | "专业水准" | "这手艺，能开家修复铺了" |
| 5 | "大师级！" | "连奶奶的秘制酱汁痕迹都留住了" |

---

## 5. 数据结构变更汇总

### 5.1 新增 Domain 类型
```typescript
// assets/scripts/domain/narrative.ts
StoryBeat, StoryTrigger, StoryContent, StoryReward

// assets/scripts/domain/companion.ts
ToolCompanion, CompanionSkill, CompanionProgress

// assets/scripts/domain/dailyBoard.ts
DailyCommission, CommissionVariant, CommissionReward

// assets/scripts/domain/types.ts 扩展
ProgressData 新增字段:
  seenStoryBeats: string[];
  companionProgress: Record<string, CompanionProgress>;
  dailyCommissions: DailyCommission[];
  lastCommissionRefresh: number;
  collectionCards: string[];  // 已解锁卡片 ID
```

### 5.2 资源文件新增
```
assets/resources/
├── stories/
│   ├── 1.json ... 21.json          # 每关 3-4 个 StoryBeat
│   └── tool_unlock/
│       ├── scraper.json
│       ├── brush.json
│       ├── sponge.json
│       └── roller.json
├── collections/
│   └── cards.json                  # 所有 CollectionCard 定义
├── commissions/
│   └── templates.json              # 委托模板池 (按类型分组)
└── dialogue/
    └── companion_lines.json        # 伙伴语音/文本库
```

---

## 6. UI/UX 流程图 (文字版)

### 6.1 主菜单 → 游戏核心循环
```
[启动] → Loading (资源预加载+故事资源)
         ↓
[主菜单] ┌────────────────────────────────────────┐
         │ 标题 + 暖色背景 + 环境闪光               │
         │ [开始游戏] [图鉴] [委托板●] [设置]        │
         │ [每日挑战] [无尽模式] (解锁后显示)         │
         └────────────────────────────────────────┘
         ↓ 点击[开始游戏]
[关卡选择] 章节标签页 (入门/进阶/精通/大师/传说)
         ├─ 每关显示: 名称 + 主题图标 + 最高星 + 解锁状态
         └─ 点击关卡 → [故事入场] → [游戏中]
         ↓
[故事入场] (可跳过)
         │ "奶奶最爱在这做红烧肉..." [点击继续]
         ↓
[游戏中] ┌────────────────────────────────────────┐
         │ 顶部: 关卡名 | 计时 | 星级预估 | 暂停      │
         │ 中部: ScratchBoard (54x54) + 区域高亮      │
         │ 底部: 工具栏 [小锋●] [阿毛] [泡泡] [滚滚]   │
         │       撤销(3) | 技能按钮(滚滚解锁后)       │
         │ 右侧: 连击计数 + 伙伴头像微动画            │
         └────────────────────────────────────────┘
         ↓ 覆盖率达标 或 点击完成
[故事中段] (30%/60%/90% 触发，非阻塞气泡)
         ↓
[结算] ┌────────────────────────────────────────┐
       │ 星级动画 + 评价文案 + 明细分数            │
       │ [重玩] [下一关] [分享] [图鉴] [委托板]     │
       │ 新解锁: 物品卡翻面动画 / 伙伴加入 / 皮肤   │
       └────────────────────────────────────────┘
```

### 6.2 委托板流程
```
[主菜单] 点击[委托板●] (红点 = 有未领奖励)
         ↓
[委托板] 今日 3 个委托卡片 (类型图标 + 预估时间 + 奖励预览)
         ├─ 点击卡片 → [委托详情] → [接受] → [游戏中] (带特殊规则提示)
         └─ 已完成显示 ✓ + [领取奖励] 动画
         ↓
[奖励弹窗] 金币飞入动画 + 伙伴经验条 + 碎片合成提示
         ↓ 关闭
[委托板] 红点消失，明早 04:00 刷新
```

---

## 7. 开发里程碑与优先级

### Phase 0: 基础设施 (Week 1) — **P0 阻塞项**
| 任务 | 产出 | 验收 |
|------|------|------|
| 重构 GameApp 状态机拆分 | `GameApp.ts` < 500 行，新建 `GameFlowController.ts` | 现有 21 关全可通关，无回归 |
| 新增 Domain 纯逻辑文件 | `narrative.ts` `companion.ts` `dailyBoard.ts` `scoringV2.ts` | 单测覆盖率 ≥80% |
| 资源管线：JSON 热更加载 | `ResourceLoader.loadJson(path)` 统一入口 | 修改 JSON 无需重启 Cocos 即时生效 |

### Phase 1: 叙事系统 MVP (Week 2) — **P0 核心体验**
| 任务 | 产出 | 验收 |
|------|------|------|
| NarrativeEngine 核心类 | 触发器注册/分发、StoryBeat 播放队列、进度持久化 | 单测全过 |
| Lv1-Lv5 故事数据 | 5 关 × 3-4 Beat = 15-20 个 JSON | 进游戏能看到入场/中段/结尾文本 |
| UI 组件：StoryBubble | 非阻塞气泡、自动消失、点击跳过 | 不影响游戏操作，视觉融合 |

### Phase 2: 伙伴系统 (Week 3) — **P1 成长动力**
| 任务 | 产出 | 验收 |
|------|------|------|
| ToolCompanion 逻辑 | 经验/等级/技能触发、好感度 | 单测覆盖技能触发条件 |
| 解锁演出动画 | 伙伴加入全屏卡片、技能图标、语音占位 | 解锁软毛刷/海绵/滚筒时触发 |
| 工具栏 UI 升级 | 头像+等级徽章、技能按钮(滚滚) | 视觉对齐 DESIGN.md 暖色系 |

### Phase 3: 收藏升级 + 评分重做 (Week 4) — **P1 留存核心**
| 任务 | 产出 | 验收 |
|------|------|------|
| CollectionV2 数据/UI | 物品卡翻面、稀有度标签、筛选 | 21 关卡片全配置，图鉴可翻阅 |
| ScoringV2 算法 | 四维评分、新星级阈值、主题化文案 | 所有关卡结算显示新评价 |
| 隐藏图鉴条件 | 全 5★/无伤 5 关/好感度 100 | 解锁提示正确 |

### Phase 4: 委托板 (Week 5) — **P2 长线内容**
| 任务 | 产出 | 验收 |
|------|------|------|
| DailyBoard 逻辑 | 每日刷新、模板池、变体生成、奖励发放 | 单测覆盖刷新/完成/领取流程 |
| 委托板 UI | 入口红点、卡片列表、详情、奖励弹窗 | 主菜单可见，点击进委托可玩 |
| 4 类委托变体 | 复用关卡配置 + 参数覆盖 | 每类至少 3 个模板 |

### Phase 5: 打磨与上线准备 (Week 6) — **P0 发布质量**
| 任务 | 产出 | 验收 |
|------|------|------|
| 全流程联调 | 21 关 + 叙事 + 伙伴 + 图鉴 + 委托 | 无阻塞 Bug，内存/帧率达标 |
| 埋点补全 | 6 核心事件 + 叙事/伙伴/委托新增事件 | 微信后台可看到完整漏斗 |
| 包体优化 | 纹理压缩、代码分包、未用资源清理 | 首包 ≤ 4MB |
| 微信审核清单 | `docs/wechat-launch-checklist.md` 逐项核对 | 全绿提交审核 |

---

## 8. 风险与对策

| 风险 | 等级 | 对策 |
|------|------|------|
| **文案量大 (约 5000 字)** | 🟡 中 | 先做 Lv1-5 + 工具解锁 文案验证流程，再批量生成；可用 AI 辅助初稿再人工润色 |
| **伙伴技能平衡难** | 🟡 中 | 技能数值外置 JSON，上线后可热更调整；先上线保守版本，数据驱动迭代 |
| **委托板变体生成复用关卡逻辑不够** | 🟢 低 | 先用"参数覆盖"最小化实现，后期再做专用关卡编辑器 |
| **包体超 4MB** | 🔴 高 | Phase 0 即建立纹理压缩管线 (ASTC_6x6)；音频用 OGG 低码率；代码分包 |
| **叙事气泡干扰操作** | 🟢 低 | 气泡仅在安全区显示，不遮挡 ScratchBoard/工具栏/顶部状态；可设置"不再提示" |
| **现有存档兼容** | 🟡 中 | `ProgressStore` 迁移逻辑：版本号 + 字段默认值 + 异常兜底重置 |

---

## 9. 与现有代码的映射关系

| 新模块 | 对应现有文件 | 变更类型 |
|--------|--------------|----------|
| `GameFlowController` | `GameApp.ts` (拆分) | 重构 |
| `NarrativeEngine` | 无 (新增) | 新增 |
| `ToolCompanion` | `tools.ts` 配置扩展 + `GameApp` 解锁逻辑 | 扩展+迁移 |
| `CollectionV2` | `GameApp.ts` 图鉴逻辑 | 重构 |
| `DailyBoard` | `dailyChallenge.ts` (复用重命名) | 重构 |
| `ScoringV2` | `scoring.ts` | 重写 |
| `ProgressData` 扩展 | `progress.ts` `types.ts` | 扩展 |

---

## 10. 确认事项

请 Review 后确认：

1. **文案策略**：是否需要我协助生成 Lv1-5 示例文案作为风格定调？
2. **美术资源**：伙伴立绘/皮肤/物品卡插图是否有现成素材，还是需要占位方案？
3. **语音**：伙伴语音/旁白是否预算内，还是先用文本占位？
4. **Phase 0 重构范围**：`GameApp.ts` 当前约 1000+ 行，拆分到何种粒度你更舒服？
5. **测试策略**：新增 Domain 逻辑单测用现有 `npm test` 框架，E2E 需要 Playwright 覆盖哪些核心流程？

---

**下一步**：你 Review 通过后，我将调用 `writing-plans` 技能生成详细的**实施计划**，包含每个 Task 的验收标准、依赖关系、预估工时。