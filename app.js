import { html, render, useState, useEffect, useRef } from './files/preact.js';
import * as D from './store.js';
const { store, queue, act, today, addDays, diff, newId } = D;

// ---------- small helpers
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const GRADES = ['No grade yet', '6th Kyu', '5th Kyu', '4th Kyu', '3rd Kyu', '2nd Kyu', '1st Kyu', '1st Dan', '2nd Dan', '3rd Dan', '4th Dan', '5th Dan', '6th Dan', '7th Dan', '8th Dan'];
const HOME = 'Fudoshin Dojo', VARIOUS = 'VARIOUS';
const wd = (d) => new Date(d + 'T00:00:00Z').getUTCDay(), dm = (d) => +d.slice(8, 10) + ' ' + MON[+d.slice(5, 7) - 1], short = (d) => DAY[wd(d)] + ' ' + dm(d), dmy = (d) => dm(d) + ' ' + d.slice(0, 4), long = (d) => DAY[wd(d)] + ' ' + dmy(d);
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), first = (n) => n.split(' ')[0], low = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const listing = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const I = { plus: 'M12 5v14M5 12h14', tick: 'M5 12.5l4.5 4.5L19 7.5', bars: 'M5 19V10M12 19V5M19 19v-6', flag: 'M5 21V4h13l-2.5 4.5L18 13H5', find: 'M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0z', lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2', clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0z', del: 'M9 6h11v12H9l-6-6zM12 10l4 4M16 10l-4 4', cross: 'M6 6l12 12M18 6L6 18' };
const Icon = ({ d, s = 20, w = 2.4 }) => html`<svg aria-hidden="true" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d=${d}/></svg>`;

// ---------- where we are in the app
const nav = { tab: 'log', stack: [] };
let paint = () => {}, toastT;
const ui = { toast: null };
const drafts = {}; // what was picked but not sent, kept while moving between screens
const go = (page, p) => { nav.stack.push({ page, ...p }); paint(); };
const back = () => { nav.stack.pop(); paint(); };
const tab = (t) => { nav.tab = t; nav.stack = []; paint(); };
const toast = (text, bad) => { ui.toast = { text, bad }; clearTimeout(toastT); toastT = setTimeout(() => { ui.toast = null; paint(); }, bad ? 6000 : 3000); paint(); };
const guard = () => { try { history.pushState({ keiko: 1 }, ''); } catch { /* not allowed here */ } };
addEventListener('popstate', () => { if (nav.stack.length) { nav.stack.pop(); guard(); paint(); } else if (nav.tab !== 'log') { nav.tab = 'log'; guard(); paint(); } });
// Ask the dojo, and say so when it does not work.
async function ask(op, data) { const r = await act(op, data); if (!r.ok) toast(r.error, true); return r.ok ? r : null; }

const st = () => store.state, me = () => st().me, admin = () => me().admin, sensei = () => me().tag === 'Sensei', staff = () => sensei() || admin(), teacher = () => me().tag !== 'Member';
const role = () => (sensei() ? me().shown : me().name + ', ' + me().grade + (me().tag === 'Substitute' ? ', Substitute' : '')), roleA = () => (sensei() ? me().shown : me().name) + ', Dojo Admin';
const member = (id) => st().members.find((m) => m.id === id), guestOf = (id) => st().guests.find((g) => g.id === id), gsOf = (id) => st().gsensei.find((g) => g.id === id);
const tname = (id) => { if (id === VARIOUS) return 'Various Sensei'; const m = member(id); return m ? m.t || m.n : (gsOf(id) || {}).name || ''; };
const pname = (id) => (member(id) || {}).n || (guestOf(id) || {}).name || 'Unknown';
const regularOf = (d) => (d.kind ? 'Set for this day' : 'Regular, ' + DAYS[wd(d.date)]);
const hours = (d) => (d.from ? d.from + (d.to ? ' to ' + d.to : '') : '');

// ---------- shared pieces
const Head = ({ t, s, children }) => html`<header class="head"><img src="files/logo-small.png" alt="Fudoshin logo"/><div class="t"><h1>${t}</h1>${s && html`<p>${s}</p>`}</div>${children && html`<div class="hbs">${children}</div>`}</header>`;
const HB = ({ on, children }) => html`<button type="button" class="hb" onClick=${on}>${children}</button>`;
const Back = () => html`<${HB} on=${back}>Back<//>`;
const Btn = ({ on, off, two, children }) => { const [b, set] = useState(false); return html`<button type="button" class=${two ? 'btn2' : 'btn'} disabled=${off || b} onClick=${async () => { const r = on(); if (r && r.then) { set(true); try { await r; } finally { set(false); } } }}>${b ? 'One moment' : children}</button>`; };
const Chip = ({ on, pick, cls = '', off, children, label }) => html`<button type="button" class=${'chip ' + cls} aria-pressed=${!!on} aria-label=${label} disabled=${off} onClick=${pick}>${children}</button>`;
const Pick = ({ on, pick, children }) => html`<${Chip} cls="p" on=${on} pick=${pick}><span style="min-width:0;overflow-wrap:anywhere">${children}</span><${Icon} d=${on ? I.tick : I.plus} s=${18}/><//>`;
const Field = ({ l, v, set, ph, type = 'text', off, mode, max, min, note }) => { const id = useRef('f' + newId()).current; return html`<div class="f"><label for=${id}>${l}</label><input id=${id} class="in" type=${type} value=${v} placeholder=${ph} disabled=${off} inputmode=${mode} max=${max} min=${min} autocomplete="off" onInput=${(e) => set(e.target.value)}/>${note && html`<p class="s">${note}</p>`}</div>`; };
const Select = ({ l, v, set, opts, cls = 'in', aria, off, style }) => { const id = useRef('s' + newId()).current, s = html`<select id=${id} class=${cls} aria-label=${aria} disabled=${off} style=${style} onChange=${(e) => { const x = e.target.value; e.target.value = v; set(x); }}>${opts.map(([k, t]) => html`<option value=${k} selected=${String(k) === String(v)}>${t}</option>`)}</select>`; return l ? html`<div class="f"><label for=${id}>${l}</label>${s}</div>` : s; };
const Find = ({ q, set }) => html`<div class="find"><${Icon} d=${I.find}/><input class="in" type="search" aria-label="Find a member" placeholder="Find a member" value=${q} onInput=${(e) => set(e.target.value)}/></div>`;
const Tag = ({ c = '', i, children }) => html`<span class=${'tag ' + c}>${i && html`<${Icon} d=${i} s=${15}/>`}${children}</span>`;
const Nav = () => {
  const s = st(), t = today(), n = (s.issues || []).filter((x) => x.stale || !x.decided).length;
  const conf = sensei() || (teacher() && (s.confirm.some((c) => !c.asAdmin) || s.days.some((d) => d.date >= t && d.expected === me().id)));
  const T = [['log', 'Log a Keiko', I.plus], ['records', 'My records', I.bars], conf && ['confirm', 'Confirm', I.tick], admin() && ['issues', 'Issues', I.flag, n]].filter(Boolean);
  return html`<nav class="nav" aria-label="Main">${T.map(([k, l, i, b]) => html`<button type="button" key=${k} aria-current=${nav.tab === k ? 'page' : undefined} onClick=${() => { if (k === 'log' && drafts.log && /^(saved|late)$/.test(drafts.log.view)) { drafts.log.view = ''; drafts.log.day = ''; } tab(k); }}><span class="ic"><${Icon} d=${i} s=${24} w=${2}/>${b ? html`<span class="badge">${b}</span>` : ''}</span>${l}</button>`)}</nav>`;
};
const Screen = ({ head, foot, children }) => html`${head}<main key="m">${children}</main>${foot && html`<div class="foot">${foot}</div>`}<${Nav}/>`;
const Empty = ({ children }) => html`<p class="card s">${children}</p>`;
const Sheet = ({ close, children }) => html`<div class="veil" onClick=${(e) => e.target === e.currentTarget && close()}><div class="pop" role="dialog" aria-modal="true">${children}</div></div>`;

// ---------- login and first PIN
function Pins({ pin, set, word = 'PIN' }) {
  const add = (n) => set((p) => (p.length < 6 ? p + n : p)), del = () => set((p) => p.slice(0, -1));
  useEffect(() => { const k = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; if (/^\d$/.test(e.key)) add(e.key); else if (e.key === 'Backspace') del(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<div class="sp" style="align-items:center;min-height:32px"><span class="b">${word}</span><div class="pins" role="img" aria-label=${pin.length + ' of 6 digits entered'}>${[0, 1, 2, 3, 4, 5].map((i) => html`<i class=${i < pin.length ? 'on' : ''}></i>`)}</div></div>
  <div class="g3 keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => html`<button type="button" onClick=${() => add(String(n))}>${n}</button>`)}<span></span><button type="button" onClick=${() => add('0')}>0</button><button type="button" aria-label="Delete last digit" style="background:transparent" onClick=${del}><${Icon} d=${I.del} s=${26} w=${2}/></button></div>`;
}
const Hero = () => html`<header class="hero"><img class="l" src="files/logo.png" alt="Fudoshin Aikido logo"/><div class="n"><h1>Fudoshin</h1><p>Keiko attendance</p></div><img class="k2" src="files/fudoshin.svg" alt=""/><img class="k1" src="files/aikido.svg" alt="Aikido"/></header>`;
function Login() {
  const [name, setName] = useState(store.name), [pin, setPin] = useState(''), [err, setErr] = useState(''), [until, setUntil] = useState(D.pref.get('until', 0)), [, tick] = useState(0);
  const mins = Math.ceil((until - Date.now()) / 60000), ready = name.trim() && pin.length === 6;
  useEffect(() => { if (mins > 0) { const t = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t); } }, [until]);
  const enter = async () => {
    setErr(''); const r = await D.login(name.trim(), pin); setPin('');
    if (r.ok) { D.pref.set('until', null); tab('log'); return; }
    const w = /^wait:(\d+)/.exec(r.code || ''); if (w) { const u = Date.now() + w[1] * 60000; D.pref.set('until', u); setUntil(u); } else setErr(r.error);
  };
  return html`<${Hero}/><main class="login">
    ${D.DEMO && html`<${Demo}/>`}${store.asked && html`<p class="amb">Please log in again. Your saved Keiko are still on this phone.</p>`}
    <div class="f"><label for="nm">Your name</label><input id="nm" class="in" style="height:52px;font-size:18px" value=${name} autocomplete="username" autocapitalize="words" spellcheck="false" placeholder="Full name" onInput=${(e) => setName(e.target.value)}/></div>
    <${Pins} pin=${pin} set=${setPin}/>
    ${mins > 0 ? html`<${Btn} off>Wait ${plural(mins, 'minute')}<//><p class="amb" role="alert">The PIN was wrong 5 times. You can try again in ${plural(mins, 'minute')}.</p>` : html`<${Btn} on=${enter} off=${!ready}>Log in<//>${err ? html`<p class="amb" role="alert">${err}</p>` : html`<p class="s mid">The first login on this phone needs internet. After that, you can log Keiko offline.</p>`}`}
    <p class="s mid">Forgot your PIN? Ask your dojo admin.</p>
  </main>`;
}
function Demo() {
  const P = [['M006', 'Mika Torres', 'Member'], ['M001', 'Mori Sensei', 'Sensei'], ['M004', 'Jun Watanabe', 'Substitute'], ['M003', 'Elif Demir', 'Dojo Admin'], ['M009', 'Paulo Reis', 'First login']];
  return html`<div class="line sec"><h2>Try it with sample members</h2><p class="s">Nothing here is real, and nothing leaves this phone.</p><div class="g2">${P.map(([id, n, k]) => html`<${Chip} pick=${async () => { await D.demoLogin(id); tab('log'); }}><b>${k}</b><small>${n}</small><//>`)}<${Chip} pick=${async () => { await D.demoReset(); toast('Sample data is back to the start'); }}><b>Start over</b><small>Reset samples</small><//></div></div>`;
}
const DemoBar = () => html`<div class="demo"><span>Sample data</span><button type="button" onClick=${() => { store.pretendOffline = !store.pretendOffline; if (store.pretendOffline) store.online = false; else D.sync(); paint(); }}>${store.pretendOffline ? 'Internet is off' : 'Turn internet off'}</button><button type="button" onClick=${async () => { store.pretendOffline = false; await D.sync(); Object.keys(drafts).forEach((k) => delete drafts[k]); store.token = null; nav.stack = []; paint(); }}>Change person</button></div>`;
function NewPin() {
  const [a, setA] = useState(''), [b, setB] = useState(''), [two, setTwo] = useState(false), pin = two ? b : a;
  const next = async () => {
    if (!two) { if (/^(\d)\1{5}$/.test(a) || '01234567890'.includes(a) || '09876543210'.includes(a)) { setA(''); return toast('That PIN is too easy to guess. Please choose another one.', true); } return setTwo(true); }
    if (a !== b) { setA(''); setB(''); setTwo(false); return toast('The two PINs are not the same. Please start again.', true); }
    const r = await ask('setPin', { pin: a }); if (r) toast('Your PIN is saved'); else { setA(''); setB(''); setTwo(false); }
  };
  return html`<${Hero}/><main class="login"><div><h2 style="font-size:22px;font-weight:900">${two ? 'Type it again' : 'Choose your own PIN'}</h2><p class="s" style="font-size:16px">Hi ${first(me().name)}. ${two ? 'This checks that there is no typing mistake.' : 'This replaces the PIN from your dojo admin.'}</p></div>
    <${Pins} key=${two} pin=${pin} set=${two ? setB : setA}/><${Btn} on=${next} off=${pin.length < 6}>${two ? 'Save my PIN' : 'Next'}<//>
    <p class="s mid">Fudoshin keeps your name, rank and attendance. Only senseis and admins can see your attendance.</p></main>`;
}

// ---------- guests
const G0 = { name: '', grade: '', dojo: '', aikikai: '', yuk: '', other: '', event: '' };
function GuestForm({ use, close }) { // a guest practitioner, from Log or Confirm
  const [v, set] = useState(G0), [old, setOld] = useState(''), p = (k) => (x) => set({ ...v, [k]: x }), past = st().guests.slice().sort((a, b) => (a.name < b.name ? -1 : 1));
  const choose = (id) => { const g = guestOf(id); setOld(id); set(g ? { ...G0, name: g.name, grade: g.grade || '', dojo: g.dojo || '' } : G0); }, ok = v.name.trim();
  const add = () => { const same = old || (past.find((g) => low(g.name) === low(v.name.trim())) || {}).id; if (same) return use(same); const id = 'G' + newId(); queue('addGuest', { ...v, id, name: v.name.trim() }, 'Guest ' + v.name); use(id); };
  return html`<${Head} t="Guest practitioner" s="Fill in what you know. Only the name is needed."/><main>
    ${past.length > 0 && html`<${Select} l="Been here before?" v=${old} set=${choose} opts=${[['', 'Choose a past guest'], ...past.map((g) => [g.id, [g.name, g.grade].filter(Boolean).join(', ')])]}/>`}
    <${Field} l="Name" v=${v.name} set=${p('name')} ph="Full name" off=${!!old}/>
    <div class="two"><${Field} l="Grade" v=${v.grade} set=${p('grade')} ph="Example: 2nd Kyu" off=${!!old}/><${Field} l="Home dojo or place" v=${v.dojo} set=${p('dojo')} ph="Dojo, city" off=${!!old}/></div>
    ${old ? html`<p class="s">Their details are already on file. ${staff() ? 'You can change them in Guests.' : 'A sensei or the dojo admin can change them.'}</p>` : html`<${Field} l="Aikikai Membership No." v=${v.aikikai} set=${p('aikikai')} ph="If they know it"/><${Field} l="Yukyusha No." v=${v.yuk} set=${p('yuk')} ph="If they know it"/><${Field} l="Other information" v=${v.other} set=${p('other')} ph="Anything else worth keeping"/>`}
  </main><div class="foot"><${Btn} off=${!ok} on=${add}>${ok ? 'Add this guest' : 'Enter a name first'}<//><${Btn} two on=${close}>Back<//></div>`;
}
function GuestSensei({ use, close, start }) {
  const g0 = start && gsOf(start), [v, set] = useState(g0 ? { ...G0, ...g0 } : G0), [old, setOld] = useState(g0 ? g0.id : ''), p = (k) => (x) => set({ ...v, [k]: x }), ok = v.name.trim();
  const add = () => { const same = old || (st().gsensei.find((g) => low(g.name) === low(v.name.trim())) || {}).id; if (same) return use(same); const id = 'S' + newId(); queue('addGuestSensei', { id, name: v.name.trim(), grade: v.grade, dojo: v.dojo, event: v.event, other: v.other }, 'Guest sensei ' + v.name); use(id); };
  return html`<${Head} t="Guest sensei" s="Fill in what you know. Only the name is needed."/><main>
    ${st().gsensei.length > 0 && html`<section class="sec"><h2>Has this guest visited before?</h2><div class="g2">${st().gsensei.map((g) => html`<${Chip} on=${old === g.id} pick=${() => { const off = old === g.id; setOld(off ? '' : g.id); set(off ? G0 : { ...G0, ...g }); }}><b>${g.name}</b><small>${g.grade || g.dojo || 'Guest'}</small><//>`)}</div></section>`}
    <${Field} l="Name" v=${v.name} set=${p('name')} ph="Full name" off=${!!old}/>
    <div class="two"><${Field} l="Grade" v=${v.grade} set=${p('grade')} ph="Example: 6th Dan" off=${!!old}/><${Field} l="Home dojo or place" v=${v.dojo} set=${p('dojo')} ph="Dojo, city" off=${!!old}/></div>
    ${!old && html`<${Field} l="Occasion" v=${v.event} set=${p('event')} ph="Example: anniversary seminar"/><div class="f"><label for="gn">Other information</label><textarea id="gn" class="in" placeholder="Teacher, techniques taught, who invited them" value=${v.other} onInput=${(e) => p('other')(e.target.value)}></textarea></div>`}
  </main><div class="foot"><${Btn} off=${!ok} on=${add}>${ok ? 'Use this guest sensei' : 'Enter a name first'}<//><${Btn} two on=${close}>Back<//></div>`;
}

// ---------- log a Keiko
const logDays = () => { const t = today(); return st().days.filter((d) => d.date <= t && diff(t, d.date) <= 7 && !d.no).sort((a, b) => (a.date < b.date ? 1 : -1)); };
function LogTab() {
  const days = logDays(), t = today(), open = days.filter((d) => !d.sent && !d.done), dr = drafts.log || (drafts.log = {}), [, re] = useState(0), set = (o) => { Object.assign(dr, o); re((x) => x + 1); };
  const cur = days.find((d) => d.date === dr.day) || days[0], f = cur && (dr[cur.date] = dr[cur.date] || {}), put = (o) => { Object.assign(f, o); set({}); }, view = dr.view;
  if (cur && view && view !== 'saved' && view !== 'extra') dr.day = cur.date; // stay on this day while a form is open
  if (view === 'extra') return html`<${Extra} close=${() => set({ view: '' })} saved=${() => { set({ view: '' }); tab('records'); }}/>`;
  if (!cur) return html`<${Screen} head=${html`<${LogHead}/>`}><${Empty}>There was no Keiko in the last 7 days.<//>
    <${Btn} two on=${() => set({ view: 'extra' })}>Add an extra Keiko<//><//>`;
  if (view === 'saved') return html`<${Saved} date=${dr.saved} other=${() => set({ view: '', day: '' })} extra=${() => set({ view: 'extra' })}/>`;
  if (view === 'other') return html`<${Senpai} skip=${me().id} close=${() => set({ view: '' })} use=${(id) => { put({ sensei: id, self: false }); set({ view: '' }); }}/>`;
  if (view === 'guest') return html`<${GuestSensei} start=${gsOf(f.sensei) ? f.sensei : ''} close=${() => set({ view: '' })} use=${(id) => { put({ sensei: id, self: false }); set({ view: '' }); }}/>`;
  if (view === 'visitor') return html`<${GuestForm} close=${() => set({ view: '' })} use=${(id) => { put({ who: [...new Set([...(f.who || []), id])] }); set({ view: '' }); }}/>`;
  if (view === 'late' && cur.done) return html`<${Late} d=${cur} close=${() => set({ view: '', day: '' })}/>`;

  const mid = me().id, mine = cur.expected === mid, self = teacher() && !cur.locked && !cur.done && (f.self ?? mine), pick = cur.locked ? cur.expected : self ? '' : f.sensei ?? (mine ? '' : cur.expected), who = f.who || [], ready = cur.locked || self || pick, kc = f.n || cur.held, exp = tname(cur.expected) || cur.teacher;
  const chooser = !cur.locked && !self, full = teacher() || admin(), list = [];
  if (chooser) {
    const S = full ? st().teachers.map((x) => ({ id: x.id, n: x.n, k: x.sub ? 'Substitute' : 'Sensei' })) : st().members.filter((m) => m.s).map((m) => ({ id: m.id, n: m.t || m.n, k: 'Sensei' }));
    if (cur.expected && cur.expected !== mid && !S.some((x) => x.id === cur.expected)) S.unshift({ id: cur.expected, n: exp, k: gsOf(cur.expected) ? 'Guest sensei' : '' });
    S.filter((x) => x.id !== mid).forEach((x) => list.push({ ...x, k: x.id === cur.expected && x.id !== cur.base ? 'Teaches this day' : x.id === cur.base ? regularOf(cur) : x.k, on: x.id === pick, go: () => put({ sensei: x.id }) }));
    list.sort((a, b) => (b.id === cur.expected) - (a.id === cur.expected) || (a.k === 'Substitute') - (b.k === 'Substitute'));
    const g = gsOf(pick), sp = pick && !g && !list.some((x) => x.id === pick);
    if (!full) list.push({ id: 'o', n: sp ? pname(pick) : 'Senpai', k: sp ? 'Taught instead' : 'Pick a member', on: sp, go: () => set({ view: 'other' }) });
    if (!g || g.id !== cur.expected) list.push({ id: 'g', n: g ? g.name : 'Guest sensei', k: g ? 'Guest, tap to edit' : 'Add their details', on: !!g, go: () => set({ view: 'guest' }) });
  }
  const big = teacher() && !cur.locked && (self || mine || !cur.expected);
  const note = self ? (mine ? (cur.base === mid ? 'Set for you, as the ' + (cur.kind ? 'sensei for this day' : 'regular sensei on ' + DAYS[wd(cur.date)]) + '. If you were absent, tap to turn it off.' : 'Set for you. After the Keiko, you confirm who attended.') : 'If members pick you too, you confirm the list.' + (exp ? ' If ' + exp + ' also says they taught, the dojo admin decides.' : ''))
    : big && mine ? 'You are marked absent. Another sensei can now say they taught.' : chooser && !cur.expected ? 'There is no regular sensei for this day.' : '';
  const mates = Object.fromEntries(st().mine.mates.map((m) => [m.l, m.n])), q = low(f.q || ''), people = st().members.filter((m) => m.id !== mid && m.id !== pick && low(m.n).includes(q)).sort((a, b) => (mates[b.n] || 0) - (mates[a.n] || 0));
  const flip = (id) => put({ who: who.includes(id) ? who.filter((x) => x !== id) : [...who, id] });
  const save = () => { queue('submit', { id: newId(), date: cur.date, sensei: pick, taught: self, count: f.count || 'Bonus', who: who.filter((x) => x !== pick), n: kc, made: today(), shown: cur.locked ? cur.teacher || 'Various Sensei' : tname(pick) }, 'Your list for ' + short(cur.date)); f.sum = { self, sensei: cur.locked ? cur.name + ', ' + (cur.teacher || 'Various Sensei') + ', ' + kc + ' Keiko' : self ? 'Taught by you' : tname(pick), who: who.filter((x) => x !== pick).map(pname), boss: cur.locked || gsOf(pick) ? '' : tname(pick) }; set({ view: 'saved', saved: cur.date }); };
  const chosen = (d) => { set({ day: d.date }); if (d.done && !d.sent && !d.taught) set({ view: 'late' }); };
  const D4 = html`<section class="sec"><div class="sp"><h2>When did you train?</h2><span class="s">Up to 1 week ago</span></div><div class=${days.length > 4 ? 'scroll' : 'g4'}>${days.map((d) => html`<${Chip} key=${d.date} cls="day" on=${d.date === cur.date} pick=${() => chosen(d)} label=${long(d.date) + (d.sent ? ', already sent' : '')}><small>${d.sent ? '✓ Sent' : d.date === t ? 'Today' : DAY[wd(d.date)]}</small><b>${dm(d.date)}</b><//>`)}</div></section>`;
  if (cur.sent || cur.done) return html`<${Screen} head=${html`<${LogHead}/>`} foot=${html`${cur.done && !cur.sent && !cur.taught && html`<${Btn} on=${() => set({ view: 'late' })}>Check the list<//>`}<${Btn} two on=${() => set({ view: 'extra' })}>Add an extra Keiko<//>`}>${D4}
    <section class="card"><h2>${long(cur.date)}</h2><p style="margin-top:4px">${cur.done ? (cur.taught ? 'You taught this Keiko. The list is confirmed.' : cur.by + ', confirmed') : 'You sent your list. ' + (cur.locked ? 'A sensei' : 'The sensei') + ' still has to confirm it.'}</p></section>${!open.length && html`<${Empty}>You have sent every Keiko of the last 7 days.<//>`}<//>`;
  return html`<${Screen} head=${html`<${LogHead}/>`} foot=${html`<p class="s mid">${self ? 'You can still add or remove names before you confirm.' : 'You can submit only once, so check it first.'}</p><${Btn} off=${!ready} on=${save}>${self ? 'Save Keiko' : ready ? 'Submit my list' : 'Pick the sensei first'}<//>`}>
    ${D4}
    ${cur.kind && html`<div class="line"><p class="b">${cur.name}</p><p class="s">${cur.place}${cur.kind === 'Practice' ? (hours(cur) ? ', ' + hours(cur) : '') : (cur.of > 1 ? ', day ' + cur.nth + ' of ' + cur.of : '') + ', ' + cur.held + ' Keiko ' + (cur.date === t ? 'today' : 'that day')}</p></div>`}
    <section class="sec"><h2>Who’s your sensei?</h2>
      ${mine && cur.base && cur.base !== mid && !cur.locked && html`<div class="amb sp" style="align-items:center"><span>${tname(cur.base)} chose you to teach.</span>${cur.date === t && html`<button type="button" class="lnk" onClick=${() => go('upcoming')}>Pass it on</button>`}</div>`}
      ${cur.locked && html`<div class="chip p" style="padding:10px 14px"><span><b>${cur.expected && cur.expected !== VARIOUS ? exp : 'Various Sensei'}</b><small>${cur.names || (gsOf(cur.expected) ? 'Guest sensei, set' : 'Set') + ' by ' + cur.setBy}</small></span><${Icon} d=${I.lock}/></div>`}
      ${big && html`<${Pick} on=${self} pick=${() => put({ self: !self })}><b>${mine || !cur.expected ? 'I taught this Keiko' : exp + ' was absent, I taught'}</b><//>`}
      ${note && html`<p class="s">${note}</p>`}
      ${self && html`<div class="sp" style="align-items:center"><span class="b">Count it for me as</span><${Select} cls="sel" aria="Count it for me as" v=${f.count || 'Bonus'} set=${(x) => put({ count: x })} opts=${[['Bonus', 'Bonus Keiko'], ['Fudoshin', 'Fudoshin Keiko'], ['None', 'Do not count it']]}/></div>`}
      ${chooser && html`<div class="g2">${list.map((c) => html`<${Chip} key=${c.id} on=${c.on} pick=${c.go}><b>${c.n}</b><small>${c.k}</small><//>`)}${teacher() && !big && html`<${Chip} pick=${() => put({ self: true })}><b>I taught</b><small>${exp} absent</small><//>`}</div>`}
    </section>
    ${cur.held > 1 && html`<section class="sec"><h2>How many Keiko did you attend?</h2><div class="g4">${Array.from({ length: cur.held }, (_, i) => i + 1).map((n) => html`<${Chip} cls="c" on=${n === kc} pick=${() => put({ n })}>${n}<//>`)}</div><p class="s">${kc === 1 ? '1 counts in your Fudoshin record.' : '1 counts in your Fudoshin record, and ' + (kc - 1) + (kc === 2 ? ' goes' : ' go') + ' to your bonus count.'}</p></section>`}
    <section class="sec"><div class="sp"><h2>${self ? 'Who attended?' : 'Who do you remember training with?'}</h2><span class="s">Optional</span></div>
      <${Find} q=${f.q || ''} set=${(x) => put({ q: x })}/>
      <div class="g2">${people.map((m) => html`<${Pick} key=${m.id} on=${who.includes(m.id)} pick=${() => flip(m.id)}>${m.n}<//>`)}${who.filter(guestOf).map((id) => html`<${Pick} key=${id} on pick=${() => flip(id)}>${pname(id)}<//>`)}${cur.guestsOk && html`<${Pick} key="g" pick=${() => set({ view: 'visitor' })}>Add a guest<//>`}</div>
      ${q && !people.length && html`<p class="s">No member found.</p>`}
    </section><//>`;
}
const LogHead = () => html`<${Head} t="Log a Keiko" s=${role()}><${HB} on=${() => (admin() ? go('setup') : go('members'))}>Members<//><//>`;
function Senpai({ use, close, skip }) {
  const [q, set] = useState(''), L = st().members.filter((m) => !m.s && m.id !== skip && low(m.n).includes(low(q)));
  return html`<${Head} t="Who’s your sensei?" s="Pick the senpai who taught"/><main><${Find} q=${q} set=${set}/><div class="list">${L.map((m) => html`<button type="button" class="row" key=${m.id} onClick=${() => use(m.id)}><span class="g b">${m.n}</span><span class="s">${m.g}</span></button>`)}</div>${!L.length && html`<${Empty}>No member found.<//>`}</main><div class="foot"><${Btn} two on=${close}>Back<//></div>`;
}
function Saved({ date, other, extra }) {
  const f = drafts.log[date] || {}, s = f.sum || { who: [] }, out = D.waiting().some((o) => o.op === 'submit' && o.data.date === date), L = st().mine.log.find((l) => l.d === date), ok = L && L.t === 'ok';
  const step = (on, i, t, x) => html`<li><span class=${'o ' + (on ? 'on' : '')}><${Icon} d=${i}/></span><div><p class="b">${t}</p><p class="s">${x}</p></div></li>`;
  return html`<${Screen} head=${html`<${Head} t="List submitted" s="You can no longer change this list"/>`} foot=${html`<${Btn} on=${() => tab('records')}>See my records<//><div class="two"><${Btn} two on=${other}>Log a different day<//><${Btn} two on=${extra}>Add an extra Keiko<//></div>`}>
    <section class="card"><p class="b" style="font-size:18px">${long(date)}</p><p>${s.sensei}</p><p class="s">${s.who.length ? 'With ' + s.who.join(', ') : 'No training partners added'}</p></section>
    <ol class="steps">${step(true, I.phone, out ? 'Saved on this phone' : 'Sent to the dojo', out ? (store.online ? 'Sending it now.' : 'You are offline now. It sends by itself when you have internet.') : 'Your list arrived safely.')}${step(ok, I.clock, 'Waiting for sensei', s.self ? 'When members pick you too, you confirm the list.' : (s.boss || 'A sensei') + (s.boss ? ' decides who attended.' : ' confirms who attended.'))}${step(ok, I.tick, 'Confirmed', 'Then it counts in your records.')}</ol><//>`;
}
function Extra({ close, saved }) {
  const t = today(), D3 = [0, 1, 2].map((i) => addDays(t, -i)), [v, set] = useState({ date: t, where: 'Another dojo', dojo: '', sensei: '', notes: '', other: false }), p = (k) => (x) => set({ ...v, [k]: x });
  const save = () => { queue('addExtra', { id: newId(), date: v.date, where: v.where, dojo: v.dojo, sensei: v.sensei, notes: v.notes }, 'Extra Keiko on ' + short(v.date)); toast('Extra Keiko saved'); saved(); };
  return html`<${Head} t="Extra Keiko" s="Only for your own record"/><main>
    <section class="sec"><h2>When did you train?</h2><div class="g4">${D3.map((d, i) => html`<${Chip} cls="day" on=${!v.other && v.date === d} pick=${() => set({ ...v, date: d, other: false })}><small>${i ? DAY[wd(d)] : 'Today'}</small><b>${dm(d)}</b><//>`)}<${Chip} cls="day" on=${v.other} pick=${() => set({ ...v, other: true })}><small>Other</small><b>Pick</b><//></div>${v.other && html`<${Field} l="Date" type="date" max=${t} v=${v.date} set=${p('date')}/>`}</section>
    <section class="sec"><h2>Where?</h2><div class="g2">${['Our dojo', 'Another dojo'].map((w) => html`<${Chip} cls="c" on=${v.where === w} pick=${() => set({ ...v, where: w })}>${w}<//>`)}</div></section>
    ${v.where === 'Another dojo' && html`<${Field} l="Which dojo?" v=${v.dojo} set=${p('dojo')} ph="Dojo, city"/>`}
    <${Field} l="Who’s your sensei?" v=${v.sensei} set=${p('sensei')} ph="Name, if you want to keep it"/><${Field} l="Notes" v=${v.notes} set=${p('notes')} ph="Example: weapons seminar"/>
  </main><div class="foot"><p class="s mid">No sensei confirms this. It does not add to your Fudoshin count.</p><${Btn} off=${!v.date || v.date > t} on=${save}>Save extra Keiko<//><${Btn} two on=${close}>Back<//></div>`;
}
function Late({ d, close }) {
  const mid = me().id, on = d.list.some((x) => x.id === mid), [add, set] = useState(on ? [] : [mid]), [q, setQ] = useState(''), [sent, setSent] = useState(null), until = short(addDays(d.date, 7));
  const guest = st().gsensei.some((g) => (d.by || '').includes(g.name)) || /Various/.test(d.by), who = guest ? d.boss : d.by, P = st().members.filter((m) => !d.list.some((x) => x.id === m.id) && (m.t || m.n) !== d.by && low(m.n).includes(low(q))).sort((a, b) => (b.id === mid) - (a.id === mid));
  const send = () => { queue('submit', { id: newId(), date: d.date, who: add, late: true, made: today() }, 'Your late list for ' + short(d.date)); setSent(add); };
  if (sent) return html`<${Screen} head=${html`<${Head} t=${sent.length ? 'Sent' : 'List checked'} s=${role()}/>`} foot=${html`<${Btn} on=${() => tab('records')}>See my records<//><${Btn} two on=${close}>Log a different day<//>`}><section class="card"><p class="b">${long(d.date)}</p><p>${d.by}</p><p class="s" style="margin-top:6px">${sent.length ? 'Missing: ' + sent.map((x) => (x === mid ? 'you' : pname(x))).join(', ') + '. ' + who + ' decides if the list changes.' : 'You agreed with the list. Nothing changes in the record.'}</p></section><//>`;
  return html`<${Screen} head=${html`<${Head} t=${short(d.date)} s=${role()}><${HB} on=${close}>Back<//><//>`} foot=${html`<p class="s mid">${add.length ? who + ' is asked when 2 members send the same name, and decides.' : 'You can send this only once.'}</p><${Btn} on=${send}>${add.length ? 'Send ' + add.length + ' missing ' + (add.length === 1 ? 'name' : 'names') : 'Yes, this list is right'}<//>`}>
    <p>${who} has confirmed this Keiko. You can check the list until ${until}.</p><p class=${on ? 'grn' : 'amb'}>${on ? 'You are on this list' : 'You are not on this list'}</p>
    <section class="sec"><h2>Who attended (${d.list.length})</h2><div class="list">${d.list.map((m) => html`<div class="row" style="min-height:46px"><span class="g b">${m.n}</span><span class="s">${m.id === mid ? 'You' : m.g}</span></div>`)}</div></section>
    <section class="sec"><h2>Is anyone missing?</h2>${P.length > 8 || q ? html`<${Find} q=${q} set=${setQ}/>` : ''}<div class="g2">${P.map((m) => html`<${Pick} key=${m.id} on=${add.includes(m.id)} pick=${() => set(add.includes(m.id) ? add.filter((x) => x !== m.id) : [...add, m.id])}>${m.id === mid ? 'Me' : m.n}<//>`)}</div></section><//>`;
}

// ---------- my records
const SHOW = [['year', 'Keiko this year'], ['count', 'Keiko since last grading'], ['next', 'Next rank'], ['month', 'Monthly attendance'], ['who', 'Who I trained with'], ['sensei', 'Classes taught per sensei'], ['bonus', 'Bonus Keiko'], ['extra', 'Extra Keiko, only for me']];
const STAT = { phone: ['Saved on this phone', I.phone, 'n'], wait: ['Waiting for sensei', I.clock, 'w'], ok: ['Confirmed', I.tick, ''], no: ['Not counted', I.cross, 'r'] };
function Record({ r, show, own }) {
  const c = r.c, y = today().slice(0, 4), max = Math.max(8, ...r.months.map((m) => m.n + m.b + m.x)), h = (n) => 'height:' + (n * 70) / max + 'px', [all, setAll] = useState(false), more = all ? r.log : r.log.slice(0, 20);
  return html`${(show.year || show.count) && html`<div class="two">${show.year && html`<section class="card"><p class="big">${c.year}</p><h2 style="margin-top:8px">Keiko this year</h2><p class="s">Since 1 Jan ${y}</p></section>`}${show.count && html`<section class="card">${c.known ? html`<p class="big">${c.since}</p><h2 style="margin-top:8px">Since last grading</h2><p class="s">${r.grade}${r.last ? ', ' + dmy(r.last) : ''}</p>` : html`<h2>Since last grading</h2><p class="s" style="margin-top:6px">${own ? 'Not added yet. Your dojo admin will add it.' : 'The older count is not added yet.'}</p>`}</section>`}</div>`}
  ${show.next && html`<section class="card"><div class="sp"><h2>${c.next ? 'Next rank: ' + c.next : 'Next rank'}</h2>${c.known && c.need != null && html`<span class="b" style="color:var(--acc)">${c.since} of ${c.need}</span>`}</div>${c.known && c.need ? html`<div role="img" aria-label=${c.since + ' of ' + c.need + ' Keiko'} style="height:10px;margin:8px 0;border-radius:5px;background:var(--line);overflow:hidden"><div style=${'height:100%;background:var(--onl);width:' + Math.min(100, (c.since / c.need) * 100) + '%'}></div></div>` : ''}<p class="s">${c.left > 0 ? c.left + ' more Keiko for the minimum. ' : c.ready ? 'You have reached the minimum. ' : c.text + '. '}${own ? 'Your sensei decides when you are ready.' : 'The sensei decides.'}</p></section>`}
  ${show.month && html`<section class="card"><div class="sp" style="align-items:center;margin:-8px 0 4px;min-height:44px"><h2>Monthly attendance</h2>${own && html`<button type="button" class="lnk" onClick=${() => { (drafts.log = drafts.log || {}).view = 'extra'; tab('log'); }}>Add other dojo</button>`}</div>
    <div class="bars">${r.months.map((m) => html`<div role="img" aria-label=${m.l + ': ' + m.n + ' Fudoshin, ' + m.b + ' bonus, ' + m.x + ' other dojos'}><span class="b" style="white-space:nowrap">${m.n}${m.b > 0 && html`<span style="color:var(--bonus)">+${m.b}</span>`}${m.x > 0 && html`<span style="color:var(--other)">+${m.x}</span>`}</span>${m.x > 0 && html`<i style=${h(m.x) + ';background:var(--other);border-radius:4px 4px 0 0;margin-bottom:2px'}></i>`}${m.b > 0 && html`<i style=${h(m.b) + ';background:var(--bonus);margin-bottom:2px;border-radius:' + (m.x ? 0 : '4px 4px 0 0')}></i>`}<i style=${h(m.n) + ';background:var(--onl);border-radius:' + (m.x || m.b ? 0 : '4px 4px 0 0')}></i><span style="color:var(--mut);margin-top:3px">${m.l}</span></div>`)}</div>
    <div class="key"><span><i style="background:var(--onl)"></i>Fudoshin</span><span><i style="background:var(--bonus)"></i>Bonus</span><span><i style="background:var(--other)"></i>Other dojos</span></div><p class="s" style="margin-top:4px">Bonus and other dojos are not in Fudoshin count.</p></section>`}
  ${show.who && html`<section class="card"><h2>${own ? 'Who I trained with' : 'Trained with'}</h2>${r.mates.map((p) => html`<div class="sp" style="padding-top:7px"><span>${p.l}</span><b>${p.n}</b></div>`)}${!r.mates.length && html`<p class="s">Nothing yet.</p>`}</section>`}
  ${show.sensei && html`<section class="card"><h2>Classes taught per sensei</h2><p class="s">From the Keiko ${own ? 'you' : 'they'} attended</p>${r.taught.map((p) => html`<div class="sp" style="padding-top:7px"><span>${p.l}</span><b>${p.n}</b></div>`)}</section>`}
  ${show.bonus && html`<section class="card"><h2>Bonus Keiko (${r.bonus.reduce((a, b) => a + b.n, 0)})</h2><p class="s" style="margin:2px 0 4px">More than one Keiko in a seminar or event day, and Keiko ${own ? 'you' : 'they'} taught if ${own ? 'you' : 'they'} count them here. Kept apart from the Fudoshin count.</p>${r.bonus.map((p) => html`<div class="sp" style="padding:7px 0;border-top:1px solid var(--line)"><div><p class="b">${short(p.d)}</p><p class="s">${p.w}</p></div><b style="color:var(--bonus)">+${p.n}</b></div>`)}</section>`}
  ${show.extra && html`<section class="card"><div class="sp"><h2>Extra Keiko (${r.extras.length})</h2>${own && html`<button type="button" class="lnk" style="margin:-10px 0" onClick=${() => { (drafts.log = drafts.log || {}).view = 'extra'; tab('log'); }}>Add</button>`}</div><p class="s">${own ? 'Only for you. ' : ''}Not in ${own ? 'your' : 'the'} Fudoshin count.</p>${r.extras.map((x) => html`<div style="padding:7px 0;border-top:1px solid var(--line);margin-top:4px"><p class="b">${short(x.d)}</p><p class="s">${[x.w === 'Our dojo' ? 'Our dojo, second Keiko that day' : 'Another dojo', x.dojo, x.s, x.note].filter(Boolean).join(', ')}</p></div>`)}</section>`}
  <section class="sec"><div><h2>${own ? 'My Keiko' : 'Keiko'}</h2><p class="s">Only confirmed Keiko are counted above.</p></div>${r.log.length ? html`<div class="list">${more.map((e) => html`<div class="row"><div class="g"><p class="b">${short(e.d)}</p><p class="s">${e.s}${e.t === 'ok' && e.c === 'None' ? ', not counted' : ''}</p></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><${Tag} c=${STAT[e.t][2]} i=${STAT[e.t][1]}>${STAT[e.t][0]}<//>${e.admin && html`<${Tag} c="w">By dojo admin<//>`}</div></div>`)}</div>${r.log.length > 20 && !all && html`<${Btn} two on=${() => setAll(true)}>Show all<//>`}` : html`<${Empty}>${own ? 'Your confirmed Keiko will show here.' : 'No Keiko yet.'}<//>`}</section>
  <div class="vouch"><${Tag} i=${I.tick}>Fudoshin can vouch for ${c.vouched}${c.known && c.since !== c.vouched ? ' of ' + c.since : ''}<//></div>`;
}
function RecordsTab() {
  const k = 'show:' + me().id, [show, setShow] = useState(D.pref.get(k, { year: true, count: true, month: true })), [sheet, setSheet] = useState(''), n = st().notices.filter((x) => !x.seen).length, out = D.waiting();
  const flip = (x) => { const s = { ...show, [x]: !show[x] }; setShow(s); D.pref.set(k, s); }, leave = async () => { Object.keys(drafts).forEach((x) => delete drafts[x]); await D.logout(); nav.stack = []; nav.tab = 'log'; paint(); };
  return html`<${Screen} head=${html`<${Head} t="My records" s=${me().name + ', ' + me().grade}><${HB} on=${() => setSheet('out')}>Log out<//><${HB} on=${() => setSheet('show')}>Choose<//><//>`}>
    ${n > 0 && html`<button type="button" class="line sp" style="text-align:left" onClick=${() => go('notices')}><span class="b">${n === 1 ? '1 change' : n + ' changes'} to your Keiko</span><span class="b" style="color:var(--acc)">See</span></button>`}
    ${!store.online && html`<p class="s mid">You are offline. This is the last copy, from ${store.at ? new Date(store.at).toLocaleString('en-GB', { timeZone: 'Asia/Manila', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : 'before'}.</p>`}
    <${Record} r=${st().mine} show=${show} own/>
    ${n === 0 && st().notices.length > 0 && html`<button type="button" class="lnk" onClick=${() => go('notices')}>See older changes</button>`}<//>
    ${sheet === 'show' && html`<${Sheet} close=${() => setSheet('')}><div><h3>Choose what to show</h3><p class="s">This only changes your own screen.</p></div><div>${SHOW.map(([x, l]) => html`<label class="check"><span>${l}</span><input type="checkbox" checked=${!!show[x]} onChange=${() => flip(x)}/></label>`)}</div><${Btn} on=${() => setSheet('')}>Done<//><//>`}
    ${sheet === 'out' && html`<${Sheet} close=${() => setSheet('')}><h3>Log out of this phone?</h3>${out.length > 0 && html`<div class="amb"><p class="b">${out.length === 1 ? '1 thing is' : out.length + ' things are'} not sent yet</p><p>${listing(out.slice(0, 4).map((o) => o.label || 'A change'))} ${out.length === 1 ? 'is' : 'are'} saved only on this phone. Connect to the internet first, or ${out.length === 1 ? 'it' : 'they'} will be lost.</p></div>`}<p>You need internet and your PIN to log in again.</p><${Btn} on=${() => setSheet('')}>Stay logged in<//><button type="button" class=${'btn2'} style=${out.length ? 'color:var(--red);border-color:#8A5148' : ''} onClick=${leave}>${out.length ? 'Log out and lose this' : 'Log out'}</button><//>`}`;
}
function Notices() {
  const [L] = useState(() => st().notices.map((n) => ({ ...n })));
  useEffect(() => { if (st().notices.some((n) => !n.seen)) queue('seen', {}, 'Seen changes'); }, []);
  return html`<${Screen} head=${html`<${Head} t="Changes to your Keiko" s=${me().name + ', ' + me().grade}/>`} foot=${html`<${Btn} two on=${back}>Back to my records<//>`}>${L.map((n) => html`<section class="card sec" style=${n.seen ? 'opacity:.75' : ''}><div><${Tag} c=${n.label === 'Removed' ? 'r' : n.label === 'Changed' || n.label === 'Late lists' ? 'w' : ''}>${n.label}<//></div><h2>${n.title}</h2><p>${n.text}</p><p class="s">Changed on ${dmy(n.at.slice(0, 10))}</p></section>`)}${!L.length && html`<${Empty}>No changes yet.<//>`}<//>`;
}

// ---------- members and grades
const AIKI = 'Ranks from 1st Dan up should match Aikikai records. Fudoshin keeps this list in good faith, but it is not an official Aikikai record.';
function MembersPage() {
  const [q, set] = useState(''), L = st().members, N = L.filter((m) => low(m.n).includes(low(q))), c = staff() ? st().ranks.filter((r) => r.c.ready).length : 0;
  return html`<${Screen} head=${html`<${Head} t="Members" s=${plural(L.length, 'member')}><${Back}/><//>`}><${Find} q=${q} set=${set}/>
    ${staff() && html`<div class="two"><${Btn} two on=${() => go('candidates')}>Candidates (${c})<//><${Btn} two on=${() => go('promote')}>Promote<//></div>`}
    <p class="s">${AIKI}</p><div class="list">${N.map((m) => { const x = html`<div class="g"><p class="b">${m.n}</p><p class="s">${m.g}</p></div>${m.s && html`<${Tag}>Sensei<//>`}`; return staff() ? html`<button type="button" class="row" key=${m.id} onClick=${() => go('person', { id: m.id })}>${x}</button>` : html`<div class="row" key=${m.id}>${x}</div>`; })}</div>${!N.length && html`<${Empty}>No member found.<//>`}<//>`;
}
function PersonPage({ id }) {
  const m = member(id) || {}, [r, set] = useState(null), [err, setErr] = useState('');
  const load = () => act('person', { id }).then((x) => (x.ok ? set(x.data) : setErr(x.error))); useEffect(() => { load(); }, [id]);
  return html`<${Screen} head=${html`<${Head} t=${m.n || 'Member'} s=${m.g}><${Back}/><//>`}>${r ? html`<${Record} r=${r} show=${{ year: 1, count: 1, next: 1, month: 1, bonus: r.bonus.length, sensei: 1 }}/>` : html`<${Empty}>${err || 'Getting their records.'}<//>`}<//>`;
}
function Candidates() {
  const R = st().ranks, ready = R.filter((r) => r.c.ready), soon = R.filter((r) => r.c.soon), card = (r) => html`<div class="row"><div class="g"><p class="b">${r.n}</p><p class="s">${r.g}, ${r.c.since} Keiko, ${r.c.vouched} vouched</p><p class="s">${r.c.ready ? (r.c.reached ? 'Reached it on ' + long(r.c.reached) : 'Reached the minimum') : r.c.text}</p></div><${Tag} c=${r.c.ready ? '' : 'w'}>For ${r.c.next}<//></div>`;
  return html`<${Screen} head=${html`<${Head} t="Promotion candidates" s=${sensei() ? me().shown : roleA()}><${Back}/><//>`} foot=${html`<${Btn} on=${() => go('promote', { pre: ready.map((r) => r.id) })}>Promote after the exam<//>`}>
    <p>${ready.length ? 'These members have reached the minimum. When you have time, please help them prepare for their exams.' : 'Nobody has reached the minimum yet.'}</p>
    ${ready.length > 0 && html`<section class="sec"><h2>Reached the minimum (${ready.length})</h2><div class="list">${ready.map(card)}</div></section>`}${soon.length > 0 && html`<section class="sec"><h2>Almost there (${soon.length})</h2><div class="list">${soon.map(card)}</div></section>`}
    <p class="s">The minimum is only a guide. You decide when a member is ready for the exam.</p><//>`;
}
function Promote({ pre }) {
  const [f, set] = useState({ date: today(), by: '', on: [], q: '' }), [done, setDone] = useState(null), R = st().ranks.filter((r) => r.c.next).sort((a, b) => (b.c.ready - a.c.ready) || ((pre || []).includes(b.id) - (pre || []).includes(a.id)) || ((a.c.left ?? 999) - (b.c.left ?? 999))), n = f.on.length;
  const save = async () => { const id = newId(), was = R.filter((r) => f.on.includes(r.id)).map((r) => ({ n: r.n, k: r.g, g: r.c.next })), r = await ask('promote', { id, date: f.date, examiner: f.by, list: f.on }); if (r) setDone({ id, was }); }, undo = async () => { if (await ask('undoPromote', { id: done.id })) setDone(null); };
  const who = sensei() ? me().shown : roleA();
  if (done) return html`<${Screen} head=${html`<${Head} t=${done.was.length === 1 ? 'Member promoted' : 'Members promoted'} s=${who}/>`} foot=${html`<${Btn} on=${back}>Done<//><${Btn} two on=${undo}>Change this<//>`}><h2>${long(f.date)}</h2><div class="list">${done.was.map((m) => html`<div class="row"><div class="g"><p class="b">${m.n}</p><p class="s">Was ${m.k}</p></div><${Tag}>${m.g}<//></div>`)}</div><p>Their Keiko count starts again after this day. They see their new grade when they open the app.</p><p class="s">Older gradings are kept in the dojo record.</p><//>`;
  return html`<${Screen} head=${html`<${Head} t="Promote a member" s=${who}><${Back}/><//>`} foot=${html`<p class="s mid">The minimum is a guide. The sensei decides. Vouched means a sensei confirmed the Keiko.</p><${Btn} off=${!n || !f.date} on=${save}>${n ? 'Promote ' + plural(n, 'member') : 'Pick a member first'}<//>`}>
    <div class="two"><${Field} l="Grading day" type="date" max=${today()} v=${f.date} set=${(x) => set({ ...f, date: x })}/><${Field} l="Examiner (optional)" v=${f.by} set=${(x) => set({ ...f, by: x })} ph="Name"/></div>
    <div><h2>Who gets promoted?</h2><p class="s">One rank at a time. Ranks from 1st Dan up should match Aikikai records.</p></div>${R.length > 12 && html`<${Find} q=${f.q} set=${(x) => set({ ...f, q: x })}/>`}
    <div class="list">${R.filter((r) => low(r.n).includes(low(f.q))).map((r) => { const on = f.on.includes(r.id); return html`<div class="row" key=${r.id}><div class="g"><p class="b">${r.n}</p><p class="s">${r.g}, ${r.c.since} Keiko, ${r.c.vouched} vouched</p><p class="s" style=${'color:var(' + (r.c.ready ? '--acc' : '--ambf') + ')'}>${r.c.text}</p></div><${Chip} cls="p" on=${on} label=${'Promote ' + r.n + ' to ' + r.c.next} pick=${() => set({ ...f, on: on ? f.on.filter((x) => x !== r.id) : [...f.on, r.id] })}>${r.c.next}<${Icon} d=${on ? I.tick : I.plus} s=${18}/><//></div>`; })}</div><//>`;
}

// ---------- confirm attendance
const byText = (r) => (r.by && r.by.length ? (r.by.length > 2 ? 'Tagged by ' + r.by.length + ' members' : 'Tagged by ' + listing(r.by.map(first))) : 'Not tagged by anyone');
const isSem = (c) => !!c.info.kind && c.info.kind !== 'Practice';
const chipNote = (c) => (c.done ? (c.late.some((l) => !l.said) ? 'Late lists' : 'Confirmed') : c.part ? 'Partly confirmed' : isSem(c) ? c.info.kind + (c.info.of > 1 ? ', day ' + c.info.nth : '') : c.guest ? 'Guest sensei' : c.sent.length ? 'Members sent lists' : 'Nobody submitted');
const said = {}; // late names decided since the app was opened
function ConfirmTab({ only }) {
  const L = only ? st().confirm.filter((c) => c.key === only) : st().confirm.filter((c) => !c.asAdmin).slice(0, 20), dr = drafts.confirm || (drafts.confirm = {}), [, re] = useState(0), put = (o) => { Object.assign(dr, o); re((x) => x + 1); };
  const c = (!only && L.find((x) => x.key === dr.key)) || (only ? L[0] : L.find((x) => !x.done) || L[0]), adm = !!only;
  const buttons = adm ? html`<${Back}/>` : staff() ? html`<${HB} on=${() => go('guests')}>Guests<//><${HB} on=${() => go('upcoming')}>Upcoming<//>` : html`<${HB} on=${() => go('upcoming')}>Upcoming<//>`, who = adm ? roleA() : sensei() ? me().shown : role();
  if (!c) return html`<${Screen} head=${html`<${Head} t="Attendance" s=${who}>${buttons}<//>`}><${Empty}>${adm ? 'This Keiko is already confirmed.' : 'No Keiko to confirm yet. After a Keiko you taught, it shows here.'}<//><//>`;
  const f = dr[c.key] || (dr[c.key] = {}), set = (o) => put({ [c.key]: Object.assign(f, o) });
  if (f.guest) return html`<${GuestForm} close=${() => set({ guest: false })} use=${(id) => { set({ guest: false, add: { ...f.add, [id]: 1 }, v: { ...f.v, [id]: '1' }, on: { ...f.on, [id]: true } }); }}/>`;
  const chips = !adm && L.length > 1 && html`<div class="scroll" role="group" aria-label="Keiko">${L.map((x) => html`<${Chip} key=${x.key} on=${x === c} pick=${() => put({ key: x.key })}><b>${short(x.date)}${/#/.test(x.key) ? ' (' + x.key.split('#')[1] + ')' : ''}</b><small>${chipNote(x)}</small><//>`)}</div>`;
  const next = L.find((x) => x !== c && !x.done), all = { c, f, set, chips, adm, buttons, who, next, open: (k) => put({ key: k }), clear: (o) => put({ key: c.key, [c.key]: o }) };
  if (c.done && !f.edit) return html`<${Confirmed} ...${all}/>`;
  return isSem(c) ? html`<${Quick} key=${c.key} ...${all}/>` : html`<${Rows} key=${c.key} ...${all}/>`;
}
const AdminBar = ({ c }) => html`<p class="amb"><b>No sensei is confirmed for this Keiko.</b> ${c.sensei || 'The sensei'} has not confirmed it for a month. If you confirm, the record is flagged as an admin confirmation.</p>`;
const GuestBar = ({ c }) => c.guest && html`<div class="line"><p class="b">Guest: ${c.sensei}</p><p class="s">Any regular sensei can confirm and edit this Keiko.</p></div>`;
const sendList = ({ c, f, clear }, list, part) => {
  const was = {}, on = {}; if (c.done || c.part) [...c.sent, ...c.tagged, ...c.extra].forEach((r) => { if (r.on) was[r.id] = r.n; }); else c.sent.forEach((r) => { was[r.id] = r.n; });
  list.forEach((x) => { on[x.id] = 1; });
  const told = part ? [] : [...Object.keys(on).filter((id) => !was[id] && member(id)).map((id) => pname(id) + ' was added'), ...Object.keys(was).filter((id) => !on[id] && member(id)).map((id) => was[id] + ' was removed')];
  queue('confirm', { date: c.date, key: c.key, list, part }, 'Attendance for ' + short(c.date)); clear(part ? { ...f, open: false } : { told });
};
function Rows(p) {
  const { c, f, set, chips, adm, buttons, who } = p, on = f.on || {}, is = (r, d) => on[r.id] ?? d, flip = (id, v) => set({ on: { ...on, [id]: v } }), empty = !c.sent.length && !c.tagged.length && !c.extra.length, adding = f.adding ?? empty, q = low(f.q || '');
  const known = new Set([...c.sent, ...c.tagged, ...c.extra].map((r) => r.id)), T = (c.sensei || '').split(', ');
  const others = [...st().members.filter((m) => !known.has(m.id) && !T.includes(m.t || m.n)).map((m) => ({ id: m.id, n: m.n, k: m.g })), ...Object.keys(f.add || {}).filter((id) => !known.has(id)).map((id) => ({ id, n: pname(id), k: 'Guest', guest: 1 }))];
  const Row = (r, v, why) => html`<div class="row" key=${r.id}><span class=${'dot ' + (v ? 'on' : '')}>${v && html`<${Icon} d=${I.tick} s=${16} w=${3}/>`}</span><div class="g" style=${v ? '' : 'color:var(--mut)'}><p class="b">${r.n}</p><p class="s">${why}</p></div><button type="button" class=${'lnk ' + (v ? 'red' : '')} aria-label=${(v ? 'Remove ' : 'Add ') + r.n} onClick=${() => flip(r.id, !v)}>${v ? 'Remove' : 'Add'}</button></div>`;
  const mineBy = (r, v) => (r.guest ? 'Guest. ' : '') + (v ? 'Added by ' + (adm ? 'dojo admin' : 'you') : 'Does not count'), ex = [...c.extra.map((r) => [r, is(r, true), mineBy(r, is(r, true))]), ...others.filter((r) => on[r.id] || (adding && low(r.n).includes(q))).map((r) => [r, !!on[r.id], on[r.id] ? mineBy(r, true) : r.k])];
  const list = [...c.sent.filter((r) => is(r, r.on)), ...c.tagged.filter((r) => is(r, r.on)), ...c.extra.filter((r) => is(r, true)), ...others.filter((r) => on[r.id])].map((r) => ({ id: r.id, n: r.k > 0 ? r.k : 1 })), n = list.length;
  return html`<${Screen} head=${html`<${Head} t=${adm ? 'Confirm attendance' : 'Attendance'} s=${who}>${buttons}<//>`} foot=${html`<p class="s mid">Only ticked names count as attended. Members you add or remove will be notified.</p><${Btn} off=${!n} on=${() => sendList(p, list)}>${n ? 'Confirm ' + plural(n, 'member') + (adm ? ' as dojo admin' : '') : 'Add at least one member'}<//>`}>
    ${adm && !c.done && html`<${AdminBar} c=${c}/>`}${chips || html`<h2>${long(c.date)}</h2>`}${c.info.kind && html`<div class="line"><p class="b">${c.info.name}</p><p class="s">${c.info.place}${hours(c.info) ? ', ' + hours(c.info) : ''}</p></div>`}<${GuestBar} c=${c}/>
    ${c.shared && html`<p class="line">Shared Keiko: ${c.sensei}. Either sensei can confirm this list.</p>`}
    ${c.sent.length > 0 && html`<section class="sec"><h2>Those who submitted attendance (${c.sent.length})</h2><div class="list">${c.sent.map((r) => { const v = is(r, r.on); return Row(r, v, v ? byText(r) : 'You removed them'); })}</div></section>`}
    ${empty && html`<${Empty}>Nobody submitted attendance for this Keiko. Add everyone who attended.<//>`}
    ${c.tagged.length > 0 && html`<section class="sec"><h2>Tagged, but did not submit (${c.tagged.length})</h2><div class="list">${c.tagged.map((r) => Row(r, is(r, r.on), (r.guest ? 'Guest, t' : 'T') + byText(r).slice(1)))}</div></section>`}
    <section class="sec"><h2>${empty ? 'Who attended?' : 'Not on either list'}</h2>${adding && html`<${Find} q=${f.q || ''} set=${(x) => set({ q: x })}/>`}${ex.length > 0 && html`<div class="list">${ex.map(([r, v, w]) => Row(r, v, w))}</div>`}
      <div class="two">${!adding && html`<button type="button" class="dash" onClick=${() => set({ adding: true })}>Add a member</button>`}${c.info.guestsOk && html`<button type="button" class="dash" onClick=${() => set({ guest: true })}>Add a guest</button>`}</div></section><//>`;
}
function Quick(p) { // seminars and events: matching names in one tap, the rest one by one
  const { c, f, set, chips, adm, buttons, who } = p, held = c.info.held, v = f.v || {}, ok = c.sent.filter((r) => r.by.length), known = new Set([...c.sent, ...c.tagged, ...c.extra].map((r) => r.id)), checked = c.part || c.done;
  const all = [...c.sent.filter((r) => !r.by.length), ...c.tagged, ...c.extra, ...Object.keys(f.add || {}).filter((id) => !known.has(id)).map((id) => ({ id, n: pname(id), mine: 1 }))];
  const vm = (r) => v[r.id] ?? (checked && !r.on ? '0' : String(Math.min(held, r.k || held))), va = (r) => v[r.id] ?? (r.on && checked ? String(r.k) : c.done ? '0' : ''), setV = (id, x) => set({ v: { ...v, [id]: x } });
  const K = Array.from({ length: held }, (_, i) => [i + 1, plural(i + 1, 'Keiko').replace(/s$/, '')]), here = ok.filter((r) => vm(r) !== '0').length, left = all.filter((r) => !va(r)).length, stage1 = ok.length > 0 && !checked && all.length > 0, open = f.open || c.done;
  const why = (r) => (r.mine ? 'Added by you' : r.guest ? 'Guest, t' + byText(r).slice(1) : c.sent.includes(r) ? 'Submitted ' + r.k + ' Keiko, not tagged' : r.by ? byText(r) + ', not submitted' : 'Added by a sensei');
  const list = (L, val) => L.filter((r) => val(r) && val(r) !== '0').map((r) => ({ id: r.id, n: +val(r) })), n = here + all.filter((r) => va(r) && va(r) !== '0').length, one = (r) => { const k = vm(r); return k === '0' ? 'You removed them' : +k < held ? k + ' of ' + held + ' Keiko that day' : byText(r); };
  const full = ok.filter((r) => +vm(r) >= held).length, rest = st().members.filter((m) => !known.has(m.id) && !(f.add || {})[m.id] && !(c.sensei || '').split(', ').includes(m.t || m.n));
  const addOne = (id) => id && set({ add: { ...f.add, [id]: 1 }, v: { ...v, [id]: String(held) } });
  return html`<${Screen} head=${html`<${Head} t=${'Confirm ' + (c.info.kind === 'Event' ? 'an event' : 'a seminar')} s=${who}>${buttons}<//>`} foot=${html`<p class="s mid">${stage1 ? 'A match submitted, and at least one member tagged them.' : left ? 'Choose how many Keiko they attended, or Not there.' : 'Members you add or remove will be notified.'}</p>${stage1 ? html`<${Btn} off=${!here} on=${() => { sendList(p, list(ok, vm), 'match'); }}>Confirm the ${here} that match<//>` : html`<${Btn} off=${left > 0 || !n} on=${() => sendList(p, [...list(ok, vm), ...list(all, va)])}>${left ? plural(left, 'name') + ' left to check' : !n ? 'Add at least one member' : c.part && all.length ? 'Confirm the other ' + all.length : 'Confirm ' + plural(n, 'member')}<//>`}`}>
    ${adm && !c.done && html`<${AdminBar} c=${c}/>`}${chips}
    <div class="line"><p class="b">${c.info.name}, ${c.sensei}</p><p class="s">${short(c.date)}, ${c.info.place}, ${held} Keiko held</p></div>
    ${all.length > 0 && html`<section class="sec"><h2>${left ? 'Does not match (' + left + ')' : 'Checked (' + all.length + ')'}</h2><div class="list">${all.map((r) => html`<div class="row" key=${r.id}><div class="g"><p class="b">${r.n}</p><p class="s">${why(r)}</p></div><${Select} cls=${'sel ' + (va(r) ? '' : 'ask')} aria=${'Keiko attended by ' + r.n} v=${va(r)} set=${(x) => setV(r.id, x)} opts=${[...(va(r) ? [] : [['', 'Choose']]), ...K, ['0', 'Not there']]}/></div>`)}</div></section>`}
    ${ok.length > 0 && html`<section class="card sec">${c.part ? html`<div class="sp" style="align-items:center"><span class="b" style="display:flex;gap:8px;align-items:center;color:var(--tagf)"><${Icon} d=${I.tick}/>${plural(here, 'member')} confirmed</span><button type="button" class="lnk" onClick=${() => set({ open: !open })}>${open ? 'Hide' : 'Change'}</button></div>` : html`<div class="sp" style="align-items:center"><div><p class="b">${ok.length} match other members</p><p class="s">${full} attended all ${held} Keiko, ${here - full} attended fewer</p></div><button type="button" class="lnk" aria-expanded=${!!open} onClick=${() => set({ open: !open })}>${open ? 'Hide' : 'See names'}</button></div>`}
      ${open && html`<div>${ok.map((r) => html`<div class="row" key=${r.id}><div class="g"><p class="b">${r.n}</p><p class="s">${one(r)}</p></div><${Select} cls=${'sel ' + (+vm(r) < held ? 'amb' : '')} aria=${'Keiko attended by ' + r.n} v=${vm(r)} set=${(x) => setV(r.id, x)} opts=${[...K, ['0', 'Not there']]}/></div>`)}</div>`}</section>`}
    <div class="two"><${Select} cls="dash sel" style="height:46px" aria="Add a member" v="" set=${addOne} opts=${[['', 'Add a member'], ...rest.map((m) => [m.id, m.n])]}/>${c.info.guestsOk && html`<button type="button" class="dash" onClick=${() => set({ guest: true })}>Add a guest</button>`}</div><//>`;
}
function Confirmed({ c, f, set, chips, adm, buttons, who, next, open }) {
  const L = [...c.sent, ...c.tagged, ...c.extra].filter((r) => r.on), ask1 = c.late.filter((l) => !l.said), wait = D.waiting().some((o) => o.op === 'confirm' && o.data.key === c.key);
  return html`<${Screen} head=${html`<${Head} t="Attendance confirmed" s=${who}>${buttons}<//>`} foot=${html`${next && html`<${Btn} on=${() => open(next.key)}>Next: ${short(next.date)}<//>`}<${Btn} two on=${() => set({ edit: true, told: null })}>Change this list<//>`}>${chips}
    ${(ask1.length > 0 || said[c.key]) && html`<button type="button" class="amb sp" style="text-align:left" onClick=${() => go('late', { key: c.key })}><b>${ask1.length ? 'Late lists: ' + plural(ask1.length, 'name') + ' to check' : 'Late lists: decided'}</b><b>Open</b></button>`}
    <section class="card sec"><div style="display:flex;gap:12px;align-items:center"><span class="dot on" style="width:40px;height:40px"><${Icon} d=${I.tick} s=${24}/></span><div><h3>${plural(L.length, 'member')} confirmed</h3><p class="s">${long(c.date)}</p></div></div><div>${L.map((r) => html`<div class="row" style="min-height:44px"><span class="g b">${r.n}</span><span class="s">${isSem(c) ? r.k + ' Keiko' : r.guest ? 'Guest' : (member(r.id) || {}).g}</span></div>`)}</div>
      <p class="s">${c.guest ? 'Taught by ' + c.sensei + '. ' : ''}Confirmed by ${c.by}${c.at ? ' on ' + dmy(c.at.slice(0, 10)) : ''}. ${adm ? 'Flagged as an admin confirmation.' : c.guest ? 'Any regular Sensei can change this list.' : c.shared ? 'Either ' + c.sensei.split(', ').join(' or ') + ' can change this list.' : 'Only ' + c.sensei + ' can change this list.'}${wait ? ' Saved on this phone, it sends when you have internet.' : ''}</p></section>
    ${f.told && f.told.length > 0 && html`<section class="card"><h2>These members will be notified</h2>${f.told.map((t) => html`<p style="margin-top:4px">${t}</p>`)}</section>`}<//>`;
}
function LateNames({ key2 }) {
  const c = st().confirm.find((x) => x.key === key2), [, re] = useState(0); if (!c) return html`<${Screen} head=${html`<${Head} t="Late lists"><${Back}/><//>`}><${Empty}>Nothing to check.<//><//>`;
  const S = said[c.key] || {}, say = (l, add) => { said[c.key] = { ...S, [l.id]: { ...l, add } }; queue('lateName', { date: c.date, key: c.key, id: l.id, add }, 'Late name for ' + short(c.date)); re((x) => x + 1); }, open = c.late.filter((l) => !l.said && !S[l.id]), n = [...c.sent, ...c.tagged, ...c.extra].filter((r) => r.on).length;
  const [edit, setEdit] = useState({});
  return html`<${Screen} head=${html`<${Head} t="Late lists" s=${sensei() ? me().shown : role()}><${Back}/><//>`}><div><h2>${short(c.date)}</h2><p class="s">${plural(n, 'member')} confirmed. ${plural(c.lateN, 'late list')} came in after that.</p></div>
    ${[...open, ...Object.values(S).filter((l) => edit[l.id])].map((l) => html`<section class="card sec"><div><p class="b" style="font-size:18px">${l.n}</p><p class="s">Named by ${listing(l.by)}</p></div><div class="two"><${Btn} two on=${() => { say(l, false); setEdit({}); }}>Leave off<//><${Btn} on=${() => { say(l, true); setEdit({}); }}>Add to the list<//></div></section>`)}
    ${Object.values(S).filter((l) => !edit[l.id]).map((l) => html`<section class="card sec"><p class="b">${l.n} ${l.add ? 'is on the list' : 'stays off the list'}</p><p class="s">${l.add ? first(l.n) + ' sees the change when they open the app.' : 'Nothing changes in the record.'}</p><${Btn} two on=${() => setEdit({ [l.id]: 1 })}>Change my decision<//></section>`)}
    <p class="s">You are asked only when 2 or more members send the same name. The list does not change unless you add the name.</p><p class="s">Late lists for this Keiko close after ${short(addDays(c.date, 7))}.</p><//>`;
}

// ---------- upcoming Keiko and special days
function Upcoming() {
  const t = today(), mid = me().id, days = st().days.filter((d) => d.date >= t && !d.done).sort((a, b) => (a.date < b.date ? -1 : 1)), mine = days.filter((d) => d.base === mid || d.expected === mid), rest = sensei() ? days.filter((d) => !mine.includes(d)) : [], [more, setMore] = useState(false), [busy, setBusy] = useState('');
  const put = async (d, to) => { setBusy(d.date); await ask('teach', { date: d.date, to: to === 'me' ? mid : to }); setBusy(''); }, subs = rest.filter((d) => d.sub || d.no || d.locked), oth = rest.filter((d) => !subs.includes(d));
  const row = (d) => { const v = d.no ? 'none' : d.expected === mid ? 'me' : d.expected, on = v !== 'me', may = sensei() || d.expected === mid || d.base === mid, opts = [...(d.expected === mid || sensei() ? [['me', 'I will teach']] : []), ...st().teachers.filter((x) => x.id !== mid).map((x) => [x.id, x.n + (x.sub ? ', substitute' : '')]), ...(sensei() ? [['none', 'No practice that day']] : [])];
    return html`<section class="card sec" key=${d.date}><div class="sp"><h2>${short(d.date)}</h2><span class="s">${d.base !== mid && d.baseName ? 'For ' + d.baseName : hours(d)}</span></div>${d.locked ? html`<p>${d.name}. You teach this ${d.kind.toLowerCase()}.</p>` : html`<${Select} cls=${'in' + (on ? ' sel amb' : '')} aria=${'Who teaches on ' + short(d.date)} v=${v} off=${busy === d.date || !may} set=${(x) => put(d, x)} opts=${opts}/>${on && html`<div class="sp" style="align-items:center"><p class="s">${d.no ? 'Members will see this.' : tname(d.expected) + ' will teach and confirm attendance.'}</p>${sensei() && html`<button type="button" class="lnk" onClick=${() => put(d, 'me')}>${d.no ? 'Undo' : 'Take over'}</button>`}</div>`}`}</section>`; };
  const side = (d) => html`<div class="row" key=${d.date}><div class="g"><p class="b">${short(d.date)}</p><p class="s">${d.no ? 'No practice that day' : d.locked ? d.name + ', ' + (d.teacher || 'Various Sensei') : d.sub ? tname(d.sub) + (d.baseName ? ', for ' + d.baseName : '') : tname(d.expected) || 'No sensei set'}</p></div>${!d.locked && html`<button type="button" class="lnk" disabled=${busy === d.date} onClick=${() => put(d, d.no ? d.base || 'me' : d.sub ? 'me' : 'none')}>${d.no ? 'Undo' : d.sub ? 'Take over' : 'No practice'}</button>`}</div>`;
  const M = more ? mine : mine.slice(0, 4), sp = (st().special || []);
  return html`<${Screen} head=${html`<${Head} t="Upcoming Keiko" s=${sensei() ? me().shown : role()}><${Back}/><//>`} foot=${staff() && html`<${Btn} two on=${() => go('special')}>Add a special day<//>`}>
    <p>${sensei() ? 'If you will be absent, choose who teaches. They confirm attendance for that Keiko instead of you.' : 'If you cannot teach, pass the Keiko on to another substitute or to a sensei.'}</p>${M.map(row)}${!mine.length && html`<${Empty}>You have no Keiko to teach in the next 6 weeks.<//>`}${mine.length > 4 && !more && html`<button type="button" class="lnk" onClick=${() => setMore(true)}>Show ${mine.length - 4} more</button>`}
    ${subs.length > 0 && html`<section class="sec"><h2>Changes on other days</h2><div class="list">${subs.map(side)}</div></section>`}${oth.length > 0 && html`<section class="sec"><h2>Other senseis’ Keiko</h2><div class="list">${oth.slice(0, 4).map(side)}</div></section>`}
    ${staff() && sp.length > 0 && html`<${SpecialList}/>`}<//>`;
}
const SpecialList = () => html`<section class="sec"><h2>Special days</h2><div class="list">${st().special.map((s) => html`<div class="row" key=${s.group}><div class="g"><p class="b">${s.name}</p><p class="s">${s.days.map((d) => short(d.date)).join(', ')}. ${[...new Set(s.days.map((d) => d.sensei))].join(', ')}</p></div>${s.mine && html`<button type="button" class="lnk" onClick=${() => go('special', { group: s.group })}>Edit</button>`}</div>`)}</div></section>`;
function Special({ group }) {
  const old = group && st().special.find((s) => s.group === group), t = today(), [g] = useState(group || newId());
  const [v, set] = useState(() => (old ? { kind: old.kind, name: old.name, away: old.place !== HOME, place: old.place === HOME ? '' : old.place, first: old.days[0].date, len: old.days.length, from: old.from || '6:45pm', to: old.to || '8:15pm', names: old.names || '', set: old.days.map((d) => ({ sid: d.sid, held: d.held })) } : { kind: 'Practice', name: '', away: false, place: '', first: '', len: 1, from: '9:00am', to: '10:30am', names: '', set: [] }));
  const [done, setDone] = useState(false), [guest, setGuest] = useState(null), [sure, setSure] = useState(false), p = (k) => (x) => set((o) => ({ ...o, [k]: x })), pr = v.kind === 'Practice', len = pr ? 1 : +v.len, who = sensei() ? me().shown : roleA();
  const T = st().teachers, base = v.kind === 'Event' ? VARIOUS : sensei() ? me().id : (T.find((x) => !x.sub) || {}).id, days = v.first ? Array.from({ length: len }, (_, i) => { const x = v.set[i] || {}; return { date: addDays(v.first, i), sid: x.sid || base, held: x.held || (pr ? 1 : 2) }; }) : [], put = (i, o) => set((x) => { const s = x.set.slice(); for (let j = 0; j <= i; j++) s[j] = s[j] || {}; s[i] = { ...s[i], ...o }; return { ...x, set: s }; });
  const several = days.some((d) => d.sid === VARIOUS), ok = v.first && (pr || v.name.trim()), place = v.away ? v.place || 'Another place' : HOME, guests = !v.away && v.kind !== 'Seminar', opts = [...st().gsensei.map((x) => [x.id, x.name]), ...T.map((x) => [x.id, x.n]), ['new', 'New guest sensei'], [VARIOUS, 'Various Sensei']];
  const save = async () => { if (await ask('saveSpecial', { group: g, kind: v.kind, name: v.name, place, names: v.names, from: v.from, to: v.to, days })) setDone(true); }, cancel = async () => { if (!sure) return setSure(true); if (await ask('cancelSpecial', { group: g })) { toast('Special day cancelled'); back(); } };
  if (guest !== null) return html`<${GuestSensei} close=${() => setGuest(null)} use=${(id) => { put(guest, { sid: id }); setGuest(null); }}/>`;
  if (done) return html`<${Screen} head=${html`<${Head} t=${pr ? 'Practice day added' : v.kind + ' registered'} s=${who}/>`} foot=${html`<${Btn} on=${back}>Done<//><${Btn} two on=${() => setDone(false)}>Change this<//>`}><section class="card sec"><div><h2>${v.name || 'Special practice'}</h2><p class="s">${place}</p></div>${days.map((d) => html`<div class="sp"><div><p class="b">${short(d.date)}</p><p class="s">${tname(d.sid)}${d.sid === VARIOUS && v.names ? ': ' + v.names : ''}</p></div><span>${pr ? v.from + ' to ' + v.to : d.held + ' Keiko'}</span></div>`)}</section><p>When members log ${days.length > 1 ? 'these days' : 'this day'}, the name and the sensei are already filled in.</p><p class="s">Only you and the dojo admin can change this.</p><//>`;
  return html`<${Screen} head=${html`<${Head} t=${old ? 'Change a special day' : 'Add a special day'} s=${who}/>`} foot=${html`<p class="s mid">${guests ? 'Guests can be added to this day. ' : 'Members only, no guests. '}${pr ? 'Members log it like a regular Keiko.' : 'It replaces the regular Keiko.'}</p><${Btn} off=${!ok} on=${save}>${!v.first ? 'Pick the day first' : !ok ? 'Enter a name first' : old ? 'Save changes' : pr ? 'Add practice day' : 'Register ' + v.kind.toLowerCase()}<//><${Btn} two on=${back}>Back<//>`}>
    <div class="g3">${[['Practice', 'One extra day'], ['Seminar', 'Often 2 days'], ['Event', 'Any occasion']].map(([k, s]) => html`<${Chip} on=${v.kind === k} pick=${() => set({ ...v, kind: k, len: k === 'Seminar' && !old ? 2 : v.len, set: old ? v.set : [] })}><b>${k}</b><small>${s}</small><//>`)}</div>
    <${Field} l=${pr ? 'What is it for? (optional)' : 'Name'} v=${v.name} set=${p('name')} ph=${pr ? 'Example: Grading practice' : v.kind === 'Event' ? 'Example: Dojo anniversary' : 'Example: New Year seminar'}/>
    <${Select} l="Place" v=${v.away ? 'a' : 'h'} set=${(x) => set({ ...v, away: x === 'a' })} opts=${[['h', HOME], ['a', 'Another place']]}/>${v.away && html`<${Field} l="Name of the place" v=${v.place} set=${p('place')} ph="Dojo or venue, city"/>`}
    <div class="two"><${Field} l=${pr ? 'Day' : 'First day'} type="date" min=${addDays(t, -7)} v=${v.first} set=${p('first')}/>${!pr && html`<${Select} l="How long?" v=${v.len} set=${p('len')} opts=${[1, 2, 3, 4, 5].map((n) => [n, plural(n, 'day')])}/>`}</div>
    ${pr && html`<div class="two"><${Field} l="Starts" v=${v.from} set=${p('from')}/><${Field} l="Ends" v=${v.to} set=${p('to')}/></div>`}
    ${days.map((d, i) => html`<section class="sec"><h2>${short(d.date)}</h2><div class="two"><${Select} aria=${'Sensei on ' + short(d.date)} v=${d.sid} set=${(x) => (x === 'new' ? setGuest(i) : put(i, { sid: x }))} opts=${opts}/>${!pr && html`<${Select} aria=${'Number of Keiko on ' + short(d.date)} v=${d.held} set=${(x) => put(i, { held: +x })} opts=${[1, 2, 3, 4, 5, 6].map((n) => [n, n + ' Keiko'])}/>`}</div></section>`)}
    ${several && html`<${Field} l="Who is teaching? (optional)" v=${v.names} set=${p('names')} ph="Names, if you want to keep them"/>`}${old && html`<button type="button" class="lnk red" onClick=${cancel}>${sure ? 'Tap again to cancel this special day' : 'Cancel this special day'}</button>`}<//>`;
}

// ---------- issues, for dojo admins
function IssuesTab() {
  const L = st().issues || [];
  return html`<${Screen} head=${html`<${Head} t="Issues" s=${roleA()}><${HB} on=${() => go('setup')}>Dojo setup<//><//>`}>${!L.length && html`<${Empty}>Nothing needs your decision.<//>`}
    ${L.map((x) => (x.stale ? html`<button type="button" class="card sp" key=${x.key} style="text-align:left;align-items:center" onClick=${() => go('confirmAdmin', { id: x.key })}><span><span class="b" style="display:block">${short(x.date)}: waiting for a month</span><span class="s">${x.by} has not confirmed.</span></span><b style="color:var(--acc)">Open</b></button>` : html`<${Issue} key=${x.date} x=${x}/>`))}<//>`;
}
function Issue({ x }) {
  const claims = x.opts.filter((o) => o.claim), pair = (claims.length > 1 ? claims : x.opts).slice(0, 2), [p, set] = useState(''), two = pair.length > 1, votes = (o) => (o.v ? plural(o.v, 'member') : ''), nm = (o) => o.n + (o.kind === 'Substitute' ? ', substitute' : '');
  const O = [...x.opts.map((o) => ({ id: o.id, n: nm(o), t: o.claim ? (o.kind === 'Regular' ? 'Regular, says they taught' : 'Says they taught') : o.kind === 'Regular' ? 'Regular on ' + DAYS[wd(x.date)] : o.v === 1 ? 'Picked by one member' : 'Picked by members', v: votes(o) })), ...(two ? [{ id: 'shared', n: 'Shared Keiko', t: 'They taught it together, one list' }, { id: 'two', n: 'Both, there were two Keiko', t: 'Each sensei confirms their own list' }] : [])], cur = O.find((o) => o.id === p), names = pair.map((o) => o.n);
  const why = x.why === 'claims' ? 'Two people say they taught this Keiko.' : x.why === 'senpai' ? 'Members picked a senpai who is not a substitute. Choose who the sensei was.' : 'The ' + (x.n === 2 ? 'first 2 lists do' : x.n + ' lists do') + ' not match. More lists may still come in, so you can decide now or wait.';
  const go1 = () => ask('decide', { date: x.date, how: p === 'shared' || p === 'two' ? p : 'one', sids: p === 'shared' || p === 'two' ? pair.map((o) => o.id) : [p] });
  return html`<section class="card sec"><div><h2 style="font-size:18px">${short(x.date)}: who’s your sensei?</h2><p class="s">${why}</p></div>${x.decided ? html`<p class="grn">${x.decided === 'Shared Keiko' ? x.sensei + ' taught this Keiko together. Either of them can confirm the list, and both are recorded as sensei.' : x.decided === 'Two Keiko' ? 'Both senseis can now confirm. Each member still counts one Keiko for the day.' : x.sensei + ' is now the sensei for this Keiko. Only they can change who attended.'}</p><${Btn} two on=${() => ask('decide', { date: x.date, how: 'undo' })}>Change my decision<//>`
    : html`<div>${O.map((o) => html`<label class="radio"><input type="radio" name=${'i' + x.date} checked=${p === o.id} onChange=${() => set(o.id)}/><span style="flex:1;min-width:0"><span class="b" style="display:block">${o.n}</span><span class="s">${o.t}</span></span><span class="s">${o.v}</span></label>`)}</div>${two && x.opts.length > 2 && (p === 'shared' || p === 'two') && html`<p class="s">This is for ${listing(names)}.</p>`}<${Btn} off=${!p} on=${go1}>${!cur ? 'Pick one above' : p === 'shared' ? 'Set as a shared Keiko' : p === 'two' ? 'Allow two Keiko' : 'Choose ' + cur.n.split(',')[0]}<//>`}</section>`;
}

// ---------- dojo setup, for dojo admins
const Tabs = ({ at, set }) => html`<div class="tabs" role="group" aria-label="Dojo setup">${[['members', 'Members'], ['days', 'Practice days'], ['guests', 'Guests']].map(([k, l]) => html`<button type="button" aria-pressed=${at === k} onClick=${() => set(k)}>${l}</button>`)}</div>`;
function Setup() {
  const [at, set] = useState(nav.setup || 'members'), t = html`<${Tabs} at=${at} set=${(k) => { nav.setup = k; set(k); }}/>`;
  return at === 'members' ? html`<${SetupMembers} tabs=${t}/>` : at === 'days' ? html`<${SetupDays} tabs=${t}/>` : html`<${GuestsPage} tabs=${t}/>`;
}
function SetupMembers({ tabs }) {
  const A = st().all, [q, set] = useState(''), [sure, setSure] = useState(''), adm = A.filter((m) => m.admin), L = A.filter((m) => low(m.name).includes(low(q))), nopin = A.filter((m) => m.active && !m.pin).length;
  const drop = async (m) => { if (sure !== m.id) return setSure(m.id); setSure(''); await ask('setAdmin', { id: m.id, on: false }); };
  return html`<${Screen} head=${html`<${Head} t="Members" s=${roleA()}><${HB} on=${() => go('member')}>Add a member<//><//>`}>${tabs}
    <section class="card"><h2>Dojo admins (${adm.length})</h2>${adm.map((m) => html`<div class="sp" style="align-items:center;min-height:44px"><span>${m.name}</span>${adm.length > 1 && html`<button type="button" class="lnk red" aria-label=${'Remove ' + m.name + ' as dojo admin'} onClick=${() => drop(m)}>${sure === m.id ? 'Tap again to remove' : 'Remove'}</button>`}</div>`)}<${Select} aria="Add a dojo admin" v="" set=${(id) => id && ask('setAdmin', { id, on: true })} opts=${[['', 'Add another admin'], ...A.filter((m) => !m.admin && m.active).map((m) => [m.id, m.name])]}/></section>
    ${nopin > 0 && html`<p class="amb">${plural(nopin, 'member')} cannot log in yet because they have no PIN. Tap Edit to give one, or use the Fudoshin app menu in the Google Sheet to give everyone one.</p>`}
    <p class="s">Only dojo admins can change tags. Members see who is a Sensei, but not who is a Substitute.</p><div class="two"><${Btn} two on=${() => go('candidates')}>Candidates<//><${Btn} two on=${() => go('promote')}>Promote a member<//></div>${A.length > 10 && html`<${Find} q=${q} set=${set}/>`}
    <div class="list">${L.map((m) => html`<div class="row" key=${m.id} style=${m.active ? '' : 'opacity:.6'}><button type="button" class="g" style="text-align:left" onClick=${() => m.active && go('person', { id: m.id })}><p class="b">${m.name}</p><p class="s">${m.active ? m.grade : 'Inactive'}</p></button><button type="button" class="lnk" aria-label=${'Edit ' + m.name} onClick=${() => go('member', { id: m.id })}>Edit</button><${Select} cls=${'sel ' + (m.tag === 'Sensei' ? 'grn' : m.tag === 'Substitute' ? 'amb' : '')} aria=${'Tag for ' + m.name} v=${m.tag} set=${(x) => ask('setTag', { id: m.id, tag: x })} opts=${['Member', 'Sensei', 'Substitute'].map((x) => [x, x])}/></div>`)}</div><//>`;
}
function MemberEdit({ id }) {
  const m = id && st().all.find((x) => x.id === id), num = () => { const a = new Uint32Array(1); let n; do { crypto.getRandomValues(a); n = String(a[0] % 1000000).padStart(6, '0'); } while (/^(\d)\1{5}$/.test(n) || '01234567890'.includes(n) || '09876543210'.includes(n)); return n; };
  const [f, set] = useState(m ? { ...m, before: String(m.before ?? '') } : { name: '', grade: GRADES[0], tag: 'Member', last: '', before: '', active: true }), [pin, setPin] = useState(m ? '' : num()), p = (k) => (x) => set({ ...f, [k]: x }), ok = f.name.trim();
  const save = async () => { const r = await ask('saveMember', { id, name: f.name.trim(), grade: f.grade, tag: f.tag, last: f.last, before: f.before.trim(), active: f.active, pin: pin || undefined }); if (r) { toast(m ? 'Member saved' : f.name.trim() + ' was added'); back(); } };
  return html`<${Screen} head=${html`<${Head} t=${m ? 'Edit member' : 'Add a member'} s=${roleA()}><${Back}/><//>`} foot=${html`<${Btn} off=${!ok} on=${save}>${!ok ? 'Enter a name first' : m ? 'Save member' : 'Add this member'}<//>`}>
    <${Field} l="Name" v=${f.name} set=${p('name')} ph="Full name"/><div class="two"><${Select} l="Grade" v=${f.grade} set=${p('grade')} opts=${GRADES.map((g) => [g, g])}/><${Select} l="Tag" v=${f.tag} set=${p('tag')} opts=${['Member', 'Sensei', 'Substitute'].map((x) => [x, x])}/></div><p class="s">Ranks from 1st Dan up should match Aikikai records.</p>
    <div class="two"><${Field} l="Last grading" type="date" max=${today()} v=${f.last} set=${p('last')}/><${Field} l="Keiko before the app" mode="numeric" v=${f.before} set=${(x) => p('before')(x.replace(/\D/g, ''))} ph="Not known yet"/></div><p class="s">${m ? 'Counted from the last grading. The app adds new confirmed Keiko to it.' : 'You can leave these empty and add them later.'}</p>
    <section class="card sec"><div class="sp" style="align-items:center"><div><h2>${!m ? 'First PIN' : pin ? 'Temporary PIN' : 'PIN'}</h2>${pin && html`<p class="pin" aria-label=${pin}>${pin}</p>`}</div><button type="button" class="lnk" onClick=${() => setPin(num())}>${pin ? 'New number' : m && !m.pin ? 'Give a PIN' : 'Reset PIN'}</button></div><p class="s">${pin ? 'Give this to the member. It works after you save. They choose their own PIN when they log in.' : m.pin ? 'You cannot see a PIN. You can only reset it if the member forgets.' : 'This member has no PIN yet, so they cannot log in.'}</p></section>
    ${m && html`<section class="sec"><div class="g2">${[['Active', true], ['Inactive', false]].map(([l, v]) => html`<${Chip} cls="c" on=${f.active === v} pick=${() => set({ ...f, active: v })}>${l}<//>`)}</div><p class="s">${f.active ? 'Set to inactive if they stop training. Their records stay.' : 'They leave the lists and cannot log in. Their records stay.'}</p></section>`}<//>`;
}
function SetupDays({ tabs }) {
  const S = st().schedule, one = S.find((x) => x.from) || {}, [f, set] = useState({ from: one.from || '6:45pm', to: one.to || '8:15pm', v: Object.fromEntries(S.map((x) => [x.day, x.sid])) }), T = st().teachers.filter((t) => !t.sub);
  const dirty = S.some((x) => x.sid !== f.v[x.day]) || f.from !== (one.from || '6:45pm') || f.to !== (one.to || '8:15pm'), save = async () => { if (await ask('saveSchedule', { days: S.map((x) => ({ day: x.day, sid: f.v[x.day], from: f.v[x.day] ? f.from : '', to: f.v[x.day] ? f.to : '' })) })) toast('Practice days saved'); };
  return html`<${Screen} head=${html`<${Head} t="Practice days" s=${roleA()}/>`} foot=${html`${dirty && html`<${Btn} on=${save}>Save practice days<//>`}<${Btn} two on=${() => go('special')}>Add a special day<//>`}>${tabs}<p class="s">The regular sensei is pre-set when anyone logs that day.</p>
    <div class="two"><${Field} l="Starts" v=${f.from} set=${(x) => set({ ...f, from: x })}/><${Field} l="Ends" v=${f.to} set=${(x) => set({ ...f, to: x })}/></div>
    <div class="list">${S.map((x) => html`<div class="row"><span class="g b">${x.day}</span><${Select} cls=${'sel ' + (f.v[x.day] ? 'grn' : '')} aria=${'Regular sensei on ' + x.day} v=${f.v[x.day]} set=${(s) => set({ ...f, v: { ...f.v, [x.day]: s } })} opts=${[['', 'No practice'], ...T.map((t) => [t.id, (member(t.id) || {}).n || t.n]), ...(f.v[x.day] && !T.some((t) => t.id === f.v[x.day]) ? [[f.v[x.day], pname(f.v[x.day])]] : [])]}/></div>`)}</div>${st().special.length > 0 && html`<${SpecialList}/>`}<//>`;
}
function GuestsPage({ tabs }) {
  const [k, setK] = useState('p'), L = k === 'p' ? st().guests : st().gsensei, w = k === 'p' ? 'practitioner' : 'sensei', nums = (x) => [x.aikikai && 'Aikikai No. ' + x.aikikai, x.yuk && 'Yukyusha No. ' + x.yuk].filter(Boolean).join(', ');
  return html`<${Screen} head=${html`<${Head} t="Guests" s=${tabs ? roleA() : sensei() ? me().shown : roleA()}>${!tabs && html`<${Back}/>`}<//>`} foot=${html`<${Btn} two on=${() => go('guestEdit', { sen: k === 's' })}>Add a guest ${w}<//>`}>${tabs}
    <div class="g2">${[['p', 'Practitioners', st().guests], ['s', 'Guest sensei', st().gsensei]].map(([x, l, a]) => html`<${Chip} cls="c" on=${x === k} pick=${() => setK(x)}>${l} (${a.length})<//>`)}</div>
    ${L.map((x) => html`<section class="card" key=${x.id}><div class="sp"><h2>${x.name}</h2><button type="button" class="lnk" style="margin:-10px 0" aria-label=${'Edit ' + x.name} onClick=${() => go('guestEdit', { id: x.id, sen: k === 's' })}>Edit</button></div><p>${[x.grade, x.dojo].filter(Boolean).join(', ') || 'No details yet'}</p><p class="s">${nums(x) || 'No membership number yet'}</p><p class="s">${x.days && x.days.length ? (k === 'p' ? 'Trained here: ' : 'Taught here: ') + x.days.map(long).join(', ') : 'No visits yet'}</p></section>`)}${!L.length && html`<${Empty}>No guests yet.<//>`}<//>`;
}
function GuestEdit({ id, sen }) {
  const g = id && (sen ? gsOf(id) : guestOf(id)), [v, set] = useState({ ...G0, ...(g || {}) }), p = (k) => (x) => set({ ...v, [k]: x }), la = !!g && !!g.aikikai && !admin(), ly = !!g && !!g.yuk && !admin(), ok = v.name.trim();
  const save = async () => { const { name, grade, dojo, aikikai, yuk, other, event } = v; if (await ask('editGuest', { id: id || (sen ? 'S' : 'G') + newId(), sensei: !!sen, name, grade, dojo, aikikai, yuk, other, event })) { toast('Guest saved'); back(); } };
  return html`<${Screen} head=${html`<${Head} t=${(g ? 'Edit guest ' : 'New guest ') + (sen ? 'sensei' : 'practitioner')} s="Fill in what you know. Only the name is needed."/>`} foot=${html`<${Btn} off=${!ok} on=${save}>${ok ? 'Save guest' : 'Enter a name first'}<//><${Btn} two on=${back}>Back<//>`}>
    <${Field} l="Name" v=${v.name} set=${p('name')} ph="Full name"/><div class="two"><${Field} l="Grade" v=${v.grade} set=${p('grade')} ph="Example: 2nd Kyu"/><${Field} l="Home dojo or place" v=${v.dojo} set=${p('dojo')} ph="Dojo, city"/></div>
    <${Field} l="Aikikai Membership No." v=${v.aikikai} set=${p('aikikai')} off=${la} ph="If they know it"/><${Field} l="Yukyusha No." v=${v.yuk} set=${p('yuk')} off=${ly} ph="If they know it"/>${(la || ly || (g && (g.aikikai || g.yuk))) && html`<p class="s">${la || ly ? 'Saved numbers are locked. The dojo admin can fix a typing mistake.' : 'Change a saved number only to fix a typing mistake.'}</p>`}
    ${sen && html`<${Field} l="Occasion" v=${v.event} set=${p('event')} ph="Example: anniversary seminar"/>`}<${Field} l="Other information" v=${v.other} set=${p('other')} ph="Anything else worth keeping"/><//>`;
}

// ---------- the whole app
const PAGES = { members: MembersPage, person: PersonPage, candidates: Candidates, promote: Promote, notices: Notices, upcoming: Upcoming, special: Special, setup: Setup, member: MemberEdit, guests: GuestsPage, guestEdit: GuestEdit, late: ({ key: k }) => html`<${LateNames} key2=${k}/>`, confirmAdmin: ({ id }) => html`<${ConfirmTab} only=${id}/>` };
const TABS = { log: LogTab, records: RecordsTab, confirm: ConfirmTab, issues: IssuesTab };
function App() {
  const [, re] = useState(0); useEffect(() => { paint = () => re((x) => x + 1); const off = D.onChange(paint); return off; }, []);
  const top = nav.stack[nav.stack.length - 1], prob = store.state && store.problems.filter((p) => p.pid === store.state.me.id)[0];
  let body;
  if (!store.token || !store.state) body = html`<${Login}/>`; else if (me().fresh) body = html`<${NewPin}/>`;
  else if (top) { const { page, key, ...p } = top, P = PAGES[page]; body = page === 'late' ? html`<${LateNames} key=${'l' + key} key2=${key}/>` : html`<${P} key=${page + (p.id || p.group || '') + nav.stack.length} ...${p}/>`; } else { const T = TABS[nav.tab] || LogTab; body = html`<${T} key=${nav.tab}/>`; }
  return html`${D.DEMO && store.token && store.state && !me().fresh && html`<${DemoBar}/>`}${body}${prob && html`<${Sheet} close=${() => {}}><h3>${prob.title}</h3><p>${prob.text}</p><p class="s">It was not saved in the dojo record.</p><${Btn} on=${() => D.dropProblem(prob.id)}>OK<//><//>`}${ui.toast && html`<p class=${'toast ' + (ui.toast.bad ? 'bad' : '')} role="status">${ui.toast.text}</p>`}`;
}
document.getElementById('app').textContent = '';
render(html`<${App}/>`, document.getElementById('app'));
guard(); D.watch();

// ---------- keep the app on the phone, and up to date
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.KEIKO_NO_SW) navigator.serviceWorker.register('sw.js').catch(() => {});
const born = Date.now();
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - born > 6 * 36e5 && navigator.onLine && !nav.stack.length && !Object.keys((drafts.log || {})).some((k) => (drafts.log[k] || {}).who?.length && !drafts.log[k].sum)) location.reload(); });
window.KEIKO_TEST = { store, nav, go, tab, D };
