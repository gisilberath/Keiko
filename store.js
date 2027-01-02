// Data on this phone: the last copy from the dojo, and what still has to be sent.
const API = (window.KEIKO_API || '').trim();
export const DEMO = !API;
const P = 'keiko:';
const mem = {};
const get = (k, d) => { try { const v = localStorage.getItem(P + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } };
const set = (k, v) => { mem[k] = v; try { v === null ? localStorage.removeItem(P + k) : localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* storage is full or blocked: keep it in memory */ } };
export const pref = { get, set };

export const store = { token: get('token', null), state: get('state', null), out: get('out', []), problems: get('problems', []), name: get('name', ''), skew: get('skew', 0), at: get('at', 0), asked: get('asked', false), online: true, busy: false };
const subs = new Set();
export const onChange = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = () => subs.forEach((f) => f());
const KEPT = { token: null, state: null, out: [], problems: [], name: '', skew: 0, at: 0, asked: false };
const save = () => { Object.keys(KEPT).forEach((k) => set(k, store[k])); tell(); };

export const newId = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, (x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
const manila = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const addDays = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + n * 864e5).toISOString().slice(0, 10);
export const diff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
export const today = () => addDays(manila(), store.skew);

// opened from the Home screen icon, or in a browser tab
export const openedAs = () => (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches ? 'app' : 'browser');

// ---------- talking to the Google Sheet (or to the demo)
let core, db;
async function demoCall(req) {
  if (!core) {
    if (!window.Keiko) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'core.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    core = window.Keiko; const { demo } = await import('./demo.js'), day = manila(), old = get('demo', null);
    if (old && old.day === day) db = old.db; else { db = demo(core, day); store.out = []; }
  }
  const now = new Date(), env = { mail: () => {}, now: now.getTime(), today: manila(), stamp: manila() + ' ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now), pepper: 'demo', rnd: (n) => { let s = ''; while (s.length < n) s += newId(); return s.slice(0, n); } };
  const ans = core.run(db, JSON.parse(JSON.stringify(req)), env);
  set('demo', { day: manila(), db }); return JSON.parse(JSON.stringify(ans));
}
export const demoReset = async () => { set('demo', null); core = null; };
async function call(req, wait = 40000) {
  if (DEMO) { if (store.pretendOffline) throw new Error('offline'); return demoCall(req); }
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
  try {
    const r = await fetch(API, { method: 'POST', body: JSON.stringify(req), redirect: 'follow', credentials: 'omit', signal: stop.signal });
    const j = await r.json(); if (!j || typeof j.ok !== 'boolean') throw new Error('bad answer'); return j;
  } finally { clearTimeout(t); }
}

// why the dojo could not be asked, said truthfully
const why = (e) => e?.name === 'AbortError' ? 'The Google Sheet took too long to answer. Please try again.'
  : e?.name === 'SyntaxError' || e?.message === 'bad answer' ? 'The Google Sheet did not answer properly. Please try again in a moment.'
  : !navigator.onLine || e?.message === 'offline' ? 'No internet right now. Please try again when you are online.'
  : 'Could not reach the Google Sheet. Check your internet and try again.';

// ---------- logging back in on this phone without internet
// Log out locks the member's copy instead of deleting it. Each member has their own lock, opened by their own name and PIN.
// The PIN is never stored, only a slow one-way hash of it.
const locks = () => get('locks', {});
const setLock = (id, v) => { const all = { ...locks() }; if (v) all[id] = v; else delete all[id]; set('locks', all); };
const nameKey = (n) => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function hashPin(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256);
  return Array.from(new Uint8Array(bits), (x) => x.toString(16).padStart(2, '0')).join('');
}
async function remember(pin) { // after the dojo has accepted this PIN
  const me = store.state?.me; if (DEMO || !me || !crypto.subtle) return;
  const salt = newId(); setLock(me.id, { name: nameKey(me.name), salt, hash: await hashPin(pin, salt), fails: 0, until: 0 });
}
export const canReturn = () => !!locks()[store.state?.me?.id]?.hash;
const lockedWaiting = () => Object.entries(locks()).filter(([id, l]) => l.token && store.out.some((o) => o.pid === id));
async function sendLocked() { // unsent Keiko of members who logged out still go to the dojo
  for (const [id, l] of lockedWaiting()) {
    if (id === store.state?.me?.id && store.token) continue;
    const ans = await call({ token: l.token, ops: store.out.filter((o) => o.pid === id).slice(0, 40).map(({ id, op, data }) => ({ id, op, data })) });
    if (!ans.ok) { if (ans.code === 'login') setLock(id, null); continue; }
    const done = new Set((ans.results || []).map((r) => r.id));
    (ans.results || []).forEach((r) => { const o = store.out.find((x) => x.id === r.id); if (!r.ok && r.code !== 'twice' && o) store.problems.push({ id: o.id, pid: id, title: o.label || 'Something could not be saved', text: r.error }); });
    store.out = store.out.filter((o) => !done.has(o.id)); setLock(id, { ...l, state: ans.state }); save();
  }
}

// ---------- one request at a time
let line = Promise.resolve();
const inLine = (f) => { const p = line.then(f, f); line = p.catch(() => {}); return p; };
const mineOut = () => store.out.filter((o) => o.pid === store.state?.me?.id);

function take(ans) { // a fresh copy from the dojo
  if (ans.token) store.token = ans.token;
  store.state = ans.state; store.asked = false; store.at = Date.now();
  store.skew = Math.max(-2, Math.min(2, diff(ans.state.today, manila())));
  if (!store.state.me.fresh) mineOut().forEach((o) => guess(store.state, o.op, o.data));
}
async function send(extra) {
  if (!store.token) return { ok: false, error: 'Please log in again.' };
  const ops = mineOut().slice(0, 40).map(({ id, op, data }) => ({ id, op, data })), mine = store.state?.me?.id;
  store.busy = true; tell();
  try {
    const ans = await call({ token: store.token, ops: extra ? [...ops, extra] : ops, mode: openedAs() });
    store.online = true;
    if (!ans.ok) {
      if (ans.code === 'login') { if (store.state) setLock(store.state.me.id, null); store.token = null; store.asked = true; save(); }
      return { ok: false, error: ans.error || 'Something went wrong. Please try again.' };
    }
    const done = new Set();
    let last = null;
    (ans.results || []).forEach((r) => {
      if (extra && r.id === extra.id) { last = r; return; }
      done.add(r.id); const o = store.out.find((x) => x.id === r.id);
      if (!r.ok && r.code !== 'twice' && o) store.problems.push({ id: o.id, pid: mine, title: o.label || 'Something could not be saved', text: r.error });
    });
    store.out = store.out.filter((o) => !done.has(o.id)); take(ans); save();
    return last || { ok: true };
  } catch (e) { store.online = false; return { ok: false, offline: true, error: why(e) }; } finally { store.busy = false; tell(); }
}
export const sync = () => inLine(async () => {
  await sendLocked().catch(() => {});
  if (!store.token) return { ok: true };
  const r = await send(); if (r.ok && mineOut().length) return send(); return r;
});

// Things that may wait for internet: kept on the phone and sent later, in order.
export function queue(op, data, label) {
  const o = { id: newId(), op, data, label, pid: store.state.me.id };
  store.out = [...store.out, o]; guess(store.state, op, data); save(); sync(); return o.id;
}
// Things that need the dojo's answer right away.
export const act = (op, data) => inLine(async () => { const r = await send({ id: newId(), op, data }); if (op === 'setPin' && r.ok) await remember(data.pin); return r; });
export const waiting = () => mineOut();
export const dropProblem = (id) => { store.problems = store.problems.filter((p) => p.id !== id); save(); };

export const login = (name, pin) => inLine(async () => {
  store.busy = true; tell();
  try {
    const [id, lock] = Object.entries(locks()).find(([, l]) => l.name === nameKey(name)) || [];
    const fits = !!lock?.hash && !!lock.token && lock.until <= Date.now() && !!crypto.subtle && (await hashPin(pin, lock.salt)) === lock.hash;
    let ans;
    try { ans = await call({ login: { name, pin }, mode: openedAs() }, fits ? 6000 : 40000); } catch (e) { // the dojo cannot be asked
      store.online = false;
      if (!lock?.token) return { ok: false, code: 'offline', error: why(e) + ' This name has not logged out of this phone before, so it needs internet.' };
      if (lock.until > Date.now()) return { ok: false, code: 'wait:' + Math.ceil((lock.until - Date.now()) / 60000) };
      if (!fits) {
        const fails = lock.fails + 1, stop = fails >= 5;
        setLock(id, { ...lock, fails: stop ? 0 : fails, until: stop ? Date.now() + 15 * 60000 : 0 });
        return { ok: false, code: stop ? 'wait:15' : 'bad', error: 'The name or PIN is not right.' };
      }
      store.token = lock.token; store.state = lock.state; store.skew = lock.skew; store.at = lock.at; store.name = lock.state.me.name; store.asked = false;
      setLock(id, { name: lock.name, salt: lock.salt, hash: lock.hash, fails: 0, until: 0 }); save(); return { ok: true };
    }
    store.online = true;
    if (!ans.ok) { if (fits && (ans.code === 'bad' || ans.code === 'inactive')) setLock(id, { ...lock, hash: '' }); return ans; }
    store.name = ans.state.me.name; take(ans);
    const old = locks()[ans.state.me.id]?.token; if (old && old !== ans.token) call({ token: old, logout: true }).catch(() => {});
    await remember(pin).catch(() => {}); save(); return { ok: true }; // shown only once this phone can also let them back in
  } finally { store.busy = false; tell(); }
}).then((r) => { if (r.ok) sync(); return r; });
export const demoLogin = async (pid) => { store.token = 'demo-' + pid; store.state = null; const r = await inLine(() => send()); return r; };
export async function logout(forget) {
  const me = store.state?.me?.id, t = store.token, lock = locks()[me], keep = !forget && !DEMO && !!t && !!lock?.hash;
  if (keep) setLock(me, { ...lock, token: t, state: store.state, skew: store.skew, at: store.at });
  else { setLock(me, null); store.out = store.out.filter((o) => o.pid !== me); store.problems = store.problems.filter((p) => p.pid !== me); }
  store.token = null; store.state = null; store.asked = false; save();
  if (keep) sync(); else if (t && !DEMO) call({ token: t, logout: true }).catch(() => {});
}

// ---------- show a change at once, before the dojo answers
function guess(s, op, d) {
  if (!s || !s.mine) return;
  const nm = (id) => [...s.members, ...s.guests].find((x) => x.id === id), name = (id) => { const x = nm(id); return x ? x.n || x.name : ''; };
  if (op === 'submit') { const day = s.days.find((x) => x.date === d.date && !!x.ev === !!d.ev); if (day) day.sent = true; if (!d.late && !s.mine.log.some((l) => l.d === d.date)) s.mine.log.unshift({ d: d.date, s: d.taught ? 'You taught' : d.shown || '', t: 'phone' }); s.mine.log.sort((a, b) => (a.d < b.d ? 1 : -1)); }
  if (op === 'addGuest' && !s.guests.some((g) => g.id === d.id)) s.guests.push({ ...d, a: !!d.aikikai, y: !!d.yuk, days: [] });
  if (op === 'addGuestSensei' && !s.gsensei.some((g) => g.id === d.id)) s.gsensei.push({ ...d, a: !!d.aikikai, y: !!d.yuk, days: [] });
  if (op === 'addExtra' && !s.mine.extras.some((x) => x.id === d.id)) { s.mine.extras.unshift({ id: d.id, d: d.date, w: d.where, dojo: d.dojo, s: d.sensei, note: d.notes, from: d.from || '', to: d.to || '', taught: !!d.taught, who: (d.who || []).map(name) }); s.mine.xn = (s.mine.xn || 0) + 1; if (d.taught && d.date.slice(0, 4) === today().slice(0, 4)) s.mine.classes = (s.mine.classes || 0) + 1; s.mine.extras.sort((a, b) => (a.d < b.d ? 1 : -1)); const m = s.mine.months.find((x) => x.m === d.date.slice(0, 7)); if (m) m[d.where === 'Our dojo' ? 'b' : 'x']++; }
  if (op === 'shareExtra') s.mine.share = d.on;
  if (op === 'seen') s.notices.forEach((n) => { n.seen = true; });
  const c = (op === 'confirm' || op === 'lateName' || op === 'myCount') && s.confirm.find((x) => x.key === d.key);
  if (op === 'confirm' && c) {
    const on = {}; d.list.forEach((x) => { on[x.id] = x.n || 1; if (x.which) [c.sent, c.tagged, c.extra].forEach((l) => l.forEach((r) => { if (r.id === x.id) r.w = x.which; })); });
    [c.sent, c.tagged, c.extra].forEach((l) => l.forEach((r) => { if (on[r.id]) { r.on = true; r.k = on[r.id]; delete on[r.id]; } else if (d.part !== 'match') r.on = false; }));
    if (d.part !== 'match') c.extra = c.extra.filter((r) => r.on);
    Object.keys(on).forEach((id) => c.extra.push({ id, n: name(id), guest: !s.members.some((m) => m.id === id), on: true, k: on[id] }));
    if (d.part === 'match' && !c.done) c.part = true; else { c.done = true; c.part = false; c.by = s.me.name; c.at = c.at || today(); }
  }
  if (c && d.count) c.mine = d.count;
  if (op === 'lateName' && c) { const l = c.late.find((x) => x.id === d.id); if (l) { l.said = d.add ? 'add' : 'off'; if (d.add && ![...c.sent, ...c.tagged, ...c.extra].some((r) => r.id === d.id && r.on)) c.extra.push({ id: d.id, n: name(d.id), on: true, k: 1 }); } }
}

// ---------- when to look for news
let lastTry = 0;
const poke = (min) => { if ((!store.token && !lockedWaiting().length) || document.hidden || Date.now() - lastTry < min) return; lastTry = Date.now(); sync(); };
export function watch() {
  poke(0);
  addEventListener('online', () => poke(0));
  document.addEventListener('visibilitychange', () => poke(mineOut().length || lockedWaiting().length || !store.online ? 0 : 45000));
  setInterval(() => { if (mineOut().length || lockedWaiting().length || !store.online) poke(25000); else poke(5 * 60000); }, 10000);
}
