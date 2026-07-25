import { _decorator, Component, Label, UITransform, v3, tween, director } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('StoryBubble')
export class StoryBubble extends Component {
  @property(Label) label: Label | null = null;
  @property(UITransform) bg: UITransform | null = null;

  private hideTimerId: number = 0;

  show(text: string, duration: number = 4000): void {
    if (!this.label || !this.node) return;
    // 停止上一个未完成的 tween，防止多个动画冲突
    tween(this.node).stop();
    if (this.hideTimerId) {
      clearTimeout(this.hideTimerId);
      this.hideTimerId = 0;
    }
    this.label.string = text;
    this.node.active = true;
    this.node.setScale(v3(0.8, 0.8, 1));
    this.node.opacity = 255;
    tween(this.node).to(0.2, { scale: v3(1, 1, 1) }, { easing: 'backOut' }).start();
    this.hideTimerId = window.setTimeout(() => this.hide(), duration);
  }

  hide(): void {
    if (!this.node || !this.node.active) return;
    tween(this.node)
      .to(0.15, { scale: v3(0.8, 0.8, 1), opacity: 0 })
      .call(() => {
        if (!this.node) return;
        this.node.active = false;
        this.node.opacity = 255;
      })
      .start();
  }

  onDestroy(): void {
    if (this.hideTimerId) {
      clearTimeout(this.hideTimerId);
      this.hideTimerId = 0;
    }
    tween(this.node).stop();
  }
}