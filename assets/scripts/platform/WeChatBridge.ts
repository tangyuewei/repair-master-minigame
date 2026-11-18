import type { PlatformBridge, SharePayload } from './PlatformBridge.ts';

interface WeChatMiniGameApi {
  readonly vibrateShort?: (options: { readonly type?: 'light' | 'medium' | 'heavy' }) => void;
  readonly shareAppMessage?: (payload: { readonly title: string; readonly imageUrl: string; readonly query: string }) => void;
  readonly getStorageSync?: (key: string) => string;
  readonly setStorageSync?: (key: string, value: string) => void;
  readonly onShow?: (callback: () => void) => void;
  readonly onHide?: (callback: () => void) => void;
}

function getWx(): WeChatMiniGameApi | undefined {
  return (globalThis as typeof globalThis & { wx?: WeChatMiniGameApi }).wx;
}

export class WeChatBridge implements PlatformBridge {
  vibrate(durationMs: number): void {
    const type = durationMs >= 14 ? 'medium' : 'light';
    getWx()?.vibrateShort?.({ type });
  }

  share(payload: SharePayload): void {
    getWx()?.shareAppMessage?.(payload);
  }

  getStorageSync(key: string): string | null {
    return getWx()?.getStorageSync?.(key) ?? null;
  }

  setStorageSync(key: string, value: string): void {
    getWx()?.setStorageSync?.(key, value);
  }

  onAppShow(callback: () => void): void {
    getWx()?.onShow?.(callback);
  }

  onAppHide(callback: () => void): void {
    getWx()?.onHide?.(callback);
  }
}
