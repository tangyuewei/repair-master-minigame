export interface SharePayload {
  readonly title: string;
  readonly imageUrl: string;
  readonly query: string;
}

export interface PlatformBridge {
  readonly vibrate: (durationMs: number) => void;
  readonly share: (payload: SharePayload) => void;
  readonly getStorageSync: (key: string) => string | null;
  readonly setStorageSync: (key: string, value: string) => void;
  /** 前台/后台切换（可选）——存档 flush、音频恢复等生命周期处理 */
  readonly onAppShow?: (callback: () => void) => void;
  readonly onAppHide?: (callback: () => void) => void;
}

export class BrowserPlatformBridge implements PlatformBridge {
  vibrate(durationMs: number): void {
    globalThis.navigator?.vibrate?.(durationMs);
  }

  share(payload: SharePayload): void {
    if (globalThis.navigator?.share) {
      void globalThis.navigator.share({
        title: payload.title,
        text: payload.query,
        url: payload.imageUrl,
      });
    }
  }

  getStorageSync(key: string): string | null {
    return globalThis.localStorage?.getItem(key) ?? null;
  }

  setStorageSync(key: string, value: string): void {
    globalThis.localStorage?.setItem(key, value);
  }

  onAppShow(callback: () => void): void {
    globalThis.document?.addEventListener?.('visibilitychange', () => {
      if (!globalThis.document?.hidden) callback();
    });
  }

  onAppHide(callback: () => void): void {
    globalThis.document?.addEventListener?.('visibilitychange', () => {
      if (globalThis.document?.hidden) callback();
    });
  }
}
