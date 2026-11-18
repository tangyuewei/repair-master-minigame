import { _decorator, Component, Label, UITransform, UIOpacity, v3, tween } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('StoryBubble')
export class StoryBubble extends Component {
  @property(Label) label: Label | null = null;
  @property(UITransform) bg: UITransform | null = null;

  private hideTimerId: ReturnType<typeof setTimeout> | null = null;

  /** Cocos 3.x 用 UIOpacity 控制透明度，Node 上没有 opacity 属性 */
  private get opacityComp(): UIOpacity {
    return this.node.getComponent(UIOpacity) ?? this.node.addComponent(UIOpacity);
  }

  show(text: string, duration: number = 4000): void {
    if (!this.label || !this.node) return;
    // 停止上一个未完成的 tween，防止多个动画冲突
    tween(this.node).stop();
    tween(this.opacityComp).stop();
    if (this.hideTimerId) {
      clearTimeout(this.hideTimerId);
      this.hideTimerId = null;
    }
    this.label.string = text;
    this.node.active = true;
    this.node.setScale(v3(0.8, 0.8, 1));
    this.opacityComp.opacity = 255;
    tween(this.node).to(0.2, { scale: v3(1, 1, 1) }, { easing: 'backOut' }).start();
    this.hideTimerId = setTimeout(() => this.hide(), duration);
  }

  hide(): void {
    if (!this.node || !this.node.active) return;
    const op = this.opacityComp;
    tween(this.node)
      .to(0.15, { scale: v3(0.8, 0.8, 1) })
      .call(() => {
        if (!this.node) return;
        this.node.active = false;
        op.opacity = 255;
      })
      .start();
    tween(op).to(0.15, { opacity: 0 }).start();
  }

  onDestroy(): void {
    if (this.hideTimerId) {
      clearTimeout(this.hideTimerId);
      this.hideTimerId = null;
    }
    tween(this.node).stop();
    const op = this.node?.getComponent(UIOpacity);
    if (op) tween(op).stop();
  }
}
