// Screens. Each function returns HTML for the current state; app.js puts it on the page and handles clicks.
import { get } from './store.js';
import { t, LANGS, VOICE_LANGS } from './i18n.js';
import { esc, icon, tile, money, today, fdate, dayLabel, cat, acc, nameOf, txnRow, empty, catOptions, options, ACC_ICON, KIND_LABEL, segmented } from './ui.js';
import * as L from './logic.js';
import { columns, table } from './charts.js';
import { isNative } from './platform.js';

const S = { exp: '--exp', inc: '--inc' };
const pct = (a, b) => Math.min(100, Math.max(0, (a / b) * 100));
const month = () => L.periodRange('month', today());

// Budget state is said in words as well as colour.
function meter(spent, limit) {
  const r = spent / limit;
  const cls = r > 1 ? 'bad' : r >= 0.85 ? 'warn' : '';
  return `<div class="meter ${cls}"><i style="width:${pct(spent, limit)}%"></i></div>`;
}
const budgetNote = (spent, limit) => (spent > limit ? `${icon('triangle-alert', 'tiny')}${esc(t('{0} over', money(L.r2(spent - limit))))}`
  : spent >= limit * 0.85 ? `${icon('triangle-alert', 'tiny')}${esc(t('Almost used'))}, ${esc(t('{0} left', money(L.r2(limit - spent))))}` : esc(t('{0} left', money(L.r2(limit - spent)))));

const quickBar = () => `<div class="quick">
  <button class="quick-text" data-a="speak" data-x="type">${esc(t('Type or speak: 200 petrol, 50 chai'))}</button>
  <button class="mic" data-a="speak" aria-label="${esc(t('Speak'))}">${icon('mic')}</button></div>`;

/* ---------- home ---------- */

function cover(s) {
  const now = today(), range = month();
  const safe = L.safeToSpend(s.txns, s.settings.monthBudget, now);
  const days = L.dailyTotals(s.txns, range);
  const spent = L.sum(L.ofKind(L.inRange(s.txns, range), 'expense'));
  const max = Math.max(...days.map((d) => d.amount), 1);
  // The binding thread: one stitch per day, longer on days that cost more.
  const stitches = days.map((d) => `<i class="${d.date > now ? 'todo' : d.date === now ? 'now' : ''}" style="height:${d.date > now ? 6 : 6 + Math.sqrt(d.amount / max) * 34}px" data-tip="${esc(`${fdate(d.date)}: ${money(d.amount)}`)}"></i>`).join('');
  let label, big, sub;
  if (safe) {
    const over = safe.left < 0;
    label = over ? t("Month's budget is over") : safe.today < 0 ? t("Over today's limit") : t('Safe to spend today');
    big = over ? money(-safe.left) : money(Math.abs(Math.trunc(safe.today)));
    sub = over ? t('{0} over your {1} budget', money(-safe.left), money(s.settings.monthBudget)) : t('{0} left of {1}, {2} days to go', money(safe.left), money(s.settings.monthBudget), safe.daysLeft);
  } else { label = t('Spent this month'); big = money(spent); sub = ''; }
  return `<section class="cover"><p class="cover-label">${esc(label)}</p><p class="hero">${esc(big)}</p>
    ${sub ? `<p class="cover-sub">${esc(sub)}</p>` : `<button class="cover-btn" data-a="go" data-x="budgets">${esc(t('Set a monthly budget'))}</button>`}
    <div class="stitches" role="img" aria-label="${esc(t('Daily spending this month'))}">${stitches}</div></section>`;
}

function insightLines(s) {
  return L.insights(s, today()).map((x) => {
    const c = x.categoryId ? nameOf(cat(x.categoryId)) : '';
    const m = money(x.amount);
    if (x.type === 'more') return ['arrow-up-right', t('You have spent {0}% more than this time last month ({1})', x.pct, m)];
    if (x.type === 'less') return ['arrow-down-left', t('You have spent {0}% less than this time last month ({1})', x.pct, m)];
    if (x.type === 'top') return [cat(x.categoryId).icon, t('{0} is your biggest expense: {1}, {2}% of the month', c, m, x.pct)];
    if (x.type === 'jump') return [cat(x.categoryId).icon, t('{0} is up {1} from last month', c, m)];
    return ['calendar', t('At this pace the month will end near {0}', m)];
  }).map(([i, text]) => `<li>${icon(i)}<span>${esc(text)}</span></li>`).join('');
}

export function home() {
  const s = get(), list = L.inRange(s.txns, month());
  const inc = L.sum(L.ofKind(list, 'income')), exp = L.sum(L.ofKind(list, 'expense'));
  const spentBy = new Map(L.byCategory(list).map((c) => [c.id, c.amount]));
  const budgets = s.categories.filter((c) => c.kind === 'expense' && c.budget > 0).map((c) => ({ c, spent: spentBy.get(c.id) ?? 0 })).sort((a, b) => b.spent / b.c.budget - a.spent / a.c.budget).slice(0, 4);
  const recent = sorted(s.txns).slice(0, 7);
  const ins = insightLines(s);
  return `<div class="home"><div class="col">
    ${cover(s)}${quickBar()}
    <dl class="trio"><div><dt>${esc(t('Income'))}</dt><dd>${money(inc)}</dd></div><div><dt>${esc(t('Spent'))}</dt><dd>${money(exp)}</dd></div><div><dt>${esc(t('Saved'))}</dt><dd>${money(L.r2(inc - exp))}</dd></div></dl>
    <section><header class="sec"><h2>${esc(t('Recent entries'))}</h2>${recent.length ? `<button class="link" data-a="go" data-x="entries">${esc(t('See all'))}</button>` : ''}</header>
    ${recent.length ? `<div class="card list">${recent.map(txnRow).join('')}</div>` : `<div class="card">${empty('mic', t('Tap the mic and say what you spent. For example: 200 petrol and 50 chai.'), `<button class="btn primary" data-a="speak">${icon('mic')}${esc(t('Speak'))}</button>`)}</div>`}</section>
  </div><div class="col">
    ${budgets.length ? `<section><header class="sec"><h2>${esc(t('Budgets'))}</h2><button class="link" data-a="go" data-x="budgets">${esc(t('See all'))}</button></header><div class="card list">${budgets.map(({ c, spent }) => budgetRow(c, spent)).join('')}</div></section>` : ''}
    ${ins ? `<section><header class="sec"><h2>${esc(t('Worth knowing'))}</h2></header><ul class="card insights">${ins}</ul></section>` : ''}
  </div></div>`;
}

const budgetRow = (c, spent) => `<button class="row" data-a="budget-cat" data-x="${esc(c.id)}">${tile(c.icon, c.tint)}<span class="grow"><b>${esc(nameOf(c))}</b>${meter(spent, c.budget)}<small>${budgetNote(spent, c.budget)}</small></span><span class="amt">${money(spent)}<small>/ ${money(c.budget)}</small></span></button>`;

/* ---------- entries ---------- */

export const sorted = (l) => [...l].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
export const filters = { q: '', kind: '', cat: '', acc: '', when: '', limit: 80 };
export const clearFilters = () => Object.assign(filters, { q: '', kind: '', cat: '', acc: '', when: '', limit: 80 });

export function filtered() {
  const f = filters, q = f.q.trim().toLowerCase();
  let l = get().txns;
  if (f.when) { const r = L.periodRange('month', f.when === 'last' ? L.shiftPeriod('month', today(), -1) : today()); l = L.inRange(l, r); }
  return sorted(l.filter((x) => (!f.kind || (f.kind === 'udhaar' ? x.kind === 'lend' || x.kind === 'borrow' : x.kind === f.kind))
    && (!f.cat || x.categoryId === f.cat) && (!f.acc || x.accountId === f.acc || x.toAccountId === f.acc)
    && (!q || `${x.title} ${x.note} ${x.person ?? ''} ${nameOf(cat(x.categoryId))} ${cat(x.categoryId).name} ${x.amount}`.toLowerCase().includes(q))));
}

export function entryList() {
  const list = filtered(), f = filters;
  const active = f.q || f.kind || f.cat || f.acc || f.when;
  if (!list.length) return `<div class="card">${active ? empty('search', t('Nothing matches these filters'), `<button class="btn" data-a="clear-filters">${esc(t('Clear filters'))}</button>`) : empty('mic', t('Tap the mic and say what you spent. For example: 200 petrol and 50 chai.'), `<button class="btn primary" data-a="speak">${icon('mic')}${esc(t('Speak'))}</button>`)}</div>`;
  const exp = L.sum(L.ofKind(list, 'expense')), inc = L.sum(L.ofKind(list, 'income'));
  const days = new Map();
  for (const x of list.slice(0, f.limit)) days.set(x.date, [...(days.get(x.date) ?? []), x]);
  return `<p class="muted totals">${esc(t('{0} entries', list.length))}${exp ? ` · ${esc(t('Spent'))} ${money(exp)}` : ''}${inc ? ` · ${esc(t('Income'))} ${money(inc)}` : ''}</p>
    ${[...days].map(([d, l]) => { const e = L.sum(L.ofKind(l, 'expense')); return `<section class="day"><header><h3>${esc(dayLabel(d))}</h3><span>${e ? money(e) : ''}</span></header><div class="card list">${l.map(txnRow).join('')}</div></section>`; }).join('')}
    ${list.length > f.limit ? `<button class="btn wide" data-a="more-entries">${esc(t('Show more'))}</button>` : ''}`;
}

export function entries() {
  const f = filters, s = get();
  return `<div class="narrow"><div class="searchbar">${icon('search')}<input type="search" data-f="q" value="${esc(f.q)}" placeholder="${esc(t('Search entries'))}" aria-label="${esc(t('Search entries'))}"></div>
    ${chips('kind', [['', t('All')], ['expense', t('Expense')], ['income', t('Income')], ['transfer', t('Transfer')], ['udhaar', t('Lend and borrow')]], f.kind)}
    <div class="filters">
      <select data-f="when" aria-label="${esc(t('Date'))}">${options([['', t('Any time')], ['this', t('This month')], ['last', t('Last month')]], f.when)}</select>
      <select data-f="cat" aria-label="${esc(t('Category'))}"><option value="">${esc(t('All categories'))}</option>${catOptions('expense', f.cat)}${catOptions('income', f.cat)}</select>
      <select data-f="acc" aria-label="${esc(t('Account'))}">${options([['', t('All accounts')], ...s.accounts.map((a) => [a.id, nameOf(a)])], f.acc)}</select>
    </div><div id="entry-list">${entryList()}</div></div>`;
}
const chips = (name, list, sel) => `<div class="chips">${list.map(([v, l]) => `<button class="chip${v === sel ? ' on' : ''}" aria-pressed="${v === sel}" data-a="chip" data-n="${name}" data-x="${v}">${esc(l)}</button>`).join('')}</div>`;

/* ---------- reports ---------- */

export const rep = { kind: 'month', anchor: null, custom: null, table: false };

export function repRange() {
  rep.anchor ??= today();
  rep.custom ??= { from: L.shiftDays(today(), -29), to: today() };
  return L.periodRange(rep.kind, rep.anchor, rep.custom);
}
const repTitle = (r) => (rep.kind === 'month' ? fdate(r.from, { month: 'long', year: 'numeric' }) : rep.kind === 'year' ? r.from.slice(0, 4) : `${fdate(r.from)} – ${fdate(r.to, { day: 'numeric', month: 'short', year: 'numeric' })}`);

function barList(items, total) {
  const max = items[0]?.amount || 1;
  return `<div class="bars">${items.map((x) => `<button class="bar-row" data-a="bar" data-n="${x.n}" data-x="${esc(x.id)}">${tile(x.icon, x.tint)}<span class="grow"><span class="bar-top"><b>${esc(x.name)}</b><span>${money(x.amount)}</span></span><span class="bar"><i style="width:${pct(x.amount, max)}%"></i></span><small>${Math.round((x.amount / total) * 100)}% · ${esc(t('{0} entries', x.count))}</small></span></button>`).join('')}</div>`;
}

export function reports() {
  const s = get(), r = repRange(), now = today();
  const list = L.inRange(s.txns, r), ex = L.ofKind(list, 'expense');
  const exp = L.sum(ex), inc = L.sum(L.ofKind(list, 'income'));
  const days = L.dailyTotals(list, r);
  const past = Math.max(1, days.filter((d) => d.date <= now).length);
  const byMonth = rep.kind === 'year' || days.length > 92;
  const groups = byMonth
    ? [...days.reduce((m, d) => m.set(d.date.slice(0, 7), L.r2((m.get(d.date.slice(0, 7)) ?? 0) + d.amount)), new Map())].map(([m, v]) => ({ label: fdate(`${m}-01`, { month: 'short' }), full: fdate(`${m}-01`, { month: 'long', year: 'numeric' }), values: [v] }))
    : days.map((d) => ({ label: rep.kind === 'week' ? fdate(d.date, { weekday: 'short' }) : String(+d.date.slice(8)), full: fdate(d.date, { weekday: 'short', day: 'numeric', month: 'short' }), values: [d.amount] }));
  groups.forEach((g) => { g.tip = `${g.full}: ${money(g.values[0])}`; });
  const six = L.monthlyTotals(s.txns, r.to > now ? now : r.to).map((m) => ({ label: fdate(`${m.month}-01`, { month: 'short' }), full: fdate(`${m.month}-01`, { month: 'long', year: 'numeric' }), values: [m.income, m.expense], tip: `${fdate(`${m.month}-01`, { month: 'short' })}: ${t('Income')} ${money(m.income)}, ${t('Spent')} ${money(m.expense)}` }));
  const cats = L.byCategory(list).map((c) => { const k = cat(c.id); return { ...c, name: nameOf(k), icon: k.icon, tint: k.tint, n: 'cat' }; });
  const accs = [...ex.reduce((m, x) => { const e = m.get(x.accountId) ?? { id: x.accountId, amount: 0, count: 0 }; e.amount = L.r2(e.amount + x.amount); e.count++; return m.set(x.accountId, e); }, new Map()).values()].sort((a, b) => b.amount - a.amount)
    .map((a) => ({ ...a, name: nameOf(acc(a.id)), icon: ACC_ICON[acc(a.id).type], tint: 0, n: 'acc' }));
  const title = t(byMonth ? 'Spending by month' : 'Spending by day');
  const narrow = innerWidth < 700, size = { width: narrow ? 360 : 640, height: narrow ? 190 : 210 };
  const every = Math.ceil(groups.length / (narrow ? 7 : 16));
  return `<div class="report">
    <div class="period">${segmented('rep', [['week', t('Week')], ['month', t('Month')], ['year', t('Year')], ['custom', t('Custom')]], rep.kind)}
    ${rep.kind === 'custom' ? `<div class="two"><label class="field"><span>${esc(t('From'))}</span><input type="date" data-rep="from" value="${rep.custom.from}"></label><label class="field"><span>${esc(t('To'))}</span><input type="date" data-rep="to" value="${rep.custom.to}"></label></div>`
    : `<div class="pager"><button class="ib" data-a="rep-shift" data-x="-1" aria-label="${esc(t('Previous'))}">${icon('chevron-left')}</button><b>${esc(repTitle(r))}</b><button class="ib" data-a="rep-shift" data-x="1" aria-label="${esc(t('Next'))}"${r.to >= now ? ' disabled' : ''}>${icon('chevron-right')}</button></div>`}</div>
    <dl class="trio"><div><dt>${esc(t('Income'))}</dt><dd>${money(inc)}</dd></div><div><dt>${esc(t('Spent'))}</dt><dd>${money(exp)}</dd></div><div><dt>${esc(t('Saved'))}</dt><dd>${money(L.r2(inc - exp))}</dd></div></dl>
    <div class="report-grid">
    <section class="card pad span"><header class="sec"><h2>${esc(title)}</h2><button class="link" data-a="rep-table">${esc(t(rep.table ? 'Show as chart' : 'Show as table'))}</button></header>
      ${!exp ? empty('chart-column', t('Nothing spent in this period')) : rep.table ? table([t('Date'), t('Spent')], groups.filter((g) => g.values[0]).map((g) => [g.full, money(g.values[0])])) : columns(groups, [{ name: t('Spent'), color: S.exp }], { ...size, every, label: title })}
      ${exp ? `<p class="muted">${esc(t('Average per day'))}: ${money(Math.round(exp / past))}</p>` : ''}</section>
    ${cats.length ? `<section class="card pad"><header class="sec"><h2>${esc(t('Where it went'))}</h2></header>${barList(cats, exp)}</section>` : ''}
    <div class="stack">${accs.length ? `<section class="card pad"><header class="sec"><h2>${esc(t('How you paid'))}</h2></header>${barList(accs, exp)}</section>` : ''}
    <section class="card pad"><header class="sec"><h2>${esc(t('Income and spending, last 6 months'))}</h2></header>
      ${rep.table ? table([t('Month'), t('Income'), t('Spent')], six.map((m) => [m.full, ...m.values.map((v) => money(v))])) : columns(six, [{ name: t('Income'), color: S.inc }, { name: t('Spent'), color: S.exp }], { width: 360, height: 190, label: t('Income and spending, last 6 months') })}</section></div>
    </div><button class="btn wide" data-a="csv-period">${icon('download')}${esc(t('Download CSV'))}</button></div>`;
}

/* ---------- more ---------- */

export const PAGES = [
  ['budgets', 'target', 'Budgets', 'Limits for the month and each category'],
  ['people', 'users', 'Lend and borrow', 'Who owes whom'],
  ['accounts', 'wallet', 'Accounts', 'Cash, UPI, bank and card balances'],
  ['recurring', 'repeat', 'Repeating', 'Rent, subscriptions, salary'],
  ['goals', 'sparkles', 'Savings goals', 'Save towards something'],
  ['categories', 'tag', 'Categories', 'Names, icons and new ones'],
  ['backup', 'download', 'Backup and export', 'Keep a copy, bring data in'],
  ['settings', 'settings', 'Settings', 'Language, theme, PIN lock'],
  ['help', 'circle-help', 'How to speak', 'Speak, type, or paste a bank SMS'],
];
export const more = () => `<div class="narrow"><div class="card list">${PAGES.map(([id, ic, a, b]) => `<button class="row" data-a="go" data-x="${id}">${tile(ic)}<span class="grow"><b>${esc(t(a))}</b><small>${esc(t(b))}</small></span>${icon('chevron-right', 'dim')}</button>`).join('')}</div></div>`;

const wrap = (body) => `<div class="narrow">${body}</div>`;
const addBtn = (a, label) => `<button class="btn primary wide" data-a="${a}">${icon('plus')}${esc(t(label))}</button>`;

export function budgets() {
  const s = get(), spentBy = new Map(L.byCategory(L.inRange(s.txns, month())).map((c) => [c.id, c.amount]));
  const total = L.r2([...spentBy.values()].reduce((a, b) => a + b, 0)), b = s.settings.monthBudget;
  return wrap(`<section class="card pad"><header class="sec"><h2>${esc(t('Total for the month'))}</h2><button class="link" data-a="budget-month">${esc(t(b ? 'Edit' : 'Set a monthly budget'))}</button></header>
    ${b ? `<p class="figure">${money(total)} <small>/ ${money(b)}</small></p>${meter(total, b)}<p class="note">${budgetNote(total, b)}</p>` : `<p class="muted">${esc(t('No limit'))}</p>`}</section>
    <header class="sec"><h2>${esc(t('Limit for each category'))}</h2></header>
    <div class="card list">${s.categories.filter((c) => c.kind === 'expense').sort((x, y) => (y.budget > 0) - (x.budget > 0)).map((c) => (c.budget ? budgetRow(c, spentBy.get(c.id) ?? 0) : `<button class="row" data-a="budget-cat" data-x="${esc(c.id)}">${tile(c.icon, c.tint)}<span class="grow"><b>${esc(nameOf(c))}</b><small>${esc(t('No limit'))}</small></span>${icon('plus', 'dim')}</button>`)).join('')}</div>`);
}

export function accounts() {
  const s = get(), bal = L.accountBalances(s.accounts, s.txns);
  return wrap(`<section class="card pad"><p class="muted">${esc(t('Total balance'))}</p><p class="figure">${money(L.r2([...bal.values()].reduce((a, b) => a + b, 0)))}</p></section>
    <div class="card list">${s.accounts.map((a) => `<button class="row" data-a="account" data-x="${esc(a.id)}">${tile(ACC_ICON[a.type])}<span class="grow"><b>${esc(nameOf(a))}</b></span><span class="amt">${money(bal.get(a.id))}</span></button>`).join('')}</div>
    <div class="two">${addBtn('account', 'Add account')}<button class="btn wide" data-a="new" data-x="transfer">${icon('arrow-left-right')}${esc(t('Transfer'))}</button></div>`);
}

export function people() {
  const p = L.peopleBalances(get().txns);
  const get_ = L.r2(p.filter((x) => x.net > 0).reduce((a, x) => a + x.net, 0)), pay = L.r2(-p.filter((x) => x.net < 0).reduce((a, x) => a + x.net, 0));
  return wrap(`<dl class="trio duo"><div><dt>${esc(t('You will get'))}</dt><dd>${money(get_)}</dd></div><div><dt>${esc(t('You will pay'))}</dt><dd>${money(pay)}</dd></div></dl>
    ${p.length ? `<div class="card list">${p.map((x) => `<button class="row" data-a="person" data-x="${esc(x.key)}"><span class="tile t0 initial">${esc([...x.name][0].toUpperCase())}</span><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.net === 0 ? t('Settled') : t(x.net > 0 ? 'owes you' : 'you owe'))}</small></span><span class="amt">${x.net ? money(Math.abs(x.net)) : icon('check')}</span></button>`).join('')}</div>`
    : `<div class="card">${empty('users', t('No lending or borrowing yet. Say: gave 500 to Rahul as udhaar.'))}</div>`}
    <div class="two"><button class="btn wide" data-a="new" data-x="lend">${icon('arrow-up-right')}${esc(t('You gave'))}</button><button class="btn wide" data-a="new" data-x="borrow">${icon('arrow-down-left')}${esc(t('You got'))}</button></div>`);
}

const FREQ = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
export const freqList = () => Object.entries(FREQ).map(([k, v]) => [k, t(v)]);
export function recurring() {
  const l = get().recurring;
  return wrap(`${l.length ? `<div class="card list">${l.map((r) => { const c = cat(r.categoryId); return `<button class="row${r.paused ? ' off' : ''}" data-a="recurring" data-x="${esc(r.id)}">${tile(c.icon, c.tint)}<span class="grow"><b>${esc(r.title || nameOf(c))}</b><small>${esc(t(FREQ[r.freq]))} · ${esc(r.paused ? t('Paused') : t('Next on {0}', fdate(r.next)))}</small></span><span class="amt${r.kind === 'income' ? ' plus' : ''}">${r.kind === 'income' ? '+' : '\u2212'}${money(r.amount)}</span></button>`; }).join('')}</div>`
    : `<div class="card">${empty('repeat', t('Nothing repeats yet. Add rent, a subscription or salary and it will be entered on its own.'))}</div>`}${addBtn('recurring', 'Add repeating entry')}`);
}

export function goals() {
  const l = get().goals, now = today();
  return wrap(`${l.length ? l.map((g) => {
    const left = L.r2(g.target - g.saved);
    const d = g.date && g.date > now ? Math.max(1, Math.ceil((L.toDate(g.date) - L.toDate(now)) / 864e5 / 30.44)) : 0;
    return `<section class="card pad goal"><header class="sec"><h2>${esc(g.name)}</h2><button class="link" data-a="goal" data-x="${esc(g.id)}">${esc(t('Edit'))}</button></header>
      <p class="figure">${money(g.saved)} <small>/ ${money(g.target)}</small></p><div class="meter good"><i style="width:${pct(g.saved, g.target)}%"></i></div>
      <p class="note">${left <= 0 ? `${icon('check', 'tiny')}${esc(t('Goal reached'))}` : d ? esc(t('Save {0} a month to get there by {1}', money(Math.ceil(left / d)), fdate(g.date, { month: 'short', year: 'numeric' }))) : esc(t('{0} left', money(left)))}</p>
      ${left > 0 ? `<button class="btn" data-a="goal-add" data-x="${esc(g.id)}">${icon('plus')}${esc(t('Add money'))}</button>` : ''}</section>`;
  }).join('') + `<p class="muted">${esc(t('Goals are a tracker. They do not change your account balances.'))}</p>` : `<div class="card">${empty('sparkles', t('No goals yet. Start with something small, like a phone or a trip.'))}</div>`}${addBtn('goal', 'Add goal')}`);
}

export function categories() {
  const s = get();
  return wrap(['expense', 'income'].map((k) => `<header class="sec"><h2>${esc(t(KIND_LABEL[k]))}</h2></header><div class="card grid">${s.categories.filter((c) => c.kind === k).map((c) => `<button class="cat" data-a="category" data-x="${esc(c.id)}">${tile(c.icon, c.tint)}<span>${esc(nameOf(c))}</span></button>`).join('')}</div>`).join('') + addBtn('category', 'Add category'));
}

const action = (a, ic, title, sub) => `<button class="row" data-a="${a}">${tile(ic)}<span class="grow"><b>${esc(t(title))}</b><small>${esc(t(sub))}</small></span></button>`;
export function backup() {
  const last = get().settings.lastBackup;
  return wrap(`<p class="muted">${esc(t('Your data stays on this device. There is no account and no server, so a backup is the only copy.'))}</p>
    <div class="card list">${action('backup-save', 'download', 'Save a backup file', 'Everything, including bill photos, in one file. Keep it somewhere safe.')}${action('backup-load', 'upload', 'Restore from backup', 'Replaces what is in the app now.')}</div>
    ${last ? `<p class="muted">${esc(t('Last backup: {0}', fdate(last, { day: 'numeric', month: 'short', year: 'numeric' })))}</p>` : ''}
    <div class="card list">${action('csv-all', 'list', 'Export to Excel or Sheets', 'All entries as a CSV file.')}${action('csv-import', 'upload', 'Import a CSV file', 'Needs Date and Amount columns. Dates as day/month/year.')}</div>`);
}

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'KWD', 'NPR', 'PKR', 'BDT', 'LKR', 'CAD', 'AUD', 'NZD', 'SGD', 'MYR', 'JPY', 'CNY', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN', 'IDR', 'PHP', 'THB', 'VND', 'TRY', 'CHF']
  .map((c) => [c, `${c} · ${new Intl.DisplayNames(['en'], { type: 'currency' }).of(c)}`]);
export function settings({ canInstall }) {
  const s = get().settings;
  const line = (label, control) => `<label class="row set"><span class="grow"><b>${esc(t(label))}</b></span>${control}</label>`;
  const sel = (k, list) => `<select data-set="${k}">${options(list, s[k])}</select>`;
  return wrap(`<div class="card list">${line('Your name', `<input data-set="name" maxlength="40" value="${esc(s.name)}" autocomplete="given-name">`)}${line('Currency', sel('currency', CURRENCIES))}${line('App language', sel('lang', LANGS))}${line('Voice language', sel('voiceLang', VOICE_LANGS))}${line('Theme', sel('theme', [['auto', t('Same as device')], ['light', t('Light')], ['dark', t('Dark')]]))}
    ${isNative() ? line('Daily reminder', `<input type="time" data-set="reminder" value="${esc(s.reminder)}">`) : ''}
    <button class="row set" data-a="pin"><span class="grow"><b>${esc(t('PIN lock'))}</b><small>${esc(t('The PIN hides the app from people using your phone. It does not encrypt your data.'))}</small></span><span>${esc(t(s.pin ? 'On' : 'Off'))}</span></button>
    ${canInstall ? `<button class="row set" data-a="install"><span class="grow"><b>${esc(t('Install app'))}</b></span>${icon('download')}</button>` : ''}</div>
    <p class="muted">${esc(t("Voice typing uses your phone or browser's speech service, which may send audio to its maker. Your entries never leave this device."))}</p>
    <button class="btn danger-text wide" data-a="wipe">${icon('trash-2')}${esc(t('Erase everything'))}</button>`);
}

export function help() {
  const ex = [['Several things at once', ['200 ka petrol, 50 ki chai aur 120 ka lunch', 'दो सौ का पेट्रोल और पचास की चाय', 'spent 500 on groceries and 200 for petrol']], ['Another day', ['kal 300 ka dinner', '5 december ko 900 ki shopping']], ['How you paid it', ['gpay se 200 petrol', '1500 shoes by credit card']],
    ['Money that came in', ['salary 50000 mili']], ['Lend and borrow', ['rahul ko 500 udhaar diya', 'borrowed 900 from amit']], ['Quantities are not mistaken for prices', ['2 kg aloo 60 rupaye', 'dhai sau ki dawai']]];
  return wrap(`${ex.map(([h, l]) => `<header class="sec"><h2>${esc(t(h))}</h2></header><div class="card list">${l.map((x) => `<button class="row say" data-a="try" data-x="${esc(x)}">${icon('mic', 'dim')}<span class="grow">${esc(x)}</span><span class="link">${esc(t('Try it'))}</span></button>`).join('')}</div>`).join('')}
    <ul class="card insights"><li>${icon('message-square-text')}<span>${esc(t('Or paste a bank SMS and it reads the amount, shop and date.'))}</span></li><li>${icon('sparkles')}<span>${esc(t('Change a category once and it is remembered for that item next time.'))}</span></li></ul>`);
}
