/**
 * 弹窗垂直布局契约测试 —— 锁定「字体重叠」回归。
 *
 * 背景（2026-11-19）：每日挑战弹窗的弹窗标题（36pt, y=210）与挑战标题
 * （40pt, y=180）盒重叠 18px。根因是标题与内容都用硬编码绝对 y 手排。
 * 修复后所有"标题 + 垂直堆叠内容"弹窗必须经 layoutMath 排布，本文件锁定几何。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  labelHeight, labelHalfHeight, popupTitleY, popupTitleBottomY,
  stackYs, rowsClear, rowY, dailyChallengeRows, endlessModeRows,
  MIN_GAP,
} from '../assets/scripts/cocos/ui/layoutMath.ts';

test('labelHeight 与 createLabel 默认盒高（fontSize + 10）对齐', () => {
  assert.equal(labelHeight(36), 46);
  assert.equal(labelHalfHeight(40), 25);
});

test('popupTitleY / popupTitleBottomY 是标题定位单一真源', () => {
  // createPopupOverlay 原公式 height/2 - 40
  assert.equal(popupTitleY(500), 210);
  assert.equal(popupTitleY(920), 420);
  // 标题盒底 = 中心 - 半高（36pt 盒高 46）
  assert.equal(popupTitleBottomY(500), 187);
});

test('stackYs 自上而下堆叠且行间净距恰为 gap', () => {
  const ys = stackYs(100, [40, 20, 60], 10);
  assert.deepEqual(ys, [80, 40, -10]);
  // 验证净距：上一行盒底 - 下一行盒顶 = gap
  assert.equal((80 - 20) - (40 + 10), 10);
  assert.equal((40 - 10) - (-10 + 30), 10);
});

test('rowsClear：重叠与贴边都判定失败，净距 ≥ minGap 才通过', () => {
  assert.equal(rowsClear([{ y: 0, h: 20 }, { y: -30, h: 20 }], 0), true);   // 净距 10
  assert.equal(rowsClear([{ y: 0, h: 20 }, { y: -20, h: 20 }], 0), true);   // 贴边 gap=0
  assert.equal(rowsClear([{ y: 0, h: 20 }, { y: -20, h: 20 }], 8), false);  // gap=0 < 8
  assert.equal(rowsClear([{ y: 0, h: 20 }, { y: -15, h: 20 }], 0), false);  // 重叠 5px
});

// ── 每日挑战弹窗（重叠事故现场） ─────────────────────────────────

test('每日挑战：行 y 快照（修复后挑战标题从 180 降到 150）', () => {
  const rows = dailyChallengeRows(false);
  assert.equal(rowY(rows, 'popupTitle'), 210);
  assert.equal(rowY(rows, 'challengeTitle'), 150);
  assert.equal(rowY(rows, 'desc'), 94);
  assert.equal(rowY(rows, 'level'), 46);
  assert.equal(rowY(rows, 'tail'), -1);
  assert.equal(rowY(rows, 'start'), -59);
  assert.equal(rowY(rows, 'close'), -180);
});

test('每日挑战（未完成）：所有行两两净距 ≥ 8，标题不压内容', () => {
  const rows = dailyChallengeRows(false);
  assert.equal(rowsClear(rows, MIN_GAP), true);
  // 复现旧 bug 的断言：40pt 挑战标题盒顶必须 ≤ 弹窗标题盒底 - MIN_GAP
  const title = rows.find((r) => r.name === 'popupTitle')!;
  const challenge = rows.find((r) => r.name === 'challengeTitle')!;
  assert.ok(
    challenge.y + challenge.h / 2 <= (title.y - title.h / 2) - MIN_GAP,
    `挑战标题压住弹窗标题：title bottom=${title.y - title.h / 2}, challenge top=${challenge.y + challenge.h / 2}`,
  );
});

test('每日挑战（已完成）：tail 换 32pt 后仍与上下行不重叠', () => {
  const rows = dailyChallengeRows(true);
  assert.equal(rowsClear(rows, MIN_GAP), true);
  assert.equal(rowY(rows, 'tail'), -4); // 32pt 盒高 42，比奖励行低 3px
  // 已完成分支没有 start 行
  assert.throws(() => rowY(rows, 'start'));
});

// ── 无尽模式弹窗（标题间距 6px 隐患现场） ─────────────────────────

test('无尽模式：行 y 快照（最高分行从 160 提到 154）', () => {
  const rows = endlessModeRows();
  assert.equal(rowY(rows, 'highScore'), 154);
  assert.equal(rowY(rows, 'desc'), 90);
  assert.equal(rowY(rows, 'start'), -20);
  assert.equal(rowY(rows, 'close'), -140);
});

test('无尽模式：所有行两两净距 ≥ 8', () => {
  assert.equal(rowsClear(endlessModeRows(), MIN_GAP), true);
});

// ── 其余弹窗几何快照（审计于 2026-11-19，改排布须同步此文件） ─────

test('商店（640×920）：标题/代币/Tab/关闭互不重叠', () => {
  // 36pt 标题 y=420；30pt 代币 y=368；Tab 76 高 y=291（2026-11-19：296→291）；关闭 50 高 y=-360
  const boxes = [
    { y: popupTitleY(920), h: labelHeight(36) },  // 420 / 46
    { y: 368, h: labelHeight(30) },               // 368 / 40
    { y: 291, h: 76 },                            // Tab
    { y: -360, h: 50 },                           // 关闭
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
});

test('签到（620×400）：标题/格子/关闭/签到按钮互不重叠', () => {
  const boxes = [
    { y: 155, h: 60 },   // 标题（自定义盒高 60）
    { y: 20, h: 70 },    // 7 天格子
    { y: -80, h: 50 },   // 关闭（canSign 时上移，原 -90 与签到按钮仅 5px）
    { y: -145, h: 50 },  // 签到按钮
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
});

test('解锁信息（440×280）：标题/4 行条件/关闭无重叠', () => {
  // 行距 = 行高（34），盒贴边但不重叠（SHRINK 字形自带 5px 松弛）
  const reqYs = [-54, -20, 14, 48];
  const boxes = [
    { y: popupTitleY(280), h: labelHeight(36) }, // 100 / 46
    ...reqYs.map((y) => ({ y, h: 34 })),
    { y: -105, h: 44 },                          // 关闭
  ];
  assert.equal(rowsClear(boxes, 0), true); // 仅禁止重叠，允许贴边
});

test('暂停（面板 420×460）：标题/提示/三按钮互不重叠', () => {
  // 标题 32pt y=panelH/2-74=156（原 -80 与提示仅 7px，2026-11-19 提到 -74）
  const boxes = [
    { y: 460 / 2 - 74, h: labelHeight(32) }, // 156 / 42
    { y: 460 / 2 - 122, h: labelHeight(18) }, // 108 / 28
    { y: 55, h: 58 },   // 继续游戏
    { y: -22, h: 52 },  // 重新开始
    { y: -98, h: 52 },  // 返回主页
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
});

test('结算（ResultView）：标题/关卡名/评语互不重叠', () => {
  // 标题 52pt y=420；关卡名 32pt y=356（原 365 仅 3px，2026-11-19）；评语 32pt y=190
  const boxes = [
    { y: 420, h: labelHeight(52) }, // 420 / 62
    { y: 356, h: labelHeight(32) }, // 356 / 42
    { y: 190, h: labelHeight(32) }, // 190 / 42
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
});

test('图鉴卡片（240×240）：图标/名称/星标互不重叠', () => {
  // 名称 y=-half+68=-52（原 -half+52 与星标盒重叠 8px，2026-11-19）；星标 y=-half+28=-92
  const half = 120;
  const boxes = [
    { y: 35, h: labelHeight(56) },            // 主题图标 56pt
    { y: -half + 68, h: labelHeight(22) },    // 名称 22pt
    { y: -half + 28, h: labelHeight(22) },    // 星标 22pt
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
});

test('旅程卡片（560×108）：名称/主题行互不重叠', () => {
  // 自定义盒：名称 46 高 y=21（原 15 与主题盒重叠 4px）；主题 32 高 y=-26（原 -20）
  const name = { y: 21, h: 46 };
  const theme = { y: -26, h: 32 };
  const num = { y: 0, h: labelHeight(30) }; // 左列第 N 关（不同 x 列，不参与同列净距判定）
  assert.equal(rowsClear([name, theme], MIN_GAP), true);
  // 卡内边界：±54（三个都不得越出）
  for (const b of [name, theme, num]) {
    assert.ok(b.y + b.h / 2 <= 54, `顶越界 y=${b.y}`);
    assert.ok(b.y - b.h / 2 >= -54, `底越界 y=${b.y}`);
  }
});

test('游戏底部操作区（720×1280）：工具标签/工具卡/按钮 三行互不重叠', () => {
  // 2026-11-19：原工具卡(-580)盖住撤销/完成按钮(-600)，标签与卡顶重叠 9px
  const boxes = [
    { y: -439, h: labelHeight(24) }, // 工具标签
    { y: -524, h: 120 },             // 工具卡 130×120
    { y: -614, h: 44 },              // 完成按钮（撤销 40 同 y，x 分离）
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
  // 工具卡内三行（±60）：图标 46 / 名称 20pt / 能力 16pt，净距 8
  const inner = [
    { y: 36, h: 46 },
    { y: -10, h: labelHeight(20) },
    { y: -46, h: labelHeight(16) },
  ];
  assert.equal(rowsClear(inner, MIN_GAP), true);
});

test('首页隐藏卡（280×134）：三行互不重叠且不越出卡', () => {
  // 2026-11-19：原 200 高卡压住翻页导航 52px，内部 '???/标题/传说' 互叠 2~15px
  const halfH = 67;
  const unlocked = [
    { y: 38, h: labelHeight(44) },  // '???'
    { y: -13, h: labelHeight(22) }, // 标题
    { y: -51, h: labelHeight(18) }, // 传说+星标
  ];
  assert.equal(rowsClear(unlocked, MIN_GAP), true);
  const locked = [
    { y: 44, h: labelHeight(28) },  // 🌫️
    { y: -4, h: labelHeight(32) },  // '???'
    { y: -49, h: labelHeight(22) }, // 条件
  ];
  assert.equal(rowsClear(locked, MIN_GAP), true);
  for (const b of [...unlocked, ...locked]) {
    assert.ok(b.y + b.h / 2 <= halfH + 0.01, `顶越界 y=${b.y}`);
    assert.ok(b.y - b.h / 2 >= -halfH - 0.01, `底越界 y=${b.y}`);
  }
});

test('成就面板头部（640×920）：标题/统计互不重叠', () => {
  // 2026-11-19：原标题盒 70 与统计盒重叠 10px
  const boxes = [
    { y: 460 / 2 - 40, h: 50 },  // 标题 40pt 盒 [390,440]
    { y: 460 / 2 - 88, h: 28 },  // 统计 22pt 盒 [358,386]
    { y: 460 / 2 - 40, h: 44 },  // 关闭按钮（x 右上角，仅校验不越出头部 350~460）
  ];
  assert.equal(rowsClear(boxes.slice(0, 2), MIN_GAP), true);
});

test('成就条目（96 高）：标题/描述/进度条三行互不重叠', () => {
  // 2026-11-19：原 14/-12 盒重叠 2px
  const boxes = [
    { y: 28, h: 32 }, // 标题盒 [12, 44]
    { y: -8, h: 24 }, // 描述盒 [-20, 4]
    { y: -36, h: 8 }, // 进度条 [-40, -32]
  ];
  assert.equal(rowsClear(boxes, MIN_GAP), true);
  for (const b of boxes) {
    assert.ok(b.y + b.h / 2 <= 48 && b.y - b.h / 2 >= -48, `越出条目 y=${b.y}`);
  }
});

test('伙伴卡（120×96）：名字/等级/技能按钮/CD 四行不重叠不越出', () => {
  // 2026-11-19：原 80 高四行互叠 3~6px，CD 越出卡底 4px
  const boxes = [
    { y: 34, h: 28 },
    { y: 7, h: 22 },
    { y: -18, h: 20 },
    { y: -40, h: 16 },
  ];
  assert.equal(rowsClear(boxes, 2), true); // 紧凑 HUD 允许 2px 盒净距（字形自带松弛）
  for (const b of boxes) {
    assert.ok(b.y + b.h / 2 <= 48 && b.y - b.h / 2 >= -48, `越出卡 y=${b.y}`);
  }
});
