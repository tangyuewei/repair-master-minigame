import { ZoneScratchCoverage } from './zoneCoverage.ts';
import { scoreLevel } from './scoring.ts';
import type { LevelConfig, LevelResult, RepairToolType, RepairStage, StrokeInput, StageResult, ToolConfig } from './types.ts';

export interface LevelRunnerOptions {
  readonly level: LevelConfig;
  readonly tools: readonly ToolConfig[];
  readonly gridWidth?: number;
  readonly gridHeight?: number;
  readonly now?: () => number;
}

export class LevelRunner {
  private readonly level: LevelConfig;
  private readonly toolByType: Map<RepairToolType, ToolConfig>;
  private readonly coverage: ZoneScratchCoverage;
  private readonly now: () => number;
  private startedAt = 0;
  private mistakeCount = 0;
  private currentCombo = 0;
  private longestCombo = 0;
  private finished = false;

  constructor(options: LevelRunnerOptions) {
    this.level = options.level;
    this.toolByType = new Map(options.tools.map((tool) => [tool.type, tool]));
    this.coverage = new ZoneScratchCoverage({
      widthCells: options.gridWidth ?? 96,
      heightCells: options.gridHeight ?? 96,
      zones: options.level.zones,
    });
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.coverage.reset();
    this.startedAt = this.now();
    this.mistakeCount = 0;
    this.currentCombo = 0;
    this.longestCombo = 0;
    this.finished = false;
  }

  getCoverage(): number {
    return this.coverage.coverageRatio;
  }

  getCoverageInstance(): ZoneScratchCoverage {
    return this.coverage;
  }

  recordStroke(stroke: StrokeInput): { readonly coverage: number; readonly changedCells: number; readonly mistake: boolean; readonly zoneMistake?: boolean; readonly zoneMistakeWeight?: number } {
    if (this.finished) {
      throw new Error('Cannot record a stroke after the level has finished.');
    }
    if (this.startedAt === 0) {
      this.start();
    }

    const tool = this.toolByType.get(stroke.toolType);
    // Mistake: using a tool not in allowedTools
    if (!tool || !this.level.allowedTools.includes(stroke.toolType)) {
      this.mistakeCount += 1;
      this.currentCombo = 0;
      return { coverage: this.coverage.coverageRatio, changedCells: 0, mistake: true };
    }

    const result = this.coverage.applyStrokeWithZones(stroke.points, tool.brushRadius * tool.erasePower);

    // Zone mistake detection
    if (result.zoneMistake) {
      this.mistakeCount += 1;
      this.currentCombo = 0;
    } else {
      // Only successful new cell scratch counts for combo
      if (result.changedCells > 0) {
        this.currentCombo += 1;
        this.longestCombo = Math.max(this.longestCombo, this.currentCombo);
      }
    }

    return {
      coverage: result.coverage,
      changedCells: result.changedCells,
      mistake: result.zoneMistake || !this.level.allowedTools.includes(stroke.toolType),
      zoneMistake: result.zoneMistake,
      zoneMistakeWeight: result.mistakeWeight,
    };
  }

  finish(): LevelResult {
    if (this.startedAt === 0) {
      this.start();
    }

    this.finished = true;
    return scoreLevel({
      level: this.level,
      coverage: this.coverage.coverageRatio,
      elapsedSeconds: Math.max(0, Math.round((this.now() - this.startedAt) / 1000)),
      mistakes: this.mistakeCount,
      longestCombo: this.longestCombo,
    });
  }
}

export interface StrokeResult {
  readonly coverage: number;
  readonly changedCells: number;
  readonly mistake: boolean;
  readonly zoneMistake?: boolean;
  readonly zoneMistakeWeight?: number;
  readonly currentStage?: string;
  readonly stageTransition?: boolean;
}

/**
 * 多阶段修复引擎
 *
 * 管理关卡的多个修复阶段，每个阶段有独立的：
 * - 允许工具
 * - 覆盖率目标
 * - 提示文案
 *
 * 当 level.stages 为空时，自动退化为单阶段模式
 */
export class MultiStageRunner {
  private readonly level: LevelConfig;
  private readonly stages: readonly RepairStage[];
  private readonly toolByType: Map<RepairToolType, ToolConfig>;
  private readonly coverage: ZoneScratchCoverage;
  private readonly now: () => number;
  private currentStageIndex: number;
  private startedAt = 0;
  private totalMistakeCount = 0;
  private currentCombo = 0;
  private longestCombo = 0;
  private finished = false;
  private stageMistakeCounts: number[];
  private stageResults: StageResult[];

  constructor(options: LevelRunnerOptions) {
    this.level = options.level;
    this.stages = options.level.stages ?? [];
    this.toolByType = new Map(options.tools.map((tool) => [tool.type, tool]));
    this.coverage = new ZoneScratchCoverage({
      widthCells: options.gridWidth ?? 96,
      heightCells: options.gridHeight ?? 96,
      zones: options.level.zones,
    });
    this.now = options.now ?? Date.now;
    this.currentStageIndex = 0;
    this.stageMistakeCounts = this.stages.map(() => 0);
    this.stageResults = [];
  }

  /** 获取当前阶段 */
  getCurrentStage(): RepairStage | undefined {
    return this.stages[this.currentStageIndex];
  }

  /** 获取当前阶段索引 */
  getCurrentStageIndex(): number {
    return this.currentStageIndex;
  }

  /** 获取总阶段数 */
  getStageCount(): number {
    return this.stages.length;
  }

  /** 获取当前阶段的覆盖率 */
  getCoverage(): number {
    return this.coverage.coverageRatio;
  }

  getStageCoverage(): number {
    // For multi-stage, we track overall coverage the same way
    return this.coverage.coverageRatio;
  }

  start(): void {
    this.coverage.reset();
    this.startedAt = this.now();
    this.totalMistakeCount = 0;
    this.currentCombo = 0;
    this.longestCombo = 0;
    this.finished = false;
    this.currentStageIndex = 0;
    this.stageMistakeCounts = this.stages.map(() => 0);
    this.stageResults = [];
  }

  recordStroke(stroke: StrokeInput): StrokeResult {
    if (this.finished) {
      throw new Error('Cannot record a stroke after the level has finished.');
    }
    if (this.startedAt === 0) {
      this.start();
    }

    const currentStage = this.stages[this.currentStageIndex];
    if (!currentStage) {
      // No stages defined — treat as single-stage fallback
      return this.recordStrokeFallback(stroke);
    }

    const tool = this.toolByType.get(stroke.toolType);

    // Check tool against current stage's allowed tools
    if (!tool || !currentStage.allowedTools.includes(stroke.toolType)) {
      this.totalMistakeCount += 1;
      this.stageMistakeCounts[this.currentStageIndex] += 1;
      this.currentCombo = 0;
      return { coverage: this.coverage.coverageRatio, changedCells: 0, mistake: true, currentStage: currentStage.stageId };
    }

    const result = this.coverage.applyStrokeWithZones(stroke.points, tool.brushRadius * tool.erasePower);

    // Zone mistake
    if (result.zoneMistake) {
      this.totalMistakeCount += 1;
      this.stageMistakeCounts[this.currentStageIndex] += 1;
      this.currentCombo = 0;
      return {
        coverage: result.coverage,
        changedCells: result.changedCells,
        mistake: true,
        zoneMistake: true,
        zoneMistakeWeight: result.mistakeWeight,
        currentStage: currentStage.stageId,
      };
    }

    // Successful scratch
    if (result.changedCells > 0) {
      this.currentCombo += 1;
      this.longestCombo = Math.max(this.longestCombo, this.currentCombo);
    }

    // Check stage transition
    const stageTransition = this.checkStageTransition();

    return {
      coverage: result.coverage,
      changedCells: result.changedCells,
      mistake: false,
      currentStage: currentStage.stageId,
      stageTransition,
    };
  }

  /**
   * 检查是否应切换到下一阶段
   */
  private checkStageTransition(): boolean {
    const currentStage = this.stages[this.currentStageIndex];
    if (!currentStage) return false;

    // Stage is complete when coverage reaches the stage's target
    if (this.coverage.coverageRatio >= currentStage.targetCoverage) {
      this.finalizeCurrentStage();

      // Move to next stage
      if (this.currentStageIndex < this.stages.length - 1) {
        this.currentStageIndex += 1;
        return true;
      }
    }

    return false;
  }

  /**
   * 完成当前阶段，记录结果
   */
  private finalizeCurrentStage(): void {
    const currentStage = this.stages[this.currentStageIndex];
    if (!currentStage) return;

    this.stageResults.push({
      stageId: currentStage.stageId,
      coverage: this.coverage.coverageRatio,
      mistakes: this.stageMistakeCounts[this.currentStageIndex],
      completed: true,
    });
  }

  /**
   * 无阶段时的降级处理
   */
  private recordStrokeFallback(stroke: StrokeInput): StrokeResult {
    const tool = this.toolByType.get(stroke.toolType);
    if (!tool || !this.level.allowedTools.includes(stroke.toolType)) {
      this.totalMistakeCount += 1;
      this.currentCombo = 0;
      return { coverage: this.coverage.coverageRatio, changedCells: 0, mistake: true };
    }

    const result = this.coverage.applyStrokeWithZones(stroke.points, tool.brushRadius * tool.erasePower);
    if (result.zoneMistake) {
      this.totalMistakeCount += 1;
      this.currentCombo = 0;
    } else if (result.changedCells > 0) {
      this.currentCombo += 1;
      this.longestCombo = Math.max(this.longestCombo, this.currentCombo);
    }

    return {
      coverage: result.coverage,
      changedCells: result.changedCells,
      mistake: result.zoneMistake,
    };
  }

  finish(): LevelResult {
    if (this.startedAt === 0) {
      this.start();
    }

    // Finalize any remaining stage
    if (this.stages.length > 0 && this.currentStageIndex < this.stages.length) {
      this.finalizeCurrentStage();
    }

    this.finished = true;
    return scoreLevel({
      level: this.level,
      coverage: this.coverage.coverageRatio,
      elapsedSeconds: Math.max(0, Math.round((this.now() - this.startedAt) / 1000)),
      mistakes: this.totalMistakeCount,
      longestCombo: this.longestCombo,
    });
  }

  getStageResults(): readonly StageResult[] {
    return this.stageResults;
  }
}

/**
 * 工厂函数 — 根据关卡配置自动选择 Runner
 *
 * 当 level.stages 存在且有多个阶段时使用 MultiStageRunner，
 * 否则使用普通 LevelRunner（向后兼容）
 */
export function createRunner(options: LevelRunnerOptions): LevelRunner | MultiStageRunner {
  if (options.level.stages && options.level.stages.length > 1) {
    return new MultiStageRunner(options);
  }
  return new LevelRunner(options);
}