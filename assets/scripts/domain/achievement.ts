/**
 * 成就系统 — 状态管理 + 判定逻辑
 *
 * 纯 TypeScript，零 Cocos 依赖，可独立测试。
 */

import {
  achievementConfigs,
  type AchievementDef,
  type AchievementId,
  type AchievementReward,
} from '../config/achievements.ts';

// ── 成就进度（运行时状态）───────────────────────────────────────

export interface AchievementProgress {
  readonly id: AchievementId;
  unlocked: boolean;
  unlockedAt: number; // Unix timestamp ms，0 = 未解锁
  currentValue: number; // 当前进度值
  notified: boolean;    // 是否已弹出通知
}

// ── 成就系统 ────────────────────────────────────────────────────

export class AchievementSystem {
  private progressMap: Map<AchievementId, AchievementProgress> = new Map();
  private listeners: Set<(id: AchievementId, def: AchievementDef) => void> = new Set();

  constructor() {
    // 初始化所有成就进度
    for (const def of achievementConfigs) {
      this.progressMap.set(def.id, {
        id: def.id,
        unlocked: false,
        unlockedAt: 0,
        currentValue: 0,
        notified: false,
      });
    }
  }

  // ── 事件监听 ─────────────────────────────────────────────────

  /** 注册成就解锁回调（用于弹出通知 UI） */
  onUnlock(callback: (id: AchievementId, def: AchievementDef) => void): void {
    this.listeners.add(callback);
  }

  /** 移除监听 */
  offUnlock(callback: (id: AchievementId, def: AchievementDef) => void): void {
    this.listeners.delete(callback);
  }

  // ── 进度更新（由 AchievementTracker 调用）────────────────────

  /** 增加进度值（适用于累计型成就） */
  addProgress(id: AchievementId, delta: number): void {
    const progress = this.progressMap.get(id);
    if (!progress || progress.unlocked) return;

    progress.currentValue += delta;
    this.checkUnlock(id);
  }

  /** 设置进度值（适用于绝对值型成就） */
  setProgress(id: AchievementId, value: number): void {
    const progress = this.progressMap.get(id);
    if (!progress || progress.unlocked) return;

    progress.currentValue = Math.max(progress.currentValue, value);
    this.checkUnlock(id);
  }

  /** 尝试解锁（直接标记，适用于一次性成就） */
  tryUnlock(id: AchievementId): void {
    const progress = this.progressMap.get(id);
    if (!progress || progress.unlocked) return;

    progress.unlocked = true;
    progress.unlockedAt = Date.now();
    this.emitUnlock(id);
  }

  // ── 查询 ─────────────────────────────────────────────────────

  getProgress(id: AchievementId): AchievementProgress | undefined {
    return this.progressMap.get(id);
  }

  getAllProgress(): AchievementProgress[] {
    return Array.from(this.progressMap.values());
  }

  getDefinition(id: AchievementId): AchievementDef | undefined {
    return achievementConfigs.find((d) => d.id === id);
  }

  /** 获取所有已解锁成就 */
  getUnlocked(): AchievementProgress[] {
    return this.getAllProgress().filter((p) => p.unlocked);
  }

  /** 获取解锁成就数量 */
  getUnlockedCount(): number {
    return this.getUnlocked().length;
  }

  // ── 持久化 ───────────────────────────────────────────────────

  /** 导出存档数据 */
  exportData(): string {
    const data = Array.from(this.progressMap.entries());
    return JSON.stringify(data);
  }

  /** 导入存档数据 */
  importData(json: string): void {
    try {
      const data = JSON.parse(json) as [AchievementId, AchievementProgress][];
      for (const [id, progress] of data) {
        if (this.progressMap.has(id)) {
          this.progressMap.set(id, progress);
        }
      }
    } catch {
      // 解析失败，忽略
    }
  }

  // ── 内部方法 ─────────────────────────────────────────────────

  private checkUnlock(id: AchievementId): void {
    const progress = this.progressMap.get(id);
    const def = this.getDefinition(id);
    if (!progress || !def || progress.unlocked) return;

    if (progress.currentValue >= def.condition.target) {
      progress.unlocked = true;
      progress.unlockedAt = Date.now();
      this.emitUnlock(id);
    }
  }

  private emitUnlock(id: AchievementId): void {
    const def = this.getDefinition(id);
    if (!def) return;
    for (const listener of this.listeners) {
      listener(id, def);
    }
  }
}
