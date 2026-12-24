// Everything lives in IndexedDB on this device. One record holds the books; receipt photos sit in their own store.
import { freshState, sanitizeState, uid } from './logic.js';

let db, state = freshState(), queue = Promise.resolve();
const subs = new Set();
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('bahi') : null;
let onError = () => {};

const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (tx) => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });

function open() {
  const r = indexedDB.open('bahi', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('receipts'); };
  return req(r);
}
const read = () => req(db.transaction('kv').objectStore('kv').get('state'));

export async function initStore(errorHandler) {
  onError = errorHandler;
  db = await open();
  db.onversionchange = () => db.close();
  const saved = await read();
  if (saved) state = { ...freshState(), ...saved, settings: { ...freshState().settings, ...saved.settings } };
  navigator.storage?.persist?.().catch(() => {});
  // Another tab changed the books: take its copy so neither tab overwrites the other.
  channel?.addEventListener('message', async () => { state = (await read()) ?? state; subs.forEach((f) => f()); });
}

export const get = () => state;
export const subscribe = (f) => subs.add(f);

// fn edits a shallow draft: replace items, never mutate them. Resolves to true once saved on disk.
export function update(fn) {
  const next = { ...state, settings: { ...state.settings }, learned: { ...state.learned } };
  for (const k of ['accounts', 'categories', 'txns', 'recurring', 'goals']) next[k] = [...state[k]];
  fn(next);
  state = next;
  subs.forEach((f) => f());
  const write = queue.then(async () => {
    const tx = db.transaction('kv', 'readwrite', { durability: 'strict' });
    tx.objectStore('kv').put(next, 'state');
    await done(tx);
    channel?.postMessage('changed');
    return true;
  }).catch((e) => { console.error(e); onError(e); return false; });
  queue = write;
  return write;
}

export async function saveReceipt(blob) {
  const id = uid();
  const tx = db.transaction('receipts', 'readwrite');
  tx.objectStore('receipts').put(blob, id);
  await done(tx);
  return id;
}
export const getReceipt = (id) => req(db.transaction('receipts').objectStore('receipts').get(id));

// Drops photos no entry points to any more. Runs at startup so Undo keeps working during a session.
export async function pruneReceipts() {
  const used = new Set(state.txns.map((t) => t.receiptId).filter(Boolean));
  const tx = db.transaction('receipts', 'readwrite');
  const s = tx.objectStore('receipts');
  for (const k of await req(s.getAllKeys())) if (!used.has(k)) s.delete(k);
  await done(tx);
}

const toDataURL = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

export async function exportBackup() {
  const receipts = {};
  for (const t of state.txns) {
    const b = t.receiptId && await getReceipt(t.receiptId);
    if (b) receipts[t.receiptId] = await toDataURL(b);
  }
  return JSON.stringify({ app: 'bahi', exportedAt: new Date().toISOString(), state: { ...state, settings: { ...state.settings, pin: null } }, receipts });
}

export function readBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  const clean = sanitizeState(j?.state);
  return clean && { state: clean, receipts: j.receipts ?? {} };
}

export async function restoreBackup({ state: clean, receipts }) {
  const blobs = [];
  for (const [id, url] of Object.entries(receipts)) {
    const m = typeof url === 'string' && url.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (m) blobs.push([id, new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] })]);
  }
  const tx = db.transaction('receipts', 'readwrite');
  for (const [id, b] of blobs) tx.objectStore('receipts').put(b, id);
  await done(tx);
  return update((s) => { Object.assign(s, clean, { settings: { ...clean.settings, pin: s.settings.pin, onboarded: true } }); });
}

export const wipe = () => update((s) => {
  const f = freshState();
  Object.assign(s, f, { settings: { ...f.settings, lang: s.settings.lang, theme: s.settings.theme } });
});
