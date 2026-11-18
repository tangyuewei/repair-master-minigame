#!/usr/bin/env node
/**
 * E2E 冒烟脚本（P2-5）—— Playwright 驱动浏览器构建。
 *
 * 前置条件：
 *   1. Cocos Creator 构建浏览器版本到 build/web-mobile/（本工程无 CLI 构建，需编辑器一键构建）
 *   2. npm i -D playwright && npx playwright install chromium
 *   3. node scripts/e2e-smoke.mjs [baseUrl]
 *
 * 默认 baseUrl = http://127.0.0.1:8080 （对 build/web-mobile 起任意静态服务）。
 *
 * 说明：本游戏 UI 全部为 Canvas 程序化绘制，无 DOM 选择器。
 * 冒烟采用「画布坐标点击 + 控制台错误断言 + 截图留档」策略，
 * 坐标基于 720×1280 设计分辨率（FIXED_WIDTH 适配，点击按画布实际尺寸等比换算）。
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:8080';
const outDir = 'outputs/e2e-smoke';

/** 设计坐标 → 画布实际坐标（FIXED_WIDTH：宽等比，点击区域取画布中线） */
function designToPage(designX, designY, canvasBox) {
  const scale = canvasBox.width / 720;
  return {
    x: canvasBox.x + canvasBox.width / 2 + (designX - 360) * scale,
    y: canvasBox.y + (1280 / 2 - designY) * scale, // 设计坐标 y 向上，页面 y 向下
  };
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 400, height: 720 } });

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  console.log(`[e2e] 加载 ${baseUrl}`);
  await page.goto(baseUrl, { waitUntil: 'networkidle' });

  // 1. 画布存在
  const canvas = await page.waitForSelector('canvas', { timeout: 15000 });
  if (!canvas) throw new Error('未找到 canvas —— 游戏未启动');
  await page.waitForTimeout(4000); // 等 Boot + Loading 完成进菜单

  const box = await canvas.boundingBox();
  await page.screenshot({ path: `${outDir}/01-menu.png` });
  console.log('[e2e] 菜单截图 → 01-menu.png');

  // 2. 点击 Lv1 卡片（设计坐标约 (180, 100) 附近——以实际布局为准）
  const lv1 = designToPage(180, 100, box);
  await page.mouse.click(lv1.x, lv1.y);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${outDir}/02-after-level-click.png` });

  // 3. 画布中部刮除（模拟 3 次拖动）
  const c = designToPage(360, 500, box);
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(c.x - 60, c.y + i * 10);
    await page.mouse.down();
    await page.mouse.move(c.x + 60, c.y + i * 10, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: `${outDir}/03-scratch.png` });
  console.log('[e2e] 刮除截图 → 03-scratch.png');

  // 4. 控制台错误断言（允许 Cocos 运行时的非致命 warning，只拦截 error）
  const fatal = consoleErrors.filter((e) => !/favicon|Download the React DevTools/i.test(e));
  if (fatal.length > 0) {
    console.error('[e2e] 控制台错误：');
    for (const e of fatal) console.error('  -', e);
    throw new Error(`发现 ${fatal.length} 个控制台错误`);
  }

  await browser.close();
  console.log('[e2e] 冒烟通过：页面加载、菜单交互、刮除路径均无致命错误');
}

main().catch((err) => {
  console.error('[e2e] 冒烟失败：', err.message);
  process.exit(1);
});
