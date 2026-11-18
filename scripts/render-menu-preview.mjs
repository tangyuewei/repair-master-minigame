/**
 * 布局验证脚本：用真实坐标参数渲染菜单关卡地图为 SVG，检查是否有元素越界或重叠。
 * 仅用于开发期人工核对，不参与运行时与打包。
 * 用法：node scripts/render-menu-preview.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../.preview/menu-journey-map.svg');

const DESIGN_WIDTH = 720;
const DESIGN_HEIGHT = 1280;

// ── 与 GameApp.ts 保持一致的布局常量 ──
const journeyCardW = 560;
const journeyCardH = 108;
const journeyGap = 12;
const journeyPathX = -251;
const journeyStartY = 176;
const CARD_CENTER_X = 40;
const CHAPTER_Y = 272;
const LEVELS_PER_PAGE = 5;

// 图标按钮（createIconTextButton）
const MODE_BTN_W = 200;
const MODE_BTN_H = 50;
const ICON_SIZE = 25;          // min(h*0.5, 30)
const FONT_MD = 26;            // Tokens.fontSize.md

const C = {
  page: '#F6F8F4', pageDark: '#E9EEE8', card: '#FFFFFF', sunken: '#EEF2EC',
  brand: '#1F7A5C', brandDark: '#12563F', brandLight: '#7FC9A6',
  accent: '#E8A13A', accentDark: '#B8761E',
  text: '#20302A', textSecondary: '#5C6B63', muted: '#8A9B91',
  warning: '#E4913C', special: '#7E5FBE', info: '#3A7ABE', danger: '#D9574F',
};

// 设计分辨率 → SVG 坐标（y 轴翻转）
const toSvgX = (x) => x + DESIGN_WIDTH / 2;
const toSvgY = (y) => DESIGN_HEIGHT / 2 - y;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ── 模拟 createIconTextButton 的排版算法（与 GameApp.createIconTextButton 一致）──
function iconTextButton(cx, cy, w, h, label) {
  const size = Math.min(h * 0.5, 30);
  const gap = size * 0.4;
  const textWidth = label.length * (FONT_MD * 0.95);
  const groupWidth = size + gap + textWidth;
  const groupLeft = -groupWidth / 2;
  const iconOffset = groupLeft + size / 2;      // 相对按钮中心
  const labelX = groupLeft + size + gap + textWidth / 2;
  return { iconOffset, labelX, textWidth, size, gap };
}

// ── 简化图标路径（仅用于预览，形状近似真实实现）──
function drawIconPath(cx, cy, size, kind) {
  const s = size / 24;
  const X = (v) => cx + v * s, Y = (v) => cy + v * s;
  switch (kind) {
    case 'bolt':
      return `<path d="M ${X(3)} ${Y(11)} L ${X(-7)} ${Y(1)} L ${X(-1)} ${Y(1)} L ${X(-3)} ${Y(-11)} L ${X(7)} ${Y(-1)} L ${X(1)} ${Y(-1)} Z" fill="#FFFFFF"/>`;
    case 'infinity':
      return `<path d="M ${X(0)} ${Y(0)} C ${X(-3)} ${Y(-6)} ${X(-10)} ${Y(-6)} ${X(-10)} ${Y(0)} C ${X(-10)} ${Y(6)} ${X(-3)} ${Y(6)} ${X(0)} ${Y(0)} C ${X(3)} ${Y(-6)} ${X(10)} ${Y(-6)} ${X(10)} ${Y(0)} C ${X(10)} ${Y(6)} ${X(3)} ${Y(6)} ${X(0)} ${Y(0)}" fill="none" stroke="#FFFFFF" stroke-width="2.4"/>`;
    case 'shop':
      return `<path d="M ${X(-10)} ${Y(-6)} L ${X(-8)} ${Y(-11)} L ${X(8)} ${Y(-11)} L ${X(10)} ${Y(-6)} Z" fill="#FFFFFF"/><rect x="${X(-9)}" y="${Y(-5)}" width="${18*s}" height="${15*s}" rx="${1*s}" fill="#FFFFFF"/>`;
    default:
      return `<circle cx="${X(0)}" cy="${Y(0)}" r="${8*s}" fill="#FFFFFF"/>`;
  }
}

// 模拟 21 关数据（第 1 章示例页：已通 3 关 + 未解锁 2 关）
const levels = [
  { id: 1, title: '厨房油污大战', theme: 'wall', stars: 3, unlocked: true },
  { id: 2, title: '熊孩子的贴纸杰作', theme: 'sticker', stars: 2, unlocked: true },
  { id: 3, title: '墙上的神秘窟窿', theme: 'hole', stars: 0, unlocked: false },
  { id: 4, title: '客厅地板的岁月痕迹', theme: 'floor', stars: 0, unlocked: false },
  { id: 5, title: '爷爷的老藤椅', theme: 'furniture', stars: 0, unlocked: false },
];

const themeColor = {
  wall: '#C6AC7E', sticker: '#96B8CC', hole: '#B4AC9E',
  floor: '#AF8C4B', furniture: '#A68A64', phone: '#55789B',
};

const parts = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${DESIGN_WIDTH}" height="${DESIGN_HEIGHT}" viewBox="0 0 ${DESIGN_WIDTH} ${DESIGN_HEIGHT}">`);
parts.push(`<rect width="${DESIGN_WIDTH}" height="${DESIGN_HEIGHT}" fill="${C.page}"/>`);

// 背景渐变（近似）
parts.push(`<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
<stop offset="0%" stop-color="${C.page}"/><stop offset="100%" stop-color="${C.pageDark}"/></linearGradient></defs>`);
parts.push(`<rect width="${DESIGN_WIDTH}" height="${DESIGN_HEIGHT}" fill="url(#bg)"/>`);

// 安全区参考线
parts.push(`<rect x="${DESIGN_WIDTH/2-360}" y="0" width="720" height="${DESIGN_HEIGHT}" fill="none" stroke="#E24B4A" stroke-width="1" stroke-dasharray="6 6" opacity="0.35"/>`);

// 标题栏
parts.push(`<rect x="0" y="0" width="${DESIGN_WIDTH}" height="100" fill="${C.brand}"/>`);
parts.push(`<rect x="0" y="100" width="${DESIGN_WIDTH}" height="3" fill="${C.brandDark}"/>`);
parts.push(`<text x="360" y="58" font-size="36" fill="#FFFFFF" text-anchor="middle" font-family="sans-serif">万能修复大师</text>`);
parts.push(`<text x="360" y="86" font-size="18" fill="${C.brandLight}" text-anchor="middle" font-family="sans-serif">Repair Master</text>`);

// 功能按钮
const funcBtnY = DESIGN_HEIGHT / 2 - 161;
[-240, -80, 80, 240].forEach((x) => {
  parts.push(`<rect x="${toSvgX(x)-78}" y="${toSvgY(funcBtnY)-38}" width="156" height="76" rx="14" fill="#FFFFFF" fill-opacity="0.16" stroke="${C.brandLight}" stroke-opacity="0.31" stroke-width="1"/>`);
});

// 模式按钮（图标 + 文字，createIconTextButton 排版）
const modeY = DESIGN_HEIGHT / 2 - 294;
const modes = [
  { x: -215, icon: 'bolt', text: '每日挑战', color: C.warning },
  { x: 0, icon: 'infinity', text: '无尽模式', color: C.special },
  { x: 215, icon: 'shop', text: '商店', color: C.info },
];
modes.forEach((m) => {
  parts.push(`<rect x="${toSvgX(m.x)-MODE_BTN_W/2}" y="${toSvgY(modeY)-MODE_BTN_H/2}" width="${MODE_BTN_W}" height="${MODE_BTN_H}" rx="26" fill="${m.color}"/>`);
  const t = iconTextButton(toSvgX(m.x), toSvgY(modeY), MODE_BTN_W, MODE_BTN_H, m.text);
  parts.push(drawIconPath(toSvgX(m.x) + t.iconOffset, toSvgY(modeY), t.size, m.icon));
  parts.push(`<text x="${toSvgX(m.x) + t.labelX}" y="${toSvgY(modeY)+9}" font-size="${FONT_MD}" fill="#FFFFFF" font-family="sans-serif" text-anchor="middle">${m.text}</text>`);
});
parts.push(`<line x1="30" y1="${toSvgY(modeY-25-12)}" x2="690" y2="${toSvgY(modeY-25-12)}" stroke="#20302A" stroke-opacity="0.06"/>`);

// 章节标题条
parts.push(`<rect x="${toSvgX(-250)}" y="${toSvgY(CHAPTER_Y)-28}" width="500" height="56" rx="14" fill="${C.brand}" fill-opacity="0.086"/>`);
parts.push(`<rect x="${toSvgX(-250)}" y="${toSvgY(CHAPTER_Y)-28}" width="6" height="56" rx="3" fill="${C.brand}"/>`);
parts.push(`<text x="${toSvgX(-10)-150}" y="${toSvgY(CHAPTER_Y)-8}" font-size="32" fill="${C.text}" font-family="sans-serif" text-anchor="start">第1章 · 初出茅庐</text>`);
parts.push(`<text x="${toSvgX(195)+55}" y="${toSvgY(CHAPTER_Y)-13}" font-size="18" fill="${C.accentDark}" font-family="sans-serif" text-anchor="end">★ 5/25</text>`);

// 旅程竖线
const firstY = journeyStartY;
const lastY = journeyStartY - (levels.length - 1) * (journeyCardH + journeyGap);
parts.push(`<line x1="${toSvgX(journeyPathX)}" y1="${toSvgY(firstY + journeyCardH/2)}" x2="${toSvgX(journeyPathX)}" y2="${toSvgY(lastY - journeyCardH/2)}" stroke="${C.brand}" stroke-opacity="0.27" stroke-width="3"/>`);

// 卡片 + 站点
levels.forEach((lv, i) => {
  const y = journeyStartY - i * (journeyCardH + journeyGap);
  const cx = toSvgX(CARD_CENTER_X);
  const cy = toSvgY(y);
  const hw = journeyCardW / 2, hh = journeyCardH / 2;

  if (lv.unlocked) {
    parts.push(`<rect x="${cx-hw+3}" y="${cy-hh+4}" width="${journeyCardW-6}" height="${journeyCardH}" rx="18" fill="${C.brand}" fill-opacity="0.10"/>`);
    parts.push(`<rect x="${cx-hw}" y="${cy-hh}" width="${journeyCardW}" height="${journeyCardH}" rx="18" fill="${C.card}"/>`);
    parts.push(`<rect x="${cx-hw}" y="${cy-hh+12}" width="6" height="${journeyCardH-24}" rx="3" fill="${themeColor[lv.theme]}"/>`);
  } else {
    parts.push(`<rect x="${cx-hw}" y="${cy-hh}" width="${journeyCardW}" height="${journeyCardH}" rx="18" fill="${C.sunken}"/>`);
  }
  parts.push(`<rect x="${cx-hw}" y="${cy-hh}" width="${journeyCardW}" height="${journeyCardH}" rx="18" fill="none" stroke="${lv.unlocked && lv.stars>=3 ? C.accent : C.brand}" stroke-opacity="${lv.unlocked&&lv.stars>=3?1:0.18}" stroke-width="${lv.unlocked&&lv.stars>=3?2.5:1}"/>`);

  // 站点圆点
  const sx = toSvgX(journeyPathX), sy = toSvgY(y);
  if (lv.unlocked) {
    parts.push(`<circle cx="${sx}" cy="${sy}" r="11" fill="${C.brand}"/>`);
    parts.push(`<circle cx="${sx}" cy="${sy}" r="4.5" fill="${C.card}"/>`);
  } else {
    parts.push(`<circle cx="${sx}" cy="${sy}" r="9" fill="${C.page}" stroke="${C.muted}" stroke-width="2"/>`);
  }

  // 序号
  parts.push(`<text x="${toSvgX(CARD_CENTER_X - hw + 48)}" y="${cy+11}" font-size="40" fill="${lv.unlocked ? C.brandDark : C.muted}" font-family="sans-serif" text-anchor="middle">${lv.id}</text>`);
  // 关卡名
  parts.push(`<text x="${toSvgX(CARD_CENTER_X - hw + 150)}" y="${cy-2}" font-size="26" fill="${lv.unlocked ? C.text : C.muted}" font-family="sans-serif" text-anchor="start">${esc(lv.title)}</text>`);
  // 星级
  if (lv.unlocked) {
    const stars = '★'.repeat(lv.stars) + '☆'.repeat(5 - lv.stars);
    parts.push(`<text x="${toSvgX(CARD_CENTER_X + hw - 80)}" y="${cy+10}" font-size="22" fill="${C.accent}" font-family="sans-serif" text-anchor="middle">${stars}</text>`);
  } else {
    parts.push(`<text x="${toSvgX(CARD_CENTER_X + hw - 80)}" y="${cy+10}" font-size="22" fill="${C.muted}" font-family="sans-serif" text-anchor="middle">锁</text>`);
  }
});

// 翻页导航
const navY = -DESIGN_HEIGHT / 2 + 100;
parts.push(`<text x="360" y="${toSvgY(navY)+4}" font-size="40" fill="${C.muted}" font-family="sans-serif" text-anchor="middle">1 / 4</text>`);
parts.push(`<rect x="${toSvgX(170)-110}" y="${toSvgY(navY)-32}" width="220" height="64" rx="32" fill="${C.brand}"/>`);
parts.push(`<text x="${toSvgX(170)}" y="${toSvgY(navY)+10}" font-size="26" fill="#FFFFFF" font-family="sans-serif" text-anchor="middle">下一页</text>`);

// 越界检查
const issues = [];

// 图标按钮排版：图标不得与文字重叠、组合不得超出按钮、视觉重心应居中
// 注意：iconOffset / labelX 均为「相对按钮中心」的偏移量
modes.forEach((m) => {
  const t = iconTextButton(toSvgX(m.x), toSvgY(modeY), MODE_BTN_W, MODE_BTN_H, m.text);
  const btnCenterX = toSvgX(m.x);
  const iconLeft = btnCenterX + t.iconOffset - t.size / 2;
  const iconRight = btnCenterX + t.iconOffset + t.size / 2;
  const textLeft = btnCenterX + t.labelX - t.textWidth / 2;
  const textRight = btnCenterX + t.labelX + t.textWidth / 2;
  const btnLeft = btnCenterX - MODE_BTN_W / 2;
  const btnRight = btnCenterX + MODE_BTN_W / 2;
  if (iconRight > textLeft) issues.push(`「${m.text}」图标与文字重叠 ${(iconRight - textLeft).toFixed(1)}px`);
  if (iconLeft < btnLeft) issues.push(`「${m.text}」图标超出按钮左缘 ${(btnLeft - iconLeft).toFixed(1)}px`);
  if (textRight > btnRight) issues.push(`「${m.text}」文字超出按钮右缘 ${(textRight - btnRight).toFixed(1)}px`);
  const groupCenter = (iconLeft + textRight) / 2;
  if (Math.abs(groupCenter - btnCenterX) > 2) {
    issues.push(`「${m.text}」组合偏移 ${(groupCenter - btnCenterX).toFixed(1)}px（视觉不居中）`);
  }
});

if (toSvgX(CARD_CENTER_X + journeyCardW/2) > DESIGN_WIDTH - 20) issues.push('卡片右边缘越界');
if (toSvgX(journeyPathX - 11) < 0) issues.push('站点圆点越出左边界');
if (toSvgY(lastY - journeyCardH/2) > DESIGN_HEIGHT - 60) issues.push('末卡片越出下边界');
// SVG y 向下增长：上方元素 y 更小。
// 重叠判定：上方元素的「底边 y」若大于下方元素的「顶边 y」，说明压住了。
const titleBarBottom = 100;
const modeBtnTop = toSvgY(modeY - MODE_BTN_H / 2);
const modeBtnBottom = toSvgY(modeY + MODE_BTN_H / 2);
const headerTop = toSvgY(CHAPTER_Y + 28);
const headerBottom = toSvgY(CHAPTER_Y - 28);
const firstCardTop = toSvgY(journeyStartY + journeyCardH / 2);
const lastCardBottom = toSvgY(lastY - journeyCardH / 2);
const navTop = toSvgY(navY + 32);

if (headerTop < titleBarBottom + 6) issues.push('章节标题压住标题栏');
if (headerTop < modeBtnBottom + 6) issues.push('章节标题压住模式按钮');
if (firstCardTop < headerBottom + 6) issues.push('首卡压住章节标题');
if (lastCardBottom > navTop - 6) issues.push('末卡压住翻页导航');
console.log(`  间距核对：标题栏→模式按钮 ${(modeBtnTop - titleBarBottom).toFixed(0)}px，模式按钮→章节标题 ${(headerTop - modeBtnBottom).toFixed(0)}px，章节标题→首卡 ${(firstCardTop - headerBottom).toFixed(0)}px，末卡→翻页导航 ${(navTop - lastCardBottom).toFixed(0)}px`);

// 隐藏关卡提示（仅解锁时显示在末页）
parts.push(`<rect x="${toSvgX(-140)}" y="${toSvgY(-430)-30}" width="280" height="60" rx="16" fill="${C.brandDark}"/>`);
parts.push(`<text x="${toSvgX(-140)}" y="${toSvgY(-430)+8}" font-size="24" fill="#FFFFFF" font-family="sans-serif" text-anchor="middle">传说关卡</text>`);

parts.push('</svg>');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, parts.join('\n'), 'utf-8');
console.log('预览已生成：', OUT);
console.log('布局检查：', issues.length === 0 ? '无越界/重叠问题' : issues.join('；'));
console.log(`卡片右边缘 SVG x = ${toSvgX(CARD_CENTER_X + journeyCardW/2)} (上限 ${DESIGN_WIDTH - 20})`);
console.log(`站点圆点左缘 SVG x = ${toSvgX(journeyPathX - 11)} (下限 0)`);
console.log(`末卡片底边 SVG y = ${toSvgY(lastY - journeyCardH/2)} (上限 ${DESIGN_HEIGHT})`);
console.log(`章节标题顶部 SVG y = ${toSvgY(CHAPTER_Y + 30)} (标题栏底部 100)`);
