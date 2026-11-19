/**
 * 显影图案绘制 — 「修复考古」的揭底内容（程序化矢量，零外部图片）。
 *
 * 设计来源：outputs/paper-prototype/ 纸面原型已验证的小猫涂鸦
 * （8% 帧露出可辨认猫脸，30% 帧整猫兑现 storyBeats「这瓷砖底下藏着我画的小猫呢」台词）。
 *
 * Lv1 显影内容 = 小猫涂鸦：承接 config/storyBeats.ts 的既有台词承诺。
 * 后续关卡可按同模式扩展显影图案（红烧肉锅具、笑脸涂鸦、刻字等）。
 *
 * 约束（对齐 IconDrawer 模式）：
 * - 刻意不 import 'cc'，只依赖最小 RevealCanvas 接口 → 可在 Node 测试里 mock；
 * - 坐标基于 600×600 基准画板（SVG y 向下）映射到 Cocos 局部坐标（y 向上，中心原点）。
 */

export interface RevealRgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** 最小画布接口 — cc.Graphics 结构上满足；测试用记录型 mock 即可 */
export interface RevealCanvas {
  fillColor: RevealRgba;
  strokeColor: RevealRgba;
  lineWidth: number;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  close(): void;
  fill(): void;
  stroke(): void;
  ellipse(x: number, y: number, rx: number, ry: number): void;
}

/** 显影图案 id（LevelConfig.revealArt）— 单一真源在 domain/types.ts */
export type { RevealArtId } from '../../domain/types.ts';
import type { RevealArtId } from '../../domain/types.ts';

/** 基准画板尺寸（纸面原型验证帧的 viewBox） */
const BASE_SIZE = 600;

// 纸面原型配色（SVG #RRGGBB → RGB）
const CAT_FILL: RevealRgba = { r: 74, g: 90, b: 99, a: 255 };      // #4A5A63
const CAT_DARK: RevealRgba = { r: 44, g: 58, b: 66, a: 255 };      // #2C3A42
const CAT_WHISKER: RevealRgba = { r: 107, g: 122, b: 130, a: 255 }; // #6B7A82
const CAT_BLUSH: RevealRgba = { r: 228, g: 160, b: 160, a: 128 };  // #E4A0A0 @0.5

/**
 * 绘制显影图案入口。
 * @param canvas 渲染目标（cleanLayer Graphics）
 * @param boardSize 画板尺寸（像素）
 * @param art 图案 id
 * @param alpha 显影阶段透明度（0~1，来自 revealStageAlpha）
 * @param brightness 场景亮度系数（0.7~1.0，与 CleanLayer 同步明暗）
 */
export function drawRevealArt(
  canvas: RevealCanvas,
  boardSize: number,
  art: RevealArtId,
  alpha: number,
  brightness: number = 1.0,
): void {
  switch (art) {
    case 'kitten':
      drawKitten(canvas, boardSize, alpha, brightness);
      break;
  }
}

/**
 * 小猫涂鸦 — 蹲坐姿、尾巴上翘、月牙眼。
 * SVG 基准坐标：cx=300, cy=310（600×600，y 向下）。
 */
export function drawKitten(
  canvas: RevealCanvas,
  boardSize: number,
  alpha: number,
  brightness: number = 1.0,
): void {
  const s = boardSize / BASE_SIZE;
  const half = boardSize / 2;
  // SVG(y 向下, 左上原点) → Cocos(y 向上, 中心原点)
  const mx = (svgX: number): number => svgX * s - half;
  const my = (svgY: number): number => half - svgY * s;

  const tint = (base: RevealRgba, extraAlpha: number = 1): RevealRgba => ({
    r: Math.min(255, Math.round(base.r * brightness)),
    g: Math.min(255, Math.round(base.g * brightness)),
    b: Math.min(255, Math.round(base.b * brightness)),
    a: Math.round(base.a * alpha * extraAlpha),
  });

  // 1. 尾巴（上翘弧线，先画在身体下层）
  canvas.strokeColor = tint(CAT_FILL);
  canvas.lineWidth = 15 * s;
  canvas.moveTo(mx(204), my(350));
  canvas.quadraticCurveTo(mx(150), my(330), mx(158), my(264));
  canvas.stroke();

  // 2. 身体
  canvas.fillColor = tint(CAT_FILL);
  canvas.ellipse(mx(300), my(368), 86 * s, 98 * s);
  canvas.fill();

  // 3. 头
  canvas.ellipse(mx(300), my(258), 100 * s, 86 * s);
  canvas.fill();

  // 4/5. 双耳（三角）
  canvas.moveTo(mx(208), my(202));
  canvas.lineTo(mx(222), my(124));
  canvas.lineTo(mx(278), my(182));
  canvas.close();
  canvas.fill();
  canvas.moveTo(mx(392), my(202));
  canvas.lineTo(mx(378), my(124));
  canvas.lineTo(mx(322), my(182));
  canvas.close();
  canvas.fill();

  // 6/7. 耳内（深色小三角）
  canvas.fillColor = tint(CAT_DARK, 0.55);
  canvas.moveTo(mx(222), my(142));
  canvas.lineTo(mx(230), my(180));
  canvas.lineTo(mx(260), my(178));
  canvas.close();
  canvas.fill();
  canvas.moveTo(mx(378), my(142));
  canvas.lineTo(mx(370), my(180));
  canvas.lineTo(mx(340), my(178));
  canvas.close();
  canvas.fill();

  // 8/9. 月牙眼（两弯向上的弧）
  canvas.strokeColor = tint(CAT_DARK);
  canvas.lineWidth = 9 * s;
  canvas.moveTo(mx(246), my(248));
  canvas.quadraticCurveTo(mx(262), my(226), mx(280), my(248));
  canvas.stroke();
  canvas.moveTo(mx(320), my(248));
  canvas.quadraticCurveTo(mx(338), my(226), mx(354), my(248));
  canvas.stroke();

  // 10. 鼻子（倒三角）
  canvas.fillColor = tint(CAT_DARK);
  canvas.moveTo(mx(289), my(284));
  canvas.lineTo(mx(311), my(284));
  canvas.lineTo(mx(300), my(298));
  canvas.close();
  canvas.fill();

  // 11~13. 鼻线 + 三瓣嘴
  canvas.strokeColor = tint(CAT_DARK);
  canvas.lineWidth = 5 * s;
  canvas.moveTo(mx(300), my(298));
  canvas.lineTo(mx(300), my(308));
  canvas.stroke();
  canvas.moveTo(mx(300), my(308));
  canvas.quadraticCurveTo(mx(286), my(318), mx(276), my(308));
  canvas.stroke();
  canvas.moveTo(mx(300), my(308));
  canvas.quadraticCurveTo(mx(314), my(318), mx(324), my(308));
  canvas.stroke();

  // 14. 胡须（左右各两根）
  canvas.strokeColor = tint(CAT_WHISKER);
  canvas.lineWidth = 4 * s;
  const whiskers: ReadonlyArray<readonly [number, number, number, number]> = [
    [240, 292, 168, 276],
    [240, 306, 164, 308],
    [360, 292, 432, 276],
    [360, 306, 436, 308],
  ];
  for (const [x1, y1, x2, y2] of whiskers) {
    canvas.moveTo(mx(x1), my(y1));
    canvas.lineTo(mx(x2), my(y2));
    canvas.stroke();
  }

  // 15. 腮红
  canvas.fillColor = tint(CAT_BLUSH);
  canvas.ellipse(mx(266), my(306), 12 * s, 7 * s);
  canvas.fill();
  canvas.ellipse(mx(334), my(306), 12 * s, 7 * s);
  canvas.fill();

  // 16. 前爪弧线
  canvas.strokeColor = tint(CAT_FILL);
  canvas.lineWidth = 12 * s;
  canvas.moveTo(mx(246), my(340));
  canvas.quadraticCurveTo(mx(270), my(364), mx(292), my(340));
  canvas.stroke();
}
