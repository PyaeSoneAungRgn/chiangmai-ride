// pictures: settings with the new key, pause list, maps with the parked scooter, the modes text, in English and Thai
export default async ({ p, run, shot }) => {
  const pic = async n => { await run(() => __ride.frame()); await shot(n); };
  for (const L of ['en', 'th']) {
    await run(async L => { const R = __ride, st = R.st; R.set.set('lang', L); R.set.set('play', 'chill'); R.set.set('play', 'naughty'); R.set.set('traffic', 0); R.timeAt(10); const m = R.SIGHTS.find(q => q.id === 'gate'); await R.rideFrom(m.x, m.z); R.keys.down = 1; for (let i = 0; i < 40; i++) R.step(.04); R.keys.down = 0; R.use(); for (let i = 0; i < 80; i++) R.step(.03); const w = R.walker, q = R.path.pos(st.s + 34, -R.path.half(st.s) - 1.5, {}); w.stand(q.x, q.y, q.z, q.head); for (let i = 0; i < 40; i++) R.step(.03); R.openPanel('pause'); }, L); await pic('pause-' + L);
    for (const [i, n] of [[0, 'a'], [1, 'b'], [2, 'c'], [3, 'd']]) { const t = await run(i => { if (!i) __ride.openPanel('settings'); const b = document.querySelectorAll('#setTabs button')[i]; if (!b) return null; b.click(); const row = [...document.querySelectorAll('#settings *')].find(e => !e.children.length && /Get off, get on|ลงรถ ขึ้นรถ|ลงจากรถ/.test(e.textContent)); row?.scrollIntoView({ block: 'center' }); return b.textContent + (row ? ' : ' + row.textContent : ''); }, i); console.log(L, n, t); if (t) { await p.waitForTimeout(120); await pic('set' + n + '-' + L); } }
    await run(async () => { __ride.openPanel(null); __ride.openPanel('bigmap'); await new Promise(r => setTimeout(r, 700)); }); await pic('map-' + L); await run(() => __ride.openPanel(null));
  }
};
