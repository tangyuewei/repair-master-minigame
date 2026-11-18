/**
 * RemoteConfig — 远程数值配置（P3-1）。
 *
 * 纯 TypeScript、零引擎依赖，可直接 node --test。
 * 本地默认值兜底 + 远程覆盖热更：签到奖励、商店价格倍率、难度曲线等数值
 * 不发版即可调。远程拉取失败/校验不过时静默回退本地值（小游戏强韧性）。
 */

export type RemoteConfigValues = Record<string, number | string | boolean>;

export interface RemoteConfigOptions<T extends RemoteConfigValues> {
  /** 拉取远程配置（HTTP/云开发/CDN JSON）；失败返回 null */
  readonly fetchRemote?: () => Promise<Partial<T> | null>;
  /** 远程配置合法性校验（防脏数据） */
  readonly validate?: (config: Partial<T>) => boolean;
}

export class RemoteConfig<T extends RemoteConfigValues> {
  private readonly defaults: T;
  private current: T;
  private readonly fetchRemote?: () => Promise<Partial<T> | null>;
  private readonly validate?: (config: Partial<T>) => boolean;
  private lastRefreshOk = false;

  constructor(defaults: T, options: RemoteConfigOptions<T> = {}) {
    this.defaults = { ...defaults };
    this.current = { ...defaults };
    this.fetchRemote = options.fetchRemote;
    this.validate = options.validate;
  }

  /** 读取配置项（远程覆盖优先，本地兜底）。 */
  get<K extends keyof T>(key: K): T[K] {
    return this.current[key] ?? this.defaults[key];
  }

  /** 全量快照。 */
  all(): Readonly<T> {
    return { ...this.current };
  }

  /** 是否有远程值生效（诊断用）。 */
  isRemoteApplied(): boolean {
    return this.lastRefreshOk;
  }

  /**
   * 拉取并合并远程配置。
   * @returns true=远程生效；false=回退本地（网络失败/校验失败）
   */
  async refresh(): Promise<boolean> {
    if (!this.fetchRemote) {
      this.lastRefreshOk = false;
      return false;
    }
    try {
      const remote = await this.fetchRemote();
      if (!remote || (this.validate && !this.validate(remote))) {
        this.lastRefreshOk = false;
        return false;
      }
      this.current = { ...this.defaults, ...remote } as T;
      this.lastRefreshOk = true;
      return true;
    } catch {
      this.lastRefreshOk = false;
      return false;
    }
  }

  /** 回退到本地默认值。 */
  reset(): void {
    this.current = { ...this.defaults };
    this.lastRefreshOk = false;
  }
}

/**
 * 可被远程覆盖的数值旋钮（本地默认值）。
 * 新增旋钮：在此登记 + 测试锁定默认值，云端按同名键下发。
 */
export const DEFAULT_REMOTE_CONFIG = {
  /** 金币倍率（结算奖励） */
  coinMultiplier: 1.0,
  /** 连击时间窗口倍率 */
  comboWindowMultiplier: 1.0,
  /** 续命次数上限 */
  maxOvertime: 3,
  /** 每日签到奖励金币基数 */
  dailySignInCoins: 50,
  /** 商店价格倍率 */
  shopPriceMultiplier: 1.0,
} as const;

export type GameRemoteConfig = { -readonly [K in keyof typeof DEFAULT_REMOTE_CONFIG]: number };
