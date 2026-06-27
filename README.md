# 万能修复大师

Cocos Creator 3.8 LTS + TypeScript 微信小游戏工程骨架。

当前实现聚焦首发商业完整版的核心可验证部分：

- 20 个关卡配置，覆盖墙面、贴纸、补洞、地板、家具、手机等修复主题。
- 刮除覆盖率计算、关卡运行器、星级评分和收集解锁。
- 本地存档抽象、微信平台桥接、分享和震动接口。
- 广告模块预埋，默认关闭，避免首发阶段影响留存验证。
- AI 素材命名、尺寸、压缩和审核规范。

## 本地验证

```bash
npm test
```

测试使用 Node 22 内置 TypeScript 类型擦除能力，不依赖外部 npm 包。

## Cocos 接入

在 Cocos Creator 3.8 中打开项目后，将 `assets/scripts/cocos/RepairGameRoot.ts` 挂到主场景根节点。编辑器内需要按 `docs/asset-pipeline.md` 的规范补齐真实图片、音效和分享卡片资源。
