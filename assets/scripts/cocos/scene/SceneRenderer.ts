import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';
import type { SceneConfig } from './sceneConfigs.ts';
import type { ScratchZone } from '../../domain/types.ts';
import * as drawers from './decorationDrawers.ts';

/**
 * 场景渲染器 — 根据 SceneConfig 绘制场景背景和干净表面
 */
export class SceneRenderer {
  private zones: ScratchZone[] | undefined;
  /**
   * 设置区域信息（用于计算区域图案位置）
   */
  setZones(zones: ScratchZone[] | undefined): void {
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
    // 底色填充
    graphics.fillColor = config.bgColor;
    graphics.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    graphics.fill();

    // 四角装饰花纹（简单弧线）
    const cornerSize = boardSize * 0.08;
    const offset = boardSize * 0.05;
    graphics.strokeColor = config.bgAccentColor;
    graphics.lineWidth = 2;

    // 左上角
    graphics.moveTo(-boardSize / 2 + offset, -boardSize / 2 + offset + cornerSize);
    graphics.lineTo(-boardSize / 2 + offset, -boardSize / 2 + offset);
    graphics.lineTo(-boardSize / 2 + offset + cornerSize, -boardSize / 2 + offset);
    graphics.stroke();

    // 右上角
    graphics.moveTo(boardSize / 2 - offset - cornerSize, -boardSize / 2 + offset);
    graphics.lineTo(boardSize / 2 - offset, -boardSize / 2 + offset);
    graphics.lineTo(boardSize / 2 - offset, -boardSize / 2 + offset + cornerSize);
    graphics.stroke();

    // 左下角
    graphics.moveTo(-boardSize / 2 + offset, boardSize / 2 - offset - cornerSize);
    graphics.lineTo(-boardSize / 2 + offset, boardSize / 2 - offset);
    graphics.lineTo(-boardSize / 2 + offset + cornerSize, boardSize / 2 - offset);
    graphics.stroke();

    // 右下角
    graphics.moveTo(boardSize / 2 - offset - cornerSize, boardSize / 2 - offset);
    graphics.lineTo(boardSize / 2 - offset, boardSize / 2 - offset);
    graphics.lineTo(boardSize / 2 - offset, boardSize / 2 - offset - cornerSize);
    graphics.stroke();

    // 边框（使用 roundRect）
    graphics.strokeColor = config.bgAccentColor;
    graphics.lineWidth = 3;
    graphics.roundRect(-boardSize / 2, -boardSize / 2, boardSize, boardSize, 16);
    graphics.stroke();

    graphics.markForUpdateRenderData();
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

    // 底色填充
    graphics.fillColor = adjustedCleanColor;
    graphics.rect(-boardSize / 2, -boardSize / 2, boardSize, boardSize);
    graphics.fill();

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

    // 绘制区域图案（根据 levels 中的 zones 动态计算）
    if (this.zones) {
      for (const zone of this.zones) {
        if (zone.type === 'target') continue; // 跳过目标区域
        this.renderZonePattern(graphics, zone, boardSize, brightness);
      }
    }

    graphics.markForUpdateRenderData();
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
