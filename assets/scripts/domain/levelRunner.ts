import { ScratchCoverage } from './scratchCoverage.ts';
import { scoreLevel } from './scoring.ts';
import type { LevelConfig, LevelResult, RepairToolType, StrokeInput, ToolConfig } from './types.ts';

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
  private readonly coverage: ScratchCoverage;
  private readonly now: () => number;
  private startedAt = 0;
  private mistakeCount = 0;
  private currentCombo = 0;
  private longestCombo = 0;
  private finished = false;

  constructor(options: LevelRunnerOptions) {
    this.level = options.level;
    this.toolByType = new Map(options.tools.map((tool) => [tool.type, tool]));
    this.coverage = new ScratchCoverage({
      widthCells: options.gridWidth ?? 96,
      heightCells: options.gridHeight ?? 96,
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
    return this.coverage.coverage;
  }

  recordStroke(stroke: StrokeInput): { readonly coverage: number; readonly changedCells: number; readonly mistake: boolean } {
    if (this.finished) {
      throw new Error('Cannot record a stroke after the level has finished.');
    }
    if (this.startedAt === 0) {
      this.start();
    }

    const tool = this.toolByType.get(stroke.toolType);
    if (!tool || !this.level.allowedTools.includes(stroke.toolType)) {
      this.mistakeCount += 1;
      this.currentCombo = 0;
      return { coverage: this.coverage.coverage, changedCells: 0, mistake: true };
    }

    const result = this.coverage.applyStroke(stroke.points, tool.brushRadius * tool.erasePower);
    const mistake = result.changedCells === 0;
    if (mistake) {
      this.mistakeCount += 1;
      this.currentCombo = 0;
    } else {
      this.currentCombo += 1;
      this.longestCombo = Math.max(this.longestCombo, this.currentCombo);
    }

    return {
      coverage: result.coverage,
      changedCells: result.changedCells,
      mistake,
    };
  }

  finish(): LevelResult {
    if (this.startedAt === 0) {
      this.start();
    }

    this.finished = true;
    return scoreLevel({
      level: this.level,
      coverage: this.coverage.coverage,
      elapsedSeconds: Math.max(0, Math.round((this.now() - this.startedAt) / 1000)),
      mistakes: this.mistakeCount,
      longestCombo: this.longestCombo,
    });
  }
}
