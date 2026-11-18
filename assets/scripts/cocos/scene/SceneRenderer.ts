import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';
import type { SceneConfig } from './sceneConfigs.ts';
import type { RepairTheme, ScratchZone } from '../../domain/types.ts';
import * as drawers from './decorationDrawers.ts';

/**
 * 场景渲染器 — 根据 SceneConfig 绘制场景背景和干净表面
 */
export class SceneRenderer {
  private zones: readonly ScratchZone[] | undefined;
  /**
   * 设置区域信息（用于计算区域图案位置）
   */
  setZones(zones: readonly ScratchZone[] | undefined): void {
    this.zones = zones;
  }

  /**
   * 绘制背景层（BackgroundLayer）
   * @param config 场景配置
   * @param graphics Graphics 渲染目标
   * @param boardSize 画板尺寸（像素）
   */
  renderBackground(
    config: SceneConfig,
    graphics: ParticleGraphics,
    boardSize: number,
  ): void {
    const half = boardSize / 2;

    // 1. 渐变底色 — 用 8 条半透明色带叠加模拟渐变
    const bandCount = 8;
    const bandH = boardSize / bandCount;
    for (let i = 0; i < bandCount; i++) {
      const t = i / (bandCount - 1); // 0→1
      const r = Math.round(config.bgColor.r + (config.bgColor.r * 0.85 - config.bgColor.r) * t);
      const g = Math.round(config.bgColor.g + (config.bgColor.g * 0.85 - config.bgColor.g) * t);
      const b = Math.round(config.bgColor.b + (config.bgColor.b * 0.85 - config.bgColor.b) * t);
      graphics.fillColor = { r: Math.max(0, r), g: Math.max(0, g), b: Math.max(0, b), a: 255 };
      const y = half - (i + 1) * bandH;
      graphics.rect(-half, y, boardSize, bandH + 1); // +1 消除接缝
      graphics.fill();
    }

    // 2. 主题纹理图案
    this.renderBackgroundTexture(graphics, config.theme, boardSize, config.bgAccentColor);

    // 3. 四角主题装饰（圆润弧线 + 填充）
    this.renderCornerDecorations(graphics, config.theme, boardSize, config.bgAccentColor);

    // 4. 卡通装饰元素（云朵、气泡、星星等散点图案）
    this.renderCartoonDecorations(graphics, config.theme, boardSize, config.bgAccentColor);

    // 5. 边框（圆角 + 粗线）
    graphics.strokeColor = config.bgAccentColor;
    graphics.lineWidth = 4;
    graphics.roundRect(-half, -half, boardSize, boardSize, 16);
    graphics.stroke();

    graphics.markForUpdateRenderData();
  }

  /**
   * 卡通装饰元素 — 在背景上散点绘制主题相关的可爱图案
   * 每个主题 3-4 种形状循环，18 个散点位置，营造丰富的卡通氛围
   */
  private renderCartoonDecorations(
    gfx: ParticleGraphics,
    theme: RepairTheme,
    boardSize: number,
    accentColor: ParticleColor,
  ): void {
    const half = boardSize / 2;
    // 18 个散点位置（覆盖四角、边缘和中区域，避免正中心）
    const positions = [
      { x: 0.10, y: 0.08 }, { x: 0.90, y: 0.12 }, { x: 0.08, y: 0.88 },
      { x: 0.92, y: 0.90 }, { x: 0.50, y: 0.06 }, { x: 0.06, y: 0.50 },
      { x: 0.94, y: 0.50 }, { x: 0.50, y: 0.94 },
      { x: 0.25, y: 0.15 }, { x: 0.75, y: 0.15 }, { x: 0.15, y: 0.65 },
      { x: 0.85, y: 0.65 }, { x: 0.25, y: 0.85 }, { x: 0.75, y: 0.85 },
      { x: 0.40, y: 0.20 }, { x: 0.60, y: 0.80 }, { x: 0.18, y: 0.35 },
      { x: 0.82, y: 0.35 },
    ];

    const decoAlpha = 50;
    gfx.fillColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: decoAlpha };
    gfx.strokeColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: decoAlpha + 15 };
    gfx.lineWidth = 1.5;

    for (let i = 0; i < positions.length; i++) {
      const px = -half + positions[i].x * boardSize;
      const py = half - positions[i].y * boardSize;
      const size = 7 + (i % 4) * 3; // 7/10/13/16 四种尺寸交替
      const shapeIdx = i % 4; // 每种主题 4 种形状循环

      switch (theme) {
        case 'wall':
          this.drawWallDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
        case 'sticker':
          this.drawStickerDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
        case 'hole':
          this.drawHoleDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
        case 'floor':
          this.drawFloorDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
        case 'furniture':
          this.drawFurnitureDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
        case 'phone':
          this.drawPhoneDeco(gfx, px, py, size, shapeIdx, decoAlpha, accentColor);
          break;
      }
    }
  }

  // ---- 各主题卡通装饰形状 ----

  /** wall: 云朵 / 太阳 / 小房子 / 雨滴 */
  private drawWallDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    switch (idx) {
      case 0: // 云朵
        gfx.circle(px, py, size);
        gfx.fill();
        gfx.circle(px - size * 0.6, py + size * 0.2, size * 0.7);
        gfx.fill();
        gfx.circle(px + size * 0.6, py + size * 0.2, size * 0.7);
        gfx.fill();
        break;
      case 1: // 太阳
        gfx.circle(px, py, size * 0.5);
        gfx.fill();
        gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.lineWidth = 1.5;
        for (let j = 0; j < 6; j++) {
          const a = (Math.PI * 2 / 6) * j;
          gfx.moveTo(px + Math.cos(a) * size * 0.6, py + Math.sin(a) * size * 0.6);
          gfx.lineTo(px + Math.cos(a) * size, py + Math.sin(a) * size);
          gfx.stroke();
        }
        break;
      case 2: // 小房子
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.roundRect(px - size * 0.4, py - size * 0.1, size * 0.8, size * 0.6, 2);
        gfx.fill();
        gfx.moveTo(px - size * 0.5, py - size * 0.1);
        gfx.lineTo(px, py - size * 0.6);
        gfx.lineTo(px + size * 0.5, py - size * 0.1);
        gfx.close();
        gfx.fill();
        break;
      case 3: // 雨滴
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.moveTo(px, py - size * 0.6);
        gfx.quadraticCurveTo(px + size * 0.4, py, px, py + size * 0.4);
        gfx.quadraticCurveTo(px - size * 0.4, py, px, py - size * 0.6);
        gfx.fill();
        break;
    }
  }

  /** sticker: 星星 / 爱心 / 月亮 / 糖果 */
  private drawStickerDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    switch (idx) {
      case 0: // 五角星
        this.drawMiniStar(gfx, px, py, size * 0.6, alpha, c);
        break;
      case 1: // 爱心
        gfx.circle(px - size * 0.25, py + size * 0.1, size * 0.35);
        gfx.fill();
        gfx.circle(px + size * 0.25, py + size * 0.1, size * 0.35);
        gfx.fill();
        gfx.moveTo(px, py - size * 0.35);
        gfx.lineTo(px - size * 0.5, py + size * 0.15);
        gfx.lineTo(px + size * 0.5, py + size * 0.15);
        gfx.close();
        gfx.fill();
        break;
      case 2: // 月亮
        gfx.circle(px, py, size * 0.5);
        gfx.fill();
        gfx.fillColor = { r: 255, g: 255, b: 255, a: alpha }; // 用背景色挖掉一部分形成月牙
        gfx.circle(px + size * 0.2, py - size * 0.1, size * 0.4);
        gfx.fill();
        break;
      case 3: // 糖果（椭圆+两端三角）
        gfx.roundRect(px - size * 0.3, py - size * 0.2, size * 0.6, size * 0.4, size * 0.2);
        gfx.fill();
        gfx.moveTo(px - size * 0.3, py - size * 0.15);
        gfx.lineTo(px - size * 0.55, py - size * 0.3);
        gfx.lineTo(px - size * 0.55, py + size * 0.3);
        gfx.lineTo(px - size * 0.3, py + size * 0.15);
        gfx.fill();
        gfx.moveTo(px + size * 0.3, py - size * 0.15);
        gfx.lineTo(px + size * 0.55, py - size * 0.3);
        gfx.lineTo(px + size * 0.55, py + size * 0.3);
        gfx.lineTo(px + size * 0.3, py + size * 0.15);
        gfx.fill();
        break;
    }
  }

  /** hole: 爱心 / 花朵 / 蝴蝶结 / 小圆环 */
  private drawHoleDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    switch (idx) {
      case 0: // 爱心
        gfx.circle(px - size * 0.25, py + size * 0.1, size * 0.35);
        gfx.fill();
        gfx.circle(px + size * 0.25, py + size * 0.1, size * 0.35);
        gfx.fill();
        gfx.moveTo(px, py - size * 0.35);
        gfx.lineTo(px - size * 0.5, py + size * 0.15);
        gfx.lineTo(px + size * 0.5, py + size * 0.15);
        gfx.close();
        gfx.fill();
        break;
      case 1: // 花朵（5瓣）
        for (let j = 0; j < 5; j++) {
          const a = (Math.PI * 2 / 5) * j - Math.PI / 2;
          gfx.circle(px + Math.cos(a) * size * 0.3, py + Math.sin(a) * size * 0.3, size * 0.25);
          gfx.fill();
        }
        gfx.fillColor = { r: 255, g: 255, b: 200, a: alpha }; // 花蕊
        gfx.circle(px, py, size * 0.15);
        gfx.fill();
        break;
      case 2: // 蝴蝶结
        gfx.circle(px - size * 0.3, py, size * 0.3);
        gfx.fill();
        gfx.circle(px + size * 0.3, py, size * 0.3);
        gfx.fill();
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha + 20 };
        gfx.circle(px, py, size * 0.12);
        gfx.fill();
        break;
      case 3: // 小圆环
        gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.lineWidth = 2;
        gfx.circle(px, py, size * 0.4);
        gfx.stroke();
        gfx.circle(px, py, size * 0.2);
        gfx.stroke();
        break;
    }
  }

  /** floor: 树叶 / 橡果 / 小草 / 小花 */
  private drawFloorDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    switch (idx) {
      case 0: // 树叶
        gfx.circle(px, py - size * 0.2, size * 0.5);
        gfx.fill();
        gfx.circle(px, py + size * 0.2, size * 0.4);
        gfx.fill();
        break;
      case 1: // 橡果
        gfx.circle(px, py + size * 0.1, size * 0.3);
        gfx.fill();
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha + 15 };
        gfx.roundRect(px - size * 0.3, py - size * 0.3, size * 0.6, size * 0.25, 3);
        gfx.fill();
        break;
      case 2: // 小草（三片叶子）
        gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.lineWidth = 2;
        gfx.moveTo(px, py + size * 0.3);
        gfx.quadraticCurveTo(px - size * 0.3, py - size * 0.3, px - size * 0.1, py - size * 0.5);
        gfx.stroke();
        gfx.moveTo(px, py + size * 0.3);
        gfx.lineTo(px, py - size * 0.5);
        gfx.stroke();
        gfx.moveTo(px, py + size * 0.3);
        gfx.quadraticCurveTo(px + size * 0.3, py - size * 0.3, px + size * 0.1, py - size * 0.5);
        gfx.stroke();
        break;
      case 3: // 小花
        for (let j = 0; j < 4; j++) {
          const a = (Math.PI * 2 / 4) * j;
          gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
          gfx.circle(px + Math.cos(a) * size * 0.25, py + Math.sin(a) * size * 0.25, size * 0.2);
          gfx.fill();
        }
        gfx.fillColor = { r: 255, g: 230, b: 100, a: alpha };
        gfx.circle(px, py, size * 0.12);
        gfx.fill();
        break;
    }
  }

  /** furniture: 气泡 / 毛线球 / 纽扣 / 小钥匙 */
  private drawFurnitureDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha + 15 };
    switch (idx) {
      case 0: // 气泡
        gfx.lineWidth = 1.5;
        gfx.circle(px, py, size * 0.5);
        gfx.stroke();
        gfx.circle(px + size * 0.7, py - size * 0.3, size * 0.25);
        gfx.stroke();
        break;
      case 1: // 毛线球
        gfx.circle(px, py, size * 0.4);
        gfx.fill();
        gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha + 10 };
        gfx.lineWidth = 1;
        gfx.circle(px, py, size * 0.25);
        gfx.stroke();
        gfx.moveTo(px - size * 0.1, py - size * 0.35);
        gfx.quadraticCurveTo(px + size * 0.5, py - size * 0.6, px + size * 0.4, py - size * 0.1);
        gfx.stroke();
        break;
      case 2: // 纽扣
        gfx.circle(px, py, size * 0.35);
        gfx.fill();
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha + 20 };
        for (let dx = -1; dx <= 1; dx += 2) {
          for (let dy = -1; dy <= 1; dy += 2) {
            gfx.circle(px + dx * size * 0.12, py + dy * size * 0.12, size * 0.06);
            gfx.fill();
          }
        }
        break;
      case 3: // 小钥匙
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.circle(px - size * 0.2, py, size * 0.25);
        gfx.fill();
        gfx.fillColor = { r: 255, g: 255, b: 255, a: alpha };
        gfx.circle(px - size * 0.2, py, size * 0.1);
        gfx.fill();
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.roundRect(px + size * 0.05, py - size * 0.06, size * 0.5, size * 0.12, 2);
        gfx.fill();
        gfx.roundRect(px + size * 0.35, py + size * 0.06, size * 0.08, size * 0.15, 1);
        gfx.fill();
        gfx.roundRect(px + size * 0.48, py + size * 0.06, size * 0.06, size * 0.1, 1);
        gfx.fill();
        break;
    }
  }

  /** phone: 菱形 / WiFi / 齿轮 / 小闪电 */
  private drawPhoneDeco(gfx: ParticleGraphics, px: number, py: number, size: number, idx: number, alpha: number, c: ParticleColor): void {
    gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
    gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha + 15 };
    switch (idx) {
      case 0: // 菱形
        gfx.moveTo(px, py - size * 0.5);
        gfx.lineTo(px + size * 0.4, py);
        gfx.lineTo(px, py + size * 0.5);
        gfx.lineTo(px - size * 0.4, py);
        gfx.close();
        gfx.fill();
        break;
      case 1: // WiFi 信号
        gfx.lineWidth = 1.5;
        for (let j = 1; j <= 3; j++) {
          gfx.strokeColor = { r: c.r, g: c.g, b: c.b, a: alpha };
          gfx.arc(px, py + size * 0.2, size * 0.2 * j, Math.PI * 1.25, Math.PI * 1.75, false);
          gfx.stroke();
        }
        gfx.fillColor = { r: c.r, g: c.g, b: c.b, a: alpha };
        gfx.circle(px, py + size * 0.2, size * 0.08);
        gfx.fill();
        break;
      case 2: // 齿轮
        gfx.circle(px, py, size * 0.3);
        gfx.fill();
        for (let j = 0; j < 6; j++) {
          const a = (Math.PI * 2 / 6) * j;
          gfx.roundRect(
            px + Math.cos(a) * size * 0.3 - size * 0.08,
            py + Math.sin(a) * size * 0.3 - size * 0.08,
            size * 0.16, size * 0.16, 1,
          );
          gfx.fill();
        }
        gfx.fillColor = { r: 255, g: 255, b: 255, a: alpha };
        gfx.circle(px, py, size * 0.12);
        gfx.fill();
        break;
      case 3: // 小闪电
        gfx.moveTo(px + size * 0.1, py - size * 0.5);
        gfx.lineTo(px - size * 0.15, py + size * 0.05);
        gfx.lineTo(px + size * 0.05, py + size * 0.05);
        gfx.lineTo(px - size * 0.1, py + size * 0.5);
        gfx.lineTo(px + size * 0.2, py - size * 0.05);
        gfx.lineTo(px, py - size * 0.05);
        gfx.close();
        gfx.fill();
        break;
    }
  }

  /**
   * 绘制小五角星
   */
  private drawMiniStar(
    gfx: ParticleGraphics,
    cx: number, cy: number,
    r: number, alpha: number,
    color: ParticleColor,
  ): void {
    gfx.fillColor = { r: color.r, g: color.g, b: color.b, a: alpha };
    const points = 5;
    const innerR = r * 0.4;
    for (let i = 0; i < points * 2; i++) {
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? r : innerR;
      const px = cx + Math.cos(angle) * radius;
      const py = cy + Math.sin(angle) * radius;
      if (i === 0) gfx.moveTo(px, py);
      else gfx.lineTo(px, py);
    }
    gfx.close();
    gfx.fill();
  }

  /**
   * 根据主题绘制背景纹理图案
   */
  private renderBackgroundTexture(
    gfx: ParticleGraphics,
    theme: RepairTheme,
    boardSize: number,
    accentColor: ParticleColor,
  ): void {
    const half = boardSize / 2;
    const lineColor: ParticleColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 30 };
    gfx.strokeColor = lineColor;
    gfx.lineWidth = 1;

    switch (theme) {
      case 'wall': {
        // 瓷砖网格线
        const step = boardSize / 6;
        for (let i = 1; i < 6; i++) {
          const pos = -half + i * step;
          gfx.moveTo(pos, -half);
          gfx.lineTo(pos, half);
          gfx.stroke();
          gfx.moveTo(-half, pos);
          gfx.lineTo(half, pos);
          gfx.stroke();
        }
        break;
      }
      case 'floor': {
        // 木纹平行线条
        const step = boardSize / 10;
        for (let i = 1; i < 10; i++) {
          const y = -half + i * step;
          gfx.moveTo(-half, y);
          gfx.lineTo(half, y);
          gfx.stroke();
        }
        // 木纹节疤椭圆
        gfx.fillColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 20 };
        for (let i = 0; i < 3; i++) {
          const ex = -half + boardSize * (0.2 + i * 0.3);
          const ey = -half + boardSize * (0.3 + (i % 2) * 0.4);
          gfx.circle(ex, ey, 6 + i * 2);
          gfx.fill();
        }
        break;
      }
      case 'sticker': {
        // 星星/圆点散点
        gfx.fillColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 25 };
        for (let i = 0; i < 12; i++) {
          const sx = -half + boardSize * (0.1 + (i * 0.17) % 0.9);
          const sy = -half + boardSize * (0.1 + ((i * 0.31 + 0.2) % 0.9));
          gfx.circle(sx, sy, 3 + (i % 3) * 2);
          gfx.fill();
        }
        break;
      }
      case 'phone': {
        // 科技感网格点阵
        gfx.fillColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 20 };
        const dotStep = boardSize / 8;
        for (let r = 1; r < 8; r++) {
          for (let c = 1; c < 8; c++) {
            gfx.circle(-half + c * dotStep, -half + r * dotStep, 2);
            gfx.fill();
          }
        }
        break;
      }
      case 'furniture': {
        // 暖色木纹横线
        const step = boardSize / 12;
        for (let i = 1; i < 12; i++) {
          const y = -half + i * step;
          gfx.moveTo(-half, y);
          gfx.lineTo(half, y);
          gfx.stroke();
        }
        break;
      }
      case 'hole': {
        // 砖墙纹理
        const brickH = boardSize / 8;
        const brickW = boardSize / 4;
        for (let r = 0; r < 8; r++) {
          const by = -half + r * brickH;
          const offset = r % 2 === 0 ? 0 : brickW * 0.5;
          for (let c = -1; c <= 4; c++) {
            const bx = -half + c * brickW + offset;
            gfx.strokeColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 25 };
            gfx.rect(bx, by, brickW, brickH);
            gfx.stroke();
          }
        }
        break;
      }
    }
  }

  /**
   * 四角主题装饰
   */
  private renderCornerDecorations(
    gfx: ParticleGraphics,
    theme: RepairTheme,
    boardSize: number,
    accentColor: ParticleColor,
  ): void {
    const half = boardSize / 2;
    const s = boardSize * 0.06;
    const off = boardSize * 0.04;
    const fillCol: ParticleColor = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 50 };
    gfx.fillColor = fillCol;
    gfx.strokeColor = accentColor;
    gfx.lineWidth = 2;

    // 根据主题画不同角落装饰
    const corners = [
      { x: -half + off + s, y: half - off - s },   // 左上
      { x: half - off - s, y: half - off - s },     // 右上
      { x: -half + off + s, y: -half + off + s },   // 左下
      { x: half - off - s, y: -half + off + s },    // 右下
    ];

    for (const c of corners) {
      switch (theme) {
        case 'wall':
          // 小瓷砖
          gfx.roundRect(c.x - s, c.y - s, s * 2, s * 2, 3);
          gfx.fill();
          gfx.stroke();
          break;
        case 'floor':
          // 小木板
          gfx.roundRect(c.x - s * 1.2, c.y - s * 0.5, s * 2.4, s, 2);
          gfx.fill();
          gfx.stroke();
          break;
        case 'sticker':
          // 小星星
          gfx.circle(c.x, c.y, s * 0.6);
          gfx.fill();
          gfx.stroke();
          break;
        case 'phone':
          // 小圆点
          gfx.circle(c.x, c.y, s * 0.4);
          gfx.fill();
          gfx.stroke();
          break;
        case 'furniture':
          // 小螺丝
          gfx.circle(c.x, c.y, s * 0.35);
          gfx.fill();
          gfx.stroke();
          break;
        case 'hole':
          // 小砖块
          gfx.roundRect(c.x - s * 0.8, c.y - s * 0.4, s * 1.6, s * 0.8, 2);
          gfx.fill();
          gfx.stroke();
          break;
      }
    }
  }

  /**
   * 绘制干净表面层（CleanLayer）
   * @param config 场景配置
   * @param graphics Graphics 渲染目标
   * @param boardSize 画板尺寸（像素）
   * @param brightness 亮度系数 (0.7-1.0)
   */
  renderCleanLayer(
    config: SceneConfig,
    graphics: ParticleGraphics,
    boardSize: number,
    brightness: number = 1.0,
  ): void {
    // 应用亮度系数
    const adjustedCleanColor = this.applyBrightness(config.cleanColor, brightness);
    const adjustedLineColor = this.applyBrightness(config.cleanLineColor, brightness);

    const half = boardSize / 2;

    // 底色填充
    graphics.fillColor = adjustedCleanColor;
    graphics.rect(-half, -half, boardSize, boardSize);
    graphics.fill();

    // 表面纹理（根据主题）
    this.renderCleanSurfaceTexture(graphics, config.theme, boardSize, adjustedLineColor);

    // 绘制装饰元素
    for (const deco of config.decorations) {
      const drawerFn = (drawers as any)[`draw${this.capitalize(deco.type)}`];
      if (!drawerFn) continue;

      const cx = (deco.position.x - 0.5) * boardSize;
      const cy = -(deco.position.y - 0.5) * boardSize; // Y 轴翻转
      const w = deco.size.w * boardSize;
      const h = deco.size.h * boardSize;

      const decoColor = this.applyBrightness(deco.color, brightness);
      const decoLineColor = this.applyBrightness(deco.lineColor, brightness);

      drawerFn(graphics, cx, cy, w, h, decoColor, decoLineColor);
    }

    // 绘制区域图案
    if (this.zones) {
      for (const zone of this.zones) {
        if (zone.type === 'target') continue;
        this.renderZonePattern(graphics, zone, boardSize, brightness);
      }
    }

    graphics.markForUpdateRenderData();
  }

  /**
   * 干净表面纹理 — 根据主题叠加质感
   */
  private renderCleanSurfaceTexture(
    gfx: ParticleGraphics,
    theme: RepairTheme,
    boardSize: number,
    lineColor: ParticleColor,
  ): void {
    const half = boardSize / 2;
    const subtleLine: ParticleColor = { r: lineColor.r, g: lineColor.g, b: lineColor.b, a: 40 };
    gfx.strokeColor = subtleLine;
    gfx.lineWidth = 1;

    switch (theme) {
      case 'wall': {
        // 淡色十字缝隙线（瓷砖感）
        const step = boardSize / 8;
        for (let i = 1; i < 8; i++) {
          const pos = -half + i * step;
          gfx.moveTo(pos, -half);
          gfx.lineTo(pos, half);
          gfx.stroke();
          gfx.moveTo(-half, pos);
          gfx.lineTo(half, pos);
          gfx.stroke();
        }
        break;
      }
      case 'floor': {
        // 平行木纹线 + 节疤椭圆
        const step = boardSize / 14;
        for (let i = 1; i < 14; i++) {
          const y = -half + i * step;
          gfx.moveTo(-half, y);
          gfx.lineTo(half, y);
          gfx.stroke();
        }
        // 节疤
        gfx.fillColor = { r: lineColor.r, g: lineColor.g, b: lineColor.b, a: 20 };
        for (let i = 0; i < 4; i++) {
          const ex = -half + boardSize * (0.15 + i * 0.25);
          const ey = -half + boardSize * (0.2 + (i % 2) * 0.5);
          gfx.circle(ex, ey, 4 + i);
          gfx.fill();
        }
        break;
      }
      case 'sticker': {
        // 散点装饰
        gfx.fillColor = { r: lineColor.r, g: lineColor.g, b: lineColor.b, a: 18 };
        for (let i = 0; i < 8; i++) {
          const sx = -half + boardSize * (0.1 + (i * 0.23) % 0.85);
          const sy = -half + boardSize * (0.15 + ((i * 0.37 + 0.1) % 0.8));
          gfx.circle(sx, sy, 2 + (i % 3));
          gfx.fill();
        }
        break;
      }
      case 'phone': {
        // 屏幕反光高光（斜向白色条）
        gfx.fillColor = { r: 255, g: 255, b: 255, a: 15 };
        gfx.moveTo(-half + boardSize * 0.2, half);
        gfx.lineTo(-half + boardSize * 0.35, half);
        gfx.lineTo(half, -half + boardSize * 0.15);
        gfx.lineTo(half, -half + boardSize * 0.05);
        gfx.close();
        gfx.fill();
        break;
      }
      case 'furniture': {
        // 微妙刷痕横线
        const step = boardSize / 16;
        for (let i = 1; i < 16; i++) {
          const y = -half + i * step;
          gfx.moveTo(-half, y);
          gfx.lineTo(half, y);
          gfx.stroke();
        }
        break;
      }
      case 'hole': {
        // 淡色砖缝
        const brickH = boardSize / 6;
        const brickW = boardSize / 3;
        for (let r = 0; r < 6; r++) {
          const by = -half + r * brickH;
          gfx.moveTo(-half, by);
          gfx.lineTo(half, by);
          gfx.stroke();
          const offset = r % 2 === 0 ? 0 : brickW * 0.5;
          for (let c = 0; c <= 3; c++) {
            const bx = -half + c * brickW + offset;
            gfx.moveTo(bx, by);
            gfx.lineTo(bx, by + brickH);
            gfx.stroke();
          }
        }
        break;
      }
    }
  }

  /**
   * 应用亮度系数到颜色
   */
  private applyBrightness(color: ParticleColor, brightness: number): ParticleColor {
    return {
      r: Math.min(255, Math.round(color.r * brightness)),
      g: Math.min(255, Math.round(color.g * brightness)),
      b: Math.min(255, Math.round(color.b * brightness)),
      a: color.a,
    };
  }

  /**
   * 首字母大写（用于动态调用绘制函数）
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * 渲染区域图案
   * @param graphics Graphics 渲染目标
   * @param zone 区域信息
   * @param boardSize 画板尺寸（像素）
   * @param brightness 亮度系数
   */
  private renderZonePattern(
    graphics: ParticleGraphics,
    zone: ScratchZone,
    boardSize: number,
    brightness: number,
  ): void {
    // 计算区域的中心点
    const halfBoard = boardSize / 2;
    let cx = 0;
    let cy = 0;
    for (const p of zone.polygon) {
      cx += p.x;
      cy += p.y;
    }
    cx = (cx / zone.polygon.length - 0.5) * boardSize;
    cy = -(cy / zone.polygon.length - 0.5) * boardSize; // Y 轴翻转

    // 计算区域的大小
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of zone.polygon) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    const w = (maxX - minX) * boardSize * 0.5; // 图案大小为区域的一半
    const h = (maxY - minY) * boardSize * 0.5;

    // 根据区域类型选择图案和颜色
    let patternColor: ParticleColor;
    let patternLineColor: ParticleColor;
    let patternType: string;

    switch (zone.type) {
      case 'forbidden':
        patternColor = { r: 255, g: 100, b: 100, a: 255 };
        patternLineColor = { r: 200, g: 50, b: 50, a: 255 };
        patternType = 'forbidden';
        break;
      case 'sensitive':
        patternColor = { r: 255, g: 200, b: 50, a: 255 };
        patternLineColor = { r: 200, g: 150, b: 0, a: 255 };
        patternType = 'sensitive';
        break;
      case 'preserve':
        patternColor = { r: 100, g: 200, b: 255, a: 255 };
        patternLineColor = { r: 50, g: 150, b: 200, a: 255 };
        patternType = 'preserve';
        break;
      default:
        return;
    }

    patternColor = this.applyBrightness(patternColor, brightness);
    patternLineColor = this.applyBrightness(patternLineColor, brightness);

    // 根据区域类型绘制对应的图案
    // 注意：这里可以根据 zone.id 来绘制更具体的图案
    // 例如：如果 zone.id 包含 'faucet'，则绘制水龙头图案
    if (zone.id.includes('faucet')) {
      drawers.drawFaucet(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('camera')) {
      drawers.drawCamera(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('carving')) {
      drawers.drawCarving(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('speaker')) {
      drawers.drawSpeaker(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('handle')) {
      drawers.drawHandle(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('sensor')) {
      drawers.drawSensor(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('window')) {
      drawers.drawWindowPattern(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else if (zone.id.includes('lock')) {
      drawers.drawLock(graphics, cx, cy, w, h, patternColor, patternLineColor);
    } else {
      // 默认图案：根据区域类型绘制简单图形
      this.drawDefaultPattern(graphics, cx, cy, w, h, patternColor, patternLineColor, zone.type);
    }
  }

  /**
   * 绘制默认图案
   */
  private drawDefaultPattern(
    graphics: ParticleGraphics,
    cx: number, cy: number,
    w: number, h: number,
    color: ParticleColor,
    lineColor: ParticleColor,
    zoneType: string,
  ): void {
    graphics.strokeColor = lineColor;
    graphics.lineWidth = 2;

    if (zoneType === 'forbidden') {
      // X 标记
      graphics.moveTo(cx - w * 0.3, cy - h * 0.3);
      graphics.lineTo(cx + w * 0.3, cy + h * 0.3);
      graphics.stroke();
      graphics.moveTo(cx + w * 0.3, cy - h * 0.3);
      graphics.lineTo(cx - w * 0.3, cy + h * 0.3);
      graphics.stroke();
    } else if (zoneType === 'sensitive') {
      // ! 标记
      graphics.moveTo(cx, cy - h * 0.3);
      graphics.lineTo(cx, cy + h * 0.1);
      graphics.stroke();
      graphics.fillColor = lineColor;
      graphics.circle(cx, cy + h * 0.25, w * 0.05);
      graphics.fill();
    } else if (zoneType === 'preserve') {
      // 锁标记
      graphics.rect(cx - w * 0.2, cy - h * 0.1, w * 0.4, h * 0.3);
      graphics.stroke();
      graphics.moveTo(cx - w * 0.1, cy - h * 0.1);
      graphics.lineTo(cx, cy - h * 0.25);
      graphics.lineTo(cx + w * 0.1, cy - h * 0.1);
      graphics.stroke();
    }
  }
}
