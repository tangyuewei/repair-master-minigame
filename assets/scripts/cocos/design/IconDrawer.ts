/**
 * IconDrawer — 程序化矢量图标库
 *
 * 设计目标：替换散落的 emoji 图标，用统一 24×24 网格的线性/面性图标，
 * 保证跨平台渲染一致、风格统一、可任意着色。
 *
 * 关键约束：本模块不 import 'cc'，只依赖一个最小绘制接口 IconCanvas。
 * 这样既能被 Cocos Graphics 直接使用，也能在 Node 测试中用 mock 注入验证。
 * 调用方在调用前设置好 gfx.fillColor / strokeColor / lineWidth。
 */

/** 图标绘制所需的最小 Graphics 接口（Cocos Graphics 天然满足） */
export interface IconCanvas {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
  close(): void;
  circle(x: number, y: number, r: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect(x: number, y: number, w: number, h: number, r: number): void;
  fill(): void;
  stroke(): void;
}

export type IconName =
  | 'settings'   // 齿轮
  | 'gift'       // 礼物（签到）
  | 'trophy'     // 奖杯（成就）
  | 'book'       // 书（图鉴）
  | 'lock'       // 锁
  | 'coin'       // 金币
  | 'calendar'   // 日历（每日挑战）
  | 'infinity'   // 无尽模式
  | 'shop'       // 商店
  | 'play'       // 播放
  | 'refresh'    // 重试
  | 'home'       // 主页
  | 'eye'        // 查看
  | 'share'      // 分享
  | 'scraper'    // 刮刀（工具）
  | 'brush'      // 刷子（工具）
  | 'sponge'     // 海绵（工具）
  | 'roller'     // 滚筒（工具）
  | 'diamond'    // 钻石（稀有）
  | 'bolt'       // 闪电（加速）
  | 'check'      // 对勾（已完成）
  | 'timer'      // 计时器
  | 'palette'    // 调色板（皮肤）
  | 'speaker'    // 喇叭（音效）
  | 'vibrate'    // 震动
  | 'music'      // 音乐
  | 'sparkle';   // 星光（闪光）

/** 以 24×24 为基准网格绘制图标，中心 (cx, cy)，目标尺寸 size（正方形边长）。 */
export function drawIcon(g: IconCanvas, name: IconName, cx: number, cy: number, size: number): void {
  const s = size / 24;
  const X = (v: number) => cx + v * s;
  const Y = (v: number) => cy + v * s;

  switch (name) {
    case 'settings': {
      // 齿轮：外圈 8 齿 + 中心孔
      g.moveTo(X(0), Y(-12));
      g.lineTo(X(2.5), Y(-11));
      g.lineTo(X(4), Y(-8.5));
      g.lineTo(X(7), Y(-7.8));
      g.lineTo(X(8.5), Y(-5));
      g.lineTo(X(11), Y(-4));
      g.lineTo(X(11.5), Y(-1));
      g.lineTo(X(9.8), Y(1.5));
      g.lineTo(X(10), Y(4.5));
      g.lineTo(X(7.5), Y(6.5));
      g.lineTo(X(6.5), Y(9.5));
      g.lineTo(X(3.5), Y(10));
      g.lineTo(X(1), Y(12));
      g.lineTo(X(-1.5), Y(10.5));
      g.lineTo(X(-4.5), Y(10.5));
      g.lineTo(X(-6.5), Y(8));
      g.lineTo(X(-9.5), Y(7));
      g.lineTo(X(-10), Y(4));
      g.lineTo(X(-11.5), Y(1.5));
      g.lineTo(X(-10.5), Y(-1.5));
      g.lineTo(X(-10), Y(-4.5));
      g.lineTo(X(-7.5), Y(-6.5));
      g.lineTo(X(-6.5), Y(-9.5));
      g.lineTo(X(-3.5), Y(-10));
      g.lineTo(X(-1.5), Y(-12));
      g.close();
      g.fill();
      g.circle(X(0), Y(0), 4 * s);
      g.fill();
      break;
    }
    case 'gift': {
      // 礼物盒：盒体 + 丝带 + 蝴蝶结
      g.rect(X(-9), Y(-3), 18 * s, 13 * s);
      g.fill();
      g.rect(X(-2), Y(-3), 4 * s, 13 * s);
      g.fill();
      g.rect(X(-9), Y(1), 18 * s, 3 * s);
      g.fill();
      // 蝴蝶结（两个三角环）
      g.moveTo(X(0), Y(-3));
      g.lineTo(X(-6), Y(-7));
      g.lineTo(X(-6), Y(-11));
      g.lineTo(X(0), Y(-8));
      g.lineTo(X(6), Y(-11));
      g.lineTo(X(6), Y(-7));
      g.close();
      g.fill();
      break;
    }
    case 'trophy': {
      // 奖杯：杯身 + 双耳 + 底座
      g.moveTo(X(-7), Y(-10));
      g.lineTo(X(7), Y(-10));
      g.lineTo(X(6), Y(0));
      g.bezierCurveTo(X(6), Y(5), X(-6), Y(5), X(-6), Y(0));
      g.close();
      g.fill();
      // 左耳
      g.moveTo(X(-7), Y(-8));
      g.bezierCurveTo(X(-12), Y(-8), X(-12), Y(-2), X(-6), Y(-1));
      g.lineTo(X(-6), Y(-3));
      g.bezierCurveTo(X(-9.5), Y(-3.5), X(-9.5), Y(-6), X(-7), Y(-6));
      g.close();
      g.fill();
      // 右耳
      g.moveTo(X(7), Y(-8));
      g.bezierCurveTo(X(12), Y(-8), X(12), Y(-2), X(6), Y(-1));
      g.lineTo(X(6), Y(-3));
      g.bezierCurveTo(X(9.5), Y(-3.5), X(9.5), Y(-6), X(7), Y(-6));
      g.close();
      g.fill();
      // 杯柄 + 底座
      g.rect(X(-2), Y(5), 4 * s, 4 * s);
      g.fill();
      g.roundRect(X(-8), Y(9), 16 * s, 3 * s, 1.5 * s);
      g.fill();
      break;
    }
    case 'book': {
      // 打开的书：左右两页
      g.moveTo(X(0), Y(-8));
      g.bezierCurveTo(X(-4), Y(-11), X(-9), Y(-10), X(-11), Y(-8));
      g.lineTo(X(-11), Y(9));
      g.bezierCurveTo(X(-8), Y(7), X(-4), Y(7), X(0), Y(9));
      g.close();
      g.fill();
      g.moveTo(X(0), Y(-8));
      g.bezierCurveTo(X(4), Y(-11), X(9), Y(-10), X(11), Y(-8));
      g.lineTo(X(11), Y(9));
      g.bezierCurveTo(X(8), Y(7), X(4), Y(7), X(0), Y(9));
      g.close();
      g.fill();
      break;
    }
    case 'lock': {
      // 锁：锁梁（描边）+ 锁体
      g.roundRect(X(-8), Y(-2), 16 * s, 13 * s, 2.5 * s);
      g.fill();
      // 锁梁用线画半环
      g.moveTo(X(-5), Y(-2));
      g.lineTo(X(-5), Y(-7));
      g.bezierCurveTo(X(-5), Y(-12), X(5), Y(-12), X(5), Y(-7));
      g.lineTo(X(5), Y(-2));
      g.stroke();
      g.circle(X(0), Y(4), 1.8 * s);
      g.fill();
      break;
    }
    case 'coin': {
      g.circle(X(0), Y(0), 11 * s);
      g.fill();
      g.circle(X(0), Y(0), 7.5 * s);
      g.stroke();
      break;
    }
    case 'calendar': {
      g.roundRect(X(-10), Y(-8), 20 * s, 18 * s, 2 * s);
      g.fill();
      g.rect(X(-10), Y(-3), 20 * s, 2.5 * s);
      g.fill();
      g.rect(X(-6), Y(-11), 2.5 * s, 5 * s);
      g.fill();
      g.rect(X(4), Y(-11), 2.5 * s, 5 * s);
      g.fill();
      break;
    }
    case 'infinity': {
      // ∞：两个交叠圆环描边
      g.moveTo(X(0), Y(0));
      g.bezierCurveTo(X(-3), Y(-6), X(-10), Y(-6), X(-10), Y(0));
      g.bezierCurveTo(X(-10), Y(6), X(-3), Y(6), X(0), Y(0));
      g.bezierCurveTo(X(3), Y(-6), X(10), Y(-6), X(10), Y(0));
      g.bezierCurveTo(X(10), Y(6), X(3), Y(6), X(0), Y(0));
      g.stroke();
      break;
    }
    case 'shop': {
      g.moveTo(X(-10), Y(-6));
      g.lineTo(X(-8), Y(-11));
      g.lineTo(X(8), Y(-11));
      g.lineTo(X(10), Y(-6));
      g.close();
      g.fill();
      g.roundRect(X(-9), Y(-5), 18 * s, 15 * s, 1 * s);
      g.fill();
      break;
    }
    case 'play': {
      g.moveTo(X(-5), Y(-9));
      g.lineTo(X(10), Y(0));
      g.lineTo(X(-5), Y(9));
      g.close();
      g.fill();
      break;
    }
    case 'refresh': {
      g.moveTo(X(9), Y(-4));
      g.bezierCurveTo(X(9), Y(-10), X(-9), Y(-10), X(-9), Y(-1));
      g.lineTo(X(-5), Y(-4));
      g.moveTo(X(-9), Y(-1));
      g.lineTo(X(-9), Y(-7));
      g.moveTo(X(-9), Y(4));
      g.bezierCurveTo(X(-9), Y(10), X(9), Y(10), X(9), Y(1));
      g.lineTo(X(5), Y(4));
      g.moveTo(X(9), Y(1));
      g.lineTo(X(9), Y(7));
      g.stroke();
      break;
    }
    case 'home': {
      g.moveTo(X(0), Y(-10));
      g.lineTo(X(11), Y(0));
      g.lineTo(X(8), Y(0));
      g.lineTo(X(8), Y(10));
      g.lineTo(X(-8), Y(10));
      g.lineTo(X(-8), Y(0));
      g.lineTo(X(-11), Y(0));
      g.close();
      g.fill();
      break;
    }
    case 'eye': {
      g.moveTo(X(-11), Y(0));
      g.bezierCurveTo(X(-6), Y(-8), X(6), Y(-8), X(11), Y(0));
      g.bezierCurveTo(X(6), Y(8), X(-6), Y(8), X(-11), Y(0));
      g.stroke();
      g.circle(X(0), Y(0), 3 * s);
      g.fill();
      break;
    }
    case 'share': {
      g.circle(X(7), Y(-8), 3 * s);
      g.fill();
      g.circle(X(-7), Y(0), 3 * s);
      g.fill();
      g.circle(X(7), Y(8), 3 * s);
      g.fill();
      g.moveTo(X(-4.5), Y(-1.5));
      g.lineTo(X(4.5), Y(-6.5));
      g.moveTo(X(-4.5), Y(1.5));
      g.lineTo(X(4.5), Y(6.5));
      g.stroke();
      break;
    }
    case 'scraper': {
      // 刮刀：刀身斜置 + 木柄
      g.moveTo(X(-9), Y(2));
      g.lineTo(X(6), Y(9));
      g.lineTo(X(9), Y(4));
      g.lineTo(X(-6), Y(-3));
      g.close();
      g.fill();
      g.moveTo(X(-9), Y(-3));
      g.lineTo(X(-6), Y(-9));
      g.lineTo(X(-2), Y(-6));
      g.lineTo(X(-5), Y(0));
      g.close();
      g.fill();
      break;
    }
    case 'brush': {
      // 刷子：木柄 + 刷毛
      g.roundRect(X(-2.5), Y(-1), 5 * s, 12 * s, 2 * s);
      g.fill();
      g.moveTo(X(-7), Y(-2));
      g.lineTo(X(7), Y(-2));
      g.lineTo(X(5), Y(-11));
      g.lineTo(X(-5), Y(-11));
      g.close();
      g.fill();
      break;
    }
    case 'sponge': {
      // 海绵：圆角方块 + 孔洞
      g.roundRect(X(-10), Y(-7), 20 * s, 14 * s, 3 * s);
      g.fill();
      g.circle(X(-4), Y(1), 2 * s);
      g.fill();
      g.circle(X(3), Y(-3), 1.5 * s);
      g.fill();
      break;
    }
    case 'roller': {
      // 滚筒：圆柱滚头 + 支架
      g.roundRect(X(-7), Y(3), 14 * s, 8 * s, 3 * s);
      g.fill();
      g.moveTo(X(-10), Y(3));
      g.lineTo(X(-10), Y(-6));
      g.lineTo(X(-4), Y(-6));
      g.lineTo(X(-4), Y(3));
      g.close();
      g.fill();
      g.moveTo(X(0), Y(-4));
      g.lineTo(X(0), Y(-9));
      g.lineTo(X(8), Y(-9));
      g.lineTo(X(8), Y(-3));
      g.close();
      g.fill();
      break;
    }
    case 'diamond': {
      // 钻石：上冠 + 下 Pavilion
      g.moveTo(X(-10), Y(3));
      g.lineTo(X(-5), Y(9));
      g.lineTo(X(5), Y(9));
      g.lineTo(X(10), Y(3));
      g.lineTo(X(0), Y(-10));
      g.close();
      g.fill();
      break;
    }
    case 'bolt': {
      // 闪电
      g.moveTo(X(3), Y(11));
      g.lineTo(X(-7), Y(1));
      g.lineTo(X(-1), Y(1));
      g.lineTo(X(-3), Y(-11));
      g.lineTo(X(7), Y(-1));
      g.lineTo(X(1), Y(-1));
      g.close();
      g.fill();
      break;
    }
    case 'check': {
      // 对勾
      g.moveTo(X(-8), Y(0));
      g.lineTo(X(-2), Y(-7));
      g.lineTo(X(9), Y(7));
      g.stroke();
      break;
    }
    case 'timer': {
      // 计时器：表盘 + 顶部按钮
      g.circle(X(0), Y(-2), 9 * s);
      g.fill();
      g.moveTo(X(-3), Y(9));
      g.lineTo(X(3), Y(9));
      g.lineTo(X(3), Y(6));
      g.lineTo(X(-3), Y(6));
      g.close();
      g.fill();
      break;
    }
    case 'palette': {
      // 调色板：弧形板 + 颜料点
      g.circle(X(-1), Y(0), 10 * s);
      g.fill();
      g.circle(X(4), Y(3), 3 * s);
      g.stroke();
      g.circle(X(-4), Y(4), 1.6 * s);
      g.fill();
      g.circle(X(-8), Y(0), 1.6 * s);
      g.fill();
      g.circle(X(-4), Y(-4), 1.6 * s);
      g.fill();
      break;
    }
    case 'sparkle': {
      // 星光：四角星
      g.moveTo(X(0), Y(11));
      g.lineTo(X(3), Y(3));
      g.lineTo(X(11), Y(0));
      g.lineTo(X(3), Y(-3));
      g.lineTo(X(0), Y(-11));
      g.lineTo(X(-3), Y(-3));
      g.lineTo(X(-11), Y(0));
      g.lineTo(X(-3), Y(3));
      g.close();
      g.fill();
      break;
    }
    case 'speaker': {
      // 喇叭 + 声波
      g.moveTo(X(-10), Y(-3));
      g.lineTo(X(-5), Y(-3));
      g.lineTo(X(1), Y(-8));
      g.lineTo(X(1), Y(8));
      g.lineTo(X(-5), Y(3));
      g.lineTo(X(-10), Y(3));
      g.close();
      g.fill();
      g.moveTo(X(5), Y(4));
      g.bezierCurveTo(X(7), Y(2), X(7), Y(-2), X(5), Y(-4));
      g.stroke();
      break;
    }
    case 'vibrate': {
      // 震动：手机 + 波纹
      g.roundRect(X(-6), Y(-10), 12 * s, 20 * s, 2 * s);
      g.fill();
      g.moveTo(X(2), Y(-5));
      g.bezierCurveTo(X(6), Y(-2), X(6), Y(2), X(2), Y(5));
      g.stroke();
      break;
    }
    case 'music': {
      // 音符
      g.moveTo(X(-3), Y(6));
      g.lineTo(X(-3), Y(-8));
      g.lineTo(X(9), Y(-10));
      g.lineTo(X(9), Y(4));
      g.stroke();
      g.circle(X(-6), Y(7), 3.5 * s);
      g.fill();
      g.circle(X(6), Y(5), 3.5 * s);
      g.fill();
      break;
    }
  }
}

/** 所有图标名（供测试遍历与完整性校验） */
export const ALL_ICON_NAMES: readonly IconName[] = [
  'settings', 'gift', 'trophy', 'book', 'lock', 'coin', 'calendar',
  'infinity', 'shop', 'play', 'refresh', 'home', 'eye', 'share',
  'scraper', 'brush', 'sponge', 'roller', 'diamond', 'bolt',
  'check', 'timer', 'palette', 'sparkle',
  'speaker', 'vibrate', 'music',
];
