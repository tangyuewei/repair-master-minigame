import { Graphics, Color } from 'cc';
import type { SceneRenderer } from './SceneRenderer.ts';
import type { SceneConfig } from './sceneConfigs.ts';

/**
 * 亮度渐变与闪光效果控制器
 *
 * 职责：
 * - 根据覆盖率更新亮度系数（30%/70% 阈值）
 * - 重绘干净表面层（应用新亮度）
 * - 管理通关闪光效果（淡出动画）
 */
export class BrightnessController {
  private currentBrightness: number = 0.7;
  private flashAlpha: number = 0;
  private flashGfx: Graphics | null = null;
  private boardSize: number = 600;
  // 彩色闪光支持
  private colorFlashAlpha: number = 0;
  private colorFlashColor: Color = new Color(255, 50, 50, 0);
  private colorFlashDuration: number = 0;

  /**
   * 初始化闪光层引用
   */
  setFlashGraphics(gfx: Graphics, boardSize: number): void {
    this.flashGfx = gfx;
    this.boardSize = boardSize;
  }

  /**
   * 获取当前亮度系数
   */
  getBrightness(): number {
    return this.currentBrightness;
  }

  /**
   * 检查并更新亮度（覆盖率阈值：30%/70%）
   * @param coverage 当前覆盖率 (0-1)
   * @param sceneRenderer 场景渲染器
   * @param sceneConfig 场景配置
   * @param cleanLayerGfx 干净表面层的 Graphics 组件
   * @returns 如果亮度发生变化返回 true
   */
  checkBrightnessUpdate(
    coverage: number,
    sceneRenderer: SceneRenderer | null,
    sceneConfig: SceneConfig | null,
    cleanLayerGfx: Graphics | null,
  ): boolean {
    const newBrightness = coverage >= 0.7 ? 1.0 : coverage >= 0.3 ? 0.85 : 0.7;
    if (newBrightness !== this.currentBrightness) {
      this.currentBrightness = newBrightness;
      this.redrawCleanLayer(sceneRenderer, sceneConfig, cleanLayerGfx);
      return true;
    }
    return false;
  }

  /**
   * 重绘干净表面层（应用新的亮度系数）
   */
  redrawCleanLayer(
    sceneRenderer: SceneRenderer | null,
    sceneConfig: SceneConfig | null,
    cleanLayerGfx: Graphics | null,
  ): void {
    if (!sceneRenderer || !sceneConfig || !cleanLayerGfx) return;

    cleanLayerGfx.clear();
    sceneRenderer.renderCleanLayer(sceneConfig, cleanLayerGfx, this.boardSize, this.currentBrightness);
  }

  /**
   * 触发通关闪光效果
   */
  triggerFlashEffect(): void {
    this.flashAlpha = 0.6;
    this.renderFlashOverlay();
  }

  /**
   * 彩色闪光（用于错误/警告反馈）
   */
  setFlashColor(color: Color, duration: number): void {
    this.colorFlashAlpha = 1.0;
    this.colorFlashColor = color;
    this.colorFlashDuration = duration;
    this.renderFlashOverlay();
  }

  /**
   * 更新闪光淡出动画（由 update(dt) 调用）
   * @param dt 帧间隔时间（秒）
   * @returns 如果 flashAlpha > 0 返回 true
   */
  updateFlash(dt: number): boolean {
    if (this.colorFlashAlpha > 0) {
      this.colorFlashAlpha = Math.max(0, this.colorFlashAlpha - dt / this.colorFlashDuration);
      this.renderFlashOverlay();
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2); // 300ms 淡出
      this.renderFlashOverlay();
      return true;
    }
    return this.colorFlashAlpha > 0;
  }

  /**
   * 渲染闪光叠加层（使用专用 flashGfx）
   */
  renderFlashOverlay(): void {
    if (!this.flashGfx) return;

    this.flashGfx.clear();

    // 白色通关闪光
    if (this.flashAlpha > 0) {
      this.flashGfx.fillColor = new Color(255, 255, 255, Math.round(this.flashAlpha * 255));
      this.flashGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
      this.flashGfx.fill();
    }

    // 彩色警告闪光
    if (this.colorFlashAlpha > 0) {
      this.flashGfx.fillColor = new Color(
        this.colorFlashColor.r,
        this.colorFlashColor.g,
        this.colorFlashColor.b,
        Math.round(this.colorFlashColor.a * this.colorFlashAlpha),
      );
      this.flashGfx.rect(-this.boardSize / 2, -this.boardSize / 2, this.boardSize, this.boardSize);
      this.flashGfx.fill();
    }
  }
}
