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

  // ---- 程序化音效（Web Audio API） ----
  private audioCtx: AudioContext | null = null;

  private getAudioCtx(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      // Web Audio API 不可用时静默降级
    }
    return this.audioCtx;
  }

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

    // 优先使用程序化音效（无需音频文件）
    if (this.playProcedural(name, volume)) return;

    // 回退到音频文件加载
    if (!this.audioSource) return;
    this.loadAndPlay(name, volume, false);
  }

  playMusic(name: string, volume = 0.3): void {
    if (!this.settings?.soundEnabled) return;
    if (!this.audioSource) return;
    this.loadAndPlay(name, volume, true);
  }

  /**
   * 程序化音效生成（使用 Web Audio API，无需外部音频文件）
   * @returns true 表示已生成程序化音效，false 表示需要回退到文件加载
   */
  private playProcedural(name: string, volume: number): boolean {
    const ctx = this.getAudioCtx();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.value = volume * 0.3;
    masterGain.connect(ctx.destination);

    switch (name) {
      case 'sfx-scratch': {
        // 刮擦声：短白噪声脉冲
        const bufferSize = Math.floor(ctx.sampleRate * 0.04);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 3);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.8, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
        source.connect(g);
        g.connect(masterGain);
        source.start(now);
        source.stop(now + 0.04);
        return true;
      }
      case 'sfx-combo': {
        // 连击音：上升正弦波
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(500, now);
        osc.frequency.linearRampToValueAtTime(1000, now + 0.1);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.6, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
        return true;
      }
      case 'sfx-mistake': {
        // 错误音：低频方波
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 120;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.5, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
        return true;
      }
      case 'sfx-button': {
        // 按钮音：短促正弦
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 800;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.4, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.05);
        return true;
      }
      default:
        return false;
    }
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
