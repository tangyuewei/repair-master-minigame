import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';

/**
 * 装饰元素绘制函数库
 * 每个函数使用 ParticleGraphics 接口绘制简约卡通风格的装饰元素
 */

/** 灶台 */
export function drawStove(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 灶台主体
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();

  // 炉灶圆圈
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - w * 0.2, cy, w * 0.12);
  gfx.stroke();
  gfx.circle(cx + w * 0.2, cy, w * 0.12);
  gfx.stroke();
}

/** 锅铲架 */
export function drawPotRack(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  // 横杆
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 挂钩
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.3, cy);
  gfx.lineTo(cx - w * 0.3, cy + h * 0.3);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.3, cy);
  gfx.lineTo(cx + w * 0.3, cy + h * 0.3);
  gfx.stroke();
}

/** 暖光灯 */
export function drawLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 灯罩
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 光线
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const x1 = cx + Math.cos(angle) * w * 0.5;
    const y1 = cy + Math.sin(angle) * w * 0.5;
    const x2 = cx + Math.cos(angle) * w * 0.7;
    const y2 = cy + Math.sin(angle) * w * 0.7;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
}

/** 瓷砖花纹 */
export function drawTilePattern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  // 十字形装饰
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  // 对角线
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w * 0.3, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.3, cy + h * 0.3);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.3, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.3, cy + h * 0.3);
  gfx.stroke();
}

/** 浴缸 */
export function drawBathtub(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 浴缸主体（圆角矩形）
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 20);
  gfx.fill();
  gfx.stroke();
  // 内部线条
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w * 0.35, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.35, cy - h * 0.1);
  gfx.stroke();
}

/** 花洒 */
export function drawShowerHead(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 花洒头
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy - h * 0.3, w * 0.3);
  gfx.fill();
  gfx.stroke();
  // 水管
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
  // 水滴
  gfx.fillColor = lineColor;
  gfx.circle(cx - w * 0.15, cy + h * 0.2, 2);
  gfx.circle(cx + w * 0.15, cy + h * 0.25, 2);
  gfx.fill();
}

/** 镜子 */
export function drawMirror(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 镜框
  gfx.fillColor = lineColor;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  // 镜面
  gfx.fillColor = color;
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.8, 4);
  gfx.fill();
}

/** 车窗框 */
export function drawWindowFrame(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  // 外框
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 12);
  gfx.stroke();
  // 中间分隔线
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
}

/** 后视镜 */
export function drawRearviewMirror(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 镜面（椭圆形）
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 支架
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy + w * 0.4);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
}

/** 阳光 */
export function drawSun(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 太阳主体
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.3);
  gfx.fill();
  // 光线
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12;
    const x1 = cx + Math.cos(angle) * w * 0.35;
    const y1 = cy + Math.sin(angle) * w * 0.35;
    const x2 = cx + Math.cos(angle) * w * 0.5;
    const y2 = cy + Math.sin(angle) * w * 0.5;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
}

/** 砖墙纹理 */
export function drawBrickWall(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  // 横向砖缝
  for (let i = 0; i < 4; i++) {
    const y = cy - h / 2 + (h / 4) * i;
    gfx.moveTo(cx - w / 2, y);
    gfx.lineTo(cx + w / 2, y);
    gfx.stroke();
  }
  // 纵向砖缝（交错）
  for (let i = 0; i < 3; i++) {
    const y1 = cy - h / 2 + (h / 4) * i;
    const y2 = cy - h / 2 + (h / 4) * (i + 1);
    const offsetX = i % 2 === 0 ? -w * 0.2 : w * 0.2;
    gfx.moveTo(cx + offsetX, y1);
    gfx.lineTo(cx + offsetX, y2);
    gfx.stroke();
  }
}

/** 藤蔓 */
export function drawVine(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 主藤
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  // 叶子
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const y = cy - h * 0.3 + (h * 0.3) * i;
    const side = i % 2 === 0 ? -1 : 1;
    gfx.circle(cx + side * w * 0.3, y, w * 0.15);
    gfx.fill();
    gfx.stroke();
  }
}

/** 壁灯 */
export function drawWallLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 灯罩
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.3, cy - h * 0.2, w * 0.6, h * 0.4, 6);
  gfx.fill();
  gfx.stroke();
  // 支架
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.moveTo(cx, cy + h * 0.2);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
}

/** 花盆 */
export function drawFlowerPot(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 花盆
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w * 0.4, cy, w * 0.8, h * 0.5, 4);
  gfx.fill();
  gfx.stroke();
  // 花朵
  gfx.fillColor = lineColor;
  gfx.circle(cx, cy - h * 0.2, w * 0.25);
  gfx.fill();
  gfx.fillColor = color;
  gfx.circle(cx, cy - h * 0.2, w * 0.15);
  gfx.fill();
}

/** 栏杆 */
export function drawRailing(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 3;
  // 横杆
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 竖杆
  gfx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = cx - w / 2 + (w / 5) * i;
    gfx.moveTo(x, cy - h * 0.3);
    gfx.lineTo(x, cy + h * 0.3);
    gfx.stroke();
  }
}

/** 晾衣绳 */
export function drawClothesline(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  // 绳子
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  // 衣服（简单的矩形）
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.3, cy, w * 0.15, h * 2);
  gfx.fill();
  gfx.rect(cx + w * 0.1, cy, w * 0.15, h * 2);
  gfx.fill();
}

/** 化妆品 */
export function drawMakeup(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 瓶身
  gfx.roundRect(cx - w * 0.3, cy - h * 0.1, w * 0.6, h * 0.6, 4);
  gfx.fill();
  gfx.stroke();
  // 瓶盖
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.2, cy - h * 0.4, w * 0.4, h * 0.3, 2);
  gfx.fill();
  gfx.stroke();
}

/** 花瓶 */
export function drawVase(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 瓶身（椭圆形）
  gfx.circle(cx, cy + h * 0.1, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 瓶口
  gfx.roundRect(cx - w * 0.2, cy - h * 0.4, w * 0.4, h * 0.2, 3);
  gfx.fill();
  gfx.stroke();
}

/** 手机 */
export function drawPhone(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 手机外壳
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  // 屏幕
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.7, 4);
  gfx.fill();
}

/** 耳机 */
export function drawHeadphones(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 3;
  // 头带
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx - w * 0.4, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.4, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  // 耳罩
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx - w * 0.4, cy, w * 0.2);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.4, cy, w * 0.2);
  gfx.fill();
  gfx.stroke();
}

/** 铅笔 */
export function drawPencil(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 笔身
  gfx.rect(cx - w / 2, cy - h * 0.3, w, h * 0.6);
  gfx.fill();
  gfx.stroke();
  // 笔尖
  gfx.fillColor = lineColor;
  gfx.moveTo(cx - w / 2, cy + h * 0.3);
  gfx.lineTo(cx + w / 2, cy + h * 0.3);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.close();
  gfx.fill();
}

/** 磁铁 */
export function drawMagnet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // U形磁铁
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  gfx.fillColor = lineColor;
  gfx.circle(cx, cy, w * 0.2);
  gfx.fill();
}

/** 便签 */
export function drawStickyNote(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  // 便签纸
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 文字线条
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const y = cy - h * 0.2 + (h * 0.2) * i;
    gfx.moveTo(cx - w * 0.3, y);
    gfx.lineTo(cx + w * 0.3, y);
    gfx.stroke();
  }
}

/** 水果磁贴 */
export function drawFruitMagnet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 水果（圆形）
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 叶子
  gfx.fillColor = lineColor;
  gfx.circle(cx + w * 0.2, cy - w * 0.3, w * 0.1);
  gfx.fill();
}

/** 吸顶灯 */
export function drawCeilingLight(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 灯罩
  gfx.circle(cx, cy, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 光线
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const x1 = cx + Math.cos(angle) * w * 0.45;
    const y1 = cy + Math.sin(angle) * w * 0.45;
    const x2 = cx + Math.cos(angle) * w * 0.6;
    const y2 = cy + Math.sin(angle) * w * 0.6;
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.stroke();
  }
}

/** 蛛网 */
export function drawSpiderWeb(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  // 辐射线
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const x = cx + Math.cos(angle) * w * 0.5;
    const y = cy + Math.sin(angle) * w * 0.5;
    gfx.moveTo(cx, cy);
    gfx.lineTo(x, y);
    gfx.stroke();
  }
  // 同心圆
  for (let r = 1; r <= 3; r++) {
    gfx.circle(cx, cy, (w * 0.5 * r) / 3);
    gfx.stroke();
  }
}

/** 楼梯 */
export function drawStaircase(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 台阶
  for (let i = 0; i < 5; i++) {
    const y = cy - h / 2 + (h / 5) * i;
    const x = cx - w / 2 + (w / 5) * i;
    gfx.moveTo(x, y);
    gfx.lineTo(x + w / 5, y);
    gfx.lineTo(x + w / 5, y + h / 5);
    gfx.stroke();
  }
}

/** 挂画 */
export function drawPainting(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 画框
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 画面内容（简单的山形）
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx - w * 0.3, cy + h * 0.2);
  gfx.lineTo(cx, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.3, cy + h * 0.2);
  gfx.stroke();
}

/** 键盘 */
export function drawKeyboard(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 键盘主体
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 6);
  gfx.fill();
  gfx.stroke();
  // 按键
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      const x = cx - w * 0.4 + (w * 0.8 / 8) * j;
      const y = cy - h * 0.3 + (h * 0.6 / 4) * i;
      gfx.rect(x, y, w * 0.08, h * 0.12);
      gfx.stroke();
    }
  }
}

/** 鼠标 */
export function drawMouse(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 鼠标主体
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  // 中键
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy);
  gfx.stroke();
}

/** 咖啡杯 */
export function drawCoffeeCup(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 杯身
  gfx.roundRect(cx - w * 0.3, cy - h * 0.1, w * 0.6, h * 0.5, 4);
  gfx.fill();
  gfx.stroke();
  // 把手
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx + w * 0.35, cy + h * 0.1, w * 0.15);
  gfx.stroke();
  // 蒸汽
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w * 0.1, cy - h * 0.2);
  gfx.lineTo(cx - w * 0.1, cy - h * 0.4);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.1, cy - h * 0.2);
  gfx.lineTo(cx + w * 0.1, cy - h * 0.4);
  gfx.stroke();
}

/** 木纹 */
export function drawWoodGrain(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  // 木纹线条
  for (let i = 0; i < 3; i++) {
    const y = cy - h * 0.3 + (h * 0.3) * i;
    gfx.moveTo(cx - w / 2, y);
    gfx.lineTo(cx + w / 2, y);
    gfx.stroke();
  }
  // 木结
  gfx.strokeColor = color;
  gfx.lineWidth = 1;
  gfx.circle(cx + w * 0.2, cy, w * 0.05);
  gfx.stroke();
}

/** 踢脚线 */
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
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
}

/** 书架 */
export function drawBookshelf(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 外框
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.stroke();
  // 隔板
  for (let i = 1; i < 3; i++) {
    const y = cy - h / 2 + (h / 3) * i;
    gfx.moveTo(cx - w / 2, y);
    gfx.lineTo(cx + w / 2, y);
    gfx.stroke();
  }
}

/** 椅腿 */
export function drawChairLeg(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  // 四条腿
  gfx.moveTo(cx - w * 0.3, cy - h / 2);
  gfx.lineTo(cx - w * 0.3, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.3, cy - h / 2);
  gfx.lineTo(cx + w * 0.3, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.15, cy - h / 2);
  gfx.lineTo(cx - w * 0.15, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.15, cy - h / 2);
  gfx.lineTo(cx + w * 0.15, cy + h / 2);
  gfx.stroke();
}

/** 地毯 */
export function drawCarpet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  // 花纹
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w * 0.3, cy);
  gfx.lineTo(cx + w * 0.3, cy);
  gfx.stroke();
}

/** 沙发 */
export function drawSofa(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 座位
  gfx.roundRect(cx - w * 0.4, cy - h * 0.1, w * 0.8, h * 0.4, 6);
  gfx.fill();
  gfx.stroke();
  // 靠背
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.3, 6);
  gfx.fill();
  gfx.stroke();
}

/** 仪表盘 */
export function drawDashboard(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 仪表
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.circle(cx - w * 0.3, cy, w * 0.08);
  gfx.stroke();
  gfx.circle(cx + w * 0.3, cy, w * 0.08);
  gfx.stroke();
}

/** 方向盘 */
export function drawSteeringWheel(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 3;
  // 外圈
  gfx.circle(cx, cy, w * 0.4);
  gfx.stroke();
  // 辐条
  gfx.lineWidth = 2;
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  gfx.moveTo(cx, cy - w * 0.4);
  gfx.lineTo(cx, cy + w * 0.4);
  gfx.stroke();
}

/** 窗户 */
export function drawWindow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 窗框
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 十字分隔
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
}

/** 门 */
export function drawDoor(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 门框
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 门把手
  gfx.fillColor = lineColor;
  gfx.circle(cx + w * 0.3, cy, w * 0.05);
  gfx.fill();
}

/** 树 */
export function drawTree(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  // 树干
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.1, cy, w * 0.2, h * 0.4);
  gfx.fill();
  // 树冠
  gfx.fillColor = color;
  gfx.circle(cx, cy - h * 0.2, w * 0.4);
  gfx.fill();
}

/** 路灯 */
export function drawStreetLamp(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  // 灯杆
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
  // 灯头
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.circle(cx, cy - h * 0.3, w * 0.3);
  gfx.fill();
  gfx.stroke();
}

/** 人行道 */
export function drawSidewalk(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 砖缝
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = cx - w / 2 + (w / 4) * i;
    gfx.moveTo(x, cy - h / 2);
    gfx.lineTo(x, cy + h / 2);
    gfx.stroke();
  }
}

/** 冰箱把手 */
export function drawFridgeHandle(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 4;
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
}

/** 水渍 */
export function drawWaterStain(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  // 不规则形状
  gfx.circle(cx, cy, w * 0.3);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.2, cy + h * 0.1, w * 0.15);
  gfx.fill();
  gfx.stroke();
}

/** 书桌 */
export function drawDesk(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 桌面
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
}

/** 书本 */
export function drawBook(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 书脊
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx - w / 2 + w * 0.1, cy - h / 2);
  gfx.lineTo(cx - w / 2 + w * 0.1, cy + h / 2);
  gfx.stroke();
}

/** 香水 */
export function drawPerfume(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 瓶身
  gfx.roundRect(cx - w * 0.3, cy - h * 0.1, w * 0.6, h * 0.5, 4);
  gfx.fill();
  gfx.stroke();
  // 喷头
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.1, cy - h * 0.3, w * 0.2, h * 0.2);
  gfx.fill();
  gfx.stroke();
}

/** 门槛 */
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
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
}

/** 地暖口 */
export function drawHeatingVent(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 格栅
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = cy - h / 2 + (h / 4) * i;
    gfx.moveTo(cx - w * 0.4, y);
    gfx.lineTo(cx + w * 0.4, y);
    gfx.stroke();
  }
}

/** 灯笼 */
export function drawLantern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 灯笼主体
  gfx.roundRect(cx - w * 0.3, cy - h * 0.3, w * 0.6, h * 0.6, 8);
  gfx.fill();
  gfx.stroke();
  // 顶底装饰
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.2, cy - h * 0.4, w * 0.4, h * 0.1);
  gfx.fill();
  gfx.rect(cx - w * 0.2, cy + h * 0.3, w * 0.4, h * 0.1);
  gfx.fill();
}

/** 雕花窗 */
export function drawCarvedWindow(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 窗框
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 6);
  gfx.fill();
  gfx.stroke();
  // 雕花（简单的十字 + 圆）
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  gfx.circle(cx, cy, w * 0.2);
  gfx.stroke();
}

/** 古锁 */
export function drawAncientLock(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 锁身
  gfx.roundRect(cx - w * 0.3, cy - h * 0.1, w * 0.6, h * 0.5, 4);
  gfx.fill();
  gfx.stroke();
  // 锁环
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  gfx.circle(cx, cy - h * 0.2, w * 0.2);
  gfx.stroke();
}

/** 石柱 */
export function drawPillar(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 柱身
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 柱头柱础
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.6, cy - h / 2, w * 1.2, h * 0.08);
  gfx.fill();
  gfx.rect(cx - w * 0.6, cy + h / 2 - h * 0.08, w * 1.2, h * 0.08);
  gfx.fill();
}

/** 壁画框 */
export function drawMuralFrame(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 4;
  // 外框
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.stroke();
  // 内框
  gfx.lineWidth = 2;
  gfx.rect(cx - w * 0.45, cy - h * 0.45, w * 0.9, h * 0.9);
  gfx.stroke();
}

/** 符文 */
export function drawRune(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 2;
  // 简单的符文图案（十字 + 对角线）
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy + h * 0.4);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.4, cy);
  gfx.lineTo(cx + w * 0.4, cy);
  gfx.stroke();
  gfx.moveTo(cx - w * 0.3, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.3, cy + h * 0.3);
  gfx.stroke();
  gfx.moveTo(cx + w * 0.3, cy - h * 0.3);
  gfx.lineTo(cx - w * 0.3, cy + h * 0.3);
  gfx.stroke();
}

/** 显微镜 */
export function drawMicroscope(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 3;
  // 底座
  gfx.fillColor = color;
  gfx.rect(cx - w * 0.3, cy + h * 0.3, w * 0.6, h * 0.1);
  gfx.fill();
  gfx.stroke();
  // 镜筒
  gfx.moveTo(cx, cy + h * 0.3);
  gfx.lineTo(cx, cy - h * 0.2);
  gfx.stroke();
  // 目镜
  gfx.fillColor = color;
  gfx.circle(cx, cy - h * 0.3, w * 0.15);
  gfx.fill();
  gfx.stroke();
}

/** 芯片 */
export function drawChip(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 芯片主体
  gfx.rect(cx - w / 2, cy - h / 2, w, h);
  gfx.fill();
  gfx.stroke();
  // 引脚
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = cx - w / 2 + (w / 4) * i;
    gfx.moveTo(x, cy - h / 2);
    gfx.lineTo(x, cy - h * 0.6);
    gfx.stroke();
    gfx.moveTo(x, cy + h / 2);
    gfx.lineTo(x, cy + h * 0.6);
    gfx.stroke();
  }
}

/** 电路纹 */
export function drawCircuit(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = color;
  gfx.lineWidth = 1.5;
  // 电路线条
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
  // 节点
  gfx.fillColor = color;
  gfx.circle(cx - w * 0.1, cy - h * 0.3, 3);
  gfx.circle(cx + w * 0.2, cy, 3);
  gfx.fill();
}

/** 平板电脑 */
export function drawTablet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 平板外壳
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
  gfx.fill();
  gfx.stroke();
  // 屏幕
  gfx.fillColor = lineColor;
  gfx.roundRect(cx - w * 0.42, cy - h * 0.42, w * 0.84, h * 0.84, 4);
  gfx.fill();
}

/** 工具 */
export function drawTool(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 工具手柄
  gfx.roundRect(cx - w * 0.15, cy - h * 0.1, w * 0.3, h * 0.5, 3);
  gfx.fill();
  gfx.stroke();
  // 工具头
  gfx.fillColor = lineColor;
  gfx.rect(cx - w * 0.25, cy - h * 0.4, w * 0.5, h * 0.3);
  gfx.fill();
  gfx.stroke();
}

/** 星星 */
export function drawStar(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  const points = 5;
  const outerRadius = w * 0.5;
  const innerRadius = w * 0.2;
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) {
      gfx.moveTo(px, py);
    } else {
      gfx.lineTo(px, py);
    }
  }
  gfx.close();
  gfx.fill();
  gfx.stroke();
}

/** 玩具熊 */
export function drawTeddyBear(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 头部
  gfx.circle(cx, cy - h * 0.2, w * 0.3);
  gfx.fill();
  gfx.stroke();
  // 耳朵
  gfx.circle(cx - w * 0.25, cy - h * 0.35, w * 0.1);
  gfx.fill();
  gfx.stroke();
  gfx.circle(cx + w * 0.25, cy - h * 0.35, w * 0.1);
  gfx.fill();
  gfx.stroke();
  // 身体
  gfx.circle(cx, cy + h * 0.15, w * 0.35);
  gfx.fill();
  gfx.stroke();
}

/** 气球 */
export function drawBalloon(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 气球主体
  gfx.circle(cx, cy - h * 0.2, w * 0.4);
  gfx.fill();
  gfx.stroke();
  // 绳子
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  gfx.moveTo(cx, cy + h * 0.2);
  gfx.lineTo(cx, cy + h * 0.5);
  gfx.stroke();
}

/** 花坛 */
export function drawFlowerBed(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.fillColor = color;
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  // 花坛边框
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.fill();
  gfx.stroke();
  // 花朵
  gfx.fillColor = lineColor;
  for (let i = 0; i < 5; i++) {
    const x = cx - w * 0.4 + (w * 0.8 / 4) * i;
    gfx.circle(x, cy, w * 0.05);
    gfx.fill();
  }
}

// ============================================
// 区域图案绘制函数（Zone Pattern Drawers）
// ============================================

/**
 * 锁图案 - 用于 preserve 区域
 * 简约线条风格：锁身 + 锁环
 */
export function drawLock(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  
  // 锁身（圆角矩形）
  const lockW = w * 0.5;
  const lockH = h * 0.6;
  gfx.roundRect(cx - lockW / 2, cy - lockH / 2 + h * 0.1, lockW, lockH, 4);
  gfx.stroke();
  
  // 锁环（半圆形）
  const radius = w * 0.2;
  gfx.moveTo(cx - radius, cy - lockH / 2 + h * 0.1);
  gfx.arc(cx, cy - lockH / 2 + h * 0.1, radius, Math.PI, 0, false);
  gfx.stroke();
  
  // 锁孔（小圆圈）
  gfx.fillColor = color;
  gfx.circle(cx, cy + h * 0.05, w * 0.05);
  gfx.fill();
}

/**
 * 摄像头图案 - 用于 phone 关卡的 preserve 区域
 * 简约线条风格：镜头 + 机身
 */
export function drawCamera(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  
  // 摄像头机身（圆角矩形）
  const camW = w * 0.7;
  const camH = h * 0.5;
  gfx.roundRect(cx - camW / 2, cy - camH / 2, camW, camH, 6);
  gfx.stroke();
  
  // 镜头（圆圈）
  gfx.fillColor = color;
  gfx.circle(cx, cy, w * 0.15);
  gfx.fill();
  gfx.strokeColor = lineColor;
  gfx.circle(cx, cy, w * 0.15);
  gfx.stroke();
  
  // 闪光灯（小矩形）
  gfx.fillColor = color;
  gfx.roundRect(cx + w * 0.2, cy - h * 0.15, w * 0.1, h * 0.1, 2);
  gfx.fill();
}

/**
 * 水龙头图案 - 用于 bathroom 关卡的 preserve 区域
 * 简约线条风格：龙头 + 水流
 */
export function drawFaucet(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  
  // 龙头主体（L 形）
  gfx.moveTo(cx, cy - h * 0.4);
  gfx.lineTo(cx, cy - h * 0.1);
  gfx.lineTo(cx + w * 0.3, cy - h * 0.1);
  gfx.stroke();
  
  // 出水口（小圆圈）
  gfx.fillColor = color;
  gfx.circle(cx + w * 0.3, cy - h * 0.1, w * 0.05);
  gfx.fill();
  
  // 水滴（简化）
  gfx.fillColor = color;
  gfx.circle(cx + w * 0.3, cy + h * 0.1, w * 0.03);
  gfx.fill();
  gfx.circle(cx + w * 0.3, cy + h * 0.2, w * 0.04);
  gfx.fill();
}

/**
 * 雕花图案 - 用于 furniture 关卡的 forbidden 区域
 * 简约线条风格：对称花纹
 */
export function drawCarving(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  
  // 中心圆
  gfx.circle(cx, cy, w * 0.15);
  gfx.stroke();
  
  // 四瓣花纹
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const px = cx + Math.cos(angle) * w * 0.25;
    const py = cy + Math.sin(angle) * w * 0.25;
    
    // 花瓣（小圆圈）
    gfx.circle(px, py, w * 0.08);
    gfx.stroke();
  }
  
  // 外框（方形）
  gfx.lineWidth = 1;
  gfx.roundRect(cx - w * 0.4, cy - h * 0.4, w * 0.8, h * 0.8, 2);
  gfx.stroke();
}

/**
 * 扬声器图案 - 用于 sensitive 区域
 * 简约线条风格：喇叭形状 + 声波
 */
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
  
  // 喇叭主体（梯形）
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
  
  // 声波（同心弧）
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const radius = w * 0.15 * i;
    gfx.moveTo(cx + botW / 2 + radius * 0.5, cy - radius * 0.3);
    gfx.arc(cx + botW / 2, cy, radius, -Math.PI / 3, Math.PI / 3, false);
    gfx.stroke();
  }
}

/**
 * 把手图案 - 用于 furniture 关卡的 preserve 区域
 * 简约线条风格：门把手形状
 */
export function drawHandle(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  
  // 把手主体（U 形）
  const handleW = w * 0.4;
  const handleH = h * 0.3;
  gfx.moveTo(cx - handleW / 2, cy + handleH / 2);
  gfx.lineTo(cx - handleW / 2, cy - handleH / 4);
  gfx.arc(cx, cy - handleH / 4, handleW / 2, Math.PI, 0, false);
  gfx.lineTo(cx + handleW / 2, cy + handleH / 2);
  gfx.stroke();
  
  // 底座（小矩形）
  gfx.fillColor = color;
  gfx.roundRect(cx - w * 0.15, cy + handleH / 2, w * 0.3, h * 0.1, 2);
  gfx.fill();
}

/**
 * 传感器图案 - 用于 phone 关卡的 sensitive 区域
 * 简约线条风格：感应区 + 波纹
 */
export function drawSensor(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 1.5;
  
  // 传感器主体（菱形）
  gfx.moveTo(cx, cy - h * 0.3);
  gfx.lineTo(cx + w * 0.2, cy);
  gfx.lineTo(cx, cy + h * 0.3);
  gfx.lineTo(cx - w * 0.2, cy);
  gfx.close();
  gfx.stroke();
  
  // 感应波纹（同心菱形）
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

/**
 * 窗户图案 - 用于 preserve 区域
 * 简约线条风格：窗框 + 十字
 */
export function drawWindowPattern(
  gfx: ParticleGraphics,
  cx: number, cy: number,
  w: number, h: number,
  color: ParticleColor,
  lineColor: ParticleColor,
): void {
  gfx.strokeColor = lineColor;
  gfx.lineWidth = 2;
  
  // 窗框（矩形）
  gfx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  gfx.stroke();
  
  // 十字分隔
  gfx.moveTo(cx, cy - h / 2);
  gfx.lineTo(cx, cy + h / 2);
  gfx.stroke();
  
  gfx.moveTo(cx - w / 2, cy);
  gfx.lineTo(cx + w / 2, cy);
  gfx.stroke();
  
  // 窗台（底部线条）
  gfx.lineWidth = 3;
  gfx.moveTo(cx - w / 2 - w * 0.05, cy + h / 2);
  gfx.lineTo(cx + w / 2 + w * 0.05, cy + h / 2);
  gfx.stroke();
}
