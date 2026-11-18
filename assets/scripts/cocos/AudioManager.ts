import { AudioClip, AudioSource, _decorator, Component, Node } from 'cc';
import type { GameSettings } from './GameContext.ts';

const { ccclass } = _decorator;

/**
 * 微信小游戏 wx 全局的最小类型片（仅声明音频与生命周期所需能力）。
 * WebAudioContext 的 API 与浏览器标准 AudioContext 兼容，故直接复用其类型。
 */
interface WeChatAudioApi {
  createWebAudioContext?: () => AudioContext;
  onShow?: (cb: () => void) => void;
  onAudioInterruptionEnd?: (cb: () => void) => void;
}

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
  /**
   * 跨平台音频上下文接口。
   * 浏览器端为 AudioContext；微信小游戏端为 wx.createWebAudioContext()（API 与之兼容）。
   * 两者都提供 createGain/createOscillator/createBuffer/createBufferSource/currentTime/destination/state/resume。
   */
  private audioCtx: AudioContext | null = null;

  private getWxAudioApi(): WeChatAudioApi | undefined {
    return (globalThis as typeof globalThis & { wx?: WeChatAudioApi }).wx;
  }

  private getAudioCtx(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      const wx = this.getWxAudioApi();
      if (wx?.createWebAudioContext) {
        // 微信小游戏：无 window/DOM，必须用官方 WebAudioContext。
        this.audioCtx = wx.createWebAudioContext();
        // 官方文档：基础库 2.25.3+ 创建后需显式 resume 一次；后台/中断切回也需恢复。
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }
        wx.onShow?.(() => this.audioCtx?.resume());
        wx.onAudioInterruptionEnd?.(() => this.audioCtx?.resume());
      } else if (typeof window !== 'undefined') {
        // 浏览器 / 微信开发者工具预览：标准 Web Audio API。
        this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
    } catch {
      // 音频上下文不可用时静默降级，不影响游戏流程。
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
    // 优先使用程序化 BGM（无需音频文件）
    if (this.playProceduralMusic(name)) return;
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
      case 'sfx-lose': {
        // 失败音：锯齿波下降音调
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.5);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.4, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.5);
        return true;
      }
      default:
        return false;
    }
  }

  // ── 程序化背景音乐（简单的旋律循环）──

  private musicGainNode: GainNode | null = null;
  private musicPlaying = false;

  private playProceduralMusic(name: string): boolean {
    if (name !== 'bgm-menu') return false; // 目前只支持菜单 BGM

    const ctx = this.getAudioCtx();
    if (!ctx) return false;
    if (ctx.state === 'suspended') ctx.resume();

    this.stopMusic();

    const now = ctx.currentTime;
    this.musicGainNode = ctx.createGain();
    this.musicGainNode.gain.value = 0.06;
    this.musicGainNode.connect(ctx.destination);

    // C 大调上行音阶循环，缓慢轻松
    const notes = [262, 294, 330, 349, 392, 349, 330, 294]; // C4 D4 E4 F4 G4 F4 E4 D4
    const noteDuration = 0.6;

    this.musicPlaying = true;
    const scheduleNext = (index: number) => {
      if (!this.musicPlaying || !this.musicGainNode) return;
      this.scheduleOnce(() => {
        if (!this.musicPlaying || !this.musicGainNode) return;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + noteDuration * 0.85);
        osc.frequency.value = notes[index % notes.length];
        osc.connect(g);
        g.connect(this.musicGainNode!);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + noteDuration);
        osc.onended = () => {
          try { osc.disconnect(); g.disconnect(); } catch { /* cleanup */ }
        };
        scheduleNext(index + 1);
      }, noteDuration * 0.7);
    };
    scheduleNext(0);
    return true;
  }

  private stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicGainNode) {
      try { this.musicGainNode.disconnect(); } catch { /* already disconnected */ }
      this.musicGainNode = null;
    }
  }

  stop(): void {
    this.stopMusic();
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
