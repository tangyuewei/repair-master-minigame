/**
 * 分层显影（Layered Reveal）—「修复考古」核心机制的纯逻辑层。
 *
 * 机制：刮除污渍不只是推覆盖率，而是逐步显影底下的一件旧物/记忆。
 * 显影分 4 个阶段（0→3），阶段由全局覆盖率驱动；
 * 30%/60% 同时是「记忆碎片」解锁点，与 config/storyBeats.ts 的 coverage_reach 台词对齐。
 *
 * 数值假设（[PLACEHOLDER · 附验证路径]，均为待验证值而非定论）：
 * - 首个可辨认阈值 8%：A/B 两版首关，测「15 秒内是否继续刮」的比例；
 *   若 ≥3 人判定「没什么好看的」，下调至 5% 或更换显影内容。
 * - 记忆碎片 30%/60%：复用现有 storyBeat 触发点，不新增触发层。
 * - 完成门槛 90%：由 levels.ts 的 targetCoverage 落地（尾段 10% 最枯燥，砍掉）；
 *   测完成率是否上升。
 *
 * 约束：本文件为 domain 层纯逻辑，禁止 import 'cc'；
 * node --test 不支持 TS parameter properties，构造函数须显式字段赋值。
 */

/** 首个可辨认图案阈值（覆盖率 0~1） */
export const FIRST_REVEAL_THRESHOLD = 0.08;

/** 记忆碎片阈值 — 与 storyBeats 的 coverage_reach 30/60 对齐 */
export const MEMORY_FRAGMENT_THRESHOLDS: readonly number[] = [0.30, 0.60];

/** 全部显影阶段阈值（升序）：跨过第 n 个阈值进入阶段 n */
export const REVEAL_STAGE_THRESHOLDS: readonly number[] = [
  FIRST_REVEAL_THRESHOLD,
  ...MEMORY_FRAGMENT_THRESHOLDS,
];

/** 显影阶段：0=未显影 1=首显 2=碎片1 3=碎片2/全显影 */
export type RevealStage = 0 | 1 | 2 | 3;

/**
 * 各阶段显影清晰度（Graphics 无 shader，用透明度近似饱和度）。
 * 阶段 0 也非全透明：刮开的区域能看到淡淡的图案轮廓，制造「底下有东西」的暗示。
 */
export const REVEAL_STAGE_ALPHA: readonly number[] = [0.55, 0.78, 0.92, 1.0];

/** 根据覆盖率计算当前显影阶段 */
export function computeRevealStage(coverage: number): RevealStage {
  let stage = 0;
  for (const threshold of REVEAL_STAGE_THRESHOLDS) {
    if (coverage >= threshold) stage += 1;
  }
  return stage as RevealStage;
}

/** 获取阶段对应的显影透明度 */
export function revealStageAlpha(stage: RevealStage): number {
  return REVEAL_STAGE_ALPHA[stage] ?? 1.0;
}

/** 判断某个阈值是否是记忆碎片点（30%/60%），而非首显点（8%） */
export function isMemoryFragmentThreshold(threshold: number): boolean {
  return MEMORY_FRAGMENT_THRESHOLDS.some((t) => Math.abs(t - threshold) < 1e-9);
}

/**
 * 返回 (prevCoverage, curCoverage] 区间内新向上跨越的显影阈值（升序）。
 *
 * 修复原 PlayView `pct === 30 || pct === 60` 精确匹配的问题：
 * 快速刮除时覆盖率会跳过整数百分点（如 29% → 32%），精确匹配导致台词永远不触发。
 */
export function crossedRevealThresholds(
  prevCoverage: number,
  curCoverage: number,
): readonly number[] {
  const out: number[] = [];
  for (const threshold of REVEAL_STAGE_THRESHOLDS) {
    if (prevCoverage < threshold && curCoverage >= threshold) {
      out.push(threshold);
    }
  }
  return out;
}

export interface RevealUpdateResult {
  /** 显影阶段是否发生变化（含撤销导致的回退） */
  readonly stageChanged: boolean;
  readonly stage: RevealStage;
  /** 本次更新新向上跨越的阈值（碎片/首显触发点） */
  readonly crossed: readonly number[];
}

/**
 * 显影进度追踪器 — 持有上次覆盖率与阶段，输出阶段跃迁与阈值跨越。
 * 供 ScratchBoard 在每次覆盖率变化时调用；撤销导致覆盖率回退也能正确降阶。
 */
export class RevealProgress {
  private lastCoverage: number = 0;
  private stage: RevealStage = 0;

  reset(): void {
    this.lastCoverage = 0;
    this.stage = 0;
  }

  getStage(): RevealStage {
    return this.stage;
  }

  getLastCoverage(): number {
    return this.lastCoverage;
  }

  update(coverage: number): RevealUpdateResult {
    const clamped = Math.max(0, Math.min(1, coverage));
    const crossed = crossedRevealThresholds(this.lastCoverage, clamped);
    const nextStage = computeRevealStage(clamped);
    const stageChanged = nextStage !== this.stage;
    this.stage = nextStage;
    this.lastCoverage = clamped;
    return { stageChanged, stage: nextStage, crossed };
  }
}
