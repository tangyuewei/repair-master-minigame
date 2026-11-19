/**
 * 滚动数学 —— 纯数据层，禁止 import 'cc'。
 *
 * ScrollList 的偏移方向、边界钳制、视口裁剪、滚动条几何全部在此计算。
 * tests/scrollMath.test.ts 锁定这些数值契约，防止再出现「上滑滚不动 / 方向反了 /
 * 没有可见滚动条」的回归（成就面板历史 bug）。
 */

/** 把偏移钳制在 [0, maxOffset]；maxOffset<=0 时恒为 0（内容不足一屏） */
export function clampOffset(offset: number, maxOffset: number): number {
  if (maxOffset <= 0) return 0;
  return Math.max(0, Math.min(maxOffset, offset));
}

/**
 * 由拖拽增量求新偏移。
 * 约定：deltaUIY = 当前 getUILocation().y - 起始 y。
 * 手指上滑 → deltaUIY > 0 → 内容上移 → 偏移增大（露出下方项）。
 */
export function offsetFromDrag(startOffset: number, deltaUIY: number, maxOffset: number): number {
  return clampOffset(startOffset + deltaUIY, maxOffset);
}

/** 内容可滚动的最大偏移；overscan 让末项能完全进入视口 */
export function computeMaxOffset(totalSpan: number, viewportHeight: number, overscan = 8): number {
  return Math.max(0, totalSpan - viewportHeight + overscan);
}

/** n 项、每项高 itemH、间隔 gap 的总跨度 */
export function computeTotalSpan(count: number, itemHeight: number, gap: number): number {
  if (count <= 0) return 0;
  return count * itemHeight + (count - 1) * gap;
}

/** 首项中心的局部 y（视口顶部往下半个项高，再留 4px 内边距） */
export function firstItemY(viewportHeight: number, itemHeight: number): number {
  return viewportHeight / 2 - itemHeight / 2 - 4;
}

/** 第 index 项的局部 y */
export function itemYAt(index: number, viewportTopY: number, itemHeight: number, gap: number): number {
  return viewportTopY - index * (itemHeight + gap);
}

/** 项是否与视口相交（相交才 active） */
export function isItemVisible(itemLocalY: number, halfHeight: number, offset: number, viewportHeight: number): boolean {
  const y = itemLocalY + offset;
  const top = viewportHeight / 2 + 1;
  const bottom = -viewportHeight / 2 - 1;
  return y + halfHeight >= bottom && y - halfHeight <= top;
}

/**
 * 严格裁剪：项必须**完整**落在视口内才 active（上下各留 1px 容差）。
 *
 * 与 isItemVisible（相交即可见）的区别：相交判定下，卡片中心可低至视口底之下半项高，
 * 卡片内的子元素（如进度条在中心下方 36px）会被渲染到视口外、甚至溢出面板底盖住遮罩。
 * 严格判定保证项底边不低于视口底，所有子元素都不会越界。
 * 代价是滚动时项在视口边缘整块进出，但杜绝了半截卡片/进度条漏出。
 */
export function isItemFullyVisible(itemLocalY: number, halfHeight: number, offset: number, viewportHeight: number): boolean {
  const y = itemLocalY + offset;
  const top = viewportHeight / 2 - 1;
  const bottom = -viewportHeight / 2 + 1;
  return y + halfHeight <= top && y - halfHeight >= bottom;
}

export interface ScrollbarGeometry {
  readonly trackHeight: number;
  readonly trackBottom: number;
  readonly thumbHeight: number;
  readonly thumbBottom: number;
}

/** 滚动条轨道与滑块的几何；总跨度 <= 视口时返回 null（不显示滚动条） */
export function scrollbarGeometry(
  viewportHeight: number, totalSpan: number, offset: number, maxOffset: number, trackPadding = 8,
): ScrollbarGeometry | null {
  if (maxOffset <= 0 || totalSpan <= 0) return null;
  const trackHeight = viewportHeight - trackPadding * 2;
  const trackBottom = -trackHeight / 2;
  const ratio = Math.min(1, viewportHeight / totalSpan);
  const thumbHeight = Math.max(32, trackHeight * ratio);
  const travel = trackHeight - thumbHeight;
  // offset=0 → 滑块在轨道顶；offset=maxOffset → 滑块在轨道底
  const thumbBottom = trackBottom + travel * (1 - offset / maxOffset);
  return { trackHeight, trackBottom, thumbHeight, thumbBottom };
}
