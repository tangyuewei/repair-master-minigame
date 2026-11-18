import type { AnalyticsEvent, AnalyticsEventName } from '../domain/types.ts';

/**
 * AnalyticsTransport — 埋点上报通道抽象（P2-4）。
 * 返回 true 表示上报成功；false/异常表示失败（事件保留在队列中等待重试）。
 */
export interface AnalyticsTransport {
  send(events: readonly AnalyticsEvent[]): Promise<boolean> | boolean;
}

export interface AnalyticsOptions {
  /** 本地事件汇（all() 历史）上限，超出丢弃最旧 */
  readonly maxHistory?: number;
  /** 待上报队列上限，超出丢弃最旧 */
  readonly maxQueue?: number;
  /** 上报通道；未提供则只做本地记录 */
  readonly transport?: AnalyticsTransport;
}

/**
 * Analytics — 轻量埋点（本地队列 + 可插拔上报通道）。
 *
 * - track(): 进本地历史 + 待上报队列，实时 sink 回调（调试面板等）
 * - flush(): 批量上报；失败保留队列，下次继续（断网不丢）
 * - 宿主在切后台/退出时调用 flush() 保底
 */
export class Analytics {
  private readonly events: AnalyticsEvent[] = [];
  private readonly queue: AnalyticsEvent[] = [];
  private readonly sink?: (event: AnalyticsEvent) => void;
  private readonly maxHistory: number;
  private readonly maxQueue: number;
  private readonly transport?: AnalyticsTransport;
  private flushing = false;

  constructor(sink?: (event: AnalyticsEvent) => void, options: AnalyticsOptions = {}) {
    this.sink = sink;
    this.maxHistory = options.maxHistory ?? 500;
    this.maxQueue = options.maxQueue ?? 100;
    this.transport = options.transport;
  }

  track(name: AnalyticsEventName, payload: Record<string, string | number | boolean> = {}): void {
    const event: AnalyticsEvent = {
      name,
      timestamp: Date.now(),
      payload,
    };

    this.events.push(event);
    if (this.events.length > this.maxHistory) {
      this.events.shift();
    }

    this.queue.push(event);
    if (this.queue.length > this.maxQueue) {
      this.queue.shift();
    }

    this.sink?.(event);
  }

  /** 待上报数量。 */
  pendingCount(): number {
    return this.queue.length;
  }

  /** 批量上报；无通道或成功后清空队列，失败保留。 */
  async flush(): Promise<boolean> {
    if (!this.transport || this.queue.length === 0 || this.flushing) {
      return true;
    }
    this.flushing = true;
    try {
      const batch = [...this.queue];
      const ok = await this.transport.send(batch);
      if (ok) {
        // 仅移除已发送批次（flushing 期间新事件保留）
        this.queue.splice(0, batch.length);
      }
      return ok;
    } catch {
      return false;
    } finally {
      this.flushing = false;
    }
  }

  all(): readonly AnalyticsEvent[] {
    return [...this.events];
  }
}

/**
 * FetchTransport — 浏览器/支持 fetch 环境的上报通道。
 * 微信小游戏请用 WxRequestTransport（wx 环境无全局 fetch）。
 */
export class FetchTransport implements AnalyticsTransport {
  private readonly endpoint: string;

  constructor(endpoint: string) {
    this.endpoint = endpoint;
  }

  async send(events: readonly AnalyticsEvent[]): Promise<boolean> {
    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

interface WxRequestApi {
  request?: (options: {
    url: string;
    method?: string;
    header?: Record<string, string>;
    data?: unknown;
    success?: (res: { statusCode: number }) => void;
    fail?: () => void;
  }) => void;
}

/**
 * WxRequestTransport — 微信小游戏上报通道（wx.request）。
 */
export class WxRequestTransport implements AnalyticsTransport {
  private readonly endpoint: string;

  constructor(endpoint: string) {
    this.endpoint = endpoint;
  }

  send(events: readonly AnalyticsEvent[]): Promise<boolean> {
    const wx = (globalThis as typeof globalThis & { wx?: WxRequestApi }).wx;
    if (!wx?.request) return Promise.resolve(false);
    return new Promise((resolve) => {
      wx.request!({
        url: this.endpoint,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: { events },
        success: (res) => resolve(res.statusCode >= 200 && res.statusCode < 300),
        fail: () => resolve(false),
      });
    });
  }
}
