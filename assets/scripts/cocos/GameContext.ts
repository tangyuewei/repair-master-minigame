import { Analytics } from '../services/Analytics.ts';
import { ProgressStore } from '../services/ProgressStore.ts';
import { AdService } from '../monetization/AdService.ts';
import { BrowserPlatformBridge } from '../platform/PlatformBridge.ts';
import { WeChatBridge } from '../platform/WeChatBridge.ts';
import type { PlatformBridge } from '../platform/PlatformBridge.ts';
import { defaultMonetizationConfig } from '../config/monetization.ts';
import { emptyProgress } from '../domain/progress.ts';
import type { ProgressData } from '../domain/types.ts';
import { AudioManager } from './AudioManager.ts';

const SETTINGS_KEY = 'repair-master.settings.v1';

export interface GameSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export const defaultSettings: GameSettings = {
  soundEnabled: true,
  vibrationEnabled: true,
};

export function detectPlatform(): 'wechat' | 'browser' {
  if (typeof globalThis !== 'undefined') {
    const g = globalThis as typeof globalThis & { wx?: unknown };
    if (typeof g.wx !== 'undefined') {
      return 'wechat';
    }
  }
  return 'browser';
}

export class GameContext {
  readonly platform: PlatformBridge;
  readonly analytics: Analytics;
  readonly ads: AdService;
  readonly progressStore: ProgressStore;
  private settings: GameSettings;
  audioManager: AudioManager | null = null;

  constructor() {
    this.platform = detectPlatform() === 'wechat' ? new WeChatBridge() : new BrowserPlatformBridge();
    this.analytics = new Analytics();
    this.ads = new AdService(defaultMonetizationConfig, this.analytics);
    this.progressStore = new ProgressStore({
      getItem: (k) => this.platform.getStorageSync(k),
      setItem: (k, v) => this.platform.setStorageSync(k, v),
    });
    this.settings = this.loadSettings();
  }

  vibrate(durationMs: number): void {
    if (!this.settings.vibrationEnabled) return;
    this.platform.vibrate(durationMs);
  }

  share(title: string, imageUrl: string, query: string): void {
    this.analytics.track('share_click', { title });
    this.platform.share({ title, imageUrl, query });
  }

  loadProgress(): ProgressData {
    return this.progressStore.load();
  }

  saveProgress(progress: ProgressData): void {
    this.progressStore.save(progress);
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.platform.setStorageSync(SETTINGS_KEY, JSON.stringify(this.settings));
  }

  playEffect(name: string, volume = 0.6): void {
    this.audioManager?.playEffect(name, volume);
  }

  playMusic(name: string, volume = 0.3): void {
    this.audioManager?.playMusic(name, volume);
  }

  stopAudio(): void {
    this.audioManager?.stop();
  }

  private loadSettings(): GameSettings {
    const raw = this.platform.getStorageSync(SETTINGS_KEY);
    if (!raw) return { ...defaultSettings };
    try {
      return { ...defaultSettings, ...JSON.parse(raw) };
    } catch {
      return { ...defaultSettings };
    }
  }

  static resetProgressForTesting(context: GameContext): void {
    context.saveProgress(emptyProgress);
  }
}
