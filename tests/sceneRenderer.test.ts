import test from 'node:test';
import assert from 'node:assert/strict';
import { getSceneConfig, sceneConfigs } from '../assets/scripts/cocos/scene/sceneConfigs.ts';

test('SceneConfig: 所有 21 关都有配置', () => {
  assert.strictEqual(sceneConfigs.length, 21, '应有 21 个场景配置');
});

test('SceneConfig: 每个配置的颜色值在 0~255 范围内', () => {
  for (const config of sceneConfigs) {
    const colors = [
      config.bgColor,
      config.bgAccentColor,
      config.cleanColor,
      config.cleanLineColor,
      config.stainPalette.baseColor,
      config.stainPalette.blobColor,
      config.stainPalette.speckleColor,
    ];

    for (const color of colors) {
      assert.ok(color.r >= 0 && color.r <= 255, `${config.levelId} bgColor.r 超出范围`);
      assert.ok(color.g >= 0 && color.g <= 255, `${config.levelId} bgColor.g 超出范围`);
      assert.ok(color.b >= 0 && color.b <= 255, `${config.levelId} bgColor.b 超出范围`);
      assert.ok(color.a >= 0 && color.a <= 255, `${config.levelId} bgColor.a 超出范围`);
    }
  }
});

test('SceneConfig: 装饰元素位置在 0~1 范围内', () => {
  for (const config of sceneConfigs) {
    for (const deco of config.decorations) {
      assert.ok(deco.position.x >= 0 && deco.position.x <= 1, `${config.levelId} decoration.position.x 超出范围`);
      assert.ok(deco.position.y >= 0 && deco.position.y <= 1, `${config.levelId} decoration.position.y 超出范围`);
      assert.ok(deco.size.w >= 0 && deco.size.w <= 1, `${config.levelId} decoration.size.w 超出范围`);
      assert.ok(deco.size.h >= 0 && deco.size.h <= 1, `${config.levelId} decoration.size.h 超出范围`);
    }
  }
});

test('SceneConfig: getSceneConfig 返回正确配置', () => {
  const config = getSceneConfig('level.01');
  assert.strictEqual(config.levelId, 'level.01');
  assert.strictEqual(config.theme, 'wall');
  assert.ok(config.decorations.length >= 5, 'Lv1 应至少有 5 个装饰元素');
});

test('SceneConfig: getSceneConfig 未知 ID 抛出错误', () => {
  assert.throws(() => getSceneConfig('level.99'), /Unknown scene config/);
});
