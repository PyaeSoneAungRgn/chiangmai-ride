// The scooter's radio: three made-up stations with music written for this game (see open-world/radio in the project folder).
// Each station is one long recording that the browser plays by itself, which costs far less than making music note by note.
export const STATIONS = [
  { id: 'slow', name: 'Slow Soi', len: 313, songs: [[0, 'Moat at Midnight'], [107.4, 'Rain on a Tin Roof'], [220.4, 'Last Coffee in Nimman']] },
  { id: 'lanna', name: 'Khantoke Radio', len: 407, songs: [[0, 'Morning at the Market'], [147.3, 'Lanterns over the Ping'], [271.6, 'Dance under the Yang Trees']] },
  { id: 'fast', name: 'Full Throttle', len: 167, songs: [[0, 'Red Truck Boogie'], [58.2, 'Too Fast for This Soi'], [114.2, 'Chilli on the Throttle']] },
];
export class Radio {
  constructor(sound, changed) { this.sound = sound; this.changed = changed; this.id = 'off'; this.files = {}; this.failed = false; } // changed(): the station or the song is another one now
  get station() { return STATIONS.find(s => s.id === this.id); }
  get song() { const s = this.station; if (!s) return ''; const t = this.ready ? this.el.currentTime : Date.now() / 1000 % s.len; return s.songs.findLast(x => t >= x[0])?.[1] || s.songs[0][1]; }
  next() { return [...STATIONS.map(s => s.id), 'off'][(STATIONS.findIndex(s => s.id === this.id) + 1) % (STATIONS.length + 1)]; } // off comes last, then the first station again
  tune(id) { if (id === this.id) return; this.id = id; this.ready = this.failed = false; this.el?.pause(); this.play(true); this.tell(); }
  tell() { const n = this.song; this.last = n; this.changed(); }
  // called at every touch and key too: browsers only let a page play sound after one
  async play(tuning) {
    const c = this.sound.ctx, id = this.id; this.sound.loop = false; if (!c || !this.el && !this.connect(c)) return; if (id === 'off' || !this.sound.on || document.hidden) { this.el.pause(); return; } if (this.failed) { this.sound.loop = true; return; }
    if (this.ready) { if (this.el.paused) this.el.play().catch(() => { }); return; } if (this.busy === id) return; this.busy = id; const t = c.currentTime; this.gain.gain.cancelScheduledValues(t); this.gain.gain.setValueAtTime(0, t); if (tuning) this.sound.hiss(.05, .5, 1500, 3200, 'bandpass');
    try {
      const url = this.files[id] ||= URL.createObjectURL(new Blob([await fetch(`radio/${id}.mp3`).then(r => { if (!r.ok) throw r; return r.arrayBuffer(); })], { type: 'audio/mpeg' })); if (this.id !== id) return;
      await new Promise((y, n) => { this.el.onloadedmetadata = y; this.el.onerror = n; this.el.src = url; }); if (this.id !== id) return;
      this.el.currentTime = Date.now() / 1000 % this.station.len; this.ready = true; this.gain.gain.setTargetAtTime(1, c.currentTime + .15, .25); this.tell(); this.busy = null; this.play();
    } catch { if (this.id === id) { delete this.files[id]; this.failed = true; this.sound.loop = true; } } finally { if (this.busy === id) this.busy = null; }
  }
  connect(c) {
    const el = this.el = new Audio(); el.loop = true; el.preload = 'auto'; this.gain = c.createGain(); c.createMediaElementSource(el).connect(this.gain).connect(this.sound.radio); el.ontimeupdate = () => { if (this.ready && this.song !== this.last) this.tell(); };
    return true;
  }
  rest() { this.el?.pause(); } // the page is hidden
}
