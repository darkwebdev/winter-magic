import { easeOut, flake, glow, sparkle, type Ctx } from './draw';

/** Seconds without a touch before the first visit. */
export const QUIET = 6;
const SPEED = 0.34; // units per second
const TURN = 1.9; // radians per second
const TAIL_LIFE = 1.9;
const SPACING = 0.013;
const TAIL_CAP = 220;
const ICE = '150,215,255';
const WHITE = '235,247,255';

interface Stage { w: number; h: number; unit: number }
interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; spark: boolean }

/**
 * A shining snowflake that visits when nobody is playing: it wanders along a random route
 * with a comet's tail, leaves, and comes back later. Any touch sends it darting away.
 */
export class Comet {
  state: 'away' | 'flying' | 'fleeing' = 'away';
  x = 0;
  y = 0;
  private wait = QUIET;
  private heading = 0;
  private speed = 0;
  private age = 0;
  private stops = 0;
  private goal = { x: 0, y: 0 };
  private tail: Puff[] = [];
  private stage: Stage | null = null;

  constructor(private readonly random: () => number = Math.random) {}

  get tailSize(): number {
    return this.tail.length;
  }

  /** Neither the snowflake nor any of its tail is in the picture. */
  get gone(): boolean {
    return this.state === 'away' && !this.tail.length;
  }

  /** Someone is playing. With a place it flees from there, otherwise straight on. */
  startle(at?: { x: number; y: number }): void {
    this.wait = QUIET;
    if (this.state !== 'flying') return;
    this.state = 'fleeing';
    if (at && Math.hypot(this.x - at.x, this.y - at.y) > 1) this.heading = Math.atan2(this.y - at.y, this.x - at.x);
  }

  update(dt: number, stage: Stage, reduced = false): void {
    this.fit(stage);
    const { w, h, unit } = stage;
    for (const p of this.tail) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.tail = this.tail.filter((p) => p.age < p.life);

    if (this.state === 'away') {
      this.wait -= dt;
      if (this.wait <= 0) this.enter(stage);
      return;
    }
    this.age += dt;
    const calm = reduced ? 0.55 : 1;
    if (this.state === 'fleeing') {
      this.speed = Math.min(reduced ? 2.2 : 3.2, this.speed + dt * 9);
    } else {
      this.speed = SPEED * calm * (1 + 0.25 * Math.sin(this.age * 1.3));
      if (Math.hypot(this.goal.x - this.x, this.goal.y - this.y) < unit * 0.24) this.nextGoal(stage);
      const off = Math.atan2(this.goal.y - this.y, this.goal.x - this.x) - this.heading;
      const turn = Math.atan2(Math.sin(off), Math.cos(off));
      const most = TURN * calm * dt;
      this.heading += Math.max(-most, Math.min(most, turn)) + Math.sin(this.age * 2.1) * 0.5 * calm * dt;
    }

    const step = this.speed * unit * dt;
    const dx = Math.cos(this.heading) * step;
    const dy = Math.sin(this.heading) * step;
    const n = Math.max(1, Math.ceil(step / (unit * SPACING)));
    for (let i = 1; i <= n; i++) this.shed(this.x + (dx * i) / n, this.y + (dy * i) / n, unit);
    this.x += dx;
    this.y += dy;

    const m = unit * 0.12;
    const outside = this.x < -m || this.x > w + m || this.y < -m || this.y > h + m;
    if (outside && (this.state === 'fleeing' || this.stops < 0)) {
      if (this.state === 'flying') this.wait = 5 + this.random() * 5;
      this.state = 'away';
    }
  }

  draw(c: Ctx, unit: number): void {
    for (const p of this.tail) {
      const t = p.age / p.life;
      if (p.spark) sparkle(c, p.x, p.y, unit * 0.017 * p.size * (1 - t * 0.5), WHITE, (1 - t) * 0.95, p.age * 2);
      else glow(c, p.x, p.y, unit * 0.036 * (1 - 0.8 * easeOut(t)), ICE, 0.42 * (1 - t) * (1 - t));
    }
    if (this.state === 'away') return;
    const pulse = 1 + 0.08 * Math.sin(this.age * 5);
    glow(c, this.x, this.y, unit * 0.1 * pulse, ICE, 0.75);
    glow(c, this.x, this.y, unit * 0.045, WHITE, 0.8);
    flake(c, this.x, this.y, unit * 0.044, 0, 1, this.age * (this.state === 'fleeing' ? 7 : 1.5));
  }

  private enter({ w, h, unit }: Stage): void {
    const m = unit * 0.1;
    const along = this.random();
    const side = Math.floor(this.random() * 3); // left, right or top; never out of the ground
    this.x = side === 0 ? -m : side === 1 ? w + m : w * (0.1 + 0.8 * along);
    this.y = side === 2 ? -m : h * (0.06 + 0.5 * along);
    this.state = 'flying';
    this.age = 0;
    this.speed = SPEED;
    this.stops = 5 + Math.floor(this.random() * 4);
    this.nextGoal({ w, h, unit });
    this.heading = Math.atan2(this.goal.y - this.y, this.goal.x - this.x);
  }

  private nextGoal({ w, h, unit }: Stage): void {
    this.stops--;
    if (this.stops < 0) { // time to go: out over the nearer side, upward
      this.goal = { x: this.x < w / 2 ? -unit * 0.6 : w + unit * 0.6, y: h * 0.25 * this.random() };
      return;
    }
    // mostly the sky, now and then a dip down among the others
    const low = this.random() < 0.3 ? 0.8 : 0.42;
    let best = -1;
    for (let i = 0; i < 4; i++) {
      const p = { x: w * (0.08 + 0.84 * this.random()), y: h * (0.07 + (low - 0.07) * this.random()) };
      const far = Math.min(Math.hypot(p.x - this.x, p.y - this.y), unit * (0.5 + 0.4 * this.random()));
      if (far > best) {
        best = far;
        this.goal = p;
      }
    }
  }

  private shed(x: number, y: number, unit: number): void {
    const spark = this.random() < 0.22;
    const drift = spark ? 0.035 : 0.006;
    this.tail.push({
      x: x + (this.random() - 0.5) * unit * drift * 0.5, y: y + (this.random() - 0.5) * unit * drift * 0.5,
      vx: (this.random() - 0.5) * unit * drift, vy: (this.random() - 0.2) * unit * drift,
      age: 0, life: TAIL_LIFE * (spark ? 0.6 + this.random() * 0.6 : 1), size: 0.6 + this.random() * 0.8, spark,
    });
    if (this.tail.length > TAIL_CAP) this.tail.shift();
  }

  /** Keeps its place in the picture when the screen turns or resizes. */
  private fit(stage: Stage): void {
    const old = this.stage;
    if (old && old.w === stage.w && old.h === stage.h) return;
    this.stage = { w: stage.w, h: stage.h, unit: stage.unit };
    if (!old) return;
    this.tail = [];
    for (const p of [this, this.goal]) {
      p.x *= stage.w / old.w;
      p.y *= stage.h / old.h;
    }
  }
}
