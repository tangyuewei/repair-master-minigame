import { Color } from 'cc';

const VISUAL_GRID = 54;

/**
 * 污渍生成器 — 生成视觉网格的污渍图案
 */
export class StainGenerator {
  /**
   * 生成污渍网格
   */
  static generateStainGrid(
    visualGrid: Uint8Array,
    stainColors: Uint8Array[],
    levelTheme: string,
    levelId: string,
    themeColors: Record<string, Color>
  ): Color {
    // 先将整格标记为 dirty（全副）
    visualGrid.fill(1);

    const currentDirtyColor = themeColors[levelTheme] || new Color(100, 100, 100, 255);

    // 基础颜色：所有格子都为 dirty 的基色（带少量随机偏移）
    for (let i = 0; i < visualGrid.length; i++) {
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
    StainGenerator.paintStainBlobs(stainColors, currentDirtyColor, complexity);

    return currentDirtyColor;
  }

  /**
   * 在视觉网格上"画"污渍团块（圆形/椭圆形）
   */
  private static paintStainBlobs(
    stainColors: Uint8Array[],
    currentDirtyColor: Color,
    complexity: number
  ): void {
    const blobCount = 5 + complexity * 3; // 5~14 个团块

    for (let b = 0; b < blobCount; b++) {
      // 团块中心（归一化坐标 0~1）
      const cx = 0.1 + Math.random() * 0.8;
      const cy = 0.1 + Math.random() * 0.8;
      // 团块半径（网格单位）
      const rx = 3 + Math.random() * 8; // 3~11 格
      const ry = rx * (0.6 + Math.random() * 0.8); // 椭圆化
      // 团块颜色（更深/更明显的污渍）
      const blobColorR = Math.max(0, currentDirtyColor.r - 30 - Math.random() * 40);
      const blobColorG = Math.max(0, currentDirtyColor.g - 30 - Math.random() * 40);
      const blobColorB = Math.max(0, currentDirtyColor.b - 30 - Math.random() * 40);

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
        stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 20 - Math.random() * 30);
        stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 20 - Math.random() * 30);
        stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 20 - Math.random() * 30);
      }
    }
  }
}
