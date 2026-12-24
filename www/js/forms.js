// Everything that opens in a sheet: voice capture, entry form, and the small editors.
import { get, update, saveReceipt, getReceipt } from './store.js';
import { t } from './i18n.js';
import { $, esc, icon, tile, money, symbol, today, fdate, dayLabel, cat, acc, nameOf, txnRow, field, segmented, options, catOptions, accOptions, sheet, toast, confirmBox, pickFile, showError, KIND_LABEL } from './ui.js';
import { ICONS } from './icons.js';
import { parseEntries, guessCategory } from './parser.js';
import * as L from './logic.js';
import { canListen, listen, shareText } from './platform.js';
import { freqList } from './views.js';

const num = (v) => { const n = L.r2(parseFloat(String(v).replace(/,/g, ''))); return n > 0 && n < 1e12 ? n : 0; };
const amountInput = (v = '', attrs = '') => `<div class="amount"><span>${esc(symbol())}</span><input name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${esc(t('Amount'))}" value="${esc(v)}" ${attrs}></div>`;
const actions = (save, del) => `<div class="actions">${del ? `<button type="button" class="btn danger-text" data-del>${icon('trash-2')}${esc(t('Delete'))}</button>` : `<button type="button" class="btn" data-close>${esc(t('Cancel'))}</button>`}<button class="btn primary">${esc(save)}</button></div>`;
const accountFor = (mode) => get().accounts.find((a) => a.type === mode)?.id ?? get().accounts[0].id;
const guess = (title, kind) => { const id = guessCategory(title, kind, get().learned); return get().categories.some((c) => c.id === id) ? id : null; };
const isPlain = (k) => k === 'expense' || k === 'income';

const learnKey = (s) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
// Remembers a category only when the person picked something the app would not have picked.
function learn(s, title, kind, categoryId) {
  const k = learnKey(title ?? '');
  const g = guess(title, kind);
  if (k.length > 1 && isPlain(kind) && g !== categoryId && (g || !/^other(income)?$/.test(categoryId))) s.learned[k] = { cat: categoryId, kind };
}

function saveNew(list) {
  update((s) => { for (const x of list) { learn(s, x.title, x.kind, x.categoryId); s.txns.push(x); } });
  navigator.vibrate?.(15);
  const ids = new Set(list.map((x) => x.id));
  toast(t('Saved: {0}', list.length === 1 ? money(list[0].amount) : t('{0} entries', list.length)), { label: t('Undo'), run: () => update((s) => { s.txns = s.txns.filter((x) => !ids.has(x.id)); }) });
}

/* ---------- voice and quick text ---------- */

export function capture({ text = '', auto = true } = {}) {
  let session = null, base = '', drafts = [];
  const d = sheet(t('What did you spend?'), `
    <div class="cap"><textarea rows="2" placeholder="${esc(t('Type or speak: 200 petrol, 50 chai'))}" aria-label="${esc(t('What did you spend?'))}">${esc(text)}</textarea>
      <button type="button" class="mic" data-mic></button></div>
    <p class="cap-status" role="status"></p><div class="drafts"></div>
    <div class="actions"><button type="button" class="btn" data-form>${icon('keyboard')}${esc(t('Fill the form instead'))}</button><button type="button" class="btn primary" data-save hidden></button></div>`,
  { cls: 'capture', onClose: () => session?.cancel() });
  const area = $('textarea', d), status = $('.cap-status', d), box = $('.drafts', d), save = $('[data-save]', d), mic = $('[data-mic]', d);
  const say = (m, bad) => { status.textContent = m; status.classList.toggle('bad', !!bad); };

  const setMic = (on) => {
    mic.classList.toggle('live', on);
    mic.innerHTML = icon(on ? 'square' : 'mic');
    mic.setAttribute('aria-label', t(on ? 'Stop' : 'Speak'));
  };
  const idle = () => (drafts.length || !area.value.trim() ? '' : t('I could not find an amount. Try: 200 petrol, 50 chai'));

  function draw() {
    box.innerHTML = drafts.map((x, i) => `<div class="draft" data-i="${i}">
      <div class="draft-top">${tile(isPlain(x.kind) ? cat(x.categoryId).icon : 'users', isPlain(x.kind) ? cat(x.categoryId).tint : 0)}
        <input data-k="${isPlain(x.kind) ? 'title' : 'person'}" value="${esc(isPlain(x.kind) ? x.title : x.person)}" placeholder="${esc(t(isPlain(x.kind) ? 'What for' : 'Person'))}" aria-label="${esc(t(isPlain(x.kind) ? 'What for' : 'Person'))}">
        <label class="draft-amt">${esc(symbol())}<input data-k="amount" inputmode="decimal" value="${x.amount}" size="${Math.max(3, String(x.amount).length)}" aria-label="${esc(t('Amount'))}"></label>
        <button type="button" class="ib" data-rm aria-label="${esc(t('Delete'))}">${icon('x')}</button></div>
      <details${x.open ? ' open' : ''}><summary class="${x.unsure ? 'ask' : ''}">${esc([isPlain(x.kind) ? (x.unsure ? t('Pick a category') : nameOf(cat(x.categoryId))) : t(KIND_LABEL[x.kind]), nameOf(acc(x.accountId)), dayLabel(x.date)].join(' · '))}</summary><div class="draft-more"><select data-k="kind" aria-label="${esc(t('Type'))}">${options(['expense', 'income', 'lend', 'borrow'].map((k) => [k, t(KIND_LABEL[k])]), x.kind)}</select>
        ${isPlain(x.kind) ? `<select data-k="categoryId" class="${x.unsure ? 'ask' : ''}" aria-label="${esc(t('Category'))}">${catOptions(x.kind, x.categoryId)}</select>` : ''}
        <select data-k="accountId" aria-label="${esc(t('Account'))}">${accOptions(x.accountId)}</select>
        <input type="date" data-k="date" value="${x.date}" aria-label="${esc(t('Date'))}"></div></details></div>`).join('');
    box.querySelectorAll('details').forEach((el, i) => { el.ontoggle = () => { if (drafts[i]) drafts[i].open = el.open; }; });
    drawSave();
  }
  function drawSave() {
    const ok = drafts.length && drafts.every((x) => num(x.amount) && L.isDate(x.date) && (isPlain(x.kind) || x.person.trim()));
    save.hidden = !drafts.length; save.disabled = !ok;
    save.textContent = `${drafts.length > 1 ? t('Save {0} entries', drafts.length) : t('Save entry')} · ${money(L.r2(drafts.reduce((a, x) => a + num(x.amount), 0)))}`;
  }
  function read() {
    drafts = parseEntries(area.value, { learned: get().learned }).map((p) => {
      const known = get().categories.some((c) => c.id === p.category);
      return { kind: p.kind, amount: p.amount, title: p.title, person: p.person, categoryId: known ? p.category : p.kind === 'income' ? 'otherincome' : 'other', accountId: accountFor(p.mode ?? (p.kind === 'income' ? 'bank' : 'cash')), date: p.date, unsure: isPlain(p.kind) && !known, open: isPlain(p.kind) && !known };
    });
    draw();
    if (!session) say(idle());
  }
  function start() {
    if (!canListen()) { say(t('Your browser cannot listen. Type here, or use the mic on your keyboard.')); area.focus(); return; }
    base = area.value.trim();
    say(`${t('Listening')}… ${t('Say it naturally. Several items at once is fine.')}`);
    setMic(true);
    session = listen(get().settings.voiceLang, {
      onText: (s) => { area.value = base ? `${base}, ${s}` : s; read(); },
      onEnd: (err) => {
        session = null;
        if (!d.isConnected) return;
        setMic(false);
        const msg = { blocked: 'Microphone access is blocked. Allow it in your browser or phone settings, then try again.', silent: 'I did not hear anything. Tap the mic and try again.', network: 'Voice needs internet right now. You can type instead.', failed: 'Voice stopped working. Try again, or type.' }[err];
        say(msg ? t(msg) : idle(), !!msg);
      },
    });
  }

  mic.onclick = () => (session ? session.stop() : start());
  area.oninput = () => { session?.cancel(); setMic(false); read(); };
  box.oninput = box.onchange = (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    const x = drafts[e.target.closest('.draft').dataset.i];
    x[k] = e.target.value;
    if (k === 'title' && x.unsure) { const g = guess(x.title, x.kind); if (g) { x.categoryId = g; x.unsure = false; } }
    if (e.type === 'change' && (k !== 'amount' && k !== 'person' && x.date)) {
      if (k === 'kind') { x.categoryId = guess(x.title, x.kind) ?? (x.kind === 'income' ? 'otherincome' : 'other'); if (!isPlain(x.kind) && !x.person) { x.person = x.title; x.title = ''; } else if (isPlain(x.kind) && !x.title) { x.title = x.person; x.person = ''; } }
      if (k === 'categoryId') x.unsure = false;
      // Keep the click that caused this change alive: redraw after it has been handled.
      setTimeout(draw, 0);
    } else drawSave();
  };
  box.onclick = (e) => { if (e.target.closest('[data-rm]')) { drafts.splice(e.target.closest('.draft').dataset.i, 1); draw(); } };
  $('[data-form]', d).onclick = () => { const x = drafts[0]; d.close(); entryForm(x ? { ...x, amount: num(x.amount) } : {}); };
  save.onclick = () => {
    const now = Date.now();
    const list = drafts.map((x, i) => {
      const o = { id: L.uid(), kind: x.kind, amount: num(x.amount), title: isPlain(x.kind) ? x.title.trim() : '', categoryId: isPlain(x.kind) ? x.categoryId : null, accountId: x.accountId, date: x.date, note: '', createdAt: now + i };
      if (!isPlain(x.kind)) o.person = x.person.trim();
      return o;
    });
    d.close(); saveNew(list);
  };
  setMic(false); read();
  if (auto && !text) start(); else if (!text) area.focus();
}

/* ---------- full entry form ---------- */

async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.8));
}

export function entryForm(x = {}) {
  const old = x.id ? x : null, s = get();
  let kind = x.kind ?? 'expense', picked = x.categoryId ?? null, manual = !!x.categoryId, photo = null, photoUrl = null, receiptId = x.receiptId ?? null;
  const names = [...new Set(L.peopleBalances(s.txns).map((p) => p.name))];
  const d = sheet(t(old ? 'Edit entry' : 'New entry'), `<form novalidate>
    ${segmented('kind', L.KINDS.map((k) => [k, t(KIND_LABEL[k])]), kind)}
    ${amountInput(x.amount ?? '')}
    <div data-for="lend borrow">${field(t('Person'), `<input name="person" maxlength="40" list="people" value="${esc(x.person)}">`)}<datalist id="people">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></div>
    ${field(t('What for'), `<input name="title" maxlength="80" value="${esc(x.title)}" autocomplete="off">`)}
    <div class="field" data-for="expense income"><span>${esc(t('Category'))}</span><div class="pick" role="radiogroup" aria-label="${esc(t('Category'))}"></div></div>
    <div class="two">${field(t('Account'), `<select name="accountId">${accOptions(x.accountId ?? s.accounts[0].id)}</select>`)}
      <div data-for="transfer">${field(t('To account'), `<select name="toAccountId">${accOptions(x.toAccountId ?? s.accounts[1]?.id)}</select>`)}</div>
      ${field(t('Date'), `<input type="date" name="date" value="${x.date ?? today()}">`)}</div>
    <details${x.note || receiptId ? ' open' : ''}><summary>${esc(t('More details'))}</summary>
      ${field(t('Note'), `<textarea name="note" rows="2" maxlength="300">${esc(x.note)}</textarea>`)}
      ${old ? '' : `<div data-for="expense income">${field(t('Repeat'), `<select name="freq">${options([['', t('Does not repeat')], ...freqList()], '')}</select>`)}</div>
      <div data-for="expense">${field(t('Split with friends'), `<input name="split" placeholder="Rahul, Priya" autocomplete="off">`, t('Names, separated by commas'))}<p class="note" data-split></p></div>`}
      <div class="field"><span>${esc(t('Bill photo'))}</span><div class="photo"></div></div>
    </details>${actions(t('Save'), old)}</form>`, { cls: 'tall', onClose: () => photoUrl && URL.revokeObjectURL(photoUrl) });
  const f = $('form', d), pick = $('.pick', d), ph = $('.photo', d);

  const drawPick = () => { pick.innerHTML = get().categories.filter((c) => c.kind === kind).map((c) => `<button type="button" role="radio" aria-checked="${c.id === picked}" class="cat${c.id === picked ? ' on' : ''}" data-c="${esc(c.id)}">${tile(c.icon, c.tint)}<span>${esc(nameOf(c))}</span></button>`).join(''); };
  const setKind = (k) => {
    kind = k;
    d.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(k); });
    if (isPlain(k) && cat(picked).kind !== k) { manual = false; picked = guess(f.title.value, k); }
    $('select[name=accountId]', d).closest('.field').querySelector('span').textContent = t(k === 'transfer' ? 'From account' : 'Account');
    drawPick();
  };
  const drawPhoto = () => { ph.innerHTML = photoUrl ? `<img src="${photoUrl}" alt="${esc(t('Bill photo'))}"><button type="button" class="btn" data-ph="rm">${esc(t('Remove photo'))}</button>` : `<button type="button" class="btn" data-ph="add">${icon('camera')}${esc(t('Add photo'))}</button>`; };
  const people = () => (kind === 'expense' && f.split ? [...new Set(f.split.value.split(',').map((n) => n.trim().slice(0, 40)).filter(Boolean))] : []);
  const drawSplit = () => { const el = $('[data-split]', d); if (!el) return; const n = people().length, a = num(f.amount.value); const p = n && a ? L.splitAmount(a, n) : null; el.textContent = p ? t('Your share {0}, each friend owes you {1}', money(p.mine), money(p.each)) : ''; };

  f.addEventListener('change', (e) => { if (e.target.name === 'kind') setKind(e.target.value); });
  f.addEventListener('input', (e) => {
    if (e.target.name === 'title' && !manual && isPlain(kind)) { picked = guess(f.title.value, kind); drawPick(); }
    drawSplit();
  });
  pick.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { picked = b.dataset.c; manual = true; drawPick(); $(`[data-c="${picked}"]`, pick).focus(); } };
  ph.onclick = async (e) => {
    const a = e.target.closest('[data-ph]')?.dataset.ph;
    if (a === 'rm') { photo = null; receiptId = null; URL.revokeObjectURL(photoUrl); photoUrl = null; drawPhoto(); }
    if (a === 'add') {
      const file = await pickFile('image/*');
      if (!file) return;
      try { photo = await shrink(file); photoUrl = URL.createObjectURL(photo); drawPhoto(); } catch { toast(t('This photo could not be read.')); }
    }
  };
  if (old) $('[data-del]', d).onclick = () => { d.close(); removeTxn(old.id); };

  let busy = false;
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const amount = num(f.amount.value), date = f.date.value;
    if (!amount) { showError(f, t('Enter an amount above zero')); f.amount.focus(); return; }
    if (!L.isDate(date)) return showError(f, t('Choose a valid date'));
    if (!isPlain(kind) && kind !== 'transfer' && !f.person.value.trim()) { showError(f, t('Enter a name')); f.person.focus(); return; }
    if (kind === 'transfer' && f.accountId.value === f.toAccountId.value) return showError(f, t('Choose two different accounts'));
    if (isPlain(kind) && !picked) return showError(f, t('Pick a category'));
    busy = true;
    try { if (photo) receiptId = await saveReceipt(photo); } catch { busy = false; return showError(f, t('Could not save. Your device may be out of storage.')); }
    const o = { id: old?.id ?? L.uid(), kind, amount, title: f.title.value.trim(), categoryId: isPlain(kind) ? picked : null, accountId: f.accountId.value, date, note: f.note.value.trim(), createdAt: old?.createdAt ?? Date.now() };
    if (kind === 'transfer') o.toAccountId = f.toAccountId.value;
    if (kind === 'lend' || kind === 'borrow') o.person = f.person.value.trim();
    if (receiptId) o.receiptId = receiptId;
    if (old?.recurringId) o.recurringId = old.recurringId;
    const freq = f.freq?.value, friends = people();
    d.close();
    if (old) {
      update((st) => { learn(st, o.title, kind, o.categoryId); st.txns = st.txns.map((y) => (y.id === o.id ? o : y)); });
      toast(t('Saved: {0}', money(amount)), { label: t('Undo'), run: () => update((st) => { st.txns = st.txns.map((y) => (y.id === old.id ? old : y)); }) });
      return;
    }
    const list = [o];
    if (friends.length) {
      const p = L.splitAmount(amount, friends.length);
      o.amount = p.mine;
      if (p.each > 0) friends.forEach((person, i) => list.push({ id: L.uid(), kind: 'lend', amount: p.each, title: o.title, person, categoryId: null, accountId: o.accountId, date, note: '', createdAt: o.createdAt + i + 1 }));
    }
    if (freq && isPlain(kind)) addRule({ kind, amount: o.amount, title: o.title, categoryId: picked, accountId: o.accountId, freq }, date);
    saveNew(list);
  };
  setKind(kind); drawPhoto();
  if (receiptId) getReceipt(receiptId).then((b) => { if (b && receiptId && !photo) { photoUrl = URL.createObjectURL(b); drawPhoto(); } });
  if (!old) f.amount.focus();
}

// The entry just saved is the first occurrence, so the rule starts from the next one.
function addRule(r, date) {
  const day = +date.slice(8);
  update((s) => { s.recurring.push({ id: L.uid(), ...r, day, next: L.nextDue(date, r.freq, day), paused: false }); });
}

export function removeTxn(id) {
  const x = get().txns.find((y) => y.id === id);
  if (!x) return;
  update((s) => { s.txns = s.txns.filter((y) => y.id !== id); });
  toast(t('Entry deleted'), { label: t('Undo'), run: () => update((s) => { s.txns.push(x); }) });
}

export function txnSheet(id) {
  const x = get().txns.find((y) => y.id === id);
  if (!x) return;
  const c = cat(x.categoryId);
  const rows = [[t('Date'), fdate(x.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })], isPlain(x.kind) && [t('Category'), nameOf(c)], x.person && [t('Person'), x.person], [t(x.kind === 'transfer' ? 'From account' : 'Account'), nameOf(acc(x.accountId))], x.kind === 'transfer' && [t('To account'), nameOf(acc(x.toAccountId))], x.note && [t('Note'), x.note]].filter(Boolean);
  let url;
  const d = sheet(x.title || t(KIND_LABEL[x.kind]), `<p class="muted">${esc(t(KIND_LABEL[x.kind]))}</p><p class="figure big">${money(x.amount)}</p><dl class="facts">${rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="photo"></div>
    <div class="actions three"><button class="btn danger-text" data-del>${icon('trash-2')}${esc(t('Delete'))}</button><button class="btn" data-dup>${icon('copy')}${esc(t('Duplicate'))}</button><button class="btn primary" data-edit>${icon('pencil')}${esc(t('Edit'))}</button></div>`, { onClose: () => url && URL.revokeObjectURL(url) });
  $('[data-del]', d).onclick = () => { d.close(); removeTxn(id); };
  $('[data-edit]', d).onclick = () => { d.close(); entryForm(x); };
  $('[data-dup]', d).onclick = () => { const { id: _, createdAt, receiptId, recurringId, ...rest } = x; d.close(); entryForm({ ...rest, date: today() }); };
  if (x.receiptId) getReceipt(x.receiptId).then((b) => { if (b && d.isConnected) { url = URL.createObjectURL(b); $('.photo', d).innerHTML = `<img src="${url}" alt="${esc(t('Bill photo'))}">`; } });
}

/* ---------- small editors ---------- */

// A titled form whose save handler returns an error string, or nothing when it is done.
function editor(title, body, onSave, onDelete) {
  const d = sheet(title, `<form novalidate>${body}${actions(t('Save'), onDelete)}</form>`, { cls: 'small' });
  const f = $('form', d);
  f.onsubmit = (e) => { e.preventDefault(); const err = onSave(f); if (err) showError(f, err); else d.close(); };
  if (onDelete) $('[data-del]', d).onclick = async () => { const err = await onDelete(); if (err === false) return; if (err) showError(f, err); else d.close(); };
  $('input:not([type=radio])', f)?.focus();
  return d;
}

export const budgetMonth = () => editor(t('Monthly budget'), amountInput(get().settings.monthBudget || ''), (f) => { update((s) => { s.settings.monthBudget = num(f.amount.value); }); });
export const budgetCat = (id) => editor(nameOf(cat(id)), `<p class="muted">${esc(t('Monthly budget'))}</p>${amountInput(cat(id).budget || '')}`, (f) => {
  update((s) => { s.categories = s.categories.map((c) => (c.id === id ? { ...c, budget: num(f.amount.value) } : c)); });
});

export function accountForm(id) {
  const a = id ? acc(id) : { name: '', type: 'bank', opening: 0 };
  editor(t(id ? 'Edit account' : 'Add account'), `${field(t('Account name'), `<input name="name" maxlength="40" value="${esc(id ? nameOf(a) : '')}">`)}
    ${field(t('Type'), `<select name="type">${options([['cash', t('Cash')], ['upi', 'UPI'], ['bank', t('Bank')], ['card', t('Card')]], a.type)}</select>`)}
    ${field(t('Balance when you started'), `<input name="opening" inputmode="decimal" value="${a.opening || ''}" placeholder="0">`)}`, (f) => {
    let name = f.name.value.trim();
    if (!name) return t('Enter a name');
    if (id && name === nameOf(a)) name = a.name; // keep built-in names translatable
    const opening = L.r2(parseFloat(f.opening.value.replace(/,/g, '').replace('\u2212', '-')) || 0);
    update((s) => { const o = { id: id ?? L.uid(), name, type: f.type.value, opening }; s.accounts = id ? s.accounts.map((y) => (y.id === id ? o : y)) : [...s.accounts, o]; });
  }, id && (() => {
    const s = get();
    if (s.accounts.length === 1) return t('You need at least one account.');
    if (s.txns.some((x) => x.accountId === id || x.toAccountId === id) || s.recurring.some((r) => r.accountId === id)) return t('This account has entries, so it cannot be deleted.');
    update((st) => { st.accounts = st.accounts.filter((y) => y.id !== id); });
  }));
}

export function categoryForm(id) {
  const c = id ? cat(id) : { name: '', icon: 'package', tint: 1, kind: 'expense', budget: 0 };
  let ic = c.icon, tint = c.tint;
  const skip = new Set('mic plus search ellipsis x check chevron-left chevron-right trash-2 pencil copy list delete download upload arrow-down-left arrow-up-right arrow-left-right circle-help triangle-alert square keyboard send pause play settings message-square-text calendar repeat image moon sun lock bell'.split(' '));
  const fixed = id === 'other' || id === 'otherincome';
  const d = editor(t(id ? 'Edit category' : 'Add category'), `${field(t('Name'), `<input name="name" maxlength="40" value="${esc(id ? nameOf(c) : '')}">`)}
    ${id ? '' : segmented('kind', [['expense', t('Expense')], ['income', t('Income')]], 'expense')}
    <div class="field"><span>${esc(t('Colour'))}</span><div class="swatches">${[1, 2, 3, 4, 5, 6, 7, 8, 0].map((n) => `<button type="button" class="sw t${n}" data-tint="${n}" aria-label="${esc(t('Colour'))} ${n}" aria-pressed="${n === tint}"></button>`).join('')}</div></div>
    <div class="field"><span>${esc(t('Icon'))}</span><div class="icons">${Object.keys(ICONS).filter((n) => !skip.has(n)).map((n) => `<button type="button" class="ib" data-ic="${n}" aria-label="${n}" aria-pressed="${n === ic}">${icon(n)}</button>`).join('')}</div></div>`, (f) => {
    let name = f.name.value.trim();
    if (!name) return t('Enter a name');
    if (id && name === nameOf(c)) name = c.name;
    update((s) => { const o = { ...c, id: id ?? L.uid(), name, icon: ic, tint, kind: id ? c.kind : f.kind.value }; s.categories = id ? s.categories.map((y) => (y.id === id ? o : y)) : [...s.categories, o]; });
  }, id && !fixed && (async () => {
    if (!await confirmBox(t('Entries in this category will move to Other.'), t('Delete'))) return false;
    const to = c.kind === 'income' ? 'otherincome' : 'other';
    const move = (l) => l.map((x) => (x.categoryId === id ? { ...x, categoryId: to } : x));
    update((s) => { s.txns = move(s.txns); s.recurring = move(s.recurring); s.categories = s.categories.filter((y) => y.id !== id); s.learned = Object.fromEntries(Object.entries(s.learned).filter(([, v]) => v.cat !== id)); });
  }));
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tint],[data-ic]');
    if (!b) return;
    if (b.dataset.tint) tint = +b.dataset.tint; else ic = b.dataset.ic;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
}

export function recurringForm(id) {
  const r = get().recurring.find((y) => y.id === id) ?? { kind: 'expense', freq: 'monthly', next: today() };
  const d = editor(t(id ? 'Edit' : 'Add repeating entry'), `${segmented('kind', [['expense', t('Expense')], ['income', t('Income')]], r.kind)}${amountInput(r.amount ?? '')}
    ${field(t('What for'), `<input name="title" maxlength="80" value="${esc(r.title)}">`)}
    ${field(t('Category'), `<select name="categoryId">${catOptions(r.kind, r.categoryId ?? 'rent')}</select>`)}
    <div class="two">${field(t('Repeat'), `<select name="freq">${options(freqList(), r.freq)}</select>`)}${field(t(id ? 'Next' : 'Starts on'), `<input type="date" name="next" value="${r.next}">`)}</div>
    ${field(t('Account'), `<select name="accountId">${accOptions(r.accountId)}</select>`)}
    ${id ? `<button type="button" class="btn" data-pause>${icon(r.paused ? 'play' : 'pause')}${esc(t(r.paused ? 'Resume' : 'Pause'))}</button>` : ''}`, (f) => {
    const amount = num(f.amount.value);
    if (!amount) return t('Enter an amount above zero');
    if (!L.isDate(f.next.value)) return t('Choose a valid date');
    const next = f.next.value;
    const o = { id: id ?? L.uid(), kind: f.kind.value, amount, title: f.title.value.trim(), categoryId: f.categoryId.value, accountId: f.accountId.value, freq: f.freq.value, day: next === r.next && r.day ? r.day : +next.slice(8), next, paused: !!r.paused };
    update((s) => { s.recurring = id ? s.recurring.map((y) => (y.id === id ? o : y)) : [...s.recurring, o]; });
    runDue();
  }, id && (() => { update((s) => { s.recurring = s.recurring.filter((y) => y.id !== id); }); }));
  const f = $('form', d);
  let touched = !!id;
  f.addEventListener('change', (e) => {
    if (e.target.name === 'kind') f.categoryId.innerHTML = catOptions(f.kind.value, guess(f.title.value, f.kind.value));
    if (e.target.name === 'categoryId') touched = true;
  });
  f.title.addEventListener('input', () => { const g = !touched && guess(f.title.value, f.kind.value); if (g) f.categoryId.value = g; });
  const p = $('[data-pause]', d);
  if (p) p.onclick = () => {
    // Resuming skips what was missed while paused instead of adding it all at once.
    let next = r.next;
    if (r.paused) while (next < today()) next = L.nextDue(next, r.freq, r.day);
    update((s) => { s.recurring = s.recurring.map((y) => (y.id === id ? { ...y, paused: !y.paused, next } : y)); });
    d.close(); runDue();
  };
}

export function runDue() {
  const { rules, made } = L.runRecurring(get().recurring, today());
  if (!made.length) return;
  update((s) => { const have = new Set(s.txns.map((x) => x.id)); s.recurring = rules; s.txns.push(...made.filter((m) => !have.has(m.id))); });
  toast(t('{0} repeating entries added', made.length));
}

export function goalForm(id) {
  const g = get().goals.find((y) => y.id === id) ?? { name: '', saved: 0, date: '' };
  editor(t(id ? 'Edit goal' : 'Add goal'), `${field(t('Goal name'), `<input name="name" maxlength="40" value="${esc(g.name)}">`)}
    ${field(t('Target amount'), `<input name="target" inputmode="decimal" value="${g.target ?? ''}" placeholder="0">`)}
    <div class="two">${field(t('Saved so far'), `<input name="saved" inputmode="decimal" value="${g.saved || ''}" placeholder="0">`)}${field(t('By date'), `<input type="date" name="date" value="${g.date}">`, t('Optional'))}</div>`, (f) => {
    const target = num(f.target.value);
    if (!f.name.value.trim()) return t('Enter a name');
    if (!target) return t('Enter an amount above zero');
    const o = { id: id ?? L.uid(), name: f.name.value.trim(), target, saved: num(f.saved.value), date: L.isDate(f.date.value) ? f.date.value : '' };
    update((s) => { s.goals = id ? s.goals.map((y) => (y.id === id ? o : y)) : [...s.goals, o]; });
  }, id && (() => { update((s) => { s.goals = s.goals.filter((y) => y.id !== id); }); }));
}
export const goalAdd = (id) => editor(t('Add money'), amountInput(), (f) => {
  const n = num(f.amount.value);
  if (!n) return t('Enter an amount above zero');
  update((s) => { s.goals = s.goals.map((g) => (g.id === id ? { ...g, saved: L.r2(g.saved + n) } : g)); });
});

export function personSheet(key) {
  const p = L.peopleBalances(get().txns).find((x) => x.key === key);
  if (!p) return;
  const amount = money(Math.abs(p.net));
  const d = sheet(p.name, `<p class="muted">${esc(p.net === 0 ? t('Settled') : t(p.net > 0 ? 'You will get' : 'You will pay'))}</p><p class="figure big">${amount}</p>
    ${p.net ? `<div class="actions">${p.net > 0 ? `<button class="btn" data-remind>${icon('send')}${esc(t('Remind'))}</button>` : ''}<button class="btn primary" data-settle>${icon('check')}${esc(t('Settle up'))}</button></div>` : ''}
    <div class="list flat">${p.txns.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).map((x) => `<div class="day-line"><small>${esc(dayLabel(x.date))}</small>${txnRow(x)}</div>`).join('')}</div>`);
  const r = $('[data-remind]', d), s = $('[data-settle]', d);
  if (r) r.onclick = async () => { if (await shareText(t('Hi {0}, a reminder that {1} is pending from our accounts.', p.name, amount)) === 'copied') toast(t('Copied. Paste it in any chat.')); };
  if (s) s.onclick = () => { d.close(); entryForm({ kind: p.net > 0 ? 'borrow' : 'lend', person: p.name, amount: Math.abs(p.net), title: t('Settle up') }); };
}
