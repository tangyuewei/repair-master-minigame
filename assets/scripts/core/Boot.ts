/**
 * Boot — 启动编排器（P1-2）。
 *
 * 纯 TypeScript、零引擎依赖，可直接 node --test。
 * 把冷启动拆成可命名的阶段（环境 → 存档 → 资源 → 系统 → 进游戏），
 * 统一上报进度、容错继续——替代散落在 onLoad 里的顺序调用。
 *
 * 约定：单阶段失败不阻断后续阶段（小游戏冷启动宁可降级也不白屏），
 * 失败经 onError 上报，最终 boot 完成事件照常触发。
 */
export interface BootStage {
  readonly name: string;
  readonly run: () => void | Promise<void>;
}

export interface BootOptions {
  /** 每个阶段开始前回调：0-100 */
  onProgress?: (percent: number, stageName: string) => void;
  /** 阶段失败回调（boot 会继续执行后续阶段） */
  onError?: (stageName: string, error: unknown) => void;
  /** 全部阶段完成 */
  onDone?: () => void;
}

export class Boot {
  private readonly stages: readonly BootStage[];
  private readonly options: BootOptions;

  constructor(stages: readonly BootStage[], options: BootOptions = {}) {
    this.stages = stages;
    this.options = options;
  }

  async run(): Promise<void> {
    const total = this.stages.length;
    for (let i = 0; i < total; i++) {
      const stage = this.stages[i];
      this.options.onProgress?.(Math.round((i / total) * 100), stage.name);
      try {
        await stage.run();
      } catch (error) {
        this.options.onError?.(stage.name, error);
      }
    }
    this.options.onProgress?.(100, 'done');
    this.options.onDone?.();
  }
}

/**
 * 标准启动阶段名（GameApp 与测试共用，避免魔法字符串）。
 */
export const BootStages = {
  Environment: '环境与存档',
  Audio: '音频初始化',
  Assets: '资源预载',
  Systems: '玩法系统',
  EnterMenu: '进入菜单',
} as const;
