// Underpasses: roads that dip under a junction. The hole in the ground, its walls, the roof where streets run on top, lamps and name boards.
// city.js knows how deep such a road is at every point of its line; here each point becomes a cross-section, and the city is built between them.
import { rgb, STUFF } from './models.js';
import { F } from './city.js';

const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const HOLE = .4, OUT = .52, LOW = .24, STEP = .1, RIM = .85, ROOF = 1, BEAM = .3, BLOCK = .8, SIDES = 4.6; // metres from the edge of the road: where the ground is cut, and the outer and inner face of the wall; the wall's height above the street, the roof's thickness, the beam at its ends, the low barrier along the road, and how far apart two carriageways may be to share one trench
const WALLS = rgb('#d3cdbf'), FOOT = rgb('#c4bfb2'), COPE = rgb('#d9d4c7'), INSIDE = rgb('#c2bdb0'), CEILING = rgb('#b4bccb').map(v => v * 2.1), GREEN = rgb('#7f8d4c'), YELLOW = rgb('#f0b52c'), BLACK = rgb('#26241f'), LAMP = '#fff3d2';

// ---- every underpass of the city in cross-sections, measured once
export function pits(world) {
  if (world.pits) return world.pits; const C = world.city, L = [...C.low.keys()].map(e => {
    const l = world.line(e), X = l.map((p, i) => { const a = l[Math.max(0, i - 1)], c = l[Math.min(l.length - 1, i + 1)], q = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1; return { s: p[3], x: p[0], y: p[1], z: p[2], dx: (c[0] - a[0]) / q, dz: (c[2] - a[2]) / q, deep: p[4], lid: p[5], top: p[1] + p[4] }; });
    const box = [1e9, 1e9, -1e9, -1e9], lids = []; for (const q of X) if (q.deep > 0) { box[0] = Math.min(box[0], q.x); box[1] = Math.min(box[1], q.z); box[2] = Math.max(box[2], q.x); box[3] = Math.max(box[3], q.z); }
    X.forEach((q, i) => { if (q.lid) { if (lids.at(-1)?.[1] === i - 1) lids.at(-1)[1] = i; else lids.push([i - 1, i]); } }); return { e, l, hw: C.half(e), X, box, lids };
  });
  for (const p of L) for (const o of [-1, 1]) p[o] = beside(p, o, L); return world.pits = L;
}
function beside(p, o, L) { // the other carriageway of the same trench, and the room between the two at every cross-section
  for (const t of L) {
    if (t === p || p.box[0] > t.box[2] + 20 || p.box[2] < t.box[0] - 20 || p.box[1] > t.box[3] + 20 || p.box[3] < t.box[1] - 20) continue;
    const G = p.X.map(q => { if (q.deep <= 0) return 0; const x = q.x - q.dz * o * p.hw, z = q.z + q.dx * o * p.hw; let d = 1e9, ok = false; for (let i = 1; i < t.l.length; i++) { const a = t.l[i - 1], b = t.l[i], ux = b[0] - a[0], uz = b[2] - a[2], k = clamp(((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz || 1), 0, 1), gx = a[0] + ux * k - x, gz = a[2] + uz * k - z, m = Math.hypot(gx, gz); if (m < d) { d = m; ok = -q.dz * o * gx + q.dx * o * gz > 0; } } return ok ? d - t.hw : 99; });
    if (Math.max(...G) <= SIDES) return { t, G };
  } return null;
}
export function between(world, g, t, o) { // the room between a carriageway and the other one of the same trench, on its side o, t of the way along a piece of road
  const p = pits(world).find(q => q.e === g.e); if (!p?.[o]) return 0; const s = mix(g.a[3], g.b[3], t); let i = 1; while (i < p.X.length - 1 && p.X[i].s < s) i++; return mix(p[o].G[i - 1], p[o].G[i], clamp((s - p.X[i - 1].s) / (p.X[i].s - p.X[i - 1].s || 1), 0, 1));
}
const outer = (p, o, i, own = HOLE) => p[o] ? p.hw + Math.max(.02, p[o].G[i] / 2) : p.hw + own; // how far the trench reaches to one side
const at = (q, o, y) => [q.x - q.dz * o, y, q.z + q.dx * o];

// ---- the hole in the ground
export function holes(world, x0, z0, size) { // the pieces of underpass in one square, as four corners seen from above
  const H = []; for (const p of pits(world)) {
    if (p.box[0] > x0 + size + 9 || p.box[2] < x0 - 9 || p.box[1] > z0 + size + 9 || p.box[3] < z0 - 9) continue;
    for (let i = 1; i < p.X.length; i++) {
      const a = p.X[i - 1], b = p.X[i]; if (a.deep + b.deep <= 0) continue; if (b.lid && b.bare === undefined) b.bare = [-1, 1].some(o => [a, b].some(q => [0, OUT, 6].some(d => { const [x, , z] = at(q, o * (p.hw + d), 0); return world.groundH(x, z) < q.top - .75; }))); /* beside a canal the ground is too low to cover the roof */ const Q = [at(a, -outer(p, -1, i - 1), 0), at(a, outer(p, 1, i - 1), 0), at(b, outer(p, 1, i), 0), at(b, -outer(p, -1, i), 0)], X = Q.map(q => q[0]), Z = Q.map(q => q[2]), box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; if (box[0] > x0 + size || box[2] < x0 || box[1] > z0 + size || box[3] < z0) continue;
      const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2, E = []; for (let j = 0; j < 4; j++) { const q = Q[j], r = Q[(j + 1) % 4]; let nx = r[2] - q[2], nz = q[0] - r[0]; const l = Math.hypot(nx, nz); if (l < .01) continue; nx /= l; nz /= l; let c = nx * q[0] + nz * q[2]; if (nx * cx + nz * cz > c) { nx = -nx; nz = -nz; c = -c; } E.push([nx, nz, c]); } H.push({ E, box, lid: b.lid && !b.bare }); // inside means nx x + nz z < c for all four edges
    }
  } return H;
}
const half = (P, nx, nz, c, sg) => { const O = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = (nx * p[0] + nz * p[1] - c) * sg, v = (nx * q[0] + nz * q[1] - c) * sg; if (u >= 0) O.push(p); if (u * v < 0) { const k = u / (u - v); O.push([mix(p[0], q[0], k), mix(p[1], q[1], k)]); } } return O; }, area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
export function carve(P, K, I, H) { // takes the open pieces out of the ground's triangles
  const T = I.splice(0), open = H.filter(h => !h.lid); for (let t = 0; t < T.length; t += 3) {
    const V = [T[t], T[t + 1], T[t + 2]], A = V.map(v => [P[v * 3], P[v * 3 + 2]]), x0 = Math.min(A[0][0], A[1][0], A[2][0]), x1 = Math.max(A[0][0], A[1][0], A[2][0]), z0 = Math.min(A[0][1], A[1][1], A[2][1]), z1 = Math.max(A[0][1], A[1][1], A[2][1]); let L = [A];
    for (const h of open) if (h.box[0] < x1 && h.box[2] > x0 && h.box[1] < z1 && h.box[3] > z0) L = L.flatMap(p => { const out = []; let rest = p; for (const [nx, nz, c] of h.E) { const o = half(rest, nx, nz, c, 1); rest = half(rest, nx, nz, c, -1); if (rest.length < 3 || area(rest) < .004) return [p]; if (o.length > 2 && area(o) > .004) out.push(o); } return out; });
    if (L.length === 1 && L[0] === A) { I.push(...V); continue; } const [a, b, c] = A, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]), seen = new Map();
    const put = p => { const k = A.indexOf(p); if (k >= 0) return V[k]; let n = seen.get(p); if (n !== undefined) return n; const u = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / D, v = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / D, w = 1 - u - v, m = (F, j) => F[V[0] * 3 + j] * u + F[V[1] * 3 + j] * v + F[V[2] * 3 + j] * w; seen.set(p, n = P.length / 3); P.push(p[0], m(P, 1), p[1]); K.push(m(K, 0), m(K, 1), m(K, 2)); return n; };
    for (const p of L) { const N = p.map(put); for (let i = 1; i + 1 < N.length; i++) I.push(N[0], N[i], N[i + 1]); }
  }
}
export function apart(a, b, H) { // the parts of a line from a to b that no underpass crosses, as shares of its length
  const cut = []; for (const h of H) { let t0 = 0, t1 = 1; for (const [nx, nz, c] of h.E) { const p = nx * a[0] + nz * a[1] - c, q = nx * b[0] + nz * b[1] - c; if (p > 0 && q > 0) { t1 = -1; break; } if (p > 0) t0 = Math.max(t0, p / (p - q)); else if (q > 0) t1 = Math.min(t1, p / (p - q)); } if (t1 > t0) cut.push([t0, t1]); }
  cut.sort((p, q) => p[0] - q[0]); const L = []; let t = 0; for (const [u, v] of cut) { if (u > t + .002) L.push([t, u]); t = Math.max(t, v); } if (t < .998) L.push([t, 1]); return L;
}

// ---- how dark it is inside: 0 in the open, up to 1 far from both ends
export function gloom(world, e, s) { const p = pits(world).find(q => q.e === e); if (!p) return 0; for (const [i, j] of p.lids) { const a = p.X[i].s, b = p.X[j].s; if (s > a && s < b) return smooth(-1, 15, Math.min(s - a, b - s)); } return 0; }

// ---- what is built in one square
export function *trenches(world, ctx, mine) {
  const b = ctx.b, C = world.city; for (const p of pits(world)) {
    if (p.box[0] > ctx.x0 + 170 || p.box[2] < ctx.x0 - 10 || p.box[1] > ctx.z0 + 170 || p.box[3] < ctx.z0 - 10) continue; const { X, hw } = p, drop = -.022 * C.c[p.e];
    const sheet = (P, k, U, dark) => { // four corners, counter-clockwise from the front; k: colour; dark: how gloomy it is at the first and the last two corners
      const [a, q, c, d] = P, ux = q[0] - a[0], uy = q[1] - a[1], uz = q[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2]; let nx = uy * vz - uz * vy + vy * wz - vz * wy, ny = uz * vx - ux * vz + vz * wx - vx * wz, nz = ux * vy - uy * vx + vx * wy - vy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-5) return; nx /= l; ny /= l; nz /= l;
      for (const i of [0, 1, 2, 0, 2, 3]) { const f = 1 - .62 * (dark ? dark[i] : 0); b.p.push(...P[i]); b.n.push(nx, ny, nz); b.c.push(k[0] * f, k[1] * f, k[2] * f); b.u.push(...(U ? U[i] : [0, 0])); }
    };
    const dim = i => { for (const [a, z] of p.lids) if (i >= a && i <= z) return smooth(-1, 15, Math.min(X[i].s - X[a].s, X[z].s - X[i].s)); return 0; };
    const run = (i, k, o, d0, y0, d1, y1, stuff) => { // a strip along one side from cross-section i - 1 to i: from (d0, y0) to (d1, y1), each given for both ends. Its front looks to the road and up
      const A = X[i - 1], B = X[i], a0 = at(A, o * d0[0], y0[0]), b0 = at(B, o * d0[1], y0[1]), a1 = at(A, o * d1[0], y1[0]), b1 = at(B, o * d1[1], y1[1]), g = [dim(i - 1), dim(i)], base = STUFF.panel * 1000 + 500 - Math.floor(A.s / 400) * 400 - 200, u = (q, y, n) => stuff ? [base + q.s, y - X[n].y] : [0, 0];
      o < 0 ? sheet([a0, b0, b1, a1], k, [u(A, y0[0], i - 1), u(B, y0[1], i), u(B, y1[1], i), u(A, y1[0], i - 1)], [g[0], g[1], g[1], g[0]]) : sheet([b0, a0, a1, b1], k, [u(B, y0[1], i), u(A, y0[0], i - 1), u(A, y1[0], i - 1), u(B, y1[1], i)], [g[1], g[0], g[0], g[1]]);
    };
    for (let i = 1; i < X.length; i++) {
      const A = X[i - 1], B = X[i]; if (A.deep + B.deep <= 0 || !mine((A.x + B.x) / 2, (A.z + B.z) / 2)) continue; const lid = B.lid, two = f => [f(A, i - 1), f(B, i)], same = v => [v, v], y = d => two(q => q.y + drop + d), rise = q => RIM * smooth(.12, .7, q.deep), foundation = o => two(q => { const [x, , z] = at(q, o * (hw + OUT), 0); return Math.min(q.top, ctx.drawn(x, z)) - .6; }), top = two(q => lid ? q.top - ROOF : q.top + rise(q));
      for (const o of [-1, 1]) {
        if (!p[o]) { // a wall of its own: a sloping barrier at the foot, then straight up
          const foot = two((q, n) => Math.min(q.y + drop + BLOCK, top[n - i + 1])); run(i, FOOT, o, same(hw - .02), y(-.12), same(hw + STEP), foot); run(i, FOOT, o, same(hw + STEP), foot, same(hw + LOW), foot); if (top[0] - foot[0] + top[1] - foot[1] > .02) run(i, WALLS, o, same(hw + LOW), foot, same(hw + LOW), top, 1);
          if (!lid) { run(i, COPE, o, same(hw + (top[0] - foot[0] > .01 ? LOW - .05 : STEP)), top, same(hw + OUT), top); run(i, WALLS, -o, same(-(hw + OUT)), foundation(o), same(-(hw + OUT)), top, 1); }
          const a = at(A, o * (hw + .3), 0), c = at(B, o * (hw + .3), 0); if (A.deep + B.deep > 1.6) ctx.hard.push([a[0], a[2], c[0], c[2], .2, (A.y + B.y) / 2, 'wall']); if (!lid && A.deep + B.deep > .5) ctx.hard.push([a[0], a[2], c[0], c[2], .2, (A.top + B.top) / 2, 'rail']);
        } else { // one trench for both carriageways, with a low barrier between them, or a bed of grass where there is room
          const W = two((q, n) => hw + p[o].G[n] / 2), foot = W.map(v => Math.min(hw - .02, v - .2)), face = W.map((v, n) => Math.min(foot[n] + .12, v - .08)), rim = W.map((v, n) => Math.min(v, face[n] + .24)), tall = two(q => q.y + drop + BLOCK * smooth(.02, .5, q.deep)); // W: the line in the middle
          run(i, FOOT, o, foot, y(-.12), face, tall); const over = W.map((v, n) => v + clamp(v - rim[n], .12, .5)); /* a little past the middle, so that no gap opens in bends */ run(i, COPE, o, face, tall, W.map((v, n) => v - rim[n] > .03 ? rim[n] : over[n]), tall); if (W[0] - rim[0] + W[1] - rim[1] > .06) run(i, GREEN, o, rim, tall.map(v => v - .05), over, tall.map(v => v - .05)); run(i, FOOT, -o, W.map(v => -v), y(-.4), W.map(v => -v), tall.map((v, n) => W[n] - rim[n] > .03 ? v - .06 : v));
          if (A.deep + B.deep > .6) { const a = at(A, o * (foot[0] + .12), 0), c = at(B, o * (foot[1] + .12), 0); ctx.hard.push([a[0], a[2], c[0], c[2], .1, (A.y + B.y) / 2, 'rail']); }
          if (lid && p.e < p[o].t.e && W[0] > hw + .1) { // columns in the middle and the beam they carry
            const under = two(q => q.top - ROOF - .42), up = two(q => q.top - ROOF + .3); run(i, INSIDE, o, W.map(v => v - .28), under, W.map(v => v - .28), up); run(i, INSIDE, -o, W.map(v => -v - .28), under, W.map(v => -v - .28), up); { const d = [dim(i - 1), dim(i)], a = [at(A, o * (W[0] - .28), under[0]), at(B, o * (W[1] - .28), under[1]), at(B, o * (W[1] + .28), under[1]), at(A, o * (W[0] + .28), under[0])]; sheet(o > 0 ? a : a.reverse(), INSIDE, null, o > 0 ? [d[0], d[1], d[1], d[0]] : [d[0], d[1], d[1], d[0]]); }
            for (let s = Math.ceil(A.s / 7) * 7; s < B.s; s += 7) { const k = (s - A.s) / (B.s - A.s || 1), v = mix(W[0], W[1], k) * o, x = mix(A.x, B.x, k) - A.dz * v, z = mix(A.z, B.z, k) + A.dx * v, y0 = mix(A.y, B.y, k); b.box('#bdb8ab', x, y0 - .2, z, .42, mix(under[0], under[1], k) - y0 + .3, .8, Math.atan2(A.dx, A.dz)); }
          }
        }
      }
      if (lid) { // the roof over the road, with two rows of lamps
        if (B.bare) { // then it shows from outside, as a block of concrete
          const e = [-1, 1].map(o => [i - 1, i].map(n => outer(p, o, n, OUT))); sheet([at(A, e[1][0], A.top - .3), at(B, e[1][1], B.top - .3), at(B, -e[0][1], B.top - .3), at(A, -e[0][0], A.top - .3)], COPE); for (const o of [-1, 1]) if (!p[o]) run(i, WALLS, -o, same(-(hw + OUT)), foundation(o), same(-(hw + OUT)), two(q => q.top - .3), 1); }
        const L = [i - 1, i].map(n => outer(p, -1, n, LOW + .1)), R = [i - 1, i].map(n => outer(p, 1, n, LOW + .1)), d = [dim(i - 1), dim(i)]; sheet([at(A, -L[0], A.top - ROOF), at(B, -L[1], B.top - ROOF), at(B, R[1], B.top - ROOF), at(A, R[0], A.top - ROOF)], CEILING, null, [d[0], d[1], d[1], d[0]].map(v => v * .5));
        for (let s = Math.ceil(A.s / 6) * 6; s < B.s; s += 6) { const k = (s - A.s) / (B.s - A.s || 1), h = mix(A.top, B.top, k) - ROOF - .1, y0 = mix(A.y, B.y, k) + drop + .05; for (const o of hw > 3 ? [-1, 1] : [0]) { const q = o * (hw - 1.1), x = mix(A.x, B.x, k) - A.dz * q, z = mix(A.z, B.z, k) + A.dx * q; lamp(b, x, h, z, .22, .09, 1.3, A); if ((s / 6 | 0) % 2 === (o > 0 ? 1 : 0)) ctx.glow.push(x, h - .12, z); } if ((s / 6 | 0) % 2 === 0) light(ctx, A, B, k, y0, hw + 1, 11); }
      } else for (let s = Math.ceil(A.s / 9) * 9; s < B.s; s += 9) { // a lamp on the wall now and then
        const k = (s - A.s) / (B.s - A.s || 1), deep = mix(A.deep, B.deep, k); if (deep < 1.6) continue; const o = p[-1] ? (s / 9 | 0) % 2 ? 1 : 0 : p[1] ? (s / 9 | 0) % 2 ? -1 : 0 : (s / 9 | 0) % 2 ? 1 : -1; if (!o) continue; const h = Math.min(mix(A.top, B.top, k) - .25, mix(A.y, B.y, k) + 4.4), q = o * (hw + .16), x = mix(A.x, B.x, k) - A.dz * q, z = mix(A.z, B.z, k) + A.dx * q; lamp(b, x, h, z, .16, .16, .7, A); ctx.glow.push(x + A.dz * o * .2, h, z - A.dx * o * .2); light(ctx, A, B, k, mix(A.y, B.y, k) + drop + .05, hw + 1, 10, o * hw * .35);
      }
    }
    for (const [m, n] of p.lids) for (const [i, f] of [[m, -1], [n, 1]]) if (mine(X[i].x, X[i].z)) portal(world, ctx, p, i, f, sheet, i === p.lids[0][0]); yield;
  }
}
function lamp(b, x, y, z, w, h, d, q) { const from = b.u.length; b.box(LAMP, x, y, z, w, h, d, Math.atan2(q.dx, q.dz)); for (let i = from; i < b.u.length; i += 2) b.u[i] = STUFF.lamp * 1000 + 500; } // it shines by itself
function light(ctx, A, B, k, y, wide, long, off = 0) { // light on the road under a lamp
  const x = mix(A.x, B.x, k), z = mix(A.z, B.z, k), g = (B.y - A.y) / Math.max(.1, B.s - A.s), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [x + A.dx * a * long / 2 - A.dz * (off + c * wide), y + g * a * long / 2, z + A.dz * a * long / 2 + A.dx * (off + c * wide)]), U = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const i of [0, 2, 1, 0, 3, 2]) { ctx.pool.p.push(...Q[i]); ctx.pool.u.push(...U[i]); }
}
function portal(world, ctx, p, i, f, sheet, named) { // where the roof begins or ends: a beam across, striped below, with a wall on top that keeps the street above safe. f: which way it looks along the road
  const b = ctx.b, q = p.X[i], S = q.top, lo = S - ROOF - BEAM, hi = S + RIM, back = { ...q, x: q.x - q.dx * f * .36, z: q.z - q.dz * f * .36 }, W = o => p[o] ? outer(p, o, i) : p.hw + OUT, l = -W(-1), r = W(1), [a, c] = f > 0 ? [r, l] : [l, r]; // seen from the front, from left to right
  const front = (m, y0, y1, k, u) => sheet([at(m, a, y0), at(m, c, y0), at(m, c, y1), at(m, a, y1)], k, u), old = [[-W(-1), 0], [W(1), 0], [W(1), 2.2], [-W(-1), 2.2]].map(([x, y]) => [STUFF.panel * 1000 + 500 + x, y]);
  front(q, lo + .3, hi, WALLS, old); { const n = Math.round((r - l) / .55), d = (c - a) / n, lean = Math.sign(d) * .28; sheet([at(q, a, lo), at(q, c, lo), at(q, c, lo + .3), at(q, a, lo + .3)], BLACK); const m = { ...q, x: q.x + q.dx * f * .02, z: q.z + q.dz * f * .02 }; for (let j = 0; j < n; j += 2) { const u = a + d * (j + .3), v = u + d; sheet([at(m, u, lo + .01), at(m, v, lo + .01), at(m, v + lean, lo + .29), at(m, u + lean, lo + .29)], YELLOW); } }
  sheet([at(q, c, lo), at(q, a, lo), at(back, a, lo), at(back, c, lo)], INSIDE); sheet([at(back, c, lo), at(back, a, lo), at(back, a, S - ROOF + .05), at(back, c, S - ROOF + .05)], INSIDE); // its underside, and its back inside
  sheet([at(q, a, hi), at(q, c, hi), at(back, c, hi), at(back, a, hi)], COPE); sheet([at(back, c, S - .7), at(back, a, S - .7), at(back, a, hi), at(back, c, hi)], WALLS); for (const o of [a, c]) { const P = [at(q, o, S - .7), at(back, o, S - .7), at(back, o, hi), at(q, o, hi)]; sheet(o === c ? P : P.reverse(), WALLS); }
  { const u = at(q, l, 0), v = at(q, r, 0), k = -f * .18; ctx.hard.push([u[0] + q.dx * k, u[2] + q.dz * k, v[0] + q.dx * k, v[2] + q.dz * k, .18, S, 'rail']); }
  if (!named || f > 0) return; const C = world.city, X = p.X, [m, n] = p.lids[0], mid = X[m + n >> 1]; let best = -1; world.each(mid.x, mid.z, 26, g => { if (g.f & F.SUNK || C.n[g.e] < 0 || C.n[g.e] === C.n[p.e]) return; if (best < 0 || C.c[g.e] < C.c[best]) best = g.e; }); if (best < 0) return; const to = C.both(best); // the street on top gives the underpass its name
  const x = q.x + q.dx * f * .06, z = q.z + q.dz * f * .06; world.board(ctx.g, ['ทางลอด' + (to.th || ' ' + to.name).replace('Route', 'ทางหลวง'), to.name + ' Underpass'], x, S - .08, z, Math.atan2(q.dx * f, q.dz * f), 4.6, '#0d5b43');
}
