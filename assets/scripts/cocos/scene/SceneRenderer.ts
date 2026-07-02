import type { ParticleColor, ParticleGraphics } from '../effects/ParticleSystem.ts';
import type { SceneConfig } from './sceneConfigs.ts';
import * as drawers from './decorationDrawers.ts';

/**
 * 场景渲染器 — 根据 SceneConfig 绘制场景背景和干净表面
 */
export class SceneRenderer {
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
}
