// real key presses and taps with the clock running
export default async ({ p, shot, run }) => {
  const S = n => run(n => { const q = __ride.st; return n + ' ' + JSON.stringify({ mode: q.mode, v: +(q.v * 3.6).toFixed(0), off: +q.off.toFixed(2), road: __ride.city.title(__ride.path.edge(q.s)), day: +q.day.toFixed(2), photos: Object.keys(q.photos).length, paused: !!q.paused, to: q.route?.place.name, x: __ride.P.x | 0, z: __ride.P.z | 0 }); }, n).then(t => console.log(t));
  const go = n => run(n => { for (let i = 0; i < n * 30; i++) __ride.step(1 / 30); __ride.frame(); }, n);
  await run(async () => { await __ride.rideFrom(-1500, 820, 0, 1); }); await S('start'); await go(4); await S('cruise');
  await p.keyboard.down('ArrowRight'); await go(.7); await p.keyboard.up('ArrowRight'); await S('steer right'); await go(2); await S('settled');
  await p.keyboard.down('ArrowUp'); await go(6); await p.keyboard.up('ArrowUp'); await S('fast');
  let k = 0; for (; k < 40; k++) { const j = await run(() => { const j = __ride.junction(); return j && { d: j.d | 0, l: !!j.left, r: !!j.right }; }); if (j && (j.l || j.r) && j.d < 60) { await shot('plates'); await p.keyboard.press(j.l ? 'q' : 'e'); console.log('junction', JSON.stringify(j)); break; } await go(1); } await S('before'); await go(7); await S('after turn key');
  for (k = 0; k < 40; k++) { const j = await run(() => { const j = __ride.junction(); return j && { d: j.d | 0, l: !!j.left, r: !!j.right }; }); if (j && (j.l || j.r) && j.d < 60) { await p.click(j.l ? '#left' : '#right'); break; } await go(1); } await S('before'); await go(8); await S('after sign tap');
  for (k = 0; k < 60; k++) { const j = await run(() => { const j = __ride.junction(); return j && { d: j.d | 0, l: !!j.left }; }); if (j && j.l && j.d < 24) { await p.keyboard.down('ArrowLeft'); await go(4); await p.keyboard.up('ArrowLeft'); break; } await go(.5); } await S('after steering left into street'); 
  await p.keyboard.press('r'); await go(7); await S('turned round'); await p.keyboard.press('p'); await go(6); await S('photo'); await shot('photo'); await p.keyboard.press('Space'); await go(.3); await S('shot'); await p.click('#go'); await go(3); await S('off again');
  await run(async () => { await __ride.at(-7600, -1800, 0, 1, 1); __ride.st.mode = 'ride'; }); await go(1); await shot('dusk'); await p.keyboard.press('Escape'); await S('paused'); await shot('pause'); await p.keyboard.press('Escape'); await S('resumed');
  await p.keyboard.press('n'); await S('map'); await p.keyboard.press('n'); await S('closed'); await p.click('#menuBtn'); await p.click('#albumBtn, #album2 >> visible=true').catch(e => console.log('album', e.message.slice(0, 80))); await shot('album');
};
