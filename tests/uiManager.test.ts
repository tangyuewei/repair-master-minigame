import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// 必须在导入依赖 cc 的模块之前注册解析钩子（静态 import 会被提前链接，故用动态 import）。
const shimUrl = new URL('./helpers/cc-shim.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cc') return { url: shimUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const { UIManager } = await import('../assets/scripts/core/UIManager.ts');
const { Node } = await import('cc') as typeof import('cc');

/**
 * 编排层回归测试 —— 锁定"页面错乱"三条根因的修复契约：
 *   1. activateNow / hideAll 必须复位 scale/position（否则缩小变形残留）
 *   2. show 期间收到新切换必须 finalize 上一过场再切（否则静默吞切换→叠加穿透）
 *   3. show 只做位移过场，禁止 scale 过场（FIXED_WIDTH 下带动子节点错位）
 */

function makeManager() {
  const ui = new UIManager(0.3);
  const nodes: Record<string, InstanceType<typeof Node>> = {};
  for (const name of ['menu', 'play', 'result', 'pause', 'settings']) {
    nodes[name] = new Node(name);
    ui.registerView(name, nodes[name]);
  }
  return { ui, nodes };
}

test('activateNow: 复位残留的 scale 与 position', () => {
  const { ui, nodes } = makeManager();
  nodes.menu.setScale(0.95, 0.95, 1);
  nodes.menu.setPosition(0, -30, 0);
  nodes.menu.active = false;

  ui.activateNow('menu');

  assert.equal(nodes.menu.active, true, '目标视图被激活');
  assert.equal(nodes.menu.getScale().x, 1, 'scale 复位为 1');
  assert.equal(nodes.menu.getScale().y, 1, 'scale 复位为 1');
  assert.equal(nodes.menu.getPosition().x, 0, 'position 复位为 0');
  assert.equal(nodes.menu.getPosition().y, 0, 'position 复位为 0');
  assert.equal(ui.getCurrentName(), 'menu', 'currentName 同步更新');
});

test('hideAll: 复位所有视图 transform 并清空过场状态', () => {
  const { ui, nodes } = makeManager();
  ui.show('menu', 0.3);
  nodes.menu.setScale(0.95, 0.95, 1);
  nodes.menu.setPosition(0, -30, 0);

  ui.hideAll();

  assert.equal(ui.getCurrentName(), null, 'currentName 清空');
  assert.equal(ui.isTransitioning(), false, '过场标记清零');
  for (const name of Object.keys(nodes)) {
    const n = nodes[name] as any;
    assert.equal(n.active, false, `${name} 被隐藏`);
    assert.equal(n.getScale().x, 1, `${name} scale 复位`);
    assert.equal(n.getPosition().y, 0, `${name} position 复位`);
  }
});

test('show: 只做位移过场，不使用 scale（防止子节点错位）', () => {
  const { ui, nodes } = makeManager();
  ui.show('menu', 0.3);

  const menu = nodes.menu as any;
  const scaleActions = menu.__tweens.flatMap((tw: any) =>
    tw.actions.filter((a: any) => a.props && a.props.scale !== undefined),
  );
  assert.equal(scaleActions.length, 0, 'show 不得对视图根节点做 scale 过场');
  for (const tw of menu.__tweens as any[]) tw.finish();
  assert.equal(menu.getPosition().y, 0, '过场结束后 position 复位');
  assert.equal(ui.isTransitioning(), false, '过场结束后解除标记');
});

test('show: 过场中收到新切换不会被静默吞掉（修复叠加穿透）', () => {
  const { ui, nodes } = makeManager();
  ui.show('menu', 0.3);
  assert.equal(ui.isTransitioning(), true);

  ui.show('play', 0.3);

  assert.equal(ui.getCurrentName(), 'play', '新切换生效，currentName 更新为 play');
  assert.equal(nodes.play.active, true, 'play 被激活');
  assert.equal(nodes.menu.active, false, 'menu 被隐藏，不再叠加');
});

test('setCurrent: 仅同步 currentName，不改节点 active（浮层退出用）', () => {
  const { ui, nodes } = makeManager();
  ui.activateNow('pause');
  assert.equal(ui.getCurrentName(), 'pause');

  ui.setCurrent('play');

  assert.equal(ui.getCurrentName(), 'play', 'currentName 纠正为 play');
  assert.equal(nodes.pause.active, true, 'pause 节点 active 不被 setCurrent 改动');
  assert.equal(nodes.play.active, false, 'play 节点不被 setCurrent 激活');
});

test('show: 同名且已激活时忽略，防止无谓重建', () => {
  const { ui, nodes } = makeManager();
  ui.activateNow('menu');
  const tweensBefore = (nodes.menu as any).__tweens.length;

  ui.show('menu', 0.3);

  assert.equal((nodes.menu as any).__tweens.length, tweensBefore, '同名已激活不重复起 tween');
});
