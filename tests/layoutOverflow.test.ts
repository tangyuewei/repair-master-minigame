import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

import {
  LAYOUT_MARGIN, MIN_GAP, PANEL_BOTTOM, STATS_BOTTOM,
  REWARD_SLOTS, BTN_SLOTS, boxOf, violatesInvariant, checkButtonDeck, estimateTextWidth,
} from '../assets/scripts/cocos/ui/layoutMath.ts';

// 必须在导入依赖 cc 的模块前注册解析钩子（静态 import 会被提前链接，故用动态 import）。
const shimUrl = new URL('./helpers/cc-shim.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cc') return { url: shimUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const ui = await import('../assets/scripts/cocos/ui/uiPrimitives.ts');
const { Node, Color, UITransform, Overflow, HorizontalTextAlignment, VerticalTextAlignment } =
  await import('cc') as typeof import('cc');

/**
 * 布局溢出统一防护的防复发测试（ui-page-spec §7.6）。
 *
 * 真正的"数字与规则"锁在纯函数层 layoutMath.ts（零 cc 依赖）；
 * createLabel / splitUnlockText 的契约用最小 cc shim 做集成冒烟。
 * ResultView 含 TS 参数属性，Node 的 strip-only 模式无法直接导入，
 * 故结算页只测其槽位单一真源，不做 DOM 级测试。
 */

describe('结算页固定槽位不变式（纯数据层）', () => {
  test('槽位快照：常量被改动即失败', () => {
    assert.deepEqual(REWARD_SLOTS, { coin: -194, unlock: -236 });
    assert.deepEqual(BTN_SLOTS, { ad: -296, dual: -368, nav: -440, retry: -512 });
    assert.equal(LAYOUT_MARGIN, 16);
    assert.equal(MIN_GAP, 8);
    assert.equal(PANEL_BOTTOM, -560);
    assert.equal(STATS_BOTTOM, -165);
  });

  test('满槽最坏路径：底边 -544 / 顶边 -264，不越面板不压统计', () => {
    const worst = checkButtonDeck({ ad: true, retry: true });
    assert.equal(worst.ok, true);
    assert.equal(worst.bottom, -544);
    assert.equal(worst.top, -264);
    assert.ok(worst.bottom >= PANEL_BOTTOM + LAYOUT_MARGIN, '底边不越面板底 + margin');
    assert.ok(worst.top <= STATS_BOTTOM - LAYOUT_MARGIN, '顶边不压统计区 - margin');
    assert.ok(worst.minEdgeGap >= MIN_GAP, '相邻行间距 >= 8');
  });

  test('4 种广告/再来一次缺席组合：只留空槽、不重排', () => {
    for (const ad of [false, true]) {
      for (const retry of [false, true]) {
        const deck = checkButtonDeck({ ad, retry });
        assert.equal(deck.ok, true, `ad=${ad} retry=${retry} 仍满足不变式`);
        assert.equal(deck.bottom, -544, '缺席不改变固定槽位底边');
        assert.equal(deck.top, -264, '缺席不改变固定槽位顶边');
      }
    }
  });

  test('I1 边界语义：恰好贴边不算越界，越 1px 才算', () => {
    const panel = { left: -320, right: 320, bottom: PANEL_BOTTOM, top: 520 };
    assert.equal(violatesInvariant(boxOf(0, BTN_SLOTS.retry, 360, 64), panel, LAYOUT_MARGIN), false);
    assert.equal(violatesInvariant(boxOf(0, BTN_SLOTS.retry - 1, 360, 64), panel, LAYOUT_MARGIN), true);
  });

  test('P2 解锁合并文案估算宽度不超过 400', () => {
    assert.ok(estimateTextWidth('解锁图鉴「14字」 · 工具皮肤', 26) <= 400);
  });
});

describe('createLabel / splitUnlockText 契约（cc shim 冒烟）', () => {
  test('createLabel 默认 SHRINK + 400×(fontSize+10)，options 可覆盖', () => {
    const parent = new Node('Root');
    const color = new Color();

    const label = ui.createLabel(parent, 'Default', 'x', 26, color);
    assert.equal(label.overflow, Overflow.SHRINK, '默认非 NONE');
    assert.equal(label.horizontalAlign, HorizontalTextAlignment.CENTER);
    assert.equal(label.verticalAlign, VerticalTextAlignment.CENTER);
    const ut = label.node.getComponent(UITransform) as InstanceType<typeof UITransform>;
    assert.equal(ut.contentSize.width, 400);
    assert.equal(ut.contentSize.height, 36);

    // 第 6 参可选：显式值覆盖默认，兼容存量 5 参调用
    const custom = ui.createLabel(parent, 'Custom', 'x', 26, color, {
      width: 220,
      height: 56,
      overflow: Overflow.NONE,
      hAlign: HorizontalTextAlignment.LEFT,
      vAlign: VerticalTextAlignment.TOP,
    });
    assert.equal(custom.overflow, Overflow.NONE);
    assert.equal(custom.horizontalAlign, HorizontalTextAlignment.LEFT);
    assert.equal(custom.verticalAlign, VerticalTextAlignment.TOP);
    const customUt = custom.node.getComponent(UITransform) as InstanceType<typeof UITransform>;
    assert.equal(customUt.contentSize.width, 220);
    assert.equal(customUt.contentSize.height, 56);
  });

  test('splitUnlockText 限 4 行：超出截断并加省略号，未超出保持原样', () => {
    const long = Array.from({ length: 10 }, (_, i) => `第${i + 1}个解锁条件`).join('、');
    const capped = ui.splitUnlockText(long, 4);
    assert.ok(capped.length <= 4, '最多 4 行');
    assert.ok(capped[capped.length - 1].endsWith('…'), '末行带省略号');

    const short = ui.splitUnlockText('前置关卡,星级 3★', 4);
    assert.equal(short.length, 1);
    assert.ok(!short[0].endsWith('…'), '未超出行数不加省略号');
  });
});
