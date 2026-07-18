import type { StrokePoint } from './types.ts';

export interface ScratchCoverageOptions {
  readonly widthCells: number;
  readonly heightCells: number;
}

/** 导出的覆盖率状态，用于撤销/重做快照 */
export interface ScratchCoverageState {
  readonly cells: Uint8Array;
  readonly coveredCells: number;
}

export interface ScratchStrokeResult {
  readonly changedCells: number;
  readonly totalCoveredCells: number;
  readonly coverage: number;
}

export class ScratchCoverage {
  private readonly cells: Uint8Array;
  private readonly widthCells: number;
  private readonly heightCells: number;
  private coveredCells = 0;

  constructor(options: ScratchCoverageOptions) {
    if (options.widthCells <= 0 || options.heightCells <= 0) {
      throw new Error('ScratchCoverage grid dimensions must be positive.');
    }

    this.widthCells = Math.floor(options.widthCells);
    this.heightCells = Math.floor(options.heightCells);
    this.cells = new Uint8Array(this.widthCells * this.heightCells);
  }

  get coverage(): number {
    return this.coveredCells / this.cells.length;
  }

  get totalCells(): number {
    return this.cells.length;
  }

  get covered(): number {
    return this.coveredCells;
  }

  reset(): void {
    this.cells.fill(0);
    this.coveredCells = 0;
  }

  /** 导出当前状态（用于撤销快照） */
  exportState(): ScratchCoverageState {
    return {
      cells: new Uint8Array(this.cells),
      coveredCells: this.coveredCells,
    };
  }

  /** 从导出的状态恢复（用于撤销操作） */
  restoreState(state: ScratchCoverageState): void {
    this.cells.set(state.cells);
    this.coveredCells = state.coveredCells;
  }

  applyStroke(points: readonly StrokePoint[], normalizedRadius: number): ScratchStrokeResult {
    if (points.length === 0 || normalizedRadius <= 0) {
      return {
        changedCells: 0,
        totalCoveredCells: this.coveredCells,
        coverage: this.coverage,
      };
    }

    let changedCells = 0;
    for (const point of points) {
      changedCells += this.markCircle(point.x, point.y, normalizedRadius);
    }

    return {
      changedCells,
      totalCoveredCells: this.coveredCells,
      coverage: this.coverage,
    };
  }

  private markCircle(normalizedX: number, normalizedY: number, normalizedRadius: number): number {
    if (normalizedX < 0 || normalizedX > 1 || normalizedY < 0 || normalizedY > 1) {
      return 0;
    }

    const centerX = Math.round(normalizedX * (this.widthCells - 1));
    const centerY = Math.round(normalizedY * (this.heightCells - 1));
    const radiusX = Math.max(1, Math.ceil(normalizedRadius * this.widthCells));
    const radiusY = Math.max(1, Math.ceil(normalizedRadius * this.heightCells));
    const minX = Math.max(0, centerX - radiusX);
    const maxX = Math.min(this.widthCells - 1, centerX + radiusX);
    const minY = Math.max(0, centerY - radiusY);
    const maxY = Math.min(this.heightCells - 1, centerY + radiusY);
    let changedCells = 0;

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const dx = (x - centerX) / radiusX;
        const dy = (y - centerY) / radiusY;
        if (dx * dx + dy * dy > 1) {
          continue;
        }

        const index = y * this.widthCells + x;
        if (this.cells[index] === 0) {
          this.cells[index] = 1;
          this.coveredCells += 1;
          changedCells += 1;
        }
      }
    }

    return changedCells;
  }
}
