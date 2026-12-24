// What is delivered, who ordered it and what they say. The places are the real ones on the map; the people and their words are made up.
import { teach } from './lang.js';

// ---- things to deliver: [English, Thai, sort, words in the name of a place that sells it, where else it is sold (f: any restaurant, c: any cafe), how often]
// The sort says what time does to it: 'hot' food cools, 'cold' drinks warm up, 'fresh' things wilt, and somebody is just waiting for a 'thing'.
const LIST = [
  ['Khao soi', 'ข้าวซอย', 'hot', /khao ?so[iy]|ข้าวซอย/i, 'f', 4],
  ['Sai ua and sticky rice', 'ไส้อั่วกับข้าวเหนียว', 'hot', /sai ?(ua|oua|aua)|ไส้อั่ว|พื้นเมือง|เมืองเหนือ|northern/i, 'f', 2],
  ['Nam ngiao noodles', 'ขนมจีนน้ำเงี้ยว', 'hot', /ngiao|น้ำเงี้ยว|ขนมจีน/i, 'f', 2],
  ['Hang lay curry', 'แกงฮังเล', 'hot', /ฮังเล|hang ?l(ay|e)/i, 'f', 2],
  ['Basil pork on rice', 'ข้าวกะเพราหมูสับ', 'hot', /กะเพรา|กระเพรา|ตามสั่ง|kr?a ?pr?ao/i, 'f', 3],
  ['Crab fried rice', 'ข้าวผัดปู', 'hot', /ซีฟู้ด|อาหารทะเล|seafood|\bcrab/i, 'f', 1],
  ['Pad thai', 'ผัดไทย', 'hot', /pad ?thai|ผัดไทย/i, 'f', 3],
  ['Grilled chicken and sticky rice', 'ไก่ย่างกับข้าวเหนียว', 'hot', /ไก่ย่าง|grilled chicken/i, 'f', 2],
  ['Boat noodles', 'ก๋วยเตี๋ยวเรือ', 'hot', /เตี๋ยว|noodle|เย็นตาโฟ/i, 'f', 1],
  ['Chicken rice', 'ข้าวมันไก่', 'hot', /ข้าวมันไก่|chicken rice|hainan/i],
  ['Pork leg on rice', 'ข้าวขาหมู', 'hot', /ขาหมู|pork leg/i],
  ['Pork porridge', 'โจ๊กหมู', 'hot', /โจ๊ก|congee|porridge|ข้าวต้ม/i],
  ['Fried meatballs', 'ลูกชิ้นทอด', 'hot', /ลูกชิ้น|meat ?ball/i],
  ['Grilled pork skewers', 'หมูปิ้ง', 'hot', /หมูปิ้ง|skewer/i],
  ['Hot pot for four', 'ชุดชาบูสำหรับสี่คน', 'hot', /ชาบู|สุกี้|หมูกระทะ|จิ้มจุ่ม|shabu|suki|hot ?pot/i],
  ['Breakfast eggs', 'ไข่กระทะ', 'hot', /ไข่กระทะ|breakfast|brunch/i],
  ['Pork satay', 'หมูสะเต๊ะ', 'hot', /สะเต๊ะ|satay/i, 'f', 1],
  ['Tom yum soup', 'ต้มยำกุ้ง', 'hot', /ต้มยำ|tom ?yum/i, 'f', 2],
  ['Fried chicken', 'ไก่ทอด', 'hot', /ไก่ทอด|fried chicken|\bkfc\b/i],
  ['Pizza', 'พิซซ่า', 'hot', /pizz|พิซซ่า|italian|trattoria|ristorante/i],
  ['Burger and fries', 'เบอร์เกอร์กับเฟรนช์ฟรายส์', 'hot', /burger|เบอร์เกอร์|mcdonald/i],
  ['Steak and chips', 'สเต๊กกับมันทอด', 'hot', /steak|สเต็ก|สเต๊ก/i],
  ['Ramen', 'ราเมน', 'hot', /ramen|ราเมน/i],
  ['Dim sum', 'ติ่มซำ', 'hot', /dim ?sum|ติ่มซำ|dumpling|เกี๊ยว/i],
  ['Butter chicken and naan', 'แกงไก่เนยกับแป้งนาน', 'hot', /\bindian?\b|tandoor|masala|taj ?mahal|bombay|mumbai|delhi|punjab|อินเดีย/i],
  ['Beef pho', 'เฝอเนื้อ', 'hot', /\bpho\b|vietnam|เวียดนาม/i],
  ['Burrito', 'เบอร์ริโต', 'hot', /mexic|\btacos?\b|burrito|cantina|เม็กซิ/i],
  ['Falafel wrap', 'แรปฟาลาเฟล', 'fresh', /hummus|falafel|kebab|shawarma|leban|israel|turkish/i],
  ['Bibimbap', 'บิบิมบับ', 'hot', /korea|bibimbap|เกาหลี/i],
  ['Banana roti', 'โรตีกล้วย', 'hot', /\broti\b|โรตี|halal|ฮาลาล|มุสลิม/i, 'f', 1],
  ['Papaya salad', 'ส้มตำ', 'fresh', /ส้มตำ|ตำ|som ?t[au]m|papaya|อีสาน|isaa?n/i, 'f', 3],
  ['Mango sticky rice', 'ข้าวเหนียวมะม่วง', 'fresh', /mango|มะม่วง/i, 'f', 2],
  ['Sweet rice balls', 'บัวลอยไข่หวาน', 'fresh', /บัวลอย|ขนมหวาน|dessert/i],
  ['Sushi', 'ซูชิ', 'fresh', /sushi|ซูชิ|japan|izakaya|ญี่ปุ่น/i],
  ['Veggie spring rolls', 'ปอเปี๊ยะผัก', 'fresh', /vegan|vegetarian|มังสวิรัติ|อาหารเจ|salad|สลัด/i],
  ['Iced Thai tea', 'ชาไทยเย็น', 'cold', /\btea\b|ชาไทย|ชาพะยอม|ชาตรามือ/i, 'c', 3],
  ['Iced latte', 'ลาเต้เย็น', 'cold', /coffee|กาแฟ|espresso/i, 'c', 3],
  ['Cold brew', 'กาแฟสกัดเย็น', 'cold', /roast|brew/i, 'c', 1],
  ['Iced matcha', 'มัทฉะเย็น', 'cold', /matcha|มัทฉะ|ชาเขียว/i, 'c', 1],
  ['Mango smoothie', 'มะม่วงปั่น', 'cold', /smoothie|ปั่น|juice|น้ำผลไม้/i, 'c', 1],
  ['Bubble tea', 'ชานมไข่มุก', 'cold', /bubble|ไข่มุก|ชานม/i],
  ['Coconut ice cream', 'ไอศกรีมกะทิ', 'cold', /ice ?cream|gelato|ไอศกรีม|ไอติม/i, 'c', 1],
  ['Warm croissants', 'ครัวซองต์อบใหม่', 'hot', /bake(r|h)|croissant|patisserie|sourdough|เบเกอรี่|ขนมปัง|\bbread/i, 'c', 1],
  ['Birthday cake', 'เค้กวันเกิด', 'fresh', /\bcakes?\b|เค้ก|bakery|patisserie|เบเกอรี่/i, 'c', 1],
  // shops: only those whose name says what they sell
  ['Red roses', 'กุหลาบแดง', 'fresh', /flower|florist|ดอกไม้/i, 's'],
  ['Two novels', 'นิยายสองเล่ม', 'thing', /\bbooks?(tore| ?shop)?\b|หนังสือ|ซีเอ็ด|นายอินทร์/i, 's'],
  ['Cat food', 'อาหารแมว', 'thing', /\bpets?\b|สัตว์เลี้ยง/i, 's'],
  ['Hot ham and cheese toasties', 'แซนด์วิชแฮมชีสร้อนๆ', 'hot', /7-?eleven|เซเว่น/i, 's'],
  ['Phone charger', 'สายชาร์จมือถือ', 'thing', /\bphone|\bmobile\b|มือถือ/i, 's'],
  ['Silver bracelet', 'กำไลเงิน', 'thing', /\bsilver\b|เครื่องเงิน/i, 's'],
  ['Paper umbrella', 'ร่มกระดาษสา', 'thing', /umbrella|handicraft|หัตถกรรม|กระดาษสา/i, 's'],
  ['Elephant trousers', 'กางเกงช้าง', 'thing', /cloth|เสื้อผ้า|fashion|แฟชั่น|souvenir|ของฝาก/i, 's'],
  ['Repaired guitar', 'กีตาร์ที่ซ่อมเสร็จแล้ว', 'thing', /\bmusic\b|guitar|ดนตรี|กีตาร์/i, 's'],
  ['New running shoes', 'รองเท้าวิ่งคู่ใหม่', 'thing', /\bshoes?\b|รองเท้า|\bsports?\b/i, 's'],
  ['Ripe mangoes', 'มะม่วงสุก', 'fresh', /fruit|ผลไม้/i, 's'],
].map(([name, th, sort, words, at = '', often = 0]) => ({ name, th, sort, words, at, often }));
teach(Object.fromEntries(LIST.map(i => [i.name, i.th])));
const one = (L, R) => L[R() * L.length | 0];
export function itemAt(name, kind, R, last) { // what a place with this name sells: what its name promises, or something every kitchen makes
  const fits = LIST.filter(i => i.words.test(name) && (kind === 'shop' ? i.at === 's' : i.at !== 's')); if (fits.length && (kind === 'shop' || R() < .9)) return one(fits, R); if (kind === 'shop') return null;
  const L = []; for (const i of LIST) if (i.at === (kind === 'cafe' ? 'c' : 'f') && i.name !== last) for (let k = 0; k < i.often; k++) L.push(i); return one(L, R);
}

// ---- who waits for it: everybody goes by a short Thai nickname, in English letters in both languages. [names, the ways they can look (see FOLK in locals.js)]
const WHO = (names, look) => names.split(' ').map(name => ({ name, th: name, look }));
const ANY = 'Gene Namtan Safe Bow', MORE = 'Milk Boss Ice New Best First Earth Film Bee Oat Sun Nine Win Cake Tee', GIRLS = 'Ploy Fah Mint Aom Fon Nan Ning Joy Pim Fern Gift Mook Kwan', BOYS = 'Bank Ton Arm Golf Benz Tar Fluke Mark Top Max';
const young = (girl, boy) => [...WHO(ANY + ' ' + ANY + ' ' + MORE, [...girl, ...boy]), ...WHO(GIRLS, girl), ...WHO(BOYS, boy)]; // the first four come up twice as often
const HOME = [...young(['girl', 'boss', 'neighbour'], ['boy', 'office', 'dad']), ...WHO('Lek Noi Daeng Kaew Toom Maew', ['aunt']), ...WHO('Lek Noi Daeng Chai Pong Kham', ['uncle'])];
const FAR = young(['visitor'], ['guest']), SCHOOL = young(['girl', 'boss'], ['boy', 'office']), HEALTH = young(['nurse'], ['doctor']), WORK = young(['boss'], ['office']);
export const customer = (kind, R) => one({ hotel: R() < .75 ? FAR : WORK, school: SCHOOL, health: HEALTH, gov: WORK, temple: R() < .5 ? FAR : HOME, sight: R() < .5 ? FAR : HOME, travel: FAR, mall: WORK, shop: WORK }[kind] || HOME, R);
export const giver = (kind, R) => kind === 'cafe' ? 'barista' : kind === 'shop' ? 'seller' : R() < .5 ? 'cook' : 'cook2';

// ---- longer rides between places everybody in Chiang Mai knows: ids of the famous places in sights.js
export const SPECIAL = [
  { name: 'Mountain strawberries', th: 'สตรอว์เบอร์รีจากดอย', sort: 'fresh', from: 'doipui', to: 'warorot', by: 'aunt', who: ['Daeng', 'aunt'] },
  { name: 'Coffee beans from the hill farm', th: 'เมล็ดกาแฟจากไร่บนดอย', sort: 'thing', from: 'doipui', to: 'mall', by: 'seller', who: ['Milk', 'barista'] },
  { name: 'Family box of sai ua', th: 'ไส้อั่วกล่องใหญ่', sort: 'hot', from: 'warorot', to: 'airport', by: 'cook2', who: ['Bank', 'boy'], note: 'The plane leaves soon!' },
  { name: 'Handmade silver bowl', th: 'ขันเงินทำมือ', sort: 'thing', from: 'silver', to: 'gate', by: 'uncle', who: ['Bow', 'visitor', 'guest'] },
  { name: 'Marigold garlands', th: 'พวงมาลัยดาวเรือง', sort: 'fresh', from: 'warorot', to: 'srivichai', by: 'aunt', who: ['Noi', 'aunt'] },
  { name: 'Lanna paper lanterns', th: 'โคมล้านนา', sort: 'thing', from: 'warorot', to: 'kings', by: 'seller', who: ['Namtan', 'boss', 'office'] },
  { name: 'Forgotten exam notes', th: 'ชีตสอบที่ลืมไว้', sort: 'thing', from: 'uni', to: 'maejo', by: 'girl', who: ['Gene', 'girl', 'boy'], note: 'The exam starts soon!' },
  { name: 'Picnic basket', th: 'ตะกร้าปิกนิก', sort: 'fresh', from: 'jingjai', to: 'taotao', by: 'cook', who: ['Safe', 'neighbour', 'boy'] },
  { name: 'Night train khao soi', th: 'ข้าวซอยไปกินบนรถไฟ', sort: 'hot', from: 'market', to: 'station', by: 'cook2', who: ['Boss', 'guest'] },
  { name: 'Elephant snacks', th: 'กล้วยเลี้ยงช้าง', sort: 'fresh', from: 'jingjai', to: 'zoo', by: 'aunt', who: ['Golf', 'dad'] },
  { name: 'Eight life jackets', th: 'เสื้อชูชีพแปดตัว', sort: 'thing', from: 'festival', to: 'canyon', by: 'seller', who: ['Benz', 'dad'] },
  { name: 'Wedding flowers', th: 'ดอกไม้งานแต่ง', sort: 'fresh', from: 'warorot', to: 'rajapruek', by: 'aunt', who: ['Ploy', 'boss'], note: 'Everybody is waiting!' },
  { name: 'Flask of hot soup', th: 'ซุปร้อนหนึ่งกระติก', sort: 'hot', from: 'uni', to: 'view2', by: 'cook', who: ['Chai', 'uncle'] },
];
teach(Object.fromEntries(SPECIAL.map(i => [i.name, i.th])));

// ---- what they say
const T = {
  give: { any: [['Keep it flat, please!', 'ถือตรงๆ นะ อย่าเอียง!'], ['Say hello from me!', 'ฝากสวัสดีด้วยนะ!'], ['Ride slowly, eat fast!', 'ขี่ช้าๆ กินไวๆ!'], ['Second order today. Lucky day!', 'ออเดอร์ที่สองของวันนี้ เฮงๆ!'], ['Go go go! They are hungry!', 'ไปเลยๆ เขาหิวแล้ว!']],
    hot: [['Careful, it’s hot!', 'ระวังนะ ร้อน!'], ['Not spicy. Only a little. Maybe a lot.', 'ไม่เผ็ด เผ็ดนิดเดียว อาจจะเผ็ดมาก'], ['I added extra chilli. For free!', 'แถมพริกให้ ไม่คิดเงิน!'], ['Straight from the pan!', 'เพิ่งยกลงจากเตาเลย!']], cold: [['Before the ice melts!', 'ไปก่อนน้ำแข็งละลายนะ!'], ['Less sweet, like always. So, very sweet.', 'หวานน้อยเหมือนเดิม ก็คือหวานมาก']], fresh: [['Made one minute ago!', 'เพิ่งทำเสร็จเมื่อกี้!'], ['No bumps, please!', 'อย่าให้กระแทกนะ!']], thing: [['Don’t open it. I know you want to.', 'ห้ามเปิดนะ รู้ว่าอยากเปิด'], ['It’s heavier than it looks!', 'หนักกว่าที่เห็นนะ!']], raid: [['Is that your car? Never mind. Here!', 'รถใครเนี่ย? ช่างเถอะ เอาไปเลย!']] },
  good: { any: [['You found my soi! Nobody finds my soi.', 'หาซอยเจอด้วย! ปกติไม่มีใครหาเจอ'], ['So fast! Did you fly?', 'เร็วมาก! บินมาเหรอ?'], ['You’re the best! Ride safe!', 'เก่งที่สุดเลย! ขี่ดีๆ นะ!']], hot: [['Still hot! Thank you!', 'ยังร้อนอยู่เลย! ขอบคุณนะ!'], ['It smells so good!', 'หอมมากเลย!'], ['Finally! I was so hungry!', 'มาแล้ว! หิวมากเลย!']], cold: [['Still ice cold! Magic!', 'ยังเย็นเจี๊ยบเลย! มหัศจรรย์!']], fresh: [['It looks perfect!', 'สวยสมบูรณ์แบบเลย!']], thing: [['Just what I was waiting for!', 'รออยู่พอดีเลย!']], raid: [['You deliver by… that? Wow.', 'ส่งของด้วย… คันนี้เหรอ? ว้าว']] },
  late: { any: [['Did you come through Bangkok?', 'อ้อมไปกรุงเทพมาเหรอ?'], ['There you are! I started to cook.', 'มาแล้วเหรอ! เกือบจะทำกินเองแล้ว']], hot: [['Cold soup. A new idea!', 'ซุปเย็น ไอเดียใหม่ดีนะ!'], ['Never mind, I have a microwave.', 'ไม่เป็นไร มีไมโครเวฟ']], cold: [['A warm iced drink. Interesting.', 'น้ำเย็นแบบอุ่นๆ น่าสนใจดี']], fresh: [['It was younger when it left.', 'ตอนออกมามันสดกว่านี้นะ']], thing: [['I forgot I ordered this!', 'ลืมไปแล้วว่าสั่งไว้!']] },
  flat: { any: [['Is it meant to be this flat?', 'มันต้องแบนแบบนี้เหรอ?'], ['What happened to the box?', 'กล่องไปโดนอะไรมา?']], hot: [['Why is the soup on the outside?', 'ทำไมน้ำซุปอยู่ข้างนอกถุงล่ะ?'], ['Crunchy. I like it.', 'กรุบกรอบดี ชอบนะ']], cold: [['A milkshake! I ordered a latte.', 'กลายเป็นมิลค์เชค! สั่งลาเต้ไปนะ']], fresh: [['Did somebody sit on it?', 'มีใครนั่งทับหรือเปล่า?']], thing: [['It rattles now. Is that normal?', 'มีเสียงกุกกักด้วย ปกติไหม?']] },
};
for (const k of Object.values(T)) for (const L of Object.values(k)) teach(Object.fromEntries(L));
const said = []; export function line(when, sort, R) { // when: 'give', 'good', 'late' or 'flat'; never the same one twice in a row
  const L = [...T[when][sort] || [], ...T[when][sort] || [], ...T[when].any].map(l => l[0]), o = L.filter(l => !said.includes(l)), l = one(o.length ? o : L, R); said.push(l); if (said.length > 6) said.shift(); return l;
}
export const OOPS = ['Oops. The order did a somersault too.', 'Something in the box is flat now.', 'The box rattles. It didn’t before.', 'Less tip, more soup on the road.'];
teach({ [OOPS[0]]: 'อุ๊ย ออเดอร์ตีลังกาไปด้วยเลย', [OOPS[1]]: 'มีอะไรในกล่องแบนไปแล้ว', [OOPS[2]]: 'กล่องมีเสียงกุกกัก เมื่อกี้ยังไม่มีเลย', [OOPS[3]]: 'ทิปน้อยลง ซุปอยู่บนถนนมากขึ้น', 'The plane leaves soon!': 'เครื่องจะออกแล้ว!', 'The exam starts soon!': 'จะสอบแล้ว!', 'Everybody is waiting!': 'ทุกคนรออยู่!' });
