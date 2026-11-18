import { emptyProgress } from '../domain/progress.ts';
import type { ProgressData } from '../domain/types.ts';

const CURRENT_VERSION = 3;

export interface KeyValueStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

export function migrateProgress(raw: any): ProgressData {
  if (!raw) return { ...emptyProgress };

  const version = raw.version ?? 1;
  const data = { ...raw };

  if (version < 2) {
    data.collectionCards = data.collectionCards ?? [];
    data.version = 2;
  }

  if (version < 3) {
    data.seenBeatIds = data.seenBeatIds ?? [];
    data.companionProgress = data.companionProgress ?? {};
    data.dailyCommissions = data.dailyCommissions ?? [];
    data.version = 3;
  }

  return { ...emptyProgress, ...data } as ProgressData;
}

export interface ProgressStoreOptions {
  /** 防抖落盘延迟（ms）。0 = 同步写（默认，测试友好）；生产建议 1000-2000 */
  readonly debounceMs?: number;
  /** 可注入定时器（测试用；默认 setTimeout/clearTimeout） */
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
}

export class ProgressStore {
  private readonly storage: KeyValueStorage;
  private readonly key: string;
  private readonly debounceMs: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private pending: ProgressData | null = null;
  private timerHandle: unknown = null;

  constructor(storage: KeyValueStorage, key = 'repair-master.progress.v1', options: ProgressStoreOptions = {}) {
    this.storage = storage;
    this.key = key;
    this.debounceMs = options.debounceMs ?? 0;
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  }

  load(): ProgressData {
    // 防抖期间读取：优先返回未落盘的最新状态（读己之写）
    if (this.pending) return { ...this.pending };

    const raw = this.storage.getItem(this.key);
    if (!raw) return { ...emptyProgress };

    try {
      const parsed = JSON.parse(raw);
      return migrateProgress(parsed);
    } catch {
      // On parse error, return empty progress to prevent data corruption
      return { ...emptyProgress };
    }
  }

  save(progress: ProgressData): void {
    this.pending = progress;
    if (this.debounceMs <= 0) {
      this.writePending();
      return;
    }
    if (this.timerHandle !== null) {
      this.clearTimer(this.timerHandle);
    }
    this.timerHandle = this.setTimer(() => {
      this.timerHandle = null;
      this.writePending();
    }, this.debounceMs);
  }

  /** 立即落盘（切后台/退出前必须调用，防丢档）。 */
  flush(): void {
    if (this.timerHandle !== null) {
      this.clearTimer(this.timerHandle);
      this.timerHandle = null;
    }
    this.writePending();
  }

  /** 是否有未落盘的进度。 */
  hasPending(): boolean {
    return this.pending !== null;
  }

  private writePending(): void {
    if (!this.pending) return;
    this.storage.setItem(this.key, JSON.stringify(this.pending));
    this.pending = null;
  }
}

export class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}