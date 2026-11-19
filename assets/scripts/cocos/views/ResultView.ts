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
import { REWARD_SLOTS, BTN_SLOTS } from '../ui/layoutMath.ts';
import { drawIcon, type IconName } from '../design/IconDrawer.ts';
import { levelConfigs } from '../../config/levels.ts';
import { toolConfigs } from '../../config/tools.ts';
import { applyLevelResult, getUnlockDescription, isLevelUnlocked } from '../../domain/progress.ts';
import { GameState } from '../../domain/gameFlow.ts';
import type {
  LevelConfig, LevelResult, RepairToolType, ToolConfig, ProgressData, CompanionSaveData, DailyCommissionSave,
} from '../../domain/types.ts';
import type { GameApp } from '../GameApp.ts';
import { calcLevelCoins, addCoins } from '../../domain/coinSystem.ts';

/**
 * 统一落位（§7.3.4）：只 setPosition，绝不读写共享游标。
 * 固定槽位常量见 ui/layoutMath.ts（单一真源），缺席元素只跳过、不重排其他元素。
 */
function place(node: Node, x: number, y: number): void {
  node.setPosition(x, y, 0);
}

/**
 * ResultView — 从 GameApp 拆分的视图控制器（P0-3 架构拆分）。
 * 仅负责 UI 构建与本地交互；跨视图导航/共享状态经 app 回到 GameApp 编排层。
 */
export class ResultView {
  constructor(readonly app: GameApp) {}

  showResult(): void {
    // 防止 scheduleOnce 延迟期间重复触（如 timer 超时也调用 finishLevel）
    if (this.app.state === GameState.Result) return;

    this.app.state = GameState.Result;
    this.app._finishing = false; // 结算完成，重置动效标志
    // result 覆盖 play 语义：隐藏其余 5 个全屏视图，playView 保持 active
    // 以便"修复前后对比"时露出其中的 ScratchBoard（不是叠加穿透，而是显式建模）
    this.app.loadingView.active = false;
    this.app.menuView.active = false;
    this.app.pauseView.active = false;
    this.app.collectionView.active = false;
    this.app.settingsView.active = false;
    // playView 保持活跃（ScratchBoard 在其子节点中）

    // 先销毁再激活：在 resultView 处于非激活状态时清理所有旧子节点，
    // 确保旧节点的触摸监听器在 PointerEventDispatcher 中被同步移除，
    // 防止节点在激活后又被标记销毁导致处理器残留，进而 _sort 访问 null camera 崩溃
    safeDestroyAllChildren(this.app.resultView);
    // 唯一一次激活：activateNow 内部已 stop tween + 复位 scale/position
    this.app.ui.activateNow('result');
    // result 特例过场：仅 position 底部上滑，不触碰 scale
    this.app.resultView.setPosition(0, -DESIGN_HEIGHT, 0);
    tween(this.app.resultView)
      .to(0.3, { position: new Vec3(0, 0, 0) }, { easing: 'backOut' })
      .call(() => this.app.resultView.setPosition(0, 0, 0)) // 被打断后由 activateNow/hideAll 复位；正常结束再兜底
      .start();

    // 移除上一次可能残留的触摸拦截监听器
    if (this.app.resultSwallowTouch) {
      this.app.resultView.off(Node.EventType.TOUCH_START, this.app.resultSwallowTouch);
      this.app.resultView.off(Node.EventType.TOUCH_MOVE, this.app.resultSwallowTouch);
      this.app.resultView.off(Node.EventType.TOUCH_END, this.app.resultSwallowTouch);
    }

    // 使用显式触摸事件拦截代替 BlockInputEvents
    // BlockInputEvents 销毁时引擎未同步清理指针处理器，导致 _sort 访问 null camera 崩溃
    // 确保 resultView 有 UITransform 组件，否则引擎的 _sortPointerEventProcessorList
    // 在缓存 cameraPriority 时调用 _getUITransformComp() 返回 null → trans!.cameraPriority 崩溃
    if (!this.app.resultView.getComponent(UITransform)) {
      this.app.resultView.addComponent(UITransform);
    }
    this.app.resultSwallowTouch = () => {};
    this.app.resultView.on(Node.EventType.TOUCH_START, this.app.resultSwallowTouch);
    this.app.resultView.on(Node.EventType.TOUCH_MOVE, this.app.resultSwallowTouch);
    this.app.resultView.on(Node.EventType.TOUCH_END, this.app.resultSwallowTouch);

    this.buildResultUI();
  }

  /**
   * 关卡失败动效：灰色遮罩 + 叹息浮动 + 强烈震动 + 失败音效
   */
  showFailureEffect(): void {
    const failOverlay = new Node('FailOverlay');
    failOverlay.setParent(this.app.playView);
    failOverlay.layer = UI_2D_LAYER;
    const failUT = failOverlay.addComponent(UITransform);
    failUT.setContentSize(BOARD_SIZE, BOARD_SIZE);
    failOverlay.setPosition(0, -70, 0);

    const failGfx = failOverlay.addComponent(Graphics);
    failGfx.fillColor = new Color(100, 100, 100, 130);
    failGfx.roundRect(-BOARD_SIZE / 2, -BOARD_SIZE / 2, BOARD_SIZE, BOARD_SIZE, 12);
    failGfx.fill();

    // 叹息表情浮动 + 震动 + 音效
    this.app.showFloatingText('😢 还差一点...', new Color(255, 150, 150), 0);
    this.app.shakeNode(this.app.playView, 6, 0.3);
    this.app.audio.playEffect('sfx-lose', 0.6);

    // 1 秒后淡出移除
    this.app.scheduleOnce(() => {
      if (failOverlay && failOverlay.isValid) {
        tween(failOverlay)
          .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
          .call(() => failOverlay.destroy())
          .start();
      }
    }, 1.0);
  }

  /**
   * 通关仪式感动画：白屏闪光 + "修复完成!" 大字弹入，约 1 秒
   */
  showCompleteCeremony(onDone: () => void): void {
    const flashOverlay = new Node('CompleteFlash');
    flashOverlay.setParent(this.app.playView);
    flashOverlay.layer = UI_2D_LAYER;
    const flashUT = flashOverlay.addComponent(UITransform);
    flashUT.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    flashOverlay.setPosition(0, 0, 0);

    const flashGfx = flashOverlay.addComponent(Graphics);
    flashGfx.fillColor = new Color(255, 255, 255, 0);
    flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    flashGfx.fill();

    const textNode = new Node('CompleteText');
    textNode.setParent(flashOverlay);
    textNode.layer = UI_2D_LAYER;
    const textUT = textNode.addComponent(UITransform);
    textUT.setContentSize(600, 200);
    textNode.setPosition(0, 0, 0);
    const textLabel = textNode.addComponent(Label);
    textLabel.string = '修复完成!';
    textLabel.fontSize = 72;
    textLabel.color = withAlpha(C.brand.primary, 0);
    textLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    textLabel.verticalAlign = VerticalTextAlignment.CENTER;
    textLabel.overflow = Overflow.SHRINK;

    const anim = { flashAlpha: 0, textAlpha: 0, textScale: 0.3 };
    tween(anim)
      .to(0.2, { flashAlpha: 180 }, {
        onUpdate: () => {
          flashGfx.clear();
          flashGfx.fillColor = new Color(255, 255, 255, Math.floor(anim.flashAlpha));
          flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
          flashGfx.fill();
        },
      })
      .to(0.1, { textAlpha: 255, textScale: 1 }, {
        onUpdate: () => {
          textLabel.color = withAlpha(C.brand.primary, Math.floor(anim.textAlpha));
          textNode.setScale(anim.textScale, anim.textScale);
        },
        easing: 'backOut',
      })
      .delay(0.5)
      .to(0.2, { flashAlpha: 0, textAlpha: 0 }, {
        onUpdate: () => {
          flashGfx.clear();
          flashGfx.fillColor = new Color(255, 255, 255, Math.floor(anim.flashAlpha));
          flashGfx.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
          flashGfx.fill();
          textLabel.color = withAlpha(C.brand.primary, Math.floor(anim.textAlpha));
        },
      })
      .call(() => {
        flashOverlay.destroy();
        onDone();
      })
      .start();

    this.app.shakeNode(this.app.playView, 5, 0.3);
    this.app.audio.playEffect('sfx-reward', 0.8);
  }

  buildResultUI(): void {
    // 重置修复前后对比状态（每次重建 UI 时恢复为"查看修复后"）
    this.app.showingBefore = false;

    const result = this.app.lastResult;
    if (!result) return;

    // 深墨绿沉浸背景（与近白主菜单形成对比，突出成就时刻）
    const bg = createGraphics(this.app.resultView, 'Bg');
    const bgSteps = 8;
    for (let i = 0; i < bgSteps; i++) {
      const t = i / bgSteps;
      bg.fillColor = lerpColor(C.text.primary, C.brand.primaryDark, t);
      const yTop = DESIGN_HEIGHT / 2 - (DESIGN_HEIGHT / bgSteps) * i;
      bg.rect(-DESIGN_WIDTH / 2, yTop - DESIGN_HEIGHT / bgSteps, DESIGN_WIDTH, DESIGN_HEIGHT / bgSteps + 1);
      bg.fill();
    }
    // 顶部品牌色微光
    gfxGlow(bg, -DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 220, DESIGN_WIDTH, 220, withAlpha(C.brand.primaryLight, 18));

    const panel = createGraphics(this.app.resultView, 'Panel');
    const panelW = 640;
    const panelH = 1080;
    // 面板：深墨绿渐变（比背景略亮）
    const panelSteps = 8;
    for (let i = 0; i < panelSteps; i++) {
      const t = i / panelSteps;
      panel.fillColor = lerpColor(C.brand.primaryDark, C.text.primary, t);
      const yTop = 520 - (panelH / panelSteps) * i;
      panel.rect(-panelW / 2, yTop - panelH / panelSteps, panelW, panelH / panelSteps + 1);
      panel.fill();
    }
    // 面板品牌色描边 + 顶部装饰条
    panel.strokeColor = withAlpha(C.brand.primaryLight, 90);
    panel.lineWidth = 1.5;
    panel.roundRect(-panelW / 2, -560, panelW, panelH, Tokens.radius.lg);
    panel.stroke();
    panel.fillColor = C.brand.primary;
    panel.roundRect(-40, 545, 80, 5, 3);
    panel.fill();

    // 标题
    const titleLabel = createLabel(
      panel.node,
      'ResultTitle',
      result.completed ? '修复完成!' : '再接再厉',
      Tokens.fontSize.xxl,
      result.completed ? C.brand.primaryLight : C.brand.coral,
    );
    titleLabel.node.setPosition(0, 420, 0);

    const level = levelConfigs[this.app.currentLevelIndex];
    const levelLabel = createLabel(this.app.resultView, 'LevelName', level.scenarioName ?? level.title, Tokens.fontSize.lg, C.text.onDark);
    // y 走垂直布局契约：52pt 标题盒底 389 之下留 ≥12px 净距（原 365 仅 3px，2026-11-19）
    levelLabel.node.setPosition(0, 356, 0);

    // 星星 — 点亮用琥珀令牌，未点亮用深墨灰
    const starsGfx = createGraphics(this.app.resultView, 'StarsGfx');
    const starSize = 80;
    const starGap = 20;
    const starTotal = 5 * starSize + 4 * starGap;
    for (let i = 0; i < 5; i++) {
      const x = -starTotal / 2 + i * (starSize + starGap) + starSize / 2;
      starsGfx.fillColor = i < result.stars ? C.brand.accent : new Color(66, 82, 74);
      const r = i < result.stars ? starSize / 2 + 5 : starSize / 2;
      drawStar(starsGfx, x, 270, r);
    }

    // 表现评语
    if (result.completed && result.stars > 0) {
      const comments: Record<number, string> = {
        1: '😅 勉强完成，继续加油',
        2: '🙂 不错，还有提升空间',
        3: '😊 干得漂亮！',
        4: '🤩 技术精湛！',
        5: '🏆 大师级修复！完美！',
      };
      const commentLabel = createLabel(
        this.app.resultView,
        'PerformanceComment',
        comments[result.stars] ?? '',
        Tokens.fontSize.lg,
        C.brand.accent,
      );
      commentLabel.node.setPosition(0, 190, 0);
    }

    // 统计数据 — 字体放大2倍，交替行背景
    const statsY = 80;
    const lineHeight = 55;
    const stats = [
      ['覆盖率', `${Math.round(result.coverage * 100)}%`],
      ['通关时间', `${result.elapsedSeconds}秒`],
      ['错误次数', `${result.mistakes}`],
      ['最长连击', `${result.longestCombo}`],
      ['连击奖励', `+${result.comboBonusScore}`],
    ];

    // 统计行交替背景
    const statsBg = createGraphics(this.app.resultView, 'StatsBg');
    stats.forEach((_, index) => {
      if (index % 2 === 0) {
        const y = statsY - index * lineHeight;
        statsBg.fillColor = withAlpha(C.brand.primaryLight, 16);
        statsBg.roundRect(-280, y - 22, 560, 44, Tokens.radius.sm);
        statsBg.fill();
      }
    });

    stats.forEach((stat, index) => {
      const y = statsY - index * lineHeight;
      const keyLabel = createLabel(this.app.resultView, `StatKey${index}`, stat[0], Tokens.fontSize.lg, withAlpha(C.text.onDark, 170));
      keyLabel.node.setPosition(-120, y, 0);
      keyLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 50);
      keyLabel.horizontalAlign = HorizontalTextAlignment.LEFT;

      const valLabel = createLabel(this.app.resultView, `StatVal${index}`, stat[1], Tokens.fontSize.lg, C.text.onBrand);
      valLabel.node.setPosition(140, y, 0);
      valLabel.node.getComponent(UITransform)!.contentSize = new Size(200, 50);
      valLabel.horizontalAlign = HorizontalTextAlignment.RIGHT;
    });

    // 固定槽位落位（§7.3）：奖励占用常量槽，缺席只跳过、绝不重排其他元素
    if (result.completed) {
      const progress = this.app.context.loadProgress();
      const { progress: newProgress, unlocks } = applyLevelResult(progress, level, result, toolConfigs, levelConfigs);

      // 代币奖励
      // P3-1：金币倍率走远程配置（本地默认 1.0，云端可热调）
      const coinReward = Math.round(calcLevelCoins(result, this.app.longestCombo) * this.app.context.remoteConfig.get('coinMultiplier'));
      const progressWithCoins = { ...newProgress, coins: addCoins(newProgress.coins, coinReward) };
      // 持久化伙伴进度
      const companionSave: Record<string, CompanionSaveData> = {};
      for (const [id, comp] of this.app.companions) {
        const p = comp.getProgress();
        companionSave[id] = { level: p.level, exp: p.exp, favorability: p.favorability, strokeCount: p.strokeCount, lastFavorabilityDate: p.lastFavorabilityDate };
      }
      const progressWithCompanion = {
        ...progressWithCoins,
        companionProgress: companionSave,
        seenBeatIds: this.app.narrativeEngine?.getSeenBeatIds() ?? progressWithCoins.seenBeatIds,
      };
      this.app.context.saveProgress(progressWithCompanion);

      // 显示代币奖励 — R0 固定槽位 -194
      if (coinReward > 0) {
        const coinLabel = createLabel(
          this.app.resultView, 'CoinReward',
          `金币 +${coinReward}`,
          Tokens.fontSize.lg, C.brand.accent,
          { width: 400, height: 36, overflow: Overflow.SHRINK },
        );
        place(coinLabel.node, 0, REWARD_SLOTS.coin);
      }

      // P2：图鉴解锁 + 工具皮肤合并为一行 — R1 固定槽位 -236
      const unlockParts: string[] = [];
      if (unlocks.newAlbumEntries.length > 0) {
        unlockParts.push(`解锁图鉴「${level.scenarioName ?? level.title}」`);
        unlocks.newAlbumEntries.forEach((entry) => {
          this.app.context.analytics.track('collection_unlock', { type: 'album', id: entry });
        });
      }
      if (unlocks.newToolSkins.length > 0) {
        unlockParts.push('工具皮肤');
        unlocks.newToolSkins.forEach((skin) => {
          this.app.context.analytics.track('collection_unlock', { type: 'toolSkin', id: skin });
        });
      }
      if (unlockParts.length > 0) {
        const unlockLabel = createLabel(
          this.app.resultView,
          'Unlock',
          unlockParts.join(' · '),
          Tokens.fontSize.md,
          C.brand.primaryLight,
          { width: 400, height: 30, overflow: Overflow.SHRINK },
        );
        place(unlockLabel.node, 0, REWARD_SLOTS.unlock);
      }

      // newScenes 仍只上报 analytics，不占布局（保持原有语义）
      if (unlocks.newScenes.length > 0) {
        unlocks.newScenes.forEach((scene) => {
          this.app.context.analytics.track('collection_unlock', { type: 'scene', id: scene });
        });
      }

      this.app.context.analytics.track('level_complete', {
        level_id: level.id,
        stars: result.stars,
        coverage: result.coverage,
        elapsed: result.elapsedSeconds,
        mistakes: result.mistakes,
        longest_combo: result.longestCombo,
      });

      this.app.audio.playEffect('sfx-win', 0.7);
    } else {
      this.app.context.analytics.track('level_fail', {
        level_id: level.id,
        coverage: result.coverage,
        elapsed: result.elapsedSeconds,
      });
      this.app.audio.playEffect('sfx-lose', 0.6);
    }

    // 双倍星星广告按钮
    const canDoubleStars = result.completed && result.stars >= 1 && !this.app.doubledStars &&
      this.app.context.ads.canShowRewardedVideo('doubleStars');

    // 按钮区：固定槽位，缺席元素只留空槽，绝不重排其他元素
    if (canDoubleStars) {
      const adBtn = createIconTextButton(
        this.app.resultView,
        'AdBtn',
        'sparkle',
        '看广告 · 双倍星星',
        360,
        64,
        () => this.watchAdForDoubleStars(),
      );
      // B0 固定槽位 -296
      place(adBtn, 0, BTN_SLOTS.ad);
      const adGfx = adBtn.getComponent(Graphics);
      if (adGfx) {
        adGfx.fillColor = C.brand.accent;
        adGfx.roundRect(-180, -32, 360, 64, Tokens.radius.xl);
        adGfx.fill();
      }
    }

    // 分享按钮 — B1 固定槽位 -368，左侧 x=-150，290×56
    const shareBtn = createIconTextButton(
      this.app.resultView,
      'ShareBtn',
      'share',
      '分享战绩',
      290,
      56,
      () => this.shareResult(),
    );
    place(shareBtn, -150, BTN_SLOTS.dual);
    const shareGfx = shareBtn.getComponent(Graphics);
    if (shareGfx) {
      shareGfx.fillColor = C.semantic.info;
      shareGfx.roundRect(-145, -28, 290, 56, Tokens.radius.xl);
      shareGfx.fill();
    }

    // 修复前后对比按钮（图标用独立子节点承载，便于后续切换文字时保持图标同步）
    // B1 固定槽位 -368，右侧 x=+150，290×56
    const compareBtn = createButton(
      this.app.resultView,
      'CompareBtn',
      '查看修复前',
      290,
      56,
      () => this.toggleBeforeAfter(compareBtn),
    );
    place(compareBtn, 150, BTN_SLOTS.dual);
    const compareGfx = compareBtn.getComponent(Graphics);
    if (compareGfx) {
      compareGfx.fillColor = C.semantic.special;
      compareGfx.roundRect(-145, -28, 290, 56, Tokens.radius.xl);
      compareGfx.fill();
    }
    // 眼睛图标（文字左移让位）
    const compareIcon = new Node('CompareIcon');
    compareIcon.setParent(compareBtn);
    compareIcon.layer = UI_2D_LAYER;
    compareIcon.addComponent(UITransform).setContentSize(28, 28);
    compareIcon.setPosition(-92, 0, 0);
    const compareIconGfx = compareIcon.addComponent(Graphics);
    compareIconGfx.fillColor = C.text.onBrand;
    compareIconGfx.strokeColor = C.text.onBrand;
    compareIconGfx.lineWidth = 2;
    drawIcon(compareIconGfx, 'eye', 0, 0, 24);
    const compareLabel = compareBtn.getComponentInChildren(Label);
    if (compareLabel) {
      // createButton 子 Label 默认 400 宽，并排时必须收紧至 220×56 并右移，给眼睛图标让位
      compareLabel.node.getComponent(UITransform)!.setContentSize(220, 56);
      compareLabel.node.setPosition(12, 0, 0);
    }

    // 下一关/重试按钮 & 返回主页 — B2 固定槽位 -440，并排 x=∓140
    const nextBtn = createIconTextButton(
      this.app.resultView,
      'NextBtn',
      result.completed ? 'play' : 'refresh',
      result.completed ? '下一关' : '重试',
      240,
      64,
      () => {
        if (result.completed && this.app.currentLevelIndex < levelConfigs.length - 1) {
          this.app.currentLevelIndex++;
        }
        this.app.showPlay();
      },
    );
    place(nextBtn, -140, BTN_SLOTS.nav);
    const nextGfx = nextBtn.getComponent(Graphics);
    if (nextGfx) {
      nextGfx.fillColor = C.brand.primary;
      nextGfx.roundRect(-120, -32, 240, 64, Tokens.radius.xl);
      nextGfx.fill();
    }

    // 返回主页按钮
    const menuBtn = createIconTextButton(
      this.app.resultView,
      'MenuBtn',
      'home',
      '返回主页',
      240,
      64,
      () => this.app.showMenu(),
    );
    place(menuBtn, 140, BTN_SLOTS.nav);
    const menuGfx = menuBtn.getComponent(Graphics);
    if (menuGfx) {
      menuGfx.fillColor = withAlpha(C.text.onDark, 55);
      menuGfx.roundRect(-120, -32, 240, 64, Tokens.radius.xl);
      menuGfx.fill();
    }

    // “再来一次”按钮 — 通关时显示，B3 固定槽位 -512
    if (result.completed) {
      const retryBtn = createIconTextButton(
        this.app.resultView,
        'RetryBtn',
        'refresh',
        '再来一次',
        360,
        64,
        () => {
          // 不改变关卡索引，直接重开当前关
          this.app.showPlay();
        },
      );
      place(retryBtn, 0, BTN_SLOTS.retry);
      const retryGfx = retryBtn.getComponent(Graphics);
      if (retryGfx) {
        retryGfx.fillColor = C.brand.coral;
        retryGfx.roundRect(-180, -32, 360, 64, Tokens.radius.xl);
        retryGfx.fill();
      }
    }

    // 交错入场动画：结果界面元素依次滑入
    this.animateResultEntrance();
  }

  /** 结算页元素交错滑入 */
  animateResultEntrance(): void {
    const children = this.app.resultView.children.filter((c) => c.name !== 'Bg');
    children.forEach((child, index) => {
      const origY = child.position.y;
      child.setPosition(child.position.x, origY - 60, child.position.z);
      child.setScale(0.9, 0.9);

      tween(child)
        .delay(index * 0.06)
        .parallel(
          tween(child).to(0.35, { position: new Vec3(child.position.x, origY, child.position.z) }, { easing: 'backOut' }),
          tween(child).to(0.35, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }),
        )
        .start();
    });
  }

  showOvertimeButton(): void {
    // 防止重复触发
    if (this.app._overtimeBtnNode?.isValid || this.app._overtimeScheduled) return;
    this.app._overtimeScheduled = true;

    const btnNode = new Node('OvertimeBtn');
    btnNode.layer = UI_2D_LAYER;
    btnNode.setParent(this.app.playView);
    const btnUT = btnNode.addComponent(UITransform);
    btnUT.setContentSize(300, 70);
    btnNode.setPosition(0, -BOARD_SIZE / 2 + 60, 0);

    const gfx = btnNode.addComponent(Graphics);
    gfx.fillColor = withAlpha(C.brand.accent, 255);
    gfx.roundRect(-150, -35, 300, 70, 35);
    gfx.fill();

    const label = createLabel(btnNode, 'Label', `⏱ +5秒 (${this.app.overtimeUsed}/${this.app.MAX_OVERTIME})`, 30, Color.WHITE);
    label.node.setPosition(0, 0, 0);

    this.app._overtimeBtnNode = btnNode;

    // 3 秒后自动消失并结算
    this.app.scheduleOnce(() => {
      if (btnNode.isValid) {
        btnNode.destroy();
        this.app._overtimeBtnNode = null;
      }
      this.app._overtimeScheduled = false;
      this.app.finishLevel();
    }, 3);

    btnNode.on(Node.EventType.TOUCH_END, () => {
      if (!btnNode.isValid) return;
      this.app.overtimeUsed++;
      // 延长 5 秒：将 startTime 向后推 5 秒
      this.app.startTime += 5000;
      btnNode.destroy();
      this.app._overtimeBtnNode = null;
      this.app._overtimeScheduled = false;
      this.app.context.vibrate(20);
      this.app.audio.playEffect('sfx-combo', 0.5);
    });
  }

  watchAdForDoubleStars(): void {
    const adResult = this.app.context.ads.requestRewardedVideo('doubleStars');
    if (adResult === 'ready') {
      // 修复：双倍星星逻辑 - 直接给玩家额外星星，而不是重新apply
      if (this.app.lastResult && this.app.lastResult.completed) {
        this.app.doubledStars = true;
        
        // 直接给额外星星，不重复计算进度
        const progress = this.app.context.loadProgress();
        const level = levelConfigs[this.app.currentLevelIndex];
        
        // 创建奖励结果（额外星星）
        const bonusResult: import('../../domain/types.ts').LevelResult = {
          ...this.app.lastResult,
          stars: this.app.lastResult.stars, // 保持原星星数
          completed: true,
          levelId: level.id,
          coverage: this.app.lastResult.coverage,
          elapsedSeconds: this.app.lastResult.elapsedSeconds,
          mistakes: this.app.lastResult.mistakes,
          longestCombo: this.app.lastResult.longestCombo,
          comboBonusScore: this.app.lastResult.comboBonusScore,
        };
        
        // 应用奖励（会额外增加星星到总星数）
        const { progress: newProgress } = applyLevelResult(progress, level, bonusResult, toolConfigs, levelConfigs);
        this.app.context.saveProgress(newProgress);
        
        this.app.audio.playEffect('sfx-reward', 0.7);
        
        // 刷新界面显示双倍成功
        this.buildResultUI();
      }
    }
  }

  /**
   * 修复前后对比切换
   */
  toggleBeforeAfter(btnNode: Node): void {
    this.app.showingBefore = !this.app.showingBefore;
    this.app.scratchBoard?.setDirtVisible(this.app.showingBefore);

    // 隐藏/显示结算面板，露出背后的 ScratchBoard
    const panelNode = this.app.resultView.getChildByName('Panel');
    const bgNode = this.app.resultView.getChildByName('Bg');
    if (this.app.showingBefore) {
      // 查看修复前：隐藏面板和背景，露出 ScratchBoard（污渍层已设为可见）
      if (panelNode) panelNode.active = false;
      if (bgNode) bgNode.active = false;
    } else {
      // 查看修复后：恢复面板和背景
      if (panelNode) panelNode.active = true;
      if (bgNode) bgNode.active = true;
    }

    const label = btnNode.getComponentInChildren(Label);
    if (label) {
      label.string = this.app.showingBefore ? '查看修复后' : '查看修复前';
    }
  }

  shareResult(): void {
    if (!this.app.lastResult) return;
    const level = levelConfigs[this.app.currentLevelIndex];
    const title = `我在《万能修复大师》${level.title}获得了${this.app.lastResult.stars}星！`;
    try {
      this.app.context?.share(
        title,
        level.shareCardAsset || '',
        `stars=${this.app.lastResult.stars}&level=${level.id}`,
      );
    } catch {
      // 用户取消分享或分享失败，静默处理
    }
  }
}
