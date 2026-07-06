import { Color } from 'cc';
import type { StainPalette } from './scene/sceneConfigs.ts';

const VISUAL_GRID = 54;

/**
 * 污渍生成器 — 生成视觉网格的污渍图案
 */
export class StainGenerator {
  /**
   * 生成污渍网格
   * @param stainPalette 可选的污渍配色方案（来自 sceneConfig），优先于 themeColors
   */
  static generateStainGrid(
    visualGrid: Uint8Array,
    stainColors: Uint8Array[],
    levelTheme: string,
    levelId: string,
    themeColors: Record<string, Color>,
    stainPalette?: StainPalette,
    forbiddenMask?: Uint8Array
  ): Color {
    // 先将整格标记为 dirty（全副）
    visualGrid.fill(1);

    // 如果有禁区掩码，将禁区格子标记为干净（不生成污渍）
    if (forbiddenMask) {
      for (let i = 0; i < visualGrid.length; i++) {
        if (forbiddenMask[i] === 1) {
          visualGrid[i] = 0;
        }
      }
    }

    // 基色：优先使用 stainPalette，降级使用 themeColors
    const currentDirtyColor = stainPalette
      ? new Color(stainPalette.baseColor.r, stainPalette.baseColor.g, stainPalette.baseColor.b, 255)
      : themeColors[levelTheme] || new Color(100, 100, 100, 255);

    // 基础颜色：所有 dirty 格的基色（带少量随机偏移）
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

    // 叠加污渍团块（更深的颜色）
    const levelNumber = parseInt(levelId.replace('level', ''));
    const complexity = Math.floor(levelNumber / 5);
    StainGenerator.paintStainBlobs(stainColors, currentDirtyColor, complexity, stainPalette);

    return currentDirtyColor;
  }

  /**
   * 在视觉网格上"画"污渍团块（圆形/椭圆形）
   * @param stainPalette 可选的污渍配色方案，优先使用 blobColor 和 speckleColor
   */
  private static paintStainBlobs(
    stainColors: Uint8Array[],
    currentDirtyColor: Color,
    complexity: number,
    stainPalette?: StainPalette
  ): void {
    const blobCount = 5 + complexity * 3; // 5~14 个团块

    for (let b = 0; b < blobCount; b++) {
      // 团块中心（归一化坐标 0~1）
      const cx = 0.1 + Math.random() * 0.8;
      const cy = 0.1 + Math.random() * 0.8;
      // 团块半径（网格单位）
      const rx = 3 + Math.random() * 8; // 3~11 格
      const ry = rx * (0.6 + Math.random() * 0.8); // 椭圆化
      // 团块颜色：优先使用 stainPalette，降级使用现有逻辑
      let blobColorR: number, blobColorG: number, blobColorB: number;
      if (stainPalette) {
        blobColorR = stainPalette.blobColor.r;
        blobColorG = stainPalette.blobColor.g;
        blobColorB = stainPalette.blobColor.b;
      } else {
        blobColorR = Math.max(0, currentDirtyColor.r - 30 - Math.random() * 40);
        blobColorG = Math.max(0, currentDirtyColor.g - 30 - Math.random() * 40);
        blobColorB = Math.max(0, currentDirtyColor.b - 30 - Math.random() * 40);
      }

      // 将团块应用到网格
      const centerX = cx * VISUAL_GRID;
      const centerY = cy * VISUAL_GRID;
      const minGX = Math.max(0, Math.floor(centerX - rx));
      const maxGX = Math.min(VISUAL_GRID - 1, Math.ceil(centerX + rx));
      const minGY = Math.max(0, Math.floor(centerY - ry));
      const maxGY = Math.min(VISUAL_GRID - 1, Math.ceil(centerY + ry));

      for (let gy = minGY; gy <= maxGY; gy++) {
        for (let gx = minGX; gx <= maxGX; gx++) {
          const dx = (gx - centerX) / rx;
          const dy = (gy - centerY) / ry;
          if (dx * dx + dy * dy > 1) continue; // 椭圆外

          const idx = gy * VISUAL_GRID + gx;
          // 团块颜色与基色混合（50% 混合）
          stainColors[idx][0] = (stainColors[idx][0] + blobColorR) >> 1;
          stainColors[idx][1] = (stainColors[idx][1] + blobColorG) >> 1;
          stainColors[idx][2] = (stainColors[idx][2] + blobColorB) >> 1;
        }
      }
    }

    // 高难度额外添加一些随机散点（像霉菌）
    if (complexity >= 2) {
      const speckleCount = 50 + complexity * 30;
      for (let i = 0; i < speckleCount; i++) {
        const gx = Math.floor(Math.random() * VISUAL_GRID);
        const gy = Math.floor(Math.random() * VISUAL_GRID);
        const idx = gy * VISUAL_GRID + gx;
        // 散点颜色：优先使用 stainPalette，降级使用现有逻辑
        if (stainPalette) {
          stainColors[idx][0] = stainPalette.speckleColor.r;
          stainColors[idx][1] = stainPalette.speckleColor.g;
          stainColors[idx][2] = stainPalette.speckleColor.b;
        } else {
          stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 20 - Math.random() * 30);
          stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 20 - Math.random() * 30);
          stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 20 - Math.random() * 30);
        }
      }
    }
  }
}
