# 发现与发现

## 研究日期: 2026-06-28

### 当前架构

**技术栈**: Cocos Creator 3.8 LTS + TypeScript, WeChat 小游戏

**分层结构**:
- `domain/` — 纯逻辑层(零Cocos依赖): `levelRunner`, `scratchCoverage`, `scoring`, `progress`
- `cocos/` — Cocos组件: `GameApp`, `ScratchBoard`, `GameContext`, `AudioManager`
- `platform/` — 平台桥接: `PlatformBridge`, `WeChatBridge`
- `services/` — 跨切面服务: `Analytics`, `ProgressStore`
- `config/` — 静态配置: `levels.ts`(21关), `tools.ts`(4工具), `monetization.ts`

### 发现的关键问题

#### 1. 连击系统 (Combo System)

**现状**:
- `ScratchBoard.currentCombo` 每次有效刮擦 +1
- 错误工具/禁区刮擦时重置为0
- `minCellsForCombo = 3` — 至少覆盖3个新格子才算连击
- `GameApp.longestCombo` 记录最大值
- `LevelResult.longestCombo` 传递到结算

**问题**:
- 蹭边缘可以刷连击(changedCells >= 3 很容易达到)
- 没有时间窗口限制 — 慢悠悠地刮也算连击
- 敏感区域判定矛盾: coverage 层允许刮,但视觉层 return 不擦除

#### 2. UI 重叠问题

**现状**:
- `comboLabel` 位置: (260, 620) — 右上区域
- `pauseBtn` 位置: (325, 625) — 右上角
- 暂停按钮圆形半径30,连击文字可能与之重叠

**计算**:
- 设计分辨率 720x1280
- comboLabel x = 720/2 - 100 = 260
- pauseBtn x = 720/2 - 35 = 325
- 间距仅65px,连击文字 "🔥 x20" 约100px宽,必然重叠

#### 3. 工具差异化不足

**现状**:
- 4种工具: scraper, brush, sponge, roller
- 有效半径 = brushRadius × erasePower:
  - scraper: 0.035 (基准)
  - brush: 0.0425 (+21%)
  - sponge: 0.04875 (+39%)
  - roller: 0.0585 (+67%)
- 视觉上光标圆显示差异,但实际刮除手感差异不够

**用户体验问题**:
- 用户反馈"切换道具的体验效果没有任何区别"
- 需要更显著的差异化(音效、震动、刮除速度、特殊效果)

#### 4. 游戏流程问题

**现状**:
- 7状态机: Loading → Menu → Playing → Paused → Result → Collection → Settings
- 新手引导仅第1关首次
- 暂停有时间补偿
- 结算界面: 覆盖率/时间/错误/最长连击

**改进空间**:
- 缺少关卡内的进度提示
- 缺少连击里程碑反馈
- 缺少工具切换的教学提示

### 测试覆盖

**现有测试** (15个):
- `domain.test.ts`: 配置验证、覆盖率、评分、LevelRunner、进度解锁、广告、秘密关卡
- `integration.test.ts`: 平台集成、广告、进度存储

**缺失测试**:
- 连击逻辑单元测试
- UI布局验证
- 工具切换行为
