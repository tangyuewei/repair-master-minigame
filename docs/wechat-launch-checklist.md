# 微信小游戏上线检查清单

## 首发关闭项

- 广告总开关 `adsEnabled=false`。
- 激励视频 `rewardedVideoEnabled=false`。
- 插屏 `interstitialEnabled=false`。
- 复活、双倍星星、限时工具试用入口隐藏或展示为普通免费入口。

## 真机验证

- 分享卡片图片能正常显示，分享 query 包含 `levelId`。
- 震动在 iOS 和 Android 微信内不会过强或连续触发。
- 音效必须由用户首次触摸后播放。
- 本地存档退出重进后恢复。
- 首包只包含第 1 章资源，其余章节分包加载。

## 数据验收

- `level_start` 与 `level_complete` 数量能形成关卡漏斗。
- `level_fail` 包含关卡 id、覆盖率、耗时和错误次数。
- `share_click` 能区分关卡结算页和图鉴页。
- 广告关闭时只能出现 `ad_skipped_disabled`，不能触发真实广告请求。
