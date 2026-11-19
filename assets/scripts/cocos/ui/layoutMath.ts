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
