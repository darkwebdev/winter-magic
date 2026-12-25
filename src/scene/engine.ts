import { AudioManager } from '../audio/audioManager';
import { Aurora } from '../effects/aurora';
import type { Ctx } from '../effects/draw';
import { EffectDirector } from '../effects/director';
import { MAGE_SPELLS } from '../effects/mageSpells';
import {
  castGlow, moveSprite, PRINCESS_REACTIONS, TABBY_MEOW, TABBY_PURR, type Reaction, type SpriteMove,
} from '../effects/reactions';
import { Snow } from '../effects/snow';
import { IceTrail } from '../effects/trail';
import { idleTwinkle, TREE_EFFECTS } from '../effects/treeEffects';
import { makeEffect, type EffectDef, type Frame } from '../effects/types';
import { GestureTracker, type Target } from '../interactions/gestures';
import { ShuffleBag } from '../interactions/shuffleBag';
import { drawLand, drawSky } from './backdrop';
import { pickSprite } from './hitTest';
import type { SceneLayout } from './layout';
import type { SpriteKey } from './sprites';

export interface SceneElements {
  root: HTMLElement;
  sky: HTMLCanvasElement;
  aurora: HTMLCanvasElement;
  land: HTMLCanvasElement;
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  sprites: Record<SpriteKey, HTMLImageElement>;
}

const MAX_REACTIONS = 8;

/** Runs the whole scene from one animation clock. */
export class SceneEngine {
  readonly aurora = new Aurora();
  private readonly audio = new AudioManager(__AUDIO_FILES__, `${import.meta.env.BASE_URL}audio/`);
  private readonly director = new EffectDirector();
  private readonly trail = new IceTrail();
  private readonly gestures: GestureTracker;
  private readonly abort = new AbortController();
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly compact = matchMedia('(pointer: coarse)').matches;
  private readonly snow = new Snow(this.compact ? 80 : 120);
  private readonly spells = new ShuffleBag(MAGE_SPELLS);
  private readonly festive = new ShuffleBag(TREE_EFFECTS);
  private readonly joys = new ShuffleBag(PRINCESS_REACTIONS);
  private reactions: { r: Reaction; age: number }[] = [];
  private purr: { pointer: number; anim: Animation; lastHeart: number } | null = null;
  private layout: SceneLayout | null = null;
  private ctx: { aurora: Ctx; back: Ctx; front: Ctx };
  private raf = 0;
  private last = 0;
  private time = 0;
  private boost = 0;
  private boostTarget = 0;
  private seed = 1;

  constructor(private readonly el: SceneElements) {
    this.ctx = {
      aurora: el.aurora.getContext('2d')!,
      back: el.back.getContext('2d')!,
      front: el.front.getContext('2d')!,
    };
    this.gestures = new GestureTracker({
      hitTest: (x, y) => this.targetAt(x, y),
      tap: (target) => this.tap(target),
      trail: (_id, x0, y0, x1, y1) => { if (this.layout) this.trail.add(x0, y0, x1, y1, this.layout.unit); },
      petStart: (id) => this.startPurr(id),
      petMove: () => this.purrHeart(),
      petEnd: (id) => this.stopPurr(id),
    });
    this.listen();
    this.resume();
  }

  setLayout(layout: SceneLayout): void {
    this.layout = layout;
    const dpr = Math.min(window.devicePixelRatio || 1, this.compact ? 1.75 : 2);
    for (const c of [this.el.sky, this.el.land, this.el.back, this.el.front]) {
      c.width = Math.round(layout.w * dpr);
      c.height = Math.round(layout.h * dpr);
      c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const small = Math.min(1 / 3, 420 / layout.w);
    this.el.aurora.width = Math.round(layout.w * small);
    this.el.aurora.height = Math.round(layout.h * small);
    drawSky(this.el.sky.getContext('2d')!, layout);
    drawLand(this.el.land.getContext('2d')!, layout);
  }

  /** Also the entry point for keyboard and assistive technology. */
  tap(target: Target): void {
    if (target === 'open') return;
    this.audio.unlock();
    switch (target) {
      case 'mage':
        this.playLarge(this.spells.next());
        this.react(castGlow());
        this.move('mage', 'cast');
        this.audio.play('cast');
        break;
      case 'tree': {
        const def = this.festive.next();
        this.playLarge(def);
        if (def.id === 'snow-shake') this.move('tree', 'shake');
        this.audio.play('tree');
        break;
      }
      case 'princess': {
        const joy = this.joys.next();
        this.react(joy.create(this.seed++));
        this.move('princess', joy.move);
        this.audio.play('giggle');
        this.note('princess', joy.id);
        break;
      }
      case 'tabby':
        this.react(TABBY_MEOW.create(this.seed++));
        this.move('tabby', TABBY_MEOW.move);
        this.audio.play('meow');
        this.note('tabby', 'meow');
        break;
      case 'aurora':
        this.aurora.nextPalette();
        this.audio.play('aurora');
        this.note('aurora', String(this.aurora.palette));
        break;
    }
  }

  dispose(): void {
    this.abort.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.gestures.cancelAll();
    this.director.clear();
    this.reactions = [];
    this.audio.dispose();
    for (const s of Object.values(this.el.sprites)) for (const a of s.getAnimations()) a.cancel();
  }

  private targetAt(x: number, y: number): Target {
    if (!this.layout) return 'open';
    return pickSprite(this.layout, x, y) ?? (this.aurora.hit(this.layout, x, y) ? 'aurora' : 'open');
  }

  private playLarge(def: EffectDef): void {
    const density = this.motion.matches ? 0.4 : this.compact ? 0.75 : 1;
    const effect = makeEffect(def, density, this.seed++);
    effect.start?.(this.aurora);
    this.director.play(effect);
    this.note('effect', def.id);
  }

  private react(r: Reaction): void {
    this.reactions.push({ r, age: 0 });
    if (this.reactions.length > MAX_REACTIONS) this.reactions.shift();
  }

  private move(key: SpriteKey, move: SpriteMove): Animation {
    return moveSprite(this.el.sprites[key], move, this.motion.matches);
  }

  /** Mirrors state onto the root element for tests; it has no visual effect. */
  private note(key: string, value: string | null): void {
    if (value === null) delete this.el.root.dataset[key];
    else this.el.root.dataset[key] = value;
  }

  private startPurr(pointer: number): void {
    if (this.purr) return;
    this.audio.setPurring(true);
    this.purr = { pointer, anim: this.move('tabby', 'purr'), lastHeart: -9 };
    this.note('tabby', 'purr');
    this.purrHeart();
  }

  private purrHeart(): void {
    if (!this.purr || this.time - this.purr.lastHeart < 0.8) return;
    this.purr.lastHeart = this.time;
    this.react(TABBY_PURR.create(this.seed++));
  }

  private stopPurr(pointer: number): void {
    if (this.purr?.pointer !== pointer) return;
    this.purr.anim.cancel();
    this.purr = null;
    this.audio.setPurring(false);
    // lifting the finger is the gesture browsers accept for starting sound
    this.audio.unlock();
  }

  private listen(): void {
    const { root } = this.el;
    const opt = { signal: this.abort.signal };
    const at = (e: PointerEvent, f: (id: number, x: number, y: number) => void) => {
      const r = root.getBoundingClientRect();
      f(e.pointerId, e.clientX - r.left, e.clientY - r.top);
    };
    root.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      root.setPointerCapture(e.pointerId);
      at(e, (id, x, y) => this.gestures.down(id, x, y));
    }, opt);
    root.addEventListener('pointermove', (e) => at(e, (id, x, y) => this.gestures.move(id, x, y)), opt);
    root.addEventListener('pointerup', (e) => at(e, (id, x, y) => this.gestures.up(id, x, y)), opt);
    root.addEventListener('pointercancel', (e) => this.gestures.cancel(e.pointerId), opt);
    root.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    // iOS Safari still offers pinch zoom and scroll bounce without these
    for (const type of ['touchmove', 'gesturestart'])
      root.addEventListener(type, (e) => e.preventDefault(), { ...opt, passive: false });
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (document.hidden) {
        this.gestures.cancelAll();
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      } else this.resume();
    }, opt);
  }

  private resume(): void {
    if (this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    const l = this.layout;
    const tree = this.el.sprites.tree;
    if (!l || !tree.naturalWidth) return;

    const reduced = this.motion.matches;
    const { back, front } = this.ctx;
    back.clearRect(0, 0, l.w, l.h);
    front.clearRect(0, 0, l.w, l.h);

    this.boostTarget = 0;
    const frame: Frame = {
      back, front, layout: l, aurora: this.aurora, tree, time: this.time, reduced,
      music: this.audio.level(),
      boostAurora: (v) => { this.boostTarget = Math.max(this.boostTarget, v); },
    };

    idleTwinkle(frame);
    this.director.update(dt);
    this.director.draw(frame);
    if (this.director.activeId === null && this.el.root.dataset.effect) this.note('effect', null);

    this.boost += (this.boostTarget - this.boost) * (1 - Math.exp(-dt * 5));
    this.aurora.update(dt, this.boost, reduced);
    this.aurora.draw(this.ctx.aurora, l, this.boost);

    this.snow.draw(back, front, l, this.time, reduced);
    this.trail.update(dt);
    this.trail.draw(front, l.unit);

    for (const p of this.reactions) p.age += dt;
    this.reactions = this.reactions.filter((p) => p.age < p.r.duration);
    for (const p of this.reactions) p.r.draw(front, l, p.age, reduced);
  };
}
