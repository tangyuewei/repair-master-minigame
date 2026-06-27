import type { MonetizationConfig } from '../domain/types.ts';

export const defaultMonetizationConfig: MonetizationConfig = {
  adsEnabled: false,
  rewardedVideoEnabled: false,
  interstitialEnabled: false,
  doubleRewardMultiplier: 2,
  interstitialCooldownSeconds: 180,
  rewardedVideoPlacementIds: {
    doubleStars: '',
    trialTool: '',
    reviveLevel: '',
  },
  interstitialPlacementId: '',
};
