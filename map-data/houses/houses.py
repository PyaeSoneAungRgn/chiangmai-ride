# Moves, shrinks or takes away houses that stand on a street of the final road map (some streets were added after the houses were placed). Usage: houses.py <data folder> [--write]
import sys, json, zlib, base64, glob, os, collections, numpy as np, shapely
D = sys.argv[1]; WRITE = '--write' in sys.argv
raw = lambda b: np.frombuffer(zlib.decompress(base64.b64decode(b)), np.uint8)
def ints(b, n, signed=True):  # byte planes
    u = raw(b); m = len(u) // n; v = sum(u[i * m:(i + 1) * m].astype(np.int64) << (8 * i) for i in range(n)); return np.where(v >= 1 << (8 * n - 1), v - (1 << (8 * n)), v) if signed else v
def planes(a, n=2): a = np.asarray(a, np.int64); return np.concatenate([(a >> (8 * i) & 255).astype(np.uint8) for i in range(n)])
pack = lambda a: base64.b64encode(zlib.compress(np.ascontiguousarray(a).tobytes(), 9)).decode()
R = json.load(open(f'{D}/roads.json')); nx, nz, a, b, k = (ints(R[q], 4) if q in 'nxnzab' else ints(R[q], 2) for q in ('nx', 'nz', 'a', 'b', 'k')); nh = ints(R['nh'], 2); c, f = raw(R['c']), raw(R['f']); px, pz, ph = (ints(R[q], 2) for q in ('px', 'pz', 'ph'))
E = len(a); lines, W, y = [], np.zeros(E), np.zeros(E); q = 0
for e in range(E):
    x, z, h = nx[a[e]], nz[a[e]], nh[a[e]]; P = [(x, z)]; H = h
    for _ in range(k[e]): x += px[q]; z += pz[q]; h += ph[q]; H += h; q += 1; P.append((x, z))
    P.append((nx[b[e]], nz[b[e]])); H = (H + nh[b[e]]) / (len(P)) / 10; lines.append(np.array(P) / 10.); y[e] = H; top = H > 352; cl = c[e]
    W[e] = 2.75 if f[e] & 4 else [4.5, 4, 4, 3.5, 2.75, 2.5, 2, 1.6][cl] if top else [3.25, 2.75, 2.1, 1.6][cl - 4] if cl > 3 else ([5.25, 4.5, 3.75, 3] if f[e] & 1 else [7, 6.5, 6, 4.5])[cl]
if os.path.exists('/root/game/houses/p.bin'):  # the streets as the game draws them, with their rounded bends (saved by a small page script)
    N = np.fromfile('/root/game/houses/n.bin', np.int32); P = np.fromfile('/root/game/houses/p.bin', np.float32).reshape(-1, 2).astype(float); at = np.r_[0, np.cumsum(N)]; lines = [P[at[e]:at[e + 1]] for e in range(E)]
for e, v in R.get('wide', []): W[e] = v / 20  # streets with a width of their own
Ls = np.array([shapely.LineString(p) for p in lines]); on = np.flatnonzero((f & 16) == 0); tree = shapely.STRtree(Ls[on]); need = W + np.where(c < 4, 1.5, .6); Ls = Ls[on]; need = need[on]; cls = c[on]
def rects(x, z, w, d, an):
    cc, ss = np.cos(an), np.sin(an); return shapely.polygons(np.stack([np.stack([x + cc * w / 2 * i - ss * d / 2 * j, z + ss * w / 2 * i + cc * d / 2 * j], 1) for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1), (1, 1))], 1))
def worst(x, z, w, d, an):  # how far each house reaches over the free edge of a street (0: not at all), and which street
    n = len(x); o = np.zeros(n); who = np.full(n, -1); P = rects(x, z, w, d, an); bi, ri = tree.query(P, predicate='dwithin', distance=8.6); g = need[ri] - shapely.distance(P[bi], Ls[ri]); m = g > .05
    for i, r, v in zip(bi[m], ri[m], g[m]):
        if v > o[i]: o[i] = v; who[i] = r
    return o, who
C = json.load(open(f'{D}/city.json')); X0, Z0, TS = C['x0'], C['z0'], C['tile']; tot = collections.Counter()
F = np.r_[np.arange(.03, .3, .03), np.arange(.33, .9, .04)]
def cuts(x, z, w, d, an):  # the house cut back from each of its four sides, by every share in F: [side, x, z, w, d]
    o = []; cc, ss = np.cos(an), np.sin(an)
    for side, (u, v) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
        ww, dd = (w * (1 - F), np.full(len(F), d)) if u else (np.full(len(F), w), d * (1 - F)); mu, mv = u * w * F / 2, v * d * F / 2
        o.append((np.full(len(F), side), x + cc * mu - ss * mv, z + ss * mu + cc * mv, ww, dd))
    return [np.concatenate(q) for q in zip(*o)]
def facing(x, z, w, d, an):  # which wall looks at the nearest street, and how far away that street is (as when the houses were made)
    pc = shapely.points(x, z); bi, ri = tree.query_nearest(pc, max_distance=60, all_matches=False); face = np.full(len(x), 255); dist = np.full(len(x), 255)
    if len(bi):
        q = shapely.get_coordinates(shapely.line_interpolate_point(Ls[ri], shapely.line_locate_point(Ls[ri], pc[bi]))); dx, dz = q[:, 0] - x[bi], q[:, 1] - z[bi]; L = np.hypot(dx, dz) + 1e-6; cc, ss = np.cos(an[bi]), np.sin(an[bi]); u, v = (dx * cc + dz * ss) / L, (-dx * ss + dz * cc) / L
        fc = np.where(np.abs(v) > np.abs(u), np.where(v > 0, 0, 2), np.where(u > 0, 1, 3)); face[bi] = fc; dist[bi] = np.clip(L - np.where(fc % 2 == 0, d[bi], w[bi]) / 2 - W[on][ri], 0, 254)
    return face, dist
for path in sorted(glob.glob(f'{D}/t/*.json')):
    T = json.load(open(path)); changed = False
    for key, t in T.items():
        if not t['n']: continue
        i, j = map(int, key.split('_')); ox, oz = X0 + i * TS, Z0 + j * TS; x, z, w, d = ox + ints(t['x'], 2) / 10, oz + ints(t['z'], 2) / 10, ints(t['w'], 2) / 10, ints(t['d'], 2) / 10; an = ints(t['a'], 2) / 1e4; h, kk, fc, rr = raw(t['h']).copy(), raw(t['k']).copy(), raw(t['f']).astype(int), raw(t['r']).astype(int); n = len(x); tot['houses'] += n
        o, _ = worst(x, z, w, d, an); bad = np.flatnonzero(o > .05); tot['on a street'] += len(bad); tot['deep'] += (o > 1.5).sum()
        if not len(bad): continue
        keep = np.ones(n, bool); more = []; S = [cuts(x[m], z[m], w[m], d[m], an[m]) for m in bad]; K = len(S[0][0]); A = [np.concatenate(q) for q in zip(*S)]; ang = np.repeat(an[bad], K); free = worst(A[1], A[2], A[3], A[4], ang)[0] <= .05; big = (np.minimum(A[3], A[4]) >= 2.2) & (A[3] * A[4] >= 12)
        for q, m in enumerate(bad):
            sl = slice(q * K, (q + 1) * K); good = np.flatnonzero(free[sl] & big[sl]); area = (A[3] * A[4])[sl]
            if not len(good): keep[m] = False; tot['taken away'] += 1; continue
            g = good[np.argmax(area[good])]; side = A[0][sl][g]; was = w[m] * d[m]; x[m], z[m], w[m], d[m] = (A[p][sl][g] for p in (1, 2, 3, 4)); tot['cut'] += 1; tot['cut by more than a third'] += area[g] < was * .66
            back = good[(A[0][sl][good] == side ^ 1) & (area[good] >= 60)]
            if len(back): p = back[np.argmax(area[back])]; more.append([A[1][sl][p], A[2][sl][p], A[3][sl][p], A[4][sl][p], an[m], h[m], kk[m]]); tot['second half kept'] += 1
        ch = bad[keep[bad]]; fc[ch], rr[ch] = facing(x[ch], z[ch], w[ch], d[ch], an[ch]) if len(ch) else (fc[ch], rr[ch])
        if more: M = np.array(more); f2, r2 = facing(*M[:, :5].T); x, z, w, d, an, h, kk = (np.r_[p, M[:, q]] for q, p in enumerate((x, z, w, d, an, h, kk))); fc, rr = np.r_[fc, f2], np.r_[rr, r2]; keep = np.r_[keep, np.ones(len(M), bool)]
        new = np.cumsum(keep) - 1; t['s'] = [[int(new[q[0]]), *q[1:]] for q in t['s'] if keep[q[0]]]; q = np.flatnonzero(keep); R1 = lambda v: np.round(v).astype(np.int64)
        t.update(n=len(q), x=pack(planes(R1((x[q] - ox) * 10))), z=pack(planes(R1((z[q] - oz) * 10))), w=pack(planes(R1(w[q] * 10))), d=pack(planes(R1(d[q] * 10))), a=pack(planes(R1(an[q] * 1e4))), h=pack(h[q].astype(np.uint8)), k=pack(kk[q].astype(np.uint8)), f=pack(fc[q].astype(np.uint8)), r=pack(rr[q].astype(np.uint8))); changed = True
    if changed and WRITE: json.dump(T, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(dict(tot))
