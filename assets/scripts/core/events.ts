import type { RepairToolType } from '../domain/types.ts';

/**
 * 游戏事件目录（P1-1）—— 所有跨模块事件的类型契约。
 * 发布方/订阅方都从此导入事件名与载荷类型，禁止裸字符串事件名。
 */
export interface GameEvents {
  /** 刮除覆盖率变化 */
  'scratch:coverage': { readonly coverage: number };
  /** 工具使用（isCorrect=是否为关卡允许工具） */
  'scratch:tool': { readonly toolType: RepairToolType; readonly isCorrect: boolean };
  /** 失误（工具用错/禁入区） */
  'scratch:mistake': { readonly zoneId?: string };
  /** 命中禁入区 */
  'scratch:zone-mistake': { readonly zoneId: string };
  /** 连击数变化（0=断连） */
  'scratch:combo': { readonly combo: number };
  /** 工具特殊能力触发（pulse/steamroll 等） */
  'scratch:ability': { readonly abilityType: string; readonly label: string; readonly x: number; readonly y: number };
  /** 脉冲充能进度 0..1 */
  'scratch:pulse-charge': { readonly charge: number };
  /** 请求屏幕震动 */
  'scratch:screen-shake': { readonly intensity: number; readonly duration: number };

  /** 分层显影阶段跃迁（0→3，撤销回退也会触发降阶） */
  'reveal:stage': { readonly stage: number; readonly coverage: number };
  /** 显影阈值向上跨越（8% 首显 / 30%·60% 记忆碎片，跳点刮除也能可靠触发） */
  'reveal:fragment': { readonly threshold: number; readonly coverage: number };

  /** 关卡结束（已算完星级与奖励） */
  'level:finish': {
    readonly levelId: string;
    readonly completed: boolean;
    readonly stars: number;
    readonly coverage: number;
  };
}

/** 事件名常量（避免手写字符串拼错） */
export const GameEvent = {
  ScratchCoverage: 'scratch:coverage',
  ScratchTool: 'scratch:tool',
  ScratchMistake: 'scratch:mistake',
  ScratchZoneMistake: 'scratch:zone-mistake',
  ScratchCombo: 'scratch:combo',
  ScratchAbility: 'scratch:ability',
  ScratchPulseCharge: 'scratch:pulse-charge',
  ScratchScreenShake: 'scratch:screen-shake',
  RevealStage: 'reveal:stage',
  RevealFragment: 'reveal:fragment',
  LevelFinish: 'level:finish',
} as const;
