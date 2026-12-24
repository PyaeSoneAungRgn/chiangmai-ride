// Riding together. Each room is one Durable Object that passes the riders' positions on to each other. Nothing is stored:
// a room is only the people connected to it, and it is gone when the last one leaves.
import { DurableObject } from 'cloudflare:workers';

const FULL = 8;
const CODE = /^\/room\/([A-HJ-NP-Z2-9]{6})$/, PER_SECOND = 12;
const text = v => typeof v === 'string' ? [...v.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, 16).join('') : '';

export default {
  async fetch(request, env) {
    const url = new URL(request.url), code = url.pathname.match(CODE)?.[1];
    if (!code) return url.pathname.startsWith('/room') ? new Response('No such room', { status: 404 }) : env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game', { status: 426 });
    let from = ''; try { from = new URL(request.headers.get('Origin')).host; } catch { } if (from !== url.host) return new Response('Only the game can join a room', { status: 403 });
    return env.ROOMS.getByName(code).fetch(request);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.last = new Map(); this.rate = new WeakMap(); } // last: where each rider was, by number
  riders() { return this.ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]).filter(([ws, a]) => a?.id && ws.readyState === WebSocket.OPEN); }
  tell(data, but) { for (const [ws] of this.riders()) if (ws !== but) try { ws.send(data); } catch { } }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, data) {
    const now = Date.now(), r = this.rate.get(ws) || { n: 0, t: now }; if (now - r.t > 1000) { r.n = 0; r.t = now; } this.rate.set(ws, r); if (++r.n > PER_SECOND) { if (r.n > PER_SECOND * 5) ws.close(4029, 'too many messages'); return; }
    if (typeof data !== 'string' || data.length > 200) return; let m; try { m = JSON.parse(data); } catch { return; } const me = ws.deserializeAttachment();
    if (Array.isArray(m)) { // [time, x, z, height, heading, speed, lean, state]
      if (!me?.id || m.length !== 8 || !m.every(Number.isFinite)) return; this.last.set(me.id, m); this.tell(JSON.stringify([me.id, ...m]), ws); return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.hit) { // one rider ran into another: told to that rider, if both ride in Naughty mode (state 3) and are close
      const p = this.last.get(me?.id), q = this.last.get(m.hit); if (!p || !q || m.hit === me.id || p[7] !== 3 || q[7] !== 3 || Math.hypot(p[1] - q[1], p[2] - q[2]) > 60 || !Array.isArray(m.a) || m.a.length !== 5 || !m.a.every(Number.isFinite)) return;
      for (const [to, a] of this.riders()) if (a.id === m.hit) to.send(JSON.stringify({ hit: me.id, a: m.a })); return;
    }
    const n = text(m.n) || 'Rider', c = Number.isInteger(m.c) && m.c >= 0 && m.c < 36 ? m.c : 0, l = typeof m.l === 'string' && /^[0-9a-z]{1,16}$/.test(m.l) ? m.l : ''; // l: the rider's look, a letter or digit for each choice
    if (me?.id) { ws.serializeAttachment({ ...me, n, c, l }); this.tell(JSON.stringify({ in: { id: me.id, n, c, l } }), ws); return; } // a new name or colour
    const k = typeof m.k === 'string' ? m.k.slice(0, 40) : ''; let all = this.riders(), old = k && all.find(([, a]) => a.k === k); // the same player again after a lost connection takes back their place
    if (old) { old[0].serializeAttachment(null); old[0].close(4001, 'joined again'); all = all.filter(q => q !== old); } if (all.length >= FULL) { ws.close(4008, 'full'); return; }
    let id = old?.[1].id; if (!id) { id = 1; while (all.some(([, a]) => a.id === id)) id++; this.last.delete(id); }
    ws.serializeAttachment({ id, n, c, l, k }); ws.send(JSON.stringify({ you: id, all: all.map(([, a]) => ({ id: a.id, n: a.n, c: a.c, l: a.l, p: this.last.get(a.id) })) })); this.tell(JSON.stringify({ in: { id, n, c, l, new: old ? 0 : 1 } }), ws);
  }

  gone(ws) { const me = ws.deserializeAttachment(); if (!me?.id) return; ws.serializeAttachment(null); this.last.delete(me.id); this.tell(JSON.stringify({ out: me.id }), ws); }
  webSocketClose(ws) { this.gone(ws); try { ws.close(); } catch { } }
  webSocketError(ws) { this.gone(ws); }
}
