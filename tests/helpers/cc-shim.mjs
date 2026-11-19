// 最小 cc 运行时 shim，仅供 Node 单测使用。
// 实现 UIManager 及其依赖（uiPrimitives/DesignTokens）顶层加载所需的接口。
// 不追求引擎真实行为，只保证：Node.active/setScale/setPosition/children、
// tween、Vec3、Color 等符号可用，且模块顶层无副作用崩溃。

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
}

// DesignTokens 顶层大量 new Color(r,g,b,a)，需支持分量读写与派生。
export class Color {
  constructor(r = 255, g = 255, b = 255, a = 255) {
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
  }
}

// uiPrimitives / 视图模块顶层仅引用这些符号的类型或枚举值，桩化即可。
export class UITransform {
  setContentSize(w, h) { this.contentSize = { width: w, height: h }; return this; }
}
export class Graphics {}
export class Label {}
export const Overflow = { NONE: 0, CLIP: 1, SHRINK: 2, RESIZE_HEIGHT: 3 };
export const HorizontalTextAlignment = { LEFT: 0, CENTER: 1, RIGHT: 2 };
export const VerticalTextAlignment = { TOP: 0, CENTER: 1, BOTTOM: 2 };

export class Node {
  static EventType = {
    TOUCH_START: 'touchstart',
    TOUCH_MOVE: 'touchmove',
    TOUCH_END: 'touchend',
    TOUCH_CANCEL: 'touchcancel',
  };
  constructor(name = 'Node') {
    this.name = name;
    this.active = true;
    this.isValid = true;
    this._scale = new Vec3(1, 1, 1);
    this._position = new Vec3(0, 0, 0);
    this.children = [];
    this.parent = null;
    // 记录 tween 应用，供测试断言
    this.__tweens = [];
  }
  setScale(x, y, z) {
    this._scale = new Vec3(x, y ?? x, z ?? x);
  }
  setPosition(x, y, z) {
    this._position = new Vec3(x, y ?? 0, z ?? 0);
  }
  getScale() { return this._scale; }
  getPosition() { return this._position; }
  setParent(p) { this.parent = p; if (p && !p.children.includes(this)) p.children.push(this); }
  destroy() { this.isValid = false; }
  destroyAllChildren() { this.children.length = 0; }
  // 按构造器返回真实桩组件：createLabel 等原语会调用 setContentSize / 写 Label 字段，
  // 仍返回 {} 会让这些调用点在测试里抛 TypeError。同时记录组件供 getComponent 查询。
  addComponent(ctor) {
    let comp;
    if (ctor === UITransform) comp = new UITransform();
    else if (ctor === Label) comp = new Label();
    else if (ctor === Graphics) comp = new Graphics();
    else comp = {};
    // Cocos 组件持有宿主节点（createLabel 返回 Label，调用方经 label.node 定位）
    comp.node = this;
    if (!this._components) this._components = [];
    this._components.push(comp);
    return comp;
  }
  getComponent(ctor) {
    if (!this._components) return null;
    return this._components.find((c) => c instanceof ctor) ?? null;
  }
  on() {}
  off() {}
}

// 链式 tween mock：记录每个 action 与 end call，不真正跑时间。
class Tween {
  constructor(target) {
    this.target = target;
    this.actions = [];
    this.endCall = null;
    this.stopped = false;
  }
  to(_dur, props) {
    this.actions.push({ kind: 'to', props });
    // 模拟引擎：把 props 应用到 target（setScale/setPosition 语义）
    if (props && typeof props === 'object') {
      if (props.position instanceof Vec3) {
        this.target.setPosition(props.position.x, props.position.y, props.position.z);
      }
      if (props.scale instanceof Vec3) {
        this.target.setScale(props.scale.x, props.scale.y, props.scale.z);
      }
    }
    return this;
  }
  call(fn) { this.endCall = fn; return this; }
  start() {
    if (!this.stopped) this.target.__tweens.push(this);
    return this;
  }
  stop() {
    this.stopped = true;
    const i = this.target.__tweens.indexOf(this);
    if (i >= 0) this.target.__tweens.splice(i, 1);
    return this;
  }
  /** 测试辅助：手动触发结束回调（模拟过场走完） */
  finish() {
    if (this.endCall && !this.stopped) this.endCall();
  }
}

export function tween(target) {
  return new Tween(target);
}
