// Walk grid + flow fields. The room is static, so routes to objectives are computed once.
import { height, BX, BZ } from './world.js';

const W = 40, D = 80, N = W * D, INF = 1e9;
export const cellX = i => (i % W) - W / 2 + .5, cellZ = i => Math.floor(i / W) - D / 2 + .5;
const valid = new Uint8Array(N), h = new Float32Array(N), penalty = new Float32Array(N), edges = [];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function buildNav() {
  for (let i = 0; i < N; i++) {
    const x = cellX(i), z = cellZ(i); h[i] = height(x, z);
    let ok = Math.abs(x) < BX - .4 && Math.abs(z) < BZ - .4;
    for (const [a, b] of DIRS) if (Math.abs(height(x + a * .38, z + b * .38) - h[i]) > .62) ok = false;
    valid[i] = ok ? 1 : 0;
  }
  for (let i = 0; i < N; i++) {
    const list = edges[i] = []; if (!valid[i]) continue;
    const cx = i % W, cz = Math.floor(i / W);
    for (const [a, b] of DIRS) {
      const nx = cx + a, nz = cz + b;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D) { penalty[i] = 1.2; continue; }
      const j = nz * W + nx; if (!valid[j]) { penalty[i] = 1.2; continue; }
      if (a && b && (!valid[cz * W + nx] || !valid[nz * W + cx])) continue;
      const len = Math.hypot(a, b); let ok = true, prev = h[i];
      for (let k = 1; k <= 4; k++) { const y = height(cellX(i) + a * k / 4, cellZ(i) + b * k / 4); if (Math.abs(y - prev) > .5) ok = false; prev = y; }
      if (ok && Math.abs(h[j] - h[i]) < .95 * len) list.push([j, len]);
    }
  }
}

export function cellAt(x, z, y) { // nearest walkable cell at a similar height
  const cx = Math.floor(x + W / 2), cz = Math.floor(z + D / 2); let best = -1, bd = INF;
  for (let r = 0; r <= 4; r++) {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const nx = cx + a, nz = cz + b; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
      const j = nz * W + nx; if (!valid[j] || !edges[j].length) continue;
      const d = Math.hypot(cellX(j) - x, cellZ(j) - z) + (y === undefined ? 0 : Math.abs(h[j] - y) * (h[j] > y + .6 ? 6 : 1));
      if (d < bd) { bd = d; best = j; }
    }
    if (best >= 0 && bd < r + 1) break;
  }
  return best;
}

export function flowTo(x, z, y, out) {
  const f = out || { dist: new Float64Array(N), next: new Int32Array(N) };
  f.dist.fill(INF); f.next.fill(-1);
  const s = cellAt(x, z, y); f.goal = s; if (s < 0) return f;
  const heap = [s], pos = f.dist; pos[s] = 0;
  const pq = [0]; // parallel priority keys
  const push = (v, k) => { let i = heap.length; heap.push(v); pq.push(k); while (i) { const p = (i - 1) >> 1; if (pq[p] <= pq[i]) break;[heap[p], heap[i]] = [heap[i], heap[p]];[pq[p], pq[i]] = [pq[i], pq[p]]; i = p; } };
  while (heap.length) {
    const v = heap[0], k = pq[0], lv = heap.pop(), lk = pq.pop();
    if (heap.length) { heap[0] = lv; pq[0] = lk; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && pq[c + 1] < pq[c]) c++; if (pq[c] >= pq[i]) break;[heap[c], heap[i]] = [heap[i], heap[c]];[pq[c], pq[i]] = [pq[i], pq[c]]; i = c; } }
    if (k > pos[v]) continue;
    for (const [j, len] of edges[v]) { const nd = k + len + penalty[j]; if (nd < pos[j]) { pos[j] = nd; f.next[j] = v; push(j, nd); } }
  }
  return f;
}

export function cellsWhere(test) { const r = []; for (let i = 0; i < N; i++) if (valid[i] && edges[i].length && test(cellX(i), cellZ(i), h[i], i)) r.push(i); return r; }
export const cellY = i => h[i];
