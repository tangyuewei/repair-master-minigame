/**
 * 成就追踪器 — 监听游戏事件，自动更新成就进度
 *
 * 事件类型：
 *  - onScratch(count): 刮除了 count 个格子
 *  - onMistake(): 犯了一次错误
 *  - onCombo(combo): 当前连击数
 *  - onToolSwitch(): 切换了一次工具
 *  - onUndo(): 使用了一次撤销
 *  - onLevelComplete(result): 关卡完成，传入结果
 *  - onSessionStart(): 游戏会话开始（用于计时）
 *  - onSessionEnd(): 游戏会话结束
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

import { AchievementSystem } from './achievement.ts';
import {
  AchievementId,
  type AchievementDef,
} from '../config/achievements.ts';

// ── 单局统计（每关重置）─────────────────────────────────────────

interface LevelStats {
  mistakes: number;
  maxCombo: number;
  toolSwitches: number;
  undoCount: number;
  scratches: number; // 刮除次数（不是格子数）
}

// ── 会话统计（跨关卡）───────────────────────────────────────────

interface SessionStats {
  startTime: number;
  totalPlayTime: number; // 累计游戏时间（ms）
  loginDates: Set<string>; // 登录日期集合（YYYY-MM-DD）
}

export class AchievementTracker {
  private system: AchievementSystem;
  private levelStats: LevelStats;
  private sessionStats: SessionStats;
  private totalScratches: number = 0; // 累计刮除次数
  private totalStars: number = 0;     // 累计星数（需要外部同步）

  constructor(system: AchievementSystem) {
    this.system = system;
    this.levelStats = this.emptyLevelStats();
    this.sessionStats = {
      startTime: Date.now(),
      totalPlayTime: 0,
      loginDates: new Set(),
    };
  }

  // ── 游戏事件接口（由 ScratchBoard / GameApp 调用）──────────

  /** 刮除操作（每次 processScratch 调用时） */
  onScratch(): void {
    this.levelStats.scratches++;
    this.totalScratches++;
    this.system.addProgress(AchievementId.FIX_100, 1);
  }

  /** 犯了错误（刮到禁区/sensitive zone） */
  onMistake(): void {
    this.levelStats.mistakes++;
  }

  /** 连击更新 */
  onCombo(combo: number): void {
    this.levelStats.maxCombo = Math.max(this.levelStats.maxCombo, combo);

    // 连击成就（绝对值型，取最大值）
    this.system.setProgress(AchievementId.COMBO_NOVICE, combo);
    this.system.setProgress(AchievementId.COMBO_PRO, combo);
  }

  /** 切换工具 */
  onToolSwitch(): void {
    this.levelStats.toolSwitches++;
    this.system.addProgress(AchievementId.TOOL_MASTER, 1);
  }

  /** 使用撤销 */
  onUndo(): void {
    this.levelStats.undoCount++;
    this.system.addProgress(AchievementId.UNDO_KING, 1);
  }

  /** 关卡完成 */
  onLevelComplete(result: {
    levelId: string;
    stars: number;
    mistakes: number;
    elapsedSeconds: number;
    timeLimitSeconds: number;
  }): void {
    // 更新累计星数
    this.totalStars += result.stars;

    // 完成第 1 关
    if (result.levelId === 'level.01' && result.stars > 0) {
      this.system.tryUnlock(AchievementId.FIRST_COMPLETE);
    }

    // 累计星数成就
    this.system.setProgress(AchievementId.APPRENTICE, this.totalStars);
    this.system.setProgress(AchievementId.MASTER, this.totalStars);

    // 5 星成就
    if (result.stars === 5) {
      this.system.tryUnlock(AchievementId.PERFECTIONIST);

      // 0 错误 5 星（完美无瑕）
      if (result.mistakes === 0) {
        this.system.tryUnlock(AchievementId.FLAWLESS);
      }
    }

    // 前 10 关全 5 星（需要外部检查，这里只记录事件）
    // 由 GameApp 在完成界面统一检查

    // 手抖大师（错误 ≥ 20 但仍通关）
    if (result.mistakes >= 20) {
      this.system.tryUnlock(AchievementId.SHaky_HANDS);
    }

    // 精准修复（一局内错误 ≤ 1）
    if (this.levelStats.mistakes <= 1) {
      this.system.tryUnlock(AchievementId.PRECISE_FIX);
    }

    // 龟速修复（用满 90% 以上时间）
    const timeRatio = result.elapsedSeconds / result.timeLimitSeconds;
    if (timeRatio >= 0.9) {
      this.system.tryUnlock(AchievementId.SLOW_AND_STEADY);
    }

    // 重置单局统计
    this.levelStats = this.emptyLevelStats();
  }

  /** 游戏会话开始 */
  onSessionStart(): void {
    this.sessionStats.startTime = Date.now();
    // 记录今天已登录
    const today = new Date().toISOString().split('T')[0];
    this.sessionStats.loginDates.add(today);
    this.system.setProgress(
      AchievementId.LOGIN_7,
      this.sessionStats.loginDates.size,
    );
  }

  /** 游戏会话结束 */
  onSessionEnd(): void {
    const sessionTime = Date.now() - this.sessionStats.startTime;
    this.sessionStats.totalPlayTime += sessionTime;
    this.system.setProgress(AchievementId.PLAY_30MIN, this.sessionStats.totalPlayTime);
  }

  /** 同步累计星数（从外部进度加载） */
  syncTotalStars(stars: number): void {
    this.totalStars = stars;
    this.system.setProgress(AchievementId.APPRENTICE, stars);
    this.system.setProgress(AchievementId.MASTER, stars);
  }

  /** 检查前 10 关是否全 5 星（在 GameApp 完成界面调用） */
  checkAllStarsFirst10(allFiveStars: boolean): void {
    if (allFiveStars) {
      this.system.tryUnlock(AchievementId.ALL_STARS);
    }
  }

  // ── 内部方法 ─────────────────────────────────────────────────

  private emptyLevelStats(): LevelStats {
    return {
      mistakes: 0,
      maxCombo: 0,
      toolSwitches: 0,
      undoCount: 0,
      scratches: 0,
    };
  }
}
