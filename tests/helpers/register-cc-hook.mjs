// 在导入依赖 cc 的模块前注册解析钩子，把 'cc' 指向测试 shim。
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const shimUrl = new URL('./cc-shim.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cc') {
      return { url: shimUrl, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

// 供测试文件 import 以触发副作用
export const ccShimPath = fileURLToPath(shimUrl);
