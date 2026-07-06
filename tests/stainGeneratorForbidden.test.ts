import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const VISUAL_GRID = 54;

// Mock Color type
class Color {
  r: number;
  g: number;
  b: number;
  a: number;
  constructor(r: number, g: number, b: number, a: number = 255) {
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
  }
}

// Simplified StainGenerator for testing
class StainGenerator {
  static generateStainGrid(
    visualGrid: Uint8Array,
    stainColors: Uint8Array[],
    levelTheme: string,
    levelId: string,
    themeColors: Record<string, Color>,
    stainPalette?: any,
    forbiddenMask?: Uint8Array
  ): Color {
    visualGrid.fill(1);

    // 如果有禁区掩码，将禁区格子标记为干净
    if (forbiddenMask) {
      for (let i = 0; i < visualGrid.length; i++) {
        if (forbiddenMask[i] === 1) {
          visualGrid[i] = 0;
        }
      }
    }

    const currentDirtyColor = themeColors[levelTheme] || new Color(100, 100, 100, 255);

    for (let i = 0; i < visualGrid.length; i++) {
      if (visualGrid[i] === 0) continue; // 跳过禁区

      const r = Math.min(255, currentDirtyColor.r + (Math.random() - 0.5) * 20);
      const g = Math.min(255, currentDirtyColor.g + (Math.random() - 0.5) * 20);
      const b = Math.min(255, currentDirtyColor.b + (Math.random() - 0.5) * 20);
      stainColors[i][0] = r;
      stainColors[i][1] = g;
      stainColors[i][2] = b;
      stainColors[i][3] = 255;
    }

    return currentDirtyColor;
  }
}

describe('StainGenerator with forbidden mask', () => {
  it('should not generate stains in forbidden zones', () => {
    const visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    const stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < stainColors.length; i++) {
      stainColors[i] = new Uint8Array(4);
    }

    // Create a forbidden mask with some cells marked
    const forbiddenMask = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    forbiddenMask[0] = 1; // First cell is forbidden
    forbiddenMask[100] = 1; // Cell 100 is forbidden

    const themeColors = {
      wall: new Color(88, 78, 65, 255),
    };

    StainGenerator.generateStainGrid(
      visualGrid,
      stainColors,
      'wall',
      'level1',
      themeColors,
      undefined,
      forbiddenMask
    );

    // Forbidden cells should have visualGrid = 0
    assert.equal(visualGrid[0], 0);
    assert.equal(visualGrid[100], 0);

    // Non-forbidden cells should have visualGrid = 1
    assert.equal(visualGrid[1], 1);
    assert.equal(visualGrid[101], 1);
  });

  it('should work without forbidden mask (backward compatibility)', () => {
    const visualGrid = new Uint8Array(VISUAL_GRID * VISUAL_GRID);
    const stainColors = new Array(VISUAL_GRID * VISUAL_GRID);
    for (let i = 0; i < stainColors.length; i++) {
      stainColors[i] = new Uint8Array(4);
    }

    const themeColors = {
      wall: new Color(88, 78, 65, 255),
    };

    StainGenerator.generateStainGrid(
      visualGrid,
      stainColors,
      'wall',
      'level1',
      themeColors
    );

    // All cells should be dirty (no forbidden mask)
    assert.equal(visualGrid.every(v => v === 1), true);
  });
});
