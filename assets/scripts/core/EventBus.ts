/**
 * EventBus — 跨模块事件总线（P1-1）。
 *
 * 纯 TypeScript、零引擎依赖，可直接 node --test。
 * 解耦发布方（ScratchBoard 等玩法内核）与订阅方（HUD/成就/伙伴等 UI 系统），
 * 新增订阅者无需修改发布方代码。
 *
 * 防泄漏：on() 支持可选 target，offTarget(target) 可一次性解除某对象的所有订阅
 * （视图销毁时调用，避免悬空回调）。
 */
export type EventHandler<T> = (payload: T) => void;

interface Subscription<T> {
  target?: object;
  handler: EventHandler<T>;
  once: boolean;
}

export class EventBus<Events extends { [K in keyof Events]: unknown }> {
  private readonly subs = new Map<keyof Events, Subscription<never>[]>();

  /** 订阅事件；返回取消订阅函数。 */
  on<K extends keyof Events>(
    event: K,
    handler: EventHandler<Events[K]>,
    target?: object,
  ): () => void {
    return this.add(event, handler, target, false);
  }

  /** 订阅一次性事件。 */
  once<K extends keyof Events>(
    event: K,
    handler: EventHandler<Events[K]>,
    target?: object,
  ): () => void {
    return this.add(event, handler, target, true);
  }

  /** 取消订阅（同一 handler）。 */
  off<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    const list = this.subs.get(event);
    if (!list) return;
    const idx = list.findIndex((s) => s.handler === (handler as unknown as EventHandler<never>));
    if (idx >= 0) list.splice(idx, 1);
  }

  /** 一次性解除某对象注册的全部订阅（视图/系统销毁时调用）。 */
  offTarget(target: object): void {
    for (const list of this.subs.values()) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].target === target) list.splice(i, 1);
      }
    }
  }

  /** 发布事件（同步派发；异常不会中断其他订阅者）。 */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const list = this.subs.get(event);
    if (!list || list.length === 0) return;
    // 复制快照：允许订阅者在回调中取消订阅
    for (const sub of [...list]) {
      if (sub.once) {
        const idx = list.indexOf(sub);
        if (idx >= 0) list.splice(idx, 1);
      }
      try {
        (sub.handler as EventHandler<Events[K]>)(payload);
      } catch (err) {
        // 订阅者异常不影响其他订阅者
        // eslint-disable-next-line no-console
        console.error(`[EventBus] handler error on "${String(event)}":`, err);
      }
    }
  }

  /** 当前事件的订阅数（测试/诊断用）。 */
  listenerCount(event: keyof Events): number {
    return this.subs.get(event)?.length ?? 0;
  }

  private add<K extends keyof Events>(
    event: K,
    handler: EventHandler<Events[K]>,
    target: object | undefined,
    once: boolean,
  ): () => void {
    let list = this.subs.get(event);
    if (!list) {
      list = [];
      this.subs.set(event, list);
    }
    const sub: Subscription<never> = {
      target,
      handler: handler as unknown as EventHandler<never>,
      once,
    };
    list.push(sub);
    return () => {
      const idx = list!.indexOf(sub);
      if (idx >= 0) list!.splice(idx, 1);
    };
  }
}
