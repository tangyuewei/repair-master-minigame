import type { ParticleColor } from '../effects/ParticleSystem.ts';
import type { RepairTheme } from '../../domain/types.ts';

export interface StainPalette {
  baseColor: ParticleColor;
  blobColor: ParticleColor;
  speckleColor: ParticleColor;
}

export interface SceneDecoration {
  type: string;
  position: { x: number; y: number };
  size: { w: number; h: number };
  color: ParticleColor;
  lineColor: ParticleColor;
}

export interface SceneConfig {
  levelId: string;
  theme: RepairTheme;
  title: string;
  bgColor: ParticleColor;
  bgAccentColor: ParticleColor;
  cleanColor: ParticleColor;
  cleanLineColor: ParticleColor;
  stainPalette: StainPalette;
  decorations: SceneDecoration[];
}

/** 主题庆祝烟花颜色（每主题 2-3 色） */
export const THEME_CELEBRATION_COLORS: Record<RepairTheme, readonly ParticleColor[]> = {
  wall: [
    { r: 255, g: 200, b: 50, a: 255 },   // 金黄
    { r: 255, g: 140, b: 50, a: 255 },   // 橙色
  ],
  sticker: [
    { r: 255, g: 180, b: 220, a: 255 },  // 粉色
    { r: 200, g: 220, b: 255, a: 255 },  // 浅蓝
  ],
  hole: [
    { r: 100, g: 180, b: 220, a: 255 },  // 蓝色
    { r: 150, g: 220, b: 180, a: 255 },  // 绿色
  ],
  floor: [
    { r: 200, g: 160, b: 80, a: 255 },   // 木色
    { r: 180, g: 140, b: 100, a: 255 },  // 深木
  ],
  furniture: [
    { r: 160, g: 120, b: 80, a: 255 },   // 棕色
    { r: 140, g: 100, b: 60, a: 255 },   // 深棕
  ],
  phone: [
    { r: 180, g: 200, b: 220, a: 255 },  // 银灰
    { r: 100, g: 180, b: 220, a: 255 },  // 科技蓝
  ],
} as const;

/** 主题连击颜色梯度（每主题 4 级：白→主题色1→主题色2→主题色3） */
export const THEME_COMBO_GRADIENTS: Record<RepairTheme, readonly ParticleColor[]> = {
  wall: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白（3-4 combo）
    { r: 255, g: 220, b: 100, a: 255 },  // 黄（5-9 combo）
    { r: 255, g: 160, b: 50, a: 255 },   // 橙（10-14 combo）
    { r: 255, g: 80, b: 50, a: 255 },    // 红（15+ combo）
  ],
  sticker: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白
    { r: 255, g: 200, b: 220, a: 255 },  // 粉
    { r: 255, g: 150, b: 200, a: 255 },  // 深粉
    { r: 220, g: 100, b: 180, a: 255 },  // 紫粉
  ],
  hole: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白
    { r: 180, g: 220, b: 240, a: 255 },  // 浅蓝
    { r: 100, g: 180, b: 220, a: 255 },  // 蓝
    { r: 50, g: 120, b: 180, a: 255 },   // 深蓝
  ],
  floor: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白
    { r: 220, g: 200, b: 150, a: 255 },  // 浅木
    { r: 200, g: 160, b: 80, a: 255 },   // 木色
    { r: 160, g: 120, b: 60, a: 255 },   // 深木
  ],
  furniture: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白
    { r: 200, g: 180, b: 140, a: 255 },  // 浅棕
    { r: 160, g: 120, b: 80, a: 255 },   // 棕
    { r: 120, g: 80, b: 40, a: 255 },    // 深棕
  ],
  phone: [
    { r: 255, g: 255, b: 255, a: 255 },  // 白
    { r: 200, g: 220, b: 240, a: 255 },  // 银
    { r: 100, g: 200, b: 220, a: 255 },  // 青
    { r: 150, g: 100, b: 200, a: 255 },  // 紫
  ],
} as const;

export const sceneConfigs: readonly SceneConfig[] = [
  // Lv1: 厨房油污大战
  {
    levelId: 'level.01',
    theme: 'wall',
    title: '厨房油污大战',
    bgColor: { r: 245, g: 230, b: 200, a: 255 },
    bgAccentColor: { r: 220, g: 180, b: 120, a: 255 },
    cleanColor: { r: 250, g: 250, b: 250, a: 255 },
    cleanLineColor: { r: 232, g: 224, b: 208, a: 255 },
    stainPalette: {
      baseColor: { r: 150, g: 120, b: 55, a: 255 },
      blobColor: { r: 100, g: 70, b: 25, a: 255 },
      speckleColor: { r: 120, g: 90, b: 35, a: 255 },
    },
    decorations: [
      { type: 'stove', position: { x: 0.5, y: 0.7 }, size: { w: 0.3, h: 0.2 }, color: { r: 220, g: 220, b: 220, a: 255 }, lineColor: { r: 150, g: 150, b: 150, a: 255 } },
      { type: 'potRack', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.1 }, color: { r: 200, g: 160, b: 120, a: 255 }, lineColor: { r: 140, g: 100, b: 60, a: 255 } },
      { type: 'lamp', position: { x: 0.8, y: 0.15 }, size: { w: 0.1, h: 0.08 }, color: { r: 255, g: 245, b: 210, a: 255 }, lineColor: { r: 220, g: 195, b: 150, a: 255 } },
      { type: 'tilePattern', position: { x: 0.1, y: 0.9 }, size: { w: 0.08, h: 0.08 }, color: { r: 245, g: 240, b: 230, a: 255 }, lineColor: { r: 225, g: 215, b: 200, a: 255 } },
      { type: 'tilePattern', position: { x: 0.9, y: 0.9 }, size: { w: 0.08, h: 0.08 }, color: { r: 245, g: 240, b: 230, a: 255 }, lineColor: { r: 225, g: 215, b: 200, a: 255 } },
      { type: 'cat', position: { x: 0.85, y: 0.75 }, size: { w: 0.12, h: 0.14 }, color: { r: 255, g: 200, b: 120, a: 255 }, lineColor: { r: 200, g: 150, b: 80, a: 255 } },
      { type: 'cloud', position: { x: 0.15, y: 0.15 }, size: { w: 0.1, h: 0.06 }, color: { r: 255, g: 255, b: 255, a: 255 }, lineColor: { r: 220, g: 220, b: 220, a: 255 } },
      { type: 'spiceJar', position: { x: 0.12, y: 0.55 }, size: { w: 0.06, h: 0.1 }, color: { r: 200, g: 120, b: 80, a: 255 }, lineColor: { r: 160, g: 80, b: 50, a: 255 } },
      { type: 'spiceJar', position: { x: 0.88, y: 0.45 }, size: { w: 0.06, h: 0.1 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 140, g: 100, b: 60, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.12 }, size: { w: 0.08, h: 0.08 }, color: { r: 240, g: 230, b: 210, a: 255 }, lineColor: { r: 180, g: 160, b: 130, a: 255 } },
    ],
  },
  // Lv2: 熊孩子的贴纸杰作
  {
    levelId: 'level.02',
    theme: 'sticker',
    title: '熊孩子的贴纸杰作',
    bgColor: { r: 212, g: 232, b: 240, a: 255 },
    bgAccentColor: { r: 180, g: 200, b: 220, a: 255 },
    cleanColor: { r: 232, g: 244, b: 248, a: 255 },
    cleanLineColor: { r: 200, g: 220, b: 230, a: 255 },
    stainPalette: {
      baseColor: { r: 100, g: 130, b: 160, a: 255 },
      blobColor: { r: 60, g: 90, b: 120, a: 255 },
      speckleColor: { r: 80, g: 110, b: 145, a: 255 },
    },
    decorations: [
      { type: 'star', position: { x: 0.2, y: 0.2 }, size: { w: 0.1, h: 0.1 }, color: { r: 255, g: 230, b: 80, a: 255 }, lineColor: { r: 230, g: 190, b: 40, a: 255 } },
      { type: 'star', position: { x: 0.8, y: 0.3 }, size: { w: 0.08, h: 0.08 }, color: { r: 255, g: 210, b: 160, a: 255 }, lineColor: { r: 230, g: 170, b: 110, a: 255 } },
      { type: 'teddyBear', position: { x: 0.5, y: 0.5 }, size: { w: 0.2, h: 0.25 }, color: { r: 210, g: 170, b: 130, a: 255 }, lineColor: { r: 160, g: 120, b: 80, a: 255 } },
      { type: 'balloon', position: { x: 0.3, y: 0.7 }, size: { w: 0.12, h: 0.15 }, color: { r: 255, g: 130, b: 160, a: 255 }, lineColor: { r: 230, g: 90, b: 120, a: 255 } },
      { type: 'balloon', position: { x: 0.7, y: 0.8 }, size: { w: 0.1, h: 0.12 }, color: { r: 130, g: 210, b: 255, a: 255 }, lineColor: { r: 90, g: 170, b: 230, a: 255 } },
      { type: 'butterfly', position: { x: 0.15, y: 0.45 }, size: { w: 0.1, h: 0.08 }, color: { r: 255, g: 180, b: 220, a: 255 }, lineColor: { r: 220, g: 140, b: 180, a: 255 } },
      { type: 'rainbow', position: { x: 0.85, y: 0.15 }, size: { w: 0.15, h: 0.08 }, color: { r: 255, g: 150, b: 150, a: 255 }, lineColor: { r: 200, g: 100, b: 100, a: 255 } },
      { type: 'star', position: { x: 0.45, y: 0.85 }, size: { w: 0.06, h: 0.06 }, color: { r: 255, g: 200, b: 100, a: 255 }, lineColor: { r: 220, g: 160, b: 60, a: 255 } },
      { type: 'balloon', position: { x: 0.1, y: 0.6 }, size: { w: 0.08, h: 0.1 }, color: { r: 180, g: 255, b: 180, a: 255 }, lineColor: { r: 140, g: 210, b: 140, a: 255 } },
      { type: 'heart', position: { x: 0.9, y: 0.55 }, size: { w: 0.07, h: 0.07 }, color: { r: 255, g: 120, b: 150, a: 255 }, lineColor: { r: 220, g: 80, b: 110, a: 255 } },
    ],
  },
  // Lv3: 墙上的神秘窟窿
  {
    levelId: 'level.03',
    theme: 'hole',
    title: '墙上的神秘窟窿',
    bgColor: { r: 237, g: 232, b: 224, a: 255 },
    bgAccentColor: { r: 200, g: 190, b: 175, a: 255 },
    cleanColor: { r: 248, g: 244, b: 238, a: 255 },
    cleanLineColor: { r: 220, g: 210, b: 195, a: 255 },
    stainPalette: {
      baseColor: { r: 110, g: 100, b: 90, a: 255 },
      blobColor: { r: 70, g: 60, b: 50, a: 255 },
      speckleColor: { r: 90, g: 80, b: 70, a: 255 },
    },
    decorations: [
      { type: 'painting', position: { x: 0.3, y: 0.3 }, size: { w: 0.2, h: 0.15 }, color: { r: 190, g: 150, b: 110, a: 255 }, lineColor: { r: 130, g: 95, b: 65, a: 255 } },
      { type: 'sofa', position: { x: 0.5, y: 0.7 }, size: { w: 0.4, h: 0.2 }, color: { r: 160, g: 130, b: 100, a: 255 }, lineColor: { r: 120, g: 90, b: 60, a: 255 } },
      { type: 'flowerPot', position: { x: 0.8, y: 0.4 }, size: { w: 0.12, h: 0.18 }, color: { r: 210, g: 110, b: 90, a: 255 }, lineColor: { r: 160, g: 70, b: 50, a: 255 } },
      { type: 'lamp', position: { x: 0.2, y: 0.2 }, size: { w: 0.1, h: 0.08 }, color: { r: 255, g: 245, b: 210, a: 255 }, lineColor: { r: 210, g: 190, b: 150, a: 255 } },
      { type: 'carpet', position: { x: 0.5, y: 0.85 }, size: { w: 0.3, h: 0.1 }, color: { r: 190, g: 110, b: 130, a: 255 }, lineColor: { r: 150, g: 70, b: 90, a: 255 } },
      { type: 'cloud', position: { x: 0.75, y: 0.15 }, size: { w: 0.1, h: 0.06 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 210, g: 210, b: 220, a: 255 } },
      { type: 'book', position: { x: 0.15, y: 0.55 }, size: { w: 0.08, h: 0.12 }, color: { r: 120, g: 80, b: 160, a: 255 }, lineColor: { r: 80, g: 50, b: 120, a: 255 } },
      { type: 'clock', position: { x: 0.85, y: 0.2 }, size: { w: 0.07, h: 0.07 }, color: { r: 230, g: 220, b: 200, a: 255 }, lineColor: { r: 180, g: 170, b: 150, a: 255 } },
    ],
  },
  // Lv4: 客厅地板的岁月痕迹
  {
    levelId: 'level.04',
    theme: 'floor',
    title: '客厅地板的岁月痕迹',
    bgColor: { r: 139, g: 105, b: 20, a: 255 },
    bgAccentColor: { r: 100, g: 75, b: 15, a: 255 },
    cleanColor: { r: 212, g: 168, b: 75, a: 255 },
    cleanLineColor: { r: 180, g: 140, b: 60, a: 255 },
    stainPalette: {
      baseColor: { r: 120, g: 100, b: 60, a: 255 },
      blobColor: { r: 80, g: 60, b: 30, a: 255 },
      speckleColor: { r: 140, g: 120, b: 80, a: 255 },
    },
    decorations: [
      { type: 'woodGrain', position: { x: 0.3, y: 0.3 }, size: { w: 0.4, h: 0.05 }, color: { r: 180, g: 140, b: 60, a: 255 }, lineColor: { r: 140, g: 100, b: 40, a: 255 } },
      { type: 'woodGrain', position: { x: 0.6, y: 0.5 }, size: { w: 0.35, h: 0.05 }, color: { r: 190, g: 150, b: 70, a: 255 }, lineColor: { r: 150, g: 110, b: 50, a: 255 } },
      { type: 'woodGrain', position: { x: 0.4, y: 0.7 }, size: { w: 0.4, h: 0.05 }, color: { r: 170, g: 130, b: 50, a: 255 }, lineColor: { r: 130, g: 90, b: 30, a: 255 } },
      { type: 'baseboard', position: { x: 0.5, y: 0.95 }, size: { w: 1.0, h: 0.05 }, color: { r: 100, g: 70, b: 30, a: 255 }, lineColor: { r: 70, g: 40, b: 15, a: 255 } },
      { type: 'baseboard', position: { x: 0.5, y: 0.05 }, size: { w: 1.0, h: 0.05 }, color: { r: 100, g: 70, b: 30, a: 255 }, lineColor: { r: 70, g: 40, b: 15, a: 255 } },
      { type: 'carpet', position: { x: 0.5, y: 0.5 }, size: { w: 0.25, h: 0.15 }, color: { r: 180, g: 100, b: 80, a: 255 }, lineColor: { r: 140, g: 60, b: 40, a: 255 } },
      { type: 'flowerPot', position: { x: 0.15, y: 0.2 }, size: { w: 0.1, h: 0.15 }, color: { r: 200, g: 120, b: 90, a: 255 }, lineColor: { r: 160, g: 80, b: 50, a: 255 } },
      { type: 'lamp', position: { x: 0.85, y: 0.15 }, size: { w: 0.08, h: 0.06 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 210, g: 190, b: 150, a: 255 } },
    ],
  },
  // Lv5: 爷爷的老藤椅
  {
    levelId: 'level.05',
    theme: 'furniture',
    title: '爷爷的老藤椅',
    bgColor: { r: 92, g: 64, b: 51, a: 255 },
    bgAccentColor: { r: 70, g: 50, b: 35, a: 255 },
    cleanColor: { r: 196, g: 168, b: 130, a: 255 },
    cleanLineColor: { r: 160, g: 130, b: 90, a: 255 },
    stainPalette: {
      baseColor: { r: 100, g: 80, b: 50, a: 255 },
      blobColor: { r: 60, g: 40, b: 20, a: 255 },
      speckleColor: { r: 120, g: 100, b: 70, a: 255 },
    },
    decorations: [
      { type: 'bookshelf', position: { x: 0.2, y: 0.3 }, size: { w: 0.25, h: 0.4 }, color: { r: 120, g: 90, b: 60, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'chairLeg', position: { x: 0.5, y: 0.7 }, size: { w: 0.15, h: 0.2 }, color: { r: 150, g: 120, b: 80, a: 255 }, lineColor: { r: 110, g: 80, b: 50, a: 255 } },
      { type: 'lamp', position: { x: 0.8, y: 0.2 }, size: { w: 0.1, h: 0.08 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
      { type: 'carpet', position: { x: 0.5, y: 0.85 }, size: { w: 0.4, h: 0.1 }, color: { r: 160, g: 100, b: 80, a: 255 }, lineColor: { r: 120, g: 60, b: 40, a: 255 } },
      { type: 'book', position: { x: 0.25, y: 0.4 }, size: { w: 0.08, h: 0.12 }, color: { r: 180, g: 60, b: 60, a: 255 }, lineColor: { r: 140, g: 30, b: 30, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.12 }, size: { w: 0.08, h: 0.08 }, color: { r: 220, g: 200, b: 170, a: 255 }, lineColor: { r: 170, g: 150, b: 120, a: 255 } },
      { type: 'flowerPot', position: { x: 0.85, y: 0.6 }, size: { w: 0.1, h: 0.15 }, color: { r: 190, g: 110, b: 80, a: 255 }, lineColor: { r: 150, g: 70, b: 50, a: 255 } },
    ],
  },
  // Lv6: 浴室瓷砖翻新
  {
    levelId: 'level.06',
    theme: 'wall',
    title: '浴室瓷砖翻新',
    bgColor: { r: 184, g: 216, b: 216, a: 255 },
    bgAccentColor: { r: 150, g: 180, b: 180, a: 255 },
    cleanColor: { r: 240, g: 248, b: 248, a: 255 },
    cleanLineColor: { r: 200, g: 220, b: 220, a: 255 },
    stainPalette: {
      baseColor: { r: 90, g: 110, b: 90, a: 255 },
      blobColor: { r: 50, g: 70, b: 50, a: 255 },
      speckleColor: { r: 110, g: 120, b: 100, a: 255 },
    },
    decorations: [
      { type: 'bathtub', position: { x: 0.5, y: 0.6 }, size: { w: 0.5, h: 0.25 }, color: { r: 245, g: 245, b: 250, a: 255 }, lineColor: { r: 210, g: 210, b: 220, a: 255 } },
      { type: 'showerHead', position: { x: 0.7, y: 0.2 }, size: { w: 0.1, h: 0.12 }, color: { r: 210, g: 210, b: 220, a: 255 }, lineColor: { r: 170, g: 170, b: 180, a: 255 } },
      { type: 'mirror', position: { x: 0.3, y: 0.3 }, size: { w: 0.2, h: 0.25 }, color: { r: 225, g: 235, b: 245, a: 255 }, lineColor: { r: 190, g: 200, b: 210, a: 255 } },
      { type: 'tilePattern', position: { x: 0.15, y: 0.85 }, size: { w: 0.08, h: 0.08 }, color: { r: 225, g: 235, b: 235, a: 255 }, lineColor: { r: 190, g: 200, b: 200, a: 255 } },
      { type: 'tilePattern', position: { x: 0.85, y: 0.85 }, size: { w: 0.08, h: 0.08 }, color: { r: 225, g: 235, b: 235, a: 255 }, lineColor: { r: 190, g: 200, b: 200, a: 255 } },
      { type: 'rubberDuck', position: { x: 0.2, y: 0.7 }, size: { w: 0.1, h: 0.1 }, color: { r: 255, g: 230, b: 80, a: 255 }, lineColor: { r: 220, g: 190, b: 50, a: 255 } },
      { type: 'soap', position: { x: 0.85, y: 0.45 }, size: { w: 0.08, h: 0.06 }, color: { r: 200, g: 230, b: 255, a: 255 }, lineColor: { r: 160, g: 190, b: 220, a: 255 } },
      { type: 'towel', position: { x: 0.15, y: 0.45 }, size: { w: 0.1, h: 0.15 }, color: { r: 180, g: 220, b: 240, a: 255 }, lineColor: { r: 140, g: 180, b: 200, a: 255 } },
    ],
  },
  // Lv7: 车窗贴纸大清理
  {
    levelId: 'level.07',
    theme: 'sticker',
    title: '车窗贴纸大清理',
    bgColor: { r: 58, g: 74, b: 92, a: 255 },
    bgAccentColor: { r: 40, g: 55, b: 70, a: 255 },
    cleanColor: { r: 200, g: 216, b: 232, a: 255 },
    cleanLineColor: { r: 160, g: 176, b: 192, a: 255 },
    stainPalette: {
      baseColor: { r: 60, g: 80, b: 100, a: 255 },
      blobColor: { r: 30, g: 50, b: 70, a: 255 },
      speckleColor: { r: 80, g: 100, b: 125, a: 255 },
    },
    decorations: [
      { type: 'windowFrame', position: { x: 0.5, y: 0.5 }, size: { w: 0.8, h: 0.7 }, color: { r: 80, g: 90, b: 100, a: 255 }, lineColor: { r: 50, g: 60, b: 70, a: 255 } },
      { type: 'rearviewMirror', position: { x: 0.5, y: 0.15 }, size: { w: 0.15, h: 0.08 }, color: { r: 120, g: 130, b: 140, a: 255 }, lineColor: { r: 80, g: 90, b: 100, a: 255 } },
      { type: 'sun', position: { x: 0.8, y: 0.2 }, size: { w: 0.12, h: 0.12 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
      { type: 'dashboard', position: { x: 0.5, y: 0.85 }, size: { w: 0.9, h: 0.1 }, color: { r: 60, g: 65, b: 70, a: 255 }, lineColor: { r: 30, g: 35, b: 40, a: 255 } },
      { type: 'steeringWheel', position: { x: 0.3, y: 0.7 }, size: { w: 0.2, h: 0.2 }, color: { r: 40, g: 45, b: 50, a: 255 }, lineColor: { r: 20, g: 25, b: 30, a: 255 } },
      { type: 'cloud', position: { x: 0.2, y: 0.25 }, size: { w: 0.1, h: 0.06 }, color: { r: 200, g: 220, b: 240, a: 255 }, lineColor: { r: 160, g: 180, b: 200, a: 255 } },
      { type: 'tree', position: { x: 0.85, y: 0.4 }, size: { w: 0.12, h: 0.2 }, color: { r: 80, g: 140, b: 70, a: 255 }, lineColor: { r: 50, g: 100, b: 40, a: 255 } },
    ],
  },
  // Lv8: 老房子的裂缝修补
  {
    levelId: 'level.08',
    theme: 'hole',
    title: '老房子的裂缝修补',
    bgColor: { r: 176, g: 168, b: 152, a: 255 },
    bgAccentColor: { r: 140, g: 130, b: 115, a: 255 },
    cleanColor: { r: 240, g: 232, b: 220, a: 255 },
    cleanLineColor: { r: 200, g: 190, b: 175, a: 255 },
    stainPalette: {
      baseColor: { r: 90, g: 80, b: 60, a: 255 },
      blobColor: { r: 55, g: 45, b: 30, a: 255 },
      speckleColor: { r: 110, g: 100, b: 80, a: 255 },
    },
    decorations: [
      { type: 'brickWall', position: { x: 0.3, y: 0.4 }, size: { w: 0.3, h: 0.3 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 140, g: 100, b: 60, a: 255 } },
      { type: 'vine', position: { x: 0.7, y: 0.3 }, size: { w: 0.15, h: 0.4 }, color: { r: 100, g: 150, b: 80, a: 255 }, lineColor: { r: 60, g: 110, b: 40, a: 255 } },
      { type: 'wallLamp', position: { x: 0.2, y: 0.2 }, size: { w: 0.1, h: 0.12 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
      { type: 'window', position: { x: 0.8, y: 0.5 }, size: { w: 0.15, h: 0.2 }, color: { r: 180, g: 200, b: 220, a: 255 }, lineColor: { r: 140, g: 160, b: 180, a: 255 } },
      { type: 'door', position: { x: 0.5, y: 0.7 }, size: { w: 0.2, h: 0.3 }, color: { r: 120, g: 90, b: 60, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'cat', position: { x: 0.85, y: 0.8 }, size: { w: 0.1, h: 0.12 }, color: { r: 200, g: 160, b: 100, a: 255 }, lineColor: { r: 160, g: 120, b: 60, a: 255 } },
      { type: 'flowerPot', position: { x: 0.15, y: 0.7 }, size: { w: 0.1, h: 0.15 }, color: { r: 190, g: 110, b: 80, a: 255 }, lineColor: { r: 150, g: 70, b: 50, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.15 }, size: { w: 0.08, h: 0.08 }, color: { r: 230, g: 220, b: 200, a: 255 }, lineColor: { r: 180, g: 170, b: 150, a: 255 } },
      { type: 'cloud', position: { x: 0.7, y: 0.1 }, size: { w: 0.1, h: 0.06 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 210, g: 210, b: 220, a: 255 } },
    ],
  },
  // Lv9: 阳台木地板重生
  {
    levelId: 'level.09',
    theme: 'floor',
    title: '阳台木地板重生',
    bgColor: { r: 168, g: 192, b: 208, a: 255 },
    bgAccentColor: { r: 130, g: 155, b: 175, a: 255 },
    cleanColor: { r: 200, g: 152, b: 88, a: 255 },
    cleanLineColor: { r: 160, g: 120, b: 60, a: 255 },
    stainPalette: {
      baseColor: { r: 110, g: 90, b: 50, a: 255 },
      blobColor: { r: 70, g: 50, b: 20, a: 255 },
      speckleColor: { r: 140, g: 120, b: 80, a: 255 },
    },
    decorations: [
      { type: 'flowerPot', position: { x: 0.2, y: 0.3 }, size: { w: 0.12, h: 0.18 }, color: { r: 210, g: 110, b: 90, a: 255 }, lineColor: { r: 160, g: 70, b: 50, a: 255 } },
      { type: 'flowerPot', position: { x: 0.8, y: 0.3 }, size: { w: 0.12, h: 0.18 }, color: { r: 190, g: 130, b: 110, a: 255 }, lineColor: { r: 150, g: 90, b: 70, a: 255 } },
      { type: 'railing', position: { x: 0.5, y: 0.1 }, size: { w: 0.9, h: 0.08 }, color: { r: 110, g: 110, b: 120, a: 255 }, lineColor: { r: 70, g: 70, b: 80, a: 255 } },
      { type: 'clothesline', position: { x: 0.5, y: 0.6 }, size: { w: 0.7, h: 0.02 }, color: { r: 160, g: 160, b: 160, a: 255 }, lineColor: { r: 110, g: 110, b: 110, a: 255 } },
      { type: 'woodGrain', position: { x: 0.4, y: 0.8 }, size: { w: 0.5, h: 0.05 }, color: { r: 190, g: 150, b: 80, a: 255 }, lineColor: { r: 150, g: 110, b: 50, a: 255 } },
      { type: 'sunflower', position: { x: 0.5, y: 0.45 }, size: { w: 0.12, h: 0.16 }, color: { r: 255, g: 220, b: 60, a: 255 }, lineColor: { r: 200, g: 170, b: 30, a: 255 } },
      { type: 'butterfly', position: { x: 0.7, y: 0.5 }, size: { w: 0.08, h: 0.06 }, color: { r: 180, g: 220, b: 255, a: 255 }, lineColor: { r: 140, g: 180, b: 220, a: 255 } },
      { type: 'cloud', position: { x: 0.2, y: 0.12 }, size: { w: 0.12, h: 0.07 }, color: { r: 255, g: 255, b: 255, a: 255 }, lineColor: { r: 220, g: 225, b: 235, a: 255 } },
      { type: 'bird', position: { x: 0.85, y: 0.15 }, size: { w: 0.06, h: 0.04 }, color: { r: 100, g: 80, b: 60, a: 255 }, lineColor: { r: 60, g: 40, b: 20, a: 255 } },
      { type: 'wateringCan', position: { x: 0.12, y: 0.7 }, size: { w: 0.08, h: 0.1 }, color: { r: 120, g: 160, b: 120, a: 255 }, lineColor: { r: 80, g: 120, b: 80, a: 255 } },
    ],
  },
  // Lv10: 古董梳妆台修复
  {
    levelId: 'level.10',
    theme: 'furniture',
    title: '古董梳妆台修复',
    bgColor: { r: 232, g: 200, b: 200, a: 255 },
    bgAccentColor: { r: 200, g: 160, b: 160, a: 255 },
    cleanColor: { r: 255, g: 248, b: 240, a: 255 },
    cleanLineColor: { r: 220, g: 210, b: 200, a: 255 },
    stainPalette: {
      baseColor: { r: 110, g: 80, b: 60, a: 255 },
      blobColor: { r: 70, g: 45, b: 30, a: 255 },
      speckleColor: { r: 130, g: 100, b: 75, a: 255 },
    },
    decorations: [
      { type: 'mirror', position: { x: 0.5, y: 0.3 }, size: { w: 0.25, h: 0.3 }, color: { r: 225, g: 235, b: 245, a: 255 }, lineColor: { r: 190, g: 200, b: 210, a: 255 } },
      { type: 'makeup', position: { x: 0.3, y: 0.6 }, size: { w: 0.1, h: 0.12 }, color: { r: 255, g: 190, b: 210, a: 255 }, lineColor: { r: 230, g: 150, b: 170, a: 255 } },
      { type: 'makeup', position: { x: 0.7, y: 0.6 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 210, b: 190, a: 255 }, lineColor: { r: 230, g: 170, b: 150, a: 255 } },
      { type: 'vase', position: { x: 0.2, y: 0.4 }, size: { w: 0.1, h: 0.2 }, color: { r: 210, g: 110, b: 130, a: 255 }, lineColor: { r: 170, g: 70, b: 90, a: 255 } },
      { type: 'perfume', position: { x: 0.8, y: 0.5 }, size: { w: 0.08, h: 0.15 }, color: { r: 245, g: 210, b: 230, a: 255 }, lineColor: { r: 210, g: 170, b: 190, a: 255 } },
      { type: 'rainbow', position: { x: 0.5, y: 0.15 }, size: { w: 0.18, h: 0.1 }, color: { r: 255, g: 180, b: 200, a: 255 }, lineColor: { r: 220, g: 140, b: 160, a: 255 } },
      { type: 'clock', position: { x: 0.15, y: 0.2 }, size: { w: 0.07, h: 0.07 }, color: { r: 240, g: 220, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 160, a: 255 } },
      { type: 'lamp', position: { x: 0.85, y: 0.2 }, size: { w: 0.08, h: 0.06 }, color: { r: 255, g: 240, b: 210, a: 255 }, lineColor: { r: 210, g: 195, b: 160, a: 255 } },
      { type: 'flowerPot', position: { x: 0.15, y: 0.7 }, size: { w: 0.1, h: 0.15 }, color: { r: 200, g: 130, b: 150, a: 255 }, lineColor: { r: 160, g: 90, b: 110, a: 255 } },
    ],
  },
  // Lv11: 手机碎屏急救
  {
    levelId: 'level.11',
    theme: 'phone',
    title: '手机碎屏急救',
    bgColor: { r: 44, g: 62, b: 80, a: 255 },
    bgAccentColor: { r: 30, g: 45, b: 60, a: 255 },
    cleanColor: { r: 208, g: 216, b: 224, a: 255 },
    cleanLineColor: { r: 168, g: 176, b: 184, a: 255 },
    stainPalette: {
      baseColor: { r: 80, g: 100, b: 120, a: 255 },
      blobColor: { r: 40, g: 60, b: 80, a: 255 },
      speckleColor: { r: 120, g: 140, b: 160, a: 255 },
    },
    decorations: [
      { type: 'phone', position: { x: 0.5, y: 0.5 }, size: { w: 0.4, h: 0.7 }, color: { r: 60, g: 70, b: 80, a: 255 }, lineColor: { r: 30, g: 40, b: 50, a: 255 } },
      { type: 'headphones', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.15 }, color: { r: 40, g: 40, b: 45, a: 255 }, lineColor: { r: 20, g: 20, b: 25, a: 255 } },
      { type: 'pencil', position: { x: 0.8, y: 0.7 }, size: { w: 0.05, h: 0.2 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
      { type: 'desk', position: { x: 0.5, y: 0.85 }, size: { w: 0.9, h: 0.1 }, color: { r: 120, g: 90, b: 60, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'book', position: { x: 0.2, y: 0.7 }, size: { w: 0.12, h: 0.15 }, color: { r: 180, g: 60, b: 60, a: 255 }, lineColor: { r: 140, g: 30, b: 30, a: 255 } },
      { type: 'coffeeCup', position: { x: 0.8, y: 0.3 }, size: { w: 0.08, h: 0.1 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 200, g: 200, b: 210, a: 255 } },
      { type: 'mouse', position: { x: 0.82, y: 0.55 }, size: { w: 0.06, h: 0.1 }, color: { r: 50, g: 55, b: 60, a: 255 }, lineColor: { r: 30, g: 35, b: 40, a: 255 } },
      { type: 'pencil', position: { x: 0.15, y: 0.5 }, size: { w: 0.04, h: 0.18 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
    ],
  },
  // Lv12: 外墙涂鸦清除
  {
    levelId: 'level.12',
    theme: 'wall',
    title: '外墙涂鸦清除',
    bgColor: { r: 160, g: 82, b: 45, a: 255 },
    bgAccentColor: { r: 120, g: 60, b: 30, a: 255 },
    cleanColor: { r: 240, g: 232, b: 216, a: 255 },
    cleanLineColor: { r: 200, g: 190, b: 175, a: 255 },
    stainPalette: {
      baseColor: { r: 140, g: 130, b: 115, a: 255 },
      blobColor: { r: 100, g: 90, b: 75, a: 255 },
      speckleColor: { r: 60, g: 55, b: 45, a: 255 },
    },
    decorations: [
      { type: 'brickWall', position: { x: 0.4, y: 0.5 }, size: { w: 0.6, h: 0.6 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 140, g: 100, b: 60, a: 255 } },
      { type: 'window', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.2 }, color: { r: 180, g: 200, b: 220, a: 255 }, lineColor: { r: 140, g: 160, b: 180, a: 255 } },
      { type: 'tree', position: { x: 0.8, y: 0.4 }, size: { w: 0.15, h: 0.3 }, color: { r: 100, g: 150, b: 80, a: 255 }, lineColor: { r: 60, g: 110, b: 40, a: 255 } },
      { type: 'streetLamp', position: { x: 0.15, y: 0.6 }, size: { w: 0.08, h: 0.3 }, color: { r: 80, g: 80, b: 85, a: 255 }, lineColor: { r: 50, g: 50, b: 55, a: 255 } },
      { type: 'sidewalk', position: { x: 0.5, y: 0.9 }, size: { w: 1.0, h: 0.1 }, color: { r: 180, g: 180, b: 175, a: 255 }, lineColor: { r: 140, g: 140, b: 135, a: 255 } },
      { type: 'vine', position: { x: 0.12, y: 0.4 }, size: { w: 0.1, h: 0.3 }, color: { r: 100, g: 150, b: 80, a: 255 }, lineColor: { r: 60, g: 110, b: 40, a: 255 } },
      { type: 'flowerPot', position: { x: 0.85, y: 0.75 }, size: { w: 0.1, h: 0.15 }, color: { r: 200, g: 120, b: 90, a: 255 }, lineColor: { r: 160, g: 80, b: 50, a: 255 } },
      { type: 'wallLamp', position: { x: 0.5, y: 0.2 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
      { type: 'cat', position: { x: 0.3, y: 0.8 }, size: { w: 0.1, h: 0.12 }, color: { r: 180, g: 140, b: 80, a: 255 }, lineColor: { r: 140, g: 100, b: 40, a: 255 } },
    ],
  },
  // Lv13: 冰箱贴纸大作战
  {
    levelId: 'level.13',
    theme: 'sticker',
    title: '冰箱贴纸大作战',
    bgColor: { r: 224, g: 228, b: 232, a: 255 },
    bgAccentColor: { r: 190, g: 195, b: 200, a: 255 },
    cleanColor: { r: 200, g: 204, b: 208, a: 255 },
    cleanLineColor: { r: 160, g: 165, b: 170, a: 255 },
    stainPalette: {
      baseColor: { r: 90, g: 100, b: 115, a: 255 },
      blobColor: { r: 55, g: 65, b: 80, a: 255 },
      speckleColor: { r: 110, g: 120, b: 140, a: 255 },
    },
    decorations: [
      { type: 'magnet', position: { x: 0.3, y: 0.3 }, size: { w: 0.1, h: 0.1 }, color: { r: 255, g: 110, b: 110, a: 255 }, lineColor: { r: 230, g: 70, b: 70, a: 255 } },
      { type: 'stickyNote', position: { x: 0.6, y: 0.4 }, size: { w: 0.12, h: 0.12 }, color: { r: 255, g: 255, b: 160, a: 255 }, lineColor: { r: 230, g: 230, b: 120, a: 255 } },
      { type: 'fruitMagnet', position: { x: 0.4, y: 0.6 }, size: { w: 0.08, h: 0.08 }, color: { r: 255, g: 130, b: 90, a: 255 }, lineColor: { r: 230, g: 90, b: 50, a: 255 } },
      { type: 'fridgeHandle', position: { x: 0.9, y: 0.5 }, size: { w: 0.05, h: 0.3 }, color: { r: 190, g: 195, b: 200, a: 255 }, lineColor: { r: 150, g: 155, b: 160, a: 255 } },
      { type: 'magnet', position: { x: 0.7, y: 0.7 }, size: { w: 0.08, h: 0.08 }, color: { r: 110, g: 210, b: 255, a: 255 }, lineColor: { r: 70, g: 170, b: 230, a: 255 } },
      { type: 'butterfly', position: { x: 0.15, y: 0.2 }, size: { w: 0.08, h: 0.06 }, color: { r: 255, g: 200, b: 230, a: 255 }, lineColor: { r: 220, g: 160, b: 190, a: 255 } },
      { type: 'star', position: { x: 0.8, y: 0.15 }, size: { w: 0.08, h: 0.08 }, color: { r: 255, g: 230, b: 80, a: 255 }, lineColor: { r: 230, g: 190, b: 40, a: 255 } },
      { type: 'balloon', position: { x: 0.1, y: 0.5 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 150, b: 180, a: 255 }, lineColor: { r: 220, g: 110, b: 140, a: 255 } },
      { type: 'cloud', position: { x: 0.85, y: 0.85 }, size: { w: 0.1, h: 0.06 }, color: { r: 240, g: 245, b: 250, a: 255 }, lineColor: { r: 210, g: 215, b: 220, a: 255 } },
    ],
  },
  // Lv14: 天花板漏水修补
  {
    levelId: 'level.14',
    theme: 'hole',
    title: '天花板漏水修补',
    bgColor: { r: 112, g: 136, b: 160, a: 255 },
    bgAccentColor: { r: 80, g: 100, b: 125, a: 255 },
    cleanColor: { r: 248, g: 248, b: 255, a: 255 },
    cleanLineColor: { r: 210, g: 210, b: 220, a: 255 },
    stainPalette: {
      baseColor: { r: 70, g: 80, b: 100, a: 255 },
      blobColor: { r: 40, g: 50, b: 70, a: 255 },
      speckleColor: { r: 90, g: 100, b: 80, a: 255 },
    },
    decorations: [
      { type: 'waterStain', position: { x: 0.4, y: 0.3 }, size: { w: 0.3, h: 0.2 }, color: { r: 140, g: 150, b: 160, a: 255 }, lineColor: { r: 100, g: 110, b: 120, a: 255 } },
      { type: 'ceilingLight', position: { x: 0.5, y: 0.15 }, size: { w: 0.15, h: 0.08 }, color: { r: 255, g: 250, b: 230, a: 255 }, lineColor: { r: 220, g: 215, b: 195, a: 255 } },
      { type: 'spiderWeb', position: { x: 0.8, y: 0.2 }, size: { w: 0.12, h: 0.12 }, color: { r: 200, g: 200, b: 200, a: 255 }, lineColor: { r: 160, g: 160, b: 160, a: 255 } },
      { type: 'wallLamp', position: { x: 0.2, y: 0.6 }, size: { w: 0.1, h: 0.12 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
      { type: 'painting', position: { x: 0.6, y: 0.7 }, size: { w: 0.2, h: 0.15 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 120, g: 90, b: 60, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.5 }, size: { w: 0.08, h: 0.08 }, color: { r: 230, g: 225, b: 215, a: 255 }, lineColor: { r: 190, g: 180, b: 165, a: 255 } },
      { type: 'flowerPot', position: { x: 0.8, y: 0.7 }, size: { w: 0.1, h: 0.15 }, color: { r: 180, g: 120, b: 100, a: 255 }, lineColor: { r: 140, g: 80, b: 60, a: 255 } },
      { type: 'cloud', position: { x: 0.15, y: 0.15 }, size: { w: 0.1, h: 0.06 }, color: { r: 200, g: 210, b: 225, a: 255 }, lineColor: { r: 170, g: 180, b: 195, a: 255 } },
    ],
  },
  // Lv15: 楼梯扶手翻新
  {
    levelId: 'level.15',
    theme: 'furniture',
    title: '楼梯扶手翻新',
    bgColor: { r: 139, g: 115, b: 85, a: 255 },
    bgAccentColor: { r: 105, g: 85, b: 60, a: 255 },
    cleanColor: { r: 200, g: 168, b: 112, a: 255 },
    cleanLineColor: { r: 160, g: 130, b: 80, a: 255 },
    stainPalette: {
      baseColor: { r: 110, g: 90, b: 60, a: 255 },
      blobColor: { r: 70, g: 50, b: 30, a: 255 },
      speckleColor: { r: 140, g: 120, b: 90, a: 255 },
    },
    decorations: [
      { type: 'staircase', position: { x: 0.5, y: 0.5 }, size: { w: 0.6, h: 0.8 }, color: { r: 160, g: 130, b: 90, a: 255 }, lineColor: { r: 120, g: 90, b: 50, a: 255 } },
      { type: 'railing', position: { x: 0.3, y: 0.4 }, size: { w: 0.05, h: 0.6 }, color: { r: 120, g: 100, b: 70, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'painting', position: { x: 0.8, y: 0.3 }, size: { w: 0.15, h: 0.12 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 120, g: 90, b: 60, a: 255 } },
      { type: 'wallLamp', position: { x: 0.2, y: 0.2 }, size: { w: 0.1, h: 0.12 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
      { type: 'carpet', position: { x: 0.5, y: 0.85 }, size: { w: 0.5, h: 0.08 }, color: { r: 160, g: 80, b: 100, a: 255 }, lineColor: { r: 120, g: 40, b: 60, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.12 }, size: { w: 0.08, h: 0.08 }, color: { r: 220, g: 200, b: 170, a: 255 }, lineColor: { r: 180, g: 160, b: 130, a: 255 } },
      { type: 'flowerPot', position: { x: 0.85, y: 0.6 }, size: { w: 0.1, h: 0.15 }, color: { r: 190, g: 130, b: 100, a: 255 }, lineColor: { r: 150, g: 90, b: 60, a: 255 } },
      { type: 'book', position: { x: 0.12, y: 0.6 }, size: { w: 0.08, h: 0.12 }, color: { r: 160, g: 60, b: 60, a: 255 }, lineColor: { r: 120, g: 30, b: 30, a: 255 } },
    ],
  },
  // Lv16: 平板电脑深度清洁
  {
    levelId: 'level.16',
    theme: 'phone',
    title: '平板电脑深度清洁',
    bgColor: { r: 26, g: 42, b: 64, a: 255 },
    bgAccentColor: { r: 15, g: 30, b: 50, a: 255 },
    cleanColor: { r: 26, g: 26, b: 46, a: 255 },
    cleanLineColor: { r: 60, g: 60, b: 80, a: 255 },
    stainPalette: {
      baseColor: { r: 100, g: 120, b: 140, a: 255 },
      blobColor: { r: 70, g: 90, b: 110, a: 255 },
      speckleColor: { r: 130, g: 150, b: 170, a: 255 },
    },
    decorations: [
      { type: 'keyboard', position: { x: 0.5, y: 0.7 }, size: { w: 0.5, h: 0.15 }, color: { r: 40, g: 45, b: 50, a: 255 }, lineColor: { r: 20, g: 25, b: 30, a: 255 } },
      { type: 'mouse', position: { x: 0.8, y: 0.7 }, size: { w: 0.08, h: 0.12 }, color: { r: 50, g: 55, b: 60, a: 255 }, lineColor: { r: 30, g: 35, b: 40, a: 255 } },
      { type: 'coffeeCup', position: { x: 0.2, y: 0.3 }, size: { w: 0.1, h: 0.12 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 200, g: 200, b: 210, a: 255 } },
      { type: 'desk', position: { x: 0.5, y: 0.85 }, size: { w: 0.9, h: 0.1 }, color: { r: 120, g: 90, b: 60, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'tablet', position: { x: 0.5, y: 0.4 }, size: { w: 0.35, h: 0.25 }, color: { r: 30, g: 35, b: 40, a: 255 }, lineColor: { r: 10, g: 15, b: 20, a: 255 } },
      { type: 'coffeeCup', position: { x: 0.15, y: 0.55 }, size: { w: 0.08, h: 0.1 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 200, g: 200, b: 210, a: 255 } },
      { type: 'pencil', position: { x: 0.85, y: 0.55 }, size: { w: 0.04, h: 0.18 }, color: { r: 255, g: 200, b: 80, a: 255 }, lineColor: { r: 220, g: 160, b: 40, a: 255 } },
      { type: 'book', position: { x: 0.15, y: 0.8 }, size: { w: 0.1, h: 0.12 }, color: { r: 60, g: 100, b: 180, a: 255 }, lineColor: { r: 30, g: 60, b: 140, a: 255 } },
    ],
  },
  // Lv17: 别墅外墙大翻新
  {
    levelId: 'level.17',
    theme: 'wall',
    title: '别墅外墙大翻新',
    bgColor: { r: 200, g: 184, b: 152, a: 255 },
    bgAccentColor: { r: 160, g: 145, b: 115, a: 255 },
    cleanColor: { r: 248, g: 240, b: 224, a: 255 },
    cleanLineColor: { r: 210, g: 200, b: 180, a: 255 },
    stainPalette: {
      baseColor: { r: 100, g: 85, b: 55, a: 255 },
      blobColor: { r: 65, g: 50, b: 25, a: 255 },
      speckleColor: { r: 120, g: 105, b: 75, a: 255 },
    },
    decorations: [
      { type: 'window', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.2 }, color: { r: 190, g: 210, b: 230, a: 255 }, lineColor: { r: 150, g: 170, b: 190, a: 255 } },
      { type: 'window', position: { x: 0.8, y: 0.3 }, size: { w: 0.15, h: 0.2 }, color: { r: 190, g: 210, b: 230, a: 255 }, lineColor: { r: 150, g: 170, b: 190, a: 255 } },
      { type: 'window', position: { x: 0.5, y: 0.7 }, size: { w: 0.15, h: 0.2 }, color: { r: 190, g: 210, b: 230, a: 255 }, lineColor: { r: 150, g: 170, b: 190, a: 255 } },
      { type: 'flowerBed', position: { x: 0.5, y: 0.9 }, size: { w: 0.6, h: 0.08 }, color: { r: 110, g: 160, b: 90, a: 255 }, lineColor: { r: 70, g: 120, b: 50, a: 255 } },
      { type: 'door', position: { x: 0.5, y: 0.5 }, size: { w: 0.2, h: 0.3 }, color: { r: 130, g: 100, b: 70, a: 255 }, lineColor: { r: 90, g: 70, b: 45, a: 255 } },
      { type: 'sunflower', position: { x: 0.15, y: 0.85 }, size: { w: 0.1, h: 0.14 }, color: { r: 255, g: 220, b: 60, a: 255 }, lineColor: { r: 200, g: 170, b: 30, a: 255 } },
      { type: 'cat', position: { x: 0.85, y: 0.85 }, size: { w: 0.1, h: 0.12 }, color: { r: 240, g: 200, b: 140, a: 255 }, lineColor: { r: 190, g: 150, b: 90, a: 255 } },
      { type: 'vine', position: { x: 0.12, y: 0.5 }, size: { w: 0.1, h: 0.3 }, color: { r: 100, g: 150, b: 80, a: 255 }, lineColor: { r: 60, g: 110, b: 40, a: 255 } },
      { type: 'tree', position: { x: 0.88, y: 0.6 }, size: { w: 0.12, h: 0.2 }, color: { r: 90, g: 140, b: 70, a: 255 }, lineColor: { r: 50, g: 100, b: 40, a: 255 } },
      { type: 'wallLamp', position: { x: 0.35, y: 0.2 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 200, g: 180, b: 140, a: 255 } },
    ],
  },
  // Lv18: 全屋木地板翻新
  {
    levelId: 'level.18',
    theme: 'floor',
    title: '全屋木地板翻新',
    bgColor: { r: 74, g: 53, b: 32, a: 255 },
    bgAccentColor: { r: 50, g: 35, b: 20, a: 255 },
    cleanColor: { r: 184, g: 134, b: 11, a: 255 },
    cleanLineColor: { r: 140, g: 100, b: 5, a: 255 },
    stainPalette: {
      baseColor: { r: 90, g: 70, b: 40, a: 255 },
      blobColor: { r: 50, g: 30, b: 10, a: 255 },
      speckleColor: { r: 120, g: 100, b: 70, a: 255 },
    },
    decorations: [
      { type: 'woodGrain', position: { x: 0.3, y: 0.3 }, size: { w: 0.4, h: 0.05 }, color: { r: 160, g: 120, b: 50, a: 255 }, lineColor: { r: 120, g: 80, b: 30, a: 255 } },
      { type: 'woodGrain', position: { x: 0.6, y: 0.5 }, size: { w: 0.35, h: 0.05 }, color: { r: 170, g: 130, b: 60, a: 255 }, lineColor: { r: 130, g: 90, b: 40, a: 255 } },
      { type: 'woodGrain', position: { x: 0.4, y: 0.7 }, size: { w: 0.4, h: 0.05 }, color: { r: 150, g: 110, b: 40, a: 255 }, lineColor: { r: 110, g: 70, b: 20, a: 255 } },
      { type: 'threshold', position: { x: 0.5, y: 0.95 }, size: { w: 0.3, h: 0.05 }, color: { r: 100, g: 70, b: 30, a: 255 }, lineColor: { r: 70, g: 40, b: 15, a: 255 } },
      { type: 'heatingVent', position: { x: 0.8, y: 0.4 }, size: { w: 0.1, h: 0.15 }, color: { r: 80, g: 80, b: 85, a: 255 }, lineColor: { r: 50, g: 50, b: 55, a: 255 } },
      { type: 'carpet', position: { x: 0.4, y: 0.85 }, size: { w: 0.3, h: 0.1 }, color: { r: 180, g: 100, b: 80, a: 255 }, lineColor: { r: 140, g: 60, b: 40, a: 255 } },
      { type: 'flowerPot', position: { x: 0.15, y: 0.2 }, size: { w: 0.1, h: 0.15 }, color: { r: 200, g: 120, b: 90, a: 255 }, lineColor: { r: 160, g: 80, b: 50, a: 255 } },
      { type: 'lamp', position: { x: 0.85, y: 0.15 }, size: { w: 0.08, h: 0.06 }, color: { r: 255, g: 240, b: 200, a: 255 }, lineColor: { r: 210, g: 190, b: 150, a: 255 } },
      { type: 'clock', position: { x: 0.5, y: 0.12 }, size: { w: 0.07, h: 0.07 }, color: { r: 220, g: 200, b: 170, a: 255 }, lineColor: { r: 180, g: 160, b: 130, a: 255 } },
    ],
  },
  // Lv19: 百年古宅修复
  {
    levelId: 'level.19',
    theme: 'furniture',
    title: '百年古宅修复',
    bgColor: { r: 74, g: 32, b: 32, a: 255 },
    bgAccentColor: { r: 50, g: 20, b: 20, a: 255 },
    cleanColor: { r: 139, g: 105, b: 20, a: 255 },
    cleanLineColor: { r: 100, g: 75, b: 15, a: 255 },
    stainPalette: {
      baseColor: { r: 80, g: 50, b: 30, a: 255 },
      blobColor: { r: 40, g: 25, b: 15, a: 255 },
      speckleColor: { r: 70, g: 80, b: 60, a: 255 },
    },
    decorations: [
      { type: 'lantern', position: { x: 0.2, y: 0.3 }, size: { w: 0.12, h: 0.18 }, color: { r: 255, g: 80, b: 80, a: 255 }, lineColor: { r: 220, g: 40, b: 40, a: 255 } },
      { type: 'lantern', position: { x: 0.8, y: 0.3 }, size: { w: 0.12, h: 0.18 }, color: { r: 255, g: 80, b: 80, a: 255 }, lineColor: { r: 220, g: 40, b: 40, a: 255 } },
      { type: 'carvedWindow', position: { x: 0.5, y: 0.4 }, size: { w: 0.2, h: 0.25 }, color: { r: 120, g: 90, b: 60, a: 255 }, lineColor: { r: 80, g: 60, b: 35, a: 255 } },
      { type: 'ancientLock', position: { x: 0.5, y: 0.7 }, size: { w: 0.1, h: 0.12 }, color: { r: 180, g: 140, b: 100, a: 255 }, lineColor: { r: 140, g: 100, b: 60, a: 255 } },
      { type: 'pillar', position: { x: 0.15, y: 0.5 }, size: { w: 0.08, h: 0.6 }, color: { r: 100, g: 70, b: 40, a: 255 }, lineColor: { r: 60, g: 40, b: 20, a: 255 } },
      { type: 'pillar', position: { x: 0.85, y: 0.5 }, size: { w: 0.08, h: 0.6 }, color: { r: 100, g: 70, b: 40, a: 255 }, lineColor: { r: 60, g: 40, b: 20, a: 255 } },
      { type: 'carpet', position: { x: 0.5, y: 0.85 }, size: { w: 0.4, h: 0.08 }, color: { r: 140, g: 40, b: 40, a: 255 }, lineColor: { r: 100, g: 20, b: 20, a: 255 } },
      { type: 'painting', position: { x: 0.5, y: 0.2 }, size: { w: 0.15, h: 0.12 }, color: { r: 160, g: 120, b: 80, a: 255 }, lineColor: { r: 120, g: 80, b: 40, a: 255 } },
      { type: 'flowerPot', position: { x: 0.3, y: 0.7 }, size: { w: 0.1, h: 0.15 }, color: { r: 180, g: 100, b: 70, a: 255 }, lineColor: { r: 140, g: 60, b: 30, a: 255 } },
    ],
  },
  // Lv20: 神殿壁画修复
  {
    levelId: 'level.20',
    theme: 'wall',
    title: '神殿壁画修复',
    bgColor: { r: 42, g: 32, b: 16, a: 255 },
    bgAccentColor: { r: 25, g: 20, b: 10, a: 255 },
    cleanColor: { r: 210, g: 180, b: 140, a: 255 },
    cleanLineColor: { r: 170, g: 140, b: 100, a: 255 },
    stainPalette: {
      baseColor: { r: 70, g: 60, b: 40, a: 255 },
      blobColor: { r: 40, g: 30, b: 15, a: 255 },
      speckleColor: { r: 100, g: 90, b: 70, a: 255 },
    },
    decorations: [
      { type: 'pillar', position: { x: 0.1, y: 0.5 }, size: { w: 0.08, h: 0.8 }, color: { r: 180, g: 160, b: 120, a: 255 }, lineColor: { r: 140, g: 120, b: 80, a: 255 } },
      { type: 'pillar', position: { x: 0.9, y: 0.5 }, size: { w: 0.08, h: 0.8 }, color: { r: 180, g: 160, b: 120, a: 255 }, lineColor: { r: 140, g: 120, b: 80, a: 255 } },
      { type: 'muralFrame', position: { x: 0.5, y: 0.5 }, size: { w: 0.5, h: 0.4 }, color: { r: 200, g: 180, b: 140, a: 255 }, lineColor: { r: 160, g: 140, b: 100, a: 255 } },
      { type: 'rune', position: { x: 0.3, y: 0.2 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
      { type: 'rune', position: { x: 0.7, y: 0.2 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
      { type: 'rune', position: { x: 0.5, y: 0.85 }, size: { w: 0.08, h: 0.1 }, color: { r: 255, g: 220, b: 100, a: 255 }, lineColor: { r: 220, g: 180, b: 60, a: 255 } },
      { type: 'vine', position: { x: 0.15, y: 0.6 }, size: { w: 0.1, h: 0.3 }, color: { r: 80, g: 120, b: 60, a: 255 }, lineColor: { r: 50, g: 80, b: 30, a: 255 } },
      { type: 'lantern', position: { x: 0.85, y: 0.7 }, size: { w: 0.08, h: 0.12 }, color: { r: 255, g: 180, b: 80, a: 255 }, lineColor: { r: 220, g: 140, b: 40, a: 255 } },
    ],
  },
  // Lv21: 芯片级屏幕修复
  {
    levelId: 'level.21',
    theme: 'phone',
    title: '芯片级屏幕修复',
    bgColor: { r: 10, g: 10, b: 26, a: 255 },
    bgAccentColor: { r: 5, g: 5, b: 15, a: 255 },
    cleanColor: { r: 192, g: 200, b: 208, a: 255 },
    cleanLineColor: { r: 152, g: 160, b: 168, a: 255 },
    stainPalette: {
      baseColor: { r: 40, g: 50, b: 60, a: 255 },
      blobColor: { r: 20, g: 30, b: 40, a: 255 },
      speckleColor: { r: 70, g: 80, b: 90, a: 255 },
    },
    decorations: [
      { type: 'microscope', position: { x: 0.2, y: 0.3 }, size: { w: 0.15, h: 0.25 }, color: { r: 60, g: 65, b: 70, a: 255 }, lineColor: { r: 30, g: 35, b: 40, a: 255 } },
      { type: 'chip', position: { x: 0.5, y: 0.5 }, size: { w: 0.2, h: 0.2 }, color: { r: 40, g: 80, b: 40, a: 255 }, lineColor: { r: 20, g: 60, b: 20, a: 255 } },
      { type: 'circuit', position: { x: 0.7, y: 0.4 }, size: { w: 0.25, h: 0.3 }, color: { r: 100, g: 150, b: 100, a: 255 }, lineColor: { r: 60, g: 110, b: 60, a: 255 } },
      { type: 'desk', position: { x: 0.5, y: 0.85 }, size: { w: 0.9, h: 0.1 }, color: { r: 80, g: 85, b: 90, a: 255 }, lineColor: { r: 50, g: 55, b: 60, a: 255 } },
      { type: 'tool', position: { x: 0.8, y: 0.7 }, size: { w: 0.1, h: 0.15 }, color: { r: 120, g: 125, b: 130, a: 255 }, lineColor: { r: 80, g: 85, b: 90, a: 255 } },
      { type: 'coffeeCup', position: { x: 0.15, y: 0.55 }, size: { w: 0.08, h: 0.1 }, color: { r: 240, g: 240, b: 245, a: 255 }, lineColor: { r: 200, g: 200, b: 210, a: 255 } },
      { type: 'headphones', position: { x: 0.85, y: 0.3 }, size: { w: 0.12, h: 0.12 }, color: { r: 40, g: 40, b: 45, a: 255 }, lineColor: { r: 20, g: 20, b: 25, a: 255 } },
      { type: 'mouse', position: { x: 0.2, y: 0.7 }, size: { w: 0.06, h: 0.1 }, color: { r: 50, g: 55, b: 60, a: 255 }, lineColor: { r: 30, g: 35, b: 40, a: 255 } },
    ],
  },
];

export function getSceneConfig(levelId: string): SceneConfig {
  const config = sceneConfigs.find(c => c.levelId === levelId);
  if (!config) {
    throw new Error(`Unknown scene config: ${levelId}`);
  }
  return config;
}
