// Grid helpers: random numbers, moving round corners, and finding a way in.

/** Directions: 0 east, 1 south, 2 west, 3 north. y grows to the south. */
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];

export type Solid = (x: number, y: number) => boolean;

export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a: number, b: number) { return a + Math.floor(this.next() * (b - a + 1)); }
  range(a: number, b: number) { return a + this.next() * (b - a); }
  pick<T>(list: T[]): T { return list[Math.floor(this.next() * list.length)]; }
  chance(p: number) { return this.next() < p; }
}

export function circleHits(solid: Solid, x: number, y: number, r: number) {
  for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) {
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      if (!solid(cx, cy)) continue;
      const nx = Math.max(cx, Math.min(x, cx + 1)), ny = Math.max(cy, Math.min(y, cy + 1));
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
  }
  return false;
}

/** Moves a circle and slides along walls. Returns true if anything blocked it. */
export function moveCircle(solid: Solid, e: { x: number; y: number }, dx: number, dy: number, r: number) {
  // Something already inside a wall may always move, so it can get out.
  const stuck = circleHits(solid, e.x, e.y, r);
  let blocked = false;
  if (stuck || !circleHits(solid, e.x + dx, e.y, r)) e.x += dx; else blocked = true;
  if (stuck || !circleHits(solid, e.x, e.y + dy, r)) e.y += dy; else blocked = true;
  return blocked;
}

/** Distance a ray travels before it meets a solid cell, up to max. */
export function rayLength(solid: Solid, x: number, y: number, dx: number, dy: number, max: number) {
  for (let d = 0; d < max; d += 0.1) if (solid(Math.floor(x + dx * d), Math.floor(y + dy * d))) return d;
  return max;
}

export function canSee(solid: Solid, x0: number, y0: number, x1: number, y1: number) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 0.01) return true;
  return rayLength(solid, x0, y0, (x1 - x0) / d, (y1 - y0) / d, d) >= d;
}

/**
 * Travel cost from every cell to the goals. `cost` is the price of entering a
 * cell, or Infinity when it can never be entered.
 */
export function flowField(w: number, h: number, goals: number[], cost: (i: number) => number, out?: Float32Array) {
  const dist = out ?? new Float32Array(w * h);
  dist.fill(Infinity);
  const heap: [number, number][] = [];
  const push = (d: number, i: number) => {
    let n = heap.length;
    heap.push([d, i]);
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (heap[p][0] <= heap[n][0]) break;
      [heap[p], heap[n]] = [heap[n], heap[p]];
      n = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let n = 0;
      for (;;) {
        let c = n * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[n][0] <= heap[c][0]) break;
        [heap[c], heap[n]] = [heap[n], heap[c]];
        n = c;
      }
    }
    return top;
  };
  for (const g of goals) { dist[g] = 0; push(0, g); }
  while (heap.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    const x = i % w, y = (i / w) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx, c = cost(n);
      if (c === Infinity) continue;
      // Rounded the way the list stores it. Otherwise ties look like improvements and the search never ends.
      const nd = Math.fround(d + c);
      if (nd < dist[n]) { dist[n] = nd; push(nd, n); }
    }
  }
  return dist;
}

/** The neighbouring cell with the lowest cost, allowing clean diagonals. */
export function downhill(dist: Float32Array, w: number, h: number, cx: number, cy: number, open: Solid) {
  let best = dist[cy * w + cx], bx = cx, by = cy;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = cx + dx, y = cy + dy;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    if (dx && dy && (open(cx + dx, cy) || open(cx, cy + dy) || open(x, y))) continue;
    const d = dist[y * w + x];
    if (d < best) { best = d; bx = x; by = y; }
  }
  return [bx, by] as const;
}
