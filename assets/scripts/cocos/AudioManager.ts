import { AudioClip, AudioSource, _decorator, Component, Node } from 'cc';
import type { GameSettings } from './GameContext.ts';

const { ccclass } = _decorator;

/**
 * 简易音频管理器。
 * 由于当前项目未提供实际音频素材，所有播放方法在素材缺失时静默降级，
 * 不影响游戏流程。素材就位后只需把占位路径替换为 resources/audio/ 下的真实文件即可。
 */
@ccclass('AudioManager')
export class AudioManager extends Component {
  private settings: GameSettings | null = null;
  private audioSource: AudioSource | null = null;
  private clipCache = new Map<string, AudioClip>();

  setup(settings: GameSettings): void {
    this.settings = settings;
    if (!this.audioSource) {
      this.audioSource = this.node.addComponent(AudioSource);
    }
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
  }

  playEffect(name: string, volume = 0.6): void {
    if (!this.settings?.soundEnabled) return;
    if (!this.audioSource) return;
    this.loadAndPlay(name, volume, false);
  }

  playMusic(name: string, volume = 0.3): void {
    if (!this.settings?.soundEnabled) return;
    if (!this.audioSource) return;
    this.loadAndPlay(name, volume, true);
  }

  stop(): void {
    this.audioSource?.stop();
  }

  private loadAndPlay(name: string, volume: number, loop: boolean): void {
    const cached = this.clipCache.get(name);
    if (cached) {
      this.playClip(cached, volume, loop);
      return;
    }
    // 资源未就位时静默降级；resources.load 失败回调不抛错
    import('cc').then(({ resources }) => {
      resources.load(`audio/${name}/AudioClip`, AudioClip, (err, clip) => {
        if (err || !clip) return;
        this.clipCache.set(name, clip);
        this.playClip(clip, volume, loop);
      });
    });
  }

  private playClip(clip: AudioClip, volume: number, loop: boolean): void {
    if (!this.audioSource) return;
    this.audioSource.clip = clip;
    this.audioSource.volume = volume;
    this.audioSource.loop = loop;
    this.audioSource.play();
  }

  static create(parent: Node): AudioManager {
    const node = new Node('AudioManager');
    node.setParent(parent);
    return node.addComponent(AudioManager);
  }
}
