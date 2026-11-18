/**
 * DeviceTier — 机型分档（P2-2）。
 *
 * 纯 TypeScript、零引擎依赖，可直接 node --test。
 * 按屏幕像素量/像素比/内存/核数把设备分为 高/中/低 三档，
 * 输出特效密度参数（粒子数、波纹数、雷达刷新间隔等），
 * 低端机降载保帧率，高端机吃满表现力。
 */

export type DeviceTier = 'high' | 'mid' | 'low';

export interface DeviceInfo {
  /** 屏幕宽（物理像素） */
  readonly screenWidth: number;
  /** 屏幕高（物理像素） */
  readonly screenHeight: number;
  /** 设备像素比 */
  readonly pixelRatio?: number;
  /** 可用内存（GB，可选） */
  readonly memoryGB?: number;
  /** CPU 核数（可选） */
  readonly cpuCores?: number;
}

export interface TierSettings {
  /** 粒子系统最大粒子数 */
  readonly maxParticles: number;
  /** 同屏波纹数上限 */
  readonly maxRipples: number;
  /** 雷达/清扫提示的刷新间隔（帧） */
  readonly radarIntervalFrames: number;
  /** 连击/庆祝特效强度 0-1 */
  readonly effectIntensity: number;
  /** 场景装饰细节层数（0=最简） */
  readonly decorationDetail: number;
}

const HIGH: TierSettings = {
  maxParticles: 120,
  maxRipples: 8,
  radarIntervalFrames: 2,
  effectIntensity: 1.0,
  decorationDetail: 2,
};

const MID: TierSettings = {
  maxParticles: 72,
  maxRipples: 5,
  radarIntervalFrames: 3,
  effectIntensity: 0.7,
  decorationDetail: 1,
};

const LOW: TierSettings = {
  maxParticles: 36,
  maxRipples: 3,
  radarIntervalFrames: 6,
  effectIntensity: 0.4,
  decorationDetail: 0,
};

/**
 * 判定机型档位。评分口径：
 * 以「物理像素总量」为主（像素比折算），内存/核数做上下调档。
 */
export function detectDeviceTier(info: DeviceInfo): DeviceTier {
  // 以「物理像素总量」为主信号（screenWidth/Height 约定为物理像素），
  // 内存/核数做上下调档。
  const physicalPixels = info.screenWidth * info.screenHeight;

  let score = 0;
  if (physicalPixels >= 2_200_000) score += 2;   // 2K+ 级（如 1440×3200）
  else if (physicalPixels >= 1_000_000) score += 1; // 1080p 级

  if ((info.memoryGB ?? 4) >= 6) score += 1;
  if ((info.cpuCores ?? 4) >= 8) score += 1;

  if (score >= 3) return 'high';
  if (score >= 1) return 'mid';
  return 'low';
}

export function getTierSettings(tier: DeviceTier): TierSettings {
  switch (tier) {
    case 'high': return HIGH;
    case 'mid': return MID;
    case 'low': return LOW;
    default: return MID;
  }
}

/** 便捷入口：探测 + 取参数 */
export function resolveTierSettings(info: DeviceInfo): { tier: DeviceTier; settings: TierSettings } {
  const tier = detectDeviceTier(info);
  return { tier, settings: getTierSettings(tier) };
}

/**
 * 从运行环境探测机型（微信 getSystemInfoSync 优先，浏览器回退 screen/navigator）。
 * 仅触碰可选全局，node 环境可安全导入。
 */
export function detectFromEnvironment(): DeviceTier {
  const g = globalThis as typeof globalThis & {
    wx?: { getSystemInfoSync?: () => { screenWidth?: number; screenHeight?: number; pixelRatio?: number; benchmarkLevel?: number } };
    screen?: { width: number; height: number };
    devicePixelRatio?: number;
    navigator?: { deviceMemory?: number; hardwareConcurrency?: number };
  };
  const wxInfo = g.wx?.getSystemInfoSync?.();
  const info: DeviceInfo = {
    screenWidth: wxInfo?.screenWidth ?? g.screen?.width ?? 720,
    screenHeight: wxInfo?.screenHeight ?? g.screen?.height ?? 1280,
    pixelRatio: wxInfo?.pixelRatio ?? g.devicePixelRatio ?? 2,
    memoryGB: g.navigator?.deviceMemory,
    cpuCores: g.navigator?.hardwareConcurrency,
  };
  // 微信 benchmarkLevel（-2..20）作为附加信号：负值直接压到 low
  if (typeof wxInfo?.benchmarkLevel === 'number' && wxInfo.benchmarkLevel < 0) {
    return 'low';
  }
  return detectDeviceTier(info);
}
