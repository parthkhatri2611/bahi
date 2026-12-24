import { get, update, subscribe, initStore, pruneReceipts, exportBackup, readBackup, restoreBackup, wipe } from './store.js';
import { t, setLang, LANGS, getLang } from './i18n.js';
import { $, esc, icon, toast, confirmBox, pickFile, options, field, today, money } from './ui.js';
import * as V from './views.js';
import * as F from './forms.js';
import * as L from './logic.js';
import { guessCategory } from './parser.js';
import { initTips } from './charts.js';
import { saveFile, setReminder, onBackButton, isNative } from './platform.js';

const TABS = [['home', 'house', 'Home'], ['entries', 'list', 'Entries'], ['reports', 'chart-column', 'Reports'], ['more', 'ellipsis', 'More']];
const TITLES = Object.fromEntries([...TABS.map(([id, , n]) => [id, n]), ...V.PAGES.map(([id, , n]) => [id, n])]);
const MARK = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#8e1b32"/><path d="M8 6v3M8 12.300v3M8 18.600v3M8 25v1.500" stroke="#ffe3b0" stroke-width="2" stroke-linecap="round"/><path d="M13 9h7M13 14h13M13 19h10M13 24h5" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/></svg>';

let installEvent = null, locked = false, ready = false;
const page = () => { const p = location.hash.slice(2); return TITLES[p] ? p : 'home'; };
const go = (p) => { if (page() === p) render(); else location.hash = `/${p}`; };

/* ---------- drawing ---------- */

function applyTheme() {
  const s = get().settings.theme;
  const dark = s === 'dark' || (s === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = dark ? '#150d10' : '#f5f2f4';
}

function shell() {
  const p = page(), tab = TABS.some(([id]) => id === p) ? p : 'more';
  const link = ([id, ic, label], cur) => `<a href="#/${id}"${id === cur ? ' aria-current="page"' : ''}>${icon(ic)}<span>${esc(t(label))}</span></a>`;
  $('#rail').innerHTML = `<div class="brand">${MARK}<b>Bahi</b></div><button class="btn primary" data-a="speak">${icon('mic')}${esc(t('Speak'))}</button><button class="btn" data-a="new">${icon('plus')}${esc(t('Add entry'))}</button>
    <div class="rail-links">${TABS.slice(0, 3).map((x) => link(x, p)).join('')}<hr>${V.PAGES.map((x) => link(x, p)).join('')}</div>`;
  $('#tabs').innerHTML = `${TABS.slice(0, 2).map((x) => link(x, tab)).join('')}<button class="mic big" data-a="speak" aria-label="${esc(t('Speak'))}">${icon('mic')}</button>${TABS.slice(2).map((x) => link(x, tab)).join('')}`;
}

function render() {
  if (!ready || !get().settings.onboarded) return;
  const p = page(), sub = !TABS.some(([id]) => id === p);
  setLang(get().settings.lang); applyTheme(); shell();
  const name = get().settings.name;
  const title = p === 'home' ? (name ? `${getLang() === 'en' ? 'Hi' : 'Namaste'}, ${name}` : 'Bahi') : t(TITLES[p]);
  $('#top').innerHTML = `${sub ? `<a class="ib back" href="#/more" aria-label="${esc(t('Back'))}">${icon('chevron-left')}</a>` : ''}<h1>${esc(getLang() === 'hi' && p === 'home' && name ? `नमस्ते, ${name}` : title)}</h1><button class="ib" data-a="new" aria-label="${esc(t('Add entry'))}">${icon('plus')}</button>`;
  document.title = p === 'home' ? 'Bahi' : `${t(TITLES[p])} · Bahi`;
  $('#view').innerHTML = V[p]({ canInstall: !!installEvent });
}

/* ---------- actions ---------- */

const stamp = () => today();
async function exportCsv(txns, name) {
  try { await saveFile(name, L.toCSV(get(), txns), 'text/csv;charset=utf-8'); } catch (e) { console.error(e); toast(t('Could not save. Your device may be out of storage.')); }
}

const ACTIONS = {
  go, txn: F.txnSheet, person: F.personSheet, account: F.accountForm, category: F.categoryForm, recurring: F.recurringForm,
  goal: F.goalForm, 'goal-add': F.goalAdd, 'budget-month': F.budgetMonth, 'budget-cat': F.budgetCat,
  speak: (x) => F.capture({ auto: x !== 'type' }),
  try: (x) => F.capture({ text: x }),
  new: (kind) => F.entryForm(kind ? { kind } : {}),
  chip: (x) => { V.filters.kind = x; V.filters.limit = 80; render(); },
  'clear-filters': () => { V.clearFilters(); render(); },
  'more-entries': () => { V.filters.limit += 120; $('#entry-list').innerHTML = V.entryList(); },
  'rep-shift': (n) => { V.rep.anchor = L.shiftPeriod(V.rep.kind, V.rep.anchor, +n); render(); },
  'rep-table': () => { V.rep.table = !V.rep.table; render(); },
  bar: (x, n) => { V.clearFilters(); V.filters[n] = x; V.filters.kind = 'expense'; const r = V.repRange(), m = L.periodRange('month', today()); if (r.from === m.from && r.to === m.to) V.filters.when = 'this'; go('entries'); },
  'csv-period': () => { const r = V.repRange(); return exportCsv(L.inRange(get().txns, r), `bahi-${r.from}-${r.to}.csv`); },
  'csv-all': () => exportCsv(get().txns, `bahi-${stamp()}.csv`),
  'csv-import': async () => {
    const f = await pickFile('.csv,text/csv');
    if (!f) return;
    const r = L.fromCSV(await f.text(), get(), (title, kind) => { const c = guessCategory(title, kind, get().learned); return get().categories.some((x) => x.id === c) ? c : null; });
    if (r.error) return toast(t('This file has no Date and Amount columns.'));
    const ids = new Set(r.txns.map((x) => x.id));
    if (r.txns.length) update((s) => { s.txns.push(...r.txns); });
    toast(t('{0} entries imported, {1} duplicates and {2} unreadable rows skipped', r.txns.length, r.duplicates, r.skipped), ids.size ? { label: t('Undo'), run: () => update((s) => { s.txns = s.txns.filter((x) => !ids.has(x.id)); }) } : undefined);
  },
  'backup-save': async () => {
    try { if (await saveFile(`bahi-backup-${stamp()}.json`, await exportBackup(), 'application/json')) update((s) => { s.settings.lastBackup = stamp(); }); } catch (e) { console.error(e); toast(t('Could not save. Your device may be out of storage.')); }
  },
  'backup-load': async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const b = readBackup(await f.text());
    if (!b) return toast(t('This is not a Bahi backup file.'));
    if (!await confirmBox(t('Replace everything in the app with this backup? It has {0} entries.', b.state.txns.length), t('Replace'))) return;
    try { if (await restoreBackup(b)) toast(t('Backup restored')); } catch (e) { console.error(e); toast(t('Could not save. Your device may be out of storage.')); }
  },
  wipe: async () => {
    if (!await confirmBox(t('All entries, budgets and photos on this device will be erased. This cannot be undone.'), t('Erase'))) return;
    await eraseAll();
  },
  pin: async () => {
    if (get().settings.pin) { if (await pinPad('check')) { update((s) => { s.settings.pin = null; }); toast(t('PIN removed')); } return; }
    const pin = await pinPad('set');
    if (pin) { update((s) => { s.settings.pin = pin; }); toast(t('PIN is on')); }
  },
  install: async () => { installEvent?.prompt(); await installEvent?.userChoice; installEvent = null; render(); },
};

async function eraseAll() {
  if (isNative()) await setReminder('').catch(() => {});
  await wipe(); await pruneReceipts();
  location.hash = ''; onboard();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || !ready) return;
  // Rows inside a sheet replace it instead of stacking on top.
  b.closest('dialog')?.close();
  ACTIONS[b.dataset.a]?.(b.dataset.x, b.dataset.n);
});

document.addEventListener('input', (e) => {
  if (e.target.dataset.f !== 'q') return;
  V.filters.q = e.target.value; V.filters.limit = 80;
  $('#entry-list').innerHTML = V.entryList();
});

document.addEventListener('change', async (e) => {
  const el = e.target, d = el.dataset;
  if (d.f && d.f !== 'q') { V.filters[d.f] = el.value; V.filters.limit = 80; $('#entry-list').innerHTML = V.entryList(); }
  if (d.rep && L.isDate(el.value)) { V.rep.custom = { ...V.rep.custom, [d.rep]: el.value }; render(); }
  if (el.name === 'rep') { V.rep.kind = el.value; V.rep.anchor = today(); render(); $(`input[name=rep][value=${el.value}]`)?.focus(); }
  if (d.set) {
    const v = el.value.trim();
    if (d.set === 'reminder') {
      const ok = await setReminder(v, t("Did you note today's spending?")).catch(() => false);
      if (!ok) { toast(t('Notifications are turned off for Bahi in phone settings.')); el.value = ''; }
      update((s) => { s.settings.reminder = ok ? v : ''; });
    } else update((s) => { s.settings[d.set] = v; });
  }
});

/* ---------- PIN ---------- */

const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
// A 4-digit PIN cannot resist brute force at any cost, so this only needs to be quick on slow phones.
async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 20000 }, key, 256));
}

let tries = 0, waitUntil = 0;
// mode: 'unlock' (cannot be dismissed), 'check' or 'set'. Resolves to true, a new { salt, hash }, or null.
function pinPad(mode) {
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'pinpad';
    let pin = '', first = null, busy = false, result = null;
    const waiting = []; // keys tapped while a PIN is being checked
    const head = () => t(mode === 'set' ? (first ? 'Enter it again' : 'Choose a 4-digit PIN') : 'Enter your PIN');
    d.innerHTML = `${MARK}<h2></h2><div class="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p role="alert"></p>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button class="text" data-k="${mode === 'unlock' ? 'forgot' : 'cancel'}">${esc(t(mode === 'unlock' ? 'Forgot PIN' : 'Cancel'))}</button><button data-k="0">0</button><button data-k="del" aria-label="${esc(t('Delete'))}">${icon('delete')}</button></div>`;
    const draw = (msg) => { $('h2', d).textContent = head(); d.querySelectorAll('.dots i').forEach((x, i) => x.classList.toggle('on', i < pin.length)); if (msg !== undefined) $('p', d).textContent = msg; };
    const press = async (k) => {
      if (busy) { waiting.push(k); return; }
      if (k === 'cancel') return d.close();
      if (k === 'forgot') { if (await confirmBox(t("There is no way to recover a PIN. Erase the app's data to start again?"), t('Erase'))) { result = 'erase'; d.close(); } return; }
      if (k === 'del') { pin = pin.slice(0, -1); return draw(''); }
      const left = Math.ceil((waitUntil - Date.now()) / 1000);
      if (mode !== 'set' && left > 0) return draw(t('Too many tries. Wait {0} seconds.', left));
      pin += k; draw('');
      if (pin.length < 4) return;
      busy = true;
      if (mode === 'set') {
        if (!first) { first = pin; pin = ''; draw(''); } else if (first !== pin) { first = null; pin = ''; draw(t('The PINs did not match. Start again.')); } else { const salt = L.uid(); result = { salt, hash: await hashPin(pin, salt) }; d.close(); }
      } else {
        const saved = get().settings.pin;
        if (await hashPin(pin, saved.salt) === saved.hash) { tries = 0; result = true; d.close(); } else { pin = ''; if (++tries % 5 === 0) waitUntil = Date.now() + 30000; draw(t('Wrong PIN')); }
      }
      busy = false;
      while (d.open && !busy && waiting.length) press(waiting.shift());
    };
    d.onclick = (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) press(k); };
    d.onkeydown = (e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('del'); if (e.key === 'Escape' && mode === 'unlock') e.preventDefault(); };
    d.addEventListener('cancel', (e) => { if (mode === 'unlock') e.preventDefault(); });
    // Browsers may force a dialog shut on a second Escape; the lock simply comes back.
    d.addEventListener('close', () => { if (mode === 'unlock' && !result) return d.showModal(); d.remove(); ok(result); });
    document.body.append(d); draw(); d.showModal();
  });
}

async function lock() {
  if (locked || !get().settings.pin) return;
  locked = true;
  document.querySelectorAll('dialog').forEach((d) => d.close());
  document.body.classList.add('locked');
  const r = await pinPad('unlock');
  locked = false;
  document.body.classList.remove('locked');
  if (r === 'erase') await eraseAll();
}

/* ---------- first run ---------- */

function onboard() {
  document.querySelector('.welcome')?.remove();
  setLang(get().settings.lang); applyTheme();
  const d = document.createElement('dialog');
  d.className = 'welcome';
  const draw = () => {
    const s = get().settings;
    d.innerHTML = `<form><div class="wel-top">${MARK}<h1>${esc(t('Just say it. It gets written down.'))}</h1><p>${esc(t('Say "200 petrol and 50 chai" and both entries are made for you.'))}</p></div>
      <div class="wel-form">${field(t('App language'), `<select name="lang">${options(LANGS, s.lang)}</select>`)}
      <div class="two">${field(t('Your name'), `<input name="who" maxlength="40" autocomplete="given-name" placeholder="${esc(t('Optional'))}">`)}${field(t('Currency'), `<select name="currency">${options(V.CURRENCIES, s.currency)}</select>`)}</div>
      ${field(t('Monthly budget'), `<input name="budget" inputmode="decimal" placeholder="${esc(t('Optional'))}">`)}
      <button class="btn primary wide">${esc(t('Start'))}</button><p class="muted">${esc(t('You can change all of this later.'))}</p></div></form>`;
  };
  draw();
  d.addEventListener('change', (e) => {
    if (e.target.name !== 'lang') return;
    const f = $('form', d), keep = { who: f.who.value, budget: f.budget.value, currency: f.currency.value }, lang = e.target.value;
    update((s) => { s.settings.lang = lang; s.settings.voiceLang = lang === 'en' ? 'en-IN' : 'hi-IN'; });
    setLang(lang); draw();
    Object.assign($('form', d).who, { value: keep.who }); $('form', d).budget.value = keep.budget; $('form', d).currency.value = keep.currency;
  });
  d.addEventListener('cancel', (e) => e.preventDefault());
  d.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    update((s) => { Object.assign(s.settings, { name: f.who.value.trim(), currency: f.currency.value, monthBudget: Math.max(0, L.r2(parseFloat(f.budget.value.replace(/,/g, '')) || 0)), onboarded: true }); });
    d.close(); d.remove(); render();
  });
  document.body.append(d); d.showModal();
}

/* ---------- start ---------- */

async function start() {
  try { await initStore(() => toast(t('Could not save. Your device may be out of storage.'))); } catch (e) {
    console.error(e);
    $('#view').innerHTML = `<div class="card pad">${esc(t('Bahi could not open its storage. Private browsing can block it; try a normal window.'))}</div>`;
    document.body.classList.remove('booting');
    return;
  }
  ready = true;
  setLang(get().settings.lang); applyTheme(); initTips();
  subscribe(render);
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
  matchMedia('(min-width: 700px)').addEventListener('change', render);

  let day = today(), hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (Date.now() - hiddenAt > 60000) lock();
    if (day !== today()) { day = today(); F.runDue(); render(); }
  });

  document.body.classList.remove('booting');
  if (!get().settings.onboarded) onboard();
  else { const unlocking = lock(); render(); await unlocking; }
  F.runDue();
  pruneReceipts().catch(console.error);

  onBackButton(() => {
    if (locked) return false;
    const top = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (top?.classList.contains('welcome')) return false;
    if (top) { top.close(); return true; }
    if (page() !== 'home') { location.hash = V.PAGES.some(([id]) => id === page()) ? '/more' : '/home'; return true; }
    return false;
  });

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; if (page() === 'settings') render(); });
  if (!isNative() && 'serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(console.error);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast(t('Update ready'), { label: t('Reload'), run: () => location.reload() }); });
  }
  // Home-screen shortcuts and shared text (for example a bank SMS) open straight into capture.
  const q = new URLSearchParams(location.search);
  if (get().settings.onboarded && (q.has('speak') || q.get('text'))) {
    history.replaceState(null, '', location.pathname + location.hash);
    F.capture({ text: (q.get('text') ?? '').slice(0, 2000) });
  }
}
start();
