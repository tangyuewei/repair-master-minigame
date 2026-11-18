import { Node, tween, Vec3 } from 'cc';

/**
 * UIManager — 视图与弹窗的统一管理器（P0-4）。
 *
 * 职责：
 * 1. 视图注册：命名视图节点，统一显隐与过场（crossfade + 缩放回弹）
 * 2. 弹窗栈：push/pop 语义，防重复开、支持叠层，销毁时统一清理
 * 3. 过场互斥：动画期间拒绝新的视图切换（替代散落的 _transitioning 标志）
 */
export class UIManager {
  private readonly views = new Map<string, Node>();
  private currentName: string | null = null;
  private readonly popupStack: Node[] = [];
  private transitioning = false;

  constructor(private readonly transitionSec = 0.25) {}

  // ── 视图 ──────────────────────────────────────────────────────

  /** 注册命名视图。注册即隐藏（初始态统一）。 */
  registerView(name: string, node: Node): void {
    this.views.set(name, node);
    node.active = false;
  }

  get(name: string): Node | null {
    return this.views.get(name) ?? null;
  }

  getCurrent(): Node | null {
    return this.currentName ? this.views.get(this.currentName) ?? null : null;
  }

  getCurrentName(): string | null {
    return this.currentName;
  }

  isTransitioning(): boolean {
    return this.transitioning;
  }

  /** 立即隐藏全部视图（无过场）。 */
  hideAll(): void {
    for (const node of this.views.values()) {
      node.active = false;
    }
    this.currentName = null;
  }

  /**
   * 无动画直接激活命名视图（速度优先场景：暂停、结算）。
   * 不触碰其他视图的显隐——由调用方决定是否先 hideAll()。
   */
  activateNow(name: string): void {
    const to = this.views.get(name);
    if (!to) return;
    to.active = true;
    this.currentName = name;
    this.transitioning = false;
  }

  /**
   * 切换到命名视图：旧视图缩放淡出，新视图缩放淡入（backOut）。
   * 过场期间的重复调用会被忽略。
   */
  show(name: string, duration: number = this.transitionSec): void {
    if (this.transitioning) return;
    const to = this.views.get(name);
    if (!to) return;

    const from = this.getCurrent();
    this.transitioning = true;
    this.currentName = name;

    if (from && from.active && from !== to) {
      tween(from).stop();
      tween(from)
        .to(duration * 0.6, { scale: new Vec3(0.95, 0.95, 1) })
        .call(() => {
          if (from !== to) from.active = false;
        })
        .start();
    }

    to.setScale(0.95, 0.95);
    to.active = true;
    tween(to).stop();
    tween(to)
      .to(duration, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
      .call(() => {
        this.transitioning = false;
      })
      .start();
  }

  // ── 弹窗栈 ────────────────────────────────────────────────────

  /**
   * 压入弹窗。若已有同类弹窗（栈非空）则先关掉栈顶，保持"同屏单弹窗"的产品语义。
   * 需要叠层弹窗时可多次 push（栈深 > 1）。
   */
  pushPopup(popup: Node, replaceTop: boolean = true): void {
    if (replaceTop && this.popupStack.length > 0) {
      this.popPopup();
    }
    this.popupStack.push(popup);
  }

  /** 弹出并销毁栈顶（或指定）弹窗。 */
  popPopup(popup?: Node): void {
    let target: Node | undefined;
    if (popup) {
      const idx = this.popupStack.indexOf(popup);
      if (idx >= 0) {
        target = this.popupStack[idx];
        this.popupStack.splice(idx, 1);
      } else {
        target = popup;
      }
    } else {
      target = this.popupStack.pop();
    }
    if (target && target.isValid) {
      target.destroy();
    }
  }

  topPopup(): Node | null {
    while (this.popupStack.length > 0) {
      const top = this.popupStack[this.popupStack.length - 1];
      if (top.isValid) return top;
      this.popupStack.pop();
    }
    return null;
  }

  hasPopup(): boolean {
    return this.topPopup() !== null;
  }

  /** 清空并销毁全部弹窗。 */
  clearPopups(): void {
    while (this.popupStack.length > 0) {
      const p = this.popupStack.pop();
      if (p && p.isValid) p.destroy();
    }
  }
}
