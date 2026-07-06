# 擦除性能优化 & 禁区可视化设计

**日期**: 2026-07-06  
**状态**: 待审阅  
**目标**: 解决小程序上擦除不实时、画面抖动、禁区不可见的问题

---

## 问题背景

### 当前状况

1. **擦除不实时** — 每次擦除都全量重绘 2,916 个格子（`redrawDirtyCells()`），在小程序上严重卡顿
2. **画面抖动** — 全量重绘 + 粒子效果 + 区域覆盖层每帧重绘叠加导致渲染帧率骤降，视觉上表现为画面"抖"/"卡"
3. **禁区不可见** — 污渍覆盖整个面板，玩家看不到禁区轮廓，擦到禁区才知道
4. **效果过强** — 粒子数量多、全屏红色闪烁、快速脉动边框等效果叠加过于刺眼

### 根本原因

**性能瓶颈**：
- `ScratchBoard.redrawDirtyCells()` 每次擦除执行 `Graphics.clear()` → 遍历 54×54 = 2,916 格 → 每格 `fillColor + rect + fill`
- 一次 `onTouchMove` 事件中，`interpolatePoints` 产生最多 200 个插值点，每个点都调用一次 `redrawDirtyCells()`
- 等于一帧内可能执行 **200 次全量重绘**（200 × 2,916 = 583,200 次绘制调用）

**视觉过载**：
- 粒子系统总上限 260+ 个同时渲染（ScratchEffects: 80, ComboEffects: 60, CelebrationEffects: 100, SparkleEffects: 动态）
- 区域覆盖层 `ZoneOverlayRenderer.update()` 每帧调用 `render()`，对每个非目标区域执行 `clear()` + 虚线边框重绘 + 标签重绘
- 警告闪烁频率 20 rad/s（每秒约 3 次），加上全屏红色覆盖层 `Color(255, 50, 50, 120)`

---

## 设计方案

### 1. Canvas 纹理擦除（解决擦除不实时）

**核心思路**：用离屏 Canvas 渲染污渍层，擦除 = 在 Canvas 上用 `destination-out` 混合模式擦除像素。

**具体改动**：

1. **初始化**：
   - 创建离屏 Canvas，尺寸固定 512×512（平衡性能和视觉质量）
   - 初始化时绘制所有污渍（调用 `StainGenerator.generateStainGrid()`，但跳过禁区格子）
   - 将 Canvas 作为纹理贴到 `Sprite` 上（替换当前的 `Graphics` 逐格绘制）
   - **坐标映射**：触摸归一化坐标 (0~1) → Canvas 像素坐标 = `normalizedCoord * 512`

2. **擦除逻辑**：
   - `processScratch()` 中，将归一化坐标转换为 Canvas 像素坐标
   - 在离屏 Canvas 上，用圆形 `destination-out` 混合模式直接在像素层"挖洞"
   - 圆形半径 = 工具半径（归一化） × 512
   - 擦除后立即调用 `texture.uploadData()` 更新 GPU 纹理

3. **性能优化**：
   - 一次 `onTouchMove` 中的多个插值点，合并为一次 Canvas 操作（先在 Canvas 上画完所有擦除圆，再统一上传纹理）
   - 每帧最多执行 1 次纹理上传

**优点**：
- 真正的像素级实时擦除，性能最优
- 天然支持任意形状的擦除（圆形、椭圆等）
- 从 O(2916) 降到 O(受影响格子数)，通常 10-50 格

**缺点**：
- 改动较大，需要重写 `ScratchBoard` 的渲染逻辑
- 离屏 Canvas 在小程序上有内存开销（512×512 RGBA = 1MB，可接受）

**兼容性**：
- Cocos Creator 3.8 支持 `gfx.Texture2D` + Canvas API
- 微信小游戏原生支持 Canvas 2D API

### 2. 禁区可视化（解决禁区不可见）

**核心思路**：污渍仅覆盖 `target` 区域，`forbidden`/`sensitive`/`preserve` 区域从一开始就是干净的。

**具体改动**：

1. **污渍生成**：
   - `StainGenerator.generateStainGrid()` 增加禁区过滤
   - 对每个 dirty 格，检查是否落在任何非 `target` 区域内
   - 如果在禁区内 → 该格 `visualGrid[idx] = 0`（不生成污渍）
   - 预计算一个 `forbiddenMask: Uint8Array`，避免每帧重复计算

2. **区域覆盖层简化**：
   - 移除脉动动画（`pulsePhase` 逻辑删除）
   - 改为固定 alpha 0.3 的淡色边框
   - 移除警告闪烁效果（`drawWarningEffect` 删除）
   - 只在禁区中心保留小图标（X / ! / 锁）

3. **视觉效果**：
   - 玩家一开始就能看到哪些区域是干净的（禁区），哪些区域有污渍（可擦）
   - 禁区边框保留但降低存在感（固定 alpha 0.3，不脉动）

### 3. 错误反馈简化（解决效果过强）

**核心思路**：移除全屏红色闪烁和快速脉动，改为简洁的边框反馈。

**具体改动**：

1. **移除全屏红色闪烁**：
   - 删除 `GameApp.showZoneErrorFlash()` 中的全屏覆盖层
   - 不再创建 `Color(255, 50, 50, 120)` 的全屏节点

2. **简化禁区错误反馈**：
   - 禁区边框短暂变亮（alpha 0.3 → 0.8，200ms 后恢复）
   - 轻微震动（保持当前的 80ms）
   - 浮动警告文字保留但降低透明度（alpha 从 255 → 180）

3. **粒子效果削减**：
   - ScratchEffects: 80 → 40，每次发射 4-6 → 2-3
   - ComboEffects: 60 → 30，里程碑粒子数减半
   - CelebrationEffects: 100 → 60，烟花 5→3，落星 15→8
   - SparkleEffects: 数量减半
   - ToolTrail: 20 点 → 12 点，拖尾长度缩短

### 4. 区域覆盖层性能优化

**核心思路**：从每帧重绘改为按需重绘。

**具体改动**：

1. **删除每帧重绘**：
   - `ZoneOverlayRenderer.update()` 不再每帧调用 `render()`
   - 移除 `pulsePhase` 脉动动画逻辑

2. **按需重绘**：
   - 只在 `zones` 数据变化时重绘（关卡初始化、阶段切换）
   - 错误反馈改为简单的 alpha 变化（用定时器，不用每帧重绘）

3. **性能影响**：
   - 从每帧 N 次 `clear() + 绘制` 降到整个关卡生命周期内仅绘制 1-2 次

---

## 架构变更

### 修改的文件

1. **`ScratchBoard.ts`**：
   - 移除 `dirtRenderGfx: Graphics` 逐格绘制逻辑
   - 新增离屏 Canvas 渲染逻辑
   - `redrawDirtyCells()` 改为 Canvas 纹理更新

2. **`StainGenerator.ts`**：
   - `generateStainGrid()` 增加禁区过滤参数
   - 预计算 `forbiddenMask: Uint8Array`

3. **`ZoneOverlayRenderer.ts`**：
   - 移除 `pulsePhase` 脉动动画
   - 移除 `drawWarningEffect()` 警告闪烁
   - 简化为按需重绘 + 固定 alpha 边框

4. **`GameApp.ts`**：
   - 移除 `showZoneErrorFlash()` 全屏覆盖层
   - 简化错误反馈逻辑

5. **粒子效果文件**：
   - `ScratchEffects.ts`: 粒子数量减半
   - `ComboEffects.ts`: 粒子数量减半
   - `CelebrationEffects.ts`: 粒子数量减半
   - `SparkleEffects.ts`: 粒子数量减半
   - `ToolTrail.ts`: 拖尾长度缩短

### 新增的文件

无新增文件。

---

## 数据流

### 擦除流程（优化后）

```
1. 触摸事件 → onTouchMove()
2. interpolatePoints() → 生成插值点
3. processScratch(x, y) → 将归一化坐标转换为 Canvas 像素坐标
4. 对每个插值点：
   a. 检查是否在禁区内（用预计算的 forbiddenMask）
   b. 如果在禁区 → 标记需要错误反馈
   c. 如果不在禁区 → 更新 visualGrid[idx] = 0
5. 在当前帧的 Canvas 上，对所有非禁区插值点执行 destination-out 圆形擦除
6. 帧末统一调用 texture.uploadData() 一次性更新 GPU 纹理
7. Sprite 自动渲染更新后的纹理
```

### 禁区可视化流程

```
1. 关卡初始化 → 加载 zones 数据
2. 预计算 forbiddenMask: Uint8Array（54×54）
   - 对每个格子，检查是否落在任何非 target 区域内
   - 用射线法（ray-casting）判断点是否在多边形内
3. 生成污渍时：
   - 对每个格子，检查 forbiddenMask[idx]
   - 如果为 1 → visualGrid[idx] = 0（不生成污渍）
4. 渲染禁区覆盖层：
   - 绘制固定 alpha 0.3 的虚线边框
   - 绘制禁区中心图标（X / ! / 锁）
```

---

## 错误处理

### 擦除禁区

- 检测：用预计算的 `forbiddenMask` 快速判断
- 反馈：边框短暂变亮（200ms）+ 轻微震动（80ms）
- 惩罚：保持当前的 combo 重置 + mistake 计数

### Canvas 纹理失败

- 降级方案：如果 Canvas 创建失败，回退到当前的 Graphics 逐格绘制
- 错误日志：记录 Canvas 创建失败的原因

### 纹理更新失败

- 每帧最多执行 1 次纹理上传，避免频繁 GPU 同步
- 错误恢复：如果 `texture.uploadData()` 失败，下一帧重试

---

## 测试策略

### 单元测试

1. **禁区过滤**：
   - 测试 `StainGenerator.generateStainGrid()` 正确过滤禁区
   - 测试 `forbiddenMask` 预计算正确性

2. **擦除逻辑**：
   - 测试 Canvas 纹理擦除正确性（擦除后像素为透明）
   - 测试脏队列批处理逻辑

### 集成测试

1. **触摸流程**：
   - 测试 `onTouchMove` → `processScratch` → Canvas 擦除的完整流程
   - 测试禁区擦除的错误反馈

2. **性能测试**：
   - 测量擦除帧率（目标：60fps）
   - 测量纹理更新耗时（目标：< 5ms）

### 手动测试

1. 在微信开发者工具中测试擦除流畅度
2. 测试禁区可视化是否清晰
3. 测试错误反馈是否简洁
4. 测试粒子效果是否过于刺眼

---

## 性能目标

| 指标 | 当前 | 目标 |
|------|------|------|
| 擦除帧率 | 30-40fps | 60fps |
| 单次擦除耗时 | 50-100ms | < 5ms |
| 纹理更新耗时 | N/A | < 5ms |
| 内存占用 | 基准 | +1MB（离屏 Canvas） |

---

## 风险与缓解

### 风险 1：Canvas 纹理在小程序上性能不佳

**缓解**：
- 使用 512×512 分辨率（而非 1024×1024），平衡性能和视觉质量
- 每帧最多执行 1 次纹理上传，避免频繁 GPU 同步
- 如果性能仍不佳，降级到方案 A（增量渲染 + 脏矩形）

### 风险 2：离屏 Canvas 内存开销

**缓解**：
- 512×512 RGBA = 1MB，可接受
- 关卡结束后释放 Canvas 和纹理资源

### 风险 3：禁区过滤影响污渍生成质量

**缓解**：
- 污渍生成时，禁区边缘做平滑处理（避免硬边界）
- 测试多个关卡的污渍生成效果

---

## 后续优化

1. **如果 Canvas 纹理方案不够快**：
   - 升级到 WebGL 渲染（用 Shader 实现擦除）
   - 或使用 Cocos Creator 的 `Mask` 组件（如果跨平台问题已修复）

2. **如果禁区过滤影响性能**：
   - 用空间索引（如四叉树）加速点在多边形内的判断
   - 或预计算禁区多边形的光栅化结果

3. **如果粒子效果仍过强**：
   - 进一步削减粒子数量
   - 或使用 Cocos Creator 的粒子系统（如果性能更好）

---

## 检查清单

### 代码实现

- [ ] 创建离屏 Canvas 渲染逻辑（512×512）
- [ ] 实现 Canvas 纹理擦除（`destination-out` 混合模式）
- [ ] 实现坐标映射（归一化坐标 → Canvas 像素坐标）
- [ ] 实现每帧统一纹理上传（合并多次擦除）
- [ ] 预计算 `forbiddenMask`
- [ ] 修改 `StainGenerator.generateStainGrid()` 增加禁区过滤
- [ ] 简化 `ZoneOverlayRenderer`（移除脉动、警告闪烁）
- [ ] 移除 `GameApp.showZoneErrorFlash()` 全屏覆盖层
- [ ] 削减粒子数量（ScratchEffects, ComboEffects, CelebrationEffects, SparkleEffects, ToolTrail）

### 测试

- [ ] 单元测试：禁区过滤、擦除逻辑
- [ ] 集成测试：触摸流程、性能测试
- [ ] 手动测试：微信开发者工具中测试流畅度、可视化、反馈

### 性能验证

- [ ] 擦除帧率 ≥ 60fps
- [ ] 单次擦除耗时 < 5ms
- [ ] 纹理更新耗时 < 5ms
- [ ] 内存占用增加 < 2MB

---

**最后更新**: 2026-07-06  
**版本**: 1.0.0
