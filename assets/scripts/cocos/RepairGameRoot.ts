import { _decorator, Component, Label } from 'cc';
import { levelConfigs } from '../config/levels.ts';
import { defaultMonetizationConfig } from '../config/monetization.ts';
import { toolConfigs } from '../config/tools.ts';
import { applyLevelResult, emptyProgress } from '../domain/progress.ts';
import { LevelRunner } from '../domain/levelRunner.ts';
import { Analytics } from '../services/Analytics.ts';
import { AdService } from '../monetization/AdService.ts';

const { ccclass, property } = _decorator;

@ccclass('RepairGameRoot')
export class RepairGameRoot extends Component {
  @property(Label)
  public statusLabel: Label | null = null;

  private readonly analytics = new Analytics((event) => console.log('[analytics]', event));
  private readonly ads = new AdService(defaultMonetizationConfig, this.analytics);
  private runner: LevelRunner | null = null;

  start(): void {
    const level = levelConfigs[0];
    this.runner = new LevelRunner({ level, tools: toolConfigs });
    this.runner.start();
    this.analytics.track('level_start', { levelId: level.id });
    this.setStatus(`开始修复：${level.title}`);
  }

  public simulateStrokeForPrototype(): void {
    if (!this.runner) {
      return;
    }

    const stroke = this.runner.recordStroke({
      toolType: 'scraper',
      timestamp: Date.now(),
      points: [
        { x: 0.45, y: 0.45 },
        { x: 0.5, y: 0.5 },
        { x: 0.55, y: 0.55 },
      ],
    });

    this.analytics.track('tool_use', {
      toolType: 'scraper',
      coverage: stroke.coverage,
      changedCells: stroke.changedCells,
    });
    this.setStatus(`清理进度：${Math.round(stroke.coverage * 100)}%`);
  }

  public finishPrototypeLevel(): void {
    if (!this.runner) {
      return;
    }

    const level = levelConfigs[0];
    const result = this.runner.finish();
    const { progress, unlocks } = applyLevelResult(emptyProgress, level, result, toolConfigs, levelConfigs);
    this.analytics.track(result.completed ? 'level_complete' : 'level_fail', {
      levelId: result.levelId,
      stars: result.stars,
      coverage: result.coverage,
      totalStars: progress.totalStars,
    });
    this.ads.requestRewardedVideo('doubleStars');
    this.setStatus(`结算：${result.stars} 星，新增图鉴 ${unlocks.newAlbumEntries.length}`);
  }

  private setStatus(value: string): void {
    if (this.statusLabel) {
      this.statusLabel.string = value;
    }
  }
}
