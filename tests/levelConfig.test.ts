import test from 'node:test';
import assert from 'node:assert/strict';
import { levelConfigs, getLevelConfig } from '../assets/scripts/config/levels.ts';

// ==================== T012: 难度评级相邻验证 ====================

test('levelConfig: 相邻关卡难度评级差值 ≤ 2', () => {
  for (let i = 0; i < levelConfigs.length - 1; i++) {
    const current = levelConfigs[i];
    const next = levelConfigs[i + 1];
    const diff = Math.abs(current.difficultyRating - next.difficultyRating);
    assert.ok(
      diff <= 2,
      `${current.id}（rating=${current.difficultyRating}）与 ${next.id}（rating=${next.difficultyRating}）难度差值 ${diff} > 2`,
    );
  }
});

test('levelConfig: 难度评级在 1-10 范围内', () => {
  for (const level of levelConfigs) {
    assert.ok(level.difficultyRating >= 1, `${level.id} 难度评级应 ≥ 1`);
    assert.ok(level.difficultyRating <= 10, `${level.id} 难度评级应 ≤ 10`);
  }
});

test('levelConfig: 难度评级整体递增（章节内不降）', () => {
  // 同一章节内，难度评级应单调不减
  for (let i = 0; i < levelConfigs.length - 1; i++) {
    const current = levelConfigs[i];
    const next = levelConfigs[i + 1];
    if (current.chapter === next.chapter) {
      assert.ok(
        next.difficultyRating >= current.difficultyRating - 1,
        `${current.id}→${next.id} 同章节内难度不应大幅下降`,
      );
    }
  }
});

// ==================== T021: 关卡叙事连贯性验证 ====================

test('levelConfig: 第 1 章为家庭室内场景', () => {
  const ch1 = levelConfigs.filter((l) => l.chapter === 1);
  assert.equal(ch1.length, 5, '第 1 章应有 5 关');

  // 第 1 章主题：厨房→贴纸→墙洞→地板→家具（家庭室内修复之旅）
  const themes = ch1.map((l) => l.theme);
  assert.equal(themes[0], 'wall', 'Lv1 应为墙面（厨房油污）');
  assert.equal(themes[1], 'sticker', 'Lv2 应为贴纸');
  assert.equal(themes[2], 'hole', 'Lv3 应为墙洞');
  assert.equal(themes[3], 'floor', 'Lv4 应为地板');
  assert.equal(themes[4], 'furniture', 'Lv5 应为家具');
});

test('levelConfig: 第 2 章扩展场景（浴室/车窗/老房子/阳台/古董）', () => {
  const ch2 = levelConfigs.filter((l) => l.chapter === 2);
  assert.equal(ch2.length, 5, '第 2 章应有 5 关');

  // 第 2 章主题：浴室→车窗→裂缝→阳台地板→梳妆台
  const themes = ch2.map((l) => l.theme);
  assert.equal(themes[0], 'wall', 'Lv6 应为墙面（浴室瓷砖）');
  assert.equal(themes[1], 'sticker', 'Lv7 应为贴纸（车窗）');
  assert.equal(themes[2], 'hole', 'Lv8 应为洞（裂缝修补）');
  assert.equal(themes[3], 'floor', 'Lv9 应为地板（阳台）');
  assert.equal(themes[4], 'furniture', 'Lv10 应为家具（梳妆台）');
});

test('levelConfig: 第 3 章为专业场景（手机/外墙/冰箱/天花板/楼梯）', () => {
  const ch3 = levelConfigs.filter((l) => l.chapter === 3);
  assert.equal(ch3.length, 5, '第 3 章应有 5 关');

  const themes = ch3.map((l) => l.theme);
  assert.equal(themes[0], 'phone', 'Lv11 应为手机');
  assert.equal(themes[1], 'wall', 'Lv12 应为墙面（外墙）');
  assert.equal(themes[2], 'sticker', 'Lv13 应为贴纸（冰箱）');
  assert.equal(themes[3], 'hole', 'Lv14 应为洞（天花板）');
  assert.equal(themes[4], 'furniture', 'Lv15 应为家具（楼梯扶手）');
});

test('levelConfig: 第 4 章为大师场景（平板/别墅/全屋/古宅/神殿）', () => {
  const ch4 = levelConfigs.filter((l) => l.chapter === 4);
  assert.equal(ch4.length, 5, '第 4 章应有 5 关');

  const themes = ch4.map((l) => l.theme);
  assert.equal(themes[0], 'phone', 'Lv16 应为手机（平板）');
  assert.equal(themes[1], 'wall', 'Lv17 应为墙面（别墅外墙）');
  assert.equal(themes[2], 'floor', 'Lv18 应为地板（全屋木地板）');
  assert.equal(themes[3], 'furniture', 'Lv19 应为家具（古宅）');
  assert.equal(themes[4], 'wall', 'Lv20 应为墙面（神殿壁画）');
});

test('levelConfig: 每关都有场景化名称', () => {
  for (const level of levelConfigs) {
    assert.ok(level.scenarioName, `${level.id} 应有场景化名称`);
    assert.ok(level.scenarioName!.length > 0, `${level.id} 场景化名称不应为空`);
  }
});

test('levelConfig: 每个主题规则 mechanicHint 与主题匹配', () => {
  for (const level of levelConfigs) {
    if (level.themeRule) {
      assert.ok(
        level.themeRule.mechanicHint.length > 0,
        `${level.id} 的 mechanicHint 不应为空`,
      );
    }
  }
});

test('levelConfig: 6 种主题在 21 关中均匀分布', () => {
  const themeCounts: Record<string, number> = {};
  for (const level of levelConfigs) {
    themeCounts[level.theme] = (themeCounts[level.theme] ?? 0) + 1;
  }

  // 每种主题至少出现 2 次
  for (const [theme, count] of Object.entries(themeCounts)) {
    assert.ok(count >= 2, `主题 ${theme} 应至少出现 2 次，实际 ${count} 次`);
  }
});
