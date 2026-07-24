import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { ToolCompanion } from '../assets/scripts/domain/companion.ts';
import type { CompanionConfig, CompanionSkillType } from '../assets/scripts/domain/companion.ts';

describe('ToolCompanion', () => {
  const config: CompanionConfig = {
    toolId: 'scraper',
    name: '小锋',
    unlockStars: 0,
    skill: { type: 'precision', params: { interval: 10 } },
    maxLevel: 10,
    expPerLevel: 100,
  };

  let companion: ToolCompanion;

  beforeEach(() => {
    companion = new ToolCompanion(config);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('starts at level 1 with 0 exp', () => {
    assert.strictEqual(companion.getLevel(), 1);
    assert.strictEqual(companion.getExp(), 0);
  });

  it('gains exp and levels up', () => {
    companion.addExp(100); // 100 exp 升一级
    assert.strictEqual(companion.getLevel(), 2);
  });

  it('level up requires increasing exp', () => {
    companion.addExp(100); // Lv1 -> Lv2
    assert.strictEqual(companion.getLevel(), 2);
    companion.addExp(200); // Lv2 -> Lv3 需要更多经验
    assert.strictEqual(companion.getLevel(), 3);
  });

  it('precision skill triggers every N strokes', () => {
    for (let i = 0; i < 9; i++) companion.recordStroke(true);
    assert.strictEqual(companion.checkSkillTrigger(), false);
    companion.recordStroke(true); // 第 10 次
    assert.strictEqual(companion.checkSkillTrigger(), true); // 触发精准打击
    companion.recordStroke(true); // 第 11 次，计数重置
    assert.strictEqual(companion.checkSkillTrigger(), false);
  });

  it('precision skill only triggers on hitTarget strokes', () => {
    for (let i = 0; i < 15; i++) companion.recordStroke(false); // 没命中目标
    assert.strictEqual(companion.checkSkillTrigger(), false);
    for (let i = 0; i < 9; i++) companion.recordStroke(true);
    companion.recordStroke(true); // 第 10 次命中
    assert.strictEqual(companion.checkSkillTrigger(), true);
  });

  it('favorability increases daily', () => {
    companion.addDailyFavorability();
    assert.strictEqual(companion.getFavorability(), 1);
    // Manually set to 99 with empty date to allow another increment
    const progress = companion.getProgress();
    companion.setProgress({ ...progress, favorability: 99, lastFavorabilityDate: '' });
    companion.addDailyFavorability();
    assert.strictEqual(companion.getFavorability(), 100);
    assert.strictEqual(companion.canUnlockExclusiveSkin(), true);
  });

  it('favorability only increases once per day', () => {
    companion.addDailyFavorability();
    const before = companion.getFavorability();
    companion.addDailyFavorability(); // 同一天再次调用
    assert.strictEqual(companion.getFavorability(), before); // 不变
  });

  it('spread skill triggers at combo threshold', () => {
    const spreadConfig: CompanionConfig = {
      toolId: 'sponge',
      name: '泡泡',
      unlockStars: 12,
      skill: { type: 'spread', params: { comboThreshold: 5, spreadBonus: 1.3 } },
      maxLevel: 10,
      expPerLevel: 200,
    };
    const spreadCompanion = new ToolCompanion(spreadConfig);
    assert.strictEqual(spreadCompanion.checkSpreadTrigger(4), false);
    assert.strictEqual(spreadCompanion.checkSpreadTrigger(5), true);
    assert.strictEqual(spreadCompanion.getSpreadBonus(), 1.3);
  });

  it('buffer skill returns true for consumeBufferCharge', () => {
    const bufferConfig: CompanionConfig = {
      toolId: 'brush',
      name: '阿毛',
      unlockStars: 5,
      skill: { type: 'buffer', params: { chargesPerGame: 3 } },
      maxLevel: 10,
      expPerLevel: 150,
    };
    const bufferCompanion = new ToolCompanion(bufferConfig);
    assert.strictEqual(bufferCompanion.consumeBufferCharge(), true);
  });

  it('steamroll skill returns canUseSteamroll and clearPercent', () => {
    const steamrollConfig: CompanionConfig = {
      toolId: 'roller',
      name: '滚滚',
      unlockStars: 20,
      skill: { type: 'steamroll', params: { cooldownSeconds: 60, clearPercent: 0.15 } },
      maxLevel: 10,
      expPerLevel: 300,
    };
    const steamrollCompanion = new ToolCompanion(steamrollConfig);
    assert.strictEqual(steamrollCompanion.canUseSteamroll(), true);
    assert.strictEqual(steamrollCompanion.getSteamrollClearPercent(), 0.15);
  });

  it('setProgress restores state', () => {
    companion.addExp(100);
    companion.addDailyFavorability();
    const progress = companion.getProgress();

    const newCompanion = new ToolCompanion(config);
    newCompanion.setProgress(progress);
    assert.strictEqual(newCompanion.getLevel(), 2);
    assert.strictEqual(newCompanion.getFavorability(), 1);
  });

  it('getConfig returns original config', () => {
    const c = companion.getConfig();
    assert.strictEqual(c.toolId, 'scraper');
    assert.strictEqual(c.name, '小锋');
    assert.strictEqual(c.skill.type, 'precision');
  });
});