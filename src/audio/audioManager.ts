
const MUSIC_VOLUME = 0.55;
const SFX_VOLUME = 0.4;
/** The song climbs a semitone here (seconds); the chimes, tuned to its opening key, follow. */
const SONG_KEY_CHANGE = 138;
const SEMITONE = 2 ** (1 / 12);
/** A sound that is still loading this long after its tap would only confuse. */
const TOO_LATE_MS = 1200;

interface Voice { src: AudioBufferSourceNode; gain: GainNode }
/** Roughly the drums and bass. */
const BASS_BINS = 4;

export interface AudioDeps {
  createMusic(url: string): HTMLAudioElement;
  createContext(): AudioContext;
  load(url: string): Promise<ArrayBuffer>;
  /** Whether the music was left paused on an earlier visit. */
  recallPaused(): boolean;
  rememberPaused(paused: boolean): void;
}

const PAUSED_KEY = 'winter-magic:music-paused';

const browserDeps: AudioDeps = {
  createMusic: (url) => new Audio(url),
  createContext: () => new AudioContext(),
  load: async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`audio ${res.status}`);
    return res.arrayBuffer();
  },
  // private windows may refuse storage; then the choice lasts until the page closes
  recallPaused: () => {
    try { return localStorage.getItem(PAUSED_KEY) === '1'; } catch { return false; }
  },
  rememberPaused: (paused) => {
    try {
      if (paused) localStorage.setItem(PAUSED_KEY, '1');
      else localStorage.removeItem(PAUSED_KEY);
    } catch { /* fine without */ }
  },
};

/**
 * Entirely optional sound. Only files known to exist are requested, and every
 * failure leaves the scene silent rather than broken.
 */
export class AudioManager {
  private music: HTMLAudioElement | null = null;
  private musicState: 'idle' | 'starting' | 'playing' = 'idle';
  /** Paused with the button: taps on the scene must not bring the song back. */
  private paused: boolean;
  private startTurn = 0;
  /** Told whenever the song starts or stops, except for a pause while the page is hidden. */
  onMusic: (on: boolean) => void = () => {};
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levels: Uint8Array<ArrayBuffer> | null = null;
  private low = 255;
  private high = 0;
  private beat = 0;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private purr: Voice | null = null;
  private large: Voice | null = null;
  private purring = false;
  private hidden = false;
  private largeTurn = 0;

  constructor(
    private readonly files: readonly string[],
    private readonly base: string,
    private readonly deps: AudioDeps = browserDeps,
  ) {
    this.paused = deps.recallPaused();
  }

  /** Call from every tap: the song starts once, and a blocked start is retried on the next tap. */
  unlock(): void {
    if (this.files.length === 0) return;
    const first = !this.ctx;
    this.openContext();
    if (first) for (const f of this.files) if (f.startsWith('sfx/')) void this.buffer(f.slice(4).replace(/\.\w+$/, ''));
    const song = this.files.find((f) => /^song\.\w+$/.test(f));
    if (!song || this.paused || this.musicState !== 'idle') return;
    const turn = ++this.startTurn;
    this.setMusic('starting');
    try {
      if (!this.music) {
        this.music = this.deps.createMusic(this.base + song);
        this.music.loop = true;
        // lock-screen and headset buttons could otherwise restart it behind another page
        this.music.addEventListener('play', () => {
          if (this.hidden) this.music?.pause();
          else if (this.musicState === 'idle') {
            this.setPaused(false);
            this.setMusic('playing');
          }
        });
        // a phone call or a headset button stopped it: the next tap may start it again
        this.music.addEventListener('pause', () => {
          if (!this.hidden && this.music?.paused && this.musicState === 'playing') this.setMusic('idle');
        });
        this.tapLevels(this.music);
      }
      this.music.play().then(
        () => {
          if (turn !== this.startTurn) return;
          this.setMusic('playing');
          if (this.hidden) this.music?.pause();
        },
        () => { if (turn === this.startTurn) this.setMusic('idle'); },
      );
    } catch {
      this.setMusic('idle');
    }
  }

  /** The corner button: pauses only the song, and later goes on from the same spot. */
  toggleMusic(): void {
    this.setPaused(this.musicState !== 'idle');
    if (!this.paused) {
      this.unlock();
      return;
    }
    this.startTurn++;
    this.setMusic('idle');
    this.music?.pause();
  }

  /** Plays a sound from sfx/, or the fallback when it has no recording of its own. */
  play(name: string, fallback = name): void {
    this.start(this.has(name) ? name : fallback, () => {});
  }

  /** Like play, but only one at a time: it fades out the previous large effect's sound. */
  playLarge(name: string, fallback = name): void {
    this.fade(this.large);
    this.large = null;
    const turn = ++this.largeTurn;
    this.start(this.has(name) ? name : fallback, (voice) => {
      if (turn === this.largeTurn) this.large = voice;
      else this.fade(voice);
    });
  }

  setPurring(on: boolean): void {
    this.purring = on;
    if (!on) {
      this.fade(this.purr);
      this.purr = null;
      return;
    }
    void this.buffer('purr')?.then((buf) => {
      if (!buf || !this.purring || this.purr) return;
      this.purr = this.voice(buf);
      this.purr.src.loop = true;
      this.purr.src.start();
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

  /** Silence everything while the page is out of sight; the song later goes on from the same spot. */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (hidden) {
      this.setPurring(false);
      this.music?.pause();
      void this.ctx?.suspend().catch(() => {});
    } else {
      void this.ctx?.resume().catch(() => {});
      if (this.musicState === 'playing')
        this.music?.play().catch(() => { if (this.music?.paused) this.setMusic('idle'); });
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

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.deps.rememberPaused(paused);
  }

  private setMusic(state: 'idle' | 'starting' | 'playing'): void {
    const was = this.musicState !== 'idle';
    this.musicState = state;
    if (was !== (state !== 'idle')) this.onMusic(!was);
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

  private has(name: string): boolean {
    return this.files.some((f) => f.startsWith(`sfx/${name}.`));
  }

  private start(name: string, started: (voice: Voice) => void): void {
    const asked = Date.now();
    void this.buffer(name)?.then((buf) => {
      if (!buf || !this.ctx || this.hidden || Date.now() - asked > TOO_LATE_MS) return;
      const voice = this.voice(buf);
      if (this.musicState === 'playing' && this.music && this.music.currentTime > SONG_KEY_CHANGE)
        voice.src.playbackRate.value = SEMITONE;
      voice.src.start();
      started(voice);
    });
  }

  private fade(voice: Voice | null): void {
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0, now, 0.05);
    voice.src.stop(now + 0.3);
  }

  private buffer(name: string): Promise<AudioBuffer | null> | null {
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

  private voice(buf: AudioBuffer): Voice {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = SFX_VOLUME;
    src.buffer = buf;
    src.connect(gain).connect(ctx.destination);
    return { src, gain };
  }
}
