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
}
