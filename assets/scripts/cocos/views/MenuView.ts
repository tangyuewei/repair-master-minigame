import {
  _decorator, Component, Node, UITransform, Graphics, Label, Color, Size, Overflow,
  HorizontalTextAlignment, VerticalTextAlignment, tween, Vec3, EventTouch,
} from 'cc';
import {
  DESIGN_WIDTH, DESIGN_HEIGHT, UI_2D_LAYER, C, DT,
  CHAPTER_NAMES, THEME_LABELS, THEME_COLORS, THEME_CARD_GRADIENTS, TOOL_ICONS,
  DAILY_SIGN_KEY, DAILY_REWARDS, type DailySignData,
  createGraphics, createLabel, createIconTextButton, createButton, createIconButton,
  createSignInIconButton, createMenuFuncButton, drawStar, drawTitleBarGradient,
  drawPageBackground, drawWarmPanelBackground, clearTouchListenersRecursive,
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
import { getTodayStr, isDailyChallengeCompleted } from '../../domain/dailyChallenge.ts';


/**
 * MenuView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class MenuView {
  constructor(readonly app: GameApp) {}

  showMenu(): void {
    this.app.state = GameState.Menu;
    this.app.hideAllViews();
    this.app.ui.clearPopups(); // 视图切换默认清空弹窗栈，防止弹窗穿透到新视图
    // 先销毁后激活：menuView 处于非激活状态时清理旧子节点
    safeDestroyAllChildren(this.app.menuView);
    this.app.ui.show('menu', 0.3);
    this.buildMenuUI();
    this.app.audio.playMusic('bgm-menu');
  }

  buildMenuUI(): void {
    const progress = this.app.context.loadProgress();

    // 章节旅程地图：每页一章（5 关 = 1 章，共 4 页），关卡串成一条旅程路线
    //
    // 垂直布局（自上而下锚定，避免与标题栏/模式按钮/翻页导航冲突）：
    //   模式按钮底 321 → 章节标题中心 279 → 首卡中心 183 → 末卡底 -351 → 翻页导航 -508
    const LEVELS_PER_PAGE = 5;
    const journeyCardW = 560;
    const journeyCardH = 108;
    const journeyGap = Tokens.space.s3;
    // 卡片中心 x=40 → 左右边缘 -240 / 320（安全区 ±360 内）
    const journeyCardCenterX = 40;
    // 站点圆点贴在卡片左边缘外侧：圆心 x = -240 - 11 = -251，竖线同此位置
    const journeyPathX = -251;
    // 章节标题中心 Y（模式按钮底 321 - 间隔 21 - 半高 28 = 272）
    const chapterHeaderY = 272;
    // 首张卡片中心 Y（章节标题底 244 - 间隔 14 - 半卡高 54 = 176）
    const journeyStartY = 176;

    // 前20关（不含隐藏第21关），按 chapter 自然分组（每 5 关一章）
    const visibleLevels = levelConfigs.filter((l) => l.id !== 'level.21');
    const totalPages = Math.ceil(visibleLevels.length / LEVELS_PER_PAGE);

    // ── 页面背景（统一暖米色渐变）──
    const bg = createGraphics(this.app.menuView, 'Bg');
    drawPageBackground(bg);

    // === 顶部标题栏（渐变 + 层次感）===
    const titleBarH = 100;
    const titleBar = createGraphics(this.app.menuView, 'TitleBar');
    drawTitleBarGradient(titleBar, titleBarH);

    // 标题栏底部装饰条（3px 深色，DESIGN.md 规范）
    const titleBarAccent = createGraphics(this.app.menuView, 'TitleBarAccent');
    titleBarAccent.fillColor = DT.brandPrimaryDark;
    titleBarAccent.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - titleBarH - 3, DESIGN_WIDTH, 3);
    titleBarAccent.fill();
    // 装饰条下方 2px 阴影
    titleBarAccent.fillColor = new Color(0, 0, 0, 25);
    titleBarAccent.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - titleBarH - 5, DESIGN_WIDTH, 2);
    titleBarAccent.fill();

    // 主标题 - 更具设计感
    const titleNode = new Node('Title');
    titleNode.setParent(this.app.menuView);
    titleNode.layer = UI_2D_LAYER;
    const titleUT = titleNode.addComponent(UITransform);
    // 盒高 46 = 36pt 字形自然盒（2026-11-19：原 60 与副标题盒重叠 13px）
    titleUT.setContentSize(500, 46);
    titleNode.setPosition(0, DESIGN_HEIGHT / 2 - 42, 0);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '万能修复大师';
    titleLabel.fontSize = 36;
    titleLabel.color = new Color(255, 255, 255, 255);
    titleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    titleLabel.verticalAlign = VerticalTextAlignment.CENTER;
    titleLabel.overflow = Overflow.SHRINK;

    // 副标题
    const subNode = new Node('Sub');
    subNode.setParent(this.app.menuView);
    subNode.layer = UI_2D_LAYER;
    const subUT = subNode.addComponent(UITransform);
    subUT.setContentSize(400, 30);
    // y=552：盒 [537,567]，与主标题盒底 575 净距 8（原 566 重叠 13px，2026-11-19）
    subNode.setPosition(0, DESIGN_HEIGHT / 2 - 88, 0);
    const subLabel = subNode.addComponent(Label);
    subLabel.string = 'Repair Master';
    subLabel.fontSize = Tokens.fontSize.sm;
    subLabel.color = DT.brandPrimaryLight;
    subLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    subLabel.verticalAlign = VerticalTextAlignment.CENTER;
    subLabel.overflow = Overflow.SHRINK;

    // === 功能按钮栏（与标题栏底部保持 space-4=16px 间距）===
    // 标题栏底部 Y = DESIGN_HEIGHT/2 - 100 - 5 = DESIGN_HEIGHT/2 - 105
    // 功能按钮顶部 = 标题栏底 - space-4 = DESIGN_HEIGHT/2 - 105 - 16 = DESIGN_HEIGHT/2 - 121
    // 按钮高度 80，中心 = DESIGN_HEIGHT/2 - 121 - 40 = DESIGN_HEIGHT/2 - 161
    const funcBtnY = DESIGN_HEIGHT / 2 - 161;
    const funcBtnSpacing = 160;
    // 每个功能一个语义色：深绿=工具、琥珀=奖励、紫=荣誉、蓝=收藏（白字白图标，浅底上对比度充足）
    const funcBtns: { icon: IconName; text: string; accent: Color; onClick: () => void }[] = [
      { icon: 'settings', text: '设置', accent: C.brand.primaryDark, onClick: () => this.app.showSettings() },
      { icon: 'gift', text: '签到', accent: C.brand.accentDark, onClick: () => this.app.showDailySignIn() },
      { icon: 'trophy', text: '成就', accent: C.semantic.special, onClick: () => this.app.achievementPanel?.show() },
      { icon: 'book', text: '图鉴', accent: C.semantic.info, onClick: () => this.app.showCollection() },
    ];
    funcBtns.forEach((btn, i) => {
      const x = -((funcBtns.length - 1) * funcBtnSpacing) / 2 + i * funcBtnSpacing;
      createMenuFuncButton(this.app.menuView, btn.icon, btn.text, x, funcBtnY, btn.onClick, btn.accent);
    });

    // 星数 + 代币显示（胶囊背景）
    // 功能按钮底部 Y = funcBtnY - 40 = DESIGN_HEIGHT/2 - 201
    // 统计栏与功能按钮间距 space-3=12px → statY 中心 = DESIGN_HEIGHT/2 - 201 - 12 - 22 = DESIGN_HEIGHT/2 - 235
    const statY = DESIGN_HEIGHT / 2 - 235;
    const statBg = createGraphics(this.app.menuView, 'StatBg');
    statBg.fillColor = new Color(0, 0, 0, 18);
    statBg.roundRect(-160, statY - 22, 320, 44, 22);
    statBg.fill();

    const starsLabel = createLabel(this.app.menuView, 'Stars', `★ ${progress.totalStars}`, 28, DT.textGoldDark);
    starsLabel.node.setPosition(-70, statY, 0);

    // 分隔线
    const divider = createGraphics(this.app.menuView, 'StatDivider');
    divider.fillColor = new Color(0, 0, 0, 30);
    divider.rect(-1, statY - 14, 2, 28);
    divider.fill();

    const coinsLabel = createLabel(this.app.menuView, 'Coins', `💰 ${progress.coins}`, 24, new Color(190, 155, 35));
    coinsLabel.node.setPosition(70, statY, 0);

    // === 模式入口按钮（带底部阴影，使用 semantic 语义色）===
    // 统计栏底部 Y = statY - 22 = DESIGN_HEIGHT/2 - 257
    // 模式按钮与统计栏间距 space-3=12px → modeY 中心 = DESIGN_HEIGHT/2 - 257 - 12 - 25 = DESIGN_HEIGHT/2 - 294
    const modeY = DESIGN_HEIGHT / 2 - 294;
    const modeBtnW = 200;
    const modeBtnH = 50;
    // 每日挑战
    const todayStr = getTodayStr();
    const dailyDone = isDailyChallengeCompleted(progress.dailyChallenges, todayStr);
    // 按钮底部阴影
    const modeShadow = createGraphics(this.app.menuView, 'ModeShadow');
    modeShadow.fillColor = new Color(0, 0, 0, 20);
    modeShadow.roundRect(-modeBtnW * 1.6, modeY - modeBtnH / 2 - 4, modeBtnW * 3.2, modeBtnH + 4, DT.radiusXl);
    modeShadow.fill();

    // 模式按钮：图标 + 文字（矢量图标替代 emoji）
    const dailyBtn = createIconTextButton(
      this.app.menuView, 'DailyBtn',
      dailyDone ? 'check' : 'bolt',
      '每日挑战', modeBtnW, modeBtnH, () => this.app.showDailyChallenge(),
    );
    dailyBtn.setPosition(-215, modeY, 0);
    const dailyGfx = dailyBtn.getComponent(Graphics);
    if (dailyGfx) {
      dailyGfx.fillColor = dailyDone ? C.text.secondary : C.semantic.warning;
      dailyGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      dailyGfx.fill();
    }

    const endlessBtn = createIconTextButton(
      this.app.menuView, 'EndlessBtn', 'infinity', '无尽模式', modeBtnW, modeBtnH, () => this.app.showEndlessMode(),
    );
    endlessBtn.setPosition(0, modeY, 0);
    const endlessGfx = endlessBtn.getComponent(Graphics);
    if (endlessGfx) {
      endlessGfx.fillColor = C.semantic.special;
      endlessGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      endlessGfx.fill();
    }

    const shopBtn = createIconTextButton(
      this.app.menuView, 'ShopBtn', 'shop', '商店', modeBtnW, modeBtnH, () => this.app.showShop(),
    );
    shopBtn.setPosition(215, modeY, 0);
    const shopGfx = shopBtn.getComponent(Graphics);
    if (shopGfx) {
      shopGfx.fillColor = C.semantic.info;
      shopGfx.roundRect(-modeBtnW / 2, -modeBtnH / 2, modeBtnW, modeBtnH, DT.radiusXl);
      shopGfx.fill();
    }

    // 模式按钮区域下方分隔线
    const sectionDivider = createGraphics(this.app.menuView, 'SectionDivider');
    sectionDivider.fillColor = withAlpha(C.text.primary, 15);
    sectionDivider.rect(-DESIGN_WIDTH / 2 + 30, modeY - modeBtnH / 2 - 12, DESIGN_WIDTH - 60, 1);
    sectionDivider.fill();

    // === 关卡卡片（当前页） ===
    const pageStart = this.app.menuPage * LEVELS_PER_PAGE;
    const pageEnd = Math.min(pageStart + LEVELS_PER_PAGE, visibleLevels.length);
    const pageLevels = visibleLevels.slice(pageStart, pageEnd);

    // 当前章节（取本页首关的 chapter）
    const chapter = pageLevels.length > 0 ? pageLevels[0].chapter : this.app.menuPage + 1;
    const chapterName = CHAPTER_NAMES[chapter] ?? `第 ${chapter} 章`;
    const chapterStars = pageLevels.reduce((sum, l) => sum + (progress.highestStarsByLevel[l.id] ?? 0), 0);
    const chapterMaxStars = pageLevels.length * 5;

    // === 章节标题条（宽度收窄至 ±250，避开左侧竖线 x=-251）===
    const headerGfx = createGraphics(this.app.menuView, 'ChapterHeader');
    headerGfx.fillColor = withAlpha(C.brand.primary, 22);
    headerGfx.roundRect(-250, chapterHeaderY - 28, 500, 56, Tokens.radius.md);
    headerGfx.fill();
    headerGfx.fillColor = C.brand.primary;
    headerGfx.roundRect(-250, chapterHeaderY - 28, 6, 56, 3);
    headerGfx.fill();
    const chapterTitle = createLabel(this.app.menuView, 'ChapterTitle', `第${chapter}章 · ${chapterName}`, Tokens.fontSize.lg, C.text.primary);
    chapterTitle.node.setPosition(-10, chapterHeaderY + 7, 0);
    chapterTitle.horizontalAlign = HorizontalTextAlignment.LEFT;
    chapterTitle.node.getComponent(UITransform)!.setContentSize(300, 40);
    const chapterStarLabel = createLabel(this.app.menuView, 'ChapterStars', `★ ${chapterStars}/${chapterMaxStars}`, Tokens.fontSize.sm, C.brand.accentDark);
    chapterStarLabel.node.setPosition(195, chapterHeaderY - 13, 0);
    chapterStarLabel.horizontalAlign = HorizontalTextAlignment.RIGHT;
    chapterStarLabel.node.getComponent(UITransform)!.setContentSize(110, 30);

    // === 旅程竖线（贯穿所有站点）===
    const firstCardY = journeyStartY;
    const lastCardY = journeyStartY - (pageLevels.length - 1) * (journeyCardH + journeyGap);
    const pathGfx = createGraphics(this.app.menuView, 'JourneyPath');
    pathGfx.strokeColor = withAlpha(C.brand.primary, 70);
    pathGfx.lineWidth = 3;
    pathGfx.moveTo(journeyPathX, firstCardY + journeyCardH / 2);
    pathGfx.lineTo(journeyPathX, lastCardY - journeyCardH / 2);
    pathGfx.stroke();

    pageLevels.forEach((level, pageIndex) => {
      const globalIndex = pageStart + pageIndex;
      const unlocked = isLevelUnlocked(progress, level);
      const bestStars = progress.highestStarsByLevel[level.id] ?? 0;
      const y = journeyStartY - pageIndex * (journeyCardH + journeyGap);

      // 站点圆点（独立节点，位于竖线路径上）
      this.createJourneyStation(this.app.menuView, unlocked, journeyPathX, y);

      const card = this.createJourneyCard(this.app.menuView, level, globalIndex, unlocked, bestStars, journeyCardW, journeyCardH);
      card.setPosition(journeyCardCenterX, y, 0);

      if (unlocked) {
        card.on(Node.EventType.TOUCH_END, () => {
          this.app.currentLevelIndex = levelConfigs.indexOf(level);
          this.app.showPlay();
        });
      }
    });

    // === 翻页导航（DESIGN.md: 220×64px, radius=32, text-xl=40pt）===
    const pageNavY = -DESIGN_HEIGHT / 2 + 100;
    const pageLabel = createLabel(this.app.menuView, 'PageLabel', `${this.app.menuPage + 1} / ${totalPages}`, 40, DT.textMuted);
    pageLabel.node.setPosition(0, pageNavY + 4, 0);

    if (this.app.menuPage > 0) {
      const prevBtn = createButton(this.app.menuView, 'PrevBtn', '← 上一页', 220, 64, () => {
        this.animatePageTransition('right');
      });
      prevBtn.setPosition(-170, pageNavY, 0);
      const prevGfx = prevBtn.getComponent(Graphics);
      if (prevGfx) {
        prevGfx.fillColor = DT.neutral700;
        prevGfx.roundRect(-110, -32, 220, 64, DT.radiusNav);
        prevGfx.fill();
      }
    }

    if (this.app.menuPage < totalPages - 1) {
      const nextBtn = createButton(this.app.menuView, 'NextBtn', '下一页 →', 220, 64, () => {
        this.animatePageTransition('left');
      });
      nextBtn.setPosition(170, pageNavY, 0);
      const nextGfx = nextBtn.getComponent(Graphics);
      if (nextGfx) {
        nextGfx.fillColor = DT.brandPrimary;
        nextGfx.roundRect(-110, -32, 220, 64, DT.radiusNav);
        nextGfx.fill();
      }
    }

    // 隐藏关卡第21关 - 仅在解锁后在最后一页显示
    // （2026-11-19：补上末页判定——注释一直写着"最后一页"，代码却每页都画，
    //   且 300×220 卡与翻页导航重叠 52px。现在收窄到 280×134，落在
    //   旅程区底（-358）与导航顶（-508）之间的空档 [-500,-368]。）
    const level21 = levelConfigs.find((l) => l.id === 'level.21')!;
    const level21Unlocked = isLevelUnlocked(progress, level21);

    if (level21Unlocked && this.app.menuPage === totalPages - 1) {
      const level21Index = levelConfigs.indexOf(level21);
      const level21BestStars = progress.highestStarsByLevel[level21.id] ?? 0;
      // 在最后一页底部显示
      const secretCard = this.createSecretLevelCard(
        this.app.menuView,
        level21,
        level21Index,
        level21Unlocked,
        level21BestStars,
      );
      // 卡心 y=-433：卡 134 高占 [-500,-368]，上距旅程区 10、下距导航 8
      secretCard.setPosition(0, -DESIGN_HEIGHT / 2 + 207, 0);

      secretCard.on(Node.EventType.TOUCH_END, () => {
        this.app.currentLevelIndex = level21Index;
        this.app.showPlay();
      });
    }

    // 成就面板不再在 showMenu 链路里 build：由 AchievementPanel.show() 按需新建
    // rootNode 挂 PopupLayer 并 pushPopup（见 §5.3.4）。此处只保留入口按钮。
  }

  /**
   * 章节旅程站点卡：横向长条卡片。左侧站点圆点由 createJourneyStation 单独绘制，
   * 避免与卡片 Graphics 同节点重复 addComponent 导致返回 null。
   * 未解锁态灰化；已通关 3★ 以上显示金色描边。
   */
  createJourneyCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
    cardW: number,
    cardH: number,
  ): Node {
    const card = new Node(`Journey_${index + 1}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    card.addComponent(UITransform).setContentSize(cardW, cardH);
    const gfx = card.addComponent(Graphics);
    const hw = cardW / 2;
    const hh = cardH / 2;

    if (unlocked) {
      // 近白卡片 + 品牌色微投影
      gfx.fillColor = Tokens.color.shadow.soft;
      gfx.roundRect(-hw + 3, -hh - 4, cardW - 6, cardH, Tokens.radius.lg);
      gfx.fill();
      gfx.fillColor = C.surface.card;
      gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
      gfx.fill();
      // 左侧主题色竖条
      const themeColor = C.theme.dots[level.theme] ?? C.brand.primary;
      gfx.fillColor = themeColor;
      gfx.roundRect(-hw, -hh + 12, 6, cardH - 24, 3);
      gfx.fill();
    } else {
      // 未解锁：凹陷灰底
      gfx.fillColor = C.surface.sunken;
      gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
      gfx.fill();
    }

    // 描边：通关 3★+ 金色，其余品牌色细边
    gfx.strokeColor = unlocked && bestStars >= 3 ? C.brand.accent : withAlpha(C.brand.primary, 45);
    gfx.lineWidth = unlocked && bestStars >= 3 ? 2.5 : 1;
    gfx.roundRect(-hw, -hh, cardW, cardH, Tokens.radius.lg);
    gfx.stroke();

    // ── 卡片内排版：序号 / 标题 / 星级三栏，x 区间互不重叠 ──
    // 卡片宽 560（hw=280）。左主题竖条占 -280~-274，右侧星级槽 145~275。
    // 关键：标题/主题用左锚点（anchorX=0），文字从固定左缘起排；
    //       overflow=SHRINK 让过长标题自动缩小而非溢出压到序号/星级。
    // 旧实现用默认居中锚点 + LEFT + overflow=NONE，230 宽框从 -245 起画，
    // 正好压在序号（-232）上，长标题还会溢出卡片——这是数字与标题重叠的根因。
    const titleLeft = -hw + 84;   // -196
    const titleWidth = 310;       // 右缘 114，与星级槽(145 起)留 31px 间隙

    // 栏1 关卡序号（居中锚点，固定槽位 56 宽）
    const numLabel = createLabel(card, 'Num', `${index + 1}`, Tokens.fontSize.xl, unlocked ? C.brand.primaryDark : C.text.muted);
    numLabel.node.setPosition(-hw + 42, 0, 0);   // 中心 -238，占 -266~-210
    numLabel.node.getComponent(UITransform)!.setContentSize(56, 56);

    // 栏2 关卡名（左锚点 + 自动缩放）
    const title = level.scenarioName ?? level.title;
    const nameLabel = createLabel(card, 'Name', title, Tokens.fontSize.md, unlocked ? C.text.primary : C.text.muted);
    // y 走垂直布局契约：与下方主题行保持 ≥8px 净距（原 15/-20 仅 5px，2026-11-19）
    const nameUt = nameLabel.node.getComponent(UITransform)!;
    nameUt.setAnchorPoint(0, 0.5);
    nameUt.setContentSize(titleWidth, 46);
    nameLabel.node.setPosition(titleLeft, 21, 0);
    nameLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    nameLabel.verticalAlign = VerticalTextAlignment.CENTER;
    nameLabel.overflow = Overflow.SHRINK;

    // 栏2 主题标签（同左缘，自动缩放）
    const themeLabel = createLabel(card, 'Theme', THEME_LABELS[level.theme] ?? level.theme, Tokens.fontSize.xs, unlocked ? C.text.secondary : C.text.muted);
    const themeUt = themeLabel.node.getComponent(UITransform)!;
    themeUt.setAnchorPoint(0, 0.5);
    themeUt.setContentSize(titleWidth, 32);
    themeLabel.node.setPosition(titleLeft, -26, 0);
    themeLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
    themeLabel.verticalAlign = VerticalTextAlignment.CENTER;
    themeLabel.overflow = Overflow.SHRINK;

    // 栏3 星级 / 未解锁锁标（居中锚点，固定槽位 130 宽）
    const statusLabel = unlocked
      ? createLabel(card, 'Stars', '★'.repeat(bestStars) + '☆'.repeat(Math.max(0, 5 - bestStars)), Tokens.fontSize.base, C.brand.accent)
      : createLabel(card, 'Lock', '锁', Tokens.fontSize.base, C.text.muted);
    statusLabel.node.setPosition(hw - 70, 0, 0);   // 中心 210，占 145~275
    statusLabel.node.getComponent(UITransform)!.setContentSize(130, 44);

    return card;
  }

  /**
   * 旅程站点圆点：独立节点，绘制在卡片左侧的竖线路径上。
   * 已通关为实心品牌色 + 白色内芯，未通关为浅色描边空心。
   */
  createJourneyStation(parent: Node, unlocked: boolean, x: number, y: number): Node {
    const node = new Node('JourneyStation');
    node.setParent(parent);
    node.layer = UI_2D_LAYER;
    node.addComponent(UITransform).setContentSize(28, 28);
    node.setPosition(x, y, 0);

    const gfx = node.addComponent(Graphics);
    if (unlocked) {
      gfx.fillColor = C.brand.primary;
      gfx.circle(0, 0, 11);
      gfx.fill();
      gfx.fillColor = C.surface.card;
      gfx.circle(0, 0, 4.5);
      gfx.fill();
    } else {
      gfx.fillColor = C.surface.page;
      gfx.circle(0, 0, 9);
      gfx.fill();
      gfx.strokeColor = C.text.muted;
      gfx.lineWidth = 2;
      gfx.circle(0, 0, 9);
      gfx.stroke();
    }
    return node;
  }

  createLevelCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
    cardW: number = 300,
    cardH: number = 220,
  ): Node {
    const card = new Node(`Level_${index + 1}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(cardW, cardH);

    const gfx = card.addComponent(Graphics);
    const halfW = cardW / 2;
    const halfH = cardH / 2;

    if (unlocked) {
      // 渐变色背景（用 8 条色带模拟更细腻渐变）
      const grads = THEME_CARD_GRADIENTS[level.theme];
      const topCol = grads ? grads[0] : new Color(220, 220, 220);
      const botCol = grads ? grads[1] : new Color(180, 180, 180);
      const bandCount = 8;
      const bandH = cardH / bandCount;
      for (let i = 0; i < bandCount; i++) {
        const t = i / (bandCount - 1);
        const r = Math.round(topCol.r + (botCol.r - topCol.r) * t);
        const g = Math.round(topCol.g + (botCol.g - topCol.g) * t);
        const b = Math.round(topCol.b + (botCol.b - topCol.b) * t);
        gfx.fillColor = new Color(r, g, b, 255);
        const y = halfH - (i + 1) * bandH;
        gfx.rect(-halfW, y, cardW, bandH + 1);
        gfx.fill();
      }

      // 主题小图标（上半区居中，放大）
      this.drawThemeIcon(gfx, level.theme, 0, 35, cardW * 0.35);

      // 装饰性角落光晕
      gfx.fillColor = new Color(255, 255, 255, 30);
      gfx.circle(-halfW + 12, halfH - 12, 15);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 20);
      gfx.circle(halfW - 12, halfH - 12, 12);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 15);
      gfx.circle(-halfW + 12, -halfH + 12, 10);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 12);
      gfx.circle(halfW - 12, -halfH + 12, 8);
      gfx.fill();

      // 底部文字区域暗色遮罩（更柔和）
      gfx.fillColor = new Color(0, 0, 0, 30);
      gfx.roundRect(-halfW, -halfH, cardW, cardH * 0.50, DT.radiusLg);
      gfx.fill();
      // 中间过渡遮罩
      gfx.fillColor = new Color(0, 0, 0, 12);
      gfx.roundRect(-halfW, -halfH + cardH * 0.50, cardW, cardH * 0.20, 0);
      gfx.fill();
    } else {
      // 未解锁：优雅灰色背景
      const bandCount = 8;
      const bandH = cardH / bandCount;
      for (let i = 0; i < bandCount; i++) {
        const t = i / (bandCount - 1);
        const gray = Math.round(130 + (150 - 130) * t);
        gfx.fillColor = new Color(gray, gray, gray);
        const y = halfH - (i + 1) * bandH;
        gfx.rect(-halfW, y, cardW, bandH + 1);
        gfx.fill();
      }
      // 半透明遮罩
      gfx.fillColor = new Color(0, 0, 0, 50);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();
    }

    // 卡片圆角边框
    gfx.strokeColor = new Color(255, 255, 255, 120);
    gfx.lineWidth = 2;
    gfx.roundRect(-halfW, -halfH, cardW, cardH, DT.radiusLg);
    gfx.stroke();

    // 已通关卡片：金色边框 + 闪光星 + 光泽效果
    if (unlocked && bestStars >= 3) {
      gfx.strokeColor = new Color(255, 215, 0, 200);
      gfx.lineWidth = 3;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();
      // 闪光星
      gfx.fillColor = new Color(255, 215, 0, 120);
      gfx.circle(halfW - 20, halfH - 20, 10);
      gfx.fill();
      gfx.fillColor = new Color(255, 255, 255, 200);
      gfx.circle(halfW - 20, halfH - 20, 5);
      gfx.fill();
      // 光泽效果 - 顶部斜线
      gfx.fillColor = new Color(255, 255, 255, 18);
      gfx.roundRect(-halfW + 10, halfH - cardH * 0.3, cardW * 0.4, 12, 6);
      gfx.fill();
    }

    // 3星以上额外光泽
    if (unlocked && bestStars >= 5) {
      gfx.fillColor = new Color(255, 255, 255, 12);
      gfx.roundRect(-halfW + 5, halfH - 15, cardW - 10, 6, 3);
      gfx.fill();
    }

    if (!unlocked) {
      // 未解锁卡片：矢量锁图标 + 数字提示 + 解锁条件
      const lockIcon = new Node('LockIcon');
      lockIcon.setParent(card);
      lockIcon.layer = UI_2D_LAYER;
      lockIcon.addComponent(UITransform).setContentSize(44, 44);
      lockIcon.setPosition(0, 25, 0);
      const lockGfx = lockIcon.addComponent(Graphics);
      lockGfx.fillColor = withAlpha(C.text.onBrand, 200);
      lockGfx.strokeColor = withAlpha(C.text.onBrand, 200);
      lockGfx.lineWidth = 2.6;
      drawIcon(lockGfx, 'lock', 0, 0, 38);

      const levelNum = createLabel(card, 'Num', `第${index + 1}关`, 30, withAlpha(C.text.onBrand, 180));
      levelNum.node.setPosition(0, -25, 0);

      const reqLabel = createLabel(card, 'Req', '未解锁', 22, withAlpha(C.text.onBrand, 150));
      reqLabel.node.setPosition(0, -halfH + 35, 0);

      // 难度提示
      const diffDots = '⬤'.repeat(level.difficultyRating) + '○'.repeat(Math.max(0, 10 - level.difficultyRating));
      const diffLabel = createLabel(card, 'Diff', diffDots, 14, new Color(200, 200, 200, 100));
      diffLabel.node.setPosition(0, halfH - 28, 0);

      // 点击显示解锁详情
      card.on(Node.EventType.TOUCH_END, () => {
        this.app.showLockInfoPopup(level);
      });
    } else {
      // 已解锁卡片：优化布局
      // 难度星级（左上角）
      const diffDots = '⬤'.repeat(Math.min(level.difficultyRating, 5)) + '○'.repeat(Math.max(0, 5 - level.difficultyRating));
      const diffLabel = createLabel(card, 'Diff', diffDots, 14, new Color(255, 255, 255, 150));
      diffLabel.node.setPosition(-halfW + 35, halfH - 18, 0);

      // 关卡编号 — 大字（略偏上）
      const levelNum = createLabel(card, 'Num', `${index + 1}`, 56, new Color(255, 255, 255, 200));
      levelNum.node.setPosition(0, -5, 0);

      // 场景名称 — 编号下方（P3：收紧至卡片内宽 268，超长名 SHRINK 不越卡片）
      const themeLabel = createLabel(
        card, 'Theme', level.scenarioName ?? THEME_LABELS[level.theme] ?? level.theme, 24, new Color(255, 255, 255, 230),
        { width: cardW - 2 * Tokens.space.s4, height: 32, overflow: Overflow.SHRINK },
      );
      themeLabel.node.setPosition(0, -halfH + 42, 0);

      // 星星显示
      const starsStr = '★'.repeat(bestStars) + '☆'.repeat(5 - bestStars);
      const starsLabel = createLabel(card, 'Stars', starsStr, 26, new Color(255, 220, 100));
      starsLabel.node.setPosition(0, -halfH + 72, 0);

      if (bestStars === 0) {
        const playLabel = createLabel(card, 'Play', '▶ 开始', 28, new Color(255, 255, 255, 200));
        playLabel.node.setPosition(0, halfH - 32, 0);
      }
      
      // 通关时间记录
      const progress = this.app.context.loadProgress();
      const levelResult = progress.completedLevels[level.id];
      if (levelResult) {
        const timeLabelText = `${levelResult.elapsedSeconds}s`;
        const timeLabel = createLabel(card, 'Time', timeLabelText, 18, new Color(255, 255, 255, 120));
        timeLabel.node.setPosition(halfW - 35, -halfH + 22, 0);
      }
    }

    // 新机制提示（高亮徽章）
    if (level.newMechanic) {
      const newBadge = new Node('NewBadge');
      newBadge.setParent(card);
      newBadge.layer = UI_2D_LAYER;
      const badgeUT = newBadge.addComponent(UITransform);
      badgeUT.setContentSize(70, 28);
      newBadge.setPosition(halfW - 35, halfH - 15, 0);
      const badgeGfx = newBadge.addComponent(Graphics);
      badgeGfx.fillColor = new Color(255, 200, 0, 200);
      badgeGfx.roundRect(-35, -14, 70, 28, 14);
      badgeGfx.fill();
      const badgeLabel = newBadge.addComponent(Label);
      badgeLabel.string = 'NEW';
      badgeLabel.fontSize = 16;
      badgeLabel.color = new Color(40, 40, 40);
      badgeLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
      badgeLabel.verticalAlign = VerticalTextAlignment.CENTER;
    }

    return card;
  }

  /**
   * 在卡片上绘制主题小图标（纯 Graphics API） - 优化版
   */
  drawThemeIcon(gfx: Graphics, theme: string, cx: number, cy: number, size: number): void {
    const s = size * 0.5;

    // 主题徽章底座：柔和阴影 → 主题色圆盘 → 顶部高光，赋予图标层次与主题辨识度
    const badgeR = s * 1.05;
    // 底部阴影盘（下移 2px，深色半透明）
    gfx.fillColor = new Color(0, 0, 0, 28);
    gfx.circle(cx, cy - 2, badgeR);
    gfx.fill();
    // 主题色圆盘
    const base = THEME_COLORS[theme] ?? new Color(200, 200, 200);
    gfx.fillColor = new Color(base.r, base.g, base.b, 210);
    gfx.circle(cx, cy, badgeR);
    gfx.fill();
    // 圆盘描边（提亮，勾勒边界）
    gfx.strokeColor = new Color(255, 255, 255, 90);
    gfx.lineWidth = 1.5;
    gfx.circle(cx, cy, badgeR);
    gfx.stroke();
    // 顶部高光（用扁平圆角矩形模拟，位于圆盘上半部）
    gfx.fillColor = new Color(255, 255, 255, 55);
    gfx.roundRect(cx - badgeR * 0.5, cy + badgeR * 0.35, badgeR, badgeR * 0.28, badgeR * 0.14);
    gfx.fill();

    // 原有图标线条（白色半透明）绘制在徽章之上
    gfx.fillColor = new Color(255, 255, 255, 100);
    gfx.strokeColor = new Color(255, 255, 255, 140);
    gfx.lineWidth = 2.5;

    switch (theme) {
      case 'wall': {
        // 砖墙 + 刷子组合
        // 砖块纹理
        gfx.fillColor = new Color(255, 255, 255, 60);
        gfx.rect(cx - s * 0.5, cy - s * 0.5, s * 1.0, s * 1.0);
        gfx.fill();
        // 砖缝
        gfx.strokeColor = new Color(255, 255, 255, 100);
        gfx.lineWidth = 1;
        gfx.moveTo(cx - s * 0.5, cy);
        gfx.lineTo(cx + s * 0.5, cy);
        gfx.stroke();
        gfx.moveTo(cx, cy - s * 0.5);
        gfx.lineTo(cx, cy + s * 0.5);
        gfx.stroke();
        // 刷子
        gfx.fillColor = new Color(255, 255, 255, 180);
        gfx.roundRect(cx - s * 0.25, cy - s * 0.7, s * 0.5, s * 1.0, 3);
        gfx.fill();
        gfx.fillColor = new Color(255, 255, 255, 120);
        gfx.roundRect(cx - s * 0.12, cy + s * 0.3, s * 0.24, s * 0.5, 2);
        gfx.fill();
        break;
      }
      case 'sticker': {
        // 贴纸图标 - 可爱的撕纸边缘
        gfx.fillColor = new Color(255, 255, 255, 100);
        const corners = [
          {x: cx - s * 0.5, y: cy - s * 0.5},
          {x: cx + s * 0.5, y: cy - s * 0.5},
          {x: cx + s * 0.5, y: cy + s * 0.3},
          {x: cx, y: cy + s * 0.6},  // 撕起的角
          {x: cx - s * 0.5, y: cy + s * 0.3}
        ];
        gfx.moveTo(corners[0].x, corners[0].y);
        for (let i = 1; i < corners.length; i++) {
          gfx.lineTo(corners[i].x, corners[i].y);
        }
        gfx.close();
        gfx.fill();
        // 撕起的角阴影
        gfx.fillColor = new Color(0, 0, 0, 30);
        gfx.moveTo(cx - s * 0.15, cy + s * 0.2);
        gfx.lineTo(cx + s * 0.15, cy + s * 0.2);
        gfx.lineTo(cx, cy + s * 0.5);
        gfx.close();
        gfx.fill();
        // 小星星装饰
        gfx.fillColor = new Color(255, 255, 100, 180);
        for (let i = 0; i < 3; i++) {
          const x = cx + (i - 1) * s * 0.3;
          const y = cy - s * 0.15;
          drawStar(gfx, x, y, s * 0.12);
        }
        break;
      }
      case 'hole': {
        // 墙洞图标 - 圆形洞口 + 碎屑
        // 洞口
        gfx.fillColor = new Color(40, 35, 30, 180);
        gfx.circle(cx, cy, s * 0.55);
        gfx.fill();
        // 洞口边缘光
        gfx.strokeColor = new Color(255, 255, 255, 80);
        gfx.lineWidth = 2;
        gfx.circle(cx, cy, s * 0.55);
        gfx.stroke();
        // 碎屑颗粒
        gfx.fillColor = new Color(255, 255, 255, 100);
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2 + Math.PI / 12;
          const px = cx + Math.cos(angle) * s * 0.45;
          const py = cy + Math.sin(angle) * s * 0.45;
          gfx.rect(px - 2, py - 2, 4, 4);
          gfx.fill();
        }
        // 修补工具 - 刮刀
        gfx.fillColor = new Color(200, 200, 220, 180);
        gfx.roundRect(cx - s * 0.7, cy - s * 0.7, s * 0.4, s * 0.7, 2);
        gfx.fill();
        gfx.fillColor = new Color(150, 150, 180, 180);
        gfx.roundRect(cx - s * 0.6, cy - s * 0.1, s * 0.2, s * 0.5, 1);
        gfx.fill();
        break;
      }
      case 'floor': {
        // 木板图标
        for (let i = 0; i < 3; i++) {
          const y = cy - s * 0.35 + i * s * 0.35;
          gfx.roundRect(cx - s * 0.5, y, s, s * 0.28, 3);
          gfx.fill();
          gfx.stroke();
        }
        break;
      }
      case 'furniture': {
        // 椅子/沙发图标
        gfx.roundRect(cx - s * 0.45, cy - s * 0.15, s * 0.9, s * 0.4, 6);
        gfx.fill();
        gfx.stroke();
        gfx.roundRect(cx - s * 0.45, cy - s * 0.45, s * 0.9, s * 0.3, 6);
        gfx.fill();
        gfx.stroke();
        break;
      }
      case 'phone': {
        // 手机图标
        gfx.roundRect(cx - s * 0.25, cy - s * 0.5, s * 0.5, s, 6);
        gfx.fill();
        gfx.stroke();
        // 屏幕
        gfx.fillColor = new Color(255, 255, 255, 40);
        gfx.roundRect(cx - s * 0.18, cy - s * 0.35, s * 0.36, s * 0.6, 3);
        gfx.fill();
        // Home 键
        gfx.fillColor = new Color(255, 255, 255, 80);
        gfx.circle(cx, cy + s * 0.38, s * 0.06);
        gfx.fill();
        break;
      }
    }
  }

  /** 隐藏关卡卡片 —— 带迷雾、闪烁特效 */
  createSecretLevelCard(
    parent: Node,
    level: LevelConfig,
    index: number,
    unlocked: boolean,
    bestStars: number,
  ): Node {
    const cardW = 280;
    // 134 高 = 旅程区底(-358) 与翻页导航顶(-508) 之间的空档；原 200 高压住导航 52px
    const cardH = 134;
    const card = new Node(`Level_${index + 1}_Secret`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(cardW, cardH);

    const gfx = card.addComponent(Graphics);
    const halfW = cardW / 2;
    const halfH = cardH / 2;

    if (unlocked) {
      // 金色流光边框 + 炫光背景
      gfx.fillColor = new Color(20, 20, 40, 255);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();

      gfx.strokeColor = withAlpha(C.brand.accent, 220);
      gfx.lineWidth = 4;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();

      // 三行自上而下堆叠（2026-11-19 垂直布局契约，行距 8）：
      // 原 200 高卡内 '???'(y=20)/标题(y=-30)/传说(y=-60) 盒互相重叠 2~15px。
      const secretNum = createLabel(card, 'Num', '???', 44, C.brand.accent);
      secretNum.node.setPosition(0, 38, 0);   // 盒 [11, 65]

      const titleLabel = createLabel(card, 'Title', level.title, 22, C.text.gold);
      titleLabel.node.setPosition(0, -13, 0); // 盒 [-29, 3]

      // 传说关卡 + 星级/挑战提示合并为一行（原三行在 134 高内放不下）
      const tailText = bestStars > 0
        ? `传说关卡 · ${'★'.repeat(bestStars)}${'☆'.repeat(5 - bestStars)}`
        : '传说关卡 · 点击挑战';
      const tailLabel = createLabel(card, 'Tail', tailText, 18, C.brand.accent);
      tailLabel.node.setPosition(0, -51, 0);  // 盒 [-65, -37]
    } else {
      // 迷雾/锁状态
      gfx.fillColor = new Color(40, 40, 60, 255);
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.fill();

      gfx.strokeColor = new Color(100, 100, 140, 200);
      gfx.lineWidth = 3;
      gfx.roundRect(-halfW, -halfH, cardW, cardH, 16);
      gfx.stroke();

      // 三行自上而下堆叠（2026-11-19 垂直布局契约，行距 8）：
      // 原锁图标(y=10)/'???'(y=-30) 盒重叠 15px，条件行(y=halfH-30) 高高在上。
      const lockIcon = createLabel(card, 'Lock', '🌫️', 28, new Color(150, 150, 200));
      lockIcon.node.setPosition(0, 44, 0);    // 盒 [25, 63]

      const secretLabel = createLabel(card, 'Secret', '???', 32, new Color(200, 200, 240));
      secretLabel.node.setPosition(0, -4, 0); // 盒 [-25, 17]

      const condLabel = createLabel(
        card,
        'Condition',
        '通关第20关解锁',
        22,
        new Color(180, 180, 220),
      );
      condLabel.node.setPosition(0, -49, 0);  // 盒 [-65, -33]
    }

    return card;
  }

  /**
   * 关卡选择页左右滑动翻页动画
   */
  animatePageTransition(direction: 'left' | 'right'): void {
    const currentCards = this.app.menuView.children.filter(c => c.name.startsWith('Level_') || c.name === 'SecretLevel');
    const targetX = direction === 'left' ? -DESIGN_WIDTH : DESIGN_WIDTH;

    // 当前卡片滑出
    currentCards.forEach((card, i) => {
      tween(card)
        .delay(i * 0.03)
        .to(0.25, { position: new Vec3(card.position.x + targetX, card.position.y, 0) }, { easing: 'sineIn' })
        .start();
    });

    // 翻页 + 重建
    this.app.scheduleOnce(() => {
      this.app.menuPage += direction === 'left' ? 1 : -1;
      safeDestroyAllChildren(this.app.menuView);
      this.buildMenuUI();

      // 新卡片从反方向滑入
      // 仅卡片参与滑入动画；站点圆点（JourneyStation）保持静止
      const newCards = this.app.menuView.children.filter(c => /^Journey_\d+$/.test(c.name) || c.name.startsWith('Level_') || c.name === 'SecretLevel');
      newCards.forEach((card, i) => {
        const finalX = card.position.x;
        card.setPosition(card.position.x - targetX, card.position.y, 0);
        tween(card)
          .delay(i * 0.03)
          .to(0.25, { position: new Vec3(finalX, card.position.y, 0) }, { easing: 'sineOut' })
          .start();
      });
    }, 0.3);
  }
}
