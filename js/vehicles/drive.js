// Where ground vehicles can go: nodes of the walk graph with room for a whole vehicle around them, flow fields over those, and the test whether a hull fits somewhere.
const INF = 1e9, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], RINGS = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]);
const HOP = .46, HIGH = 3.4, PIECE = .6; // highest edge a wheel takes, headroom, distance between two samples along the hull

/** r: half the width of the widest vehicle and a little more. */
export function buildDrive(field, nav, r = 1.95) {
  const at = new Map(), X = [], Z = [], Y = [], pen = [], key = (x, z) => Math.floor(z) * 4096 + Math.floor(x) + 2048;
  /** Drive outwards from a point: false where something stands in the way or the ground falls off. */
  const open = (x, z, y, far) => { for (const [a, b] of RINGS) { let h = y; for (let d = .5; d <= far + .01; d += Math.min(.5, Math.max(.05, far - d))) { const q = field.height(x + a * d, z + b * d, h + HOP); if (Math.abs(q - h) > HOP || field.headroom(x + a * d, z + b * d, h + HOP) - q < HIGH) return false; h = q; if (d >= far) break; } } return true; };
  for (let i = 0; i < nav.size; i++) { const x = nav.cellX(i), z = nav.cellZ(i), y = nav.cellY(i); if (!open(x, z, y, r)) continue; const k = key(x, z), n = X.length; X.push(x); Z.push(z); Y.push(y); pen.push(open(x, z, y, r + 1.1) ? 0 : 2.2); at.has(k) ? at.get(k).push(n) : at.set(k, [n]); }
  const N = X.length, near = (x, z, y, reach) => { let best = -1; for (const j of at.get(key(x, z)) ?? []) if (Math.abs(Y[j] - y) < reach) { best = j; reach = Math.abs(Y[j] - y); } return best; };
  const from = new Int32Array(N + 1), to = [], len = [];
  for (let i = 0; i < N; i++) { from[i] = to.length; for (const [a, b] of DIRS) { const j = near(X[i] + a, Z[i] + b, Y[i], 1.05); if (j < 0 || a && b && (near(X[i] + a, Z[i], Y[i], 1.05) < 0 || near(X[i], Z[i] + b, Y[i], 1.05) < 0)) continue; to.push(j); len.push(a && b ? Math.SQRT2 : 1); } } from[N] = to.length;
  // Parts that hang together; only the largest counts, so nobody is sent to an island.
  const part = new Int32Array(N).fill(-1), sizes = []; for (let i = 0; i < N; i++) if (part[i] < 0) { const k = sizes.length, stack = [i]; let n = 0; part[i] = k; while (stack.length) { const v = stack.pop(); n++; for (let e = from[v]; e < from[v + 1]; e++) if (part[to[e]] < 0) { part[to[e]] = k; stack.push(to[e]); } } sizes.push(n); }
  const main = sizes.indexOf(Math.max(...sizes));
  /** Nearest node, within `far`. onMain: only of the largest connected part. */
  function cellAt(x, z, y, far = 5, onMain = false) { let best = -1, bd = far; for (let b = -Math.ceil(far); b <= far; b++) for (let a = -Math.ceil(far); a <= far; a++) for (const j of at.get(key(x + a, z + b)) ?? []) { if (onMain && part[j] !== main) continue; const d = Math.hypot(X[j] - x, Z[j] - z) + Math.abs(Y[j] - y) * 1.5; if (d < bd) { bd = d; best = j; } } return best; }
  function flowFrom(s) {
    const dist = new Float32Array(N).fill(INF), next = new Int32Array(N).fill(-1); if (s < 0) return { dist, next, goal: s }; dist[s] = 0; const bucket = [[s]]; // costs are small, so buckets of one unit do
    for (let d = 0; d < bucket.length; d++) for (const v of bucket[d] ?? []) { if (dist[v] < d) continue; for (let e = from[v]; e < from[v + 1]; e++) { const j = to[e], nd = dist[v] + len[e] + pen[j]; if (nd < dist[j]) { dist[j] = nd; next[j] = v; (bucket[nd | 0] ||= []).push(j); } } }
    return { dist, next, goal: s };
  }
  /**
   * Whether a hull (half width w, half length l) fits at x, z near height y, facing yaw. Walks over the ground from the centre to both ends, and
   * looks to the sides. Answers false or the heights { y, a: front, b: back }.
   */
  function hull(x, z, y, yaw, w, l) {
    const s = Math.sin(yaw), c = Math.cos(yaw), y0 = field.height(x, z, y + HOP); if (Math.abs(y0 - y) > .9) return false; const ends = [y0, y0], n = Math.ceil(l / PIECE);
    for (const q of [1, -1]) {
      let h = y0;
      for (let i = q > 0 ? 0 : 1; i <= n; i++) {
        const d = q * l * i / n, px = x + s * d, pz = z + c * d, g = field.height(px, pz, h + HOP); if (Math.abs(g - h) > HOP || field.headroom(px, pz, h + HOP) - g < HIGH) return false; h = g;
        for (const e of i === n ? [1, .5, -.5, -1] : [1, -1]) { const u = field.height(px + c * w * e, pz - s * w * e, h + .6); if (Math.abs(u - h) > .6 || field.headroom(px + c * w * e, pz - s * w * e, h + .6) - u < 2) return false; }
      }
      ends[q > 0 ? 0 : 1] = h;
    }
    return { y: y0, a: ends[0], b: ends[1] };
  }
  /** Straight line between two points that a vehicle can follow. */
  function lane(x0, z0, y, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .9); let h = y; for (let i = 1; i <= n; i++) { const j = near(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, h, 1.3); if (j < 0) return false; h = Y[j]; } return true; }
  return { INF, size: N, main: sizes[main] ?? 0, cellAt, flowFrom, hull, lane, onMain: i => part[i] === main, X: i => X[i], Y: i => Y[i], Z: i => Z[i], random: () => { for (let k = 0; k < 60; k++) { const i = Math.random() * N | 0; if (part[i] === main) return i; } return -1; } };
}
