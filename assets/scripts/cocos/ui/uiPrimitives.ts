import {
  Node,
  UITransform,
  Graphics,
  Label,
  Color,
  Overflow,
  HorizontalTextAlignment,
  VerticalTextAlignment,
  tween,
  Vec3,
} from 'cc';
import { Tokens, withAlpha, lerpColor } from '../design/DesignTokens.ts';
import { drawIcon, type IconName } from '../design/IconDrawer.ts';
import type { RepairToolType } from '../../domain/types.ts';

// ── 设计常量 ────────────────────────────────────────────────────
export const DESIGN_WIDTH = 720;
export const DESIGN_HEIGHT = 1280;
export const BOARD_SIZE = 600;
export const UI_2D_LAYER = 1 << 25;

// ── Design Tokens（单一真源：./design/DesignTokens.ts）──────────
// 此别名仅为兼容既有视图代码而保留；所有色值来自 Tokens，禁止在此硬编码 new Color()。
// 新增视图请直接使用 Tokens / withAlpha / lerpColor。
export const C = Tokens.color;
export const DT = {
  // 品牌色
  brandPrimary: C.brand.primary,
  brandPrimaryDark: C.brand.primaryDark,
  brandPrimaryLight: C.brand.primaryLight,
  brandAccent: C.brand.accent,
  brandAccentDark: C.brand.accentDark,
  // 背景
  bgPage: C.surface.page,
  bgPageDark: C.surface.pageDark,
  bgCardOverlay: withAlpha(C.text.primary, 51),
  bgCardOverlayLight: withAlpha(C.text.primary, 26),
  // 语义色
  semanticWarning: C.semantic.warning,
  semanticSpecial: C.semantic.special,
  semanticInfo: C.semantic.info,
  // 中性色
  neutral100: withAlpha(C.surface.card, 38),
  neutral700: C.text.secondary,
  neutral800: C.text.primary,
  // 文字
  textWhite: C.text.onBrand,
  textOnDark: C.text.onDark,
  textMuted: C.text.muted,
  textGold: C.text.gold,
  textGoldDark: C.brand.accentDark,
  // 间距
  space4: Tokens.space.s4,
  space5: Tokens.space.s5,
  // 圆角
  radiusSm: Tokens.radius.sm,
  radiusMd: Tokens.radius.md,
  radiusLg: Tokens.radius.lg,
  radiusXl: Tokens.radius.xl,
  radiusNav: Tokens.radius.nav,
} as const;

/** 章节旅程地图的章节名（按 chapter 编号） */
export const CHAPTER_NAMES: Record<number, string> = {
  1: '初出茅庐',
  2: '渐入佳境',
  3: '炉火纯青',
  4: '大师之路',
  5: '隐藏篇章',
};

export const THEME_LABELS: Record<string, string> = {
  wall: '旧墙翻新',
  sticker: '贴纸清理',
  hole: '墙洞修补',
  floor: '木地板护理',
  furniture: '家具翻新',
  phone: '手机屏幕清洁',
};

/** 主题标签色（来自 Tokens 单一真源） */
export const THEME_COLORS: Record<string, Color> = C.theme.dots;

/** 卡片主题渐变色（上深下浅，来自 Tokens 单一真源） */
export const THEME_CARD_GRADIENTS: Record<string, [Color, Color]> = C.theme.gradients as Record<string, [Color, Color]>;

/** 工具图标 → 矢量图标名（见 design/IconDrawer.ts） */
export const TOOL_ICONS: Record<RepairToolType, IconName> = {
  scraper: 'scraper',
  brush: 'brush',
  sponge: 'sponge',
  roller: 'roller',
};

// ── 每日签到存储键 ──────────────────────────────────────────────
export const DAILY_SIGN_KEY = 'repair-master.daily.v1';

export interface DailySignData {
  lastSignDate: string;   // YYYY-MM-DD
  streak: number;         // 连续签到天数 0-7
  totalRewards: string[]; // 已领取奖励 ID
}

/** 签到奖励文案（纯文本，避免 emoji 跨平台渲染差异） */
export const DAILY_REWARDS = ['⏱ +5秒', '🔄 +1撤销', '🖌 软毛刷', '⏱ +10秒', '🔄 +2撤销', '🧽 清洁海绵', '🎁 大礼包'];

// ── 绘制与构建原语 ─────────────────────────────────────────────

/**
 * 绘制单色矩形光晕区块（令牌派生色），用于背景顶部的品牌色微光。
 * 模块级工具函数，不改变 gfx 状态之外的对象。
 */
export function gfxGlow(gfx: Graphics, x: number, y: number, w: number, h: number, color: Color): void {
  gfx.fillColor = color;
  gfx.rect(x, y, w, h);
  gfx.fill();
}

export function clearTouchListenersRecursive(node: Node): void {
  node.off(Node.EventType.TOUCH_START);
  node.off(Node.EventType.TOUCH_MOVE);
  node.off(Node.EventType.TOUCH_END);
  node.off(Node.EventType.TOUCH_CANCEL);
  for (const child of node.children) {
    clearTouchListenersRecursive(child);
  }
}

/**
 * 安全销毁所有子节点：先递归移除触摸监听器，再销毁。
 */
export function safeDestroyAllChildren(node: Node): void {
  for (const child of node.children) {
    clearTouchListenersRecursive(child);
    tween(child).stop();
  }
  node.destroyAllChildren();
}

/**
 * 绘制品牌渐变标题栏（primary → primaryDark），全视图标题栏共享。
 * @param gfx 目标 Graphics
 * @param barHeight 标题栏高度（从屏幕顶部算起）
 */
export function drawTitleBarGradient(gfx: Graphics, barHeight: number): void {
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    gfx.fillColor = lerpColor(C.brand.primary, C.brand.primaryDark, t);
    const yTop = DESIGN_HEIGHT / 2 - (barHeight / steps) * i;
    gfx.rect(-DESIGN_WIDTH / 2, yTop - barHeight / steps, DESIGN_WIDTH, barHeight / steps + 1);
    gfx.fill();
  }
}

/**
 * 绘制统一冷调近白渐变页面背景（Tokens.color.surface.page → pageDark）
 * 8 段渐变 + 品牌色微光纹理，全页面共享，改此处即全局换肤。
 */
export function drawPageBackground(gfx: Graphics, width: number = DESIGN_WIDTH, height: number = DESIGN_HEIGHT): void {
  const from = C.surface.page;
  const to = C.surface.pageDark;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    gfx.fillColor = lerpColor(from, to, t);
    const yTop = height / 2 - (height / steps) * i;
    gfx.rect(-width / 2, yTop - height / steps, width, height / steps + 1);
    gfx.fill();
  }
  // 品牌色微光纹理点（替代原纯白点，更统一）
  gfx.fillColor = withAlpha(C.brand.primary, 8);
  for (let i = 0; i < 20; i++) {
    const x = -width / 2 + Math.random() * width;
    const y = -height / 2 + Math.random() * height;
    gfx.circle(x, y, 3 + Math.random() * 5);
    gfx.fill();
  }
  // 底部品牌色微投影
  gfx.fillColor = withAlpha(C.brand.primaryDark, 12);
  gfx.rect(-width / 2, -height / 2, width, height * 0.3);
  gfx.fill();
}

/**
 * 绘制统一冷调近白面板背景（与页面背景协调）
 * 用于弹框/浮层面板，品牌色描边 + 顶部高光，全浮层共享。
 */
export function drawWarmPanelBackground(gfx: Graphics, width: number, height: number, cornerRadius: number = Tokens.radius.lg): void {
  const from = C.surface.card;
  const to = C.surface.sunken;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    gfx.fillColor = lerpColor(from, to, t);
    const yTop = height / 2 - (height / steps) * i;
    gfx.rect(-width / 2, yTop - height / steps, width, height / steps + 1);
    gfx.fill();
  }
  // 品牌色细微描边
  gfx.strokeColor = withAlpha(C.brand.primary, 90);
  gfx.lineWidth = 1.5;
  gfx.roundRect(-width / 2, -height / 2, width, height, cornerRadius);
  gfx.stroke();
  // 顶部高光
  gfx.fillColor = withAlpha(C.surface.card, 210);
  gfx.roundRect(-width / 2 + 5, height / 2 - 5, width - 10, 10, 5);
  gfx.fill();
}

export function createGraphics(parent: Node, name: string): Graphics {
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  ut.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
  node.setPosition(0, 0, 0);
  return node.addComponent(Graphics);
}

/**
 * Label 的布局约束（§7.2.3）：让所有文本显式具备 contentSize + overflow 策略。
 * 默认 SHRINK，作为几十个裸 createLabel 调用点的全局兜底；
 * 长文本/多行文本由调用点显式传 options 覆盖。
 */
export interface LabelLayoutOptions {
  overflow?: Overflow;                              // 默认 Overflow.SHRINK
  width?: number;                                   // 默认 400
  height?: number;                                  // 默认 fontSize + 10
  hAlign?: HorizontalTextAlignment;                 // 默认 CENTER
  vAlign?: VerticalTextAlignment;                   // 默认 CENTER
}

export function createLabel(
  parent: Node,
  name: string,
  text: string,
  fontSize: number,
  color: Color,
  options?: LabelLayoutOptions,
): Label {
  const {
    overflow = Overflow.SHRINK,
    width = 400,
    height = fontSize + 10,
    hAlign = HorizontalTextAlignment.CENTER,
    vAlign = VerticalTextAlignment.CENTER,
  } = options ?? {};
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  ut.setContentSize(width, height);
  const label = node.addComponent(Label);
  label.string = text;
  label.fontSize = fontSize;
  label.color = color;
  label.overflow = overflow;
  label.horizontalAlign = hAlign;
  label.verticalAlign = vAlign;
  node.setPosition(0, 0, 0);
  return label;
}

/**
 * 创建带矢量图标的文字按钮（图标在文字左侧）。
 * 替代 emoji 前缀，跨平台渲染一致。
 */
export function createIconTextButton(
  parent: Node,
  name: string,
  icon: IconName,
  text: string,
  w: number,
  h: number,
  onClick: () => void,
  iconSize?: number,
  iconColor?: Color,
): Node {
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  node.addComponent(UITransform).setContentSize(w, h);

  const gfx = node.addComponent(Graphics);
  gfx.fillColor = C.text.secondary;
  gfx.roundRect(-w / 2, -h / 2, w, h, h / 2);
  gfx.fill();

  // ── 排版：图标 + 文字作为一组整体居中 ──
  // 中文字符宽度约为字号的 1.0 倍，这里按 0.95 估算，宁可略窄也不要溢出按钮
  const size = iconSize ?? Math.min(h * 0.5, 30);
  const gap = size * 0.4;
  const textWidth = text.length * (Tokens.fontSize.md * 0.95);
  const groupWidth = size + gap + textWidth;
  // 整组左边缘（相对按钮中心）
  const groupLeft = -groupWidth / 2;
  const iconCenterX = groupLeft + size / 2;
  const labelCenterX = groupLeft + size + gap + textWidth / 2;

  const label = createLabel(node, 'Label', text, Tokens.fontSize.md, C.text.onBrand);
  label.node.setPosition(labelCenterX, 0, 0);
  label.node.getComponent(UITransform)!.setContentSize(Math.max(textWidth, 40), h);

  // 图标画在【独立子节点】的 Graphics 上（关键）：
  // 各调用点会 getComponent(Graphics) 在父节点追加底色 roundRect+fill，
  // 若图标也在父 gfx 上，追加的底色 draw call 会盖住图标（实测图标不可见）。
  // 子节点渲染永远晚于父节点，故图标稳定显示在底色之上。
  const iconNode = new Node('Icon');
  iconNode.setParent(node);
  iconNode.layer = UI_2D_LAYER;
  const iconUt = iconNode.addComponent(UITransform);
  iconUt.setContentSize(size + 4, size + 4);
  const iconGfx = iconNode.addComponent(Graphics);
  iconGfx.fillColor = iconColor ?? C.text.onBrand;
  iconGfx.strokeColor = iconColor ?? C.text.onBrand;
  iconGfx.lineWidth = 2.2;
  drawIcon(iconGfx, icon, iconCenterX, 0, size);

  node.on(Node.EventType.TOUCH_END, onClick);
  return node;
}

export function createButton(parent: Node, name: string, text: string, w: number, h: number, onClick: () => void): Node {
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  ut.setContentSize(w, h);

  const gfx = node.addComponent(Graphics);
  gfx.fillColor = C.text.secondary;
  gfx.roundRect(-w / 2, -h / 2, w, h, h / 2);
  gfx.fill();

  const label = createLabel(node, 'Label', text, Tokens.fontSize.md, C.text.onBrand);
  label.node.setPosition(0, 0, 0);

  // 统一按压微动效：按下回弹缩小，抬起/取消恢复（onClick 时机不变，保持游戏逻辑即时性）
  node.on(Node.EventType.TOUCH_START, () => {
    tween(node).stop();
    tween(node).to(Tokens.motion.fast, { scale: new Vec3(0.95, 0.95, 1) }, { easing: 'sineOut' }).start();
  });
  const release = () => {
    tween(node).stop();
    tween(node).to(Tokens.motion.normal, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
  };
  node.on(Node.EventType.TOUCH_END, release);
  node.on(Node.EventType.TOUCH_CANCEL, release);
  node.on(Node.EventType.TOUCH_END, onClick);
  return node;
}

export function createIconButton(parent: Node, name: string, icon: string, x: number, y: number, onClick: () => void): Node {
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  // 纯图标按钮，无圆形背景，60x60 点击区域
  ut.setContentSize(60, 60);
  node.setPosition(x, y, 0);

  const label = createLabel(node, 'Icon', icon, 36, new Color(255, 255, 255));
  label.node.setPosition(0, 0, 0);

  node.on(Node.EventType.TOUCH_END, onClick);
  return node;
}

/**
 * 创建带文字的图标按钮（用于"签到"等需要中文标签的 CTA）
 * 80x80 内部上下分两行：上图标(30pt) + 下文字(14pt)
 * 即使 emoji 渲染异常，文字依然可读
 */
export function createSignInIconButton(parent: Node, name: string, icon: string, text: string, x: number, y: number, onClick: () => void): Node {
  const node = new Node(name);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  // 纯图标+文字，无圆形背景，60x60 点击区域
  ut.setContentSize(60, 60);
  node.setPosition(x, y, 0);

  // 上半：图标
  const iconLabel = createLabel(node, 'Icon', icon, 30, new Color(255, 255, 255));
  iconLabel.node.setPosition(0, 10, 0);

  // 下半：文字
  const textLabel = createLabel(node, 'Text', text, 14, new Color(255, 220, 100));
  textLabel.node.setPosition(0, -16, 0);

  node.on(Node.EventType.TOUCH_END, onClick);
  return node;
}

/**
 * 创建首页功能按钮（饱和色实心底 + 白色矢量图标 + 白字）。
 *
 * 设计依据：首页背景是浅色（surface.page #F6F8F4），旧版用 15.7% 透明白底 + 白字
 * 导致对比度接近 1:1。改为与首页模式入口一致的「实心底 + 白字白图标」视觉语言：
 * 每个功能分配一个语义色，远看可区分分类，近看文字清晰可读。
 *
 * @param accent 按钮实心底色，由调用方按功能语义传入；默认品牌主色兜底。
 */
export function createMenuFuncButton(
  parent: Node, icon: IconName, text: string, x: number, y: number, onClick: () => void,
  accent: Color = C.brand.primary,
): Node {
  const node = new Node(`FuncBtn_${text}`);
  node.setParent(parent);
  node.layer = UI_2D_LAYER;
  const ut = node.addComponent(UITransform);
  ut.setContentSize(160, 80);
  node.setPosition(x, y, 0);

  const gfx = node.addComponent(Graphics);
  // 底部投影
  gfx.fillColor = Tokens.color.shadow.soft;
  gfx.roundRect(-78, -40, 156, 76, Tokens.radius.md);
  gfx.fill();
  // 饱和色实心底（白字白图标的对比度保障）
  gfx.fillColor = accent;
  gfx.roundRect(-78, -38, 156, 76, Tokens.radius.md);
  gfx.fill();
  // 顶部高光条：增加立体质感，不参与颜色语义
  gfx.fillColor = withAlpha(C.surface.card, 44);
  gfx.roundRect(-70, 27, 140, 4, 2);
  gfx.fill();
  // 浅色细描边，强化卡片边界
  gfx.strokeColor = withAlpha(C.surface.card, 70);
  gfx.lineWidth = 1.5;
  gfx.roundRect(-78, -38, 156, 76, Tokens.radius.md);
  gfx.stroke();

  // 上半：矢量图标（白色）
  gfx.fillColor = C.text.onBrand;
  gfx.strokeColor = C.text.onBrand;
  gfx.lineWidth = 2.2;
  drawIcon(gfx, icon, 0, 12, 34);

  // 下半：文字（白色）
  const textLabel = createLabel(node, 'Text', text, Tokens.fontSize.base, C.text.onBrand);
  textLabel.node.setPosition(0, -23, 0);

  node.on(Node.EventType.TOUCH_END, onClick);
  return node;
}

export function drawStar(gfx: Graphics, cx: number, cy: number, r: number): void {
  const outerR = r;
  const innerR = r * 0.4;
  gfx.moveTo(cx, cy + outerR);
  for (let i = 1; i <= 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    gfx.lineTo(cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad);
  }
  gfx.close();
  gfx.fill();
}

export function splitUnlockText(text: string, maxLines: number = 4): string[] {
  // 如果有"，"或"、"，按标点拆分成短句
  const parts = text.split(/[,、，]/);
  if (parts.length <= 1) return [text];

  // 将最后一段（通常是"均≥X★"）合并到前一段
  const result: string[] = [];
  let current = '';
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (current.length + trimmed.length < 14) {
      current += (current ? '、' : '') + trimmed;
    } else {
      result.push(current);
      current = trimmed;
    }
  }
  if (current) result.push(current);

  // 限行（P4）：超出 maxLines 时截断，末行加省略号提示还有内容
  const capped = result.slice(0, maxLines);
  if (result.length > maxLines && capped.length > 0) capped[capped.length - 1] += '…';
  return capped.length > 0 ? capped : [text];
}
