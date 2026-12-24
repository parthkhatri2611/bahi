import { ICONS } from './icons.js';
import { get } from './store.js';
import { t, getLang, hasKey } from './i18n.js';
import { iso, toDate, shiftDays } from './logic.js';

export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] ?? ICONS.package}</svg>`;
export const today = () => iso(new Date());

/* ---------- formatting ---------- */

const fmt = {};
export function money(n, { compact = false, sign = false } = {}) {
  const cur = get().settings.currency;
  const whole = Number.isInteger(n) || compact;
  const k = `${cur}${compact}${sign}${whole}`;
  fmt[k] ??= new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en', {
    style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', signDisplay: sign ? 'exceptZero' : 'auto',
    ...(compact ? { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 } : whole ? { maximumFractionDigits: 0 } : {}),
  });
  return fmt[k].format(n).replace(/^-/, '\u2212');
}
export const symbol = () => money(0).replace(/[\d.,\s]/g, '');

const loc = () => (getLang() === 'hi' ? 'hi-IN' : 'en-IN');
export const fdate = (s, o = { day: 'numeric', month: 'short' }) => toDate(s).toLocaleDateString(loc(), o);
export function dayLabel(s) {
  const now = today();
  if (s === now) return t('Today');
  if (s === shiftDays(now, -1)) return t('Yesterday');
  return fdate(s, { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) !== now.slice(0, 4) ? { year: 'numeric' } : {}) });
}

/* ---------- lookups ---------- */

const NONE = { id: null, name: '?', icon: 'package', tint: 0 };
export const cat = (id) => get().categories.find((c) => c.id === id) ?? NONE;
export const acc = (id) => get().accounts.find((a) => a.id === id) ?? NONE;
export const nameOf = (x) => (hasKey(x.name) ? t(x.name) : x.name);
export const ACC_ICON = { cash: 'wallet', upi: 'smartphone', bank: 'landmark', card: 'credit-card' };
export const KIND_ICON = { transfer: 'arrow-left-right', lend: 'arrow-up-right', borrow: 'arrow-down-left' };
export const KIND_LABEL = { expense: 'Expense', income: 'Income', transfer: 'Transfer', lend: 'You gave', borrow: 'You got' };

export const tile = (name, tint = 0) => `<span class="tile t${tint}">${icon(name)}</span>`;
export const options = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`).join('');
export const catOptions = (kind, sel) => options(get().categories.filter((c) => c.kind === kind).map((c) => [c.id, nameOf(c)]), sel);
export const accOptions = (sel) => options(get().accounts.map((a) => [a.id, nameOf(a)]), sel);

export function txnRow(x) {
  const c = cat(x.categoryId);
  const plain = x.kind === 'expense' || x.kind === 'income';
  const label = plain ? (x.title || nameOf(c)) : x.kind === 'transfer' ? (x.title || t('Transfer')) : `${x.person}${x.title ? `, ${x.title}` : ''}`;
  const sub = [plain ? nameOf(c) : t(KIND_LABEL[x.kind]), x.kind === 'transfer' ? `${nameOf(acc(x.accountId))} → ${nameOf(acc(x.toAccountId))}` : nameOf(acc(x.accountId))];
  const plus = x.kind === 'income' || x.kind === 'borrow';
  return `<button class="row" data-a="txn" data-x="${esc(x.id)}">
    ${plain ? tile(c.icon, c.tint) : tile(KIND_ICON[x.kind], 0)}
    <span class="grow"><b>${esc(label)}</b><small>${esc(sub.join(' · '))}${x.receiptId ? icon('image', 'tiny') : ''}${x.recurringId ? icon('repeat', 'tiny') : ''}</small></span>
    <span class="amt${plus ? ' plus' : ''}">${x.kind === 'transfer' ? '' : plus ? '+' : '\u2212'}${money(x.amount)}</span></button>`;
}

export const empty = (ic, text, action = '') => `<div class="empty">${icon(ic)}<p>${esc(text)}</p>${action}</div>`;
export const field = (label, control, hint = '') => `<label class="field"><span>${esc(label)}</span>${control}${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
export const segmented = (name, list, sel) => `<div class="seg" role="radiogroup">${list.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}"${v === sel ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;

/* ---------- toast ---------- */

let toastTimer;
export function toast(msg, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) $('button', el).onclick = () => { hide(); action.run(); };
  const hide = () => { el.classList.remove('show'); if (el.matches(':popover-open')) el.hidePopover(); };
  // As a popover it sits above any open dialog.
  if (el.matches(':popover-open')) el.hidePopover();
  el.showPopover();
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, action ? 7000 : 3500);
}

/* ---------- dialogs ---------- */

// Opens a sheet (bottom on phones, centred on wide screens). onClose runs however it is dismissed.
export function sheet(titleText, body, { cls = '', onClose } = {}) {
  const d = document.createElement('dialog');
  d.className = `sheet ${cls}`;
  d.setAttribute('aria-label', titleText);
  d.innerHTML = `<header><h2 tabindex="-1" autofocus>${esc(titleText)}</h2><button type="button" class="ib" data-close aria-label="${esc(t('Close'))}">${icon('x')}</button></header><div class="sheet-body">${body}</div>`;
  let downOnBackdrop = false;
  d.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === d; });
  d.addEventListener('click', (e) => { if ((e.target === d && downOnBackdrop) || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => { onClose?.(); d.remove(); });
  document.body.append(d);
  d.showModal();
  return d;
}

export function confirmBox(text, yes, { danger = true } = {}) {
  return new Promise((ok) => {
    let result = false;
    const d = sheet(yes, `<p class="lead">${esc(text)}</p><div class="actions"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(yes)}</button></div>`, { cls: 'small', onClose: () => ok(result) });
    $('[data-yes]', d).onclick = () => { result = true; d.close(); };
  });
}

export function pickFile(accept) {
  return new Promise((ok) => {
    const f = Object.assign(document.createElement('input'), { type: 'file', accept });
    f.onchange = () => ok(f.files[0] ?? null);
    f.oncancel = () => ok(null);
    f.click();
  });
}

export function showError(form, msg) {
  let el = $('.form-error', form);
  if (!el) { el = document.createElement('p'); el.className = 'form-error'; el.setAttribute('role', 'alert'); $('.actions', form).before(el); }
  el.innerHTML = icon('triangle-alert') + esc(msg);
  el.scrollIntoView({ block: 'nearest' });
}
