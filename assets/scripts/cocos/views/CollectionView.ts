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
import { SHOP_ITEMS, type ShopItem } from '../../domain/shopConfig.ts';


/**
 * CollectionView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class CollectionView {
  constructor(readonly app: GameApp) {}

  showCollection(resetPage: boolean = true): void {
    this.app.state = GameState.Collection;
    if (resetPage) {
      this.app.collectionPage = 0;
      this.app.collectionTab = 'album';
    }
    this.app.hideAllViews();
    this.app.ui.clearPopups(); // 视图切换默认清空弹窗栈，防止弹窗穿透到新视图
    // 先销毁后激活：collectionView 处于非激活状态时清理旧子节点
    safeDestroyAllChildren(this.app.collectionView);
    this.app.ui.show('collection', 0.3);
    this.buildCollectionUI();
  }

  buildCollectionUI(): void {
    const progress = this.app.context.loadProgress();
    const ITEMS_PER_PAGE = 6; // 2列×3行
    const cols = 2;
    const cardSize = 240;
    const gapX = 20;
    const gapY = 20;
    const startX = -((cols * cardSize + (cols - 1) * gapX) / 2) + cardSize / 2;
    const startY = 180;

    // 图鉴数据：关卡图鉴 + 工具皮肤
    type CollectionEntry = { id: string; name: string; icon: string; theme: string; type: 'album' | 'skins' };
    const albumItems: CollectionEntry[] = levelConfigs.map((l) => ({
      id: `album.${l.id}`,
      name: l.scenarioName ?? l.title,
      icon: THEME_LABELS[l.theme] ?? l.theme,
      theme: l.theme,
      type: 'album' as const,
    }));
    const skinItems: CollectionEntry[] = toolConfigs.map((t) => ({
      id: t.skinId,
      name: t.displayName,
      icon: t.abilityLabel,
      theme: '',
      type: 'skins' as const,
    }));
    const items = albumItems.concat(skinItems);
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE);

    // === 背景渐变（统一暖米色）===
    const bg = createGraphics(this.app.collectionView, 'Bg');
    drawPageBackground(bg);

    // === 顶部标题栏（品牌渐变）===
    const titleBar = createGraphics(this.app.collectionView, 'TitleBar');
    drawTitleBarGradient(titleBar, 120);

    // 标题装饰线
    const titleDeco = createGraphics(this.app.collectionView, 'TitleDeco');
    titleDeco.fillColor = withAlpha(C.text.onBrand, 60);
    titleDeco.rect(-DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 122, DESIGN_WIDTH, 2);
    titleDeco.fill();

    // 标题 + 书图标
    const titleIcon = new Node('CollectionTitleIcon');
    titleIcon.setParent(this.app.collectionView);
    titleIcon.layer = UI_2D_LAYER;
    titleIcon.addComponent(UITransform).setContentSize(36, 36);
    titleIcon.setPosition(-78, DESIGN_HEIGHT / 2 - 50, 0);
    const titleIconGfx = titleIcon.addComponent(Graphics);
    titleIconGfx.fillColor = C.text.onBrand;
    titleIconGfx.strokeColor = C.text.onBrand;
    titleIconGfx.lineWidth = 2.4;
    drawIcon(titleIconGfx, 'book', 0, 0, 32);

    const title = createLabel(this.app.collectionView, 'Title', '修复图鉴', 42, C.text.onBrand);
    title.node.setPosition(20, DESIGN_HEIGHT / 2 - 50, 0);

    // 进度统计（右上角）
    const albumUnlocked = progress.unlockedAlbumEntries.length;
    const albumTotal = levelConfigs.length;
    const progressStr = `${albumUnlocked}/${albumTotal}`;
    const progressLabel = createLabel(this.app.collectionView, 'Progress', progressStr, 24, new Color(255, 255, 255, 200));
    progressLabel.node.setPosition(DESIGN_WIDTH / 2 - 80, DESIGN_HEIGHT / 2 - 85, 0);

    // 返回按钮
    const backBtn = createButton(this.app.collectionView, 'Back', '← 返回', 140, 50, () => this.app.showMenu());
    backBtn.setPosition(-DESIGN_WIDTH / 2 + 90, DESIGN_HEIGHT / 2 - 50, 0);
    const backGfx = backBtn.getComponent(Graphics);
    if (backGfx) {
      backGfx.fillColor = new Color(255, 255, 255, 40);
      backGfx.roundRect(-70, -25, 140, 50, 25);
      backGfx.fill();
    }

    // Tab切换按钮（圆角胶囊样式 + 矢量图标）
    // y=482：与顶部装饰线(522)净距 15（2026-11-19：原 -150=490 仅 3px）
    const tabY = DESIGN_HEIGHT / 2 - 158;
    const albumTabBtn = createIconTextButton(
      this.app.collectionView, 'AlbumTab', 'book', '关卡图鉴', 200, 50,
      () => { this.app.collectionTab = 'album'; this.app.collectionPage = 0; this.showCollection(false); },
    );
    albumTabBtn.setPosition(-110, tabY, 0);
    const albumTabGfx = albumTabBtn.getComponent(Graphics);
    if (albumTabGfx) {
      if (this.app.collectionTab === 'album') {
        albumTabGfx.fillColor = withAlpha(C.text.onBrand, 50);
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.fill();
        albumTabGfx.strokeColor = withAlpha(C.text.onBrand, 100);
        albumTabGfx.lineWidth = 2;
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.stroke();
      } else {
        albumTabGfx.fillColor = withAlpha(C.text.onBrand, 15);
        albumTabGfx.roundRect(-100, -25, 200, 50, 25);
        albumTabGfx.fill();
      }
    }

    const skinsTabBtn = createIconTextButton(
      this.app.collectionView, 'SkinsTab', 'palette', '工具皮肤', 200, 50,
      () => { this.app.collectionTab = 'skins'; this.app.collectionPage = 0; this.showCollection(false); },
    );
    skinsTabBtn.setPosition(110, tabY, 0);
    const skinsTabGfx = skinsTabBtn.getComponent(Graphics);
    if (skinsTabGfx) {
      if (this.app.collectionTab === 'skins') {
        skinsTabGfx.fillColor = withAlpha(C.text.onBrand, 50);
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.fill();
        skinsTabGfx.strokeColor = withAlpha(C.text.onBrand, 100);
        skinsTabGfx.lineWidth = 2;
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.stroke();
      } else {
        skinsTabGfx.fillColor = withAlpha(C.text.onBrand, 15);
        skinsTabGfx.roundRect(-100, -25, 200, 50, 25);
        skinsTabGfx.fill();
      }
    }

    // 当前tab的items
    const currentItems = this.app.collectionTab === 'album' ? albumItems : skinItems;
    const currentTotalPages = Math.ceil(currentItems.length / ITEMS_PER_PAGE);
    const pageStart = this.app.collectionPage * ITEMS_PER_PAGE;
    const pageEnd = Math.min(pageStart + ITEMS_PER_PAGE, currentItems.length);
    const pageItems = currentItems.slice(pageStart, pageEnd);

    pageItems.forEach((item, pageIndex) => {
      const col = pageIndex % cols;
      const row = Math.floor(pageIndex / cols);
      const x = startX + col * (cardSize + gapX);
      const y = startY - row * (cardSize + gapY);

      const unlocked = this.app.collectionTab === 'album'
        ? progress.unlockedAlbumEntries.includes(item.id)
        : progress.unlockedToolSkins.includes(item.id);

      // 获取关卡星级（仅图鉴tab）
      let stars = 0;
      if (this.app.collectionTab === 'album') {
        const level = levelConfigs.find(l => `album.${l.id}` === item.id);
        if (level) {
          stars = progress.highestStarsByLevel[level.id] ?? 0;
        }
      }

      const card = this.createCollectionCard(
        this.app.collectionView, item.name, item.icon, unlocked, cardSize,
        item.theme || '', stars,
      );
      card.setPosition(x, y, 0);

      // 入场弹跳动画（交错延迟）
      card.setScale(0.3, 0.3, 1);
      tween(card)
        .delay(pageIndex * 0.06)
        .to(0.25, { scale: new Vec3(1.08, 1.08, 1) }, { easing: 'backOut' })
        .to(0.12, { scale: new Vec3(1, 1, 1) })
        .start();
    });

    // === 翻页导航 ===
    const pageLabel = createLabel(
      this.app.collectionView, 'PageLabel',
      `${this.app.collectionPage + 1} / ${currentTotalPages}`,
      28, new Color(200, 210, 220, 180),
    );
    pageLabel.node.setPosition(0, -DESIGN_HEIGHT / 2 + 100, 0);

    if (this.app.collectionPage > 0) {
      const prevBtn = createButton(this.app.collectionView, 'PrevBtn', '← 上一页', 180, 50, () => {
        this.app.collectionPage--;
        this.showCollection(false);
      });
      prevBtn.setPosition(-150, -DESIGN_HEIGHT / 2 + 100, 0);
      const prevGfx = prevBtn.getComponent(Graphics);
      if (prevGfx) {
        prevGfx.fillColor = new Color(255, 255, 255, 30);
        prevGfx.roundRect(-90, -25, 180, 50, 25);
        prevGfx.fill();
        prevGfx.strokeColor = new Color(255, 255, 255, 60);
        prevGfx.lineWidth = 1.5;
        prevGfx.roundRect(-90, -25, 180, 50, 25);
        prevGfx.stroke();
      }
    }

    if (this.app.collectionPage < currentTotalPages - 1) {
      const nextBtn = createButton(this.app.collectionView, 'NextBtn', '下一页 →', 180, 50, () => {
        this.app.collectionPage++;
        this.showCollection(false);
      });
      nextBtn.setPosition(150, -DESIGN_HEIGHT / 2 + 100, 0);
      const nextGfx = nextBtn.getComponent(Graphics);
      if (nextGfx) {
        nextGfx.fillColor = withAlpha(C.brand.primary, 180);
        nextGfx.roundRect(-90, -25, 180, 50, 25);
        nextGfx.fill();
      }
    }
  }

  createCollectionCard(
    parent: Node, name: string, icon: string, unlocked: boolean, size: number,
    theme: string = '', stars: number = 0,
  ): Node {
    const card = new Node(`Card_${name}`);
    card.setParent(parent);
    card.layer = UI_2D_LAYER;
    const ut = card.addComponent(UITransform);
    ut.setContentSize(size, size);

    const gfx = card.addComponent(Graphics);
    const half = size / 2;
    const radius = 20;

    if (unlocked) {
      // === 解锁卡片：主题渐变背景 ===
      const gradient = theme && THEME_CARD_GRADIENTS[theme]
        ? THEME_CARD_GRADIENTS[theme]
        : [new Color(120, 140, 160), new Color(80, 100, 120)];
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const r = Math.round(gradient[0].r + (gradient[1].r - gradient[0].r) * t);
        const g = Math.round(gradient[0].g + (gradient[1].g - gradient[0].g) * t);
        const b = Math.round(gradient[0].b + (gradient[1].b - gradient[0].b) * t);
        gfx.fillColor = new Color(r, g, b);
        const ySlice = half - (size / steps) * i;
        gfx.rect(-half, ySlice - size / steps, size, size / steps + 1);
        gfx.fill();
      }
      // 圆角裁剪效果：描边金色高光边框
      gfx.strokeColor = new Color(255, 215, 0, 120);
      gfx.lineWidth = 2.5;
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.stroke();

      // 顶部高光条
      gfx.fillColor = new Color(255, 255, 255, 35);
      gfx.roundRect(-half + 4, half - 28, size - 8, 24, 12);
      gfx.fill();
    } else {
      // === 未解锁卡片：深色半透明 ===
      gfx.fillColor = new Color(55, 62, 72, 220);
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.fill();
      // 虚线边框效果
      gfx.strokeColor = new Color(100, 110, 125, 100);
      gfx.lineWidth = 2;
      gfx.roundRect(-half, -half, size, size, radius);
      gfx.stroke();
      // 内部暗纹
      gfx.fillColor = new Color(0, 0, 0, 25);
      gfx.roundRect(-half + 6, -half + 6, size - 12, size - 12, radius - 4);
      gfx.fill();
    }

    if (unlocked) {
      // 大图标（主题 emoji）
      const iconLabel = createLabel(card, 'Icon', icon, 56, new Color(255, 255, 255, 230));
      iconLabel.node.setPosition(0, 35, 0);

      // 名称 — 白色，更醒目（y 走垂直布局契约：与下方星标保持 ≥8px 净距，
      // 原 -half+52 与星标盒重叠 8px，2026-11-19）
      const maxNameLen = 8;
      const displayName = name.length > maxNameLen ? name.slice(0, maxNameLen) + '…' : name;
      const nameLabel = createLabel(card, 'Name', displayName, 22, new Color(255, 255, 255, 240));
      nameLabel.node.setPosition(0, -half + 68, 0);

      // 星级显示（金色星星）
      if (stars > 0) {
        const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);
        const starsLabel = createLabel(card, 'Stars', starStr, 22, new Color(255, 215, 0));
        starsLabel.node.setPosition(0, -half + 28, 0);
      }
    } else {
      // 锁图标 + 未解锁文字（矢量锁，替代 emoji）
      const lockIcon = new Node('AlbumLockIcon');
      lockIcon.setParent(card);
      lockIcon.layer = UI_2D_LAYER;
      lockIcon.addComponent(UITransform).setContentSize(40, 40);
      lockIcon.setPosition(0, 25, 0);
      const lockIconGfx = lockIcon.addComponent(Graphics);
      lockIconGfx.fillColor = withAlpha(C.text.secondary, 160);
      lockIconGfx.strokeColor = withAlpha(C.text.secondary, 160);
      lockIconGfx.lineWidth = 2.6;
      drawIcon(lockIconGfx, 'lock', 0, 0, 34);

      const maxNameLen = 8;
      const displayName = name.length > maxNameLen ? name.slice(0, maxNameLen) + '…' : name;
      const nameLabel = createLabel(card, 'Name', displayName, 18, withAlpha(C.text.onDark, 140));
      nameLabel.node.setPosition(0, -half + 45, 0);
    }

    return card;
  }
}
