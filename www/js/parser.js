// Turns spoken or typed text into draft entries. Pure functions, no DOM.
// Understands English, Hinglish (Roman Hindi) and Hindi (Devanagari), plus pasted bank/UPI SMS.

/* ---------- numbers ---------- */

const HI_ROMAN = `ek|do|teen,tin|char,chaar|paanch,panch,paach|chhe,chhah,che,chah|saat|aath|nau|das,dus
gyarah,gyara|barah,baarah,bara|terah,tera|chaudah,chauda|pandrah,pandra|solah,sola|satrah,satra|atharah,athara|unnis|bees,bis
ikkis|bais,baees|teis,teyis|chaubis|pachchis,pachis,pacchis|chhabbis,chabbis|sattais|atthais,athais|untis,unatis|tees,tis
ikattis,iktis|battis|taintis,tentis|chauntis|paintis|chhattis,chattis|saintis|adtis,artis|untalis,unchalis|chalis,chaalis
iktalis,iktalees|bayalis|taintalis,tetalis|chauvalis,chavalis|paintalis|chhiyalis,chiyalis|saintalis|adtalis|unchas|pachas,pachaas
ikyavan,ikyawan|bavan,bawan|tirpan,tirepan|chauvan,chauwan|pachpan|chhappan,chappan|sattavan,sattawan|atthavan,athawan|unsath|saath,sath
iksath|basath|tirsath,tiresath|chaunsath|painsath|chhiyasath|sadsath,sarsath|adsath|unhattar|sattar
ikhattar|bahattar|tihattar|chauhattar|pachhattar,pachattar|chhihattar|satattar|athattar|unasi|assi
ikyasi|bayasi|tirasi|chaurasi|pachasi|chhiyasi|satasi|atthasi|navasi|nabbe,navve
ikyanve|banve|tiranve|chauranve|pachanve,pichanve|chhiyanve|sattanve|atthanve|ninyanve`;

const HI_DEV = `एक|दो|तीन|चार|पांच,पाँच|छह,छः,छे,छ|सात|आठ|नौ|दस
ग्यारह|बारह|तेरह|चौदह|पंद्रह,पन्द्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस
इक्कीस|बाईस,बाइस|तेईस,तेइस|चौबीस|पच्चीस|छब्बीस|सत्ताईस,सत्ताइस|अट्ठाईस,अठाईस|उनतीस|तीस
इकतीस|बत्तीस|तैंतीस|चौंतीस|पैंतीस|छत्तीस|सैंतीस|अड़तीस|उनतालीस|चालीस
इकतालीस|बयालीस|तैंतालीस|चौवालीस|पैंतालीस|छियालीस|सैंतालीस|अड़तालीस|उनचास|पचास
इक्यावन|बावन|तिरपन|चौवन|पचपन|छप्पन|सत्तावन|अट्ठावन|उनसठ|साठ
इकसठ|बासठ|तिरसठ|चौंसठ|पैंसठ|छियासठ|सड़सठ|अड़सठ|उनहत्तर|सत्तर
इकहत्तर|बहत्तर|तिहत्तर|चौहत्तर|पचहत्तर|छिहत्तर|सतहत्तर|अठहत्तर|उनासी|अस्सी
इक्यासी|बयासी|तिरासी|चौरासी|पचासी|छियासी|सत्तासी|अट्ठासी|नवासी|नब्बे
इक्यानवे|बानवे|तिरानवे|चौरानवे|पचानवे|छियानवे|सत्तानवे|अट्ठानवे|निन्यानवे`;

// Some Devanagari letters have two encodings (precomposed vs. letter + nukta).
const norm = (s) => s.normalize('NFC').replace(/\u0921\u093c/g, '\u095c').replace(/\u0922\u093c/g, '\u095d').replace(/\u091c\u093c/g, '\u091c').replace(/\u095b/g, '\u091c').replace(/\u093c/g, '');

const UNITS = new Map();
for (const table of [HI_ROMAN, HI_DEV]) {
  table.split(/[|\n]/).forEach((alts, i) => alts.split(',').forEach((w) => UNITS.set(norm(w.trim()), i + 1)));
}
// Words that mean something else far more often than a number.
UNITS.delete('tera'); UNITS.delete('bara');
'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'
  .split(' ').forEach((w, i) => UNITS.set(w, i + 1));
const EN_TENS = new Set();
'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
  .forEach((w, i) => { UNITS.set(w, (i + 2) * 10); EN_TENS.add(w); });

const SCALES = new Map(Object.entries({
  sau: 100, so: 0, hundred: 100, सौ: 100,
  hazar: 1e3, hazaar: 1e3, hajar: 1e3, hajaar: 1e3, thousand: 1e3, k: 1e3, हजार: 1e3,
  lakh: 1e5, lac: 1e5, lakhs: 1e5, लाख: 1e5, crore: 1e7, karod: 1e7, cr: 1e7, करोड: 1e7, करोड़: 1e7, million: 1e6,
}).filter(([, v]) => v).map(([k, v]) => [norm(k), v]));

// Fraction words: value used directly before a scale ("dhai sau" = 250).
const FIXED = new Map(Object.entries({ dhai: 2.5, dhaai: 2.5, ढाई: 2.5, dedh: 1.5, dedhh: 1.5, डेढ़: 1.5, डेढ: 1.5 }).map(([k, v]) => [norm(k), v]));
const SHIFT = new Map(Object.entries({ sava: 0.25, sawa: 0.25, सवा: 0.25, saade: 0.5, sadhe: 0.5, saadhe: 0.5, साढ़े: 0.5, साढे: 0.5, paune: -0.25, पौने: -0.25 }).map(([k, v]) => [norm(k), v]));

const DIGITS = /^\d+(?:\.\d+)?$/;

// Reads the longest number starting at words[i]. Returns { value, len } or null.
function readNumber(words, i) {
  let total = 0, cur = null, j = i, last = null;
  while (j < words.length) {
    const w = words[j].w;
    if (words[j].cur && j > i) break;
    if (DIGITS.test(w)) {
      // "2 hazar 500" continues; "200 50" does not.
      if (cur !== null || (last && last !== 'scale')) break;
      const v = parseFloat(w);
      if (last === 'scale' && v >= words[j - 1].scale) break;
      cur = v; last = 'digit';
    } else if (FIXED.has(w) && cur === null) {
      if (!SCALES.has(words[j + 1]?.w) && last) break;
      cur = FIXED.get(w); last = 'unit';
    } else if (SHIFT.has(w) && cur === null) {
      const next = words[j + 1]?.w;
      const s = SHIFT.get(w);
      if (UNITS.has(next)) { cur = UNITS.get(next) + s; j++; } else if (SCALES.has(next)) cur = 1 + s; else break;
      last = 'unit';
    } else if (UNITS.has(w)) {
      const v = UNITS.get(w);
      if (cur !== null) {
        if (last === 'tens' && v < 10) { cur += v; last = 'unit'; } else break;
      } else { cur = v; last = EN_TENS.has(w) ? 'tens' : 'unit'; }
    } else if (SCALES.has(w)) {
      if (w === 'k' && last !== 'digit') break;
      const s = SCALES.get(w);
      if (cur === null && total === 0) cur = 1;
      if (cur === null) break;
      if (s === 100) cur *= 100; // stays open so "do sau pachas" can add on
      else { total += cur * s; cur = null; }
      words[j] = { ...words[j], scale: s };
      last = 'scale';
      if (s === 100) {
        const n = words[j + 1]?.w;
        const and = (n === 'and') && UNITS.has(words[j + 2]?.w) ? 1 : 0;
        const nx = words[j + 1 + and]?.w;
        if (UNITS.has(nx) && !words[j + 1 + and].cur) {
          let add = UNITS.get(nx); j += 1 + and;
          const nx2 = words[j + 1]?.w;
          if (EN_TENS.has(nx) && UNITS.has(nx2) && UNITS.get(nx2) < 10) { add += UNITS.get(nx2); j++; }
          cur += add; last = 'unit';
        }
        if (SCALES.has(words[j + 1]?.w) && SCALES.get(words[j + 1].w) > 100) { j++; continue; }
        total += cur; cur = null;
        j++; break;
      }
    } else break;
    j++;
  }
  if (j === i) return null;
  const value = Math.round((total + (cur ?? 0)) * 100) / 100;
  return value > 0 ? { value, len: j - i } : null;
}

/* ---------- vocabulary ---------- */

const W = (s) => new Set(s.trim().split(/\s+/).map(norm));

const CURRENCY = W('rs rs. rupee rupees rupaye rupay rupye rupaiya rupaiye rupya inr bucks dollar dollars usd euro euros pound pounds रुपये रुपए रुपय रुपया रूपये रूपए रु रु.');
const SEP = W('aur and phir fir then plus tatha evam और फिर तथा एवं');
const QTY_UNITS = W('kg kgs kilo kilos kilogram gram grams gm litre litres liter liters ltr ml packet packets pack packs pcs piece pieces dozen darjan plate plates cup cups glass bottle bottles box ticket tickets किलो ग्राम लीटर पैकेट दर्जन प्लेट कप बोतल km kms minute minutes ghante hours baje बजे pm am gb');
const FILLER = W(`i we my me the a an of on for in at to from with was is are it this that some spent spend paid pay bought buy gave got cost costs worth expense expenses add please
  maine mene mai main humne mujhe mera meri mere ka ki ke ko se me mein par pe per tha thi the hai hain liya liye li le diya diye di de kiya kiye kari kharch kharcha kharche kharid kharida kharide kharidi hua hue huye hui gaya gaye gayi lag lage laga lagi wala wali wale add karo kar kardo do. bhi jo toh to total ka
  मैंने मैने हमने मुझे मेरा मेरी मेरे का की के को से में पर था थी थे है हैं लिया लिए ली ले दिया दिए दी किया किए खर्च खर्चा खर्चे खरीदा खरीदे खरीदी खरीद हुआ हुए हुई गया गए गई लगे लगा लगी वाला वाली वाले जोड़ो भी`);
const INCOME = W('salary received receive credited income earned refund cashback bonus stipend freelance kamaya kamaye kamai mila mile mili aaya aayi aaye tankhwah tankha pagar वेतन सैलरी तनख्वाह मिला मिले मिली आया आई आए कमाया कमाए कमाई बोनस रिफंड');
const INCOME_VERB = W('received receive credited earned kamaya kamaye mila mile mili aaya aayi aaye मिला मिले मिली आया आई आए कमाया कमाए');
const LOAN = W('udhaar udhar udhari lent lend loaned borrowed borrow उधार उधारी');
const BORROW = W('borrowed borrow liya liye li लिया लिए ली');

const ACCOUNT_PHRASES = [
  ['card', ['credit card', 'debit card', 'card', 'क्रेडिट कार्ड', 'डेबिट कार्ड', 'कार्ड']],
  ['upi', ['google pay', 'gpay', 'g pay', 'phonepe', 'phone pe', 'paytm', 'bhim', 'upi', 'यूपीआई', 'गूगल पे', 'फोन पे', 'पेटीएम']],
  ['cash', ['cash', 'nagad', 'nakad', 'कैश', 'नकद']],
  ['bank', ['net banking', 'netbanking', 'bank transfer', 'neft', 'imps', 'नेट बैंकिंग']],
];

export const CATEGORY_WORDS = {
  food: 'chai tea coffee nashta nasta breakfast lunch dinner khana restaurant hotel dhaba pizza burger momos momo samosa samose samosas biryani dosa idli swiggy zomato snacks snack juice maggi cake icecream "ice cream" thali roll sandwich canteen mess cafe "cold drink" pani puri golgappe chaat paratha chole mcdonalds dominos kfc starbucks चाय कॉफी नाश्ता खाना समोसा समोसे पिज़्ज़ा बर्गर बिरयानी डोसा होटल रेस्टोरेंट जूस केक मोमोज आइसक्रीम लंच डिनर',
  groceries: 'grocery groceries sabzi sabji vegetables vegetable fruits fruit doodh milk ration rashan atta aata chawal rice dal daal oil tel bread butter eggs egg ande anda paneer dahi curd kirana sugar cheeni namak aloo pyaz tamatar chicken mutton fish blinkit zepto instamart bigbasket dmart jiomart सब्ज़ी सब्जी दूध राशन आटा चावल दाल तेल ब्रेड अंडे अंडा पनीर दही फल किराना चीनी आलू प्याज टमाटर चिकन',
  transport: 'petrol diesel fuel cng auto rickshaw riksha uber ola rapido taxi cab bus metro train parking toll fastag bike service puncture पेट्रोल डीज़ल ऑटो रिक्शा टैक्सी बस मेट्रो ट्रेन पार्किंग टोल',
  shopping: 'shopping clothes kapde kapda shirt tshirt "t shirt" jeans shoes joote jute chappal amazon flipkart myntra meesho ajio dress saree kurta watch bag headphones earphones charger mobile laptop electronics कपड़े शॉपिंग जूते चप्पल साड़ी कुर्ता घड़ी मोबाइल',
  bills: 'bill bills bijli electricity light pani water gas cylinder recharge wifi internet broadband dth postpaid prepaid jio airtel maintenance बिल बिजली पानी गैस सिलेंडर रिचार्ज वाईफाई इंटरनेट',
  rent: 'rent kiraya kiraaya pg hostel किराया हॉस्टल',
  health: 'medicine medicines dawai dawa davai doctor hospital medical pharmacy chemist test checkup gym dentist दवाई दवा डॉक्टर अस्पताल मेडिकल जिम',
  education: 'book books kitab kitabe copy pen stationery fees fee school college course tuition coaching exam notebook photocopy xerox print udemy किताब किताबें कॉपी पेन फीस स्कूल कॉलेज ट्यूशन कोचिंग',
  entertainment: 'movie movies film cinema netflix prime hotstar spotify game games concert party youtube subscription pvr bookmyshow फिल्म मूवी सिनेमा गेम पार्टी',
  travel: 'flight trip travel tour hotel booking oyo irctc makemytrip visa luggage holiday vacation यात्रा फ्लाइट ट्रिप',
  personal: 'haircut salon parlour parlor cosmetics soap sabun shampoo facewash perfume laundry barber सैलून साबुन शैम्पू पार्लर बाल',
  gifts: 'gift gifts donation daan mandir charity shagun birthday तोहफा गिफ्ट दान मंदिर शगुन',
  family: 'mummy papa bhai behen bachche bacche kids baby diaper toys toy khilona बच्चे खिलौना मम्मी पापा',
  invest: 'sip "mutual fund" investment invest stocks insurance premium lic emi ppf fd gold निवेश बीमा ईएमआई',
  salary: 'salary tankhwah tankha pagar stipend सैलरी वेतन तनख्वाह',
  freelance: 'freelance freelancing client project फ्रीलांस',
  otherincome: 'refund cashback bonus interest gift रिफंड बोनस',
};
const INCOME_CATS = new Set(['salary', 'freelance', 'otherincome']);

const KEYWORDS = Object.entries(CATEGORY_WORDS).flatMap(([cat, s]) =>
  (s.match(/"[^"]+"|\S+/g) || []).map((k) => ({ cat, k: norm(k.replace(/"/g, '')) })));

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasPhrase = (text, p) => (` ${text} `).includes(` ${p} `);

// learned: { "word or phrase": categoryId } built from the user's own corrections.
export function guessCategory(text, kind = 'expense', learned = {}) {
  const t = norm(text.toLowerCase()).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  if (!t) return null;
  let best = null;
  for (const [k, v] of Object.entries(learned)) {
    if (v.kind === kind && hasPhrase(t, k) && (!best || k.length > best.len)) best = { cat: v.cat, len: k.length };
  }
  if (best) return best.cat;
  const words = t.split(' ');
  for (const { cat, k } of KEYWORDS) {
    if (INCOME_CATS.has(cat) !== (kind === 'income')) continue;
    if (!hasPhrase(t, k)) continue;
    // "bijli ka bill" and "mobile recharge": a bill word outranks the thing it is for.
    const len = k.length + (cat === 'bills' && /bill|recharge|बिल|रिचार्ज/.test(k) ? 10 : 0) + words.indexOf(k) * 0.01;
    if (!best || len > best.len) best = { cat, len };
  }
  return best?.cat ?? null;
}

/* ---------- dates ---------- */

const DAY = 864e5;
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const MONTHS = ['jan(?:uary)?|जनवरी', 'feb(?:ruary)?|फरवरी', 'mar(?:ch)?|मार्च', 'apr(?:il)?|अप्रैल', 'may|मई', 'june?|जून', 'july?|जुलाई', 'aug(?:ust)?|अगस्त', 'sep(?:t(?:ember)?)?|सितंबर', 'oct(?:ober)?|अक्टूबर', 'nov(?:ember)?|नवंबर', 'dec(?:ember)?|दिसंबर'];
const WEEKDAYS = ['sunday|itwar|ravivar|रविवार', 'monday|somwar|somvar|सोमवार', 'tuesday|mangalwar|mangalvar|मंगलवार', 'wednesday|budhwar|budhvar|बुधवार', 'thursday|guruwar|guruvar|गुरुवार', 'friday|shukrawar|shukravar|शुक्रवार', 'saturday|shaniwar|shanivar|शनिवार'];
const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}\\p{M}\\p{N}])';
const rx = (s) => new RegExp(B + '(?:' + s + ')' + E, 'iu');

function pastDate(y, m, d, today) {
  const make = (yy) => { const x = new Date(yy, m, d); return x.getMonth() === m ? x : null; };
  let x = make(y);
  if (x && x > today) x = make(y - 1);
  return x;
}

const DATE_RULES = [
  [rx('day before yesterday|parso|parson|परसों'), (_, t) => addDays(t, -2)],
  [rx('(\\d{1,2})\\s*(?:days? ago|din pehle|din pahle|दिन पहले)'), (m, t) => addDays(t, -m[1])],
  [rx('yesterday|kal|कल'), (_, t) => addDays(t, -1)],
  [rx('today|aaj|आज'), (_, t) => t],
  ...MONTHS.map((n, i) => [rx(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:${n})|(?:${n})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\s*(?:rs|rupees|rupaye|ka|ki|ke|रुपये))`),
    (m, t) => { const d = +(m[1] || m[2]); return d >= 1 && d <= 31 ? pastDate(t.getFullYear(), i, d, t) : null; }]),
  [rx('(\\d{1,2})\\s*(?:tarikh|tareekh|तारीख)(?:\\s+ko)?'), (m, t) => {
    const d = +m[1];
    const x = new Date(t.getFullYear(), t.getMonth() - (d > t.getDate() ? 1 : 0), d);
    return d >= 1 && d <= 31 && x.getDate() === d ? x : null;
  }],
  ...WEEKDAYS.map((n, i) => [rx(`(?:last\\s+|on\\s+|pichle\\s+|पिछले\\s+)?(?:${n})`), (_, t) => addDays(t, -(((t.getDay() - i + 7) % 7) || 7))]),
];

function takeDate(text, today) {
  for (const [re, fn] of DATE_RULES) {
    const m = text.match(re);
    if (!m) continue;
    const d = fn(m, today);
    if (d) return { date: iso(d), text: text.replace(m[0], ' ') };
  }
  return { date: null, text };
}

/* ---------- main parser ---------- */

function clean(raw) {
  return norm(raw.toLowerCase())
    .replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x966)
    .replace(/(\d),(?=\d{2,3}(?!\d)|\d{2,3},)/g, '$1')
    .replace(/(₹|\$|€|£)\s*/g, ' ₹ ')
    .replace(/\b(rs|inr)\.?\s*(?=\d)/g, ' ₹ ')
    .replace(/(\d)\s*\/-/g, '$1 rs ')
    .replace(/(\d)(?=[\p{L}])/gu, '$1 ')
    .replace(/(\d) (st|nd|rd|th)\b/g, '$1$2')
    .replace(/[“”"'’()\[\]!?:*]/g, ' ')
    .replace(/।/g, ' , ')
    .replace(/[;,\n]+|\.(?=\s|$)|&|\+/g, ' , ')
    .replace(/\s+/g, ' ').trim();
}

function tokenize(text) {
  const words = [];
  let cur = false;
  for (const w of text.split(' ')) {
    if (!w) continue;
    if (w === '₹') { cur = true; continue; }
    words.push({ w, cur });
    cur = false;
  }
  const out = [];
  for (let i = 0; i < words.length;) {
    const { w } = words[i];
    if (w === ',') { out.push({ t: 'sep', soft: false }); i++; continue; }
    const n = readNumber(words, i);
    if (n) {
      let marked = words[i].cur;
      let j = i + n.len;
      if (CURRENCY.has(words[j]?.w)) { marked = true; j++; }
      const unit = QTY_UNITS.has(words[j]?.w) && !marked;
      const raw = words.slice(i, i + n.len).map((x) => x.w).join(' ');
      if (unit) { out.push({ t: 'word', w: `${n.value} ${words[j].w}`, qty: true }); j++; } else out.push({ t: 'num', v: n.value, marked, raw });
      i = j; continue;
    }
    if (SEP.has(w)) out.push({ t: 'sep', soft: true, w });
    else if (!CURRENCY.has(w)) out.push({ t: 'word', w, filler: FILLER.has(w) });
    i++;
  }
  return out;
}

const real = (s) => s.filter((x) => x.t === 'num' || (x.t === 'word' && !x.filler));

// Marks numbers that count things ("2 coffee 240") as plain words.
function resolveQuantities(seg) {
  const r = real(seg);
  const nums = r.filter((x) => x.t === 'num');
  if (nums.length < 2) return;
  const anyMarked = nums.some((n) => n.marked);
  const endsWithNum = r.at(-1).t === 'num';
  r.forEach((x, i) => {
    if (x.t !== 'num' || x.marked || x.v > 12 || !Number.isInteger(x.v)) return;
    const next = r[i + 1], prev = r[i - 1];
    if (next?.t !== 'word') return;
    if ((endsWithNum && (!prev || prev.t === 'num')) || (anyMarked && r.slice(i + 1).some((y) => y.marked))) {
      x.t = 'word'; x.w = String(x.v); x.qty = true;
    }
  });
}

function splitItems(tokens) {
  const segs = [[]];
  for (const t of tokens) {
    if (t.t === 'sep') segs.push(Object.assign([], { sep: t })); else segs.at(-1).push(t);
  }
  const items = [];
  let carry = [];
  for (const seg of segs) {
    resolveQuantities(seg);
    const r = real(seg);
    const joiner = seg.sep?.soft ? [{ t: 'word', w: seg.sep.w, joiner: true }] : [];
    if (!r.some((x) => x.t === 'num')) {
      const prev = items.at(-1);
      if (!r.length) { if (prev) prev.words.push(...seg); else carry.push(...seg); continue; }
      if (prev?.first && !carry.length) prev.words.push(...joiner, ...seg);
      else carry.push(...(carry.length ? joiner : []), ...seg);
      continue;
    }
    const first = r[0].t === 'num' && !carry.some((x) => !x.filler);
    let cur = { words: [...carry, ...(carry.length ? joiner : [])], amount: null, first };
    carry = [];
    for (const x of seg) {
      if (x.t === 'num') {
        if (cur.amount !== null) { items.push(cur); cur = { words: [], amount: null, first }; }
        cur.amount = x.v;
        if (!first) { items.push(cur); cur = { words: [], amount: null, first }; }
      } else cur.words.push(x);
    }
    if (cur.amount !== null) items.push(cur);
    else if (items.length) items.at(-1).words.push(...cur.words);
  }
  if (carry.length && items.length) items.at(-1).words.push(...carry);
  return items;
}

const title = (s) => s.replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase());

function findPerson(words) {
  const w = words.map((x) => x.w);
  const skip = (x) => !x || LOAN.has(x) || FILLER.has(x) || DIGITS.test(x);
  for (let i = 0; i < w.length; i++) {
    if (/^(ko|se|को|से)$/.test(w[i]) && !skip(w[i - 1])) return w[i - 1];
    if (/^(to|from)$/.test(w[i]) && !skip(w[i + 1])) return w[i + 1];
  }
  return words.find((x) => !x.filler && !x.joiner && !skip(x.w))?.w ?? '';
}

export function parseEntries(raw, { today = new Date(), learned = {} } = {}) {
  if (!raw || !raw.trim()) return [];
  if (looksLikeSms(raw)) {
    const sms = parseSms(raw, { today, learned });
    if (sms.length) return sms;
  }
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  // Dates and payment modes are pulled out clause by clause so their digits never look like prices.
  const clauses = clean(raw).split(' , ');
  const dates = [], modes = [];
  const text = clauses.map((c, i) => {
    let r = takeDate(c, today);
    const parts = [];
    // "aaj 200 petrol aur kal 500 grocery" inside one clause
    if (r.date) {
      const again = takeDate(r.text, today);
      if (again.date) {
        c.split(/ (?=(?:aur|and|phir|fir|then|और|फिर) )/).forEach((p) => parts.push(takeDate(p, today)));
      }
    }
    if (!parts.length) parts.push(r);
    return parts.map((p) => {
      let s = p.text, mode = null;
      for (const [id, phrases] of ACCOUNT_PHRASES) for (const ph of phrases) {
        const m = s.match(new RegExp(`${B}(?:(?:by|via|using|through|from|in)\\s+)?${esc(norm(ph))}(?:\\s+(?:se|me|mein|pe|par|से|में|पर))?${E}`, 'iu'));
        if (m && !mode && !/^\s*(recharge|bill)/.test(s.slice(m.index + m[0].length))) { mode = id; s = s.replace(m[0], ' '); }
      }
      dates.push(p.date); modes.push(mode);
      return { s, date: p.date, mode };
    });
  }).flat();

  const uniqueDates = [...new Set(dates.filter(Boolean))];
  const uniqueModes = [...new Set(modes.filter(Boolean))];

  // When there is a single date/mode the whole text can be read at once; otherwise read clause by clause.
  const groups = uniqueDates.length > 1 || uniqueModes.length > 1
    ? text.map((c) => c) : [{ s: text.map((c) => c.s).join(' , '), date: uniqueDates[0] ?? null, mode: uniqueModes[0] ?? null }];

  const out = [];
  let lastDate = null;
  for (const g of groups) {
    lastDate = g.date ?? lastDate;
    const s = g.s.replace(/\s+/g, ' ').trim();
    for (const it of splitItems(tokenize(s))) out.push(toDraft(it, lastDate ?? iso(today), g.mode, learned));
  }
  // A verb at the end ("salary 50000 mili") or start covers a lone item only, which toDraft already saw.
  return out;
}

function toDraft(it, date, mode, learned) {
  const all = it.words.map((x) => x.w);
  let kind = 'expense', person = '';
  if (all.some((w) => LOAN.has(w))) {
    kind = all.some((w) => BORROW.has(w)) ? 'borrow' : 'lend';
    person = title(findPerson(it.words));
  } else if (all.some((w) => INCOME.has(w)) && !all.some((w) => /^(diya|di|paid|gave|दिया|दी)$/.test(w))) kind = 'income';

  const kept = it.words.filter((x) => !x.filler && !(INCOME_VERB.has(x.w)));
  while (kept[0]?.joiner) kept.shift();
  while (kept.at(-1)?.joiner) kept.pop();
  const text = kept.map((x) => x.w).join(' ').replace(/[-–.]+$/, '').trim();
  const category = kind === 'expense' || kind === 'income' ? guessCategory(all.join(' '), kind, learned) : null;
  return { kind, amount: it.amount, title: person ? '' : title(text), person, category, date, mode, unsure: (kind === 'expense' || kind === 'income') && !category };
}

/* ---------- bank / UPI SMS ---------- */

const MONEY = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;

export function looksLikeSms(s) {
  return MONEY.test(s) && /(debited|credited|spent|sent|received|paid|withdrawn|txn|purchase)/i.test(s)
    && /(a\/c|acct|account|upi|vpa|avl|bal|card (?:ending|x|no)|ref(?:\.|erence)?\s*(?:no|id|:)|neft|imps|x{2,}\d+)/i.test(s);
}

function smsDate(s, today) {
  let m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  let d = null;
  if (m) d = new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]);
  else if ((m = s.match(/\b(\d{1,2})[-\s]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\s]?(\d{4}|\d{2})?\b/i))) {
    const mo = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].toLowerCase());
    d = new Date(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : today.getFullYear(), mo, +m[1]);
  }
  return d && !isNaN(d) && d - today < DAY ? iso(d) : iso(today);
}

export function parseSms(raw, { today = new Date(), learned = {} } = {}) {
  const blocks = raw.split(/\n\s*\n/).flatMap((b) => {
    const lines = b.split('\n').filter((l) => l.trim());
    return lines.length > 1 && lines.every(looksLikeSms) ? lines : [lines.join(' ')];
  });
  const out = [];
  for (const b of blocks) {
    if (!looksLikeSms(b) || /\b(otp|one time password|is due|will be debited|requested)\b/i.test(b)) continue;
    // Ignore the balance figure so it is never read as the amount.
    const body = b.replace(/(?:avl|avail(?:able)?|a\/c|closing|updated|total)?\.?\s*(?:bal(?:ance)?|lmt|limit)\.?\s*(?:is|:|-)?\s*(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d+)?/gi, ' ');
    const m = body.match(MONEY);
    if (!m) continue;
    const amount = parseFloat(m[1].replace(/,/g, ''));
    if (!(amount > 0)) continue;
    const at = (re) => { const i = body.search(re); return i < 0 ? Infinity : i; };
    const income = at(/credited|received|refund/i) < at(/debited|spent|sent|paid|withdrawn|purchase/i);
    const stop = '(?=\\s+(?:on|via|ref|upi|avl|bal|not|if|using|dated|from|for|has|is)\\b|\\s*[.,;(]\\s|\\s*[.;(]|\\s+\\d|$)';
    const party = income
      ? body.match(new RegExp(`\\b(?:from|by)\\s+(?!a/c|your|rs|inr)(?:vpa\\s+)?([\\p{L}\\p{N}@&'._ -]{2,40}?)${stop}`, 'iu'))
      : body.match(new RegExp(`(?:\\b(?:to|at|towards)|;)\\s+(?!a/c|your|block|report|rs|inr)(?:vpa\\s+)?([\\p{L}\\p{N}@&'._ -]{2,40}?)${stop}`, 'iu'));
    const name = (party?.[1] || '').replace(/@.*/, '').replace(/[._]+/g, ' ').trim();
    const kind = income ? 'income' : 'expense';
    const category = guessCategory(name || body, kind, learned);
    const mode = /upi|vpa/i.test(b) ? 'upi' : /card/i.test(b) ? 'card' : /withdrawn|atm/i.test(b) ? 'cash' : 'bank';
    out.push({ kind, amount, title: title(name.toLowerCase()), person: '', category, date: smsDate(b, today), mode, unsure: !category });
  }
  return out;
}
