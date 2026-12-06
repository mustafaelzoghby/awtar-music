import { EQ_FREQUENCIES } from './themes';

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onEnded: () => void;
  onBufferingChange: (isBuffering: boolean) => void;
  onError: (message: string) => void;
}

class AudioEngine {
  private audio: HTMLAudioElement;
  private liveAudio: HTMLAudioElement;
  private activeElement: HTMLAudioElement;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private candidateUrls: string[] = [];
  private candidateIndex = 0;
  private callbacks: AudioEngineCallbacks | null = null;
  private webAudioFailed = false;
  private eqGains: number[] = EQ_FREQUENCIES.map(() => 0);

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'auto';

    // Dedicated element for live radio streams that may omit CORS headers
    this.liveAudio = new Audio();
    this.liveAudio.preload = 'none';

    this.activeElement = this.audio;

    this.attachEvents(this.audio, false);
    this.attachEvents(this.liveAudio, true);
  }

  private attachEvents(el: HTMLAudioElement, isLive: boolean) {
    el.addEventListener('timeupdate', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onTimeUpdate(
        el.currentTime || 0,
        isLive ? 0 : Number.isFinite(el.duration) ? el.duration : 0
      );
    });

    el.addEventListener('loadedmetadata', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onTimeUpdate(
        el.currentTime || 0,
        isLive ? 0 : Number.isFinite(el.duration) ? el.duration : 0
      );
    });

    el.addEventListener('play', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onPlayStateChange(true);
      this.callbacks?.onBufferingChange(false);
    });

    el.addEventListener('playing', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onPlayStateChange(true);
      this.callbacks?.onBufferingChange(false);
    });

    el.addEventListener('pause', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onPlayStateChange(false);
    });

    el.addEventListener('waiting', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onBufferingChange(true);
    });

    el.addEventListener('canplay', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onBufferingChange(false);
    });

    el.addEventListener('ended', () => {
      if (this.activeElement !== el) return;
      this.callbacks?.onEnded();
    });

    el.addEventListener('error', () => {
      if (this.activeElement !== el) return;
      if (this.candidateIndex + 1 < this.candidateUrls.length) {
        this.candidateIndex += 1;
        el.src = this.candidateUrls[this.candidateIndex];
        el.play().catch(() => {});
      } else if (!isLive && el === this.audio && this.candidateUrls.length > 0) {
        // Fallback to liveAudio (no WebAudio CORS restriction) if a track CDN omits CORS
        this.audio.pause();
        this.activeElement = this.liveAudio;
        this.liveAudio.src = this.candidateUrls[0];
        this.liveAudio.volume = this.audio.volume;
        this.liveAudio.playbackRate = this.audio.playbackRate;
        this.liveAudio.play().catch(() => {
          this.callbacks?.onBufferingChange(false);
          this.callbacks?.onPlayStateChange(false);
          this.callbacks?.onError('Unable to play this audio source.');
        });
      } else {
        this.callbacks?.onBufferingChange(false);
        this.callbacks?.onPlayStateChange(false);
        this.callbacks?.onError('Unable to play this audio source.');
      }
    });
  }

  public setCallbacks(cb: AudioEngineCallbacks) {
    this.callbacks = cb;
  }

  private ensureWebAudioGraph() {
    if (this.webAudioFailed || this.audioCtx) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;

      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type =
          idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.2;
        filter.gain.value = this.eqGains[idx] ?? 0;
        return filter;
      });

      let prev: AudioNode = source;
      for (const f of filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(analyser);
      analyser.connect(ctx.destination);

      this.audioCtx = ctx;
      this.sourceNode = source;
      this.filters = filters;
      this.analyser = analyser;
    } catch {
      this.webAudioFailed = true;
    }
  }

  public async loadAndPlay(
    urls: string[],
    volume = 0.85,
    playbackRate = 1,
    isLiveStream = false
  ): Promise<void> {
    if (!urls.length) {
      this.callbacks?.onError('No playable stream URL.');
      return;
    }

    this.audio.pause();
    this.liveAudio.pause();

    if (isLiveStream) {
      this.activeElement = this.liveAudio;
    } else {
      this.activeElement = this.audio;
      this.ensureWebAudioGraph();
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }
    }

    this.candidateUrls = urls;
    this.candidateIndex = 0;
    this.callbacks?.onBufferingChange(true);

    this.activeElement.src = this.candidateUrls[0];
    this.activeElement.volume = volume;
    this.activeElement.playbackRate = isLiveStream ? 1 : playbackRate;

    try {
      await this.activeElement.play();
    } catch (err) {
      if ((err as DOMException)?.name === 'NotAllowedError') {
        this.callbacks?.onBufferingChange(false);
        this.callbacks?.onPlayStateChange(false);
      }
    }
  }

  public async play(): Promise<void> {
    if (this.activeElement === this.audio) {
      this.ensureWebAudioGraph();
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }
    }
    await this.activeElement.play().catch(() => {});
  }

  public pause(): void {
    this.activeElement.pause();
  }

  public seek(seconds: number): void {
    if (this.activeElement === this.liveAudio) return;
    if (Number.isFinite(seconds)) {
      this.activeElement.currentTime = Math.max(0, seconds);
    }
  }

  public setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.audio.volume = clamped;
    this.liveAudio.volume = clamped;
  }

  public setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
  }

  public setEqGains(gains: number[]): void {
    this.eqGains = [...gains];
    this.filters.forEach((filter, idx) => {
      if (filter && typeof gains[idx] === 'number') {
        filter.gain.value = gains[idx];
      }
    });
  }

  public getFrequencyData(buffer: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || this.activeElement !== this.audio || this.audio.paused) return false;
    this.analyser.getByteFrequencyData(buffer);
    return true;
  }

  public getTimeDomainData(buffer: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || this.activeElement !== this.audio || this.audio.paused) return false;
    this.analyser.getByteTimeDomainData(buffer);
    return true;
  }

  public getSourceNode(): MediaElementAudioSourceNode | null {
    return this.sourceNode;
  }
}

export const audioEngine = new AudioEngine();
