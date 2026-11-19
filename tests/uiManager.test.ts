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

/**
 * 弹窗层回归测试 —— 锁定"弹窗叠加穿透"修复契约（§5.2）：
 *   1. retirePopup 必须先 active=false 再 off/stop/destroy（destroy 延迟到帧末，节点仍渲染）
 *   2. replacePopup 先 build 新节点再同步 retire 旧弹窗，中间无空窗/双遮罩
 *   3. clearPopups 当帧立即隐藏全部弹窗且幂等
 */

test('retirePopup: active=false 先于 off/destroy，且重复关闭幂等', () => {
  const ui = new UIManager(0.3);
  const popup = new Node('Popup') as any;
  const seq: string[] = [];
  popup.off = () => seq.push(`off:${popup.active}`);
  const origDestroy = popup.destroy.bind(popup);
  popup.destroy = () => { seq.push(`destroy:${popup.active}`); origDestroy(); };

  ui.pushPopup(popup);
  ui.popPopup(popup);

  assert.equal(popup.active, false, '当帧立即隐藏（destroy 做不到）');
  assert.equal(popup.isValid, false, '仍走引擎帧末 destroy');
  const offs = seq.filter(s => s.startsWith('off:'));
  assert.ok(offs.length >= 4, `递归 off 四种触摸事件（实际 ${offs.length} 次）`);
  for (const s of seq) assert.ok(s.endsWith(':false'), `${s} 发生时节点已不可见`);
  assert.ok(seq[seq.length - 1].startsWith('destroy:'), 'destroy 是最后一步');

  const destroyCount = seq.filter(s => s.startsWith('destroy:')).length;
  ui.popPopup(popup); // 重复关闭（节点已不在栈中）
  assert.equal(seq.filter(s => s.startsWith('destroy:')).length, destroyCount, 'WeakSet 幂等：不重复 retire');
  assert.equal(ui.hasPopup(), false, '栈已清空');
});

test('replacePopup: 先完整 build 新节点，再同步 retire 旧弹窗并压栈', () => {
  const ui = new UIManager(0.3);
  const oldPopup = new Node('OldPopup') as any;
  let oldOffCount = 0;
  oldPopup.off = () => { oldOffCount++; };
  ui.pushPopup(oldPopup);

  let buildSawOld = false;
  const next = ui.replacePopup(() => {
    buildSawOld = ui.hasPopup(); // build 阶段旧弹窗仍在栈（先 build 后 clear）
    const n = new Node('NextPopup');
    n.active = false; // 模拟调用方构建时保持非激活，replacePopup 内部负责激活
    return n;
  });

  assert.equal(buildSawOld, true, 'build 时旧弹窗尚未 retire（先 build 后 clear）');
  assert.equal(oldPopup.active, false, '旧弹窗当帧隐藏');
  assert.equal(oldPopup.isValid, false, '旧弹窗已 destroy');
  assert.ok(oldOffCount >= 4, '旧弹窗触摸监听被递归 off');
  assert.equal(next.active, true, 'replacePopup 激活新节点');
  assert.equal(ui.topPopup(), next, '新节点成为栈顶');
  assert.equal(ui.hasPopup(), true, '栈内仅新弹窗');
});

test('clearPopups: 全部立即隐藏、出栈，hasPopup=false 且幂等', () => {
  const ui = new UIManager(0.3);
  const a = new Node('A');
  const b = new Node('B');
  ui.pushPopup(a, false);
  ui.pushPopup(b, false);
  assert.equal(ui.hasPopup(), true);

  ui.clearPopups();

  for (const n of [a, b]) {
    assert.equal(n.active, false, `${n.name} 当帧隐藏`);
    assert.equal(n.isValid, false, `${n.name} 已 destroy`);
  }
  assert.equal(ui.topPopup(), null, '栈顶清空');
  assert.equal(ui.hasPopup(), false, '无残留弹窗');
  ui.clearPopups(); // 二次清空幂等
  assert.equal(ui.hasPopup(), false);
});
