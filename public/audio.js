// The engine, wind, crickets, rain and crashes are made in the browser. Music comes from radio.js; the four-chord loop here only plays if a station can't load.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.vol = { all: 1, music: 1, fx: 1 }; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.master = c.createGain(); this.master.gain.value = this.level(); const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    // the room around the music: four soft echoes that feed back into themselves, far less work than a recorded room
    this.verb = c.createGain(); this.verb.gain.value = .3; for (const [t, side] of [[.0797, -.7], [.1091, .7], [.1373, -.35], [.1733, .35]]) { const d = c.createDelay(.3), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.(); d.delayTime.value = t; f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = .72; this.verb.connect(d); d.connect(f).connect(g).connect(d); if (p) { p.pan.value = side; f.connect(p).connect(this.master); } else f.connect(this.master); }
    this.music = c.createGain(); this.music.gain.value = .55 * this.vol.music; this.fx = c.createGain(); this.fx.gain.value = this.vol.fx; this.fx.connect(this.master); this.music.connect(this.master); this.music.connect(this.verb); this.radio = c.createGain(); this.radio.gain.value = .8 * this.vol.music; this.radio.connect(this.master);
    // engine
    this.eg = c.createGain(); this.eg.gain.value = 0; const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = c.createOscillator(); this.o2.type = 'triangle'; this.o1.connect(lp); this.o2.connect(lp); lp.connect(this.eg).connect(this.fx); this.o1.start(); this.o2.start();
    // wind
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(); n.buffer = nb; n.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 500; this.wf.Q.value = .5; this.wg = c.createGain(); this.wg.gain.value = 0; n.connect(this.wf).connect(this.wg).connect(this.fx); n.start();
    // crickets
    this.cg = c.createGain(); this.cg.gain.value = 0; this.cg.connect(this.fx); for (const [f, r] of [[4300, 17], [4720, 13]]) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.frequency.value = f; l.type = 'square'; l.frequency.value = r; lg.gain.value = .5; g.gain.value = .5; l.connect(lg).connect(g.gain); o.connect(g).connect(this.cg); o.start(); l.start(); }
    // rain: the same noise, lighter and higher
    this.rf = c.createBiquadFilter(); this.rf.type = 'highpass'; this.rf.frequency.value = 1400; this.rg = c.createGain(); this.rg.gain.value = 0; n.connect(this.rf).connect(this.rg).connect(this.fx); this.noise = nb;
    this.beat = 0; this.next = c.currentTime + .15; this.timer = setInterval(() => this.tick(), 120);
  }
  note(f, t, len, vol, type = 'triangle', cut = 1800) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (len > 2 ? .7 : .008)); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(l).connect(g).connect(this.music); o.start(t); o.stop(t + len + .05); }
  tick() {
    const c = this.ctx; if (!this.loop || !this.on || c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + .05; const hz = m => 440 * 2 ** ((m - 69) / 12), step = 60 / 74 / 2;
    const chords = [[53, 60, 64, 69], [52, 59, 62, 67], [50, 57, 60, 65], [48, 55, 59, 64]], pent = [72, 74, 76, 79, 81, 84, 86];
    while (this.next < c.currentTime + .4) {
      const t = this.next, b = this.beat % 16, ch = chords[(this.beat / 16 | 0) % 4];
      if (b === 0) { ch.forEach((m, i) => this.note(hz(m), t + i * .03, step * 17, .055, 'triangle', 900)); this.note(hz(ch[0] - 12), t, step * 7, .13, 'sine', 400); } if (b === 10) this.note(hz(ch[0] - 12), t, step * 5, .09, 'sine', 400);
      if (Math.random() < (b % 4 === 0 ? .62 : b % 2 === 0 ? .4 : .16)) { this.last = Math.max(0, Math.min(6, (this.last ?? 3) + (Math.random() * 5 | 0) - 2)); const f = hz(pent[this.last]), w = t + (b % 2 ? .045 : 0); this.note(f, w, 1.3, .075, 'triangle', 2600); this.note(f * 2, w, .5, .018, 'sine', 5000); }
      if (b % 4 === 2) this.hat(t, .02); if (b % 8 === 4) this.hat(t, .035, 1800); this.next += step; this.beat++;
    }
  }
  hat(t, v, f = 6500) { const c = this.ctx, n = c.createBufferSource(), b = this.hb || (this.hb = (() => { const q = c.createBuffer(1, c.sampleRate * .1, c.sampleRate), d = q.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4; return q; })()), g = c.createGain(), h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = f; n.buffer = b; g.gain.value = v; n.connect(h).connect(g).connect(this.music); n.start(t); }
  shutter() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hat(t, .5, 2500); this.hat(t + .09, .4, 1800); }
  chime() { if (!this.ctx) return; const t = this.ctx.currentTime; [76, 81, 84].forEach((m, i) => this.note(440 * 2 ** ((m - 69) / 12), t + i * .11, 1.6, .09, 'sine', 5000)); }
  rain(k) { if (this.ctx) this.rg.gain.setTargetAtTime(k * .05, this.ctx.currentTime, .6); }
  thunder() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + 1.2 + Math.random() * 2, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .5; f.type = 'lowpass'; f.frequency.setValueAtTime(320, t); f.frequency.exponentialRampToValueAtTime(60, t + 4.5); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + .12); g.gain.exponentialRampToValueAtTime(.12, t + 1); g.gain.exponentialRampToValueAtTime(.24, t + 1.6); g.gain.exponentialRampToValueAtTime(.0006, t + 5); s.connect(f).connect(g).connect(this.fx); s.start(t); s.stop(t + 5.1); }
  // ---- Naughty mode. hiss: a burst of noise, ring: a struck piece of metal
  hiss(vol, len, from, to, type = 'lowpass', wait = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + len + .02); }
  ring(f, vol, len, wait = 0, type = 'sine') { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(this.fx); o.start(t); o.stop(t + len + .02); }
  thud(k) { this.hiss(.5 * k, .16, 420, 70); this.ring(62, .35 * k, .16); }
  scrape(k) { this.hiss(.1 * k, .12, 2600, 1700, 'bandpass'); }
  splash() { this.hiss(.5, .9, 1800, 260); this.hiss(.22, 1.3, 3800, 900, 'bandpass', .08); }
  crash(k, kind) { this.hiss(.75 * k, .4, kind === 'tree' ? 1100 : 3200, 90); this.ring(55, .6 * k, .28); if (kind === 'tree' || kind === 'bank') { this.hiss(.18 * k, .7, 4200, 2200, 'bandpass', .05); return; } for (const [f, l] of [[311, .5], [523, .38], [829, .3], [1370, .2]]) this.ring(f * (.95 + Math.random() * .1), .06 * k, l, 0, 'triangle'); if (kind === 'car') this.hiss(.16 * k, .5, 6500, 3200, 'highpass', .05); }
  honk(small) { for (const w of [0, .24]) for (const f of small ? [620] : [392, 494]) this.beep(f, w, w ? .34 : .13, small ? .035 : .045); }
  beep(f, wait, len, vol) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 1500; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + len); g.gain.exponentialRampToValueAtTime(.0004, t + len + .06); o.connect(l).connect(g).connect(this.fx); o.start(t); o.stop(t + len + .08); }
  drive(v, gas, night) { if (!this.ctx) return; const t = this.ctx.currentTime, f = 44 + v * 3.5 + gas * 6; this.o1.frequency.setTargetAtTime(f, t, .12); this.o2.frequency.setTargetAtTime(f * 2.01, t, .12); this.lp.frequency.setTargetAtTime(170 + v * 13 + gas * 120, t, .15); this.eg.gain.setTargetAtTime(.028 + v * .0012 + gas * .014, t, .2); this.wg.gain.setTargetAtTime(Math.min(.07, v * v * .00013), t, .4); this.cg.gain.setTargetAtTime(night * .006, t, 1); }
  level() { return this.on ? .8 * this.vol.all * (this.quiet ? .3 : 1) : 0; }
  ease(t) { if (this.ctx) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, t); }
  set(on) { this.on = on; this.ease(.15); }
  hush(q) { this.quiet = q; this.ease(.3); }
  volume(v) { this.vol = { all: v.all / 100, music: v.music / 100, fx: v.fx / 100 }; if (!this.ctx) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(.55 * this.vol.music, t, .1); this.radio.gain.setTargetAtTime(.8 * this.vol.music, t, .1); this.fx.gain.setTargetAtTime(this.vol.fx, t, .1); this.ease(.1); }
}
