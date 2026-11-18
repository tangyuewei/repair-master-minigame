export type CommissionType = 'normal' | 'timed' | 'restricted' | 'tool_specific';

export interface CommissionRewards {
  readonly coins: number;
  readonly companionExp: number;
  readonly fragmentId?: string; // 收藏碎片
}

export interface CommissionTemplate {
  readonly id: string;
  readonly type: CommissionType;
  readonly weight: number; // 权重，总和建议 100
  readonly baseLevelId: number;
  readonly defaultRewards: CommissionRewards;
  readonly variantOverrides?: CommissionVariant;
}

export interface CommissionVariant {
  readonly targetCoverage?: number;
  readonly timeLimit?: number; // 秒
  readonly forbiddenMistakes?: number;
  readonly forcedToolId?: string;
  readonly zoneOverrides?: readonly { readonly zoneId: string; readonly type: string }[];
}

export interface DailyCommission {
  readonly id: string; // commission_YYYYMMDD_N
  readonly date: string; // YYYY-MM-DD
  readonly template: CommissionTemplate;
  readonly variant: CommissionVariant;
  readonly rewards: CommissionRewards;
  completed: boolean;
  claimed: boolean;
}

export class DailyBoard {
  private templates: readonly CommissionTemplate[];

  constructor(templates: readonly CommissionTemplate[]) {
    this.templates = templates;
  }

  generateCommissions(date: string): DailyCommission[] {
    // 确定性随机：基于日期的种子
    const seed = this.dateToSeed(date);
    const rng = this.mulberry32(seed);
    const result: DailyCommission[] = [];

    for (let i = 0; i < 3; i++) {
      const template = this.weightedRandom(this.templates, rng);
      const variant = this.generateVariant(template, rng, i);
      const commission: DailyCommission = {
        id: `commission_${date.replace(/-/g, '')}_${i}`,
        date,
        template,
        variant,
        rewards: template.defaultRewards,
        completed: false,
        claimed: false,
      };
      result.push(commission);
    }
    return result;
  }

  private dateToSeed(date: string): number {
    // YYYY-MM-DD -> 数字种子
    const parts = date.split('-').map(Number);
    return parts[0] * 10000 + parts[1] * 100 + parts[2];
  }

  private mulberry32(seed: number): () => number {
    let t = seed += 0x6D2B79F5;
    return () => {
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private weightedRandom<T extends { weight: number }>(items: readonly T[], rng: () => number): T {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let random = rng() * totalWeight;
    for (const item of items) {
      random -= item.weight;
      if (random <= 0) return item;
    }
    return items[items.length - 1];
  }

  private generateVariant(template: CommissionTemplate, rng: () => number, index: number): CommissionVariant {
    const base = template.variantOverrides ?? {};
    const variant: { -readonly [K in keyof CommissionVariant]?: CommissionVariant[K] } = { ...base };

    switch (template.type) {
      case 'timed':
        variant.timeLimit ??= 180; // 3 分钟默认
        break;
      case 'restricted':
        variant.forbiddenMistakes ??= 0;
        break;
      case 'tool_specific':
        // 强制工具：根据 baseLevelId 的 allowedTools 选第一个
        // 实际工具 ID 需要从 LevelConfig 获取，这里留空由上层填充
        variant.forcedToolId ??= '';
        break;
    }
    return variant;
  }

  // 用于存档恢复
  restoreCommissions(commissions: DailyCommission[]): DailyCommission[] {
    return commissions.map(c => ({ ...c }));
  }
}