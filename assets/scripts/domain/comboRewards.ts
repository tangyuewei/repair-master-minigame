/**
 * 连击奖励系统 — 连击数 → 倍率映射 + combo bonus 积分计算
 *
 * 纯 TypeScript，零 Cocos 依赖。
 */

/** 连击倍率阶梯 */
const COMBO_MULTIPLIERS: readonly { min: number; multiplier: number }[] = [
  { min: 20, multiplier: 8 },
  { min: 15, multiplier: 5 },
  { min: 10, multiplier: 3 },
  { min: 5,  multiplier: 2 },
  { min: 3,  multiplier: 1.5 },
] as const;

/** 连击里程碑（用于视觉/音效触发） */
export const COMBO_MILESTONES: readonly number[] = [3, 5, 10, 15, 20];

/** 里程碑对应的称号 */
export const MILESTONE_LABELS: Record<number, string> = {
  3:  'NICE!',
  5:  'COMBO x5!',
  10: 'AMAZING!',
  15: 'INCREDIBLE!',
  20: 'GODLIKE!',
};

/**
 * 根据当前连击数获取倍率
 * @param combo 当前连击数
 * @returns 倍率（1 = 无加成）
 */
export function getComboMultiplier(combo: number): number {
  for (const tier of COMBO_MULTIPLIERS) {
    if (combo >= tier.min) return tier.multiplier;
  }
  return 1;
}

/**
 * 计算连击奖励积分
 * @param baseScore 基础分（单次刮除得分）
 * @param combo 当前连击数
 * @returns 加成后的额外积分（不含基础分）
 */
export function calcComboBonus(baseScore: number, combo: number): number {
  const mult = getComboMultiplier(combo);
  if (mult <= 1) return 0;
  return Math.round(baseScore * (mult - 1));
}

/**
 * 获取距离下一个里程碑还差多少连击
 * @param combo 当前连击数
 * @returns { nextMilestone, remaining } — 如果已满最高里程碑则返回 null
 */
export function getNextMilestone(combo: number): { nextMilestone: number; remaining: number } | null {
  for (const m of COMBO_MILESTONES) {
    if (combo < m) {
      return { nextMilestone: m, remaining: m - combo };
    }
  }
  // 已超过最高里程碑，显示到下一个虚拟里程碑（每 5 连击一档）
  const next = Math.ceil((combo + 1) / 5) * 5;
  return { nextMilestone: next, remaining: next - combo };
}

/**
 * 获取连击进度（0-1），用于进度条显示
 * @param combo 当前连击数
 * @returns 当前里程碑区间的进度比例
 */
export function getComboProgress(combo: number): number {
  if (combo < 3) return combo / 3; // 第一个里程碑前的进度

  // 找到当前所在区间
  for (let i = 0; i < COMBO_MILESTONES.length - 1; i++) {
    const current = COMBO_MILESTONES[i];
    const next = COMBO_MILESTONES[i + 1];
    if (combo >= current && combo < next) {
      return (combo - current) / (next - current);
    }
  }

  // 超过最高里程碑
  const last = COMBO_MILESTONES[COMBO_MILESTONES.length - 1];
  if (combo >= last) {
    const nextVirtual = last + 5;
    return (combo - last) / (nextVirtual - last);
  }

  return 0;
}

/**
 * 累计 combo bonus 总分（结算时使用）
 * 简单记录每次刮除的 bonus 总和
 */
export class ComboBonusAccumulator {
  private total = 0;
  private maxCombo = 0;

  /** 记录一次刮除的连击奖励 */
  add(baseScore: number, combo: number): number {
    const bonus = calcComboBonus(baseScore, combo);
    this.total += bonus;
    if (combo > this.maxCombo) this.maxCombo = combo;
    return bonus;
  }

  /** 获取累计 bonus 总分 */
  get totalBonus(): number {
    return this.total;
  }

  /** 获取本局最高连击 */
  get highestCombo(): number {
    return this.maxCombo;
  }

  /** 重置 */
  reset(): void {
    this.total = 0;
    this.maxCombo = 0;
  }
}
