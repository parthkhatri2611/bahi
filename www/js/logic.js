// Pure money logic: no DOM, no storage. Dates are 'YYYY-MM-DD' strings throughout.
import { iso } from './parser.js';
export { iso };

export const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
export const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const sum = (list) => r2(list.reduce((a, x) => a + x.amount, 0));
export const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const shiftDays = (s, n) => { const d = toDate(s); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
export const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(toDate(s)) === s;

export const KINDS = ['expense', 'income', 'transfer', 'lend', 'borrow'];

const C = (id, name, icon, tint, kind = 'expense') => ({ id, name, icon, tint, kind, budget: 0 });
export const DEFAULT_CATEGORIES = [
  C('food', 'Food & drinks', 'utensils', 2), C('groceries', 'Groceries', 'shopping-basket', 6),
  C('transport', 'Transport & fuel', 'fuel', 1), C('shopping', 'Shopping', 'shopping-bag', 5),
  C('bills', 'Bills & recharge', 'receipt', 4), C('rent', 'Rent', 'house', 7),
  C('health', 'Health', 'heart-pulse', 8), C('education', 'Education', 'graduation-cap', 1),
  C('entertainment', 'Entertainment', 'clapperboard', 7), C('travel', 'Travel', 'plane', 3),
  C('personal', 'Personal care', 'scissors', 5), C('family', 'Family & kids', 'baby', 2),
  C('gifts', 'Gifts & donation', 'gift', 8), C('invest', 'Investment & EMI', 'landmark', 6),
  C('other', 'Other', 'package', 0),
  C('salary', 'Salary', 'briefcase', 6, 'income'), C('freelance', 'Freelance', 'laptop', 3, 'income'),
  C('otherincome', 'Other income', 'coins', 4, 'income'),
];

export const freshState = () => ({
  version: 1,
  settings: { name: '', currency: 'INR', lang: 'hinglish', voiceLang: 'hi-IN', theme: 'auto', monthBudget: 0, pin: null, reminder: '', onboarded: false, lastBackup: '' },
  accounts: [
    { id: 'cash', name: 'Cash', type: 'cash', opening: 0 },
    { id: 'upi', name: 'UPI', type: 'upi', opening: 0 },
    { id: 'bank', name: 'Bank', type: 'bank', opening: 0 },
    { id: 'card', name: 'Card', type: 'card', opening: 0 },
  ],
  categories: structuredClone(DEFAULT_CATEGORIES),
  txns: [], recurring: [], goals: [], learned: {},
});

/* ---------- periods ---------- */

export function periodRange(kind, anchor, custom) {
  const d = toDate(anchor);
  const y = d.getFullYear(), m = d.getMonth();
  if (kind === 'week') { const s = shiftDays(anchor, -((d.getDay() + 6) % 7)); return { from: s, to: shiftDays(s, 6) }; }
  if (kind === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  if (kind === 'custom' && custom?.from) return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
  return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
}
export function shiftPeriod(kind, anchor, n) {
  const d = toDate(anchor);
  if (kind === 'week') return shiftDays(anchor, 7 * n);
  if (kind === 'year') return `${d.getFullYear() + n}-01-01`;
  return iso(new Date(d.getFullYear(), d.getMonth() + n, 1));
}
export const inRange = (txns, { from, to }) => txns.filter((t) => t.date >= from && t.date <= to);
export const ofKind = (txns, k) => txns.filter((t) => t.kind === k);

/* ---------- summaries ---------- */

export function byCategory(txns, kind = 'expense') {
  const m = new Map();
  for (const t of ofKind(txns, kind)) {
    const e = m.get(t.categoryId) ?? { id: t.categoryId, amount: 0, count: 0 };
    e.amount = r2(e.amount + t.amount); e.count++;
    m.set(t.categoryId, e);
  }
  return [...m.values()].sort((a, b) => b.amount - a.amount);
}

export function dailyTotals(txns, { from, to }, kind = 'expense') {
  const m = new Map();
  for (const t of ofKind(txns, kind)) m.set(t.date, r2((m.get(t.date) ?? 0) + t.amount));
  const out = [];
  for (let d = from; d <= to; d = shiftDays(d, 1)) out.push({ date: d, amount: m.get(d) ?? 0 });
  return out;
}

export function monthlyTotals(txns, endDate, n = 6) {
  const e = toDate(endDate);
  return Array.from({ length: n }, (_, i) => {
    const key = iso(new Date(e.getFullYear(), e.getMonth() - (n - 1 - i), 1)).slice(0, 7);
    const list = txns.filter((t) => t.date.startsWith(key));
    return { month: key, expense: sum(ofKind(list, 'expense')), income: sum(ofKind(list, 'income')) };
  });
}

// How much can still be spent today without breaking the month's budget.
export function safeToSpend(txns, budget, today) {
  if (!(budget > 0)) return null;
  const { from, to } = periodRange('month', today);
  const ex = ofKind(inRange(txns, { from, to }), 'expense');
  const spent = sum(ex);
  const spentToday = sum(ex.filter((t) => t.date === today));
  const daysLeft = +to.slice(8) - toDate(today).getDate() + 1;
  const perDay = Math.max(0, (budget - (spent - spentToday)) / daysLeft);
  return { spent, spentToday, left: r2(budget - spent), daysLeft, today: r2(perDay - spentToday), perDay: r2(perDay) };
}

export function accountBalances(accounts, txns) {
  const b = new Map(accounts.map((a) => [a.id, a.opening || 0]));
  const add = (id, n) => { if (b.has(id)) b.set(id, r2(b.get(id) + n)); };
  for (const t of txns) {
    add(t.accountId, t.kind === 'income' || t.kind === 'borrow' ? t.amount : -t.amount);
    if (t.kind === 'transfer') add(t.toAccountId, t.amount);
  }
  return b;
}

// Positive net: they owe you. Money given and money returned simply cancel out.
export function peopleBalances(txns) {
  const m = new Map();
  for (const t of txns) {
    if (t.kind !== 'lend' && t.kind !== 'borrow') continue;
    const key = (t.person || '?').trim().toLowerCase();
    const p = m.get(key) ?? { key, name: t.person || '?', net: 0, txns: [] };
    p.net = r2(p.net + (t.kind === 'lend' ? t.amount : -t.amount));
    p.txns.push(t);
    m.set(key, p);
  }
  return [...m.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

// Shares always add back up to the total, paise included.
export function splitAmount(total, people) {
  const each = Math.floor((total * 100) / (people + 1) + 1e-6) / 100;
  return { each, mine: r2(total - each * people) };
}

/* ---------- recurring ---------- */

export function nextDue(date, freq, anchorDay) {
  const d = toDate(date);
  if (freq === 'daily') return shiftDays(date, 1);
  if (freq === 'weekly') return shiftDays(date, 7);
  const first = new Date(d.getFullYear() + (freq === 'yearly' ? 1 : 0), d.getMonth() + (freq === 'yearly' ? 0 : 1), 1);
  const y = first.getFullYear(), m = first.getMonth();
  // Rent set for the 31st falls on the last day of shorter months, then returns to the 31st.
  return iso(new Date(y, m, Math.min(anchorDay, daysInMonth(y, m))));
}

export function runRecurring(rules, today) {
  const made = [];
  const next = rules.map((r) => {
    if (r.paused) return r;
    let due = r.next, guard = 0;
    while (due <= today && guard++ < 800) {
      made.push({ id: `${r.id}:${due}`, kind: r.kind, amount: r.amount, title: r.title, categoryId: r.categoryId, accountId: r.accountId, date: due, note: '', recurringId: r.id, createdAt: Date.now() });
      due = nextDue(due, r.freq, r.day);
    }
    return due === r.next ? r : { ...r, next: due };
  });
  return { rules: next, made };
}

/* ---------- insights ---------- */

export function insights(state, today) {
  const out = [];
  const cur = periodRange('month', today);
  const dom = toDate(today).getDate();
  const prev = periodRange('month', shiftPeriod('month', today, -1));
  const prevSame = { from: prev.from, to: prev.from.slice(0, 8) + String(Math.min(dom, +prev.to.slice(8))).padStart(2, '0') };
  const now = ofKind(inRange(state.txns, cur), 'expense').filter((t) => t.date <= today);
  const was = ofKind(inRange(state.txns, prevSame), 'expense');
  const a = sum(now), b = sum(was);
  if (a > 0 && b > 0) out.push({ type: a > b ? 'more' : 'less', pct: Math.round(Math.abs(a - b) / b * 100), amount: r2(Math.abs(a - b)) });
  const cats = byCategory(now);
  if (cats[0] && a > 0) out.push({ type: 'top', categoryId: cats[0].id, amount: cats[0].amount, pct: Math.round(cats[0].amount / a * 100) });
  const before = new Map(byCategory(was).map((c) => [c.id, c.amount]));
  const jump = cats.filter((c) => (before.get(c.id) ?? 0) > 0 && c.amount > before.get(c.id) * 1.3)
    .sort((x, y) => (y.amount - before.get(y.id)) - (x.amount - before.get(x.id)))[0];
  if (jump) out.push({ type: 'jump', categoryId: jump.id, amount: r2(jump.amount - before.get(jump.id)) });
  if (a > 0 && dom >= 5) out.push({ type: 'forecast', amount: Math.round(a / dom * +cur.to.slice(8)) });
  return out;
}

/* ---------- CSV ---------- */

const CSV_HEAD = ['Date', 'Type', 'Amount', 'Title', 'Category', 'Account', 'To account', 'Person', 'Note'];

export function toCSV(state, txns = state.txns) {
  const cat = new Map(state.categories.map((c) => [c.id, c.name]));
  const acc = new Map(state.accounts.map((c) => [c.id, c.name]));
  const cell = (v) => {
    let s = String(v ?? '');
    // A leading quote stops spreadsheets from running text that looks like a formula.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [...txns].sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, t.kind, t.amount, t.title, cat.get(t.categoryId) ?? '', acc.get(t.accountId) ?? '', acc.get(t.toAccountId) ?? '', t.person ?? '', t.note ?? '']);
  return '\ufeff' + [CSV_HEAD, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function parseCSV(text) {
  const rows = [[]];
  let cell = '', q = false;
  const s = text.replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; } else q = false;
    } else if (c === '"') q = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell.replace(/\r$/, ''));
  return rows.filter((r) => r.some((c) => c.trim()));
}

function csvDate(s) {
  s = s.trim();
  if (isDate(s)) return s;
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/); // day first
  if (!m) return null;
  const d = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isDate(d) ? d : null;
}

export function fromCSV(text, state, guess = () => null) {
  const rows = parseCSV(text);
  const head = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const ix = {
    date: col('date', 'txn date', 'transaction date'), type: col('type', 'kind'), amount: col('amount', 'amt', 'expense', 'debit'),
    title: col('title', 'description', 'item', 'name', 'narration', 'details'), cat: col('category'),
    acc: col('account', 'payment mode', 'mode'), to: col('to account'), person: col('person'), note: col('note', 'notes', 'remarks'),
  };
  if (ix.date < 0 || ix.amount < 0) return { txns: [], skipped: rows.length, duplicates: 0, error: 'columns' };
  const find = (list, name) => list.find((x) => x.name.toLowerCase() === (name ?? '').trim().toLowerCase());
  const key = (t) => [t.date, t.kind, t.amount, t.title, t.person].join('|').toLowerCase();
  const seen = new Map();
  for (const t of state.txns) seen.set(key(t), (seen.get(key(t)) ?? 0) + 1);
  const txns = [];
  let skipped = 0, duplicates = 0;
  for (const r of rows) {
    const g = (k) => (ix[k] >= 0 ? (r[ix[k]] ?? '').trim().replace(/^'(?=[=+\-@])/, '') : '');
    const date = csvDate(g('date'));
    const amount = r2(Math.abs(parseFloat(g('amount').replace(/[^\d.-]/g, ''))));
    const type = g('type').toLowerCase();
    const kind = KINDS.includes(type) ? type : /credit|income/.test(type) ? 'income' : 'expense';
    const to = find(state.accounts, g('to'));
    const account = find(state.accounts, g('acc')) ?? state.accounts[0];
    if (!date || !(amount > 0) || (kind === 'transfer' && (!to || to.id === account.id))) { skipped++; continue; }
    const plain = kind === 'expense' || kind === 'income';
    const t = {
      id: uid(), kind, amount, title: g('title').slice(0, 80),
      categoryId: plain ? find(state.categories.filter((x) => x.kind === kind), g('cat'))?.id ?? guess(g('title'), kind) ?? (kind === 'income' ? 'otherincome' : 'other') : null,
      accountId: account.id, date, note: g('note').slice(0, 300), createdAt: Date.now(),
    };
    if (kind === 'transfer') t.toAccountId = to.id;
    if (kind === 'lend' || kind === 'borrow') t.person = g('person') || '?';
    if (seen.get(key(t)) > 0) { seen.set(key(t), seen.get(key(t)) - 1); duplicates++; continue; }
    txns.push(t);
  }
  return { txns, skipped, duplicates };
}

/* ---------- backup validation ---------- */

// Rebuilds a state from untrusted JSON, keeping only known fields of the right shape.
export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.txns) || !Array.isArray(raw.accounts) || !Array.isArray(raw.categories)) return null;
  const base = freshState();
  const str = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : '');
  const num = (v) => (Number.isFinite(v) ? r2(v) : 0);
  const id = (v) => (typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v) ? v : null);

  const s = raw.settings ?? {};
  for (const k of Object.keys(base.settings)) {
    if (k !== 'pin' && typeof s[k] === typeof base.settings[k]) base.settings[k] = typeof s[k] === 'string' ? s[k].slice(0, 60) : s[k];
  }
  if (!/^[A-Z]{3}$/.test(base.settings.currency)) base.settings.currency = 'INR';
  base.settings.monthBudget = Math.max(0, num(base.settings.monthBudget));

  const accounts = raw.accounts.filter((a) => id(a?.id)).map((a) => ({ id: a.id, name: str(a.name, 40) || 'Account', type: ['cash', 'upi', 'bank', 'card'].includes(a.type) ? a.type : 'bank', opening: num(a.opening) }));
  if (accounts.length) base.accounts = accounts;

  const cats = raw.categories.filter((c) => id(c?.id)).map((c) => ({
    id: c.id, name: str(c.name, 40) || 'Category', icon: /^[a-z0-9-]{1,40}$/.test(c.icon) ? c.icon : 'package',
    tint: Math.min(8, Math.max(0, num(c.tint) | 0)), kind: c.kind === 'income' ? 'income' : 'expense', budget: Math.max(0, num(c.budget)), custom: !!c.custom,
  }));
  for (const d of DEFAULT_CATEGORIES) if ((d.id === 'other' || d.id === 'otherincome') && !cats.some((c) => c.id === d.id)) cats.push({ ...d });
  base.categories = cats;

  const acc = new Set(base.accounts.map((a) => a.id));
  const cat = new Map(cats.map((c) => [c.id, c.kind]));
  const accOr = (v) => (acc.has(v) ? v : base.accounts[0].id);
  const catOf = (kind, v) => (kind !== 'expense' && kind !== 'income' ? null : cat.get(v) === kind ? v : kind === 'income' ? 'otherincome' : 'other');

  const seen = new Set();
  for (const t of raw.txns) {
    if (!id(t?.id) || seen.has(t.id) || !KINDS.includes(t.kind) || !isDate(t.date) || !(num(t.amount) > 0)) continue;
    seen.add(t.id);
    const x = { id: t.id, kind: t.kind, amount: num(t.amount), title: str(t.title), categoryId: catOf(t.kind, t.categoryId), accountId: accOr(t.accountId), date: t.date, note: str(t.note, 300), createdAt: num(t.createdAt) };
    if (t.kind === 'transfer') x.toAccountId = accOr(t.toAccountId);
    if (t.kind === 'lend' || t.kind === 'borrow') x.person = str(t.person, 40) || '?';
    for (const k of ['receiptId', 'recurringId']) if (id(t[k])) x[k] = t[k];
    base.txns.push(x);
  }

  const list = (v) => (Array.isArray(v) ? v : []);
  base.recurring = list(raw.recurring).filter((r) => id(r?.id) && isDate(r.next) && num(r.amount) > 0 && ['daily', 'weekly', 'monthly', 'yearly'].includes(r.freq)).map((r) => {
    const kind = r.kind === 'income' ? 'income' : 'expense';
    return { id: r.id, kind, amount: num(r.amount), title: str(r.title), categoryId: catOf(kind, r.categoryId), accountId: accOr(r.accountId), freq: r.freq, day: Math.min(31, Math.max(1, num(r.day) | 0)), next: r.next, paused: !!r.paused };
  });
  base.goals = list(raw.goals).filter((g) => id(g?.id) && num(g.target) > 0).map((g) => ({ id: g.id, name: str(g.name, 40), target: num(g.target), saved: Math.max(0, num(g.saved)), date: isDate(g.date) ? g.date : '' }));
  for (const [k, v] of Object.entries(raw.learned ?? {})) if (cat.has(v?.cat) && k !== '__proto__') base.learned[k.slice(0, 80)] = { cat: v.cat, kind: cat.get(v.cat) };
  return base;
}
