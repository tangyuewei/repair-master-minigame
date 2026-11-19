// 最小 cc 运行时 shim，仅供 Node 单测 UIManager 使用。
// 不追求引擎真实行为，只实现 UIManager 依赖的接口：Node.active/setScale/setPosition、tween、Vec3。

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
}

export class Node {
  constructor(name = 'Node') {
    this.name = name;
    this.active = true;
    this.isValid = true;
    this._scale = new Vec3(1, 1, 1);
    this._position = new Vec3(0, 0, 0);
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
  destroy() { this.isValid = false; }
  getComponent() { return null; }
  addComponent() { return {}; }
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
