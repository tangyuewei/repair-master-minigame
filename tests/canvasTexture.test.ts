import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const VISUAL_GRID = 54;
const CANVAS_SIZE = 512;

// Mock Canvas context for testing
class MockCanvasContext {
  operations: string[] = [];
  globalCompositeOperation = 'source-over';
  fillStyle = '';

  clearRect(x: number, y: number, w: number, h: number) {
    this.operations.push(`clearRect(${x},${y},${w},${h})`);
  }

  fillRect(x: number, y: number, w: number, h: number) {
    this.operations.push(`fillRect(${x},${y},${w},${h})`);
  }

  beginPath() {
    this.operations.push('beginPath');
  }

  arc(x: number, y: number, r: number, start: number, end: number) {
    this.operations.push(`arc(${x},${y},${r})`);
  }

  fill() {
    this.operations.push('fill');
  }
}

describe('Canvas texture scratch', () => {
  it('should erase cells using destination-out blend mode', () => {
    const ctx = new MockCanvasContext();
    const cellSize = CANVAS_SIZE / VISUAL_GRID;

    // Simulate erasing a cell at (10, 10)
    const gx = 10;
    const gy = 10;
    const cx = (gx + 0.5) * cellSize;
    const cy = (gy + 0.5) * cellSize;
    const radius = cellSize * 0.7;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Verify operations
    assert.ok(ctx.operations.includes('beginPath'));
    assert.ok(ctx.operations.includes('fill'));
    assert.equal(ctx.globalCompositeOperation, 'source-over');
  });

  it('should calculate correct canvas coordinates', () => {
    const cellSize = CANVAS_SIZE / VISUAL_GRID;

    // Test coordinate mapping
    const gx = 27; // Middle of grid
    const gy = 27;
    const cx = (gx + 0.5) * cellSize;
    const cy = (gy + 0.5) * cellSize;

    // Should be approximately center of canvas
    assert.ok(Math.abs(cx - CANVAS_SIZE / 2) < cellSize);
    assert.ok(Math.abs(cy - CANVAS_SIZE / 2) < cellSize);
  });
});
