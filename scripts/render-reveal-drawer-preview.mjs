/**
 * RevealDrawer 渲染预览 — 用记录型 mock 画布把 drawKitten 输出转成 SVG，
 * 再用 qlmanage 转 PNG 目检「小猫是否一眼可辨」。不依赖 Cocos。
 * 用法：node scripts/render-reveal-drawer-preview.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawKitten } from '../assets/scripts/cocos/scene/RevealDrawer.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'outputs/reveal-preview');
mkdirSync(OUT, { recursive: true });

const SIZE = 600;

/** 记录型 mock：把 drawKitten 的画布调用翻译成 SVG 片段 */
function createRecorder() {
  const elements = [];
  const state = { fill: 'rgba(0,0,0,1)', stroke: 'rgba(0,0,0,1)', lineWidth: 1 };
  let d = [];
  const toCss = (c) => `rgba(${c.r},${c.g},${c.b},${(c.a / 255).toFixed(3)})`;
  const mapPt = (x, y) => [x + SIZE / 2, SIZE / 2 - y]; // Cocos 局部 → SVG
  return {
    set fillColor(v) { state.fill = toCss(v); },
    get fillColor() { return {}; },
    set strokeColor(v) { state.stroke = toCss(v); },
    get strokeColor() { return {}; },
    set lineWidth(v) { state.lineWidth = v; },
    get lineWidth() { return 1; },
    moveTo(x, y) { const [sx, sy] = mapPt(x, y); d.push(`M ${sx.toFixed(2)} ${sy.toFixed(2)}`); },
    lineTo(x, y) { const [sx, sy] = mapPt(x, y); d.push(`L ${sx.toFixed(2)} ${sy.toFixed(2)}`); },
    quadraticCurveTo(cx, cy, x, y) {
      const [scx, scy] = mapPt(cx, cy); const [sx, sy] = mapPt(x, y);
      d.push(`Q ${scx.toFixed(2)} ${scy.toFixed(2)} ${sx.toFixed(2)} ${sy.toFixed(2)}`);
    },
    close() { d.push('Z'); },
    fill() { elements.push(`<path d="${d.join(' ')}" fill="${state.fill}"/>`); d = []; },
    stroke() {
      elements.push(`<path d="${d.join(' ')}" fill="none" stroke="${state.stroke}" stroke-width="${state.lineWidth.toFixed(2)}" stroke-linecap="round"/>`);
      d = [];
    },
    ellipse(x, y, rx, ry) {
      const [sx, sy] = mapPt(x, y);
      elements.push(`<ellipse cx="${sx.toFixed(2)}" cy="${sy.toFixed(2)}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" fill="${state.fill}"/>`);
    },
    toSvg() {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <rect x="0" y="0" width="${SIZE}" height="${SIZE}" fill="#F6F2E8"/>
  ${elements.join('\n  ')}
</svg>`;
    },
  };
}

// 三个显影阶段的透明度各出一帧（阶段 0/1/3）
const stages = [
  { stage: 0, alpha: 0.55 },
  { stage: 1, alpha: 0.78 },
  { stage: 3, alpha: 1.0 },
];
for (const { stage, alpha } of stages) {
  const rec = createRecorder();
  drawKitten(rec, SIZE, alpha, 1.0);
  writeFileSync(join(OUT, `reveal-kitten-stage${stage}.svg`), rec.toSvg(), 'utf8');
}

console.log('generated:', stages.map((s) => `reveal-kitten-stage${s.stage}.svg`).join(', '));
