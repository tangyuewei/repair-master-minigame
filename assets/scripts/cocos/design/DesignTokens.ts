import { Color } from 'cc';

/**
 * DesignTokens — 全局设计令牌单一真源（方案 A：温润墨绿）
 *
 * 设计目标：保留治愈系基因，升级为「精致治愈」的现代化视觉语言。
 * 所有视图/绘制函数统一从这里取色与尺寸，禁止在视图层散落硬编码 new Color()。
 *
 * 约定：
 * - 颜色令牌以 Color 实例导出，调用方只读取，不要修改其分量（共享实例）。
 * - 需要不同透明度的同色时，用 withAlpha() 派生新实例，不要就地改 alpha。
 * - 命名语义化：brand / surface / text / semantic / shadow。
 * - 与 DESIGN.md 保持同步；本文件是运行时真源。
 */

// ───────────────────────────── 色彩令牌 ─────────────────────────────

/** 品牌色：温润墨绿主色系 */
const BRAND_PRIMARY = new Color(31, 122, 92);      // #1F7A5C 主按钮/标题栏
const BRAND_PRIMARY_DARK = new Color(18, 86, 63);  // #12563F 深色装饰/阴影
const BRAND_PRIMARY_LIGHT = new Color(127, 201, 166); // #7FC9A6 高亮/呼吸
const BRAND_ACCENT = new Color(232, 161, 58);      // #E8A13A 星星/奖励琥珀
const BRAND_ACCENT_DARK = new Color(184, 122, 30); // #B8761E 白底上的金色文字
const BRAND_CORAL = new Color(228, 120, 95);       // #E4785F 热度/连击

/** 表面与背景 */
const SURFACE_PAGE = new Color(246, 248, 244);     // #F6F8F4 冷调近白页面底
const SURFACE_PAGE_DARK = new Color(233, 238, 232);// #E9EEE8 页面渐变深端
const SURFACE_CARD = new Color(255, 255, 255);     // #FFFFFF 卡片表面
const SURFACE_SUNKEN = new Color(238, 242, 236);   // #EEF2EC 凹陷/禁用态底

/** 文字色 */
const TEXT_PRIMARY = new Color(32, 48, 42);        // #20302A 主文字
const TEXT_SECONDARY = new Color(92, 107, 99);     // #5C6B63 次要文字
const TEXT_MUTED = new Color(138, 155, 145);       // #8A9B91 弱化文字
const TEXT_ON_BRAND = new Color(255, 255, 255);    // 品牌底上的白字
const TEXT_ON_DARK = new Color(224, 233, 228);     // 深色面板上的浅字
const TEXT_GOLD = new Color(255, 216, 130);        // 深色底上的金色数值

/** 语义色 */
const SEMANTIC_SUCCESS = new Color(31, 122, 92);   // 完成/正确
const SEMANTIC_DANGER = new Color(217, 87, 79);    // #D9574F 错误/重置
const SEMANTIC_WARNING = new Color(228, 145, 60);  // #E4913C 重试/注意
const SEMANTIC_INFO = new Color(58, 122, 190);     // #3A7ABE 商店/信息
const SEMANTIC_SPECIAL = new Color(126, 95, 190);  // #7E5FBE 无尽模式

/** 主题卡片渐变（上→下），保留 6 主题语义，微调为与新主色系协调的饱和度 */
const THEME_GRADIENTS: Record<string, readonly [Color, Color]> = {
  wall:      [new Color(206, 184, 143), new Color(172, 148, 104)],
  sticker:   [new Color(166, 196, 214), new Color(131, 163, 189)],
  hole:      [new Color(198, 190, 176), new Color(163, 153, 138)],
  floor:     [new Color(184, 147, 78), new Color(146, 111, 55)],
  furniture: [new Color(176, 146, 106), new Color(138, 110, 74)],
  phone:     [new Color(86, 126, 166), new Color(53, 83, 123)],
};

/** 主题标签色（用于地图站点/图鉴小圆点） */
const THEME_DOTS: Record<string, Color> = {
  wall:      new Color(198, 172, 126),
  sticker:   new Color(150, 184, 204),
  hole:      new Color(180, 172, 158),
  floor:     new Color(175, 140, 75),
  furniture: new Color(166, 138, 100),
  phone:     new Color(85, 120, 155),
};

// ───────────────────────────── 派生工具 ─────────────────────────────

/**
 * 由令牌色派生指定透明度的全新 Color 实例（不修改原令牌）。
 * @param base 源令牌色
 * @param alpha 0-255
 */
export function withAlpha(base: Color, alpha: number): Color {
  return new Color(base.r, base.g, base.b, alpha);
}

/**
 * 线性插值两个令牌色，用于程序化渐变。返回全新实例。
 * @param a 起点色
 * @param b 终点色
 * @param t 插值系数 0-1
 */
export function lerpColor(a: Color, b: Color, t: number): Color {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = Math.round(a.r + (b.r - a.r) * clamped);
  const g = Math.round(a.g + (b.g - a.g) * clamped);
  const bl = Math.round(a.b + (b.b - a.b) * clamped);
  const al = Math.round(a.a + (b.a - a.a) * clamped);
  return new Color(r, g, bl, al);
}

// ───────────────────────────── 令牌聚合导出 ─────────────────────────────

export const Tokens = {
  color: {
    brand: {
      primary: BRAND_PRIMARY,
      primaryDark: BRAND_PRIMARY_DARK,
      primaryLight: BRAND_PRIMARY_LIGHT,
      accent: BRAND_ACCENT,
      accentDark: BRAND_ACCENT_DARK,
      coral: BRAND_CORAL,
    },
    surface: {
      page: SURFACE_PAGE,
      pageDark: SURFACE_PAGE_DARK,
      card: SURFACE_CARD,
      sunken: SURFACE_SUNKEN,
    },
    text: {
      primary: TEXT_PRIMARY,
      secondary: TEXT_SECONDARY,
      muted: TEXT_MUTED,
      onBrand: TEXT_ON_BRAND,
      onDark: TEXT_ON_DARK,
      gold: TEXT_GOLD,
    },
    semantic: {
      success: SEMANTIC_SUCCESS,
      danger: SEMANTIC_DANGER,
      warning: SEMANTIC_WARNING,
      info: SEMANTIC_INFO,
      special: SEMANTIC_SPECIAL,
    },
    theme: {
      gradients: THEME_GRADIENTS,
      dots: THEME_DOTS,
    },
    /** 阴影：带绿灰冷调，避免纯黑的脏感 */
    shadow: {
      soft: new Color(18, 54, 40, 26),    // 约 10% 不透明
      medium: new Color(18, 54, 40, 46),  // 约 18% 不透明
      card: new Color(31, 122, 92, 20),   // 品牌色微投影
    },
    /** 遮罩与描边 */
    overlay: {
      modal: new Color(18, 34, 28, 150),  // 约 59% 不透明
      divider: new Color(31, 122, 92, 30),
      hairline: new Color(255, 255, 255, 38),
    },
  },

  /** 字阶（pt）：8 级 */
  fontSize: {
    xs: 14,
    sm: 18,
    base: 22,
    md: 26,
    lg: 32,
    xl: 40,
    xxl: 52,
    display: 64,
  },

  /** 间距（4px 基准） */
  space: {
    s1: 4,
    s2: 8,
    s3: 12,
    s4: 16,
    s5: 20,
    s6: 24,
    s8: 32,
  },

  /** 圆角 */
  radius: {
    sm: 8,
    md: 14,
    lg: 18,
    xl: 26,
    nav: 32,
    full: 999,
  },

  /** 动效时长（秒）与缓动标识 */
  motion: {
    fast: 0.15,
    normal: 0.25,
    slow: 0.35,
    celebrate: 0.5,
  },
} as const;

export default Tokens;
