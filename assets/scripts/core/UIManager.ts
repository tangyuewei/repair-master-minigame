import { Node, tween, Vec3 } from 'cc';

/**
 * UIManager — 视图与弹窗的统一管理器（P0-4）。
 *
 * 职责：
 * 1. 视图注册：命名视图节点，统一显隐与轻量过场（位移淡入，禁止 scale 过场）
 * 2. 弹窗栈：push/pop 语义，防重复开、支持叠层，销毁时统一清理
 * 3. 过场状态机：过场期间收到新切换请求先 finalize 上一过场再切，绝不静默丢弃
 */
export class UIManager {
  private readonly views = new Map<string, Node>();
  private currentName: string | null = null;
  private readonly popupStack: Node[] = [];
  private transitioning = false;
  /** 当前正在进行过场的目标视图，用于被新切换打断时强制收尾复位 */
  private transitionTarget: Node | null = null;
  /** 过场时长（显式字段赋值：node --test 的 strip-only 模式不支持构造器参数属性） */
  private readonly transitionSec: number;

  constructor(transitionSec: number = 0.25) {
    this.transitionSec = transitionSec;
  }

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

  /** 立即隐藏全部视图（无过场），并复位所有视图 transform，杜绝残留变形。 */
  hideAll(): void {
    for (const node of this.views.values()) {
      tween(node).stop();
      node.setScale(1, 1, 1);
      node.setPosition(0, 0, 0);
      node.active = false;
    }
    this.currentName = null;
    this.transitioning = false;
    this.transitionTarget = null;
  }

  /**
   * 无动画直接激活命名视图（速度优先场景：暂停、结算）。
   * 强制 stop tween + 复位 scale/position，避免过场被打断后残留变形。
   * 不触碰其他视图的显隐——由调用方决定是否先 hideAll()。
   */
  activateNow(name: string): void {
    const to = this.views.get(name);
    if (!to) return;
    tween(to).stop();
    to.setScale(1, 1, 1);
    to.setPosition(0, 0, 0);
    to.active = true;
    this.currentName = name;
    this.transitioning = false;
    this.transitionTarget = null;
  }

  /**
   * 仅同步 currentName，不改任何节点 active（供 resumeGame 等"浮层退出"场景把
   * 当前视图从 pause 纠正回 play 使用）。
   */
  setCurrent(name: string): void {
    this.currentName = name;
  }

  /**
   * 强制收尾当前过场：停止目标 tween 并把 transform 复位到稳定态。
   * 供 show() 在被新切换打断时调用。
   */
  private finalizeTransition(): void {
    if (this.transitionTarget) {
      tween(this.transitionTarget).stop();
      this.transitionTarget.setScale(1, 1, 1);
      this.transitionTarget.setPosition(0, 0, 0);
      this.transitionTarget = null;
    }
    this.transitioning = false;
  }

  /**
   * 切换到命名视图。禁止 scale 过场（FIXED_WIDTH 下会带动全部子节点缩放错位）；
   * 仅用 ≤40px 的轻量位移淡入，结束回调强制复位 position/scale。
   * 过场期间收到新请求：先 finalize 上一过场再切，绝不静默丢弃切换。
   */
  show(name: string, duration: number = this.transitionSec): void {
    const to = this.views.get(name);
    if (!to) return;

    // 过场被打断：先收尾上一过场（stop tween + 复位目标 transform），再执行本次切换
    if (this.transitioning) this.finalizeTransition();

    // 已是当前激活的同一视图：忽略，防止无谓重建/重入
    if (this.currentName === name && to.active) return;

    const from = this.getCurrent();
    this.currentName = name;
    this.transitioning = true;
    this.transitionTarget = to;

    // 旧视图立即隐藏并复位，避免与新视图叠加穿透
    if (from && from !== to && from.active) {
      tween(from).stop();
      from.setScale(1, 1, 1);
      from.setPosition(0, 0, 0);
      from.active = false;
    }

    // 轻量位移淡入：不缩放。结束回调强制复位 transform 并解除过场标记
    tween(to).stop();
    to.setScale(1, 1, 1);
    to.setPosition(0, -30, 0);
    to.active = true;
    tween(to)
      .to(duration, { position: new Vec3(0, 0, 0) }, { easing: 'quadOut' })
      .call(() => {
        to.setPosition(0, 0, 0);
        to.setScale(1, 1, 1);
        if (this.transitionTarget === to) this.transitionTarget = null;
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
