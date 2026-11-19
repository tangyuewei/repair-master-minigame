/**
 * 生成 Lv1「分层显影」纸面原型三帧（8% / 30% / 90%）。
 * 纯静态 SVG，不依赖 Cocos、不碰游戏代码，仅用于验证「第一笔是否露出可辨认图案一角」这个钩子假设。
 * 设计令牌取自 DESIGN.md：暖纸底 + 墨绿 + 琥珀；污渍用暖褐。
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'outputs/paper-prototype');
const SIZE = 600;
const C = {
  tileBase: '#F6F2E8',
  tileLine: '#DCD4C2',
  grout: '#C9BDA6',
  catFill: '#4A5A63',
  catDark: '#2C3A42',
  catWhisker: '#6B7A82',
  stain: '#8B6E4A',
  stainDark: '#6E5638',
  stainLight: '#A3885F',
  revealRing: '#7FC9A6',
  label: '#1F7A5C',
};

/** 程序化瓷砖背景：4x4 暖白瓷砖 + 接缝，完全对齐 600×600 画板 */
function tiles() {
  const n = 4;
  const step = SIZE / n;
  let s = `<rect x="0" y="0" width="${SIZE}" height="${SIZE}" fill="${C.tileBase}"/>`;
  for (let i = 1; i < n; i++) {
    s += `<rect x="${i * step - 2}" y="0" width="4" height="${SIZE}" fill="${C.grout}" opacity="0.55"/>`;
    s += `<rect x="0" y="${i * step - 2}" width="${SIZE}" height="4" fill="${C.grout}" opacity="0.55"/>`;
  }
  // 轻微明暗差，避免死板纯色
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r + c) % 2 === 0) {
        s += `<rect x="${c * step + 3}" y="${r * step + 3}" width="${step - 6}" height="${step - 6}" fill="#FFFFFF" opacity="0.14"/>`;
      }
    }
  }
  return s;
}

/** 小猫涂鸦：程序化矢量，蹲坐姿，尾巴上翘，眼睛是两弯月牙 */
function cat() {
  const cx = 300;
  const cy = 310;
  return `
  <g>
    <path d="M ${cx - 96} ${cy + 40} Q ${cx - 150} ${cy + 20} ${cx - 142} ${cy - 46}"
          fill="none" stroke="${C.catFill}" stroke-width="15" stroke-linecap="round"/>
    <ellipse cx="${cx}" cy="${cy + 58}" rx="86" ry="98" fill="${C.catFill}"/>
    <ellipse cx="${cx}" cy="${cy - 52}" rx="100" ry="86" fill="${C.catFill}"/>
    <path d="M ${cx - 92} ${cy - 108} L ${cx - 78} ${cy - 186} L ${cx - 22} ${cy - 128} Z" fill="${C.catFill}"/>
    <path d="M ${cx + 92} ${cy - 108} L ${cx + 78} ${cy - 186} L ${cx + 22} ${cy - 128} Z" fill="${C.catFill}"/>
    <path d="M ${cx - 78} ${cy - 168} L ${cx - 70} ${cy - 130} L ${cx - 40} ${cy - 132} Z" fill="${C.catDark}" opacity="0.55"/>
    <path d="M ${cx + 78} ${cy - 168} L ${cx + 70} ${cy - 130} L ${cx + 40} ${cy - 132} Z" fill="${C.catDark}" opacity="0.55"/>
    <path d="M ${cx - 54} ${cy - 62} Q ${cx - 38} ${cy - 84} ${cx - 20} ${cy - 62}" fill="none" stroke="${C.catDark}" stroke-width="9" stroke-linecap="round"/>
    <path d="M ${cx + 20} ${cy - 62} Q ${cx + 38} ${cy - 84} ${cx + 54} ${cy - 62}" fill="none" stroke="${C.catDark}" stroke-width="9" stroke-linecap="round"/>
    <path d="M ${cx - 11} ${cy - 26} L ${cx + 11} ${cy - 26} L ${cx} ${cy - 12} Z" fill="${C.catDark}"/>
    <path d="M ${cx} ${cy - 12} L ${cx} ${cy - 2}" stroke="${C.catDark}" stroke-width="5" stroke-linecap="round"/>
    <path d="M ${cx} ${cy - 2} Q ${cx - 14} ${cy + 8} ${cx - 24} ${cy - 2}" fill="none" stroke="${C.catDark}" stroke-width="5" stroke-linecap="round"/>
    <path d="M ${cx} ${cy - 2} Q ${cx + 14} ${cy + 8} ${cx + 24} ${cy - 2}" fill="none" stroke="${C.catDark}" stroke-width="5" stroke-linecap="round"/>
    <line x1="${cx - 60}" y1="${cy - 18}" x2="${cx - 132}" y2="${cy - 34}" stroke="${C.catWhisker}" stroke-width="4" stroke-linecap="round"/>
    <line x1="${cx - 60}" y1="${cy - 4}" x2="${cx - 136}" y2="${cy - 2}" stroke="${C.catWhisker}" stroke-width="4" stroke-linecap="round"/>
    <line x1="${cx + 60}" y1="${cy - 18}" x2="${cx + 132}" y2="${cy - 34}" stroke="${C.catWhisker}" stroke-width="4" stroke-linecap="round"/>
    <line x1="${cx + 60}" y1="${cy - 4}" x2="${cx + 136}" y2="${cy - 2}" stroke="${C.catWhisker}" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="${cx - 34}" cy="${cy - 4}" rx="12" ry="7" fill="#E4A0A0" opacity="0.5"/>
    <ellipse cx="${cx + 34}" cy="${cy - 4}" rx="12" ry="7" fill="#E4A0A0" opacity="0.5"/>
    <path d="M ${cx - 54} ${cy + 30} Q ${cx - 30} ${cy + 54} ${cx - 8} ${cy + 30}" fill="none" stroke="${C.catFill}" stroke-width="12" stroke-linecap="round"/>
  </g>`;
}

/**
 * 污渍层：用 mask 控制「已刮开=透明」。
 * coverage 越高，mask 上白色（保留污渍）越少。8% 帧只在中心留一小块已刮开区，
 * 且已刮开区必须精确压在小猫的耳朵+半张脸上——这是「第一笔见图案」钩子的全部赌注。
 */
function stainMask(coverage) {
  const revealShapes = {
    8: `
      <ellipse cx="268" cy="232" rx="74" ry="58" fill="black"/>
      <ellipse cx="300" cy="262" rx="46" ry="40" fill="black"/>
      <path d="M 210 190 Q 250 168 300 200 L 292 250 Q 240 236 210 190 Z" fill="black"/>
    `,
    30: `
      <ellipse cx="266" cy="238" rx="150" ry="132" fill="black"/>
      <path d="M 150 300 Q 250 250 360 300 L 380 420 Q 240 470 150 400 Z" fill="black"/>
      <ellipse cx="330" cy="180" rx="70" ry="52" fill="black" opacity="0.85"/>
    `,
    90: `
      <rect x="-20" y="-20" width="640" height="640" rx="200" fill="black"/>
    `,
  };
  return `
  <defs>
    <mask id="scratchMask">
      <rect x="0" y="0" width="${SIZE}" height="${SIZE}" fill="white"/>
      ${revealShapes[coverage]}
    </mask>
    <filter id="rough" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="3" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>`;
}

function stainBlob() {
  let s = `<g filter="url(#rough)">`;
  s += `<rect x="0" y="0" width="${SIZE}" height="${SIZE}" fill="${C.stain}"/>`;
  // 深浅油斑，制造「脏」的层次；纸面原型不追求写实，只要一眼看出是污渍
  const blobs = [
    [90, 110, 120, 80], [430, 90, 150, 100], [500, 300, 130, 110],
    [100, 440, 160, 120], [320, 520, 180, 90], [250, 120, 90, 70],
    [460, 500, 120, 90], [60, 280, 100, 130],
  ];
  for (const [x, y, rx, ry] of blobs) {
    s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C.stainDark}" opacity="0.35"/>`;
  }
  for (const [x, y, rx, ry] of blobs.slice().reverse()) {
    s += `<ellipse cx="${x + 30}" cy="${y + 20}" rx="${rx * 0.7}" ry="${ry * 0.7}" fill="${C.stainLight}" opacity="0.3"/>`;
  }
  s += `</g>`;
  return s;
}

function frame(coverage) {
  const note = {
    8: '第一笔：小猫左耳 + 半张脸露出，可辨认',
    30: '记忆碎片 1 触发点：猫脸完整 + 猫身轮廓',
    90: '接近完成：整只猫 + 瓷砖全貌，故事兑现',
  }[coverage];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  ${stainMask(coverage)}
  <rect x="0" y="0" width="${SIZE}" height="${SIZE}" fill="${C.tileBase}"/>
  ${tiles()}
  ${cat()}
  <g mask="url(#scratchMask)">${stainBlob()}</g>
  <rect x="0.5" y="0.5" width="${SIZE - 1}" height="${SIZE - 1}" fill="none" stroke="#B9AE96" stroke-width="1"/>
</svg>`;
}

for (const pct of [8, 30, 90]) {
  writeFileSync(join(OUT, `lv1-reveal-${pct}.svg`), frame(pct), 'utf8');
}

// 单文件 HTML：三帧并排 + 5 人问题清单（用户自填，纸面原型不伪造测试数据）
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lv1 分层显影 · 纸面原型验证包</title>
<style>
  body{margin:0;padding:28px;background:#F6F8F4;color:#23313A;font-family:-apple-system,"PingFang SC",sans-serif}
  h1{font-size:22px;color:#1F7A5C;margin:0 0 6px}
  h2{font-size:16px;margin:26px 0 10px;color:#12563F}
  p{font-size:14px;line-height:1.7;max-width:820px}
  .frames{display:flex;gap:16px;flex-wrap:wrap}
  .frame{background:#fff;border:1px solid #D8E2D9;border-radius:14px;padding:12px}
  .frame h3{font-size:14px;margin:0 0 8px}
  .frame img{display:block;width:280px;height:280px;border-radius:8px}
  .note{font-size:12px;color:#5C6B73;margin-top:8px;max-width:280px}
  table{border-collapse:collapse;width:100%;max-width:900px;background:#fff;font-size:13px}
  th,td{border:1px solid #D8E2D9;padding:8px 10px;text-align:left;vertical-align:top}
  th{background:#EAF3EE;color:#12563F}
  .warn{background:#FFF6E6;border-left:4px solid #E8A13A;padding:12px 16px;max-width:820px;font-size:13px}
</style>
</head>
<body>
<h1>Lv1 分层显影 · 纸面原型验证包</h1>
<p>目的只有一个：验证「刮第一笔就露出可辨认图案一角」这个钩子是否成立。三张帧按 8% → 30% → 90% 顺序给受试者看，不要提前展示 90%。程序化绘制，零外部图片，与项目约束一致。</p>

<div class="warn">失败信号（先看这个，免得看完自己骗自己）：若 5 人中 ≥3 人在 8% 帧就判定「没什么好看的」，说明显影图案本身不抓人，换底图内容，别加特效。若都说想继续、但 30% 帧后兴趣衰减，说明碎片节奏有问题，回炉改触发点。</div>

<h2>三帧（点击可放大看细节）</h2>
<div class="frames">
  <div class="frame"><h3>8% · 第一笔</h3><img src="lv1-reveal-8.svg" alt="8% 覆盖率显影帧"><div class="note">小猫左耳 + 半张脸露出。这是全部赌注：受试者必须能一眼认出这是只猫。</div></div>
  <div class="frame"><h3>30% · 碎片 1</h3><img src="lv1-reveal-30.svg" alt="30% 覆盖率显影帧"><div class="note">猫脸完整 + 猫身轮廓出现，对应 storyBeat 的「底下藏着小猫」台词。</div></div>
  <div class="frame"><h3>90% · 接近完成</h3><img src="lv1-reveal-90.svg" alt="90% 覆盖率显影帧"><div class="note">整只猫 + 瓷砖全貌。故事兑现，但这是最后才给受试者看的。</div></div>
</div>

<h2>5 人问题清单（每人一张，别让他们互相讨论）</h2>
<table>
<tr><th style="width:60px">顺序</th><th>问题</th><th>记录什么</th></tr>
<tr><td>1</td><td>只看 8% 帧 3 秒：「你觉得擦掉这层污渍之后，底下是什么？」</td><td>能否答出「猫 / 小动物 / 图案」。答「不知道/瓷砖」记 0 分。</td></tr>
<tr><td>2</td><td>同一帧：「你想继续擦下去吗？1–5 分。」</td><td>分数 + 一句原因。≤2 分是危险信号。</td></tr>
<tr><td>3</td><td>看 30% 帧：「现在你想继续吗？比刚才更想还是更不想？」</td><td>更想 / 一样 / 更不想。出现「更不想」查碎片节奏。</td></tr>
<tr><td>4</td><td>看 90% 帧：「和你想的不一样吗？」</td><td>验证承诺与兑现是否一致。多数说「猜到了」= 钩子太明显，需加悬念。</td></tr>
<tr><td>5</td><td>全看完：「如果这是第一关，你会点下一关吗？」</td><td>是 / 否 + 原因。这是唯一真正重要的指标。</td></tr>
</table>

<h2>判定</h2>
<p><strong>通过：</strong>≥4/5 人在问题 1 认出图案，且 ≥4/5 人在问题 5 回答「会」。此时才值得碰 <code>ScratchBoard.ts</code>。</p>
<p><strong>不通过：</strong>任一指标未达，先换显影内容（比如换成红烧肉锅具），或把首个可辨认阈值从 8% 下调到 5%。不要通过加粒子/音效掩盖。</p>
<p style="color:#8C9196;font-size:12px">本验证包不含任何真实测试数据。5 人测试需实际执行后人工填写，纸面原型不伪造结果。</p>
</body>
</html>`;
writeFileSync(join(OUT, 'lv1-reveal-prototype.html'), html, 'utf8');
console.log('generated: 3 SVG frames + 1 HTML validation pack');
