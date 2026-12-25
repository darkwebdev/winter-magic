import { AudioManager } from '../audio/audioManager';
import { StarSpin } from './starSpin';
import { Comet } from '../effects/comet';
import { BALL_KINDS, Balls } from './balls';
import { Aurora, SHAPES } from '../effects/aurora';
import type { Ctx } from '../effects/draw';
import { EffectDirector } from '../effects/director';
import { MAGE_SPELLS } from '../effects/mageSpells';
import {
  auroraSparks, ballBurst, castGlow, HOP_LANDS, hopSprite, moveSprite, PRINCESS_REACTIONS, snowPuff, TABBY_PURR, type Reaction, type SpriteMove,
} from '../effects/reactions';
import { Snow } from '../effects/snow';
import { IceTrail } from '../effects/trail';
import { idleTwinkle, starFireworks, TREE_EFFECTS } from '../effects/treeEffects';
import { makeEffect, type EffectDef, type Frame } from '../effects/types';
import { GestureTracker, type Target } from '../interactions/gestures';
import { ShuffleBag } from '../interactions/shuffleBag';
import { drawLand, drawSky, shadow } from './backdrop';
import { hitsStar, pickSprite } from './hitTest';
import type { SceneLayout } from './layout';
import type { SpriteKey } from './sprites';
import { ORNAMENTS } from './sprites';
import { nextPerch, placeTabby, type Perch } from './tabby';

export interface SceneElements {
  root: HTMLElement;
  sky: HTMLCanvasElement;
  aurora: HTMLCanvasElement;
  land: HTMLCanvasElement;
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  sprites: Record<SpriteKey, HTMLElement>;
  /** The tree picture itself, for effects that repaint parts of it. */
  treeArt: HTMLImageElement;
  /** Lies on the tree and moves with it. */
  balls: HTMLCanvasElement;
}

const MAX_REACTIONS = 8;
/** Milliseconds between frames while another window or app has the focus. */
const QUIET_FRAME = 80;

/** Runs the whole scene from one animation clock. */
export class SceneEngine {
  readonly aurora = new Aurora();
  private readonly audio = new AudioManager(__AUDIO_FILES__, `${import.meta.env.BASE_URL}audio/`);
  private readonly director = new EffectDirector();
  private readonly trail = new IceTrail();
  private readonly comet = new Comet();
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
  private ctx: { aurora: Ctx; back: Ctx; front: Ctx; balls: Ctx };
  private raf = 0;
  private timer = 0;
  /** Visible, but the person is busy elsewhere: only snow and tree lights move, at a few frames a second. */
  private aside = false;
  private last = 0;
  private time = 0;
  private boost = 0;
  private boostTarget = 0;
  private seed = 1;
  private hop: Animation | null = null;
  private readonly balls: Balls;
  private readonly starSpin: StarSpin;

  /** `onPerch` must move Tabby's elements before it returns, so the hop starts without a flicker. */
  constructor(private readonly el: SceneElements, private readonly onPerch: (perch: Perch) => void, onMusic: (on: boolean) => void) {
    this.audio.onMusic = onMusic;
    this.balls = new Balls(el.treeArt);
    this.starSpin = new StarSpin(el.treeArt, el.sprites.tree);
    this.ctx = {
      aurora: el.aurora.getContext('2d')!,
      back: el.back.getContext('2d')!,
      front: el.front.getContext('2d')!,
      balls: el.balls.getContext('2d')!,
    };
    this.gestures = new GestureTracker({
      hitTest: (x, y) => this.targetAt(x, y),
      tap: (target, x, y) => this.tap(target, { x, y }),
      trail: (_id, x0, y0, x1, y1) => { if (this.layout) this.trail.add(x0, y0, x1, y1, this.layout.unit); },
      petStart: (id) => this.startPurr(id),
      petMove: () => this.purrHeart(),
      petEnd: (id) => this.stopPurr(id),
    });
    this.listen();
    this.resume();
  }

  setLayout(layout: SceneLayout): void {
    const sameScene = this.layout?.boxes.tree === layout.boxes.tree;
    this.layout = layout;
    if (sameScene) return; // only Tabby moved
    const dpr = Math.min(window.devicePixelRatio || 1, this.compact ? 1.75 : 2);
    for (const c of [this.el.sky, this.el.land, this.el.back, this.el.front]) {
      c.width = Math.round(layout.w * dpr);
      c.height = Math.round(layout.h * dpr);
      c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.el.balls.width = Math.round(layout.boxes.tree.w * dpr);
    this.el.balls.height = Math.round(layout.boxes.tree.h * dpr);
    this.balls.resized();
    const small = Math.min(0.75, 420 / layout.w);
    this.el.aurora.width = Math.round(layout.w * small);
    this.el.aurora.height = Math.round(layout.h * small);
    drawSky(this.el.sky.getContext('2d')!, layout);
    drawLand(this.el.land.getContext('2d')!, layout);
    this.aurora.draw(this.ctx.aurora, layout, this.boost); // resizing wiped it, and the quiet scene does not repaint it
  }

  /** Also the entry point for keyboard and assistive technology. */
  tap(target: Target, at?: { x: number; y: number }): void {
    if (target === 'open') return;
    this.audio.unlock();
    this.comet.startle(at); // taps from the keyboard count too
    switch (target) {
      case 'mage':
        this.playLarge(this.spells.next(), 'christmas-enchantment');
        this.react(castGlow());
        this.move('mage', 'cast');
        break;
      case 'tree': {
        if (at && this.layout && hitsStar(this.layout.boxes.tree, at.x, at.y)) {
          this.starSpin.spin(this.motion.matches);
          this.playLarge(starFireworks, 'star-burst');
          break;
        }
        const ball = at && this.layout ? this.balls.hit(this.layout.boxes.tree, at.x, at.y) : null;
        if (ball !== null) {
          this.popBall(ball);
          break;
        }
        const def = this.festive.next();
        this.playLarge(def, 'tree');
        if (def.id === 'snow-shake' && !this.starSpin.turning) this.move('tree', 'shake');
        break;
      }
      case 'princess': {
        const joy = this.joys.next();
        this.react(joy.create(this.seed++));
        this.move('princess', joy.move);
        this.audio.play(`princess-${joy.id}`, 'giggle');
        this.note('princess', joy.id);
        break;
      }
      case 'tabby':
        this.hopTabby();
        this.audio.play('hop');
        this.note('tabby', 'hop');
        break;
      case 'aurora':
        if (this.layout) {
          const p = at ?? this.layout.sky;
          this.aurora.touch(p.x / this.layout.w);
          this.react(auroraSparks(p.x / this.layout.w, p.y / this.layout.h, this.aurora.palette, this.seed++));
        }
        this.audio.play('aurora');
        this.note('aurora', String(this.aurora.palette));
        this.note('shape', SHAPES[this.aurora.shape].id);
        break;
    }
  }

  toggleMusic(): void {
    this.comet.startle();
    this.audio.toggleMusic();
  }

  dispose(): void {
    this.abort.abort();
    this.halt();
    this.gestures.cancelAll();
    this.director.clear();
    this.reactions = [];
    this.audio.dispose();
    for (const s of Object.values(this.el.sprites)) for (const a of s.getAnimations()) a.cancel();
  }

  private targetAt(x: number, y: number): Target {
    if (!this.layout) return 'open';
    const { x: dx, y: dy } = this.tabbyOffset();
    const { tabby } = this.layout.boxes;
    // follow him through the air, so quick taps still land on the cat you see
    const seen = { ...this.layout, boxes: { ...this.layout.boxes, tabby: { ...tabby, x: tabby.x + dx, y: tabby.y + dy } } };
    return pickSprite(seen, x, y) ?? (this.aurora.hit(this.layout, x, y) ? 'aurora' : 'open');
  }

  private playLarge(def: EffectDef, fallbackSound: string): void {
    const density = this.motion.matches ? 0.4 : this.compact ? 0.75 : 1;
    const effect = makeEffect(def, density, this.seed++);
    effect.start?.(this.aurora);
    this.director.play(effect);
    this.audio.playLarge(def.id, fallbackSound);
    this.note('effect', def.id);
  }

  private react(r: Reaction, delay = 0): void {
    this.reactions.push({ r, age: -delay });
    if (this.reactions.length > MAX_REACTIONS) this.reactions.shift();
  }

  private popBall(i: number): void {
    const kind = this.balls.pop(i, Math.random());
    const [nx, ny] = ORNAMENTS[i];
    this.react(ballBurst(nx, ny, BALL_KINDS[kind].rgb, this.seed++));
    this.audio.play('ball-pop');
    this.note('ball', String(i));
  }

  private hopTabby(): void {
    const l = this.layout;
    if (!l) return;
    const reduced = this.motion.matches;
    const air = this.tabbyOffset();
    const perch = nextPerch(l);
    const next = placeTabby(l, perch);
    const from = { x: l.boxes.tabby.x + air.x - next.boxes.tabby.x, y: air.y };
    this.layout = next;
    this.onPerch(perch);
    this.hop = hopSprite(this.el.sprites.tabby, from, l.boxes.tabby.h * 0.42, reduced);
    this.react(snowPuff(), HOP_LANDS);
  }

  /** Where a running hop currently draws Tabby, relative to his resting place. */
  private tabbyOffset(): { x: number; y: number } {
    if (this.hop?.playState !== 'running') return { x: 0, y: 0 };
    const m = new DOMMatrix(getComputedStyle(this.el.sprites.tabby).transform);
    return { x: m.m41, y: m.m42 };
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
      at(e, (id, x, y) => {
        this.comet.startle({ x, y });
        this.gestures.down(id, x, y);
      });
    }, opt);
    root.addEventListener('pointermove', (e) => at(e, (id, x, y) => {
      if (e.buttons) this.comet.startle({ x, y }); // drawing and petting are playing, hovering is not
      this.gestures.move(id, x, y);
    }), opt);
    root.addEventListener('pointerup', (e) => {
      // any first touch starts the song, even one that only draws a trail
      this.audio.unlock();
      at(e, (id, x, y) => this.gestures.up(id, x, y));
    }, opt);
    root.addEventListener('pointercancel', (e) => this.gestures.cancel(e.pointerId), opt);
    root.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    // stops the phone's own long-press search, text selection, pinch zoom and scroll bounce
    for (const type of ['touchstart', 'touchmove', 'gesturestart', 'selectstart', 'dragstart'])
      root.addEventListener(type, (e) => e.preventDefault(), { ...opt, passive: false });
    const seen = (hidden: boolean) => {
      this.audio.setHidden(hidden);
      if (hidden) {
        this.gestures.cancelAll();
        this.halt();
      } else this.resume();
    };
    document.addEventListener('visibilitychange', () => seen(document.hidden), opt);
    // some phones only send these when switching apps or going back
    addEventListener('pagehide', () => seen(true), opt);
    addEventListener('pageshow', () => seen(document.hidden), opt);

    addEventListener('blur', () => {
      this.aside = true;
      this.gestures.cancelAll();
    }, opt);
    // a touch counts as well, in case a browser forgets to report the focus
    for (const type of ['focus', 'pointerdown', 'keydown'])
      addEventListener(type, () => this.wake(), { ...opt, capture: true });
  }

  private halt(): void {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  }

  private wake(): void {
    if (!this.aside) return;
    this.aside = false;
    this.halt();
    this.resume();
  }

  private resume(): void {
    if (this.raf || this.timer || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Everything that was going on has finished, so nothing freezes halfway. */
  private settled(): boolean {
    return this.director.activeId === null && this.director.leavingId === null && !this.reactions.length
      && !this.starSpin.turning && !this.balls.changing && !this.trail.size && this.comet.gone && this.boost < 0.01;
  }

  private quietTick = (): void => {
    this.timer = window.setTimeout(this.quietTick, QUIET_FRAME);
    const now = performance.now();
    this.time += Math.min(0.2, (now - this.last) / 1000);
    this.last = now;
    const l = this.layout;
    if (!l) return;
    const reduced = this.motion.matches;
    const { back, front } = this.ctx;
    back.clearRect(0, 0, l.w, l.h);
    front.clearRect(0, 0, l.w, l.h);
    shadow(back, l.boxes.tabby, 0.66, 0.6, 0.97);
    this.balls.update(this.ctx.balls, 0, reduced); // only paints after a resize
    idleTwinkle({ back, layout: l, time: this.time, reduced });
    this.snow.draw(back, front, l, this.time, reduced);
  };

  private tick = (now: number): void => {
    const quiet = this.aside && this.settled();
    if (quiet !== (this.el.root.dataset.pace === 'quiet')) this.note('pace', quiet ? 'quiet' : null);
    if (quiet) {
      this.raf = 0;
      this.quietTick();
      return;
    }
    if (this.aside) this.comet.startle(); // no visits while nobody is looking
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    const l = this.layout;
    const tree = this.el.treeArt;
    if (!l || !tree.naturalWidth) return;

    const reduced = this.motion.matches;
    const { back, front } = this.ctx;
    back.clearRect(0, 0, l.w, l.h);
    front.clearRect(0, 0, l.w, l.h);

    this.starSpin.update(dt, reduced);
    this.boostTarget = 0;
    const frame: Frame = {
      back, front, layout: l, aurora: this.aurora, tree, balls: this.balls, starAngle: this.starSpin.angle, time: this.time, reduced,
      music: this.audio.level(),
      boostAurora: (v) => { this.boostTarget = Math.max(this.boostTarget, v); },
    };

    const air = this.tabbyOffset();
    const { tabby } = l.boxes;
    const lift = Math.min(1, -air.y / tabby.h);
    shadow(back, { ...tabby, x: tabby.x + air.x }, 0.66 * (1 - lift * 0.5), 0.6 * (1 - lift), 0.97);

    this.balls.update(this.ctx.balls, dt, reduced);
    this.starSpin.draw(back, l);
    if (this.starSpin.turning !== (this.el.root.dataset.star === 'turning')) this.note('star', this.starSpin.turning ? 'turning' : null);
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
    this.comet.update(dt, l, reduced);
    this.comet.draw(front, l.unit);
    if (this.el.root.dataset.comet !== this.comet.state) this.note('comet', this.comet.state);

    for (const p of this.reactions) p.age += dt;
    this.reactions = this.reactions.filter((p) => p.age < p.r.duration);
    for (const p of this.reactions) if (p.age >= 0) p.r.draw(p.r.behind ? back : front, l, p.age, reduced);
  };
}
