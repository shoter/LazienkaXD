// Where planes can go: a flat grid at cruising height with room for the wings, and flow fields over it through the open doors.
const INF = 1e9, CELL = 2, LOW = 21, HIGH = 32, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const CRUISE = 26.5;

/** r: half of the widest span and a little more. */
export function buildSky(field, r = 5) {
  const W = Math.floor((field.x1 - field.x0) / CELL), D = Math.floor((field.z1 - field.z0) / CELL), N = W * D, px = i => field.x0 + (i % W + .5) * CELL, pz = i => field.z0 + ((i / W | 0) + .5) * CELL, cost = new Float32Array(N).fill(INF);
  const free = (x, z) => { for (let y = LOW; y <= HIGH; y += 2.2) if (field.solid(x, y, z)) return false; return true; }, ring = (x, z, q) => { for (let a = 0; a < 12; a++) if (!free(x + Math.cos(a * Math.PI / 6) * q, z + Math.sin(a * Math.PI / 6) * q)) return false; return true; };
  for (let i = 0; i < N; i++) { const x = px(i), z = pz(i); if (free(x, z) && ring(x, z, r * .55) && ring(x, z, r)) cost[i] = ring(x, z, r + 3) ? 1 : 2.6; }
  function cellAt(x, z, far = 40) { let best = -1, bd = far; const cx = (x - field.x0) / CELL | 0, cz = (z - field.z0) / CELL | 0, m = far / CELL | 0; for (let q = 0; q <= m; q++) { for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== q) continue; const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= W || Z >= D || cost[Z * W + X] >= INF) continue; const d = Math.hypot(px(Z * W + X) - x, pz(Z * W + X) - z); if (d < bd) { bd = d; best = Z * W + X; } } if (bd < q * CELL) break; } return best; }
  function flowTo(x, z) {
    const dist = new Float32Array(N).fill(INF), next = new Int32Array(N).fill(-1), s = cellAt(x, z); if (s < 0) return { dist, next, goal: -1 }; dist[s] = 0; const bucket = [[s]];
    for (let d = 0; d < bucket.length; d++) for (const v of bucket[d] ?? []) { if (dist[v] < d) continue; const cx = v % W, cz = v / W | 0; for (const [a, b] of DIRS) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= W || Z >= D) continue; const j = Z * W + X; if (cost[j] >= INF || a && b && (cost[cz * W + X] >= INF || cost[Z * W + cx] >= INF)) continue; const nd = dist[v] + cost[j] * (a && b ? Math.SQRT2 : 1); if (nd < dist[j]) { dist[j] = nd; next[j] = v; (bucket[nd | 0] ||= []).push(j); } } }
    let n = 0; for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const X = s % W + a, Z = (s / W | 0) + b; if (X >= 0 && Z >= 0 && X < W && Z < D && cost[Z * W + X] < INF) n++; } return { dist, next, goal: s, tight: n < 60, room: n }; // tight: little air around, so planes turn away before they are over it
  }
  const lane = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.6); for (let i = 1; i <= n; i++) { const X = (x0 + (x1 - x0) * i / n - field.x0) / CELL | 0, Z = (z0 + (z1 - z0) * i / n - field.z0) / CELL | 0; if (X < 0 || Z < 0 || X >= W || Z >= D || cost[Z * W + X] >= INF) return false; } return true; };
  return { INF, cellAt, flowTo, lane, X: px, Z: pz, size: cost.reduce((n, c) => n + (c < INF), 0) };
}
