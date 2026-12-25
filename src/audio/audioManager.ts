/** Slots an authorized recording may fill; see public/audio/README.md. */
export type Sfx = 'cast' | 'tree' | 'giggle' | 'meow' | 'purr' | 'aurora';

const MUSIC_VOLUME = 0.55;
const SFX_VOLUME = 0.3;
/** Roughly the drums and bass. */
const BASS_BINS = 4;

export interface AudioDeps {
  createMusic(url: string): HTMLAudioElement;
  createContext(): AudioContext;
  load(url: string): Promise<ArrayBuffer>;
}

const browserDeps: AudioDeps = {
  createMusic: (url) => new Audio(url),
  createContext: () => new AudioContext(),
  load: async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`audio ${res.status}`);
    return res.arrayBuffer();
  },
};

/**
 * Entirely optional sound. Only files known to exist are requested, and every
 * failure leaves the scene silent rather than broken.
 */
export class AudioManager {
  private music: HTMLAudioElement | null = null;
  private musicState: 'idle' | 'starting' | 'playing' = 'idle';
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levels: Uint8Array<ArrayBuffer> | null = null;
  private low = 255;
  private high = 0;
  private beat = 0;
  private buffers = new Map<Sfx, Promise<AudioBuffer | null>>();
  private purrSource: AudioBufferSourceNode | null = null;
  private purring = false;

  constructor(
    private readonly files: readonly string[],
    private readonly base: string,
    private readonly deps: AudioDeps = browserDeps,
  ) {}

  /** Call from every tap: the song starts once, and a blocked start is retried on the next tap. */
  unlock(): void {
    if (this.files.length === 0) return;
    this.openContext();
    const song = this.files.find((f) => /^song\.\w+$/.test(f));
    if (!song || this.musicState !== 'idle') return;
    this.musicState = 'starting';
    try {
      if (!this.music) {
        this.music = this.deps.createMusic(this.base + song);
        this.music.loop = true;
        this.tapLevels(this.music);
      }
      this.music.play().then(
        () => { this.musicState = 'playing'; },
        () => { this.musicState = 'idle'; },
      );
    } catch {
      this.musicState = 'idle';
    }
  }

  play(name: Sfx): void {
    void this.buffer(name)?.then((buf) => { if (buf) this.source(buf).start(); });
  }

  setPurring(on: boolean): void {
    this.purring = on;
    if (!on) {
      this.purrSource?.stop();
      this.purrSource = null;
      return;
    }
    void this.buffer('purr')?.then((buf) => {
      if (!buf || !this.purring || this.purrSource) return;
      this.purrSource = this.source(buf);
      this.purrSource.loop = true;
      this.purrSource.start();
    });
  }

  /**
   * 0..1 beat strength, or null when no song is audible. Measured against the
   * song's own recent range, and eased so the lights swell rather than flicker.
   */
  level(): number | null {
    if (this.musicState !== 'playing' || !this.analyser || !this.levels) return null;
    this.analyser.getByteFrequencyData(this.levels);
    let raw = 0;
    for (let i = 0; i < BASS_BINS; i++) raw += this.levels[i] / BASS_BINS;
    this.low = raw < this.low ? raw : this.low + (raw - this.low) * 0.01;
    this.high = raw > this.high ? raw : this.high + (raw - this.high) * 0.01;
    const beat = Math.min(1, Math.max(0, (raw - this.low) / Math.max(12, this.high - this.low)));
    this.beat += (beat - this.beat) * (beat > this.beat ? 0.22 : 0.07);
    return this.beat;
  }

  setHidden(hidden: boolean): void {
    if (hidden) {
      this.setPurring(false);
      this.music?.pause();
      void this.ctx?.suspend().catch(() => {});
    } else {
      void this.ctx?.resume().catch(() => {});
      if (this.musicState === 'playing')
        this.music?.play().catch(() => { this.musicState = 'idle'; });
    }
  }

  dispose(): void {
    this.setPurring(false);
    this.music?.pause();
    this.music = null;
    this.musicState = 'idle';
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.buffers.clear();
  }

  private openContext(): void {
    try {
      this.ctx ??= this.deps.createContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  /** Measures loudness for the tree lights and sets the volume. */
  private tapLevels(el: HTMLAudioElement): void {
    if (!this.ctx) {
      el.volume = MUSIC_VOLUME;
      return;
    }
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.5;
    this.levels = new Uint8Array(this.analyser.frequencyBinCount);
    this.ctx.createMediaElementSource(el).connect(this.analyser);
    // iPhones ignore the element's own volume, so turn it down here
    const gain = this.ctx.createGain();
    gain.gain.value = MUSIC_VOLUME;
    this.analyser.connect(gain);
    gain.connect(this.ctx.destination);
  }

  private buffer(name: Sfx): Promise<AudioBuffer | null> | null {
    const ctx = this.ctx;
    const file = this.files.find((f) => f.startsWith(`sfx/${name}.`));
    if (!ctx || !file) return null;
    let p = this.buffers.get(name);
    if (!p) {
      p = this.deps.load(this.base + file).then((b) => ctx.decodeAudioData(b)).catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  private source(buf: AudioBuffer): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = SFX_VOLUME;
    src.buffer = buf;
    src.connect(gain).connect(ctx.destination);
    return src;
  }
}
