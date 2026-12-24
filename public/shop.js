// What baht is for: helmets and motorbikes. Everything that was free stays free; only the things with a price in look.js have to be bought, once.
import { PARTS, PRICE } from './look.js';
import { baht } from './jobs.js';
import { t as say, teach } from './lang.js';
teach({
  'Motorbike': 'มอเตอร์ไซค์', 'Colour': 'สีรถ', 'City scooter': 'สกู๊ตเตอร์', 'Cub': 'รถคับ', 'Big scooter': 'บิ๊กสกู๊ตเตอร์', 'Trail bike': 'รถวิบาก', 'Roadster': 'รถคลาสสิก', 'Sport bike': 'สปอร์ตไบค์', 'Durian': 'ทุเรียน', 'Straw hat': 'งอบ', 'Shark': 'ฉลาม', 'Songkran bucket': 'ถังสงกรานต์', 'Unicorn': 'ยูนิคอร์น', 'Panda': 'แพนด้า', 'Sky lantern': 'โคมลอย', 'Astronaut': 'นักบินอวกาศ', 'Naga': 'พญานาค',
  'Helmets to buy': 'หมวกในร้าน', '{0} helmet': 'หมวก{0}', 'Buy for {0}': 'ซื้อ {0}', 'You have {0}.': 'คุณมี {0}', '{0} more to go.': 'ขาดอีก {0}', 'Earn baht': 'หาเงิน', 'It’s yours!': 'เป็นของคุณแล้ว!', '{0}, {1}': '{0} {1}', 'Speed': 'ความเร็ว', 'Pull': 'แรงดึง', 'Bends': 'เข้าโค้ง',
  'Easy and friendly.': 'ขี่ง่าย เป็นกันเอง', 'Light, and it turns on a coin.': 'เบา เลี้ยวคล่อง', 'Smooth, with room to sit back.': 'นุ่ม นั่งสบาย', 'It doesn’t mind leaving the road.': 'ลงทางดินก็ไม่หวั่น', 'A deep, strong pull.': 'แรงดี เสียงทุ้ม', 'The fastest of them all.': 'เร็วที่สุดในร้าน',
  '{0}: you can buy it now.': '{0} ซื้อได้แล้ว', '{0}: {1} more to go.': '{0} ขาดอีก {1}', 'You have': 'คุณมี', 'Spend it on helmets and motorbikes': 'เอาไปซื้อหมวกและมอเตอร์ไซค์', 'See the shop': 'ไปที่ร้าน',
});
const ALL = Object.entries(PRICE).flatMap(([id, L]) => Object.entries(L).map(([n, price]) => ({ id, n: +n, price, key: id + n }))).sort((a, b) => a.price - b.price);
export class Shop {
  constructor(o) { // o: {store, purse() what the player has, pay(n) takes it, sound}
    Object.assign(this, o); this.mine = new Set(o.store.get('owned', [])); this.wish = o.store.get('wish', null); // wish: what was tried on last and was still too dear
  }
  price(id, n) { return PRICE[id]?.[n] || 0; }
  has(id, n) { return !this.price(id, n) || this.mine.has(id + n); }
  name(id, n) { const t = say(PARTS.find(p => p[0] === id)[2][n][0]); return id === 'hat' && n !== 10 && n !== 12 ? say('{0} helmet', t) : t; }
  want(id, n) { this.wish = id + n; this.store.set('wish', this.wish); }
  buy(id, n) { const p = this.price(id, n); if (this.has(id, n) || this.purse() < p) return false; this.pay(p); this.mine.add(id + n); this.store.set('owned', [...this.mine]); if (this.wish === id + n) { this.wish = null; this.store.set('wish', null); } this.sound.cash(); return true; }
  goal(earned = 0) { // one line for after a delivery or a race: what the player can buy now, or how much is still missing. earned: how much has just come in
    const have = this.purse(), L = ALL.filter(q => !this.mine.has(q.key)), wish = L.find(q => q.key === this.wish), now = L.filter(q => q.price <= have && q.price > have - earned).at(-1); if (wish && wish.price <= have) return say('{0}: you can buy it now.', this.name(wish.id, wish.n)); if (!wish && now) return say('{0}: you can buy it now.', this.name(now.id, now.n)); const q = wish || L.find(q => q.price > have); return q ? say('{0}: {1} more to go.', this.name(q.id, q.n), baht(q.price - have)) : '';
  }
}
