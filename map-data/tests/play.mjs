// Naughty mode played like a person would, with normal traffic: ride, get off at speed, walk into the road, wait for something, go to its side, take it, drive, get out, take the next. AT=x,z start, N= how many vehicles, SEED
const AT = (process.env.AT || '').split(',').map(Number), N = +(process.env.N || 3);
export default async ({ p, run, shot }) => {
  const pic = async n => { await run(() => __ride.frame()); await shot(n); };
  await run(async at => { const R = __ride, st = R.st; R.set.set('play', 'naughty'); R.timeAt(10); R.set.v.weather = 'clear'; R.weather.jump(); const m = at.length > 1 ? { x: at[0], z: at[1] } : R.SIGHTS.find(q => q.id === 'gate'); await R.rideFrom(m.x, m.z); window.log = []; window.T = 0;
    window.go = (sec, dt = 1 / 30) => { for (let i = 0; i < sec / dt; i++) { R.step(dt); T += dt; } };
    window.wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); window.none = () => { for (const k in R.keys) R.keys[k] = 0; };
    // walks with the steering keys towards a point; true when there
    window.to = (x, z, near) => { const w = R.walker, a = wrap(Math.atan2(x - w.x, z - w.z) - w.h), d = Math.hypot(x - w.x, z - w.z); R.keys.left = a > .12 ? 1 : 0; R.keys.right = a < -.12 ? 1 : 0; R.keys.up = d > near && Math.abs(a) < .9 ? 1 : 0; R.keys.down = 0; return d <= near; };
  }, AT);
  const say = async t => { const r = await run(() => { const R = __ride, w = R.walker; return `${T.toFixed(1)}s ${R.st.mode} ${R.bike ? 'in ' + R.bike.kind : 'on foot ' + w.act} v ${R.st.v.toFixed(1)} ${document.getElementById('road').textContent} | ${document.getElementById('toast').textContent}`; }); console.log(t, '|', r); };
  // rides a little, then presses the key at speed
  await run(() => { __ride.keys.up = 1; go(9); none(); }); await say('rides'); await pic('p0-ride'); await run(() => { __ride.use(); }); const off = await run(() => { const t0 = T; while (__ride.st.mode !== 'foot' && T - t0 < 15) go(.1); return T - t0; }); await say(`got off after ${off.toFixed(1)} s`); await pic('p1-off');
  for (let n = 0; n < N; n++) {
    let r = await run(() => { // to the middle of the lane, then wait for something that stops
      const R = __ride, w = R.walker, st = R.st, t0 = T; let phase = 'lane', target = null, seen = 0; while (T - t0 < 120) {
        if (st.mode !== 'foot') { go(.1); if (st.mode === 'swap') continue; }
        const near = R.traffic.filter(t => t.path && Math.hypot(t.x - w.x, t.z - w.z) < 60).sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z)), stop = near.find(t => t.now < 2 && Math.hypot(t.x - w.x, t.z - w.z) < 9);
        if (near.length && !seen) seen = T - t0;
        if (stop) { target = stop; break; }
        const o = R.path.laneOff(st.s, 'car'), cars = [R.own, ...R.left].filter(r => r !== R.bike), clear = q => cars.every(r => Math.hypot(r.x - q.x, r.z - q.z) > 11); let q = null; for (const a of [0, 6, -6, 12, -12, 18, -18, 24, -24]) { const z = R.path.pos(Math.max(1, st.s + a), o, {}); if (!q || clear(z) && !clear(q)) q = { x: z.x, z: z.z, dx: z.dx, dz: z.dz }; if (clear(q)) break; } if (to(q.x, q.z, .5)) { none(); const a = wrap(Math.atan2(-q.dx, -q.dz) - w.h); R.keys.left = a > .3 ? 1 : 0; R.keys.right = a < -.3 ? 1 : 0; } go(1 / 15); }
      none(); window.G = target; return { waited: +(T - t0).toFixed(1), seen: +seen.toFixed(1), kind: target?.kind, near: target ? +Math.hypot(target.x - w.x, target.z - w.z).toFixed(1) : null }; });
    await say(`${n}: something stopped ${JSON.stringify(r)}`); await pic(`p${n}a-stops`); if (r.kind === undefined) break;
    r = await run(() => { const R = __ride, w = R.walker, st = R.st, t0 = T; let shown = null; while (T - t0 < 25 && st.mode === 'foot') { const t = G, s = Math.atan2(t.hx, t.hz), sn = Math.sin(s), c = Math.cos(s), W = (t.kind === 1 || t.kind === 2 || t.kind === 5 ? .4 : .9) + .45, side = (w.x - t.x) * c - (w.z - t.z) * sn > 0 ? 1 : -1, l = side * W, ahead = (w.x - t.x) * sn + (w.z - t.z) * c, lat = (w.x - t.x) * c - (w.z - t.z) * sn, corner = Math.abs(lat) < W - .2 && Math.abs(ahead) > t.len / 2 ? Math.sign(ahead) * (t.len / 2 + .7) : .3; to(t.x + l * c + corner * sn, t.z - l * sn + corner * c, .35); if (!document.getElementById('use').hidden) { shown = document.getElementById('use').textContent; break; } go(1 / 15); } none(); return { sec: +(T - t0).toFixed(1), shown, act: w.act }; });
    await say(`   at its side ${JSON.stringify(r)}`); await pic(`p${n}b-side`); if (!r.shown) continue; await run(() => { __ride.use(); go(.45); }); await pic(`p${n}c-out`); await run(() => go(.6)); await pic(`p${n}d-in`);
    r = await run(() => { const t0 = T; while (__ride.st.mode === 'swap' && T - t0 < 12) go(.1); return +(T - t0 + 1.05).toFixed(1); }); await say(`   seated after ${r} s`); await pic(`p${n}e-seat`);
    r = await run(() => { const R = __ride, st = R.st, t0 = T, c0 = st.crashes || 0; let far = 0, top = 0; R.keys.up = 1; while (T - t0 < 14) { R.keys.left = R.keys.right = 0; const x0 = R.P.x, z0 = R.P.z; go(1 / 15); far += Math.hypot(R.P.x - x0, R.P.z - z0); top = Math.max(top, st.v * 3.6); } none(); return { far: far | 0, top: top | 0, crashes: (st.crashes || 0) - c0, hurt: R.bike?.hurt || 0, dead: !!R.bike?.dead }; }); await say(`   drove ${JSON.stringify(r)}`); await pic(`p${n}f-drive`);
    await run(() => { const R = __ride, t0 = T; while (T - t0 < 30 && R.st.mode !== 'foot') { if (R.st.mode === 'ride' && !R.st.leave) R.use(); go(.1); } }); await say('   out'); await pic(`p${n}g-out`);
  }
};
