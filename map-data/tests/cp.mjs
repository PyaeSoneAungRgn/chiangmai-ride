// the room screen on its own: does it fit a small screen, in both languages
export default async ({ p, shot, run }) => {
  const m = async n => { await p.waitForTimeout(250); const a = await run(() => { const e = document.getElementById('company'), r = e.getBoundingClientRect(); return { scroll: e.scrollHeight - e.clientHeight, wide: e.scrollWidth <= e.clientWidth + 1, in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, cut: [...e.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent) }; }); console.log(a.wide && a.in && !a.cut.length ? 'ok  ' : 'FAIL', n, JSON.stringify(a)); await shot(n); };
  await run(() => { __ride.openPanel('company'); }); await m('make'); await run(() => { document.getElementById('company').scrollTop = 9999; }); await m('makeEnd'); await run(() => { __ride.openPanel(null); __ride.set.set('lang', 'th'); __ride.openPanel('company'); }); await m('makeTh');
};
