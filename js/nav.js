// Walk graph + flow fields. One node per walkable surface in each 1 unit column, so the space under a table and
// the tabletop are separate nodes, joined only where a ramp or step really connects them. Rooms are static, so
// routes to objectives are computed once.
import { STEP, BODY } from './kit.js';

const INF = 1e9, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function buildNav(field) {
  const ox = Math.ceil(field.x0), oz = Math.ceil(field.z0), W = Math.floor(field.x1) - ox, D = Math.floor(field.z1) - oz, L = field.layers, first = new Int32Array(W * D + 1), X = [], Z = [], Y = [], col = [];
  const surface = (x, z, y) => field.height(x, z, y + STEP), fits = (x, z, y) => field.headroom(x, z, y + STEP) - y >= BODY + .05;
  for (let i = 0; i < W * D; i++) {
    first[i] = X.length; const x = i % W + ox + .5, z = Math.floor(i / W) + oz + .5;
    if (x <= field.x0 + .4 || x >= field.x1 - .4 || z <= field.z0 + .4 || z >= field.z1 - .4) continue;
    const c = field.index(x, z), tops = [field.data[c]]; if (field.mask && !field.mask[c]) continue; if (L) tops.push(...field.hi.subarray(c * L, (c + 1) * L));
    for (const t of tops) if (t < Infinity) {
      const h = surface(x, z, t); if (X.length > first[i] && Math.abs(Y[Y.length - 1] - h) < .1) continue; // the same surface once more
      if (fits(x, z, h) && DIRS.every(([a, b]) => { const y = field.height(x + a * .38, z + b * .38, h + .62); return Math.abs(y - h) <= .62 && field.headroom(x + a * .38, z + b * .38, h + .62) - Math.max(y, h) >= BODY; })) { X.push(x); Z.push(z); Y.push(h); col.push(i); }
    }
  }
  // Edges of node i: to[k] and len[k] for k from from[i] up to from[i + 1].
  const N = X.length, from = new Int32Array(N + 1), to = [], len = [], penalty = new Float32Array(N); first[W * D] = N;
  /** Node of column c nearest to height y, if within reach. */
  const near = (c, y, reach) => { let best = -1; for (let j = first[c]; j < first[c + 1]; j++) if (Math.abs(Y[j] - y) < reach) { best = j; reach = Math.abs(Y[j] - y); } return best; };
  for (let i = 0; i < N; i++) {
    from[i] = to.length; const cx = col[i] % W, cz = Math.floor(col[i] / W);
    for (const [a, b] of DIRS) {
      const nx = cx + a, nz = cz + b, l = a && b ? Math.SQRT2 : 1, side = c => near(c, Y[i], 1.6) >= 0;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D || !side(nz * W + nx)) { penalty[i] = 1.2; continue; }
      if (a && b && (!side(cz * W + nx) || !side(nz * W + cx))) continue;
      let ok = true, prev = Y[i];
      for (let k = 1; k <= 4 && ok; k++) { const x = X[i] + a * k / 4, z = Z[i] + b * k / 4, y = surface(x, z, prev); if (Math.abs(y - prev) > .5 || !fits(x, z, y)) ok = false; prev = y; }
      const j = ok ? near(nz * W + nx, prev, .3) : -1; if (j >= 0 && Math.abs(Y[j] - Y[i]) < .95 * l) { to.push(j); len.push(l); }
    }
  }
  from[N] = to.length; const next = Int32Array.from(to), cost = Float64Array.from(len), dead = i => from[i] === from[i + 1];

  // Ways off surfaces that no ramp serves, such as a chair seat somebody fell onto: escape[i] is the next node towards an
  // edge to drop from, and past that edge the node below. -1 on the main network and where there is no way off.
  const part = new Int32Array(N).fill(-1), sizes = [], escape = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (part[i] < 0) { const k = sizes.length, stack = [i]; let n = 0; part[i] = k; while (stack.length) { const v = stack.pop(); n++; for (let e = from[v]; e < from[v + 1]; e++) { const j = next[e]; if (part[j] < 0) { part[j] = k; stack.push(j); } } } sizes.push(n); }
  const main = sizes.indexOf(Math.max(...sizes)), queue = [];
  const below = i => {
    const cx = col[i] % W, cz = Math.floor(col[i] / W);
    for (let r = 1; r <= 5; r++) for (const [a, b] of DIRS) {
      const nx = cx + a * r, nz = cz + b * r; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; let ok = true, prev = Y[i];
      for (let k = 1; k <= 4 * r && ok; k++) { const x = X[i] + a * k / 4, z = Z[i] + b * k / 4, y = surface(x, z, prev); if (y - prev > .5 || !fits(x, z, y)) ok = false; prev = y; }
      const j = ok && prev < Y[i] - .5 ? near(nz * W + nx, prev, .4) : -1; if (j >= 0 && part[j] !== part[i]) return j;
    }
    return -1;
  };
  for (let i = 0; i < N; i++) if (part[i] !== main && (escape[i] = below(i)) >= 0) queue.push(i);
  for (let q = 0; q < queue.length; q++) for (let v = queue[q], e = from[v]; e < from[v + 1]; e++) { const j = next[e]; if (part[j] !== main && escape[j] < 0) { escape[j] = v; queue.push(j); } }

  /** Nearest walkable node, strongly preferring the surface at height y. */
  function cellAt(x, z, y) {
    const cx = Math.floor(x - ox), cz = Math.floor(z - oz); let best = -1, bd = INF;
    for (let r = 0; r <= 4; r++) {
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const nx = cx + a, nz = cz + b; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        for (let c = nz * W + nx, j = first[c]; j < first[c + 1]; j++) {
          if (dead(j)) continue; const d = Math.hypot(X[j] - x, Z[j] - z) + Math.abs(Y[j] - y) * (Y[j] > y + .6 ? 6 : 1);
          if (d < bd) { bd = d; best = j; }
        }
      }
      if (best >= 0 && bd < r + 1) break;
    }
    return best;
  }

  /** Distance to the goal from every node, and the next node on the way there. Nodes further than reach are left out. */
  function flowTo(x, z, y, out, reach = INF) {
    const f = out || { dist: new Float64Array(N), next: new Int32Array(N) };
    f.dist.fill(INF); f.next.fill(-1);
    const s = cellAt(x, z, y); f.goal = s; if (s < 0) return f;
    const heap = [s], pos = f.dist; pos[s] = 0;
    const pq = [0]; // parallel priority keys
    const push = (v, k) => { let i = heap.length; heap.push(v); pq.push(k); while (i) { const p = (i - 1) >> 1; if (pq[p] <= pq[i]) break;[heap[p], heap[i]] = [heap[i], heap[p]];[pq[p], pq[i]] = [pq[i], pq[p]]; i = p; } };
    while (heap.length) {
      const v = heap[0], k = pq[0], lv = heap.pop(), lk = pq.pop();
      if (heap.length) { heap[0] = lv; pq[0] = lk; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && pq[c + 1] < pq[c]) c++; if (pq[c] >= pq[i]) break;[heap[c], heap[i]] = [heap[i], heap[c]];[pq[c], pq[i]] = [pq[i], pq[c]]; i = c; } }
      if (k > pos[v]) continue; if (k > reach) break;
      for (let e = from[v]; e < from[v + 1]; e++) { const j = next[e], nd = k + cost[e] + penalty[j]; if (nd < pos[j]) { pos[j] = nd; f.next[j] = v; push(j, nd); } }
    }
    return f;
  }

  function cellsWhere(test) { const r = []; for (let i = 0; i < N; i++) if (!dead(i) && test(X[i], Z[i], Y[i], i)) r.push(i); return r; }
  return { INF, escape, cellAt, flowTo, cellsWhere, cellX: i => X[i], cellY: i => Y[i], cellZ: i => Z[i], size: N };
}
