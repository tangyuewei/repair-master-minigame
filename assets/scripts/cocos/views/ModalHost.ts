import {
  _decorator, Component, Node, UITransform, Graphics, Label, Color, Size, Overflow,
  HorizontalTextAlignment, VerticalTextAlignment, tween, Vec3, EventTouch,
} from 'cc';
import {
  DESIGN_WIDTH, DESIGN_HEIGHT, BOARD_SIZE, UI_2D_LAYER, C, DT,
  CHAPTER_NAMES, THEME_LABELS, THEME_COLORS, THEME_CARD_GRADIENTS, TOOL_ICONS,
  DAILY_SIGN_KEY, DAILY_REWARDS, type DailySignData,
  createGraphics, createLabel, createIconTextButton, createButton, createIconButton,
  createSignInIconButton, createMenuFuncButton, drawStar, drawTitleBarGradient,
  drawPageBackground, drawWarmPanelBackground,
  safeDestroyAllChildren, splitUnlockText, gfxGlow,
} from '../ui/uiPrimitives.ts';
import { ScrollList } from '../ui/ScrollList.ts';
import {
  popupTitleY, dailyChallengeRows, endlessModeRows, rowY,
} from '../ui/layoutMath.ts';
import { Tokens, withAlpha, lerpColor } from '../design/DesignTokens.ts';
import { drawIcon, type IconName } from '../design/IconDrawer.ts';
import { levelConfigs } from '../../config/levels.ts';
import { toolConfigs } from '../../config/tools.ts';
import { applyLevelResult, getUnlockDescription, isLevelUnlocked } from '../../domain/progress.ts';
import { GameState } from '../../domain/gameFlow.ts';
import type {
  LevelConfig, LevelResult, RepairToolType, ToolConfig, ProgressData, CompanionSaveData, DailyCommissionSave,
} from '../../domain/types.ts';
import type { GameApp } from '../GameApp.ts';
import { SHOP_ITEMS, type ShopItemType, type ShopItem } from '../../domain/shopConfig.ts';
import { getDailyChallengeType, getDailyChallengeLevelIndex, isDailyChallengeCompleted, getTodayStr, CHALLENGE_INFO } from '../../domain/dailyChallenge.ts';
import { generateEndlessLevel, pickRandomLevel, calcEndlessScore, createEndlessRng } from '../../domain/endlessMode.ts';

// ── 商店分页展示模型（纯展示层派生数据，shopConfig.ts 保持纯数据不改）────────

interface ShopPageDef {
  readonly title: string;
  readonly icon: IconName;
  readonly color: Color;
  readonly types: readonly ShopItemType[];
}

/** 4 页分组定义；每页 items = SHOP_ITEMS.filter(i => def.types.includes(i.type))，页内顺序沿用原顺序 */
const SHOP_PAGE_DEFS: readonly ShopPageDef[] = [
  { title: '消耗道具', icon: 'refresh', color: C.semantic.info, types: ['extraUndo', 'extraTime', 'comboProtect'] },
  { title: '永久升级', icon: 'infinity', color: C.semantic.special, types: ['permanent'] },
  { title: '礼包', icon: 'gift', color: C.brand.accentDark, types: ['bundle'] },
  { title: '特殊道具', icon: 'diamond', color: C.brand.coral, types: ['special'] },
];

/** 商品 id → 矢量图标名；显示层只读此映射，不再读取商品配置里的 emoji 图标字段 */
const SHOP_ICON: Record<string, IconName> = {
  extra_undo: 'refresh',
  extra_time: 'timer',
  combo_shield: 'lock',
  combo_boost: 'bolt',
  permanent_undo: 'book',
  permanent_time: 'infinity',
  permanent_combo: 'trophy',
  starter_bundle: 'gift',
  mastery_bundle: 'sparkle',
  scoring_boost: 'diamond',
  level_skip: 'play',
  reward_multiplier: 'coin',
};

/** 分类图标 Tab 的布局常量（面板中心原点，y 向上） */
const SHOP_TAB_Y = 291; // 2026-11-19：296→291，与分隔线(337)净距 8（原 3px）
const SHOP_TAB_W = 128;
const SHOP_TAB_GAP = 16;
const SHOP_TAB_H = 76;

/** 商品滚动列表视口（面板中心原点），右侧留出滚动条轨道空间 */
const SHOP_LIST_W = 560;
const SHOP_LIST_H = 512;
const SHOP_LIST_Y = -8; // 2026-11-19：-4→-8，首项与分类 Tab 底净距 9（随 TAB_Y 下移）
const SHOP_LIST_ITEM_H = 100;
const SHOP_LIST_GAP = 12;
const SHOP_TRACK_X = SHOP_LIST_W / 2 + 12; // 292，面板半宽 320 之内

/**
 * ModalHost — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class ModalHost {
  /** 商店当前页唯一真源（会话级实例字段，跨 replacePopup 存活；buildShopPopup 内不得用局部页码） */
  private shopPage = 0;

  constructor(readonly app: GameApp) {}

  /** 构建商店弹窗（完整构建但不压栈，供 showShop / replacePopup 复用） */
  buildShopPopup(): Node {
    const progress = this.app.context.loadProgress();
    // 面板 640×920；点面板外关闭判定由 createPopupOverlay 按 width/2,height/2 自动同步
    const popup = this.createPopupOverlay(this.app.menuView, '商店', 640, 920);

    // 页码唯一真源是实例字段 this.shopPage；build 内只读，不声明局部页码
    const def = SHOP_PAGE_DEFS[this.shopPage];
    const items = SHOP_ITEMS.filter((item) => def.types.includes(item.type));

    // ── 代币余额（y=368）：coin 图标独立子节点 + 数值 ──
    const coinsLabel = createLabel(popup, 'Coins', `${progress.coins}`, 30, C.brand.accentDark);
    coinsLabel.node.setPosition(30, 368, 0);
    const coinsIcon = createGraphics(popup, 'CoinsIcon');
    coinsIcon.fillColor = C.brand.accentDark;
    coinsIcon.strokeColor = C.brand.accentDark;
    coinsIcon.lineWidth = 2.2;
    drawIcon(coinsIcon, 'coin', -50, 368, 32);

    // ── 分隔线（y=338，560×2）──
    const divider = createGraphics(popup, 'Divider');
    divider.fillColor = withAlpha(C.brand.primary, 30);
    divider.rect(-280, 337, 560, 2);
    divider.fill();

    // ── 分类图标 Tab（y=296）：四个分类同屏可见，点击即切换 ──
    // 旧版只显示当前分类标题 + 底部翻页按钮，用户无法感知还有其他分类。
    SHOP_PAGE_DEFS.forEach((tabDef, index) => {
      const selected = index === this.shopPage;
      const tabX = -((SHOP_PAGE_DEFS.length - 1) * (SHOP_TAB_W + SHOP_TAB_GAP)) / 2
        + index * (SHOP_TAB_W + SHOP_TAB_GAP);

      const tab = new Node(`CategoryTab_${index}`);
      tab.setParent(popup);
      tab.layer = UI_2D_LAYER;
      tab.addComponent(UITransform).setContentSize(SHOP_TAB_W, SHOP_TAB_H);
      tab.setPosition(tabX, SHOP_TAB_Y, 0);

      const tabGfx = tab.addComponent(Graphics);
      tabGfx.fillColor = selected ? tabDef.color : withAlpha(C.text.primary, 16);
      tabGfx.roundRect(-SHOP_TAB_W / 2, -SHOP_TAB_H / 2, SHOP_TAB_W, SHOP_TAB_H, Tokens.radius.md);
      tabGfx.fill();
      if (selected) {
        // 选中态顶部高光条，与首页功能按钮同一质感语言
        tabGfx.fillColor = withAlpha(C.surface.card, 44);
        tabGfx.roundRect(-SHOP_TAB_W / 2 + 10, SHOP_TAB_H / 2 - 12, SHOP_TAB_W - 20, 4, 2);
        tabGfx.fill();
      }
      tabGfx.strokeColor = selected
        ? withAlpha(C.surface.card, 90)
        : withAlpha(C.text.primary, 26);
      tabGfx.lineWidth = selected ? 2 : 1;
      tabGfx.roundRect(-SHOP_TAB_W / 2, -SHOP_TAB_H / 2, SHOP_TAB_W, SHOP_TAB_H, Tokens.radius.md);
      tabGfx.stroke();

      const iconColor = selected ? C.text.onBrand : C.text.secondary;
      const tabIcon = createGraphics(tab, `Icon_${index}`);
      tabIcon.fillColor = iconColor;
      tabIcon.strokeColor = iconColor;
      tabIcon.lineWidth = 2.2;
      drawIcon(tabIcon, tabDef.icon, 0, 12, 26);

      const tabLabel = createLabel(tab, `Label_${index}`, tabDef.title, Tokens.fontSize.sm, iconColor);
      tabLabel.node.setPosition(0, -20, 0);

      tab.on(Node.EventType.TOUCH_END, () => this.gotoPage(index));
    });

    // ── 商品滚动列表：当前分类商品全部列出，超出视口才显示右侧滚动条 ──
    const scrollList = new ScrollList(popup, {
      name: 'ShopList',
      viewportWidth: SHOP_LIST_W,
      viewportHeight: SHOP_LIST_H,
      itemHeight: SHOP_LIST_ITEM_H,
      gap: SHOP_LIST_GAP,
      trackX: SHOP_TRACK_X,
    });
    scrollList.viewport.setPosition(0, SHOP_LIST_Y, 0);
    scrollList.setItems(items.map((item) => this.buildShopRow(item, def, progress, scrollList)));

    // ── 关闭按钮（x=0, y=-360；滚动列表底 -260，间隔 100px 不重叠）──
    const closeBtn = createButton(popup, 'Close', '关闭', 200, 52, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -360, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = withAlpha(C.text.secondary, 255);
      closeGfx.roundRect(-100, -26, 200, 52, 26);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = C.text.primary;
    return popup;
  }

  /**
   * 构建单个商品行。不预先 setParent，由 ScrollList.setItems 统一挂载与布局。
   * @param scrollList 用于抑制「拖拽列表后松手误触购买」
   */
  private buildShopRow(item: ShopItem, def: ShopPageDef, progress: ProgressData, scrollList: ScrollList): Node {
    const owned = !item.consumable && progress.purchasedItems.includes(item.id);
    const row = new Node(`Row_${item.id}`);
    row.layer = UI_2D_LAYER;
    row.addComponent(UITransform).setContentSize(SHOP_LIST_W, SHOP_LIST_ITEM_H);

    const rowBg = createGraphics(row, `Bg_${item.id}`);
    rowBg.fillColor = owned ? withAlpha(C.surface.sunken, 160) : withAlpha(C.surface.card, 220);
    rowBg.roundRect(-SHOP_LIST_W / 2, -SHOP_LIST_ITEM_H / 2, SHOP_LIST_W, SHOP_LIST_ITEM_H, Tokens.radius.md);
    rowBg.fill();
    rowBg.strokeColor = withAlpha(C.brand.primary, 40);
    rowBg.lineWidth = 1.5;
    rowBg.stroke();

    // 商品图标用独立子节点，避免被行底重画盖住
    const iconGfx = createGraphics(row, `Icon_${item.id}`);
    const iconColor = owned ? withAlpha(def.color, 140) : def.color;
    iconGfx.fillColor = iconColor;
    iconGfx.strokeColor = iconColor;
    iconGfx.lineWidth = 2.2;
    drawIcon(iconGfx, SHOP_ICON[item.id], -240, 0, 48);

    // createLabel 默认居中，必须改 LEFT + 固定 contentSize，否则文字起排位置错误
    const nameLabel = createLabel(row, `Name_${item.id}`, item.displayName, Tokens.fontSize.md, C.text.primary);
    nameLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    nameLabel.node.getComponent(UITransform)!.setContentSize(320, 40);
    nameLabel.node.setPosition(-40, 22, 0);

    const descLabel = createLabel(row, `Desc_${item.id}`, item.description, Tokens.fontSize.sm, C.text.secondary);
    descLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    descLabel.node.getComponent(UITransform)!.setContentSize(320, 36);
    descLabel.node.setPosition(-40, -22, 0);

    if (owned) {
      const ownedBtn = createButton(row, `Owned_${item.id}`, '已拥有', 140, 48, () => {});
      ownedBtn.setPosition(205, 0, 0);
      const ownedGfx = ownedBtn.getComponent(Graphics);
      if (ownedGfx) {
        ownedGfx.fillColor = C.surface.sunken;
        ownedGfx.roundRect(-70, -24, 140, 48, 24);
        ownedGfx.fill();
      }
      const ownedLbl = ownedBtn.getChildByName('Label')?.getComponent(Label);
      if (ownedLbl) ownedLbl.color = C.text.muted;
    } else {
      const buyBtn = createIconTextButton(row, `Buy_${item.id}`, 'coin', `${item.cost}`, 140, 48, () => {
        if (scrollList.didDrag) return; // 刚拖动过列表，忽略这次点击
        const current = this.app.context.loadProgress();
        const newCoins = current.coins - item.cost;
        if (newCoins < 0) {
          this.app.showFloatingText('代币不足!', C.semantic.danger, 0);
          return;
        }
        const updated = { ...current, coins: newCoins };
        if (!item.consumable) {
          updated.purchasedItems = [...current.purchasedItems, item.id];
        }
        this.app.context.saveProgress(updated);
        this.app.audio.playEffect('sfx-reward', 0.5);
        this.app.showFloatingText('购买成功!', C.brand.primary, 0);
        // 分类不变；整棵重建走 replacePopup 避免双遮罩
        this.app.ui.replacePopup(() => this.buildShopPopup());
      });
      buyBtn.setPosition(205, 0, 0);
      const buyGfx = buyBtn.getComponent(Graphics);
      if (buyGfx) {
        buyGfx.fillColor = C.brand.primary;
        buyGfx.roundRect(-70, -24, 140, 48, 24);
        buyGfx.fill();
      }
    }
    return row;
  }

  /** 切换分类：改实例字段 → 整棵 popup 走 replacePopup 原子重建（build 内读 this.shopPage） */
  private gotoPage(next: number): void {
    if (next < 0 || next >= SHOP_PAGE_DEFS.length || next === this.shopPage) return;
    this.shopPage = next;
    this.app.ui.replacePopup(() => this.buildShopPopup());
  }

  showShop(): void {
    // 每次打开从第 0 页开始，体验更可控（关闭时不在回调里重置，实例字段保持有效）
    this.shopPage = 0;
    this.app.ui.pushPopup(this.buildShopPopup());
  }

  showDailyChallenge(): void {
    const progress = this.app.context.loadProgress();
    const todayStr = getTodayStr();
    const challengeType = getDailyChallengeType(todayStr);
    const levelIndex = getDailyChallengeLevelIndex(todayStr, levelConfigs.length);
    const info = CHALLENGE_INFO[challengeType];
    const alreadyDone = isDailyChallengeCompleted(progress.dailyChallenges, todayStr);

    const popup = this.createPopupOverlay(this.app.menuView, '每日挑战', 560, 500);

    // 垂直排布走 layoutMath 契约（2026-11-19 修复字体重叠）：
    // 原硬编码 y=180 的 40pt 挑战标题与弹窗标题（y=210）盒重叠 18px。
    // 行 y 唯一真源是 dailyChallengeRows，禁止在本函数内手排 y。
    const rows = dailyChallengeRows(alreadyDone);

    // 挑战信息
    const titleLabel = createLabel(popup, 'ChallengeTitle', `${info.icon} ${info.name}`, 40, new Color(180, 120, 20));
    titleLabel.node.setPosition(0, rowY(rows, 'challengeTitle'), 0);

    const descLabel = createLabel(popup, 'ChallengeDesc', info.description, 28, new Color(90, 80, 65));
    descLabel.node.setPosition(0, rowY(rows, 'desc'), 0);

    const levelName = levelConfigs[levelIndex].scenarioName ?? levelConfigs[levelIndex].title;
    const levelLabel = createLabel(popup, 'LevelName', `关卡: ${levelName}`, 24, new Color(120, 110, 95));
    levelLabel.node.setPosition(0, rowY(rows, 'level'), 0);

    if (alreadyDone) {
      const doneLabel = createLabel(popup, 'Done', '今日挑战已完成!', 32, C.brand.primary);
      doneLabel.node.setPosition(0, rowY(rows, 'tail'), 0);
    } else {
      const rewardLabel = createLabel(popup, 'Reward', `奖励: 💰50 + 经验`, 26, new Color(180, 140, 20));
      rewardLabel.node.setPosition(0, rowY(rows, 'tail'), 0);

      // 开始挑战按钮
      const startBtn = createButton(popup, 'StartChallenge', '开始挑战', 240, 56, () => {
        this.dismissMenuPopup(popup);
        this.app.currentLevelIndex = levelIndex;
        // 标记为每日挑战模式（简化处理：直接开始关卡）
        this.app.showPlay();
      });
      startBtn.setPosition(0, rowY(rows, 'start'), 0);
      const startGfx = startBtn.getComponent(Graphics);
      if (startGfx) {
        startGfx.fillColor = new Color(234, 88, 12);
        startGfx.roundRect(-120, -28, 240, 56, 28);
        startGfx.fill();
      }
    }

    // 关闭按钮
    const closeBtn = createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, rowY(rows, 'close'), 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
    this.app.ui.pushPopup(popup);
  }

  showEndlessMode(): void {
    const progress = this.app.context.loadProgress();
    const popup = this.createPopupOverlay(this.app.menuView, '无尽模式', 560, 500);
    // 行 y 唯一真源是 endlessModeRows（2026-11-19：原最高分行距标题仅 6px）
    const rows = endlessModeRows();

    // 历史最高
    const highScoreLabel = createLabel(popup, 'HighScore', `🏆 最高分: ${progress.endlessHighScore}`, 32, new Color(180, 120, 20));
    highScoreLabel.node.setPosition(0, rowY(rows, 'highScore'), 0);

    const descLabel = createLabel(popup, 'Desc', '从已有关卡中随机抽取\n时间越来越紧！', 26, new Color(90, 80, 65));
    descLabel.node.setPosition(0, rowY(rows, 'desc'), 0);

    // 开始按钮
    const startBtn = createButton(popup, 'StartEndless', '♾️ 开始挑战', 280, 64, () => {
      this.dismissMenuPopup(popup);
      // 简化处理：从随机关卡开始，进入普通游戏流程
      const rng = createEndlessRng();
      const baseLevel = pickRandomLevel(levelConfigs, rng);
      const endlessLevel = generateEndlessLevel(baseLevel, 1, rng);
      // 使用原始关卡索引开始游戏（简化）
      this.app.currentLevelIndex = levelConfigs.indexOf(baseLevel);
      this.app.showPlay();
    });
    startBtn.setPosition(0, rowY(rows, 'start'), 0);
    const startGfx = startBtn.getComponent(Graphics);
    if (startGfx) {
      startGfx.fillColor = new Color(139, 92, 246);
      startGfx.roundRect(-140, -32, 280, 64, 32);
      startGfx.fill();
    }

    // 关闭按钮
    const closeBtn = createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, rowY(rows, 'close'), 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
    this.app.ui.pushPopup(popup);
  }

  /** 通用弹窗背景容器：完整构建后由调用方 pushPopup（禁止半构建节点入栈） */
  createPopupOverlay(parent: Node, title: string, width: number, height: number): Node {
    // parent 形参保留以兼容既有调用签名；所有弹窗固定挂 GameRoot 下的 PopupLayer。
    const popup = new Node('Popup');
    popup.setParent(this.app.popupLayer);
    popup.layer = UI_2D_LAYER;
    // 根节点统一全屏 720x1280：遮罩与面板都做独立子节点，避免 contentSize 与遮罩口径不一。
    popup.addComponent(UITransform).setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    popup.setPosition(0, 0, 0);

    // 遮罩独立子节点（同节点不可重复 addComponent(Graphics)）
    const mask = createGraphics(popup, 'Mask');
    mask.fillColor = new Color(40, 35, 25, 200);
    mask.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    mask.fill();

    // 面板背景独立子节点（统一暖米色渐变）
    const panel = createGraphics(popup, 'Panel');
    drawWarmPanelBackground(panel, width, height, 20);

    // 标题（深色文字，适配浅色背景）；y 走 layoutMath 单一真源
    const titleLabel = createLabel(popup, 'PopupTitle', title, 36, new Color(80, 65, 40));
    titleLabel.node.setPosition(0, popupTitleY(height), 0);

    // 吞触摸 + 点击面板外关闭：用面板半宽高判断，不硬编码 boardSize。
    popup.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const p = e.getUILocation();
      if (p.x < -width / 2 || p.x > width / 2 || p.y < -height / 2 || p.y > height / 2) {
        this.dismissMenuPopup(popup);
      }
    });

    popup.active = true; // 完整构建后才可见，由调用方 pushPopup
    return popup;
  }

  /** 关闭弹窗：统一收敛到 UIManager 弹窗栈（retirePopup 内部集中 off，调用方不再手写） */
  dismissMenuPopup(popup: Node): void {
    this.app.ui.popPopup(popup);
  }

  /**
   * 显示解锁信息弹窗 — 点击未解锁卡片时弹出
   */
  showLockInfoPopup(level: LevelConfig): void {
    const popup = new Node('LockInfoPopup');
    popup.setParent(this.app.popupLayer);
    popup.layer = UI_2D_LAYER;
    const popupUT = popup.addComponent(UITransform);
    popupUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    popup.setPosition(0, 0, 0);

    const overlay = popup.addComponent(Graphics);
    overlay.fillColor = new Color(0, 0, 0, 160);
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 面板
    const panelW = 440;
    const panelH = 280;

    const panel = createGraphics(popup, 'Panel');
    panel.fillColor = withAlpha(C.text.primary, 255);
    panel.roundRect(-panelW / 2, -panelH / 2, panelW, panelH, 20);
    panel.fill();

    // 标题 + 锁图标
    const lockIcon = new Node('PopupLockIcon');
    lockIcon.setParent(popup);
    lockIcon.layer = UI_2D_LAYER;
    lockIcon.addComponent(UITransform).setContentSize(32, 32);
    lockIcon.setPosition(-72, panelH / 2 - 40, 0);
    const lockIconGfx = lockIcon.addComponent(Graphics);
    lockIconGfx.fillColor = C.brand.accent;
    lockIconGfx.strokeColor = C.brand.accent;
    lockIconGfx.lineWidth = 2.4;
    drawIcon(lockIconGfx, 'lock', 0, 0, 28);

    const titleLabel = createLabel(popup, 'Title', '未解锁', 36, C.text.onBrand);
    titleLabel.node.setPosition(22, panelH / 2 - 40, 0);

    // 解锁条件 — 自底向上排布，最多 4 行（§7.4.3）：n≥5 不再压到关闭按钮
    const reqText = getUnlockDescription(level);
    const MAX_REQ_LINES = 4;
    const REQ_FONT = 24;                              // 原 28，降一档换取 4 行 breathing room
    const REQ_LINE_H = REQ_FONT + 10;                 // 34
    const REQ_LINE_GAP = 34;                          // 原 38
    const CLOSE_TOP = -panelH / 2 + 35 + 44 / 2;      // -83
    const CONTENT_BOTTOM = CLOSE_TOP + Tokens.space.s3; // -71
    const lines = splitUnlockText(reqText, MAX_REQ_LINES);
    const lastCenterY = CONTENT_BOTTOM + REQ_LINE_H / 2; // -54

    lines.forEach((line, i) => {
      // 自底向上：末行贴内容底，逐行上移；不再 startY - i*gap
      const y = lastCenterY + (lines.length - 1 - i) * REQ_LINE_GAP;
      const lineLabel = createLabel(
        popup, `ReqLine${i}`, line, REQ_FONT, new Color(200, 220, 255),
        { width: panelW - 2 * Tokens.space.s4, height: REQ_LINE_H, overflow: Overflow.SHRINK },
      );
      lineLabel.node.setPosition(0, y, 0);
    });

    // 关闭按钮
    const closeBtn = createButton(popup, 'CloseBtn', '知道了', 160, 44, () => {
      this.dismissMenuPopup(popup);
    });
    closeBtn.setPosition(0, -panelH / 2 + 35, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = withAlpha(C.text.secondary, 255);
      closeGfx.roundRect(-80, -22, 160, 44, 22);
      closeGfx.fill();
    }

    // 吞触摸 + 点击面板外关闭
    popup.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const p = e.getUILocation();
      if (p.x < -panelW / 2 || p.x > panelW / 2 || p.y < -panelH / 2 || p.y > panelH / 2) {
        this.dismissMenuPopup(popup);
      }
    });

    popup.active = true;
    this.app.ui.pushPopup(popup); // 完整构建后才入栈
  }

  /** 构建签到弹窗（完整构建但不压栈，供 showDailySignIn / replacePopup 复用） */
  buildSignInPopup(): Node {
    const data = this.loadDailyData();
    const today = new Date().toISOString().split('T')[0];
    const canSign = data.lastSignDate !== today;

    const popup = new Node('DailySignIn');
    popup.layer = UI_2D_LAYER;
    const popupUT = popup.addComponent(UITransform);
    popupUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    popup.setPosition(0, 0, 0);
    popup.setParent(this.app.popupLayer);

    // 半透明遮罩（暖色调）
    const overlay = popup.addComponent(Graphics);
    overlay.fillColor = new Color(40, 35, 25, 200);
    overlay.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    overlay.fill();

    // 面板（统一暖米色渐变）
    const panelW = 620;
    const panelH = 400;
    const panelNode = new Node('Panel');
    panelNode.layer = UI_2D_LAYER;
    panelNode.setParent(popup);
    const panelUT = panelNode.addComponent(UITransform);
    panelUT.setContentSize(panelW, panelH);
    panelNode.setPosition(0, 0, 0);
    const panelGfx = panelNode.addComponent(Graphics);
    drawWarmPanelBackground(panelGfx, panelW, panelH, 20);

    // 标题
    const titleNode = new Node('Title');
    titleNode.layer = UI_2D_LAYER;
    titleNode.setParent(panelNode);
    const titleUT = titleNode.addComponent(UITransform);
    titleUT.setContentSize(500, 60);
    titleNode.setPosition(0, panelH / 2 - 45, 0);
    const titleLbl = titleNode.addComponent(Label);
    titleLbl.string = `🎁 每日签到 (${data.streak}/7)`;
    titleLbl.fontSize = 36;
    titleLbl.color = new Color(160, 130, 20);
    titleLbl.horizontalAlign = HorizontalTextAlignment.CENTER;

    // 7天格子
    const slotSize = 70;
    const slotGap = 12;
    const totalWidth = 7 * slotSize + 6 * slotGap;
    const startX = -totalWidth / 2 + slotSize / 2;
    const slotY = 20;

    for (let i = 0; i < 7; i++) {
      const dayNode = new Node(`Day${i + 1}`);
      dayNode.layer = UI_2D_LAYER;
      dayNode.setParent(panelNode);
      const dayUT = dayNode.addComponent(UITransform);
      dayUT.setContentSize(slotSize, slotSize);
      dayNode.setPosition(startX + i * (slotSize + slotGap), slotY, 0);

      const dayGfx = dayNode.addComponent(Graphics);
      const signed = i < data.streak;
      const isToday = canSign && i === data.streak;
      if (signed) {
        dayGfx.fillColor = withAlpha(C.brand.primary, 200);
      } else if (isToday) {
        dayGfx.fillColor = new Color(255, 215, 0, 60);
        dayGfx.strokeColor = new Color(255, 215, 0, 200);
        dayGfx.lineWidth = 2;
      } else {
        dayGfx.fillColor = new Color(0, 0, 0, 18);
      }
      dayGfx.roundRect(-slotSize / 2, -slotSize / 2, slotSize, slotSize, 12);
      dayGfx.fill();
      if (isToday) dayGfx.stroke();

      const dayLblNode = new Node('DayLabel');
      dayLblNode.layer = UI_2D_LAYER;
      dayLblNode.setParent(dayNode);
      const dayLblUT = dayLblNode.addComponent(UITransform);
      dayLblUT.setContentSize(slotSize - 10, 20);
      dayLblNode.setPosition(0, 12, 0);
      const dayLbl = dayLblNode.addComponent(Label);
      dayLbl.string = `Day ${i + 1}`;
      dayLbl.fontSize = 16;
      dayLbl.color = signed ? Color.WHITE : new Color(120, 115, 105);
      dayLbl.horizontalAlign = HorizontalTextAlignment.CENTER;

      const rwdLblNode = new Node('RwdLabel');
      rwdLblNode.layer = UI_2D_LAYER;
      rwdLblNode.setParent(dayNode);
      const rwdLblUT = rwdLblNode.addComponent(UITransform);
      rwdLblUT.setContentSize(slotSize - 10, 18);
      rwdLblNode.setPosition(0, -14, 0);
      if (signed) {
        // 已签到：矢量对勾图标
        const checkGfx = rwdLblNode.addComponent(Graphics);
        checkGfx.fillColor = C.brand.primaryLight;
        checkGfx.strokeColor = C.brand.primaryLight;
        checkGfx.lineWidth = 2.6;
        drawIcon(checkGfx, 'check', 0, 0, 22);
      } else {
        const rwdLbl = rwdLblNode.addComponent(Label);
        rwdLbl.string = DAILY_REWARDS[i];
        rwdLbl.fontSize = 14;
        rwdLbl.color = withAlpha(C.text.primary, 150);
        rwdLbl.horizontalAlign = HorizontalTextAlignment.CENTER;
      }
    }

    // 签到按钮
    if (canSign) {
      const signBtn = new Node('SignBtn');
      signBtn.layer = UI_2D_LAYER;
      signBtn.setParent(panelNode);
      const signBtnUT = signBtn.addComponent(UITransform);
      signBtnUT.setContentSize(240, 50);
      signBtn.setPosition(0, -panelH / 2 + 55, 0);
      const signBtnGfx = signBtn.addComponent(Graphics);
      signBtnGfx.fillColor = C.brand.primary;
      signBtnGfx.roundRect(-120, -25, 240, 50, 25);
      signBtnGfx.fill();
      const signBtnLbl = createLabel(signBtn, 'Label', '签到领奖', 26, Color.WHITE);
      signBtnLbl.node.setPosition(0, 0, 0);

      signBtn.on(Node.EventType.TOUCH_END, () => {
        data.lastSignDate = today;
        data.streak = Math.min(data.streak + 1, 7);
        data.totalRewards.push(DAILY_REWARDS[data.streak - 1]);
        this.saveDailyData(data);
        // 同帧原子替换：先构建新签到弹窗，再 retire 旧弹窗，避免双遮罩闪烁
        this.app.ui.replacePopup(() => this.buildSignInPopup());
      });
    }

    // 关闭按钮
    const closeBtn = new Node('CloseBtn');
    closeBtn.layer = UI_2D_LAYER;
    closeBtn.setParent(panelNode);
    const closeBtnUT = closeBtn.addComponent(UITransform);
    closeBtnUT.setContentSize(240, 50);
    closeBtn.setPosition(0, -panelH / 2 + 55, 0);
    const closeBtnGfx = closeBtn.addComponent(Graphics);
    closeBtnGfx.fillColor = withAlpha(C.text.secondary, 255);
    closeBtnGfx.roundRect(-120, -25, 240, 50, 25);
    closeBtnGfx.fill();
    const closeLbl = createLabel(closeBtn, 'Label', '关闭', 26, new Color(200, 200, 200));
    closeLbl.node.setPosition(0, 0, 0);
    if (canSign) {
      // 与签到按钮（y=-145）保持 ≥12px 净距（2026-11-19 垂直布局契约；原 -90 仅 5px）
      closeBtn.setPosition(0, -panelH / 2 + 120, 0);
    }

    closeBtn.on(Node.EventType.TOUCH_END, () => this.dismissMenuPopup(popup));

    // 吞触摸 + 点击面板外关闭（面板半宽高判断，不硬编码）
    popup.on(Node.EventType.TOUCH_START, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_MOVE, (e: EventTouch) => { e.propagationStopped = true; });
    popup.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      const uiPos = e.getUILocation();
      if (uiPos.x < -panelW / 2 || uiPos.x > panelW / 2 || uiPos.y < -panelH / 2 || uiPos.y > panelH / 2) {
        this.dismissMenuPopup(popup);
      }
    });

    popup.active = true;
    return popup;
  }

  showDailySignIn(): void {
    this.app.ui.pushPopup(this.buildSignInPopup());
  }

  loadDailyData(): DailySignData {
    try {
      const raw = localStorage.getItem(DAILY_SIGN_KEY);
      return raw ? JSON.parse(raw) : { lastSignDate: '', streak: 0, totalRewards: [] };
    } catch { return { lastSignDate: '', streak: 0, totalRewards: [] }; }
  }

  saveDailyData(data: DailySignData): void {
    try { localStorage.setItem(DAILY_SIGN_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  }
}
