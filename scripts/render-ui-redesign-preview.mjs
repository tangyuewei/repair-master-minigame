/**
 * 布局验证脚本：渲染本次 UI 重设计的三处改动为 SVG，供人工核对。
 *  1) 首页四个功能按钮的实心底配色 + 白字对比度
 *  2) 商店弹窗的分类图标 Tab 布局 + 滚动列表视口
 *  3) 成就弹窗滚动条几何（顶/中/底三个状态）
 * 含越界断言，出现越界直接抛错。仅开发期使用，不参与打包。
 * 用法：node scripts/render-ui-redesign-preview.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../.preview');
mkdirSync(OUT_DIR, { recursive: true });

// 与 DesignTokens 一致的色板
const C = {
  page: '#F6F8F4', card: '#FFFFFF',
  brandDark: '#12563F', accentDark: '#B8761E', special: '#7E5FBE', info: '#3A7ABE',
  text: '#20302A', textSec: '#5C6B63', muted: '#8A9B91', white: '#FFFFFF',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const W = 720, H = 1280;
const sx = (x) => x + W / 2;
const sy = (y) => H / 2 - y;
const problems = [];
const assertIn = (name, x, y, w, h) => {
  if (x < 0 || y < 0 || x + w > W || y + h > H) problems.push(`${name} 越界: [${x},${y},${w},${h}]`);
};

// ── 1) 首页功能按钮 ──
const funcBtns = [
  { text: '设置', color: C.brandDark },
  { text: '签到', color: C.accentDark },
  { text: '成就', color: C.special },
  { text: '图鉴', color: C.info },
];
const funcBtnY = H / 2 - 161; // 479
let home = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
home += `<rect width="${W}" height="${H}" fill="${C.page}"/>`;
home += `<rect x="0" y="0" width="${W}" height="100" fill="${C.brandDark}"/>`;
home += `<text x="${W / 2}" y="60" fill="${C.white}" font-size="34" text-anchor="middle" font-family="sans-serif">万能修复大师</text>`;
funcBtns.forEach((b, i) => {
  const x = -240 + i * 160;
  const left = sx(x - 78), top = sy(funcBtnY + 38);
  assertIn(`功能按钮_${b.text}`, left, top, 156, 76);
  home += `<rect x="${left}" y="${top}" width="156" height="76" rx="14" fill="${b.color}"/>`;
  home += `<rect x="${sx(x - 70)}" y="${sy(funcBtnY + 29)}" width="140" height="4" rx="2" fill="${C.white}" opacity="0.44"/>`;
  home += `<circle cx="${sx(x)}" cy="${sy(funcBtnY + 12)}" r="12" fill="none" stroke="${C.white}" stroke-width="2.2"/>`;
  home += `<text x="${sx(x)}" y="${sy(funcBtnY - 23) + 8}" fill="${C.white}" font-size="22" text-anchor="middle" font-family="sans-serif">${b.text}</text>`;
});
home += `</svg>`;
writeFileSync(resolve(OUT_DIR, 'ui-redesign-home.svg'), home);

// ── 2) 商店弹窗 ──
const PANEL_W = 640, PANEL_H = 920;
const TAB_Y = 296, TAB_W = 128, TAB_GAP = 16, TAB_H = 76;
const LIST_W = 560, LIST_H = 512, LIST_Y = -4, TRACK_X = 292;
let shop = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
shop += `<rect width="${W}" height="${H}" fill="#28231A" opacity="0.6"/>`;
const panelX = sx(-PANEL_W / 2), panelY = sy(PANEL_H / 2);
assertIn('商店面板', panelX, panelY, PANEL_W, PANEL_H);
shop += `<rect x="${panelX}" y="${panelY}" width="${PANEL_W}" height="${PANEL_H}" rx="18" fill="#F0E9D8"/>`;
shop += `<text x="${W / 2}" y="${sy(420) + 12}" fill="${C.text}" font-size="34" text-anchor="middle" font-family="sans-serif">商店</text>`;
shop += `<rect x="${sx(-280)}" y="${sy(337)}" width="560" height="2" fill="${C.brandDark}" opacity="0.2"/>`;
const tabs = [
  { t: '消耗道具', c: C.info }, { t: '永久升级', c: C.special },
  { t: '礼包', c: C.accentDark }, { t: '特殊道具', c: '#E4785F' },
];
tabs.forEach((tab, i) => {
  const selected = i === 0;
  const x = -((tabs.length - 1) * (TAB_W + TAB_GAP)) / 2 + i * (TAB_W + TAB_GAP);
  const left = sx(x - TAB_W / 2), top = sy(TAB_Y + TAB_H / 2);
  assertIn(`商店Tab_${tab.t}`, left, top, TAB_W, TAB_H);
  shop += `<rect x="${left}" y="${top}" width="${TAB_W}" height="${TAB_H}" rx="14" fill="${selected ? tab.c : C.muted}" opacity="${selected ? 1 : 0.16}"/>`;
  if (selected) shop += `<rect x="${sx(x - TAB_W / 2 + 10)}" y="${sy(TAB_Y + TAB_H / 2 - 12)}" width="${TAB_W - 20}" height="4" rx="2" fill="${C.white}" opacity="0.44"/>`;
  shop += `<circle cx="${sx(x)}" cy="${sy(TAB_Y + 12)}" r="9" fill="none" stroke="${selected ? C.white : C.textSec}" stroke-width="2"/>`;
  shop += `<text x="${sx(x)}" y="${sy(TAB_Y - 20) + 6}" fill="${selected ? C.white : C.textSec}" font-size="18" text-anchor="middle" font-family="sans-serif">${tab.t}</text>`;
});
// 列表视口
const vLeft = sx(-LIST_W / 2), vTop = sy(LIST_Y + LIST_H / 2);
assertIn('商店列表视口', vLeft, vTop, LIST_W, LIST_H);
shop += `<rect x="${vLeft}" y="${vTop}" width="${LIST_W}" height="${LIST_H}" fill="none" stroke="${C.muted}" stroke-dasharray="4" opacity="0.5"/>`;
// 4 行商品
const firstY = LIST_H / 2 - 100 / 2 - 4;
for (let k = 0; k < 4; k++) {
  const ry = firstY - k * 112;
  shop += `<rect x="${sx(-280)}" y="${sy(LIST_Y + ry + 50)}" width="560" height="100" rx="14" fill="${C.white}" opacity="0.86" stroke="${C.brandDark}" stroke-opacity="0.2"/>`;
  shop += `<text x="${sx(-240)}" y="${sy(LIST_Y + ry) + 6}" fill="${C.text}" font-size="20" font-family="sans-serif">商品 ${k + 1}</text>`;
}
// 滚动条（示意：内容 6 项超出视口）
shop += `<rect x="${sx(TRACK_X - 3)}" y="${sy(LIST_Y + LIST_H / 2 - 8)}" width="6" height="${LIST_H - 16}" rx="3" fill="${C.text}" opacity="0.14"/>`;
shop += `<rect x="${sx(TRACK_X - 4)}" y="${sy(LIST_Y + LIST_H / 2 - 8 - 160)}" width="8" height="160" rx="4" fill="${C.brandDark}"/>`;
shop += `<text x="${sx(TRACK_X + 12)}" y="${sy(LIST_Y) + 4}" fill="${C.textSec}" font-size="14" font-family="sans-serif">滚动条</text>`;
shop += `<rect x="${sx(-100)}" y="${sy(-360 + 26)}" width="200" height="52" rx="26" fill="${C.textSec}"/>`;
shop += `<text x="${W / 2}" y="${sy(-360) + 8}" fill="${C.text}" font-size="22" text-anchor="middle" font-family="sans-serif">关闭</text>`;
shop += `</svg>`;
writeFileSync(resolve(OUT_DIR, 'ui-redesign-shop.svg'), shop);

// ── 3) 成就滚动条几何 ──
function scrollbar(viewportH, totalSpan, overscan = 8, pad = 8) {
  const max = Math.max(0, totalSpan - viewportH + overscan);
  const trackH = viewportH - pad * 2;
  const trackBottom = -trackH / 2;
  const ratio = Math.min(1, viewportH / totalSpan);
  const thumbH = Math.max(32, trackH * ratio);
  const travel = trackH - thumbH;
  return { max, trackH, trackBottom, thumbH, at: (o) => trackBottom + travel * (1 - o / max) };
}
const vpTop = 350, vpBottom = -396, vpSpan = vpTop - vpBottom; // 面板 640×920，头部 110
const total = 15 * 96 + 14 * 8; // ITEM_H=96
const sb = scrollbar(vpSpan, total);
let ach = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="640" viewBox="0 0 560 640">`;
ach += `<text x="280" y="30" fill="${C.text}" font-size="20" text-anchor="middle" font-family="sans-serif">成就滚动条（视口高 ${vpSpan}px / 内容 ${total}px）</text>`;
[0, 0.5, 1].forEach((ratio, i) => {
  const centerX = 120 + i * 170;
  const trackH = sb.trackH;
  ach += `<text x="${centerX}" y="62" fill="${C.textSec}" font-size="14" text-anchor="middle" font-family="sans-serif">${ratio === 0 ? '顶部' : ratio === 0.5 ? '中间' : '底部'}</text>`;
  ach += `<rect x="${centerX - 3}" y="80" width="6" height="${trackH}" rx="3" fill="${C.text}" opacity="0.14"/>`;
  // sb.at() 返回的是 Cocos 坐标里的滑块底边（y 向上），转 SVG 需翻转：
  // 轨道中心在 SVG y=80+trackH/2；滑块 Cocos 底 → SVG 顶 = 中心 - (底 + 滑块高)
  const thumbCocosBottom = sb.at(ratio * sb.max);
  const trackCenterSvgY = 80 + trackH / 2;
  const thumbSvgTop = trackCenterSvgY - (thumbCocosBottom + sb.thumbH);
  ach += `<rect x="${centerX - 4}" y="${thumbSvgTop}" width="8" height="${sb.thumbH}" rx="4" fill="${C.brandDark}"/>`;
});
ach += `</svg>`;
writeFileSync(resolve(OUT_DIR, 'ui-redesign-achievement-scrollbar.svg'), ach);

// ── 4) 成就面板完整示意（与商店同为 640×920）+ 裁剪层级 ──
const CMP_W = 640, CMP_H = 920;
const HEADER_H = 110;
const ACH_TOP = CMP_H / 2 - HEADER_H;   // 350
const ACH_BOTTOM = -CMP_H / 2 + 64;     // -396
const CMP_LIST_W = CMP_W - 44 * 2;      // 552
let achPanel = `<svg xmlns="http://www.w3.org/2000/svg" width="${CMP_W}" height="${CMP_H}" viewBox="0 0 ${CMP_W} ${CMP_H}">`;
const px = (x) => x + CMP_W / 2;
const py = (y) => CMP_H / 2 - y;
achPanel += `<rect x="${px(-CMP_W / 2)}" y="${py(CMP_H / 2)}" width="${CMP_W}" height="${CMP_H}" rx="20" fill="#F4EFE3" stroke="${C.brandDark}" stroke-opacity="0.35" stroke-width="2"/>`;
// 头部
achPanel += `<rect x="${px(-CMP_W / 2)}" y="${py(CMP_H / 2)}" width="${CMP_W}" height="${HEADER_H}" fill="${C.brandDark}"/>`;
achPanel += `<text x="${px(0)}" y="${py(CMP_H / 2 - 45) + 10}" fill="${C.white}" font-size="30" text-anchor="middle" font-family="sans-serif">🏆 成就</text>`;
achPanel += `<text x="${px(0)}" y="${py(CMP_H / 2 - 85) + 6}" fill="#86EFAC" font-size="20" text-anchor="middle" font-family="sans-serif">已解锁 3/15</text>`;
// 视口边界（虚线）
achPanel += `<rect x="${px(-CMP_LIST_W / 2)}" y="${py(ACH_TOP)}" width="${CMP_LIST_W}" height="${ACH_TOP - ACH_BOTTOM}" fill="none" stroke="${C.special}" stroke-width="2" stroke-dasharray="6"/>`;
// 若干列表项
for (let i = 0; i < 8; i++) {
  const iy = ACH_TOP - 48 - i * 104;
  if (iy + 48 < ACH_BOTTOM) break;
  achPanel += `<rect x="${px(-CMP_LIST_W / 2)}" y="${py(iy + 48)}" width="${CMP_LIST_W}" height="96" rx="12" fill="${C.white}" opacity="0.9" stroke="${C.brandDark}" stroke-opacity="0.18"/>`;
}
// 底部遮挡带：视口底(-396) 到面板底(-460)，64px，盖住半项溢出
const shadeH = CMP_H / 2 + ACH_BOTTOM; // 64
achPanel += `<rect x="${px(-CMP_LIST_W / 2)}" y="${py(-CMP_H / 2 + shadeH)}" width="${CMP_LIST_W}" height="${shadeH}" fill="#E9EEE8"/>`;
// 滚动条
const trackX = CMP_LIST_W / 2 + 16;
achPanel += `<rect x="${px(trackX - 3)}" y="${py(ACH_TOP - 8)}" width="6" height="${ACH_TOP - ACH_BOTTOM - 16}" rx="3" fill="${C.text}" opacity="0.14"/>`;
achPanel += `<rect x="${px(trackX - 4)}" y="${py(ACH_TOP - 8 - (ACH_TOP - ACH_BOTTOM - 16) * 0.6)}" width="8" height="${(ACH_TOP - ACH_BOTTOM - 16) * 0.6}" rx="4" fill="${C.brandDark}"/>`;
achPanel += `</svg>`;
writeFileSync(resolve(OUT_DIR, 'ui-redesign-achievement-panel.svg'), achPanel);

if (problems.length) {
  console.error('布局越界检查失败:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('✓ 布局越界检查通过');
console.log('已生成:');
console.log('  ' + resolve(OUT_DIR, 'ui-redesign-home.svg'));
console.log('  ' + resolve(OUT_DIR, 'ui-redesign-shop.svg'));
console.log('  ' + resolve(OUT_DIR, 'ui-redesign-achievement-scrollbar.svg'));
console.log('  ' + resolve(OUT_DIR, 'ui-redesign-achievement-panel.svg'));
