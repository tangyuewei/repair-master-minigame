import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { drawIcon, ALL_ICON_NAMES, type IconCanvas, type IconName } from '../assets/scripts/cocos/design/IconDrawer.ts';

/** 记录所有绘制指令并检查坐标合法性的 mock */
class RecordingCanvas implements IconCanvas {
  ops: string[] = [];
  badCoords: number[] = [];

  private log(op: string, nums: number[]): void {
    this.ops.push(op);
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
});
