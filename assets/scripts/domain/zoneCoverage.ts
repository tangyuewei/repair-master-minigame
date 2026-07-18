import type { StrokePoint, ScratchZone } from './types.ts';
import { ScratchCoverage } from './scratchCoverage.ts';
import type { ScratchCoverageState } from './scratchCoverage.ts';

export { ScratchCoverage } from './scratchCoverage.ts';

export interface ZoneScratchStrokeResult {
  readonly changedCells: number;
  readonly totalCoveredCells: number;
  readonly coverage: number;
  /** 本次刮擦是否触发了错误区域 */
  readonly zoneMistake: boolean;
  /** 命中的禁止区域 ID 列表 */
  readonly hitForbiddenZones: readonly string[];
  /** 命中的敏感区域 ID 列表 */
  readonly hitSensitiveZones: readonly string[];
  /** 错误权重总和 */
  readonly mistakeWeight: number;
}

export interface ZoneCheckResult {
  readonly zone: ScratchZone | null;
  readonly isForbidden: boolean;
  readonly isSensitive: boolean;
  readonly isPreserve: boolean;
}

/**
 * 射线法判断点是否在多边形内
 */
function pointInPolygon(px: number, py: number, polygon: ReadonlyArray<{ x: number; y: number }>): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 区域检测器 — 纯函数式，检测点是否在特殊区域内
 */
export class ZoneChecker {
  private readonly zones: readonly ScratchZone[];
  /** 预计算的 zone 边界框，用于快速排除 */
  private readonly zoneBounds: readonly Readonly<{ minX: number; minY: number; maxX: number; maxY: number }>[];

  constructor(zones: readonly ScratchZone[]) {
    this.zones = zones;
    this.zoneBounds = zones.map((zone) => {
      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const p of zone.polygon) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      return { minX, minY, maxX, maxY };
    });
  }

  /** 检查单个点命中的区域 */
  checkPoint(nx: number, ny: number): ZoneCheckResult {
    for (let i = 0; i < this.zones.length; i++) {
      const zone = this.zones[i];
      if (zone.type === 'target') continue;

      // 快速边界框排除
      const bounds = this.zoneBounds[i];
      if (nx < bounds.minX || nx > bounds.maxX || ny < bounds.minY || ny > bounds.maxY) continue;

      // 精确多边形检测
      if (pointInPolygon(nx, ny, zone.polygon)) {
        return {
          zone,
          isForbidden: zone.type === 'forbidden',
          isSensitive: zone.type === 'sensitive',
          isPreserve: zone.type === 'preserve',
        };
      }
    }
    return { zone: null, isForbidden: false, isSensitive: false, isPreserve: false };
  }

  get hasZones(): boolean {
    return this.zones.length > 0;
  }

  /** 检查整条 stroke 路径是否命中 forbidden zone */
  hasForbiddenInPath(points: readonly StrokePoint[]): boolean {
    for (const p of points) {
      const check = this.checkPoint(p.x, p.y);
      if (check.isForbidden || check.isPreserve) return true;
    }
    return false;
  }

  /** 检测 stroke 是否完全在 target zone 内 */
  hasSensitiveInPath(points: readonly StrokePoint[]): boolean {
    for (const p of points) {
      const check = this.checkPoint(p.x, p.y);
      if (check.isSensitive) return true;
    }
    return false;
  }
}

/**
 * 带区域检测的覆盖率计算
 *
 * 关键设计：
 * 1. 先检测 zone → 命中 forbidden 则完全拒绝刮擦（不增加覆盖率、不改变网格）
 * 2. 命中 sensitive 则允许但记录警告
 * 3. 只有在 target 区域内才计入覆盖率
 */
export class ZoneScratchCoverage {
  private readonly coverage: ScratchCoverage;
  private readonly zoneChecker: ZoneChecker;
  private readonly zones: readonly ScratchZone[];
  /** 是否有明确的 target zone 定义 */
  private readonly hasExplicitTarget: boolean;

  constructor(options: {
    readonly widthCells: number;
    readonly heightCells: number;
    readonly zones?: readonly ScratchZone[];
  }) {
    this.zones = options.zones ?? [];
    this.coverage = new ScratchCoverage({
      widthCells: options.widthCells,
      heightCells: options.heightCells,
    });
    this.zoneChecker = new ZoneChecker(this.zones);
    this.hasExplicitTarget = this.zones.some((z) => z.type === 'target');
  }

  get coverageRatio(): number {
    return this.coverage.coverage;
  }

  get covered(): number {
    return this.coverage.covered;
  }

  reset(): void {
    this.coverage.reset();
  }

  /** 导出逻辑网格状态（用于撤销快照） */
  exportLogicState(): ScratchCoverageState {
    return this.coverage.exportState();
  }

  /** 恢复逻辑网格状态（用于撤销操作） */
  restoreLogicState(state: ScratchCoverageState): void {
    this.coverage.restoreState(state);
  }

  /**
   * 基础刮擦（无区域检测）— 向后兼容
   */
  applyStroke(points: readonly StrokePoint[], normalizedRadius: number) {
    return this.coverage.applyStroke(points, normalizedRadius);
  }

  /**
   * 带区域检测的刮擦
   *
   * 逻辑：
   * 1. 先检查 stroke 路径是否命中 forbidden/preserve zone
   * 2. 如果命中 → zoneMistake=true，不执行刮擦，不增加覆盖率
   * 3. 如果命中 sensitive → 允许刮擦但标记警告
   * 4. 如果只在 target/无 zone 区域 → 正常刮擦
   */
  applyStrokeWithZones(points: readonly StrokePoint[], normalizedRadius: number): ZoneScratchStrokeResult {
    // 无 zone 定义 → 整个画板都是 target，直接刮
    if (!this.zoneChecker.hasZones) {
      const baseResult = this.coverage.applyStroke(points, normalizedRadius);
      return {
        ...baseResult,
        zoneMistake: false,
        hitForbiddenZones: [],
        hitSensitiveZones: [],
        mistakeWeight: 0,
      };
    }

    // 检查是否命中 forbidden 或 preserve zone
    const hitForbiddenZones = new Set<string>();
    const hitSensitiveZones = new Set<string>();
    let mistakeWeight = 0;

    for (const point of points) {
      const check = this.zoneChecker.checkPoint(point.x, point.y);
      if (check.isForbidden) {
        hitForbiddenZones.add(check.zone!.id);
        mistakeWeight += check.zone!.mistakeWeight ?? 2;
      } else if (check.isSensitive) {
        hitSensitiveZones.add(check.zone!.id);
        mistakeWeight += check.zone!.mistakeWeight ?? 1;
      } else if (check.isPreserve) {
        hitForbiddenZones.add(check.zone!.id);
        mistakeWeight += check.zone!.mistakeWeight ?? 3;
      }
    }

    // 命中 forbidden/preserve → 拒绝刮擦
    if (hitForbiddenZones.size > 0) {
      return {
        changedCells: 0,
        totalCoveredCells: this.coverage.covered,
        coverage: this.coverage.coverage,
        zoneMistake: true,
        hitForbiddenZones: Array.from(hitForbiddenZones),
        hitSensitiveZones: [],
        mistakeWeight,
      };
    }

    // 命中 sensitive → 允许刮擦但记录警告
    // 修复：先执行刮擦，再返回敏感区警告（之前的实现不执行刮擦导致大面积工具无效）
    const baseResult = this.coverage.applyStroke(points, normalizedRadius);
    if (hitSensitiveZones.size > 0) {
      return {
        ...baseResult,
        zoneMistake: false,
        hitForbiddenZones: [],
        hitSensitiveZones: Array.from(hitSensitiveZones),
        mistakeWeight,
      };
    }

    // 正常刮擦（无区域命中）
    return {
      ...baseResult,
      zoneMistake: false,
      hitForbiddenZones: [],
      hitSensitiveZones: [],
      mistakeWeight: 0,
    };
  }

  /** 获取 zoneChecker 用于 UI 渲染 */
  getZoneChecker(): ZoneChecker {
    return this.zoneChecker;
  }
}