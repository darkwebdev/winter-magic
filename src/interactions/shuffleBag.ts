/** Deals every item once per cycle and never repeats across a cycle boundary. */
export class ShuffleBag<T> {
  private queue: T[] = [];
  private last: T | undefined;

  constructor(private readonly items: readonly T[], private readonly random: () => number = Math.random) {
    if (items.length === 0) throw new Error('ShuffleBag needs at least one item');
  }

  next(): T {
    if (this.queue.length === 0) this.refill();
    this.last = this.queue.pop()!;
    return this.last;
  }

  private refill(): void {
    const q = [...this.items];
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    const end = q.length - 1;
    if (end > 0 && q[end] === this.last) [q[end], q[0]] = [q[0], q[end]];
    this.queue = q;
  }
}
