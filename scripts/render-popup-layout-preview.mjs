/**
 * 每日挑战弹窗字体重叠修复 —— 垂直排布预览（before/after）。
 * 几何与运行时 layoutMath.dailyChallengeRows 一致（y 向上 → SVG y 向下翻转）。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '.preview');
mkdirSync(OUT_DIR, { recursive: true });

const C = {
  text: '#2E2A22', muted: '#8A8272', gold: '#B47814', danger: '#C0392B',
  panel: '#F4EFE3', white: '#FFFFFF', brand: '#16A081', btn: '#EA580C',
};

const PANEL_W = 560, PANEL_H = 500;

/** Cocos(中心原点, y 向上) → SVG(左上原点, y 向下) */
function mk(cx, cy) {
  const px = (x) => cx + x + PANEL_W / 2;
  const py = (y) => cy + (PANEL_H / 2 - y);
  return { px, py };
}

function label(g, px, py, x, y, text, size, fill, boxH) {
  // 盒（虚线）+ 文字
  g += `<rect x="${px(x - 160)}" y="${py(y + boxH / 2)}" width="320" height="${boxH}" fill="none" stroke="${C.danger}" stroke-width="1" stroke-dasharray="3" opacity="0.55"/>`;
  g += `<text x="${px(x)}" y="${py(y) + size * 0.36}" fill="${fill}" font-size="${size}" text-anchor="middle" font-family="sans-serif">${text}</text>`;
  return g;
}

function panel(g, px, py, originX, originY, title, rows, broken) {
  g += `<text x="${px(0)}" y="${originY - 14}" fill="${C.text}" font-size="22" text-anchor="middle" font-family="sans-serif">${title}</text>`;
  g += `<rect x="${px(-PANEL_W / 2)}" y="${py(PANEL_H / 2)}" width="${PANEL_W}" height="${PANEL_H}" rx="18" fill="${C.panel}" stroke="#C9BFA6" stroke-width="2"/>`;

  for (const r of rows) {
    if (r.kind === 'btn') {
      const bx = r.x ?? 0;
      g += `<rect x="${px(bx - r.w / 2)}" y="${py(r.y + r.h / 2)}" width="${r.w}" height="${r.h}" rx="${r.h / 2}" fill="${r.fill}"/>`;
      g += `<text x="${px(bx)}" y="${py(r.y) + 9}" fill="${C.white}" font-size="22" text-anchor="middle" font-family="sans-serif">${r.text}</text>`;
    } else {
      g = label(g, px, py, 0, r.y, r.text, r.size, r.fill, r.h);
    }
  }
  if (broken) {
    g += `<text x="${px(0)}" y="${py(PANEL_H / 2 - 228)}" fill="${C.danger}" font-size="17" text-anchor="middle" font-family="sans-serif">↑ 标题与挑战标题盒重叠 18px</text>`;
  }
  return g;
}

// ── 几何：before（原硬编码 y）与 after（dailyChallengeRows） ──
const beforeRows = [
  { kind: 't', y: 210, text: '每日挑战', size: 36, fill: C.text, h: 46 },
  { kind: 't', y: 180, text: '🔥 连击大师', size: 40, fill: C.gold, h: 50 },
  { kind: 't', y: 120, text: '追求最高连击数', size: 28, fill: C.text, h: 38 },
  { kind: 't', y: 70, text: '关卡: 熊孩子的贴纸杰作', size: 24, fill: C.muted, h: 34 },
  { kind: 't', y: 10, text: '奖励: 💰50 + 经验', size: 26, fill: C.gold, h: 36 },
  { kind: 'btn', y: -60, text: '开始挑战', w: 240, h: 56, fill: C.btn },
  { kind: 'btn', y: -180, text: '✕ 关闭', w: 200, h: 50, fill: '#B4AFA5' },
];
const afterRows = [
  { kind: 't', y: 210, text: '每日挑战', size: 36, fill: C.text, h: 46 },
  { kind: 't', y: 150, text: '🔥 连击大师', size: 40, fill: C.gold, h: 50 },
  { kind: 't', y: 94, text: '追求最高连击数', size: 28, fill: C.text, h: 38 },
  { kind: 't', y: 46, text: '关卡: 熊孩子的贴纸杰作', size: 24, fill: C.muted, h: 34 },
  { kind: 't', y: -1, text: '奖励: 💰50 + 经验', size: 26, fill: C.gold, h: 36 },
  { kind: 'btn', y: -59, text: '开始挑战', w: 240, h: 56, fill: C.btn },
  { kind: 'btn', y: -180, text: '✕ 关闭', w: 200, h: 50, fill: '#B4AFA5' },
];

const W = 1240, H = 620;
const L = { px: (x) => 40 + x + PANEL_W / 2, py: (y) => 80 + (PANEL_H / 2 - y) };
const R = { px: (x) => 660 + x + PANEL_W / 2, py: (y) => 80 + (PANEL_H / 2 - y) };

let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
svg += `<rect width="${W}" height="${H}" fill="#EDEAE2"/>`;
svg += `<text x="${W / 2}" y="36" fill="${C.text}" font-size="24" text-anchor="middle" font-family="sans-serif">每日挑战弹窗 — 垂直排布契约修复（红虚线 = 文字盒）</text>`;
svg = panel(svg, L.px, L.py, 40, 80, '修复前：标题与挑战标题重叠', beforeRows, true);
svg = panel(svg, R.px, R.py, 660, 80, '修复后：自标题盒底 -12 堆叠，行距 12', afterRows, false);
svg += `</svg>`;

writeFileSync(resolve(OUT_DIR, 'popup-layout-daily-challenge.svg'), svg);
console.log('generated:');
console.log('  ' + resolve(OUT_DIR, 'popup-layout-daily-challenge.svg'));

// ── 单独输出"修复后"面板（近方形画布，qlmanage 缩略图不裁切） ──
const SW = 640, SH = 620;
const S = { px: (x) => 40 + x + PANEL_W / 2, py: (y) => 60 + (PANEL_H / 2 - y) };
let after = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">`;
after += `<rect width="${SW}" height="${SH}" fill="#EDEAE2"/>`;
after = panel(after, S.px, S.py, 40, 60, '', afterRows, false);
after += `<text x="${SW / 2}" y="${SH - 18}" fill="${C.text}" font-size="20" text-anchor="middle" font-family="sans-serif">修复后：行距 12，标题不再压内容</text>`;
after += `</svg>`;
writeFileSync(resolve(OUT_DIR, 'popup-layout-daily-challenge-fixed.svg'), after);
console.log('  ' + resolve(OUT_DIR, 'popup-layout-daily-challenge-fixed.svg'));
