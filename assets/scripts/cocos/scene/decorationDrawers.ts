import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';

/**
 * 装饰元素绘制函数库 — 卡通填充风格
 * 每个函数使用 ParticleGraphics 接口绘制填充式卡通风格装饰元素
 * 特点：粗描边(3px) + 填充色块 + 高光点 + 圆润转角
 */

/** 绘制卡通高光（左上角小白圆，模拟光源） */
function cartoonHighlight(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  radius: number,
): void {
  gfx.fillColor = { r: 255, g: 255, b: 255, a: 120 };
  gfx.circle(cx, cy, radius);
  gfx.fill();
}

/** 绘制卡通阴影（右下方偏移的半透明暗色） */
function cartoonShadow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  radius: number,
): void {
  gfx.fillColor = { r: 0, g: 0, b: 0, a: 30 };
  gfx.roundRect(cx - w / 2 + 3, cy - h / 2 + 3, w, h, radius);
  gfx.fill();
}

/** 灶台 — 卡通风格：圆角主体 + 橙色火焰 + 炉圈 */
export function drawStove(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 阴影
  cartoonShadow(gfx, cx, cy, w, h, 10);
  // 灶台主体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  // 炉灶圈
  gfx.fillColor = lineColor;
  gfx.circle(cx - w * 0.2, cy - h * 0.05, w * 0.13);
  gfx.fill();
  gfx.circle(cx + w * 0.2, cy - h * 0.05, w * 0.13);
  gfx.fill();
  // 火焰（小三角）
  gfx.fillColor = { r: 255, g: 140, b: 40, a: 220 };
  const flameY = cy + h * 0.15;
  for (let i = -1; i <= 1; i++) {
    const fx = cx + i * w * 0.12;
    gfx.moveTo(fx - 4, flameY + 6);
    gfx.lineTo(fx, flameY - 4);
    gfx.lineTo(fx + 4, flameY + 6);
    gfx.close();
    gfx.fill();
  }
  // 高光
  cartoonHighlight(gfx, cx - w * 0.3, cy - h * 0.3, w * 0.08);
}

/** 锅铲架 — 卡通横杆 + 挂钩 */
export function drawPotRack(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 挂钩（填充圆 + 杆）
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (const side of [-0.3, 0.3]) {
    gfx.circle(cx + w * side, cy + h * 0.25, w * 0.06);
    gfx.fill();
    gfx.stroke();
    gfx.strokeColor = lineColor;
    gfx.lineWidth = 2;
    gfx.moveTo(cx + w * side, cy);
    gfx.lineTo(cx + w * side, cy + h * 0.18);
    gfx.stroke();
  }
}

/** 暖光灯 — 半圆灯罩 + 粗光线 + 光晕 */
export function drawLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 光晕圈
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 40 };
  gfx.circle(cx, cy, w * 0.6);
  gfx.fill();
  // 灯罩
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.35);
  gfx.fill();
  gfx.stroke();
  // 粗光线
  gfx.strokeColor = color;
  gfx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const x1 = cx + Math.cos(angle) * w * 0.42;
    const y1 = cy + Math.sin(angle) * w * 0.42;
    const x2 = cx + Math.cos(angle) * w * 0.65;
    const y2 = cy + Math.sin(angle) * w * 0.65;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
  // 高光
  cartoonHighlight(gfx, cx - w * 0.12, cy - w * 0.12, w * 0.1);
}

/** 瓷砖花纹 — 填充十字 + 圆角 */
export function drawTilePattern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 3);
  gfx.fill();
  gfx.stroke();
  // 十字缝
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.35);
  gfx.lineTo(cx, cy + h * 0.35);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.35, cy);
  gfx.lineTo(cx + w * 0.35, cy);
  gfx.stroke();
}

/** 浴缸 — 椭圆缸体 + 水龙头 + 泡泡 */
export function drawBathtub(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 20);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 20);
  gfx.fill();
  gfx.stroke();
  // 水位线
  gfx.strokeColor = { r: 100, g: 180, b: 220, a: 150 };
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.35, cy - h * 0.05);
  gfx.lineTo(cx + w * 0.35, cy - h * 0.05);
  gfx.stroke();
  // 泡泡
  gfx.fillColor = { r: 220, g: 240, b: 255, a: 180 };
  gfx.circle(cx - w * 0.15, cy - h * 0.2, w * 0.05);
  gfx.fill();
  gfx.circle(cx + w * 0.1, cy - h * 0.25, w * 0.04);
  gfx.fill();
  gfx.circle(cx + w * 0.2, cy - h * 0.15, w * 0.03);
  gfx.fill();
  // 高光
  cartoonHighlight(gfx, cx - w * 0.3, cy - h * 0.3, w * 0.06);
}

/** 花洒 — 圆头 + 水管 + 水滴 */
export function drawShowerHead(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 水管
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
  // 花洒头
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.3, w * 0.3);
  gfx.fill();
  gfx.stroke();
  // 水滴
  gfx.fillColor = { r: 100, g: 180, b: 240, a: 200 };
  gfx.circle(cx - w * 0.12, cy + h * 0.15, 3);
  gfx.fill();
  gfx.circle(cx + w * 0.12, cy + h * 0.22, 3);
  gfx.fill();
  gfx.circle(cx, cy + h * 0.28, 2.5);
  gfx.fill();
  cartoonHighlight(gfx, cx - w * 0.1, cy - h * 0.38, w * 0.08);
}

/** 镜子 — 圆角镜框 + 镜面反光 */
export function drawMirror(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 10);
  gfx.fillColor = lineColor;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = color;
  gfx.roundRect(cx - w * 0.38, cy - h * 0.38, w * 0.76, h * 0.76, 6);
  gfx.fill();
  // 反光斜线
  gfx.strokeColor = { r: 255, g: 255, b: 255, a: 100 };
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.15, cy - h * 0.2);
  gfx.lineTo(cx + w * 0.05, cy + h * 0.1);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.05, cy - h * 0.25);
  gfx.lineTo(cx + w * 0.15, cy + h * 0.05);
  gfx.stroke();
}

/** 车窗框 — 粗框 + 玻璃色 */
export function drawWindowFrame(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 60 };
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 5;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 14);
  gfx.fill();
  gfx.stroke();
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
}

/** 后视镜 — 椭圆镜面 + 支架 */
export function drawRearviewMirror(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy + w * 0.4);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.12, cy - w * 0.12, w * 0.1);
}

/** 阳光 — 填充太阳 + 粗光线 */
export function drawSun(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 光晕
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 50 };
  gfx.circle(cx, cy, w * 0.5);
  gfx.fill();
  // 太阳
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.3);
  gfx.fill();
  gfx.stroke();
  // 粗光线
  gfx.strokeColor = color;
  gfx.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI * 2) / 10;
    const x1 = cx + Math.cos(angle) * w * 0.36;
    const y1 = cy + Math.sin(angle) * w * 0.36;
    const x2 = cx + Math.cos(angle) * w * 0.5;
    const y2 = cy + Math.sin(angle) * w * 0.5;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
  cartoonHighlight(gfx, cx - w * 0.08, cy - w * 0.08, w * 0.08);
}

/** 砖墙 — 填充砖块 + 缝隙 */
export function drawBrickWall(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const rows = 4;
  const brickH = h / rows;
  for (let r = 0; r < rows; r++) {
    const by = cy - h / 2 + brickH * r;
    const offset = r % 2 === 0 ? 0 : w * 0.25;
    const cols = 3;
    const brickW = w / cols;
    for (let c = -1; c <= cols; c++) {
      const bx = cx - w / 2 + brickW * c + offset;
      gfx.fillColor = color;
      gfx.strokeColor = lineColor;
      gfx.lineWidth = 1.5;
      gfx.roundRect(bx + 1, by + 1, brickW - 2, brickH - 2, 2);
      gfx.fill();
      gfx.stroke();
    }
  }
}

/** 藤蔓 — 填充叶子 + 弯曲藤蔓 */
export function drawVine(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  // 填充叶子
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const y = cy - h * 0.35 + (h * 0.25) * i;
    const side = i % 2 === 0 ? -1 : 1;
    gfx.circle(cx + side * w * 0.3, y, w * 0.18);
    gfx.fill();
    gfx.stroke();
  }
}

/** 壁灯 — 灯罩 + 支架 + 光晕 */
export function drawWallLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 光晕
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 40 };
  gfx.circle(cx, cy, w * 0.5);
  gfx.fill();
  // 灯罩
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.2, w * 0.6, h * 0.4, 8);
  gfx.fill();
  gfx.stroke();
  // 支架
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy + h * 0.2);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.15, cy - h * 0.1, w * 0.08);
}

/** 花盆 — 梯形盆 + 圆形花 + 叶片 */
export function drawFlowerPot(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 花盆（梯形效果用圆角矩形）
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.35, cy + h * 0.05, w * 0.7, h * 0.45, 6);
  gfx.fill();
  gfx.stroke();
  // 花朵
  gfx.fillColor = lineColor;
  gfx.circle(cx, cy - h * 0.15, w * 0.22);
  gfx.fill();
  gfx.stroke();
  // 花心
  gfx.fillColor = { r: 255, g: 220, b: 80, a: 255 };
  gfx.circle(cx, cy - h * 0.15, w * 0.1);
  gfx.fill();
  // 叶片
  gfx.fillColor = { r: 80, g: 160, b: 60, a: 255 };
  gfx.circle(cx - w * 0.25, cy + h * 0.0, w * 0.1);
  gfx.fill();
  gfx.circle(cx + w * 0.25, cy - h * 0.02, w * 0.1);
  gfx.fill();
}

/** 栏杆 — 粗横杆 + 竖杆 */
export function drawRailing(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 4;
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  gfx.lineWidth = 3;
  for (let i = 0; i <= 5; i++) {
    const x = cx - w / 2 + (w / 5) * i;
    gfx.moveTo(x, cy - h * 0.3);
    gfx.lineTo(x, cy + h * 0.3);
    gfx.stroke();
  }
}

/** 晾衣绳 — 绳子 + 彩色衣服 */
export function drawClothesline(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 彩色衣服
  const clothColors = [
    { r: 255, g: 150, b: 150, a: 255 },
    { r: 150, g: 200, b: 255, a: 255 },
    { r: 200, g: 255, b: 180, a: 255 },
  ];
  for (let i = 0; i < 3; i++) {
    const x = cx - w * 0.3 + (w * 0.3) * i;
    gfx.fillColor = clothColors[i];
    gfx.strokeColor = lineColor;
    gfx.lineWidth = 1.5;
    gfx.roundRect(x, cy + 2, w * 0.12, h * 1.5, 2);
    gfx.fill();
    gfx.stroke();
  }
}

/** 化妆品 — 瓶身 + 瓶盖 + 高光 */
export function drawMakeup(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.1, w * 0.6, h * 0.6, 6);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.2, cy - h * 0.4, w * 0.4, h * 0.3, 4);
  gfx.fill();
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.15, cy + h * 0.05, w * 0.08);
}

/** 花瓶 — 椭圆瓶身 + 瓶颈 + 高光 */
export function drawVase(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy + h * 0.1, w * 0.4);
  gfx.fill();
  gfx.stroke();
  gfx.roundRect(cx - w * 0.18, cy - h * 0.4, w * 0.36, h * 0.25, 4);
  gfx.fill();
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.15, cy, w * 0.08);
}

/** 手机 — 圆角外壳 + 屏幕 + 摄像头 */
export function drawPhone(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 10);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  // 屏幕
  gfx.fillColor = { r: 40, g: 50, b: 70, a: 255 };
  gfx.roundRect(cx - w * 0.4, cy - h * 0.38, w * 0.8, h * 0.65, 5);
  gfx.fill();
  // 摄像头
  gfx.fillColor = { r: 80, g: 80, b: 100, a: 255 };
  gfx.circle(cx, cy - h * 0.42, w * 0.04);
  gfx.fill();
  // 屏幕反光
  gfx.strokeColor = { r: 255, g: 255, b: 255, a: 60 };
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx - w * 0.2, cy - h * 0.25);
  gfx.lineTo(cx + w * 0.1, cy + h * 0.1);
  gfx.stroke();
}

/** 耳机 — 头带 + 填充耳罩 */
export function drawHeadphones(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 4;
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx - w * 0.4, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.4, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx - w * 0.4, cy, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.4, cy, w * 0.2);
  gfx.fill();
  gfx.stroke();
}

/** 铅笔 — 填充笔身 + 笔尖 */
export function drawPencil(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h * 0.3, w, h * 0.55, 3);
  gfx.fill();
  gfx.stroke();
  // 笔尖
  gfx.fillColor = { r: 60, g: 50, b: 40, a: 255 };
  gfx.moveTo(cx - w / 2, cy + h * 0.25);
  gfx.lineTo(cx + w / 2, cy + h * 0.25);
  gfx.lineTo(cx, cy + h * 0.48);
  gfx.close();
  gfx.fill();
  gfx.stroke();
}

/** 磁铁 — U形 + 高光 */
export function drawMagnet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.circle(cx, cy, w * 0.18);
  gfx.fill();
  cartoonHighlight(gfx, cx - w * 0.15, cy - w * 0.15, w * 0.08);
}

/** 便签 — 填充纸 + 折角 + 线条 */
export function drawStickyNote(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 3);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 3);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const y = cy - h * 0.15 + (h * 0.18) * i;
    gfx.moveTo(cx - w * 0.3, y);
    gfx.lineTo(cx + w * 0.25, y);
    gfx.stroke();
  }
}

/** 水果磁贴 — 填充水果 + 叶子 + 高光 */
export function drawFruitMagnet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = { r: 60, g: 150, b: 40, a: 255 };
  gfx.circle(cx + w * 0.15, cy - w * 0.32, w * 0.12);
  gfx.fill();
  cartoonHighlight(gfx, cx - w * 0.12, cy - w * 0.12, w * 0.1);
}

/** 吸顶灯 — 灯罩 + 光晕 + 光线 */
export function drawCeilingLight(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 40 };
  gfx.circle(cx, cy, w * 0.55);
  gfx.fill();
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, w * 0.35);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    gfx.moveTo(cx + Math.cos(angle) * w * 0.4, cy + Math.sin(angle) * w * 0.4);
    gfx.lineTo(cx + Math.cos(angle) * w * 0.55, cy + Math.sin(angle) * w * 0.55);
    gfx.stroke();
  }
}

/** 蛛网 — 辐射线 + 同心圆 */
export function drawSpiderWeb(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    gfx.moveTo(cx, cy);
    gfx.lineTo(cx + Math.cos(angle) * w * 0.5, cy + Math.sin(angle) * w * 0.5);
    gfx.stroke();
  }
  for (let r = 1; r <= 3; r++) {
    gfx.circle(cx, cy, (w * 0.5 * r) / 3);
    gfx.stroke();
  }
}

/** 楼梯 — 填充台阶 */
export function drawStaircase(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const stepW = w / 5;
    const stepH = h / 5;
    const sx = cx - w / 2 + stepW * i;
    const sy = cy - h / 2 + stepH * i;
    gfx.roundRect(sx, sy, stepW, stepH, 2);
    gfx.fill();
    gfx.stroke();
  }
}

/** 挂画 — 画框 + 山景画 */
export function drawPainting(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 5);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 5);
  gfx.fill();
  gfx.stroke();
  // 画面：山 + 太阳
  gfx.fillColor = { r: 100, g: 160, b: 80, a: 200 };
  gfx.moveTo(cx - w * 0.35, cy + h * 0.25);
  gfx.lineTo(cx - w * 0.05, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.15, cy + h * 0.25);
  gfx.close();
  gfx.fill();
  gfx.fillColor = { r: 255, g: 200, b: 80, a: 200 };
  gfx.circle(cx + w * 0.25, cy - h * 0.15, w * 0.08);
  gfx.fill();
}

/** 键盘 — 填充 + 按键网格 */
export function drawKeyboard(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 6);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 6);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 7; j++) {
      const kx = cx - w * 0.4 + (w * 0.8 / 7) * j;
      const ky = cy - h * 0.25 + (h * 0.5 / 3) * i;
      gfx.roundRect(kx, ky, w * 0.09, h * 0.12, 1);
      gfx.stroke();
    }
  }
}

/** 鼠标 — 填充 + 中键 */
export function drawMouse(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy);
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.15, cy - h * 0.2, w * 0.08);
}

/** 咖啡杯 — 杯身 + 把手 + 蒸汽 */
export function drawCoffeeCup(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.05, w * 0.6, h * 0.45, 6);
  gfx.fill();
  gfx.stroke();
  // 把手
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx + w * 0.35, cy + h * 0.12, w * 0.13);
  gfx.stroke();
  // 蒸汽（波浪线效果）
  gfx.strokeColor = { r: 200, g: 200, b: 200, a: 150 };
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.08, cy - h * 0.15);
  gfx.lineTo(cx - w * 0.05, cy - h * 0.35);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.08, cy - h * 0.15);
  gfx.lineTo(cx + w * 0.05, cy - h * 0.35);
  gfx.stroke();
}

/** 木纹 — 平行线 + 节疤 */
export function drawWoodGrain(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const y = cy - h * 0.3 + (h * 0.2) * i;
    gfx.moveTo(cx - w / 2, y);
    gfx.lineTo(cx + w / 2, y);
    gfx.stroke();
  }
  gfx.strokeColor = color;
  gfx.lineWidth = 1.5;
  gfx.circle(cx + w * 0.2, cy, w * 0.06);
  gfx.stroke();
  gfx.circle(cx - w * 0.25, cy + h * 0.15, w * 0.04);
  gfx.stroke();
}

/** 踢脚线 — 填充条 */
export function drawBaseboard(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 2);
  gfx.fill();
  gfx.stroke();
}

/** 书架 — 填充外框 + 隔板 + 书本 */
export function drawBookshelf(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 4);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 隔板
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 1; i < 3; i++) {
    const y = cy - h / 2 + (h / 3) * i;
    gfx.moveTo(cx - w / 2, y);
    gfx.lineTo(cx + w / 2, y);
    gfx.stroke();
  }
  // 小书本
  const bookColors = [
    { r: 200, g: 60, b: 60, a: 255 },
    { r: 60, g: 120, b: 200, a: 255 },
    { r: 60, g: 180, b: 80, a: 255 },
  ];
  for (let i = 0; i < 3; i++) {
    const bx = cx - w * 0.3 + (w * 0.2) * i;
    const by = cy - h / 2 + h * 0.05;
    gfx.fillColor = bookColors[i];
    gfx.roundRect(bx, by, w * 0.12, h * 0.25, 2);
    gfx.fill();
  }
}

/** 椅腿 — 粗线条 */
export function drawChairLeg(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  for (const x of [-0.3, -0.1, 0.1, 0.3]) {
    gfx.moveTo(cx + w * x, cy - h / 2);
    gfx.lineTo(cx + w * x, cy + h / 2);
    gfx.stroke();
  }
  // 座面
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.4, cy - h / 2 - h * 0.08, w * 0.8, h * 0.12, 4);
  gfx.fill();
  gfx.stroke();
}

/** 地毯 — 填充 + 花纹 */
export function drawCarpet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  // 菱形花纹
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.15, cy);
  gfx.lineTo(cx, cy + h * 0.3);
  gfx.lineTo(cx - w * 0.15, cy);
  gfx.close();
  gfx.stroke();
}

/** 沙发 — 圆角靠背 + 坐垫 + 扶手 */
export function drawSofa(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h * 0.8, 8);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  // 靠背
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.3, 8);
  gfx.fill();
  gfx.stroke();
  // 坐垫
  gfx.roundRect(cx - w * 0.4, cy - h * 0.1, w * 0.8, h * 0.35, 8);
  gfx.fill();
  gfx.stroke();
  // 扶手
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.45, cy - h * 0.3, w * 0.1, h * 0.5, 4);
  gfx.fill();
  gfx.roundRect(cx + w * 0.35, cy - h * 0.3, w * 0.1, h * 0.5, 4);
  gfx.fill();
  // 坐垫分格线
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.1);
  gfx.lineTo(cx, cy + h * 0.25);
  gfx.stroke();
}

/** 仪表盘 — 填充 + 仪表圈 */
export function drawDashboard(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 6);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - w * 0.3, cy, w * 0.1);
  gfx.stroke();
  gfx.circle(cx + w * 0.3, cy, w * 0.1);
  gfx.stroke();
}

/** 方向盘 — 粗外圈 + 辐条 */
export function drawSteeringWheel(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 5;
  gfx.circle(cx, cy, w * 0.4);
  gfx.stroke();
  gfx.lineWidth = 3;
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  gfx.moveTo(cx, cy - w * 0.4);
  gfx.lineTo(cx, cy + w * 0.4);
  gfx.stroke();
  // 中心
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.1);
  gfx.fill();
}

/** 窗户 — 填充窗框 + 玻璃色 + 十字 */
export function drawWindow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 玻璃反光
  gfx.strokeColor = { r: 255, g: 255, b: 255, a: 60 };
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.3, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.1, cy - h * 0.1);
  gfx.stroke();
}

/** 门 — 填充 + 门把手 + 面板 */
export function drawDoor(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 5);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 5);
  gfx.fill();
  gfx.stroke();
  // 面板
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.roundRect(cx - w * 0.35, cy - h * 0.35, w * 0.7, h * 0.3, 3);
  gfx.stroke();
  gfx.roundRect(cx - w * 0.35, cy + h * 0.05, w * 0.7, h * 0.3, 3);
  gfx.stroke();
  // 门把手
  gfx.fillColor = { r: 200, g: 180, b: 60, a: 255 };
  gfx.circle(cx + w * 0.3, cy, w * 0.06);
  gfx.fill();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.stroke();
}

/** 树 — 填充树干 + 多层树冠 */
export function drawTree(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 树干
  gfx.fillColor = { r: 120, g: 80, b: 40, a: 255 };
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.08, cy, w * 0.16, h * 0.35, 3);
  gfx.fill();
  gfx.stroke();
  // 树冠（多层圆）
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.15, w * 0.35);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx - w * 0.15, cy - h * 0.05, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.15, cy - h * 0.05, w * 0.2);
  gfx.fill();
  gfx.stroke();
}

/** 路灯 — 灯杆 + 灯头 + 光晕 */
export function drawStreetLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy - h * 0.2);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  // 光晕
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 40 };
  gfx.circle(cx, cy - h * 0.3, w * 0.5);
  gfx.fill();
  // 灯头
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.3, w * 0.25);
  gfx.fill();
  gfx.stroke();
}

/** 人行道 — 填充 + 砖缝 */
export function drawSidewalk(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 3);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = cx - w / 2 + (w / 4) * i;
    gfx.moveTo(x, cy - h / 2);
    gfx.lineTo(x, cy + h / 2);
    gfx.stroke();
  }
}

/** 冰箱把手 — 粗线条 */
export function drawFridgeHandle(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 5;
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
}

/** 水渍 — 不规则填充 */
export function drawWaterStain(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy, w * 0.3);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.2, cy + h * 0.1, w * 0.15);
  gfx.fill();
  gfx.stroke();
}

/** 书桌 — 填充桌面 */
export function drawDesk(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 4);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
}

/** 书本 — 填充 + 书脊 */
export function drawBook(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 3);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx - w / 2 + w * 0.12, cy - h / 2);
  gfx.lineTo(cx - w / 2 + w * 0.12, cy + h / 2);
  gfx.stroke();
}

/** 香水 — 瓶身 + 喷头 + 高光 */
export function drawPerfume(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.05, w * 0.6, h * 0.45, 6);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.1, cy - h * 0.3, w * 0.2, h * 0.25, 3);
  gfx.fill();
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.12, cy + h * 0.08, w * 0.08);
}

/** 门槛 — 填充 */
export function drawThreshold(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 2);
  gfx.fill();
  gfx.stroke();
}

/** 地暖口 — 填充 + 格栅 */
export function drawHeatingVent(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    const y = cy - h / 2 + (h / 4) * i;
    gfx.moveTo(cx - w * 0.35, y);
    gfx.lineTo(cx + w * 0.35, y);
    gfx.stroke();
  }
}

/** 灯笼 — 填充主体 + 顶底装饰 + 高光 */
export function drawLantern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 光晕
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 35 };
  gfx.circle(cx, cy, w * 0.5);
  gfx.fill();
  // 主体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.3, w * 0.6, h * 0.6, 10);
  gfx.fill();
  gfx.stroke();
  // 顶底
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.2, cy - h * 0.4, w * 0.4, h * 0.1, 3);
  gfx.fill();
  gfx.roundRect(cx - w * 0.2, cy + h * 0.3, w * 0.4, h * 0.1, 3);
  gfx.fill();
  // 穗子
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  gfx.moveTo(cx, cy + h * 0.4);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.12, cy - h * 0.15, w * 0.08);
}

/** 雕花窗 — 填充 + 雕花圆 + 十字 */
export function drawCarvedWindow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  gfx.circle(cx, cy, w * 0.18);
  gfx.stroke();
}

/** 古锁 — 填充锁身 + 锁环 */
export function drawAncientLock(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.05, w * 0.6, h * 0.45, 5);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.circle(cx, cy - h * 0.18, w * 0.2);
  gfx.stroke();
}

/** 石柱 — 填充 + 柱头柱础 */
export function drawPillar(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 3);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.6, cy - h / 2, w * 1.2, h * 0.06, 2);
  gfx.fill();
  gfx.roundRect(cx - w * 0.6, cy + h / 2 - h * 0.06, w * 1.2, h * 0.06, 2);
  gfx.fill();
}

/** 壁画框 — 双层框 + 画内容 */
export function drawMuralFrame(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 4);
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 5;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.stroke();
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.44, cy - h * 0.44, w * 0.88, h * 0.88, 3);
  gfx.stroke();
  // 壁画内容（简单人像轮廓）
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 80 };
  gfx.circle(cx, cy - h * 0.1, w * 0.12);
  gfx.fill();
  gfx.roundRect(cx - w * 0.1, cy + h * 0.05, w * 0.2, h * 0.2, 3);
  gfx.fill();
}

/** 符文 — 发光符文图案 */
export function drawRune(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 光晕
  gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: 40 };
  gfx.circle(cx, cy, w * 0.45);
  gfx.fill();
  gfx.strokeColor = color;
  gfx.lineWidth = 2.5;
  gfx.moveTo(cx, cy - h * 0.35);
  gfx.lineTo(cx, cy + h * 0.35);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.35, cy);
  gfx.lineTo(cx + w * 0.35, cy);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.25, cy - h * 0.25);
  gfx.lineTo(cx + w * 0.25, cy + h * 0.25);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.25, cy - h * 0.25);
  gfx.lineTo(cx - w * 0.25, cy + h * 0.25);
  gfx.stroke();
  // 中心宝石
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.08);
  gfx.fill();
}

/** 显微镜 — 底座 + 镜筒 + 目镜 */
export function drawMicroscope(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.3, cy + h * 0.3, w * 0.6, h * 0.1, 3);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy + h * 0.3);
  gfx.lineTo(cx, cy - h * 0.15);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.25, w * 0.15);
  gfx.fill();
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.05, cy - h * 0.3, w * 0.05);
}

/** 芯片 — 填充 + 引脚 */
export function drawChip(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const x = cx - w / 2 + (w / 4) * i;
    gfx.moveTo(x, cy - h / 2);
    gfx.lineTo(x, cy - h * 0.6);
    gfx.stroke();
    gfx.moveTo(x, cy + h / 2);
    gfx.lineTo(x, cy + h * 0.6);
    gfx.stroke();
  }
  // 芯片标记圆点
  gfx.fillColor = lineColor;
  gfx.circle(cx - w * 0.3, cy - h * 0.3, w * 0.05);
  gfx.fill();
}

/** 电路纹 — 线路 + 节点 */
export function drawCircuit(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.4, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.1, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.1, cy);
  gfx.lineTo(cx + w * 0.2, cy);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.3, cy + h * 0.2);
  gfx.lineTo(cx + w * 0.1, cy + h * 0.2);
  gfx.lineTo(cx + w * 0.1, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.4, cy - h * 0.1);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.circle(cx - w * 0.1, cy - h * 0.3, 4);
  gfx.fill();
  gfx.circle(cx + w * 0.2, cy, 4);
  gfx.fill();
}

/** 平板电脑 — 填充 + 屏幕 */
export function drawTablet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 8);
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = { r: 30, g: 40, b: 60, a: 255 };
  gfx.roundRect(cx - w * 0.42, cy - h * 0.42, w * 0.84, h * 0.84, 5);
  gfx.fill();
}

/** 工具 — 手柄 + 工具头 */
export function drawTool(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w * 0.15, cy - h * 0.05, w * 0.3, h * 0.45, 4);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.25, cy - h * 0.4, w * 0.5, h * 0.35, 4);
  gfx.fill();
  gfx.stroke();
}

/** 星星 — 五角星填充 + 描边 + 高光 */
export function drawStar(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  const points = 5;
  const outerR = w * 0.5;
  const innerR = w * 0.2;
  gfx.moveTo(cx, cy - outerR);
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    gfx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  }
  gfx.close();
  gfx.fill();
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.08, cy - w * 0.15, w * 0.06);
}

/** 玩具熊 — 圆头 + 耳朵 + 身体 + 眼睛鼻子 */
export function drawTeddyBear(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 身体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy + h * 0.15, w * 0.32);
  gfx.fill();
  gfx.stroke();
  // 头部
  gfx.circle(cx, cy - h * 0.18, w * 0.28);
  gfx.fill();
  gfx.stroke();
  // 耳朵
  gfx.circle(cx - w * 0.25, cy - h * 0.35, w * 0.12);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.25, cy - h * 0.35, w * 0.12);
  gfx.fill();
  gfx.stroke();
  // 内耳
  gfx.fillColor = { r: 220, g: 170, b: 130, a: 255 };
  gfx.circle(cx - w * 0.25, cy - h * 0.35, w * 0.06);
  gfx.fill();
  gfx.circle(cx + w * 0.25, cy - h * 0.35, w * 0.06);
  gfx.fill();
  // 眼睛
  gfx.fillColor = { r: 30, g: 30, b: 30, a: 255 };
  gfx.circle(cx - w * 0.1, cy - h * 0.2, w * 0.04);
  gfx.fill();
  gfx.circle(cx + w * 0.1, cy - h * 0.2, w * 0.04);
  gfx.fill();
  // 鼻子
  gfx.fillColor = { r: 60, g: 40, b: 30, a: 255 };
  gfx.circle(cx, cy - h * 0.12, w * 0.05);
  gfx.fill();
}

/** 气球 — 椭圆体 + 三角结 + 弯曲绳子 + 高光 */
export function drawBalloon(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 绳子
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy + h * 0.15);
  gfx.lineTo(cx + w * 0.05, cy + h * 0.35);
  gfx.lineTo(cx - w * 0.03, cy + h * 0.5);
  gfx.stroke();
  // 气球主体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.15, w * 0.38);
  gfx.fill();
  gfx.stroke();
  // 结
  gfx.fillColor = lineColor;
  gfx.moveTo(cx - 4, cy + h * 0.15);
  gfx.lineTo(cx + 4, cy + h * 0.15);
  gfx.lineTo(cx, cy + h * 0.22);
  gfx.close();
  gfx.fill();
  // 高光
  cartoonHighlight(gfx, cx - w * 0.12, cy - h * 0.28, w * 0.1);
}

/** 花坛 — 填充边框 + 花朵 */
export function drawFlowerBed(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 5);
  gfx.fill();
  gfx.stroke();
  // 花朵
  const flowerColors = [
    { r: 255, g: 100, b: 120, a: 255 },
    { r: 255, g: 200, b: 80, a: 255 },
    { r: 200, g: 100, b: 255, a: 255 },
    { r: 100, g: 200, b: 255, a: 255 },
    { r: 255, g: 150, b: 100, a: 255 },
  ];
  for (let i = 0; i < 5; i++) {
    const x = cx - w * 0.38 + (w * 0.76 / 4) * i;
    gfx.fillColor = flowerColors[i];
    gfx.circle(x, cy - h * 0.1, w * 0.06);
    gfx.fill();
    gfx.fillColor = { r: 255, g: 220, b: 60, a: 255 };
    gfx.circle(x, cy - h * 0.1, w * 0.025);
    gfx.fill();
  }
}

// ============================================
// 新增卡通装饰元素
// ============================================

/** 卡通猫咪 — 圆头 + 三角耳 + 眼睛 + 胡须 */
export function drawCat(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 身体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy + h * 0.1, w * 0.3);
  gfx.fill();
  gfx.stroke();
  // 头
  gfx.circle(cx, cy - h * 0.15, w * 0.25);
  gfx.fill();
  gfx.stroke();
  // 三角耳
  gfx.moveTo(cx - w * 0.22, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.12, cy - h * 0.42);
  gfx.lineTo(cx - w * 0.04, cy - h * 0.28);
  gfx.close();
  gfx.fill();
  gfx.stroke();
  gfx.moveTo(cx + w * 0.04, cy - h * 0.28);
  gfx.lineTo(cx + w * 0.12, cy - h * 0.42);
  gfx.lineTo(cx + w * 0.22, cy - h * 0.3);
  gfx.close();
  gfx.fill();
  gfx.stroke();
  // 眼睛
  gfx.fillColor = { r: 40, g: 180, b: 80, a: 255 };
  gfx.circle(cx - w * 0.08, cy - h * 0.17, w * 0.05);
  gfx.fill();
  gfx.circle(cx + w * 0.08, cy - h * 0.17, w * 0.05);
  gfx.fill();
  // 瞳孔
  gfx.fillColor = { r: 20, g: 20, b: 20, a: 255 };
  gfx.circle(cx - w * 0.08, cy - h * 0.17, w * 0.025);
  gfx.fill();
  gfx.circle(cx + w * 0.08, cy - h * 0.17, w * 0.025);
  gfx.fill();
  // 鼻子
  gfx.fillColor = { r: 255, g: 150, b: 150, a: 255 };
  gfx.circle(cx, cy - h * 0.1, w * 0.03);
  gfx.fill();
  // 胡须
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w * 0.25, cy - h * 0.12);
  gfx.lineTo(cx - w * 0.1, cy - h * 0.1);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.1, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.25, cy - h * 0.12);
  gfx.stroke();
}

/** 小黄鸭 — 圆身 + 扁嘴 + 眼睛 */
export function drawRubberDuck(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const yellow = { r: 255, g: 220, b: 50, a: 255 };
  // 身体
  gfx.fillColor = yellow;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy + h * 0.05, w * 0.35);
  gfx.fill();
  gfx.stroke();
  // 头
  gfx.circle(cx + w * 0.05, cy - h * 0.22, w * 0.2);
  gfx.fill();
  gfx.stroke();
  // 扁嘴
  gfx.fillColor = { r: 255, g: 160, b: 40, a: 255 };
  gfx.roundRect(cx + w * 0.18, cy - h * 0.22, w * 0.18, h * 0.08, 3);
  gfx.fill();
  gfx.stroke();
  // 眼睛
  gfx.fillColor = { r: 20, g: 20, b: 20, a: 255 };
  gfx.circle(cx + w * 0.08, cy - h * 0.27, w * 0.035);
  gfx.fill();
}

/** 向日葵 — 花瓣 + 花心 + 茎 */
export function drawSunflower(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 茎
  gfx.strokeColor = { r: 60, g: 140, b: 40, a: 255 };
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy + h * 0.1);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  // 叶片
  gfx.fillColor = { r: 80, g: 160, b: 50, a: 255 };
  gfx.circle(cx - w * 0.15, cy + h * 0.35, w * 0.1);
  gfx.fill();
  gfx.circle(cx + w * 0.15, cy + h * 0.25, w * 0.1);
  gfx.fill();
  // 花瓣
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI * 2) / 10;
    const px = cx + Math.cos(angle) * w * 0.25;
    const py = cy - h * 0.05 + Math.sin(angle) * w * 0.25;
    gfx.circle(px, py, w * 0.1);
    gfx.fill();
    gfx.stroke();
  }
  // 花心
  gfx.fillColor = { r: 100, g: 60, b: 20, a: 255 };
  gfx.circle(cx, cy - h * 0.05, w * 0.15);
  gfx.fill();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.stroke();
}

/** 云朵 — 多圆组合 */
export function drawCloud(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - w * 0.2, cy, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.1, cy - h * 0.05, w * 0.25);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.25, cy + h * 0.05, w * 0.15);
  gfx.fill();
  gfx.stroke();
  // 填充中间缝隙
  gfx.fillColor = color;
  gfx.circle(cx, cy + h * 0.05, w * 0.2);
  gfx.fill();
}

/** 蝴蝶 — 翅膀 + 身体 */
export function drawButterfly(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 翅膀
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - w * 0.2, cy - h * 0.1, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.2, cy - h * 0.1, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx - w * 0.15, cy + h * 0.1, w * 0.15);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.15, cy + h * 0.1, w * 0.15);
  gfx.fill();
  gfx.stroke();
  // 身体
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.03, cy - h * 0.15, w * 0.06, h * 0.3, 2);
  gfx.fill();
  // 触角
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.15);
  gfx.lineTo(cx - w * 0.1, cy - h * 0.3);
  gfx.stroke();
  gfx.moveTo(cx, cy - h * 0.15);
  gfx.lineTo(cx + w * 0.1, cy - h * 0.3);
  gfx.stroke();
}

/** 彩虹弧 — 多层弧线 */
export function drawRainbow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const colors = [
    { r: 255, g: 80, b: 80, a: 200 },
    { r: 255, g: 160, b: 50, a: 200 },
    { r: 255, g: 220, b: 50, a: 200 },
    { r: 80, g: 200, b: 80, a: 200 },
    { r: 80, g: 150, b: 255, a: 200 },
    { r: 160, g: 80, b: 200, a: 200 },
  ];
  for (let i = 0; i < colors.length; i++) {
    gfx.strokeColor = colors[i];
    gfx.lineWidth = 3;
    const r = w * 0.4 - i * w * 0.05;
    gfx.moveTo(cx - r, cy);
    gfx.arc(cx, cy, r, Math.PI, 0, false);
    gfx.stroke();
  }
}

// ============================================
// 区域图案绘制函数（Zone Pattern Drawers）
// ============================================

/** 锁图案 */
export function drawLock(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  const lockW = w * 0.5;
  const lockH = h * 0.6;
  gfx.roundRect(cx - lockW / 2, cy - lockH / 2 + h * 0.1, lockW, lockH, 4);
  gfx.stroke();
  const radius = w * 0.2;
  gfx.moveTo(cx - radius, cy - lockH / 2 + h * 0.1);
  gfx.arc(cx, cy - lockH / 2 + h * 0.1, radius, Math.PI, 0, false);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.circle(cx, cy + h * 0.05, w * 0.05);
  gfx.fill();
}

/** 摄像头图案 */
export function drawCamera(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  const camW = w * 0.7;
  const camH = h * 0.5;
  gfx.roundRect(cx - camW / 2, cy - camH / 2, camW, camH, 6);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.15);
  gfx.fill();
  gfx.strokeColor = lineColor;
  gfx.circle(cx, cy, w * 0.15);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.roundRect(cx + w * 0.2, cy - h * 0.15, w * 0.1, h * 0.1, 2);
  gfx.fill();
}

/** 水龙头图案 */
export function drawFaucet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.3, cy - h * 0.1);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.circle(cx + w * 0.3, cy - h * 0.1, w * 0.05);
  gfx.fill();
  gfx.circle(cx + w * 0.3, cy + h * 0.1, w * 0.03);
  gfx.fill();
  gfx.circle(cx + w * 0.3, cy + h * 0.2, w * 0.04);
  gfx.fill();
}

/** 雕花图案 */
export function drawCarving(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.circle(cx, cy, w * 0.15);
  gfx.stroke();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    gfx.circle(cx + Math.cos(angle) * w * 0.25, cy + Math.sin(angle) * w * 0.25, w * 0.08);
    gfx.stroke();
  }
  gfx.lineWidth = 1;
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.8, 2);
  gfx.stroke();
}

/** 扬声器图案 */
export function drawSpeaker(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  const topW = w * 0.3;
  const botW = w * 0.6;
  const speakerH = h * 0.6;
  gfx.moveTo(cx - topW / 2, cy - speakerH / 2);
  gfx.lineTo(cx + topW / 2, cy - speakerH / 2);
  gfx.lineTo(cx + botW / 2, cy + speakerH / 2);
  gfx.lineTo(cx - botW / 2, cy + speakerH / 2);
  gfx.close();
  gfx.fill();
  gfx.stroke();
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const radius = w * 0.15 * i;
    gfx.moveTo(cx + botW / 2 + radius * 0.5, cy - radius * 0.3);
    gfx.arc(cx + botW / 2, cy, radius, -Math.PI / 3, Math.PI / 3, false);
    gfx.stroke();
  }
}

/** 把手图案 */
export function drawHandle(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  const handleW = w * 0.4;
  const handleH = h * 0.3;
  gfx.moveTo(cx - handleW / 2, cy + handleH / 2);
  gfx.lineTo(cx - handleW / 2, cy - handleH / 4);
  gfx.arc(cx, cy - handleH / 4, handleW / 2, Math.PI, 0, false);
  gfx.lineTo(cx + handleW / 2, cy + handleH / 2);
  gfx.stroke();
  gfx.fillColor = color;
  gfx.roundRect(cx - w * 0.15, cy + handleH / 2, w * 0.3, h * 0.1, 2);
  gfx.fill();
}

/** 传感器图案 */
export function drawSensor(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.2, cy);
  gfx.lineTo(cx, cy + h * 0.3);
  gfx.lineTo(cx - w * 0.2, cy);
  gfx.close();
  gfx.stroke();
  gfx.lineWidth = 1;
  for (let i = 1; i <= 2; i++) {
    const offset = i * w * 0.1;
    gfx.moveTo(cx, cy - h * 0.3 - offset);
    gfx.lineTo(cx + w * 0.2 + offset * 0.5, cy);
    gfx.lineTo(cx, cy + h * 0.3 + offset);
    gfx.lineTo(cx - w * 0.2 - offset * 0.5, cy);
    gfx.close();
    gfx.stroke();
  }
}

/** 窗户图案 */
export function drawWindowPattern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.stroke();
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  gfx.lineWidth = 3;
  gfx.moveTo(cx - w / 2 - w * 0.05, cy + h / 2);
  gfx.lineTo(cx + w / 2 + w * 0.05, cy + h / 2);
  gfx.stroke();
}

/** 调料罐 — 罐身 + 盖子 + 标签 */
export function drawSpiceJar(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  cartoonShadow(gfx, cx, cy, w, h, 4);
  // 罐身
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h * 0.3, w, h * 0.7, 4);
  gfx.fill();
  gfx.stroke();
  // 盖子
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.4, cy - h / 2, w * 0.8, h * 0.2, 3);
  gfx.fill();
  // 标签
  gfx.fillColor = { r: 255, g: 255, b: 240, a: 200 };
  gfx.roundRect(cx - w * 0.3, cy, w * 0.6, h * 0.25, 2);
  gfx.fill();
  cartoonHighlight(gfx, cx - w * 0.2, cy - h * 0.15, w * 0.1);
}

/** 时钟 — 圆盘 + 指针 + 刻度 */
export function drawClock(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const r = Math.min(w, h) / 2;
  // 阴影
  gfx.fillColor = { r: 0, g: 0, b: 0, a: 30 };
  gfx.circle(cx + 2, cy + 2, r);
  gfx.fill();
  // 表盘
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy, r);
  gfx.fill();
  gfx.stroke();
  // 12点刻度
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const inner = r * 0.8;
    const outer = r * 0.95;
    gfx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    gfx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    gfx.stroke();
  }
  // 时针
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy);
  gfx.lineTo(cx + r * 0.3, cy - r * 0.4);
  gfx.stroke();
  // 分针
  gfx.lineWidth = 2;
  gfx.moveTo(cx, cy);
  gfx.lineTo(cx - r * 0.1, cy - r * 0.6);
  gfx.stroke();
  // 中心点
  gfx.fillColor = lineColor;
  gfx.circle(cx, cy, r * 0.08);
  gfx.fill();
}

/** 爱心 — 卡通心形 */
export function drawHeart(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const s = Math.min(w, h);
  // 左半圆
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - s * 0.2, cy - s * 0.1, s * 0.3);
  gfx.fill();
  gfx.stroke();
  // 右半圆
  gfx.circle(cx + s * 0.2, cy - s * 0.1, s * 0.3);
  gfx.fill();
  gfx.stroke();
  // 底部三角
  gfx.moveTo(cx - s * 0.42, cy);
  gfx.lineTo(cx, cy + s * 0.4);
  gfx.lineTo(cx + s * 0.42, cy);
  gfx.fill();
  gfx.stroke();
  // 高光
  cartoonHighlight(gfx, cx - s * 0.15, cy - s * 0.2, s * 0.08);
}

/** 肥皂 — 椭圆皂体 + 泡沫 */
export function drawSoap(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 皂体（用圆角矩形模拟椭圆）
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(w, h) * 0.4);
  gfx.fill();
  gfx.stroke();
  // 泡沫
  gfx.fillColor = { r: 255, g: 255, b: 255, a: 180 };
  gfx.circle(cx - w * 0.15, cy - h * 0.3, w * 0.1);
  gfx.fill();
  gfx.circle(cx + w * 0.1, cy - h * 0.35, w * 0.07);
  gfx.fill();
  gfx.circle(cx + w * 0.2, cy - h * 0.2, w * 0.05);
  gfx.fill();
  cartoonHighlight(gfx, cx - w * 0.15, cy - h * 0.05, w * 0.12);
}

/** 毛巾 — 横杆 + 垂挂毛巾 */
export function drawTowel(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 横杆
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.moveTo(cx - w / 2, cy - h / 2);
  gfx.lineTo(cx + w / 2, cy - h / 2);
  gfx.stroke();
  // 毛巾主体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.35, cy - h * 0.4, w * 0.7, h * 0.8, 4);
  gfx.fill();
  gfx.stroke();
  // 条纹装饰
  gfx.strokeColor = { r: color.r - 30, g: color.g - 30, b: color.b - 30, a: 100 };
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx - w * 0.3, cy);
  gfx.lineTo(cx + w * 0.3, cy);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.3, cy + h * 0.15);
  gfx.lineTo(cx + w * 0.3, cy + h * 0.15);
  gfx.stroke();
}

/** 小鸟 — 圆身 + 三角嘴 + 小翅膀 */
export function drawBird(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  const s = Math.min(w, h);
  // 身体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy, s * 0.4);
  gfx.fill();
  gfx.stroke();
  // 嘴巴
  gfx.fillColor = { r: 255, g: 180, b: 60, a: 255 };
  gfx.moveTo(cx + s * 0.35, cy - s * 0.05);
  gfx.lineTo(cx + s * 0.55, cy);
  gfx.lineTo(cx + s * 0.35, cy + s * 0.05);
  gfx.close();
  gfx.fill();
  // 翅膀
  gfx.fillColor = { r: color.r - 30, g: color.g - 30, b: color.b - 30, a: 255 };
  gfx.circle(cx - s * 0.15, cy - s * 0.1, s * 0.18);
  gfx.fill();
  // 眼睛
  gfx.fillColor = { r: 30, g: 30, b: 30, a: 255 };
  gfx.circle(cx + s * 0.15, cy - s * 0.1, s * 0.05);
  gfx.fill();
}

/** 浇水壶 — 壶身 + 壶嘴 + 把手 */
export function drawWateringCan(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 壶身
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.35, cy - h * 0.2, w * 0.7, h * 0.6, 4);
  gfx.fill();
  gfx.stroke();
  // 壶嘴
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.moveTo(cx + w * 0.35, cy);
  gfx.lineTo(cx + w * 0.5, cy - h * 0.3);
  gfx.stroke();
  // 把手
  gfx.moveTo(cx - w * 0.35, cy - h * 0.1);
  gfx.lineTo(cx - w * 0.5, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.35, cy - h * 0.3);
  gfx.stroke();
  cartoonHighlight(gfx, cx - w * 0.1, cy - h * 0.05, w * 0.1);
}
