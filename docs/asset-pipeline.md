# AI 素材管线规范

## 目录和命名

每个关卡固定四类素材：

- `assets/textures/levels/level.xx/before.png`：修复前底图，1024x1024。
- `assets/textures/levels/level.xx/mask.png`：可清理污渍遮罩，1024x1024，透明通道必须准确。
- `assets/textures/levels/level.xx/after.png`：修复后成品图，1024x1024。
- `assets/textures/share/level.xx.png`：微信分享卡片，500x400。

工具与音效：

- `assets/textures/tools/<tool-id>.png`：工具皮肤，512x512，透明背景。
- `assets/audio/tools/<tool-id>.mp3`：单次操作音效，建议 0.2-0.8 秒。

## AI 生成要求

- 同一章节使用同一提示词风格、光照和视角。
- 修复前与修复后必须构图一致，只改变破损、污渍、贴纸和修复结果。
- 遮罩图由修复前后差异人工校正，不直接使用 AI 输出。
- 避免品牌 Logo、人物肖像、医疗伤口、恐怖和明显侵权元素。

## 导入检查

- PNG 使用 8-bit RGBA，长宽固定为 2 的幂。
- 单张图片压缩后建议小于 350 KB。
- 分享卡片必须包含修复前后对比，但不写诱导分享文案。
- 每 5 关作为一个资源分包，首包只放第 1 章和通用工具。
