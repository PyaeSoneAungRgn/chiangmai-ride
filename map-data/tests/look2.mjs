// pictures only: bends in each vehicle, near walls, tall vehicles behind the walker, maps, settings
export default async ({ p, run, shot }) => {
  const pic = async n => { await run(() => __ride.frame()); await shot(n); };
  await run(() => {
    window.begin = async (id = 'gate') => { const R = __ride, st = R.st; R.set.set('play', 'chill'); R.set.set('play', 'naughty'); R.set.set('traffic', 0); R.timeAt(10); R.set.v.weather = 'clear'; R.weather.jump(); for (const k in R.keys) R.keys[k] = 0; const m = R.SIGHTS.find(q => q.id === id); await R.rideFrom(m.x, m.z); st.v = 0; for (let i = 0; i < 20; i++) R.step(.04); R.world.update(R.P.x, R.P.z, 0, true); };
    window.off = () => { const R = __ride; R.keys.down = 1; for (let i = 0; i < 60 && R.st.v > .2; i++) R.step(.04); R.keys.down = 0; R.use(); for (let i = 0; i < 90 && R.st.mode !== 'foot'; i++) R.step(.03); };
    window.got = (kind) => { const R = __ride, w = R.walker, q = R.path.pos(R.st.s + 8, R.path.laneOff(R.st.s, 'car'), {}), c = R.fresh(kind); c.place(q.x, q.y, q.z, q.head, 0); c.sit(false); R.left.push(c); const W = c.wide + .7; w.stand(c.x - W * Math.cos(c.h), c.y, c.z + W * Math.sin(c.h), c.h); R.step(.03); R.use(); for (let i = 0; i < 200 && R.st.mode !== 'ride'; i++) R.step(.03); return c; };
    window.road = async (test, near = 0) => { const R = __ride, c = R.city; let n = -1, bd = 1e9; for (let e = 0; e < c.E; e++) { if (!test(e, c)) continue; const i = c.at[e], d = Math.hypot(c.X[i] - R.P.x, c.Z[i] - R.P.z); if (d > near && d < bd) { bd = d; n = e; } } R.setPath(n, 1, Math.min(40, c.len[n] / 3)); R.st.v = 0; R.st.rel = 0; R.step(.03); await R.world.settle(R.P.x, R.P.z, () => { }); R.setSnap(); for (let i = 0; i < 20; i++) R.step(.03); return [n, c.title(n), +c.half(n).toFixed(1)]; };
  });
  for (const k of (process.env.KINDS || '4,3,0,1').split(',').map(Number)) { // swerving at speed
    const r = await run(async k => { const R = __ride, st = R.st; await begin('gate'); await road((e, c) => !c.f[e] && c.c[e] <= 3 && c.len[e] > 400 && c.half(e) > 3.4, 400); off(); got(k); R.keys.up = 1; for (let i = 0; i < 170; i++) R.step(.03); R.keys.up = 1; let roll = 0, rate = 0; R.keys.right = 1; for (let i = 0; i < 16; i++) { R.step(1 / 30); roll = Math.max(roll, Math.abs(R.bike.root.rotation.z), Math.abs(R.bike.body?.rotation.z || 0)); rate = Math.max(rate, Math.abs(st.rate)); } return [R.bike.kind, st.v * 3.6 | 0, +roll.toFixed(3), +rate.toFixed(2), +st.off.toFixed(1), Object.keys(R.bike).join(' ').slice(0, 400)]; }, k); console.log('bend', JSON.stringify(r)); await pic('bend' + k);
    await run(() => { const R = __ride; R.keys.right = 0; R.keys.left = 1; for (let i = 0; i < 22; i++) R.step(1 / 30); }); await pic('bendl' + k);
    await run(async k => { const R = __ride, st = R.st; R.keys.left = R.keys.up = 0; await road((e, c) => c.c[e] === 5 && c.len[e] > 90 && c.half(e) < 2.6, 0); for (let i = 0; i < 10; i++) R.step(.03); R.keys.up = 1; for (let i = 0; i < 60; i++) R.step(.03); R.keys.up = 0; }, k); await pic('lane' + k);
    await run(() => { off(); const R = __ride; for (let i = 0; i < 20; i++) R.step(.03); }); await pic('out' + k);
  }
};
