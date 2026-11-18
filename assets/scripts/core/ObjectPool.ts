/**
 * ObjectPool — 通用对象池（P0-5）。
 *
 * 纯 TypeScript、零引擎依赖，可直接 node --test。
 * 典型用法：高频创建/销毁的特效节点（漂浮文字、提示条等）改为借还复用，
 * 消除运行时的分配/销毁抖动（GC 峰值导致的帧率毛刺）。
 */
export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly factory: () => T;
  private readonly onRelease?: (item: T) => void;
  private readonly isValid?: (item: T) => boolean;
  private readonly maxIdle: number;

  /**
   * @param factory 无空闲对象时的创建器
   * @param onRelease 归还前的重置钩子（清状态、停动画等）
   * @param isValid 借出前的有效性检查（如 Cocos 节点 isValid），失效对象自动丢弃
   * @param maxIdle 空闲上限，超出部分交由 GC（或 dispose）
   */
  constructor(
    factory: () => T,
    onRelease?: (item: T) => void,
    isValid?: (item: T) => boolean,
    maxIdle = 32,
  ) {
    this.factory = factory;
    this.onRelease = onRelease;
    this.isValid = isValid;
    this.maxIdle = maxIdle;
  }

  acquire(): T {
    while (this.free.length > 0) {
      const item = this.free.pop()!;
      if (!this.isValid || this.isValid(item)) {
        return item;
      }
    }
    return this.factory();
  }

  release(item: T): void {
    this.onRelease?.(item);
    if (this.free.length < this.maxIdle) {
      this.free.push(item);
    }
  }

  get idleCount(): number {
    return this.free.length;
  }

  /** 清空空闲对象；dispose 可选用于真正销毁（如 node.destroy()）。 */
  clear(dispose?: (item: T) => void): void {
    if (dispose) {
      for (const item of this.free) dispose(item);
    }
    this.free.length = 0;
  }
}
