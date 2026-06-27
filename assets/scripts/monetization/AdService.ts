import type { MonetizationConfig } from '../domain/types.ts';
import { Analytics } from '../services/Analytics.ts';

export type AdPlacement = 'doubleStars' | 'trialTool' | 'reviveLevel';

export class AdService {
  private readonly config: MonetizationConfig;
  private readonly analytics: Analytics;
  private lastInterstitialAt = 0;

  constructor(config: MonetizationConfig, analytics: Analytics) {
    this.config = config;
    this.analytics = analytics;
  }

  canShowRewardedVideo(placement: AdPlacement): boolean {
    return Boolean(
      this.config.adsEnabled &&
        this.config.rewardedVideoEnabled &&
        this.config.rewardedVideoPlacementIds[placement],
    );
  }

  canShowInterstitial(nowSeconds: number): boolean {
    return Boolean(
      this.config.adsEnabled &&
        this.config.interstitialEnabled &&
        this.config.interstitialPlacementId &&
        nowSeconds - this.lastInterstitialAt >= this.config.interstitialCooldownSeconds,
    );
  }

  requestRewardedVideo(placement: AdPlacement): 'disabled' | 'ready' {
    this.analytics.track('ad_requested', { placement, format: 'rewarded_video' });
    if (!this.canShowRewardedVideo(placement)) {
      this.analytics.track('ad_skipped_disabled', { placement, format: 'rewarded_video' });
      return 'disabled';
    }

    return 'ready';
  }

  requestInterstitial(nowSeconds: number): 'disabled' | 'ready' {
    this.analytics.track('ad_requested', { placement: 'level_end', format: 'interstitial' });
    if (!this.canShowInterstitial(nowSeconds)) {
      this.analytics.track('ad_skipped_disabled', { placement: 'level_end', format: 'interstitial' });
      return 'disabled';
    }

    this.lastInterstitialAt = nowSeconds;
    return 'ready';
  }
}
