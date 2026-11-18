/**
 * OpenDataContext — 微信开放数据域桥（P3-2 骨架）。
 *
 * 好友排行榜必须走微信「开放数据域」子域（wx.getOpenDataContext），
 * 主域只能通过 postMessage 通信、在 sharedCanvas 上贴图显示。
 *
 * 接入步骤（发版前完成）：
 * 1. project.config.json 中配置 `"openDataContext": "src/open-data"`（子域目录）
 * 2. 子域内用 wx.getOpenDataContext() 拉取好友玩伴数据（wx.getFriendCloudStorage）
 * 3. 主域调用本类 postScore() 上报分数（wx.setUserCloudStorage）
 * 4. 主域调用 renderRanking() 把 sharedCanvas 绘制到游戏 UI（精灵贴图）
 *
 * 本类只做主域侧通信封装；子域实现属于微信 WXML/Canvas 体系，独立于 Cocos 工程。
 */
export interface RankingScore {
  /** 关卡 ID 或 'weekly'（每周挑战榜） */
  readonly board: string;
  readonly score: number;
  readonly timestamp?: number;
}

interface WxOpenDataApi {
  setUserCloudStorage?: (options: {
    KVDataList: Array<{ key: string; value: string }>;
    success?: () => void;
    fail?: () => void;
  }) => void;
  getOpenDataContext?: () => {
    postMessage: (msg: unknown) => void;
    canvas?: unknown;
  };
}

function getWx(): WxOpenDataApi | undefined {
  return (globalThis as typeof globalThis & { wx?: WxOpenDataApi }).wx;
}

export class OpenDataContextBridge {
  /** 上报分数到微信托管数据（好友榜数据源）。 */
  postScore(score: RankingScore): void {
    const wx = getWx();
    if (!wx?.setUserCloudStorage) return;
    wx.setUserCloudStorage({
      KVDataList: [
        { key: score.board, value: JSON.stringify({ score: score.score, ts: score.timestamp ?? Date.now() }) },
      ],
    });
  }

  /** 通知子域渲染排行榜（子域收到消息后绘制 sharedCanvas）。 */
  renderRanking(board: string): void {
    const ctx = getWx()?.getOpenDataContext?.();
    ctx?.postMessage({ type: 'renderRanking', board });
  }

  /** 通知子域清理（离开排行榜面板时）。 */
  clear(): void {
    const ctx = getWx()?.getOpenDataContext?.();
    ctx?.postMessage({ type: 'clear' });
  }

  /** 获取 sharedCanvas（主域贴图显示用；浏览器环境返回 null）。 */
  getSharedCanvas(): unknown {
    return getWx()?.getOpenDataContext?.()?.canvas ?? null;
  }
}
