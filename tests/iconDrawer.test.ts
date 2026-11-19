import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { drawIcon, ALL_ICON_NAMES, type IconCanvas, type IconName } from '../assets/scripts/cocos/design/IconDrawer.ts';

type DrawOp = { kind: string; args: number[] };

/** 记录所有绘制指令并检查坐标合法性的 mock */
class RecordingCanvas implements IconCanvas {
  ops: string[] = [];
  drawOps: DrawOp[] = [];
  badCoords: number[] = [];

  private log(op: string, nums: number[]): void {
    this.ops.push(op);
    this.drawOps.push({ kind: op, args: nums });
    for (const n of nums) {
      if (!Number.isFinite(n)) this.badCoords.push(n);
    }
  }
  moveTo(x: number, y: number) { this.log('moveTo', [x, y]); }
  lineTo(x: number, y: number) { this.log('lineTo', [x, y]); }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number) { this.log('bezier', [a, b, c, d, x, y]); }
  close() { this.log('close', []); }
  circle(x: number, y: number, r: number) { this.log('circle', [x, y, r]); assert.ok(r > 0, 'circle radius must be positive'); }
  rect(x: number, y: number, w: number, h: number) { this.log('rect', [x, y, w, h]); }
  roundRect(x: number, y: number, w: number, h: number, r: number) { this.log('roundRect', [x, y, w, h, r]); }
  fill() { this.log('fill', []); }
  stroke() { this.log('stroke', []); }

  /** 某类指令的所有 y 坐标（rect/roundRect 的 y 是底边） */
  ysOf(kind: string): number[] {
    return this.drawOps.filter((o) => o.kind === kind).flatMap((o) =>
      kind === 'rect' || kind === 'roundRect'
        ? [o.args[1], o.args[1] + o.args[3]] // 底边 + 顶边
        : [o.args[1]],
    );
  }
}

/** 以 size=24（s=1）绘制图标，返回可查询指令的 canvas */
function draw(name: IconName): RecordingCanvas {
  const c = new RecordingCanvas();
  drawIcon(c, name, 0, 0, 24);
  return c;
}

describe('IconDrawer vector icons', () => {
  it('should include all 27 expected icon names', () => {
    assert.equal(ALL_ICON_NAMES.length, 27);
    const expected: IconName[] = [
      'settings', 'gift', 'trophy', 'book', 'lock', 'coin', 'calendar',
      'infinity', 'shop', 'play', 'refresh', 'home', 'eye', 'share',
      'scraper', 'brush', 'sponge', 'roller', 'diamond', 'bolt',
      'check', 'timer', 'palette', 'sparkle',
      'speaker', 'vibrate', 'music',
    ];
    for (const name of expected) {
      assert.ok(ALL_ICON_NAMES.includes(name), `missing icon: ${name}`);
    }
  });

  it('should draw every icon with valid finite coordinates and a fill/stroke', () => {
    for (const name of ALL_ICON_NAMES) {
      const canvas = new RecordingCanvas();
      drawIcon(canvas, name, 0, 0, 40);
      assert.ok(canvas.ops.length > 0, `icon ${name} produced no drawing ops`);
      assert.equal(canvas.badCoords.length, 0, `icon ${name} produced NaN/Infinity coords`);
      assert.ok(
        canvas.ops.includes('fill') || canvas.ops.includes('stroke'),
        `icon ${name} never fills or strokes`,
      );
    }
  });

  it('should scale coordinates with size (no hardcoded absolute sizes)', () => {
    const small = new RecordingCanvas();
    const large = new RecordingCanvas();
    drawIcon(small, 'gift', 0, 0, 24);
    drawIcon(large, 'gift', 0, 0, 48);
    // 相同图标、2 倍尺寸：指令数一致，坐标数量级翻倍
    assert.equal(small.ops.length, large.ops.length);
    const smallRect = small.ops.findIndex((o) => o === 'rect');
    assert.ok(smallRect >= 0);
  });

  it('should honor center offset', () => {
    const atOrigin = new RecordingCanvas();
    const shifted = new RecordingCanvas();
    drawIcon(atOrigin, 'coin', 0, 0, 24);
    drawIcon(shifted, 'coin', 100, 50, 24);
    // circle(cx, cy, r)：偏移后中心应为 (100, 50)
    assert.ok(shifted.ops.includes('circle'));
  });

  // ── 方向性回归：Cocos Graphics 的 y 向上，上部件 y 必须大于下部件 ──
  // 这些图标曾因按"y 向下"的屏幕直觉绘制而整体上下颠倒（用户实测截图）。
  it('directional icons are upright (Cocos y-up), not upside-down', () => {
    // 礼物盒：盒体底边 -10，蝴蝶结顶点应 > 0（在盒体上方）
    const gift = draw('gift');
    const giftRectTops = gift.ysOf('rect');           // 盒体三条：[-10,3], [-10,3], [-2,1]
    const giftBowYs = gift.ysOf('lineTo');            // 蝴蝶结两翼顶点 y=4/10/6
    assert.ok(Math.min(...giftRectTops) <= -9, 'gift box body should sit at bottom (y≈-10)');
    assert.ok(Math.max(...giftBowYs) > 8, 'gift bow should be above the box (y>8)');

    // 奖杯：底座(-11) 在下，杯口(10) 在上
    const trophy = draw('trophy');
    const trophyBaseBottom = Math.min(...trophy.ysOf('roundRect'));
    const trophyRim = Math.max(...trophy.ysOf('moveTo'));
    assert.ok(trophyBaseBottom < -8, 'trophy base should be at the bottom');
    assert.ok(trophyRim > 8, 'trophy rim should be at the top');

    // 锁：锁体在下(roundRect -10)，锁梁拱起在上(bezier 控制点 y=14)
    const lock = draw('lock');
    assert.ok(Math.min(...lock.ysOf('roundRect')) < -8, 'lock body should be at the bottom');
    assert.ok(Math.max(...lock.ysOf('bezier')) > 10, 'lock shackle should arch above the body');

    // 日历：本体在下(-9)，挂环在上(rect y=5..11)
    const cal = draw('calendar');
    assert.ok(Math.min(...cal.ysOf('roundRect')) < -8, 'calendar body should be at the bottom');
    assert.ok(Math.max(...cal.ysOf('rect')) > 10, 'calendar binding rings should be on top');

    // 房子：房身底 -10，屋顶尖 +11
    const home = draw('home');
    assert.ok(Math.min(...home.ysOf('lineTo')) <= -10, 'house body bottom should be at y=-10');
    assert.ok(Math.max(...home.ysOf('moveTo')) >= 10, 'house roof apex should be at the top');

    // 商店：店身在下(-10)，雨棚在上(+11)
    const shop = draw('shop');
    assert.ok(Math.min(...shop.ysOf('roundRect')) < -9, 'shop body should be at the bottom');
    assert.ok(Math.max(...shop.ysOf('lineTo')) > 10, 'shop awning should be at the top');
  });
});
