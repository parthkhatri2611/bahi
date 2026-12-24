// The few things that differ between a browser and the Android app.
const cap = () => window.Capacitor;
export const isNative = () => !!cap()?.isNativePlatform?.();
const plugin = (n) => cap()?.Plugins?.[n];

/* ---------- voice ---------- */

const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => isNative() || !!WebSR;

// Calls onText(text) as words arrive and onEnd(errorCode | null) exactly once. Returns { stop, cancel }.
export function listen(lang, { onText, onEnd }) {
  let over = false;
  const end = (err = null) => { if (!over) { over = true; onEnd(err); } };
  return isNative() ? listenNative(lang, onText, end, () => over) : listenWeb(lang, onText, end, () => over);
}

function listenWeb(lang, onText, end, isOver) {
  const sr = new WebSR();
  // Android Chrome repeats phrases in continuous mode, so there it stops after each sentence.
  sr.continuous = !/android/i.test(navigator.userAgent);
  sr.interimResults = true;
  sr.lang = lang;
  let quiet, heard = false, error = null;
  sr.onresult = (e) => {
    if (isOver()) return;
    heard = true;
    onText(Array.from(e.results, (r) => r[0].transcript.trim()).join(' '));
    clearTimeout(quiet);
    quiet = setTimeout(() => sr.stop(), 2600);
  };
  sr.onerror = (e) => { error = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', 'no-speech': 'silent', network: 'network', aborted: null }[e.error] ?? (e.error === 'aborted' ? null : 'failed'); };
  sr.onend = () => { clearTimeout(quiet); end(error ?? (heard ? null : 'silent')); };
  try { sr.start(); } catch { end('failed'); }
  return { stop: () => sr.stop(), cancel: () => { end(); sr.abort(); } };
}

function listenNative(lang, onText, end, isOver) {
  const SR = plugin('SpeechRecognition');
  const handles = [];
  let heard = false, timer;
  const finish = (err) => { clearTimeout(timer); handles.forEach((h) => h.remove()); end(err); };
  const wait = (ms) => { clearTimeout(timer); timer = setTimeout(() => finish(heard ? null : 'silent'), ms); };
  (async () => {
    if (!SR || !(await SR.available()).available) return finish('failed');
    if ((await SR.requestPermissions()).speechRecognition !== 'granted') return finish('blocked');
    if (isOver()) return;
    handles.push(await SR.addListener('partialResults', ({ matches }) => {
      if (isOver() || !matches?.[0]) return;
      heard = true; onText(matches[0]); wait(4000);
    }));
    // The plugin stays silent on errors in this mode, so a timer always closes the session.
    // The final text lands shortly after 'stopped'.
    handles.push(await SR.addListener('listeningState', ({ status }) => wait(status === 'stopped' ? 1500 : 9000)));
    wait(9000);
    await SR.start({ language: lang, maxResults: 1, partialResults: true, popup: false });
  })().catch((e) => { console.error(e); finish('failed'); });
  return {
    stop: () => { SR?.stop().catch(() => {}); wait(1200); },
    cancel: () => { SR?.stop().catch(() => {}); finish(); },
  };
}

/* ---------- files ---------- */

// Returns false if the person closed the share sheet.
export async function saveFile(name, text, type) {
  if (isNative()) {
    const { uri } = await plugin('Filesystem').writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
    try { await plugin('Share').share({ title: name, files: [uri] }); return true; } catch (e) { if (/cancel/i.test(e.message)) return false; throw e; }
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}

// Returns 'shared', 'copied' or null.
export async function shareText(text) {
  try {
    if (isNative()) { await plugin('Share').share({ text }); return 'shared'; }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return 'shared'; }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch { return null; }
}

/* ---------- reminder and back button (Android app only) ---------- */

export async function setReminder(time, body) {
  const LN = plugin('LocalNotifications');
  if (!LN) return false;
  await LN.cancel({ notifications: [{ id: 1 }] });
  if (!time) return true;
  if ((await LN.requestPermissions()).display !== 'granted') return false;
  const [hour, minute] = time.split(':').map(Number);
  await LN.schedule({ notifications: [{ id: 1, title: 'Bahi', body, schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
  return true;
}

export function onBackButton(fn) {
  const App = plugin('App');
  App?.addListener('backButton', () => { if (!fn()) App.exitApp(); });
}
