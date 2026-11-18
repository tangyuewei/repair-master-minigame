export type CompanionSkillType = 'precision' | 'buffer' | 'spread' | 'steamroll';

export interface SkillParams {
  readonly interval?: number;       // precision: 每 N 次触发
  readonly chargesPerGame?: number; // buffer: 每局充能次数
  readonly comboThreshold?: number; // spread: 连击阈值
  readonly spreadBonus?: number;    // spread: 范围加成倍率
  readonly cooldownSeconds?: number; // steamroll: CD
  readonly clearPercent?: number;   // steamroll: 清理百分比
}

export interface CompanionConfig {
  readonly toolId: string;
  readonly name: string;
  readonly unlockStars: number;
  readonly skill: { readonly type: CompanionSkillType; readonly params: SkillParams };
  readonly maxLevel: number;
  readonly expPerLevel: number; // 基础经验需求
}

export interface CompanionProgress {
  readonly level: number;
  readonly exp: number;
  readonly favorability: number;
  readonly strokeCount: number; // 用于 precision 计数
  readonly lastFavorabilityDate: string; // YYYY-MM-DD
}

/** 内部可变副本：对外 API 仍暴露 readonly CompanionProgress */
type MutableProgress = { -readonly [K in keyof CompanionProgress]: CompanionProgress[K] };

export class ToolCompanion {
  private config: CompanionConfig;
  private progress: MutableProgress;

  constructor(config: CompanionConfig, initialProgress?: Partial<CompanionProgress>) {
    this.config = config;
    this.progress = {
      level: 1,
      exp: 0,
      favorability: 0,
      strokeCount: 0,
      lastFavorabilityDate: '',
      ...initialProgress,
    };
  }

  getConfig(): CompanionConfig { return this.config; }
  getProgress(): CompanionProgress { return { ...this.progress }; }
  getLevel(): number { return this.progress.level; }
  getExp(): number { return this.progress.exp; }
  getFavorability(): number { return this.progress.favorability; }

  addExp(amount: number): void {
    this.progress.exp += amount;
    while (this.progress.level < this.config.maxLevel &&
           this.progress.exp >= this.getExpForLevel(this.progress.level + 1)) {
      this.progress.level++;
    }
  }

  private getExpForLevel(level: number): number {
    return this.config.expPerLevel * level * (level - 1) / 2; // 三角数增长
  }

  recordStroke(hitTarget: boolean): void {
    if (hitTarget) this.progress.strokeCount++;
  }

  checkSkillTrigger(): boolean {
    const { type, params } = this.config.skill;
    switch (type) {
      case 'precision': {
        const interval = params.interval ?? 10;
        if (this.progress.strokeCount % interval === 0 && this.progress.strokeCount > 0) {
          return true;
        }
        return false;
      }
      case 'buffer':
      case 'spread':
      case 'steamroll':
        // 这些由外部逻辑触发（buffer 在 hitForbidden 时、spread 在 combo 达标时、steamroll 在按钮点击时）
        return false;
    }
  }

  consumeBufferCharge(): boolean {
    if (this.config.skill.type !== 'buffer') return false;
    // 实际消耗逻辑在 GameApp 中结合 ZoneHitEvent 处理
    return true;
  }

  checkSpreadTrigger(combo: number): boolean {
    if (this.config.skill.type !== 'spread') return false;
    const threshold = this.config.skill.params.comboThreshold ?? 5;
    return combo >= threshold;
  }

  getSpreadBonus(): number {
    if (this.config.skill.type !== 'spread') return 1;
    return this.config.skill.params.spreadBonus ?? 1.3;
  }

  canUseSteamroll(): boolean {
    if (this.config.skill.type !== 'steamroll') return false;
    // CD 检查在 GameApp 层做
    return true;
  }

  getSteamrollClearPercent(): number {
    if (this.config.skill.type !== 'steamroll') return 0;
    return this.config.skill.params.clearPercent ?? 0.15;
  }

  addDailyFavorability(): void {
    const today = new Date().toISOString().slice(0, 10);
    if (this.progress.lastFavorabilityDate !== today) {
      this.progress.favorability = Math.min(100, this.progress.favorability + 1);
      this.progress.lastFavorabilityDate = today;
    }
  }

  canUnlockExclusiveSkin(): boolean {
    return this.progress.favorability >= 100;
  }

  // 用于存档恢复
  setProgress(p: CompanionProgress): void {
    this.progress = { ...p };
  }
}