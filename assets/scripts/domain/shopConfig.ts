/**
 * 商店配置 — 可购买物品定义（优化版）
 *
 * 纯数据，零逻辑依赖。
 */

export type ShopItemType = 'toolSkin' | 'extraUndo' | 'extraTime' | 'comboProtect' | 'permanent' | 'bundle' | 'special';

export interface ShopItem {
  readonly id: string;
  readonly type: ShopItemType;
  readonly displayName: string;
  readonly description: string;
  readonly cost: number;
  /** 是否为一次性消耗品 */
  readonly consumable: boolean;
  /** 图标 emoji */
  readonly icon: string;
  /** 是否为推荐购买 */
  readonly recommended?: boolean;
}

/** 商店物品列表 - 优化版 */
export const SHOP_ITEMS: readonly ShopItem[] = [
  // ── 消耗道具（关卡内使用）──
  {
    id: 'extra_undo',
    type: 'extraUndo',
    displayName: '时光倒流',
    description: '本关 +3 撤销次数，从错误中恢复',
    cost: 80,
    consumable: true,
    icon: '⏪',
    recommended: true,
  },
  {
    id: 'extra_time',
    type: 'extraTime',
    displayName: '时间宝石',
    description: '本关 +30 秒，从容不迫',
    cost: 100,
    consumable: true,
    icon: '💎',
  },
  {
    id: 'combo_shield',
    type: 'comboProtect',
    displayName: '连击护盾',
    description: '断裂时保留 70% 连击数，维持高分',
    cost: 120,
    consumable: true,
    icon: '🛡️',
  },
  {
    id: 'combo_boost',
    type: 'comboProtect',
    displayName: '连击狂热',
    description: '本关连击获得 2x 奖励加成',
    cost: 150,
    consumable: true,
    icon: '🔥',
  },
  // ── 永久升级（持久效果）──
  {
    id: 'permanent_undo',
    type: 'permanent',
    displayName: '永久记忆',
    description: '每关 +2 撤销次数（永久）',
    cost: 500,
    consumable: false,
    icon: '🧠',
    recommended: true,
  },
  {
    id: 'permanent_time',
    type: 'permanent',
    displayName: '时间扭曲',
    description: '每关 +15 秒时间（永久）',
    cost: 400,
    consumable: false,
    icon: '⏳',
  },
  {
    id: 'permanent_combo',
    type: 'permanent',
    displayName: '连击大师',
    description: '连击窗口延长 50%（永久）',
    cost: 600,
    consumable: false,
    icon: '⚡',
  },
  // ── 礼包（组合）──
  {
    id: 'starter_bundle',
    type: 'bundle',
    displayName: '新手礼包',
    description: '3x 撤销 + 3x 时间 + 3x 护盾',
    cost: 300,
    consumable: true,
    icon: '🎁',
    recommended: true,
  },
  {
    id: 'mastery_bundle',
    type: 'bundle',
    displayName: '精通礼包',
    description: '5x 狂热 + 5x 护盾 + 200 金币',
    cost: 800,
    consumable: true,
    icon: '🏆',
  },
  // ── 特殊道具（稀有）──
  {
    id: 'scoring_boost',
    type: 'special',
    displayName: '双倍积分',
    description: '本关星级得分翻倍',
    cost: 250,
    consumable: true,
    icon: '✨',
  },
  {
    id: 'level_skip',
    type: 'special',
    displayName: '跳关卡',
    description: '跳过当前关卡（直接获得 1 星）',
    cost: 300,
    consumable: true,
    icon: '🚀',
  },
  {
    id: 'reward_multiplier',
    type: 'special',
    displayName: '赏金猎人',
    description: '本关金币奖励 x3',
    cost: 200,
    consumable: true,
    icon: '💰',
  },
] as const;