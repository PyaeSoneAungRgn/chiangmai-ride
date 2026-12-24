export default async ({ p, run }) => {
  const ok = (n, v, x = '') => console.log(v ? 'ok' : 'FAIL', n, x), tx = s => run(s => document.querySelector(s).textContent, s);
  await run(() => __ride.set.set('lang', 'th')); ok('thai home', /เชียงใหม่/.test(await tx('.menu h1')) && await run(() => document.documentElement.lang === 'th'));
  await p.reload(); await p.waitForFunction(() => window.__ride && !document.getElementById('startMap').disabled, null, { timeout: 40000 }); ok('kept after reload', /เชียงใหม่/.test(await tx('.menu h1')));
  await p.click('#startMap'); for (const q of ['ท่าแพ', 'นิมมาน', 'Suthep', 'แม่ริม', 'หางดง']) { await p.fill('#find', q); await p.waitForTimeout(350); const r = await run(() => [...document.querySelectorAll('#hits li')].slice(0, 3).map(e => e.textContent)); ok('search ' + q, r.length && !/ไม่พบ|ไม่มี/.test(r[0]), r.join(' / ')); }
  await run(() => { __ride.set.set('lang', 'en'); }); await p.fill('#find', 'nimman'); await p.waitForTimeout(350); ok('english search', /Nimman/i.test(await run(() => document.querySelector('#hits').textContent)));
  ok('back to English', await tx('.menu h1') === 'Chiang Mai ride' && !/[\u0e00-\u0e7f]/.test(await run(() => [...document.querySelectorAll('#menu button:not([lang]),#pause button,#home button:not([lang])')].map(b => b.textContent).join())));
  await run(() => { try { localStorage.clear(); } catch {} });
  const c = await p.context().browser().newContext({ locale: 'th-TH' }), q = await c.newPage(); await q.goto(p.url()); await q.waitForFunction(() => document.querySelector('.menu h1')?.textContent !== 'Chiang Mai ride', null, { timeout: 30000 }).catch(() => {}); ok('Thai browser starts in Thai', /เชียงใหม่/.test(await q.textContent('.menu h1'))); await c.close();
};
