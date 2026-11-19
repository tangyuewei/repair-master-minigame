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
import { SHOP_ITEMS } from '../../domain/shopConfig.ts';
import { getDailyChallengeType, getDailyChallengeLevelIndex, isDailyChallengeCompleted, getTodayStr, CHALLENGE_INFO } from '../../domain/dailyChallenge.ts';
import { generateEndlessLevel, pickRandomLevel, calcEndlessScore, createEndlessRng } from '../../domain/endlessMode.ts';


/**
 * ModalHost — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class ModalHost {
  constructor(readonly app: GameApp) {}

  /** 构建商店弹窗（完整构建但不压栈，供 showShop / replacePopup 复用） */
  buildShopPopup(): Node {
    const progress = this.app.context.loadProgress();
    const popup = this.createPopupOverlay(this.app.menuView, '商店', 580, 700);

    // 代币余额
    const coinsLabel = createLabel(popup, 'Coins', `💰 ${progress.coins}`, 36, new Color(180, 140, 20));
    coinsLabel.node.setPosition(0, 280, 0);

    // 商品列表
    SHOP_ITEMS.forEach((item, i) => {
      const y = 200 - i * 120;
      const owned = !item.consumable && progress.purchasedItems.includes(item.id);

      // 物品行背景（浅白半透明）
      const rowBg = createGraphics(popup, `ShopRow${i}`);
      rowBg.fillColor = new Color(255, 255, 255, 120);
      rowBg.roundRect(-250, y - 40, 500, 90, 12);
      rowBg.fill();

      // 图标 + 名称
      const nameLabel = createLabel(popup, `ShopName${i}`, `${item.icon} ${item.displayName}`, 28, new Color(60, 50, 35));
      nameLabel.node.setPosition(-100, y + 15, 0);

      // 描述
      const descLabel = createLabel(popup, `ShopDesc${i}`, item.description, 20, new Color(120, 110, 95));
      descLabel.node.setPosition(-100, y - 15, 0);

      // 购买按钮
      const btnText = owned ? '已拥有' : `💰 ${item.cost}`;
      const buyBtn = createButton(popup, `BuyBtn${i}`, btnText, 120, 44, () => {
        const current = this.app.context.loadProgress();
        const newCoins = current.coins - item.cost;
        if (newCoins < 0) {
          this.app.showFloatingText('代币不足!', new Color(239, 68, 68), 0);
          return;
        }
        const updated = { ...current, coins: newCoins };
        if (!item.consumable) {
          updated.purchasedItems = [...current.purchasedItems, item.id];
        }
        this.app.context.saveProgress(updated);
        this.app.audio.playEffect('sfx-reward', 0.5);
        this.app.showFloatingText(`购买成功!`, C.brand.primary, 0);
        // 同帧原子替换：先构建新商店，再 retire 旧弹窗，避免双遮罩叠加
        this.app.ui.replacePopup(() => this.buildShopPopup());
      });
      buyBtn.setPosition(180, y, 0);
      const buyGfx = buyBtn.getComponent(Graphics);
      if (buyGfx) {
        buyGfx.fillColor = owned ? new Color(180, 175, 165) : C.brand.primary;
        buyGfx.roundRect(-60, -22, 120, 44, 22);
        buyGfx.fill();
      }
      // 已拥有时按钮文字改为深色
      if (owned) {
        const buyLbl = buyBtn.getChildByName('Label')?.getComponent(Label);
        if (buyLbl) buyLbl.color = new Color(80, 70, 55);
      }
    });

    // 关闭按钮
    const closeBtn = createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -300, 0);
    const closeGfx = closeBtn.getComponent(Graphics);
    if (closeGfx) {
      closeGfx.fillColor = new Color(180, 175, 165);
      closeGfx.roundRect(-100, -25, 200, 50, 25);
      closeGfx.fill();
    }
    const closeLbl = closeBtn.getChildByName('Label')?.getComponent(Label);
    if (closeLbl) closeLbl.color = new Color(60, 50, 35);
    return popup;
  }

  showShop(): void {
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

    // 挑战信息
    const titleLabel = createLabel(popup, 'ChallengeTitle', `${info.icon} ${info.name}`, 40, new Color(180, 120, 20));
    titleLabel.node.setPosition(0, 180, 0);

    const descLabel = createLabel(popup, 'ChallengeDesc', info.description, 28, new Color(90, 80, 65));
    descLabel.node.setPosition(0, 120, 0);

    const levelName = levelConfigs[levelIndex].scenarioName ?? levelConfigs[levelIndex].title;
    const levelLabel = createLabel(popup, 'LevelName', `关卡: ${levelName}`, 24, new Color(120, 110, 95));
    levelLabel.node.setPosition(0, 70, 0);

    if (alreadyDone) {
      const doneLabel = createLabel(popup, 'Done', '今日挑战已完成!', 32, C.brand.primary);
      doneLabel.node.setPosition(0, 10, 0);
    } else {
      const rewardLabel = createLabel(popup, 'Reward', `奖励: 💰50 + 经验`, 26, new Color(180, 140, 20));
      rewardLabel.node.setPosition(0, 10, 0);

      // 开始挑战按钮
      const startBtn = createButton(popup, 'StartChallenge', '开始挑战', 240, 56, () => {
        this.dismissMenuPopup(popup);
        this.app.currentLevelIndex = levelIndex;
        // 标记为每日挑战模式（简化处理：直接开始关卡）
        this.app.showPlay();
      });
      startBtn.setPosition(0, -60, 0);
      const startGfx = startBtn.getComponent(Graphics);
      if (startGfx) {
        startGfx.fillColor = new Color(234, 88, 12);
        startGfx.roundRect(-120, -28, 240, 56, 28);
        startGfx.fill();
      }
    }

    // 关闭按钮
    const closeBtn = createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -180, 0);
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

    // 历史最高
    const highScoreLabel = createLabel(popup, 'HighScore', `🏆 最高分: ${progress.endlessHighScore}`, 32, new Color(180, 120, 20));
    highScoreLabel.node.setPosition(0, 160, 0);

    const descLabel = createLabel(popup, 'Desc', '从已有关卡中随机抽取\n时间越来越紧！', 26, new Color(90, 80, 65));
    descLabel.node.setPosition(0, 90, 0);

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
    startBtn.setPosition(0, -20, 0);
    const startGfx = startBtn.getComponent(Graphics);
    if (startGfx) {
      startGfx.fillColor = new Color(139, 92, 246);
      startGfx.roundRect(-140, -32, 280, 64, 32);
      startGfx.fill();
    }

    // 关闭按钮
    const closeBtn = createButton(popup, 'Close', '✕ 关闭', 200, 50, () => this.dismissMenuPopup(popup));
    closeBtn.setPosition(0, -140, 0);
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

    // 标题（深色文字，适配浅色背景）
    const titleLabel = createLabel(popup, 'PopupTitle', title, 36, new Color(80, 65, 40));
    titleLabel.node.setPosition(0, height / 2 - 40, 0);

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

    // 解锁条件 — 分多行显示
    const reqText = getUnlockDescription(level);
    const lines = splitUnlockText(reqText);
    const lineGap = 38;
    const startY = 10 + (lines.length - 1) * lineGap / 2;

    lines.forEach((line, i) => {
      const lineLabel = createLabel(popup, `ReqLine${i}`, line, 28, new Color(200, 220, 255));
      lineLabel.node.setPosition(0, startY - i * lineGap, 0);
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
      closeBtn.setPosition(0, -panelH / 2 + 110, 0);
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
