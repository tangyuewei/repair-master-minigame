import { describe, it } from 'node:test';
import assert from 'node:assert';
import { drawKitten, drawRevealArt, type RevealCanvas, type RevealRgba } from '../assets/scripts/cocos/scene/RevealDrawer.ts';

/** 记录型 mock 画布 — 统计绘制调用并记录颜色赋值历史 */
function createMockCanvas() {
  const calls: string[] = [];
  const fillHistory: RevealRgba[] = [];
  const strokeHistory: RevealRgba[] = [];
  let pendingFill: RevealRgba = { r: 0, g: 0, b: 0, a: 0 };
  let pendingStroke: RevealRgba = { r: 0, g: 0, b: 0, a: 0 };
  const canvas: RevealCanvas = {
    set fillColor(v: RevealRgba) { pendingFill = v; fillHistory.push(v); },
    get fillColor(): RevealRgba { return pendingFill; },
    set strokeColor(v: RevealRgba) { pendingStroke = v; strokeHistory.push(v); },
    get strokeColor(): RevealRgba { return pendingStroke; },
    lineWidth: 1,
    moveTo: () => calls.push('moveTo'),
    lineTo: () => calls.push('lineTo'),
    quadraticCurveTo: () => calls.push('quad'),
    close: () => calls.push('close'),
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    ellipse: () => calls.push('ellipse'),
  };
  return { canvas, calls, fillHistory, strokeHistory };
}

describe('RevealDrawer — 小猫涂鸦（纸面原型移植）', () => {
  it('drawKitten 产出完整部件：身体/头/双耳/双眼/胡须/腮红', () => {
    const { canvas, calls } = createMockCanvas();
    drawKitten(canvas, 600, 1.0, 1.0);

    // 身体 + 头 + 腮红×2 = 4 次椭圆
    assert.equal(calls.filter((c) => c === 'ellipse').length, 4);
    // 双耳 + 耳内×2 + 鼻子 = 5 个三角（close 之后 fill）
    assert.ok(calls.filter((c) => c === 'close').length >= 5);
    // 月牙眼×2 + 尾巴 + 嘴×2 + 前爪 = 6 段曲线
    assert.equal(calls.filter((c) => c === 'quad').length, 6);
    // 胡须 4 根线 + 鼻线
    assert.ok(calls.filter((c) => c === 'lineTo').length >= 5);
    assert.ok(calls.filter((c) => c === 'fill').length >= 8);
    assert.ok(calls.filter((c) => c === 'stroke').length >= 8);
  });

  it('alpha 乘进颜色通道（分层显影淡显）', () => {
    const a = createMockCanvas();
    drawKitten(a.canvas, 600, 1.0, 1.0);
    // 首个填充色 = 身体（CAT_FILL a=255）
    const fullAlpha = a.fillHistory[0].a;

    const b = createMockCanvas();
    drawKitten(b.canvas, 600, 0.5, 1.0);
    const halfAlpha = b.fillHistory[0].a;

    assert.equal(fullAlpha, 255);
    assert.ok(Math.abs(halfAlpha - 128) <= 2, `alpha 0.5 应约为 128，实际 ${halfAlpha}`);
  });

  it('brightness 缩放 RGB 且不越界', () => {
    const { canvas, fillHistory } = createMockCanvas();
    drawKitten(canvas, 600, 1.0, 0.7);
    const fill = fillHistory[0]; // 身体色 (74,90,99)
    assert.equal(fill.r, Math.round(74 * 0.7));
    assert.equal(fill.g, Math.round(90 * 0.7));
    assert.equal(fill.b, Math.round(99 * 0.7));
  });

  it('boardSize 缩放几何（非 600 画板不抛错且调用数一致）', () => {
    const a = createMockCanvas();
    drawKitten(a.canvas, 600, 1.0, 1.0);
    const b = createMockCanvas();
    drawKitten(b.canvas, 300, 1.0, 1.0);
    assert.equal(a.calls.length, b.calls.length);
  });

  it('drawRevealArt 按 id 路由（kitten）', () => {
    const { canvas, calls } = createMockCanvas();
    drawRevealArt(canvas, 600, 'kitten', 1.0, 1.0);
    assert.ok(calls.length > 0);
  });
});
