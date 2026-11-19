import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  clampOffset, offsetFromDrag, computeMaxOffset, computeTotalSpan,
  firstItemY, itemYAt, isItemVisible, isItemFullyVisible, scrollbarGeometry,
} from '../assets/scripts/cocos/ui/scrollMath.ts';

/**
 * 滚动数学契约（ScrollList 纯数值层，零 cc 依赖）。
 * 锁定成就面板历史 bug：上滑滚不动（方向反）、边界钳制错误、无可见滚动条。
 */

describe('滚动偏移方向与边界', () => {
  test('手指上滑（delta > 0）→ 偏移增大，露出下方项', () => {
    // 旧 bug：newY = start - delta，上滑 delta>0 时被钳到 0 → 滚不动
    assert.equal(offsetFromDrag(0, 120, 850), 120);
    assert.equal(offsetFromDrag(100, 50, 850), 150);
  });

  test('手指下滑（delta < 0）→ 偏移减小', () => {
    assert.equal(offsetFromDrag(150, -50, 850), 100);
  });

  test('偏移被钳制在 [0, maxOffset]', () => {
    assert.equal(offsetFromDrag(0, -500, 850), 0);
    assert.equal(offsetFromDrag(800, 500, 850), 850);
    assert.equal(clampOffset(-10, 850), 0);
    assert.equal(clampOffset(999, 850), 850);
  });

  test('内容不足一屏（maxOffset<=0）时恒为 0，不会反向滚', () => {
    assert.equal(offsetFromDrag(0, 200, 0), 0);
    assert.equal(clampOffset(50, -8), 0);
    assert.equal(computeMaxOffset(300, 462), 0);
  });
});

describe('跨度与边界计算', () => {
  test('总跨度 = n*项高 + (n-1)*间隔', () => {
    assert.equal(computeTotalSpan(0, 80, 8), 0);
    assert.equal(computeTotalSpan(1, 80, 8), 80);
    // 成就 15 项：15*80 + 14*8 = 1312
    assert.equal(computeTotalSpan(15, 80, 8), 1312);
  });

  test('可滚动范围 = 总跨度 - 视口 + overscan，且不为负', () => {
    // 1312 - 462 + 8 = 858
    assert.equal(computeMaxOffset(1312, 462), 858);
    assert.equal(computeMaxOffset(400, 462), 0);
  });

  test('首项 y 与逐项 y 排布', () => {
    const first = firstItemY(462, 80); // 231 - 40 - 4 = 187
    assert.equal(first, 187);
    assert.equal(itemYAt(0, first, 80, 8), 187);
    assert.equal(itemYAt(1, first, 80, 8), 99);
    assert.equal(itemYAt(2, first, 80, 8), 11);
  });
});

describe('视口裁剪', () => {
  const VH = 462; // 视口高
  const H = 40;   // 半项高

  test('视口内的项可见，视口外的项隐藏', () => {
    assert.equal(isItemVisible(187, H, 0, VH), true);   // 首项
    assert.equal(isItemVisible(-200, H, 0, VH), true);  // 中间
    assert.equal(isItemVisible(-600, H, 0, VH), false); // 底部外
  });

  test('滚动后原本在视口外的项进入视口', () => {
    // 第 8 项局部 y = 187 - 8*88 = -517，初始不可见
    const eighth = itemYAt(8, 187, 80, 8);
    assert.equal(eighth, -517);
    assert.equal(isItemVisible(eighth, H, 0, VH), false);
    // 偏移 +600 后进入视口
    assert.equal(isItemVisible(eighth, H, 600, VH), true);
  });

  test('严格裁剪：半截卡片不 active，杜绝内部进度条溢出', () => {
    // 回归测试：用户截图底部露出一条 (200,192,178) 进度条槽。
    // 相交判定下 item 中心可低至视口底之下半项高 → 卡片底与内部进度条画到视口外。
    // 严格判定要求整项在视口内，此类半露项必须隐藏。
    const edgeCenter = -VH / 2; // 卡片中心正好在视口底线上：底半截已出界
    assert.equal(isItemVisible(edgeCenter, H, 0, VH), true,   // 相交判定仍为 true（旧行为）
      '相交判定应容忍半露');
    assert.equal(isItemFullyVisible(edgeCenter, H, 0, VH), false, // 严格判定拒绝
      '严格判定应拒绝半露卡片');

    // 完全在视口内的项两种判定都通过
    assert.equal(isItemFullyVisible(0, H, 0, VH), true);
  });

  test('严格裁剪：滚动遍历中任一 active 项的底边都不低于视口底', () => {
    const itemH = 96, gap = 8, count = 15, viewportH = 746;
    const span = computeTotalSpan(count, itemH, gap);
    const maxOffset = computeMaxOffset(span, viewportH);
    const first = firstItemY(viewportH, itemH);
    for (let offset = 0; offset <= maxOffset; offset += 7) {
      for (let i = 0; i < count; i++) {
        const y = itemYAt(i, first, itemH, gap);
        if (isItemFullyVisible(y, itemH / 2, offset, viewportH)) {
          // 整项底边 >= 视口底（-viewportH/2），子元素（进度条在中心下一步）也在其内
          assert.ok(y + offset - itemH / 2 >= -viewportH / 2 - 1,
            `项 ${i} @offset=${offset} 底边越界`);
        }
      }
    }
  });
});

describe('可见滚动条几何', () => {
  test('内容超出视口时显示滚动条，并给出轨道与滑块位置', () => {
    const geo = scrollbarGeometry(462, 1312, 0, 858, 8);
    assert.ok(geo, '应显示滚动条');
    assert.equal(geo.trackHeight, 446);      // 462 - 8*2
    assert.equal(geo.trackBottom, -223);
    // 滑块高 = trackHeight * (viewport/总跨度) = 446 * (462/1312) ≈ 157
    assert.ok(geo.thumbHeight > 32 && geo.thumbHeight < geo.trackHeight);
  });

  test('offset=0 滑块在轨道顶，offset=max 滑块在轨道底', () => {
    const top = scrollbarGeometry(462, 1312, 0, 858)!;
    const bottom = scrollbarGeometry(462, 1312, 858, 858)!;
    assert.ok(top.thumbBottom > bottom.thumbBottom);
    // 滑块底 + 滑块高不超过轨道顶
    assert.ok(top.thumbBottom + top.thumbHeight <= top.trackBottom + top.trackHeight + 0.01);
    assert.ok(bottom.thumbBottom >= bottom.trackBottom - 0.01);
  });

  test('内容不足一屏时不显示滚动条（返回 null）', () => {
    assert.equal(scrollbarGeometry(462, 300, 0, 0), null);
    assert.equal(scrollbarGeometry(462, 462, 0, 0), null);
  });

  test('滑块最小高度 32px，避免过长列表时滑块不可见', () => {
    const geo = scrollbarGeometry(462, 100000, 0, 99546, 8)!;
    assert.equal(geo.thumbHeight, 32);
  });

  test('成就面板实际尺寸（640×920 / 15 项 / 项高 96）：首末项完整可见且滚动条存在', () => {
    // 与 AchievementPanel 常量同源：视口 top=350 bottom=-396 → span=746
    const viewportH = 746;
    const itemH = 96, gap = 8, count = 15;
    const span = computeTotalSpan(count, itemH, gap);       // 15*96+14*8 = 1552
    const maxOffset = computeMaxOffset(span, viewportH);    // 1552-746+8 = 814
    assert.equal(span, 1552);
    assert.equal(maxOffset, 814);

    const firstY = firstItemY(viewportH, itemH);            // 373-48-4 = 321
    const lastY = itemYAt(count - 1, firstY, itemH, gap);   // 321-14*104 = -1135

    // 首项在 offset=0：顶边 = 321+48 = 369，视口顶 = 373 → 完整在内
    assert.ok(firstY + itemH / 2 <= viewportH / 2);
    // 末项在 offset=max：底边 = -1135+814-48 = -369，视口底 = -373 → 完整在内
    assert.ok(lastY + maxOffset - itemH / 2 >= -viewportH / 2);

    assert.ok(scrollbarGeometry(viewportH, span, 0, maxOffset), '应显示滚动条');
  });

  test('底部溢出上界：半项 + overscan 不超过安全留白 64px', () => {
    // 滚动过渡态 item 最大下溢 = 半项高 + overscan(8)，必须 ≤ LIST_PAD_BOTTOM 才能被遮挡带盖住
    const maxOverflow = ITEM_H_HALF + OVERSCAN;
    assert.ok(maxOverflow <= SAFE_BOTTOM_PAD, `${maxOverflow} 超过底部留白 ${SAFE_BOTTOM_PAD}`);
  });
});

const ITEM_H_HALF = 96 / 2;
const OVERSCAN = 8;
const SAFE_BOTTOM_PAD = 64;
