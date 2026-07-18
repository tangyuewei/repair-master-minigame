/**
 * 商店配置 — 可购买物品定义
 *
 * 纯数据，零逻辑依赖。
 */

export type ShopItemType = 'toolSkin' | 'extraUndo' | 'extraTime' | 'comboProtect';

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
}

/** 商店物品列表 */
export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: 'extra_undo',
    type: 'extraUndo',
    displayName: '额外撤销',
    description: '本关 +1 撤销次数',
    cost: 100,
    consumable: true,
    icon: '↩️',
  },
  {
    id: 'extra_time',
    type: 'extraTime',
    displayName: '时间延长',
    description: '本关 +10 秒',
    cost: 80,
    consumable: true,
    icon: '⏱',
  },
  {
    id: 'combo_shield',
    type: 'comboProtect',
    displayName: '连击保护',
    description: '连击断裂时保留 50% 连击数',
    cost: 150,
    consumable: true,
    icon: '🛡️',
  },
] as const;

/** 根据 ID 查找商店物品 */
export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}
