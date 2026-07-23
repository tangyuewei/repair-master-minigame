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
    // 先将整格标记为干净
    visualGrid.fill(0);

    // 基色：优先使用 stainPalette，降级使用 themeColors
    const currentDirtyColor = stainPalette
      ? new Color(stainPalette.baseColor.r, stainPalette.baseColor.g, stainPalette.baseColor.b, 255)
      : themeColors[levelTheme] || new Color(100, 100, 100, 255);

    // === 分块污渍生成：用多个椭圆污渍团覆盖网格，团之间有干净间隙 ===
    const levelNumber = parseInt(levelId.replace('level', '')) || 1;
    const complexity = Math.floor(levelNumber / 5);

    // 污渍团数量和大小随关卡复杂度增加
    const clumpCount = 7 + complexity * 2; // 7~15 个污渍团
    const minRadius = 5;  // 最小半径（格子数）
    const maxRadius = 10 + complexity; // 最大半径随复杂度增长

    // 生成污渍团中心点（使用泊松分布风格的分散）
    const clumpCenters: Array<{ cx: number; cy: number; rx: number; ry: number }> = [];
    for (let c = 0; c < clumpCount; c++) {
      const cx = 0.08 + Math.random() * 0.84;
      const cy = 0.08 + Math.random() * 0.84;
      const rx = minRadius + Math.random() * (maxRadius - minRadius);
      const ry = rx * (0.5 + Math.random() * 0.6); // 椭圆变形
      clumpCenters.push({ cx, cy, rx, ry });
    }

    // 将污渍团覆盖的格子标记为 dirty
    for (const clump of clumpCenters) {
      const centerX = clump.cx * VISUAL_GRID;
      const centerY = clump.cy * VISUAL_GRID;
      const minGX = Math.max(0, Math.floor(centerX - clump.rx));
      const maxGX = Math.min(VISUAL_GRID - 1, Math.ceil(centerX + clump.rx));
      const minGY = Math.max(0, Math.floor(centerY - clump.ry));
      const maxGY = Math.min(VISUAL_GRID - 1, Math.ceil(centerY + clump.ry));

      for (let gy = minGY; gy <= maxGY; gy++) {
        for (let gx = minGX; gx <= maxGX; gx++) {
          const dx = (gx - centerX) / clump.rx;
          const dy = (gy - centerY) / clump.ry;
          if (dx * dx + dy * dy > 1) continue; // 椭圆外跳过
          const idx = gy * VISUAL_GRID + gx;
          visualGrid[idx] = 1;
        }
      }
    }

    // 如果有禁区掩码，将禁区格子标记为干净（不生成污渍）
    if (forbiddenMask) {
      for (let i = 0; i < visualGrid.length; i++) {
        if (forbiddenMask[i] === 1) {
          visualGrid[i] = 0;
        }
      }
    }

    // === 全覆盖底色污渍：所有非禁区格子都有一层可见污渍 ===
    // 确保没有"看起来干净但其实需要擦"的盲区
    for (let i = 0; i < visualGrid.length; i++) {
      if (visualGrid[i] === 1) continue; // 已被团块覆盖的跳过
      visualGrid[i] = 1;
      // 底色：基色偏淡（向干净色方向偏移 40%），但依然明显可见
      const fadeFactor = 0.55;
      const r = Math.min(255, currentDirtyColor.r + (255 - currentDirtyColor.r) * fadeFactor + (Math.random() - 0.5) * 15);
      const g = Math.min(255, currentDirtyColor.g + (255 - currentDirtyColor.g) * fadeFactor + (Math.random() - 0.5) * 15);
      const b = Math.min(255, currentDirtyColor.b + (255 - currentDirtyColor.b) * fadeFactor + (Math.random() - 0.5) * 15);
      stainColors[i][0] = r;
      stainColors[i][1] = g;
      stainColors[i][2] = b;
      stainColors[i][3] = 255;
    }

    // 基础颜色：所有 dirty 格的基色（带少量随机偏移）
    for (let i = 0; i < visualGrid.length; i++) {
      if (visualGrid[i] === 0) continue; // 跳过禁区
      // 已被底色覆盖的格子不重复设置
      if (stainColors[i][3] === 255) continue;

      const r = Math.min(255, currentDirtyColor.r + (Math.random() - 0.5) * 25);
      const g = Math.min(255, currentDirtyColor.g + (Math.random() - 0.5) * 25);
      const b = Math.min(255, currentDirtyColor.b + (Math.random() - 0.5) * 25);
      stainColors[i][0] = r;
      stainColors[i][1] = g;
      stainColors[i][2] = b;
      stainColors[i][3] = 255;
    }

    // 叠加主题化污渍团块（在分块基础上增加纹理细节）
    StainGenerator.paintThemeStains(stainColors, currentDirtyColor, complexity, levelTheme, stainPalette);

    return currentDirtyColor;
  }

  /**
   * 根据主题生成不同风格的污渍图案
   */
  private static paintThemeStains(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    theme: string,
    stainPalette?: StainPalette,
  ): void {
    switch (theme) {
      case 'wall':
        StainGenerator.paintKitchenStains(stainColors, baseColor, complexity, stainPalette);
        break;
      case 'sticker':
        StainGenerator.paintStickerResidue(stainColors, baseColor, complexity, stainPalette);
        break;
      case 'hole':
        StainGenerator.paintCrackDebris(stainColors, baseColor, complexity, stainPalette);
        break;
      case 'floor':
        StainGenerator.paintFloorScratches(stainColors, baseColor, complexity, stainPalette);
        break;
      case 'furniture':
        StainGenerator.paintFurnitureWear(stainColors, baseColor, complexity, stainPalette);
        break;
      case 'phone':
        StainGenerator.paintPhoneSmudges(stainColors, baseColor, complexity, stainPalette);
        break;
      default:
        StainGenerator.paintStainBlobs(stainColors, baseColor, complexity, stainPalette);
        break;
    }
  }

  /**
   * 厨房油污：大团油渍 + 飞溅小油点，颜色偏黄褐
   */
  private static paintKitchenStains(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 大团油渍（椭圆形，偏黄褐）
    const blobCount = 4 + complexity * 2;
    for (let b = 0; b < blobCount; b++) {
      const cx = 0.1 + Math.random() * 0.8;
      const cy = 0.1 + Math.random() * 0.8;
      const rx = 4 + Math.random() * 10;
      const ry = rx * (0.5 + Math.random() * 0.6);
      const bR = palette ? palette.blobColor.r : Math.min(255, baseColor.r + 20);
      const bG = palette ? palette.blobColor.g : Math.max(0, baseColor.g - 10);
      const bB = palette ? palette.blobColor.b : Math.max(0, baseColor.b - 30);
      StainGenerator.applyEllipseBlob(stainColors, cx, cy, rx, ry, bR, bG, bB, 0.6);
    }
    // 飞溅小油点
    const speckleCount = 40 + complexity * 25;
    for (let i = 0; i < speckleCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.min(255, baseColor.r + 30 + Math.random() * 20);
        stainColors[idx][1] = Math.max(0, baseColor.g - 5 + Math.random() * 15);
        stainColors[idx][2] = Math.max(0, baseColor.b - 20 - Math.random() * 20);
      }
    }
  }

  /**
   * 贴纸残留：不规则块状残留，偏胶水质感
   */
  private static paintStickerResidue(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 方块状残留（矩形而非椭圆）
    const blobCount = 5 + complexity * 3;
    for (let b = 0; b < blobCount; b++) {
      const cx = 0.1 + Math.random() * 0.8;
      const cy = 0.1 + Math.random() * 0.8;
      const hw = 3 + Math.random() * 7;
      const hh = hw * (0.6 + Math.random() * 0.8);
      const bR = palette ? palette.blobColor.r : Math.max(0, baseColor.r - 20 - Math.random() * 30);
      const bG = palette ? palette.blobColor.g : Math.max(0, baseColor.g - 20 - Math.random() * 30);
      const bB = palette ? palette.blobColor.b : Math.max(0, baseColor.b - 15 - Math.random() * 25);
      // 矩形块
      const startX = Math.max(0, Math.floor(cx * VISUAL_GRID - hw));
      const endX = Math.min(VISUAL_GRID - 1, Math.ceil(cx * VISUAL_GRID + hw));
      const startY = Math.max(0, Math.floor(cy * VISUAL_GRID - hh));
      const endY = Math.min(VISUAL_GRID - 1, Math.ceil(cy * VISUAL_GRID + hh));
      for (let gy = startY; gy <= endY; gy++) {
        for (let gx = startX; gx <= endX; gx++) {
          const idx = gy * VISUAL_GRID + gx;
          stainColors[idx][0] = (stainColors[idx][0] + bR) >> 1;
          stainColors[idx][1] = (stainColors[idx][1] + bG) >> 1;
          stainColors[idx][2] = (stainColors[idx][2] + bB) >> 1;
        }
      }
    }
    // 胶质散点
    const speckleCount = 30 + complexity * 20;
    for (let i = 0; i < speckleCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 15 - Math.random() * 25);
        stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 15 - Math.random() * 25);
        stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 10 - Math.random() * 20);
      }
    }
  }

  /**
   * 墙洞裂缝：裂缝纹理 + 碎屑散点，偏灰白
   */
  private static paintCrackDebris(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 裂缝线条（横向/斜向）
    const crackCount = 3 + complexity * 2;
    for (let c = 0; c < crackCount; c++) {
      const startX = Math.random() * 0.3;
      const startY = 0.2 + Math.random() * 0.6;
      const endX = 0.7 + Math.random() * 0.3;
      const endY = 0.2 + Math.random() * 0.6;
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = startX + (endX - startX) * t + (Math.random() - 0.5) * 0.03;
        const py = startY + (endY - startY) * t + (Math.random() - 0.5) * 0.03;
        const gx = Math.floor(px * VISUAL_GRID);
        const gy = Math.floor(py * VISUAL_GRID);
        if (gx >= 0 && gx < VISUAL_GRID && gy >= 0 && gy < VISUAL_GRID) {
          const idx = gy * VISUAL_GRID + gx;
          const dR = palette ? palette.blobColor.r : Math.max(0, baseColor.r - 40);
          const dG = palette ? palette.blobColor.g : Math.max(0, baseColor.g - 40);
          const dB = palette ? palette.blobColor.b : Math.max(0, baseColor.b - 40);
          stainColors[idx][0] = dR;
          stainColors[idx][1] = dG;
          stainColors[idx][2] = dB;
          // 裂缝两侧加宽
          if (gx + 1 < VISUAL_GRID) stainColors[idx + 1][0] = (stainColors[idx + 1][0] + dR) >> 1;
          if (gx + 1 < VISUAL_GRID) stainColors[idx + 1][1] = (stainColors[idx + 1][1] + dG) >> 1;
          if (gx + 1 < VISUAL_GRID) stainColors[idx + 1][2] = (stainColors[idx + 1][2] + dB) >> 1;
        }
      }
    }
    // 碎屑散点
    const debrisCount = 50 + complexity * 30;
    for (let i = 0; i < debrisCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.min(255, baseColor.r + 20 + Math.random() * 30);
        stainColors[idx][1] = Math.min(255, baseColor.g + 20 + Math.random() * 30);
        stainColors[idx][2] = Math.min(255, baseColor.b + 20 + Math.random() * 30);
      }
    }
  }

  /**
   * 地板划痕：平行划痕 + 暗色沟纹，偏深木色
   */
  private static paintFloorScratches(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 横向划痕
    const scratchCount = 6 + complexity * 3;
    for (let s = 0; s < scratchCount; s++) {
      const y = 0.1 + Math.random() * 0.8;
      const startX = Math.random() * 0.3;
      const endX = 0.7 + Math.random() * 0.3;
      const gy = Math.floor(y * VISUAL_GRID);
      for (let gx = Math.floor(startX * VISUAL_GRID); gx <= Math.ceil(endX * VISUAL_GRID); gx++) {
        if (gx >= 0 && gx < VISUAL_GRID && gy >= 0 && gy < VISUAL_GRID) {
          const idx = gy * VISUAL_GRID + gx;
          const dR = palette ? palette.blobColor.r : Math.max(0, baseColor.r - 30 - Math.random() * 20);
          const dG = palette ? palette.blobColor.g : Math.max(0, baseColor.g - 30 - Math.random() * 20);
          const dB = palette ? palette.blobColor.b : Math.max(0, baseColor.b - 20 - Math.random() * 15);
          stainColors[idx][0] = (stainColors[idx][0] + dR) >> 1;
          stainColors[idx][1] = (stainColors[idx][1] + dG) >> 1;
          stainColors[idx][2] = (stainColors[idx][2] + dB) >> 1;
        }
      }
    }
    // 暗色沟纹散点
    const speckleCount = 40 + complexity * 20;
    for (let i = 0; i < speckleCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.max(0, baseColor.r - 40 - Math.random() * 30);
        stainColors[idx][1] = Math.max(0, baseColor.g - 40 - Math.random() * 30);
        stainColors[idx][2] = Math.max(0, baseColor.b - 30 - Math.random() * 20);
      }
    }
  }

  /**
   * 家具磨损：磨损区域 + 褪色斑块
   */
  private static paintFurnitureWear(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 磨损区域（大椭圆，偏亮/褪色）
    const wearCount = 4 + complexity * 2;
    for (let w = 0; w < wearCount; w++) {
      const cx = 0.15 + Math.random() * 0.7;
      const cy = 0.15 + Math.random() * 0.7;
      const rx = 5 + Math.random() * 8;
      const ry = rx * (0.4 + Math.random() * 0.5);
      // 褪色 = 偏亮
      const wR = palette ? Math.min(255, palette.blobColor.r + 40) : Math.min(255, baseColor.r + 30);
      const wG = palette ? Math.min(255, palette.blobColor.g + 40) : Math.min(255, baseColor.g + 30);
      const wB = palette ? Math.min(255, palette.blobColor.b + 40) : Math.min(255, baseColor.b + 30);
      StainGenerator.applyEllipseBlob(stainColors, cx, cy, rx, ry, wR, wG, wB, 0.4);
    }
    // 暗色边缘磨损
    const speckleCount = 35 + complexity * 20;
    for (let i = 0; i < speckleCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 20 - Math.random() * 30);
        stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 20 - Math.random() * 30);
        stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 15 - Math.random() * 25);
      }
    }
  }

  /**
   * 手机指纹油膜 + 碎裂纹路
   */
  private static paintPhoneSmudges(
    stainColors: Uint8Array[],
    baseColor: Color,
    complexity: number,
    palette?: StainPalette,
  ): void {
    // 指纹油膜（大椭圆，偏亮/半透明感）
    const smudgeCount = 3 + complexity * 2;
    for (let s = 0; s < smudgeCount; s++) {
      const cx = 0.2 + Math.random() * 0.6;
      const cy = 0.2 + Math.random() * 0.6;
      const rx = 4 + Math.random() * 6;
      const ry = rx * (0.7 + Math.random() * 0.5);
      const sR = palette ? Math.min(255, palette.blobColor.r + 25) : Math.min(255, baseColor.r + 20);
      const sG = palette ? Math.min(255, palette.blobColor.g + 25) : Math.min(255, baseColor.g + 20);
      const sB = palette ? Math.min(255, palette.blobColor.b + 25) : Math.min(255, baseColor.b + 20);
      StainGenerator.applyEllipseBlob(stainColors, cx, cy, rx, ry, sR, sG, sB, 0.35);
    }
    // 碎裂纹路（短线条散点）
    const crackCount = 30 + complexity * 20;
    for (let i = 0; i < crackCount; i++) {
      const gx = Math.floor(Math.random() * VISUAL_GRID);
      const gy = Math.floor(Math.random() * VISUAL_GRID);
      const idx = gy * VISUAL_GRID + gx;
      if (palette) {
        stainColors[idx][0] = palette.speckleColor.r;
        stainColors[idx][1] = palette.speckleColor.g;
        stainColors[idx][2] = palette.speckleColor.b;
      } else {
        stainColors[idx][0] = Math.max(0, stainColors[idx][0] - 25 - Math.random() * 35);
        stainColors[idx][1] = Math.max(0, stainColors[idx][1] - 25 - Math.random() * 35);
        stainColors[idx][2] = Math.max(0, stainColors[idx][2] - 20 - Math.random() * 30);
      }
    }
  }

  /**
   * 在视觉网格上"画"污渍团块（圆形/椭圆形）
   */
  private static paintStainBlobs(
    stainColors: Uint8Array[],
    currentDirtyColor: Color,
    complexity: number,
    stainPalette?: StainPalette,
  ): void {
    const blobCount = 5 + complexity * 3;
    for (let b = 0; b < blobCount; b++) {
      const cx = 0.1 + Math.random() * 0.8;
      const cy = 0.1 + Math.random() * 0.8;
      const rx = 3 + Math.random() * 8;
      const ry = rx * (0.6 + Math.random() * 0.8);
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
      StainGenerator.applyEllipseBlob(stainColors, cx, cy, rx, ry, blobColorR, blobColorG, blobColorB, 0.5);
    }
    // 高难度额外散点
    if (complexity >= 2) {
      const speckleCount = 50 + complexity * 30;
      for (let i = 0; i < speckleCount; i++) {
        const gx = Math.floor(Math.random() * VISUAL_GRID);
        const gy = Math.floor(Math.random() * VISUAL_GRID);
        const idx = gy * VISUAL_GRID + gx;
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

  /**
   * 通用椭圆污渍团块绘制
   */
  private static applyEllipseBlob(
    stainColors: Uint8Array[],
    cx: number, cy: number,
    rx: number, ry: number,
    bR: number, bG: number, bB: number,
    blend: number,
  ): void {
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
        if (dx * dx + dy * dy > 1) continue;
        const idx = gy * VISUAL_GRID + gx;
        const inv = 1 - blend;
        stainColors[idx][0] = Math.round(stainColors[idx][0] * inv + bR * blend);
        stainColors[idx][1] = Math.round(stainColors[idx][1] * inv + bG * blend);
        stainColors[idx][2] = Math.round(stainColors[idx][2] * inv + bB * blend);
      }
    }
  }
}
