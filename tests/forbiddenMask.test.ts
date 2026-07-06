import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Mock types
interface ScratchZone {
  id: string;
  type: 'target' | 'forbidden' | 'sensitive' | 'preserve';
  polygon: ReadonlyArray<{ x: number; y: number }>;
}

// Test helper: point-in-polygon (ray-casting algorithm)
function isPointInPolygon(
  px: number,
  py: number,
  polygon: ReadonlyArray<{ x: number; y: number }>
): boolean {
  let inside = false;
  const n = polygon.length;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect = ((yi > py) !== (yj > py)) &&
                      (px < (xj - xi) * (py - yi) / (yj - yi) + xi);

    if (intersect) inside = !inside;
  }

  return inside;
}

// Test helper: compute forbidden mask
function computeForbiddenMask(
  zones: ScratchZone[],
  gridSize: number
): Uint8Array {
  const mask = new Uint8Array(gridSize * gridSize);

  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const nx = (gx + 0.5) / gridSize;
      const ny = (gy + 0.5) / gridSize;

      for (const zone of zones) {
        if (zone.type === 'target') continue;

        if (isPointInPolygon(nx, ny, zone.polygon)) {
          mask[gy * gridSize + gx] = 1;
          break;
        }
      }
    }
  }

  return mask;
}

describe('forbiddenMask', () => {
  it('should mark forbidden zone cells as 1', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'forbidden',
        polygon: [
          { x: 0.2, y: 0.2 },
          { x: 0.4, y: 0.2 },
          { x: 0.4, y: 0.4 },
          { x: 0.2, y: 0.4 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // Cell at (0.3, 0.3) should be forbidden
    const gx = Math.floor(0.3 * 10);
    const gy = Math.floor(0.3 * 10);
    assert.equal(mask[gy * 10 + gx], 1);
  });

  it('should not mark target zone cells', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'target',
        polygon: [
          { x: 0.0, y: 0.0 },
          { x: 1.0, y: 0.0 },
          { x: 1.0, y: 1.0 },
          { x: 0.0, y: 1.0 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // All cells should be 0 (no forbidden zones)
    assert.equal(mask.every(v => v === 0), true);
  });

  it('should handle multiple forbidden zones', () => {
    const zones: ScratchZone[] = [
      {
        id: 'zone1',
        type: 'forbidden',
        polygon: [
          { x: 0.1, y: 0.1 },
          { x: 0.2, y: 0.1 },
          { x: 0.2, y: 0.2 },
          { x: 0.1, y: 0.2 },
        ],
      },
      {
        id: 'zone2',
        type: 'preserve',
        polygon: [
          { x: 0.8, y: 0.8 },
          { x: 0.9, y: 0.8 },
          { x: 0.9, y: 0.9 },
          { x: 0.8, y: 0.9 },
        ],
      },
    ];

    const mask = computeForbiddenMask(zones, 10);

    // Cell at (0.15, 0.15) should be forbidden
    const gx1 = Math.floor(0.15 * 10);
    const gy1 = Math.floor(0.15 * 10);
    assert.equal(mask[gy1 * 10 + gx1], 1);

    // Cell at (0.85, 0.85) should be forbidden
    const gx2 = Math.floor(0.85 * 10);
    const gy2 = Math.floor(0.85 * 10);
    assert.equal(mask[gy2 * 10 + gx2], 1);
  });
});
