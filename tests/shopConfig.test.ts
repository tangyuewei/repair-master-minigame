import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SHOP_ITEMS, type ShopItemType } from '../assets/scripts/domain/shopConfig.ts';

/**
 * 商店分页映射的一致性守卫。
 *
 * 商店弹窗（ModalHost.SHOP_PAGE_DEFS / SHOP_ICON）假定：
 * - 商品 type 只落在 5 个已知分组：extraUndo/extraTime/comboProtect/permanent/bundle/special
 *   （其中 extraUndo/extraTime/comboProtect 合并为"消耗道具"页）
 * - 每件商品都有稳定 id，供 id→矢量图标映射使用
 *
 * 若未来新增商品或新 type，本测试会失败，提醒同步更新 ModalHost 的分页与图标映射，
 * 避免"数据增长超出展示假设"导致漏显（这正是商店溢出错乱的根因类型）。
 */
describe('SHOP_ITEMS 分页契约', () => {
  const KNOWN_TYPES: readonly ShopItemType[] = [
    'extraUndo', 'extraTime', 'comboProtect', 'permanent', 'bundle', 'special',
  ];

  it('所有商品的 type 都在分页映射覆盖范围内', () => {
    for (const item of SHOP_ITEMS) {
      assert.ok(
        KNOWN_TYPES.includes(item.type),
        `商品 ${item.id} 的 type=${item.type} 未被 SHOP_PAGE_DEFS 任何页覆盖，需同步分页映射`,
      );
    }
  });

  it('商品 id 唯一（id→图标映射的前提）', () => {
    const ids = SHOP_ITEMS.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, '存在重复商品 id，会导致图标映射冲突');
  });

  it('每件商品都有非空 id / displayName / description / cost', () => {
    for (const item of SHOP_ITEMS) {
      assert.ok(item.id, '商品缺少 id');
      assert.ok(item.displayName, `商品 ${item.id} 缺少 displayName`);
      assert.ok(item.description, `商品 ${item.id} 缺少 description`);
      assert.ok(item.cost > 0, `商品 ${item.id} 价格必须 > 0`);
    }
  });

  it('商品分类分组覆盖全部商品（图标 Tab 切换 + 滚动列表，无槽位上限）', () => {
    // 按 ModalHost.SHOP_PAGE_DEFS 的分组口径统计每类项数。
    // 新版商店改图标 Tab 切换 + ScrollList 滚动，单类商品数不再受固定槽位限制；
    // 超出可视区时由 ScrollList 显示滚动条，因此这里只校验分组完整性。
    const groups: Record<string, number> = {
      消耗道具: 0, // extraUndo / extraTime / comboProtect
      永久升级: 0, // permanent
      礼包: 0,     // bundle
      特殊道具: 0, // special
    };
    for (const item of SHOP_ITEMS) {
      if (item.type === 'extraUndo' || item.type === 'extraTime' || item.type === 'comboProtect') groups.消耗道具++;
      else if (item.type === 'permanent') groups.永久升级++;
      else if (item.type === 'bundle') groups.礼包++;
      else if (item.type === 'special') groups.特殊道具++;
    }
    assert.equal(Object.values(groups).reduce((a, b) => a + b, 0), SHOP_ITEMS.length, '分类分组未覆盖全部商品');
    for (const [category, count] of Object.entries(groups)) {
      assert.ok(count > 0, `分类「${category}」没有任何商品，图标 Tab 会显示空列表`);
    }
  });
});
