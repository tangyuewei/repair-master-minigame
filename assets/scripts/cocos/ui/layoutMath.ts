/**
 * 布局数学 —— 纯数据层，禁止 import 'cc'。
 *
 * 单一真源：结算页固定槽位、边界不变式与文案宽度估算（ui-page-spec §7.3 / §7.6.1）。
 * ResultView 从此处导入槽位常量；tests/layoutOverflow.test.ts 锁定这些数字，
 * 防止再出现"动态元素线性铺开、无下限钳制"导致的 -692 溢出回归。
 */

/** Tokens.space.s4：面板内边距 */
export const LAYOUT_MARGIN = 16;
/** Tokens.space.s2：同层相邻元素最小间距 */
export const MIN_GAP = 8;
/** 结算面板底边（roundRect(-320, -560, 640, 1080)） */
export const PANEL_BOTTOM = -560;
/** 统计区第 5 行 Label 盒底（-140 - 50/2） */
export const STATS_BOTTOM = -165;

/** 奖励区固定槽位（自底向上，缺席只跳过、绝不重排） */
export const REWARD_SLOTS = { coin: -194, unlock: -236 } as const;
/** 按钮区固定槽位（自底向上，缺席只跳过、绝不重排） */
export const BTN_SLOTS = { ad: -296, dual: -368, nav: -440, retry: -512 } as const;

export interface Rect {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** 由中心点与尺寸求包围盒 */
export function boxOf(cx: number, cy: number, w: number, h: number): Rect {
  return { left: cx - w / 2, right: cx + w / 2, bottom: cy - h / 2, top: cy + h / 2 };
}

/** I1：任一边距小于 margin 即判越界；"恰好贴边"不算越界 */
export function violatesInvariant(box: Rect, panel: Rect, margin: number): boolean {
  return box.left < panel.left + margin
    || box.right > panel.right - margin
    || box.bottom < panel.bottom + margin
    || box.top > panel.top - margin;
}

export interface ButtonDeckCheck {
  ok: boolean;
  /** 最坏路径底边（满槽时 retry 底），固定不变 */
  bottom: number;
  /** 最坏路径顶边（满槽时 ad 顶），固定不变 */
  top: number;
  /** 相邻行最小净间距 */
  minEdgeGap: number;
}

/**
 * 结算页按钮链不变式检查。
 *
 * bottom/top 按"满槽最坏路径"计算（缺席只留空槽、不重排，故边界不随 presence 变化），
 * presence 用于逐行校验可见按钮是否越出面板。
 */
export function checkButtonDeck(presence: { ad: boolean; retry: boolean }): ButtonDeckCheck {
  const rows = [
    { y: BTN_SLOTS.ad, h: 64, present: presence.ad },
    { y: BTN_SLOTS.dual, h: 56, present: true },
    { y: BTN_SLOTS.nav, h: 64, present: true },
    { y: BTN_SLOTS.retry, h: 64, present: presence.retry },
  ];
  const panel: Rect = { left: -320, right: 320, bottom: PANEL_BOTTOM, top: 520 };

  const bottom = BTN_SLOTS.retry - 64 / 2; // -544
  const top = BTN_SLOTS.ad + 64 / 2;       // -264
  let minEdgeGap = Infinity;
  for (let i = 0; i < rows.length - 1; i++) {
    const upper = rows[i];
    const lower = rows[i + 1];
    minEdgeGap = Math.min(minEdgeGap, (upper.y - upper.h / 2) - (lower.y + lower.h / 2));
  }
  const inPanel = rows.every((row) => !row.present || !violatesInvariant(boxOf(0, row.y, 360, row.h), panel, LAYOUT_MARGIN));

  return {
    ok: bottom >= PANEL_BOTTOM + LAYOUT_MARGIN
      && top <= STATS_BOTTOM - LAYOUT_MARGIN
      && minEdgeGap >= MIN_GAP
      && inPanel,
    bottom,
    top,
    minEdgeGap,
  };
}

/** 文案宽度估算：CJK ≈ 1.0×字号，ASCII ≈ 0.55×字号 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    width += (ch.charCodeAt(0) <= 0xff ? 0.55 : 1) * fontSize;
  }
  return width;
}

// ── 弹窗垂直布局契约 ──────────────────────────────────────────────
// 与 uiPrimitives.createLabel 的默认盒高（fontSize + 10，垂直居中）对齐。
// 背景：2026-11-19 每日挑战弹窗标题与内容都用硬编码绝对 y，40pt 内容行
// 与 36pt 弹窗标题盒重叠 18px。所有"标题 + 垂直堆叠内容"的弹窗必须走
// 这套纯函数排布，并由 tests/popupLayout.test.ts 锁定，禁止再手排 y。

/** createLabel 默认盒高（options.height 缺省值） */
export function labelHeight(fontSize: number): number {
  return fontSize + 10;
}

/** createLabel 默认盒半高（文字垂直居中） */
export function labelHalfHeight(fontSize: number): number {
  return labelHeight(fontSize) / 2;
}

/** createPopupOverlay 弹窗标题中心 y 的单一真源 */
export function popupTitleY(panelH: number): number {
  return panelH / 2 - 40;
}

/** 弹窗标题盒底沿 —— 内容首行盒顶的硬上限 */
export function popupTitleBottomY(panelH: number, titleFontSize = 36): number {
  return popupTitleY(panelH) - labelHalfHeight(titleFontSize);
}

/**
 * 自上而下堆叠各行的中心 y。
 * topEdge：首行盒顶允许到达的最高 y；gap：相邻行的净间距（盒边到盒边）。
 */
export function stackYs(topEdge: number, heights: readonly number[], gap: number): number[] {
  const ys: number[] = [];
  let cursor = topEdge;
  for (const h of heights) {
    ys.push(cursor - h / 2);
    cursor -= h + gap;
  }
  return ys;
}

/**
 * 一组垂直盒（中心 y + 高）两两净间距 ≥ minGap。
 * 同一弹窗所有文本行/按钮（含弹窗标题）必须整体通过，否则视为字体重叠回归。
 */
export function rowsClear(boxes: readonly { y: number; h: number }[], minGap = MIN_GAP): boolean {
  const sorted = [...boxes].sort((a, b) => b.y - a.y);
  for (let i = 0; i < sorted.length - 1; i++) {
    const upperBottom = sorted[i].y - sorted[i].h / 2;
    const lowerTop = sorted[i + 1].y + sorted[i + 1].h / 2;
    if (upperBottom - lowerTop < minGap) return false;
  }
  return true;
}

// ── 各弹窗行布局真源（ModalHost 消费，tests/popupLayout.test.ts 锁定） ──

export interface PopupRow {
  readonly name: string;
  readonly y: number;
  readonly h: number;
}

export function rowY(rows: readonly PopupRow[], name: string): number {
  const row = rows.find((r) => r.name === name);
  if (!row) throw new Error(`popup row not found: ${name}`);
  return row.y;
}

/**
 * 每日挑战弹窗（560×500）行布局。
 * 2026-11-19 字体重叠修复：内容自「标题盒底 - 12」堆叠，行间净距 12。
 */
export function dailyChallengeRows(alreadyDone: boolean): readonly PopupRow[] {
  const gap = 12;
  const panelH = 500;
  const [challengeTitle, desc, level] = stackYs(
    popupTitleBottomY(panelH) - gap,
    [labelHeight(40), labelHeight(28), labelHeight(24)],
    gap,
  );
  const tailFont = alreadyDone ? 32 : 26;
  const tail = level - labelHeight(24) / 2 - gap - labelHeight(tailFont) / 2;
  const rows: PopupRow[] = [
    { name: 'popupTitle', y: popupTitleY(panelH), h: labelHeight(36) },
    { name: 'challengeTitle', y: challengeTitle, h: labelHeight(40) },
    { name: 'desc', y: desc, h: labelHeight(28) },
    { name: 'level', y: level, h: labelHeight(24) },
    { name: 'tail', y: tail, h: labelHeight(tailFont) },
  ];
  if (!alreadyDone) {
    rows.push({ name: 'start', y: tail - labelHeight(26) / 2 - gap - 56 / 2, h: 56 });
  }
  rows.push({ name: 'close', y: -180, h: 50 });
  return rows;
}

/** 无尽模式弹窗（560×500）行布局（2026-11-19：最高分行距标题原仅 6px） */
export function endlessModeRows(): readonly PopupRow[] {
  return [
    { name: 'popupTitle', y: popupTitleY(500), h: labelHeight(36) },
    { name: 'highScore', y: popupTitleBottomY(500) - 12 - labelHeight(32) / 2, h: labelHeight(32) },
    { name: 'desc', y: 90, h: labelHeight(26) },
    { name: 'start', y: -20, h: 64 },
    { name: 'close', y: -140, h: 50 },
  ];
}
