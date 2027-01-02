/* ===== Rules of the Keiko app. Plain JavaScript: runs in Google Apps Script, in the browser demo and in tests. ===== */
var Keiko = (function () {
  'use strict';
  var GRADES = ['No grade yet', '6th Kyu', '5th Kyu', '4th Kyu', '3rd Kyu', '2nd Kyu', '1st Kyu', '1st Dan', '2nd Dan', '3rd Dan', '4th Dan', '5th Dan', '6th Dan', '7th Dan', '8th Dan'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var HOME = 'Fudoshin Dojo', VARIOUS = 'VARIOUS', LATE_DAYS = 7, STALE_DAYS = 30, SOON = 10, TRIES = 5, WAIT_MIN = 15;
  var OPEN_FROM = '2027-01-02', OPEN_TOO = ['2026-12-29']; // regular Keiko the app takes lists for; earlier ones are in the count from before the app

  // tab name, then [column title, key, type, 'new' if the Sheet may add the column by itself]. t = text, d = date, n = number
  // The playful lines. The Sheet tab starts with these; the phones carry the same ones for when the tab has none.
  var PLACES = { hop: 'Another dojo button', friend: 'Above Add a friend', here: 'Above I practiced too' };
  var LINES = {
    hop: { kyu: ["Went dojo hopping?", "Trained at another dojo?", "Visited another dojo?", "Trained away from home?", "Borrowed another dojo's mat?", "Took your gi on a trip?", "Practiced with another dojo?", "Made friends at another dojo?", "Joined a class somewhere else?", "Tried a different mat?", "Rolled on someone else's tatami?", "Learned something at another dojo?", "Been a guest at another dojo?", "Packed your gi for another dojo?", "Bowed in somewhere else?", "Dumayo sa ibang dojo?", "Naligaw ng dojo?", "Gumala ang gi mo?", "Naki-keiko sa kapitbahay?"], dan: ["Our mats missed you.", "Seeing other dojos?", "Caught on another mat?", "Whose mat was it this time?", "Did their tatami feel softer?", "Did you at least bring us pasalubong?", "Took your ukemi elsewhere?", "So, who threw you this time?", "Spying for us, right?", "Nangaliwa ng dojo?", "Irimi here, tenkan to another dojo?", "We smell another dojo on your gi.", "Nakarami ka ba ro'n?", "Uuwi ka pa ba sa amin?", "Went dojo hopping?", "Did they survive your nikyo?", "Falling for another dojo?", "May iba ka na bang dojo?", "Hindi ka raw umuwi. Saang dojo ka galing?", "Two-timing our tatami?", "Your hakama was seen elsewhere.", "Cheating on us with another dojo?", "Is it serious with that other dojo?", "Akala namin tayo lang.", "Kami ba o sila?", "Pinagpalit mo na ba kami?", "Did you tell them who your sensei is?", "Akala mo hindi malalaman ni Sensei?", "Sensei knows. Where were you?"] },
    friend: { kyu: ["Who else was on the mat?", "Trained with anyone new?", "Who did you train with?", "Made new friends on the mat?", "Any new training partners?", "Who shared the mat with you?", "Trained with friends from other dojos?", "Who were your partners?", "Anyone else who practiced?", "Who helped you with your ukemi?", "Sino-sino'ng kasama mong nag-keiko?", "May bago ka bang nakasama sa keiko?", "Sino-sino'ng nakapares mo?"], dan: ["Who bowed in with you?", "Who blended with you, and who crashed?", "Who threw you this time?", "Who was too stiff to throw?", "Who forgot which foot goes first?", "Kumpleto ba ang barkada sa mat?", "Who laughed, then fell too?", "Who kept you off the floor? Or didn't?", "Who survived your shihonage?", "Whose wrist did you twist?", "Whose gi did you grab?", "Recruiting for the mat mob?", "Who else needs an ice pack?", "Whose iriminage do you still feel?", "Sino'ng nagpagulong sa 'yo?", "Sino'ng masakit ang katawan bukas?", "Sino'ng pinagpawisan kasama mo?", "Who needs a longer warm-up next time?", "Who said \"one more\" ten times?", "Any witnesses? On the mat, not the bench.", "Who made you tap?", "Who took the fall for you?", "Sino'ng kasabwat mo?", "Name your accomplices.", "Who else skipped out with you?", "Who will back up your story?", "Who do we blame?", "Sino'ng biktima mo?", "May resbak ka ba?", "Ilista ang mga salarin."] },
    here: ["Hello? I was on the mat!", "The mats remember me.", "Ask my bruises.", "My knees can testify.", "I was the one on the floor.", "Did my ukemi mean nothing?", "Too fast to be seen, apparently.", "My gi is still drying.", "Nag-keiko kaya ako!", "Ako ’yong laging nakahiga.", "Hindi ako multo, ha.", "Pawis ko ’yong nasa mats."]
  };
  function lineRows() { var out = []; ['hop', 'friend', 'here'].forEach(function (k) { if (k === 'here') LINES.here.forEach(function (t) { out.push([PLACES.here, 'Fun', t]); }); else [['kyu', 'Mild'], ['dan', 'Fun']].forEach(function (g) { LINES[k][g[0]].forEach(function (t) { out.push([PLACES[k], g[1], t]); }); }); }); return out; }
  function linesOf(db) {
    var out = { hop: { kyu: [], dan: [] }, friend: { kyu: [], dan: [] }, here: [] };
    db.lines.forEach(function (r) { var t = String(r.text || '').trim().slice(0, 120), k = Object.keys(PLACES).filter(function (p) { return PLACES[p].toLowerCase() === String(r.where || '').trim().toLowerCase(); })[0]; if (!t || !k) return; var L = k === 'here' ? out.here : out[k][/^fun$/i.test(String(r.kind).trim()) ? 'dan' : 'kyu']; if (L.length < 100) L.push(t); });
    return out;
  }

  var TABLES = {
    members: ['Members', [['ID', 'id', 't'], ['Name', 'name', 't'], ['Grade', 'grade', 't'], ['Tag', 'tag', 't'], ['Admin', 'admin', 't'], ['Active', 'active', 't'], ['Last grading', 'last', 'd'], ['Keiko before the app', 'before', 'n'], ['PIN', 'pin', 't'], ['Aikikai Membership No.', 'aikikai', 't', 'new'], ['Yukyusha No.', 'yuk', 't', 'new'], ['Share extra Keiko details', 'share', 't', 'new'], ['Bonus Keiko before the app', 'bonus0', 'n', 'new']]],
    schedule: ['Practice days', [['Day', 'day', 't'], ['Sensei', 'sensei', 't'], ['Starts', 'from', 't'], ['Ends', 'to', 't']]],
    needs: ['Promotion requirements', [['For rank', 'rank', 't'], ['Minimum Keiko', 'keiko', 'n'], ['Minimum years since last exam', 'years', 'n']]],
    attendance: ['Attendance', [['Date', 'date', 'd'], ['Name', 'name', 't'], ['Kind', 'kind', 't'], ['Keiko attended', 'n', 'n'], ['Count as', 'count', 't'], ['Status', 'status', 't'], ['Sensei', 'sensei', 't'], ['How', 'how', 't'], ['Changed', 'at', 't'], ['Person ID', 'pid', 't'], ['Keiko ID', 'key', 't'], ['Which Keiko', 'which', 't', 'new']]],
    keiko: ['Keiko', [['Date', 'date', 'd'], ['Sensei', 'sensei', 't'], ['Status', 'status', 't'], ['Confirmed by', 'by', 't'], ['Confirmed at', 'at', 't'], ['By admin', 'admin', 't'], ['Decision', 'decision', 't'], ['Sensei ID', 'sids', 't'], ['Keiko ID', 'key', 't']]],
    special: ['Special days', [['Date', 'date', 'd'], ['Kind', 'kind', 't'], ['Name', 'name', 't'], ['Place', 'place', 't'], ['Keiko held', 'held', 'n'], ['Sensei', 'sensei', 't'], ['Who is teaching', 'names', 't'], ['Starts', 'from', 't'], ['Ends', 'to', 't'], ['Status', 'status', 't'], ['Added by', 'byName', 't'], ['Sensei ID', 'sid', 't'], ['Added by ID', 'by', 't'], ['Group', 'group', 't'], ['ID', 'id', 't'], ['Keiko times', 'times', 't', 'new'], ['Keiko senseis', 'ksn', 't', 'new'], ['Keiko sensei IDs', 'ksid', 't', 'new'], ['Fudoshin Keiko', 'reg', 't', 'new']]],
    guests: ['Guests', [['Name', 'name', 't'], ['Grade', 'grade', 't'], ['Home dojo or place', 'dojo', 't'], ['Aikikai Membership No.', 'aikikai', 't'], ['Yukyusha No.', 'yuk', 't'], ['Other information', 'other', 't'], ['Added by', 'by', 't'], ['ID', 'id', 't']]],
    gsensei: ['Guest sensei', [['Name', 'name', 't'], ['Grade', 'grade', 't'], ['Home dojo or place', 'dojo', 't'], ['Occasion', 'event', 't'], ['Aikikai Membership No.', 'aikikai', 't'], ['Yukyusha No.', 'yuk', 't'], ['Other information', 'other', 't'], ['Added by', 'by', 't'], ['ID', 'id', 't']]],
    promotions: ['Promotions', [['Grading day', 'date', 'd'], ['Name', 'name', 't'], ['From', 'from', 't'], ['To', 'to', 't'], ['Examiner', 'examiner', 't'], ['Recorded by', 'by', 't'], ['Status', 'status', 't'], ['Last grading before this', 'oldLast', 'd'], ['Old Keiko count', 'oldBefore', 'n'], ['Person ID', 'pid', 't'], ['ID', 'id', 't']]],
    extra: ['Extra Keiko', [['Date', 'date', 'd'], ['Name', 'name', 't'], ['Where', 'where', 't'], ['Dojo', 'dojo', 't'], ['Sensei', 'sensei', 't'], ['Notes', 'notes', 't'], ['Person ID', 'pid', 't'], ['ID', 'id', 't'], ['Mat mob', 'names', 't', 'new'], ['Mat mob IDs', 'who', 't', 'new'], ['Starts', 'from', 't', 'new'], ['Ends', 'to', 't', 'new'], ['Taught it', 'taught', 't', 'new']]],
    same: ['Same guest checks', [['Keep ID', 'a', 't'], ['Other ID', 'b', 't'], ['Answer', 'answer', 't'], ['Names', 'names', 't'], ['By', 'by', 't'], ['At', 'at', 't'], ['ID', 'id', 't']], 'new'],
    flags: ['Problem reports', [['At', 'at', 't'], ['Name', 'name', 't'], ['Message', 'text', 't'], ['App version', 'ver', 't'], ['Status', 'status', 't'], ['Done by', 'doneBy', 't'], ['Person ID', 'pid', 't'], ['ID', 'id', 't']], 'new'],
    lines: ['Playful lines', [['Where it shows', 'where', 't'], ['Kind', 'kind', 't'], ['Line', 'text', 't']], 'new'],
    subs: ['Substitutes', [['Date', 'date', 'd'], ['Teaches', 'name', 't'], ['Instead of', 'forName', 't'], ['Set by', 'byName', 't'], ['Teaches ID', 'sid', 't'], ['Instead of ID', 'forId', 't']]],
    lists: ['Submitted lists', [['Date', 'date', 'd'], ['Name', 'name', 't'], ['Sensei picked', 'sensei', 't'], ['Says they taught', 'taught', 't'], ['Count as', 'count', 't'], ['Trained with', 'names', 't'], ['Keiko attended', 'n', 'n'], ['Late', 'late', 't'], ['Received', 'at', 't'], ['Person ID', 'pid', 't'], ['Sensei ID', 'sid', 't'], ['Trained with IDs', 'who', 't'], ['ID', 'id', 't'], ['Which Keiko', 'which', 't', 'new'], ['Seminar or event', 'ev', 't', 'new']]],
    late: ['Late names', [['Date', 'date', 'd'], ['Name', 'name', 't'], ['Decision', 'decision', 't'], ['By', 'by', 't'], ['Person ID', 'pid', 't'], ['Keiko ID', 'key', 't']]],
    notices: ['Notices', [['Date', 'at', 't'], ['For', 'name', 't'], ['Label', 'label', 't'], ['Title', 'title', 't'], ['Text', 'text', 't'], ['Seen', 'seen', 't'], ['Person ID', 'pid', 't'], ['ID', 'id', 't']]],
    logins: ['System logins', [['Person ID', 'pid', 't'], ['Salt', 'salt', 't'], ['Code', 'hash', 't'], ['Must change', 'fresh', 't'], ['Wrong tries', 'fails', 'n'], ['Wait until', 'until', 'n'], ['Opened in the app', 'appAt', 't', 'new'], ['Opened in a browser', 'webAt', 't', 'new']]],
    settings: ['Settings', [['Setting', 'name', 't'], ['Value', 'value', 't']], 'new'],
    news: ['Announcements', [['Posted', 'at', 't'], ['Posted by', 'byName', 't'], ['Title', 'title', 't'], ['Message', 'text', 't'], ['Last day to show', 'until', 'd'], ['Status', 'status', 't'], ['Posted by ID', 'by', 't'], ['ID', 'id', 't']], 'new'],
    sessions: ['System phones', [['Code', 'hash', 't'], ['Person ID', 'pid', 't'], ['Last used', 'used', 'd']]]
  };

  // ---------- small helpers
  function Err(msg, code) { this.message = msg; this.code = code || 'no'; }
  function fail(msg, code) { throw new Err(msg, code); }
  function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 120); }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && toDay(s) === s; }
  function ms(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
  function toDay(d) { var x = new Date(ms(d)); return isNaN(x) ? '' : x.toISOString().slice(0, 10); }
  function add(d, n) { return new Date(ms(d) + n * 864e5).toISOString().slice(0, 10); }
  function diff(a, b) { return Math.round((ms(a) - ms(b)) / 864e5); }
  function wd(d) { return new Date(ms(d)).getUTCDay(); }
  function addYears(d, n) { var y = +d.slice(0, 4) + n, r = y + d.slice(4); return isDate(r) ? r : y + '-03-01'; }
  function short(d) { return DAYS[wd(d)].slice(0, 3) + ' ' + (+d.slice(8, 10)) + ' ' + MONTHS[+d.slice(5, 7) - 1]; }
  function long(d) { return short(d) + ' ' + d.slice(0, 4); }
  function by(list, k, v) { for (var i = 0; i < list.length; i++) if (list[i][k] === v) return list[i]; return null; }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function split(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function key(name) { return clip(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function put(db, t, row) { row._d = true; if (db[t].indexOf(row) < 0) db[t].push(row); return row; }
  function sha(str) { // SHA-256 of a text
    var s = unescape(encodeURIComponent(str)), l = s.length, w = [], i, j, H = [], K = [], n = 2, c = 0;
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    while (c < 64) { for (var p = true, f = 2; f * f <= n; f++) if (n % f === 0) { p = false; break; } if (p) { if (c < 8) H[c] = frac(Math.pow(n, 1 / 2)); K[c++] = frac(Math.pow(n, 1 / 3)); } n++; }
    for (i = 0; i < l; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    var N = (((l + 8) >> 6) + 1) * 16; w[N - 1] = l * 8;
    function R(x, k) { return (x >>> k) | (x << (32 - k)); }
    for (i = 0; i < N; i += 16) {
      var W = [], a = H.slice();
      for (j = 0; j < 64; j++) {
        W[j] = j < 16 ? (w[i + j] | 0) : (((R(W[j - 2], 17) ^ R(W[j - 2], 19) ^ (W[j - 2] >>> 10)) + W[j - 7] + (R(W[j - 15], 7) ^ R(W[j - 15], 18) ^ (W[j - 15] >>> 3)) + W[j - 16]) | 0);
        var t1 = (a[7] + (R(a[4], 6) ^ R(a[4], 11) ^ R(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[j] + W[j]) | 0;
        var t2 = ((R(a[0], 2) ^ R(a[0], 13) ^ R(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (j = 0; j < 8; j++) H[j] = (H[j] + a[j]) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }

  // ---------- people
  function yes(v) { return /^(yes|true|1)$/i.test(String(v)); }
  function active(m) { return !/^(no|false|0)$/i.test(String(m.active)); }
  function person(db, id) { return by(db.members, 'id', id); }
  function sname(db, id) { // how a teacher is shown
    if (id === VARIOUS) return 'Various Sensei';
    var m = person(db, id);
    if (m) return m.tag === 'Sensei' ? lastName(db, m) + ' Sensei' : m.name;
    var g = by(db.gsensei, 'id', canon(db, id)); return g ? g.name : 'Unknown';
  }
  function lastName(db, m) { // Mori Sensei, or the full name when two senseis share it
    var l = m.name.split(' ').pop();
    return db.members.some(function (x) { return x !== m && x.tag === 'Sensei' && x.name.split(' ').pop() === l; }) ? m.name : l;
  }
  // a guest an admin marked as the same person as another: old records keep their ID and read as the one kept
  function canon(db, id) { for (var i = 0; i < 10; i++) { var m = db.same.filter(function (x) { return x.answer === 'Same' && x.b === id; })[0]; if (!m) break; id = m.a; } return id; }
  function pname(db, id) { var m = person(db, id) || by(db.guests, 'id', canon(db, id)); return m ? m.name : 'Unknown'; }
  // a guest entry with the name or number of someone who taught is that same person, already counted as the sensei
  function alike(s) { return plain(s).replace(/ /g, ''); }
  function twice(db, s, id) {
    var g = !person(db, id) && by(db.guests, 'id', canon(db, id));
    return !!g && s.teachers.some(function (t) { var m = person(db, t) || by(db.gsensei, 'id', canon(db, t)); return !!m && (alike(m.name) === alike(g.name) || ['aikikai', 'yuk'].some(function (k) { return !!m[k] && String(m[k]).trim().toLowerCase() === String(g[k]).trim().toLowerCase(); })); });
  }
  function mins(t) { var m = /^\s*(\d{1,2})(?::(\d\d))?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(String(t || '')); if (!m) return null; var h = +m[1]; if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0); return h < 24 ? h * 60 + (+m[2] || 0) : null; }
  function nowMins(env) { return Math.floor((env.now + 8 * 3600000) / 60000) % 1440; } // Manila time
  function startOf(info) { return info.kind && info.kind !== 'Practice' ? null : mins(info.from); } // seminars and events have no set time: open all day
  function byName(db, name) { var k = key(name); for (var i = 0; i < db.members.length; i++) if (key(db.members[i].name) === k) return db.members[i]; return null; }
  function tidy(db) { // rows that were typed straight into the Members tab
    var max = 0;
    db.members = db.members.filter(function (m) { return clip(m.name); });
    db.members.forEach(function (m) { var n = +String(m.id).replace(/\D/g, ''); if (n > max) max = n; });
    db.members.forEach(function (m) {
      if (!m.id) { m.id = 'M' + ('00' + (++max)).slice(-3); m._d = true; }
      if (GRADES.indexOf(m.grade) < 0) m.grade = GRADES[0];
      if (['Sensei', 'Substitute'].indexOf(m.tag) < 0) m.tag = 'Member';
    });
    db.nextId = function () { return 'M' + ('00' + (++max)).slice(-3); };
  }

  // ---------- which Keiko is on a day
  // A seminar or event day can say when its Keiko are: "Morning 1, Morning 2, Afternoon, Evening". Members then tick the ones they attended.
  var PARTS = ['Morning', 'Afternoon', 'Evening'];
  function labels(parts) { var out = []; PARTS.forEach(function (p, i) { var n = Math.min(4, Math.max(0, Math.round(+parts[i]) || 0)); for (var k = 1; k <= n; k++) out.push(n === 1 ? p : p + ' ' + k); }); return out; }
  function timesOf(sp) { var t = sp && sp.times ? split(sp.times) : []; return sp && t.length === Math.max(1, +sp.held || 1) ? t : []; }
  function ticked(which, times) { var w = [].concat(which || []).map(String); return times.filter(function (t) { return w.indexOf(t) >= 0; }); }
  function slotSenseis(sp) { var o = {}; split(sp && sp.ksid).forEach(function (x) { var i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = x.slice(i + 1); }); return o; }
  // On a regular practice day a seminar or event either replaces the Fudoshin Keiko, or the Keiko continues beside it.
  // When it continues, the day has two: the plain date is the Fudoshin Keiko, and the date with * is the seminar or event.
  function day(id) { return String(id).slice(0, 10); }
  function isEv(id) { return String(id).length === 11; }
  function idOf(l) { return l.date + (l.ev === 'Yes' ? '*' : ''); } // which Keiko a list is for
  function weekly(db, d) { var row = by(db.schedule, 'day', DAYS[wd(d)]); return !!(row && row.sensei && row.sensei !== 'No practice'); }
  function anySpecial(db, d) { return db.special.filter(function (s) { return s.date === d && s.status !== 'Cancelled'; })[0] || null; }
  function both(sp) { return !!sp && sp.kind !== 'Practice' && sp.reg === 'Continues'; }
  function specialOn(db, id) { var sp = anySpecial(db, day(id)); return !sp ? null : isEv(id) ? (both(sp) ? sp : null) : both(sp) ? null : sp; }
  function confirmedOn(db, id) { return db.keiko.some(function (k) { return String(k.key).split('#')[0] === id && /confirmed/i.test(k.status); }); }
  function mayKeep(db, me, sp) { // who may say whether the Fudoshin Keiko goes on beside a seminar or event
    var row = by(db.schedule, 'day', DAYS[wd(sp.date)]), m = row && row.sensei && byName(db, row.sensei); return sp.by === me.id || yes(me.admin) || (!!m && m.id === me.id);
  }
  function dayInfo(db, id) {
    var d = day(id), sp = specialOn(db, id), row = by(db.schedule, 'day', DAYS[wd(d)]), reg = row && row.sensei && byName(db, row.sensei), base = sp ? sp.sid : reg && active(reg) ? reg.id : '';
    var k = by(db.keiko, 'key', id), sub = isEv(id) ? null : by(db.subs, 'date', d), on = !!sp || (!isEv(id) && !!(row && row.sensei && row.sensei !== 'No practice'));
    if (sub && !person(db, sub.sid)) sub = null;
    var info = { date: d, on: on, no: !!k && k.status === 'No practice', base: base, expected: sub ? sub.sid : base, sub: sub ? sub.sid : '', kind: sp ? sp.kind : '', held: sp ? Math.max(1, +sp.held || 1) : 1, from: (sp || row || {}).from || '', to: (sp || row || {}).to || '' };
    if (isEv(id)) info.ev = true;
    info.times = timesOf(sp); info.ks = {}; var ks = slotSenseis(sp); info.times.forEach(function (t) { if (ks[t]) info.ks[t] = sname(db, ks[t]); });
    info.guestsOk = !sp || (sp.kind === 'Practice' && sp.place === HOME); // guests on the sensei's list
    info.friendsOk = !!sp && sp.kind !== 'Practice'; // at a seminar or event each member adds friends to their own record
    info.locked = !!sp && sp.kind !== 'Practice'; // members cannot change the sensei
    if (sp) {
      var g = db.special.filter(function (x) { return x.group === sp.group && x.status !== 'Cancelled'; }).map(function (x) { return x.date; }).sort();
      info.name = sp.name; info.place = sp.place; info.names = sp.names; info.nth = g.indexOf(d) + 1; info.of = g.length; info.setBy = sp.byName; info.group = sp.group;
    }
    return info;
  }
  function shut(db, id) { var d = day(id); return d < OPEN_FROM && OPEN_TOO.indexOf(d) < 0 && !anySpecial(db, d); }
  function listsOn(db, id, late) { return db.lists.filter(function (l) { return l.date === day(id) && (l.ev === 'Yes') === isEv(id) && (l.late === 'Yes') === !!late; }); }

  // Who is the sensei of each Keiko on a day, or why the admin has to decide.
  function sessionsOn(db, d) {
    var info = dayInfo(db, d), rows = db.keiko.filter(function (k) { return String(k.key).split('#')[0] === d; }), base = by(rows, 'key', d), L = listsOn(db, d);
    if (base && base.decision === 'Two Keiko') {
      return [1, 2].map(function (n) {
        var k = by(rows, 'key', d + '#' + n), t = split(k.sids), o = split(by(rows, 'key', d + '#' + (3 - n)).sids);
        return { key: k.key, date: day(d), row: k, info: info, teachers: t, lists: L.filter(function (l) { return t.indexOf(l.sid) >= 0 || (n === 1 && o.indexOf(l.sid) < 0); }) };
      });
    }
    var s = { key: d, date: day(d), row: base, info: info, lists: L, teachers: [], why: '' };
    if (base && base.sids && (base.decision || /confirmed/i.test(base.status))) { s.teachers = split(base.sids); return [s]; }
    if (info.locked) { s.teachers = info.expected ? [info.expected] : [VARIOUS]; return [s]; }
    var claims = uniq(L.filter(function (l) { return l.taught === 'Yes'; }).map(function (l) { return l.pid; })), votes = {};
    L.forEach(function (l) { if (l.taught !== 'Yes' && l.sid) votes[l.sid] = (votes[l.sid] || 0) + 1; });
    var ids = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; }), top = ids[0], tie = ids.length > 1 && votes[ids[0]] === votes[ids[1]];
    s.votes = votes; s.claims = claims; s.mixed = L.length > 1 && uniq(claims.concat(ids)).length > 1;
    var own = L.filter(function (l) { return info.base && l.pid === info.base && l.taught !== 'Yes' && l.sid && l.sid !== info.base; })[0]; // the regular sensei names who taught
    var all = ids.reduce(function (n, i) { return n + votes[i]; }, 0);
    if (own && claims.every(function (c) { return c === own.sid; })) s.teachers = [own.sid];
    else if (claims.length > 1) s.why = 'claims';
    else if (claims.length === 1) { if (top && (top !== claims[0] || tie)) s.why = 'picks'; else s.teachers = claims; }
    else if (info.expected && (!top || votes[top] < 2)) s.teachers = [info.expected]; // one different pick never moves it
    else if (tie) s.why = 'picks';
    else if (top) {
      var m = person(db, top);
      if (m && m.tag === 'Member' && !(votes[top] >= 2 && votes[top] * 2 > all)) s.why = 'senpai'; else s.teachers = [top];
    } else if (info.expected) s.teachers = [info.expected];
    if (s.why) s.teachers = [];
    return [s];
  }
  function guestTaught(db, s) { return s.teachers.some(function (t) { return !person(db, t); }); }
  function helper(db, id) { var m = person(db, id); return m ? m.tag === 'Member' : !!by(db.gsensei, 'id', id); } // a guest sensei or a Senpai
  function noSensei(db, s) { return s.teachers.length > 0 && s.teachers.every(function (t) { return helper(db, t); }); }
  function senpaiTaught(db, s) { return noSensei(db, s) && s.teachers.every(function (t) { return !!person(db, t); }); } // a member, not a guest
  // a Senpai may rarely open the app, so that day's regular sensei shares the duties (admins already can)
  function covers(db, me, s) { return me.id === s.info.base && s.teachers.indexOf(me.id) < 0 && senpaiTaught(db, s); }
  function adminToo(db, s) { return noSensei(db, s) || guestTaught(db, s) || !!s.info.locked; } // guest, Senpai, seminar or event
  function done(s) { return !!s.row && s.row.status === 'Confirmed'; }
  function stale(s, today) { return !done(s) && s.lists.length > 0 && diff(today, s.date) >= STALE_DAYS; }
  function mayConfirm(db, me, s, today) {
    if (s.info.no || s.date > today || (!s.info.on && !s.lists.length)) return false;
    if (s.teachers.length && (guestTaught(db, s) ? me.tag === 'Sensei' : s.teachers.indexOf(me.id) >= 0)) return true;
    if (!s.why && covers(db, me, s)) return true;
    return yes(me.admin) && !s.why && (adminToo(db, s) || (s.row && s.row.admin === 'Yes' ? done(s) : stale(s, today)));
  }

  // ---------- counting
  function rowsOf(db, id) { return db.attendance.filter(function (a) { return a.pid === id && a.status === 'Confirmed'; }); }
  function counts(db, m, today) {
    var rows = rowsOf(db, m.id), days = rows.filter(function (r) { return r.count === 'Fudoshin'; }).map(function (r) { return r.date; }).sort(), y = today.slice(0, 4);
    var since = days.filter(function (d) { return !m.last || d > m.last; }), none = m.grade === GRADES[0], hasBefore = m.before !== '' && m.before != null;
    var known = hasBefore || none, before = hasBefore ? +m.before : 0, next = GRADES[GRADES.indexOf(m.grade) + 1] || '', need = by(db.needs, 'rank', next) || {};
    var c = { year: days.filter(function (d) { return d.slice(0, 4) === y; }).length, vouched: since.length, known: known, since: before + since.length, next: next, need: need.keiko === '' || need.keiko == null ? null : +need.keiko, ready: false };
    var exam = need.years ? (m.last ? addYears(m.last, +need.years) : '') : null; // null: no time rule
    c.exam = exam;
    c.byYears = GRADES.indexOf(next) > GRADES.indexOf('4th Dan') && c.need === null && +need.years > 0; // above 4th Dan only the years count, the Keiko are a personal record
    if (!next) c.text = 'Highest rank';
    else if (none) c.text = 'Grade not added yet';
    else if (c.byYears) {
      c.text = !m.last ? 'Last grading not known yet' : exam > today ? 'Exam from ' + long(exam).slice(4) : 'Ready';
      c.ready = c.text === 'Ready'; if (c.ready) c.reached = exam;
      c.soon = !!m.last && !c.ready && diff(exam, today) <= 92;
    }
    else if (c.need === null) c.text = 'Minimum not set yet';
    else if (!known) c.text = 'Older count not added yet';
    else if (exam === '') c.text = 'Last grading not known yet';
    else {
      var miss = c.need - c.since;
      c.left = Math.max(0, miss);
      c.text = miss > 0 ? miss + ' more Keiko needed' : exam && exam > today ? 'Exam from ' + long(exam).slice(4) : 'Ready';
      c.ready = c.text === 'Ready';
      if (c.ready) { var i = c.need - before - 1, r = i >= 0 ? since[i] : ''; if (exam && (!r || exam > r)) r = exam; c.reached = r || ''; }
      c.soon = !c.ready && miss <= SOON && (!exam || diff(exam, today) <= 92);
    }
    return c;
  }
  // forOther: a sensei or admin is looking. They get only the number of extra Keiko, unless the member shares the details
  function record(db, m, today, forOther) {
    var rows = rowsOf(db, m.id), extras = db.extra.filter(function (x) { return x.pid === m.id; }), c = counts(db, m, today), months = [], i, y = +today.slice(0, 4), mo = +today.slice(5, 7) - 1;
    for (i = 5; i >= 0; i--) { var t = new Date(Date.UTC(y, mo - i, 1)).toISOString().slice(0, 7); months.push({ m: t, l: MONTHS[+t.slice(5) - 1], n: 0, b: 0, x: 0 }); }
    function slot(d) { return by(months, 'm', d.slice(0, 7)) || {}; }
    var bonus = [], mates = {}, taught = {}, byKey = {};
    rows.forEach(function (r) { byKey[r.key] = []; }); db.attendance.forEach(function (o) { if (byKey[o.key] && o.status === 'Confirmed') byKey[o.key].push(o); });
    rows.forEach(function (r) {
      var n = +r.n || 1, b = r.count === 'Fudoshin' ? n - 1 : r.count === 'Bonus' ? n : 0, s = slot(r.date), sp = specialOn(db, r.key.split('#')[0]);
      if (r.count === 'Fudoshin') s.n++;
      s.b += b;
      if (b) bonus.push({ d: r.date, w: r.kind === 'Sensei' ? 'You taught this Keiko' : sp && sp.kind !== 'Practice' ? sp.name + ', attended ' + n + ' Keiko' : 'Second Keiko that day', n: b });
      if (r.kind !== 'Sensei') split(r.sensei).forEach(function (x) { taught[x] = (taught[x] || 0) + 1; });
      byKey[r.key].forEach(function (o) { if (o.pid !== m.id && o.kind !== 'Sensei') mates[o.name] = (mates[o.name] || 0) + 1; });
    });
    var friends = []; listsOnly(db, m.id).forEach(function (l) { var id = idOf(l), sp = specialOn(db, id); if (!sp || sp.kind === 'Practice' || !rows.some(function (r) { return r.key.split('#')[0] === id; })) return;
      split(l.who).forEach(function (g) { if (!person(db, g)) { var nm = pname(db, g); mates[nm] = (mates[nm] || 0) + 1; friends.push({ d: l.date, n: nm }); } }); });
    var spent = 0; // minutes trained elsewhere this year, from the entries that have times
    extras.forEach(function (x) { var s = slot(x.date); if (x.where === 'Our dojo') s.b++; else s.x++; if (x.where !== 'Our dojo' && String(x.date).slice(0, 4) === String(y) && mins(x.from) != null && mins(x.to) != null) spent += (mins(x.to) - mins(x.from) + 1440) % 1440; });
    function rank(o) { return Object.keys(o).map(function (k) { return { l: k, n: o[k] }; }).sort(function (a, b) { return b.n - a.n || (a.l < b.l ? -1 : 1); }).slice(0, 12); }
    function down(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }
    var log = rows.map(function (r) { var k = by(db.keiko, 'key', r.key) || {}; return { d: r.date, s: r.kind === 'Sensei' ? 'You taught' : r.sensei, t: 'ok', admin: k.admin === 'Yes', c: r.count }; });
    listsOnly(db, m.id).forEach(function (l) {
      var id = idOf(l); if (rows.some(function (r) { return r.key.split('#')[0] === id; })) return;
      var S = sessionsOn(db, id), isDone = S.every(done);
      if (dayInfo(db, id).no) return log.push({ d: l.date, s: 'No practice that day', t: 'no' });
      log.push({ d: l.date, s: l.taught === 'Yes' ? 'You taught' : l.sensei, t: isDone && !S.some(function (s) { return lateNames(db, s).some(function (x) { return x.id === m.id; }); }) ? 'no' : 'wait' });
    });
    // someone who only logged after the sensei had confirmed: waiting for the sensei, or not counted
    db.lists.forEach(function (l) {
      if (l.pid !== m.id || l.late !== 'Yes' || split(l.who).indexOf(m.id) < 0) return;
      var id = idOf(l); if (rows.some(function (r) { return r.key.split('#')[0] === id; }) || listsOnly(db, m.id).some(function (x) { return idOf(x) === id; })) return;
      var S = sessionsOn(db, id), open = S.some(function (s) { return lateNames(db, s).some(function (x) { return x.id === m.id; }); });
      log.push({ d: l.date, s: S.map(function (s) { return s.row ? s.row.sensei : ''; }).filter(Boolean).join(', '), t: open ? 'wait' : 'no' });
    });
    // the member's own summary of this year and last year, from the Keiko confirmed in the app
    var years = forOther ? [] : [y, y - 1].map(function (yr) {
      function mine(d) { return String(d).slice(0, 4) === String(yr); }
      var R = rows.filter(function (r) { return mine(r.date); }), X = extras.filter(function (x) { return mine(x.date); }), by2 = {}, with_ = {}, n = 0, b = 0;
      R.forEach(function (r) {
        var k = +r.n || 1; if (r.count === 'Fudoshin') { n++; by2[r.date.slice(0, 7)] = (by2[r.date.slice(0, 7)] || 0) + 1; }
        b += r.count === 'Fudoshin' ? k - 1 : r.count === 'Bonus' ? k : 0;
        byKey[r.key].forEach(function (o) { if (o.pid !== m.id && o.kind !== 'Sensei') with_[o.name] = (with_[o.name] || 0) + 1; });
      });
      friends.forEach(function (f) { if (mine(f.d)) with_[f.n] = (with_[f.n] || 0) + 1; });
      X.forEach(function (x) { split(x.who).forEach(function (id) { var nm = pname(db, id); with_[nm] = (with_[nm] || 0) + 1; }); }); // the mat mob of extra Keiko
      var top = Object.keys(by2).sort(function (a, c2) { return by2[c2] - by2[a] || (a < c2 ? 1 : -1); })[0];
      return { y: yr, n: n, best: top ? { l: MONTHS[+top.slice(5) - 1], n: by2[top] } : null, b: b + X.filter(function (x) { return x.where === 'Our dojo'; }).length, x: X.filter(function (x) { return x.where !== 'Our dojo'; }).length, mates: rank(with_).slice(0, 5), any: R.length + X.length };
    }).filter(function (v, i) { return !i || v.any; });
    return { id: m.id, years: years, name: m.name, grade: m.grade, aikikai: m.aikikai || '', yuk: m.yuk || '', last: m.last, c: c, months: months, bonus: bonus.sort(down).slice(0, 60), b0: +m.bonus0 || 0, bn: bonus.reduce(function (a, x) { return a + x.n; }, +m.bonus0 || 0), // b0 = bonus Keiko from before the app, typed by an admin
      mates: rank(mates), taught: rank(taught), log: log.sort(down).slice(0, 120),
      xn: extras.length, share: yes(m.share),
      extras: (forOther && !yes(m.share) ? [] : extras).map(function (x) { return { id: x.id, d: x.date, w: x.where === 'Our dojo' ? 'Our dojo' : 'Another dojo', dojo: x.dojo, s: x.sensei, note: x.notes, from: forOther ? '' : x.from || '', to: forOther ? '' : x.to || '', taught: x.taught === 'Yes', who: split(x.who).map(function (id) { return pname(db, id); }) }; }).sort(down).slice(0, 120), hours: forOther ? 0 : spent, classes: forOther && !yes(m.share) ? 0 : extras.filter(function (x) { return x.taught === 'Yes' && String(x.date).slice(0, 4) === today.slice(0, 4); }).length };
  }
  function tally(dates, today) { return { all: dates.length, year: dates.filter(function (d) { return String(d).slice(0, 4) === today.slice(0, 4); }).length }; }
  // days members say they trained with a guest, away from Fudoshin's own count: as a friend at another dojo, or on their own seminar or event list.
  // One day counts once, however many members say so, and only the number is ever shown.
  function said(db, ids) {
    var on = {}, has = function (who) { return split(who).some(function (x) { return ids.indexOf(x) >= 0; }); };
    db.extra.forEach(function (x) { if (x.where !== 'Our dojo' && has(x.who)) on[x.date] = 1; });
    db.lists.forEach(function (l) { if (has(l.who) && dayInfo(db, idOf(l)).friendsOk) on[l.date] = 1; });
    return Object.keys(on);
  }
  function listsOnly(db, id) { return db.lists.filter(function (l) { return l.pid === id && l.late !== 'Yes'; }); }

  // ---------- late lists
  function lateNames(db, s) { // late names: 2 or more late lists, or the member's own late log, or any one report of a guest
    var who = {}, arrived = {};
    listsOn(db, s.key.split('#')[0], true).forEach(function (l) { split(l.who).forEach(function (id) { id = canon(db, id); (who[id] = who[id] || []).push(l.pid); if (/\+late$/.test(l.id)) arrived[id] = 1; }); });
    return Object.keys(who).filter(function (id) {
      return (uniq(who[id]).length > 1 || who[id].indexOf(id) >= 0 || !person(db, id) || arrived[id]) && !onList(db, s.key, id) && !db.late.some(function (x) { return x.key === s.key && x.pid === id; });
    }).map(function (id) { return { id: id, by: uniq(who[id]) }; });
  }
  function onList(db, k, id) { return db.attendance.some(function (a) { return a.key === k && a.pid === id && a.status === 'Confirmed'; }); }

  // ---------- notices
  function tell(db, env, pid, label, title, text) {
    var m = person(db, pid); if (!m) return;
    put(db, 'notices', { id: env.rnd(12), pid: pid, name: m.name, label: label, title: title, text: text, at: env.stamp, seen: 'No' });
  }

  // ---------- writing attendance
  function mark(db, env, s, id, n, how, isTeacher, countAs, which) {
    var a = db.attendance.filter(function (x) { return x.key === s.key && x.pid === id; })[0], m = person(db, id), kind = isTeacher ? 'Sensei' : m ? 'Member' : 'Guest';
    var other = db.attendance.some(function (x) { return x.pid === id && x.date === s.date && x.key !== s.key && x.status === 'Confirmed' && x.count === 'Fudoshin'; });
    var c = isTeacher ? countAs : 'Fudoshin'; if (c === 'Fudoshin' && other) c = 'Bonus';
    var v = { key: s.key, date: s.date, pid: id, name: isTeacher && m ? m.name : pname(db, id), kind: kind, n: n, count: c, status: 'Confirmed', sensei: s.teachers.map(function (t) { return sname(db, t); }).join(', ') };
    var T = s.info.times; if (T.length) v.which = which != null ? which : n >= T.length ? T.join(', ') : a && split(a.which).length === n ? a.which : '';
    if (!a) a = { at: env.stamp, how: how };
    else if (Object.keys(v).every(function (k) { return String(a[k]) === String(v[k]); })) return a;
    for (var k in v) a[k] = v[k];
    a.at = env.stamp; a.how = how;
    return put(db, 'attendance', a);
  }
  // how a sensei counts a Keiko they taught: what they chose, else as it is now, else what they said when they logged it
  var COUNT = ['Bonus', 'Fudoshin', 'None'];
  function countOf(db, s, t) {
    var a = db.attendance.filter(function (x) { return x.key === s.key && x.pid === t && x.status === 'Confirmed' && x.kind === 'Sensei'; })[0], l = s.lists.filter(function (x) { return x.pid === t && x.taught === 'Yes'; })[0];
    return a && COUNT.indexOf(a.count) >= 0 ? a.count : l && COUNT.indexOf(l.count) >= 0 ? l.count : 'Bonus';
  }
  // when a second Keiko on the same day is left as the only one, it is the one that counts
  function oneADay(db, id, date) {
    var on = db.attendance.filter(function (a) { return a.pid === id && a.date === date && a.status === 'Confirmed'; });
    if (!on.some(function (a) { return a.count === 'Fudoshin'; })) on.filter(function (a) { return a.kind !== 'Sensei'; }).slice(0, 1).forEach(function (a) { a.count = 'Fudoshin'; a._d = true; });
  }
  function keikoRow(db, s) { return s.row || (s.row = by(db.keiko, 'key', s.key)) || (s.row = { key: s.key, date: s.date, sids: '', sensei: '', status: 'Open', by: '', at: '', admin: '', decision: '' }); }

  // ---------- everything a phone may ask for
  var OPS = {
    setPin: function (db, me, q, env) {
      var p = String(q.pin || ''); if (!/^\d{6}$/.test(p)) fail('The PIN needs 6 digits.');
      if (/^(\d)\1{5}$/.test(p) || '01234567890'.indexOf(p) >= 0 || '09876543210'.indexOf(p) >= 0) fail('That PIN is too easy to guess. Please choose another one.');
      var l = by(db.logins, 'pid', me.id); if (hashPin(env, l.salt, p) === l.hash) fail('Please choose a PIN that is different from the one you were given.');
      newPin(db, env, me, p, false);
    },
    seen: function (db, me) { db.notices.forEach(function (n) { if (n.pid === me.id && n.seen !== 'Yes') { n.seen = 'Yes'; n._d = true; } }); },
    submit: function (db, me, q, env) {
      if (by(db.lists, 'id', q.id)) return;
      var d = q.date, id = d + (q.ev ? '*' : ''), info = isDate(d) && dayInfo(db, id);
      if (!info) fail('That date is not right.');
      if (!info.on) fail('There was no Keiko on ' + short(d) + '.');
      if (info.no) fail(short(d) + ' is marked as no practice.');
      if (shut(db, id)) fail('Lists for ' + short(d) + ' are closed. The app counts Keiko from 2 January 2027, and 29 December 2026.');
      // a list saved offline in time still counts when it arrives a little later
      var made = isDate(q.made) && q.made <= env.today && diff(env.today, q.made) <= 60 ? q.made : env.today;
      if (d > env.today || diff(made, d) > LATE_DAYS) fail('Lists for ' + short(d) + ' are closed. They close 1 week after the Keiko.');
      if (d === env.today && startOf(info) != null && nowMins(env) < startOf(info) - 5) fail('Lists for ' + short(d) + ' open at ' + info.from + '.');
      var earlier = db.lists.filter(function (l) { return l.pid === me.id && idOf(l) === id; }), S = sessionsOn(db, id), closed = S.every(done);
      var guestsOnly = earlier.length > 0 && closed && !!q.late && info.guestsOk && !earlier.some(function (l) { return l.late === 'Yes'; }) && (q.who || []).some(function (x) { return !person(db, String(x)) && by(db.guests, 'id', String(x)); });
      if (earlier.length && !guestsOnly) fail('You already sent your list for ' + short(d) + '.', 'twice');
      var taught = !!q.taught && !info.locked && (me.tag !== 'Member' || S.some(function (s) { return s.teachers.indexOf(me.id) >= 0; }) || info.expected === me.id);
      var who = uniq((q.who || []).map(String).map(function (x) { return canon(db, x); })).filter(function (id) { var m = person(db, id); return id !== me.id && (m ? active(m) : (info.guestsOk || info.friendsOk) && by(db.guests, 'id', id)); }).slice(0, 80);
      if (closed) { // the sensei has confirmed: this list can only point out missing names
        var miss = (q.late ? uniq((q.who || []).map(String).map(function (x) { return canon(db, x); })) : who.concat(taught ? [] : [me.id])).filter(function (id) { return (person(db, id) || (info.guestsOk && by(db.guests, 'id', id))) && !S.some(function (s) { return onList(db, s.key, id); }); });
        if (guestsOnly) miss = miss.filter(function (x) { return !person(db, x); });
        put(db, 'lists', { ev: q.ev ? 'Yes' : '', id: clip(q.id, 40) || env.rnd(12), date: d, pid: me.id, name: me.name, sid: '', sensei: '', taught: 'No', count: '', who: miss.join(', '), names: miss.map(function (x) { return pname(db, x); }).join(', '), n: 1, late: 'Yes', at: env.stamp });
        S.forEach(function (s) { lateNames(db, s).forEach(function (l) { var own = l.id === me.id, visitor = !person(db, l.id), fresh = l.by.length === 1 ? own || visitor : !visitor && l.by.length === 2 && (own || l.by.indexOf(l.id) < 0); // tell the sensei once
          if (miss.indexOf(l.id) < 0 || !fresh) return;
          (guestTaught(db, s) ? [byName(db, s.row.by) || {}] : s.teachers.map(function (t) { return { id: t }; })).forEach(function (t) { tell(db, env, t.id, 'Late lists', pname(db, l.id) + ' may be missing from ' + short(d), own ? 'They say they practiced too. Open Confirm to decide.' : visitor ? 'A late list has this guest. Open Confirm to decide.' : 'Two late lists have this name. Open Confirm to decide.'); }); }); });
        return { late: true, missing: miss };
      }
      if (q.late) fail('This Keiko is open again. Please send your list the normal way.');
      var sid = info.locked ? info.expected || VARIOUS : taught ? me.id : String(q.sensei || '');
      if (!info.locked && !taught && !(person(db, sid) || by(db.gsensei, 'id', sid))) fail('Please pick the sensei first.');
      if (!taught && sid === me.id && !info.locked) fail('Please pick the sensei first.');
      var w = info.times.length && q.which != null ? ticked(q.which, info.times) : null; // an older phone sends only a number
      if (w && !w.length) fail('Please tick the Keiko you attended.');
      who = who.filter(function (x) { return !twice(db, { teachers: [sid] }, x); }); // the sensei is not listed again as a guest
      put(db, 'lists', { ev: q.ev ? 'Yes' : '', which: w ? w.join(', ') : '', id: clip(q.id, 40) || env.rnd(12), date: d, pid: me.id, name: me.name, sid: sid, sensei: sname(db, sid), taught: taught ? 'Yes' : 'No', count: taught ? (['Fudoshin', 'Bonus', 'None'].indexOf(q.count) < 0 ? 'Bonus' : q.count) : '', who: who.join(', '), names: who.map(function (x) { return pname(db, x); }).join(', '), n: w ? w.length : Math.min(info.held, Math.max(1, Math.round(+q.n) || 1)), late: 'No', at: env.stamp });
    },
    addGuest: function (db, me, q) { guest(db, me, 'guests', q); },
    addGuestSensei: function (db, me, q) { guest(db, me, 'gsensei', q); },
    addExtra: function (db, me, q, env) {
      if (by(db.extra, 'id', q.id)) return;
      if (!isDate(q.date) || q.date > add(env.today, 1)) fail('Please pick a day that is not in the future.'); // a member abroad can be a day ahead of the Philippines
      var who = uniq((q.who || []).map(String).map(function (x) { return canon(db, x); })).filter(function (id) { var m = person(db, id); return id !== me.id && (m ? active(m) : by(db.guests, 'id', id)); }).slice(0, 80); // members, and friends from the guest list
      var clock = /^([01]\d|2[0-3]):[0-5]\d$/, timed = q.where !== 'Our dojo' && clock.test(q.from) && clock.test(q.to) && q.from !== q.to; // an end before the start means after midnight
      put(db, 'extra', { who: who.join(','), names: who.map(function (id) { return pname(db, id); }).join(', '), id: clip(q.id, 40) || env.rnd(12), pid: me.id, name: me.name, date: q.date, where: q.where === 'Our dojo' ? 'Our dojo' : 'Another dojo', dojo: q.where === 'Our dojo' ? '' : clip(q.dojo), sensei: clip(q.sensei), notes: clip(q.notes, 300), from: timed ? q.from : '', to: timed ? q.to : '', taught: q.where !== 'Our dojo' && q.taught ? 'Yes' : '' }); // their own record only
    },
    shareExtra: function (db, me, q) { me.share = q.on ? 'Yes' : 'No'; me._d = true; }, // each member decides for themselves
    report: function (db, me, q, env) { staff(me); var r = report(db, String(q.month), env.today); r.to = setting(db, 'Report email'); r.sent = setting(db, 'Last report'); return r; },
    reportEmail: function (db, me, q) { boss(me); var L = goodMails(q.to); setting(db, 'Report email', L.join(', ')); return { to: L.join(', ') }; },
    sendReport: function (db, me, q, env) { // to the default address, or to the ones the sensei typed for this report
      staff(me); var L = goodMails(q.to == null ? setting(db, 'Report email') : q.to), to = L.join(','); if (!to) fail('Please add an email address first.');
      var r = report(db, String(q.month), env.today), m = letter(r, sname(db, me.id), env.today); m.to = to;
      try { env.mail(m); } catch (e) { fail('Google did not send the email. The dojo admin may need to allow emails with "Set up the app" in the Google Sheet.'); }
      var sent = r.label + ', sent by ' + me.name + ' on ' + long(env.today) + ' to ' + L.join(', '); setting(db, 'Last report', sent); return { sent: sent };
    },
    person: function (db, me, q, env) { staff(me); var m = person(db, q.id); if (!m) fail('Member not found.'); return record(db, m, env.today, m.id !== me.id); },

    // anyone can tell the admins that something is wrong
    flag: function (db, me, q, env) {
      if (by(db.flags, 'id', q.id)) return; var text = String(q.text == null ? '' : q.text).replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, 500); if (!text) fail('Please write what is wrong.');
      if (db.flags.filter(function (f) { return f.pid === me.id && f.status !== 'Done'; }).length >= 20) fail('You already have 20 reports waiting. Please wait for the dojo admin.');
      put(db, 'flags', { id: clip(q.id, 40) || env.rnd(12), pid: me.id, name: me.name, at: env.stamp, text: text, ver: clip(q.ver, 10), status: 'Open', doneBy: '' });
    },
    flagDone: function (db, me, q) { boss(me); var f = by(db.flags, 'id', String(q.id)); if (!f) return; f.status = 'Done'; f.doneBy = me.name; f._d = true; },
    // guests with similar names: the admin says whether they are one person. Nothing is rewritten, so it can be undone.
    sameGuest: function (db, me, q, env) {
      boss(me); var t = by(db.guests, 'id', String(q.keep)) ? 'guests' : 'gsensei', a = by(db[t], 'id', String(q.keep)), b = by(db[t], 'id', String(q.other));
      if (!a || !b || a === b) fail('Guest not found.'); var id = [a.id, b.id].sort().join('~');
      if (q.same && (canon(db, a.id) !== a.id || canon(db, b.id) !== b.id)) fail('One of these was already marked. Please look at the list again.');
      var row = by(db.same, 'id', id) || { id: id }; row.a = a.id; row.b = b.id; row.answer = q.same ? 'Same' : 'Different'; row.names = a.name + ' / ' + b.name; row.by = me.name; row.at = env.stamp; put(db, 'same', row);
    },
    undoSame: function (db, me, q, env) { boss(me); var r = by(db.same, 'id', String(q.id)); if (!r) return; r.answer = 'Undone'; r.by = me.name; r.at = env.stamp; r._d = true; },
    sameChecked: function (db, me, q, env) { boss(me); setting(db, 'Guest check', env.today.slice(0, 7)); },

    // ----- senseis
    confirm: function (db, me, q, env) {
      var s = sessionsOn(db, String(q.key).split('#')[0]).filter(function (x) { return x.key === q.key; })[0];
      if (!s || !mayConfirm(db, me, s, env.today)) fail('You cannot confirm this Keiko.');
      // an older phone sends no rev, so it cannot show it has seen someone else's confirmation
      if (s.row && /confirmed/i.test(s.row.status) && s.row.by !== me.name && (q.rev === undefined ? s.row.status === 'Confirmed' : String(s.row.at) !== q.rev)) fail(s.row.by + ' already confirmed this Keiko. Close and reopen the app, check that list, then change it if needed.');
      var part = q.part === 'match', before = {}, was = s.row && /confirmed/i.test(s.row.status), row = keikoRow(db, s), want = {}, picked = {}, isT = function (id) { return s.teachers.indexOf(id) >= 0; };
      db.attendance.forEach(function (a) { if (a.key === s.key && a.status === 'Confirmed') before[a.pid] = a; });
      (q.list || []).forEach(function (x) {
        var id = canon(db, String(x.id)), m = person(db, id); if (isT(id) || twice(db, s, id)) return;
        if (!m && !(s.info.guestsOk && by(db.guests, 'id', id))) return;
        want[id] = Math.min(s.info.held, Math.max(1, Math.round(+x.n) || 1));
        var w = s.info.times.length && x.which != null ? ticked(x.which, s.info.times) : [];
        if (w.length) { want[id] = w.length; picked[id] = w.join(', '); }
      });
      if (!Object.keys(want).length) fail('Add at least one member.');
      var sent = {}, title = short(s.date), boss = me.tag === 'Sensei' ? sname(db, me.id) : me.name, late = split(q.lateAdd);
      s.lists.forEach(function (l) { sent[l.pid] = l; });
      Object.keys(want).forEach(function (id) {
        var isNew = !before[id], old = before[id];
        // not picked by the sensei: keep what is on record, else what the member ticked, as long as the number still fits
        var w = picked[id]; if (w == null && s.info.times.length) { var was2 = (old && old.which) || (sent[id] && sent[id].which) || ''; w = split(was2).length === want[id] ? was2 : undefined; }
        if (old && (+old.n !== want[id] || (old.which && w && old.which !== w))) tell(db, env, id, 'Changed', boss + ' changed your Keiko on ' + title, 'It now shows ' + (w || want[id] + ' Keiko') + ' for that day.');
        mark(db, env, s, id, want[id], sent[id] ? 'Submitted' : late.indexOf(id) >= 0 ? 'Late lists' : 'Added by ' + boss, false, undefined, w);
        if (isNew && (!sent[id] || was && !part && row.status === 'Confirmed')) tell(db, env, id, 'Added', boss + ' added you to ' + title, (sent[id] ? '' : 'You had not logged this Keiko. ') + 'It is confirmed and now counts in your records.');
      });
      if (!part) {
        db.attendance.forEach(function (a) {
          if (a.key === s.key && a.status === 'Confirmed' && a.kind !== 'Sensei' && !want[a.pid]) { a.status = 'Removed'; a.at = env.stamp; a.how = 'Removed by ' + boss; a._d = true; out(a.pid); }
        });
        if (row.status !== 'Confirmed') s.lists.forEach(function (l) {
          if (l.taught === 'Yes' || isT(l.pid) || want[l.pid] || before[l.pid]) return;
          if (!Array.isArray(q.seen) || q.seen.indexOf(l.pid) >= 0) return out(l.pid);
          // their list arrived after the sensei's screen was drawn: ask about them like a late list
          put(db, 'lists', { ev: l.ev, which: '', id: l.id + '+late', date: l.date, pid: l.pid, name: l.name, sid: '', sensei: '', taught: 'No', count: '', who: uniq([l.pid].concat(split(l.who).filter(function (x) { return !want[x] && !before[x] && !isT(x) && (q.names || []).indexOf(x) < 0 && (person(db, x) || s.info.guestsOk); }))).join(', '), names: l.name, n: 1, late: 'Yes', at: env.stamp });
          tell(db, env, me.id, 'Late lists', l.name + ' may be missing from ' + title, 'Their list arrived while you were confirming. Open Confirm to decide.');
        });
      }
      function out(id) { tell(db, env, id, 'Removed', boss + ' removed you from ' + title, 'This Keiko does not count in your records. If you practiced, please talk to ' + boss + '.'); }
      s.teachers.forEach(function (t) { if (person(db, t)) mark(db, env, s, t, s.info.held, 'Taught', true, t === me.id && COUNT.indexOf(q.count) >= 0 ? q.count : countOf(db, s, t)); });
      Object.keys(before).forEach(function (id) { oneADay(db, id, s.date); });
      row.sids = s.teachers.join(', '); row.sensei = s.teachers.map(function (t) { return sname(db, t); }).join(', ');
      row.status = part && row.status !== 'Confirmed' ? 'Partly confirmed' : 'Confirmed'; row.by = me.name; row.at = env.stamp;
      row.admin = s.teachers.indexOf(me.id) < 0 && !covers(db, me, s) && !(guestTaught(db, s) && me.tag === 'Sensei') ? 'Yes' : 'No';
      put(db, 'keiko', row);
    },
    myCount: function (db, me, q, env) { // the sensei changes how a confirmed Keiko they taught counts for them
      var s = sessionsOn(db, String(q.key).split('#')[0]).filter(function (x) { return x.key === q.key; })[0];
      if (!s || !done(s) || s.teachers.indexOf(me.id) < 0) fail('Only the sensei of that Keiko can change this.');
      if (COUNT.indexOf(q.count) < 0) fail('Please choose how to count it.');
      mark(db, env, s, me.id, s.info.held, 'Taught', true, q.count); oneADay(db, me.id, s.date);
    },
    lateName: function (db, me, q, env) {
      var s = sessionsOn(db, String(q.key).split('#')[0]).filter(function (x) { return x.key === q.key; })[0];
      if (!s || !done(s) || !mayConfirm(db, me, s, env.today)) fail('Only the sensei of that Keiko can decide this.');
      var old = by(db.late.filter(function (x) { return x.key === q.key; }), 'pid', q.id), row = old || { key: s.key, date: s.date, pid: q.id, name: pname(db, q.id) };
      if (!old && !lateNames(db, s).some(function (l) { return l.id === q.id; })) fail('This name was already decided.');
      if (q.first && old && old.by !== me.name) fail(old.by + ' already decided this name.');
      var before = old && old.decision;
      row.decision = q.add ? 'Added' : 'Left off'; row.by = me.name; put(db, 'late', row);
      var boss = sname(db, me.id);
      var logged = listsOn(db, s.date).some(function (l) { return l.pid === q.id && l.taught !== 'Yes'; }) || listsOn(db, s.date, true).some(function (l) { return l.pid === q.id && split(l.who).indexOf(q.id) >= 0; });
      if (!q.add && before !== 'Left off' && logged && person(db, q.id)) tell(db, env, q.id, 'Removed', boss + ' did not add you to ' + short(s.date), 'This Keiko does not count in your records. If you practiced, please talk to ' + boss + '.');
      if (q.add && !onList(db, s.key, q.id)) { mark(db, env, s, q.id, 1, 'Late lists'); if (person(db, q.id)) tell(db, env, q.id, 'Added', boss + ' added you to ' + short(s.date), 'Late lists had your name. It now counts in your records.'); }
      if (!q.add) db.attendance.forEach(function (a) { if (a.key === s.key && a.pid === q.id && a.status === 'Confirmed' && a.how === 'Late lists') { a.status = 'Removed'; a.at = env.stamp; a._d = true; tell(db, env, q.id, 'Removed', boss + ' removed you from ' + short(s.date), 'If you practiced, please talk to ' + boss + '.'); } });
    },
    teach: function (db, me, q, env) { // choose a substitute, pass it on, take over, or mark no practice
      var d = q.date, i = isDate(d) && dayInfo(db, d), to = String(q.to || '');
      var was = by(db.keiko, 'key', d), recent = !!i && d < env.today && diff(env.today, d) <= LATE_DAYS && (to === 'none' || (!!was && was.status === 'No practice'));
      if (!i || (d < env.today && !recent)) fail('That day has passed.');
      if (!i.on) fail('There is no Keiko on that day.');
      var k = by(db.keiko, 'key', d); if (k && /confirmed/i.test(k.status)) fail('That Keiko is already confirmed.');
      if (to === 'none') {
        if (me.tag !== 'Sensei' && !yes(me.admin)) fail('Only a sensei or a dojo admin can do this.');
        if (k && k.status === 'No practice') return;
        if (i.expected && i.expected !== me.id) tell(db, env, i.expected, 'Teaching', short(d) + ' is marked as no practice', 'Changed by ' + sname(db, me.id) + '.');
        k = k || { key: d, date: d, sids: '', sensei: '', at: '', admin: '', decision: '' }; k.status = 'No practice'; k.by = me.name; k.at = env.stamp; put(db, 'keiko', k);
        if (d < env.today) listsOn(db, d).forEach(function (l) { if (l.pid !== me.id) tell(db, env, l.pid, 'Teaching', short(d) + ' is marked as no practice', 'Your list for that day does not count. Changed by ' + sname(db, me.id) + '.'); });
        return;
      }
      if (i.locked) fail('The sensei of a seminar or event is changed where it was registered.');
      var t = person(db, to), take = to === me.id && me.tag === 'Sensei';
      if (!t || !active(t) || (t.tag === 'Member' && !(i.base === me.id || yes(me.admin)))) fail('Please choose a sensei.');
      if (!(i.base === me.id || i.expected === me.id || take || (i.no && (me.tag === 'Sensei' || (yes(me.admin) && to === i.expected))))) fail('You cannot change who teaches on that day.');
      if (k && k.status === 'No practice') { k.status = 'Open'; k.by = me.name; k.at = env.stamp; k._d = true; }
      var old = i.expected, s = by(db.subs, 'date', d);
      if (old === to) { if (i.no && to !== me.id) tell(db, env, to, 'Teaching', short(d) + ' is on again', 'Changed by ' + sname(db, me.id) + '.'); return; }
      s = s || { date: d }; s.sid = to; s.name = t.name; s.forId = i.base; s.forName = i.base ? sname(db, i.base) : ''; s.byName = me.name; put(db, 'subs', s);
      uniq([to, old, i.base]).forEach(function (id) {
        if (!id || id === me.id) return;
        tell(db, env, id, 'Teaching', id === to ? sname(db, me.id) + ' chose you to teach on ' + short(d) : sname(db, to) + ' will teach on ' + short(d), id === to ? 'You confirm attendance after the Keiko. If you cannot teach, pass it on in Upcoming.' : 'Changed by ' + sname(db, me.id) + '.');
      });
    },
    saveSpecial: function (db, me, q, env) {
      staff(me);
      var kind = ['Practice', 'Seminar', 'Event'].indexOf(q.kind) < 0 ? 'Practice' : q.kind, name = clip(q.name) || (kind === 'Practice' ? 'Special practice' : ''), g = clip(q.group, 40), days = (q.days || []).slice(0, 7), old = db.special.filter(function (s) { return s.group === g && s.status !== 'Cancelled'; });
      if (!g) fail('Please try again.'); if (!name) fail('Please enter a name.'); if (!days.length) fail('Please pick a day.');
      if (old.length) mayEdit(me, old[0]);
      old.forEach(function (o) { if (confirmedOn(db, o.date + (both(o) ? '*' : ''))) fail(short(o.date) + ' is already confirmed, so it cannot be changed.'); });
      days.forEach(function (x) { if (!old.some(function (o) { return o.date === x.date; }) && !x.reg && confirmedOn(db, x.date)) fail(short(x.date) + ' is already confirmed, so it cannot be changed.'); });
      days.forEach(function (x) {
        if (!isDate(x.date) || diff(x.date, env.today) < -LATE_DAYS) fail('Please pick a day that has not passed.');
        var o = anySpecial(db, x.date); if (o && o.group !== g) fail(o.name + ' is already on ' + short(x.date) + '.');
        if (x.sid !== VARIOUS && !by(db.gsensei, 'id', x.sid) && !(person(db, x.sid) && person(db, x.sid).tag !== 'Member')) fail('Please choose who teaches on ' + short(x.date) + '.');
      });
      days.forEach(function (x) { // Keiko already logged for the day must not move to another list
        var o = old.filter(function (s) { return s.date === x.date; })[0]; if (!o || kind === 'Practice' || x.reg === undefined || !!x.reg === both(o)) return;
        if (db.lists.some(function (l) { return l.date === x.date; })) fail('Members already logged ' + short(x.date) + ', so the Fudoshin Keiko choice cannot change.');
      });
      old.forEach(function (o) { if (!days.some(function (x) { return x.date === o.date; })) { o.status = 'Cancelled'; o._d = true; } });
      days.forEach(function (x) {
        var r = old.filter(function (o) { return o.date === x.date; })[0] || { id: env.rnd(12), group: g, by: me.id, byName: me.name, date: x.date };
        var had = { held: r.held, times: r.times };
        r.reg = kind !== 'Practice' && weekly(db, x.date) ? ((x.reg === undefined ? r.reg === 'Continues' : x.reg) ? 'Continues' : 'Cancelled') : ''; // an older phone sends no choice
        r.kind = kind; r.name = name; r.place = clip(q.place) || HOME; r.held = kind === 'Practice' ? 1 : Math.min(8, Math.max(1, Math.round(+x.held) || 1)); r.sid = x.sid; r.sensei = sname(db, x.sid); r.names = x.sid === VARIOUS ? clip(q.names, 300) : ''; r.from = clip(q.from, 12); r.to = clip(q.to, 12); r.status = 'On';
        if (kind !== 'Practice' && x.parts) {
          var T = labels(x.parts); if (!T.length || T.length > 8) fail('Please choose 1 to 8 Keiko for ' + short(x.date) + '.');
          var ks = [], kn = [], K = x.ks || {};
          T.forEach(function (t) { var id = String(K[t] || ''), g = by(db.gsensei, 'id', id), m = person(db, id); if (id && id !== x.sid && (g || (m && m.tag !== 'Member'))) { ks.push(t + '=' + id); kn.push(t + ': ' + sname(db, id)); } });
          r.held = T.length; r.times = T.join(', '); r.ksid = ks.join(', '); r.ksn = kn.join(', ');
        } else if (kind === 'Practice' || !had.times || +had.held !== r.held) { r.times = ''; r.ksid = ''; r.ksn = ''; } // an older phone keeps the times when the number stays
        put(db, 'special', r);
        var sb = by(db.subs, 'date', x.date); if (sb && kind !== 'Practice' && r.reg !== 'Continues') { sb.date = ''; sb._d = true; }
      });
    },
    cancelSpecial: function (db, me, q) {
      staff(me); var old = db.special.filter(function (s) { return s.group === q.group && s.status !== 'Cancelled'; }); if (!old.length) return; mayEdit(me, old[0]);
      old.forEach(function (o) { var id = o.date + (both(o) ? '*' : ''); if (confirmedOn(db, id) || db.lists.some(function (l) { return idOf(l) === id; })) fail('Members already logged ' + short(o.date) + ', so it cannot be cancelled.'); });
      old.forEach(function (o) { o.status = 'Cancelled'; o._d = true; });
    },
    regular: function (db, me, q, env) { // keep, or cancel, the Fudoshin Keiko on the day of a seminar or event
      staff(me); var d = String(q.date), sp = isDate(d) && anySpecial(db, d);
      if (!sp || sp.kind === 'Practice' || !weekly(db, d)) fail('There is no seminar or event on a practice day then.');
      if (!mayKeep(db, me, sp)) fail('Only the person who added it, the regular sensei of that day or a dojo admin can change this.');
      if (!!q.on === both(sp)) return;
      if (d < env.today || confirmedOn(db, d) || db.lists.some(function (l) { return l.date === d; })) fail('Members already logged ' + short(d) + ', so this cannot change.');
      sp.reg = q.on ? 'Continues' : 'Cancelled'; sp._d = true;
    },
    editGuest: function (db, me, q) {
      staff(me); var t = q.sensei ? 'gsensei' : 'guests', g = by(db[t], 'id', q.id); if (!g) return guest(db, me, t, q);
      if (!clip(q.name)) fail('Please enter a name.');
      ['name', 'grade', 'dojo', 'other', 'aikikai', 'yuk', 'event'].forEach(function (k) {
        if (q[k] === undefined || (k === 'event' && t === 'guests')) return;
        if ((k === 'aikikai' || k === 'yuk') && g[k] && clip(q[k]) !== g[k] && !yes(me.admin)) fail('Saved numbers are locked. The dojo admin can fix a typing mistake.');
        g[k] = clip(q[k], 300);
      }); g._d = true;
    },
    // announcements: senseis and admins post; each changes their own, and an admin can remove any
    saveNews: function (db, me, q, env) {
      staff(me); var title = clip(q.title, 80), text = String(q.text == null ? '' : q.text).replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, 1000), until = q.until || '', n = by(db.news, 'id', String(q.id));
      if (!title) fail('Please enter a title.');
      if (until && (!isDate(until) || until < env.today)) fail('The last day to show has already passed.');
      if (n && n.by !== me.id) fail('Only the person who posted this can change it.');
      n = n || { id: clip(q.id, 40) || env.rnd(12), by: me.id, byName: me.name, at: env.stamp };
      n.title = title; n.text = text; n.until = until; n.status = 'On'; put(db, 'news', n);
    },
    removeNews: function (db, me, q) {
      staff(me); var n = by(db.news, 'id', String(q.id)); if (!n) return;
      if (n.by !== me.id && !yes(me.admin)) fail('Only the person who posted this and the dojo admin can delete it.');
      n.status = 'Removed'; n._d = true;
    },
    promote: function (db, me, q, env) {
      staff(me); if (!isDate(q.date) || q.date > env.today) fail('Please pick a grading day that is not in the future.');
      var todo = (q.list || []).map(function (x) { return person(db, x); }).filter(function (m) { return m && active(m); }); if (!todo.length) fail('Pick a member first.');
      if (by(db.promotions, 'id', q.id + '-' + todo[0].id)) return;
      todo.forEach(function (m) { if (!GRADES[GRADES.indexOf(m.grade) + 1]) fail(m.name + ' already has the highest rank in the app.'); if (m.last && q.date <= m.last) fail(m.name + ' was already graded on ' + long(m.last) + '.'); });
      todo.forEach(function (m) {
        var to = GRADES[GRADES.indexOf(m.grade) + 1];
        put(db, 'promotions', { id: q.id + '-' + m.id, pid: m.id, name: m.name, from: m.grade, to: to, date: q.date, examiner: clip(q.examiner), by: me.name, status: 'Done', oldLast: m.last, oldBefore: m.before });
        m.grade = to; m.last = q.date; m.before = 0; m._d = true;
        tell(db, env, m.id, 'Promoted', 'Congratulations, you are now ' + to, 'Grading day: ' + long(q.date) + '. Your count since the last grading starts again.');
      });
    },
    undoPromote: function (db, me, q) {
      staff(me); db.promotions.forEach(function (p) {
        if (p.id.indexOf(q.id + '-') !== 0 || p.status !== 'Done') return; var m = person(db, p.pid);
        if (!m || m.grade !== p.to || m.last !== p.date) return;
        m.grade = p.from; m.last = p.oldLast; m.before = p.oldBefore; m._d = true; p.status = 'Undone'; p._d = true;
        db.notices.forEach(function (n) { if (n.pid === m.id && n.label === 'Promoted' && n.seen !== 'Yes') { n.seen = 'Yes'; n._d = true; } });
      });
    },

    // ----- dojo admins
    saveMember: function (db, me, q, env) {
      // A sensei who is not an admin may register a NEW member and give the first PIN, nothing else. Counts from before the app stay with the admin.
      if (!yes(me.admin)) {
        if (me.tag !== 'Sensei' || q.id) boss(me);
        q = { name: q.name, grade: q.grade, last: q.last, aikikai: q.aikikai, yuk: q.yuk, pin: q.pin, tag: 'Member', before: q.grade === '6th Kyu' ? 0 : '', active: true };
      }
      var m = q.id && person(db, q.id), name = clip(q.name, 80), twin = byName(db, name);
      if (!name) fail('Please enter a name.'); if (/,/.test(name)) fail('Please write the name without a comma.'); if (twin && twin !== m) fail('There is already a member called ' + twin.name + '.');
      if (q.last && (!isDate(q.last) || q.last > env.today)) fail('The last grading day is not right.');
      if (q.before !== '' && q.before != null && !(+q.before >= 0 && +q.before < 100000)) fail('Keiko before the app must be a number.');
      if (q.bonus0 && !(+q.bonus0 >= 0 && +q.bonus0 < 100000)) fail('Bonus Keiko before the app must be a number.');
      if (GRADES.indexOf(q.grade) < 0) fail('Please choose a grade.');
      if (m && q.active === false && yes(m.admin)) lastAdmin(db, m);
      [['aikikai', 'Aikikai Membership No.'], ['yuk', 'Yukyusha No.']].forEach(function (x) {
        var v = clip(q[x[0]], 40), other = v && db.members.filter(function (o) { return o !== m && key(o[x[0]]) === key(v); })[0]; if (other) fail(other.name + ' already has this ' + x[1]);
      });
      var isNew = !m; if (isNew) { m = { id: db.nextId(), admin: 'No', pin: '' }; }
      if (!isNew && m.name !== name) db.schedule.forEach(function (s) { if (key(s.sensei) === key(m.name)) { s.sensei = name; s._d = true; } });
      m.name = name; m.grade = q.grade; m.last = q.last || ''; m.before = q.before === '' || q.before == null ? '' : Math.round(+q.before); m.active = q.active === false ? 'No' : 'Yes';
      if (q.aikikai != null) m.aikikai = clip(q.aikikai, 40); if (q.yuk != null) m.yuk = clip(q.yuk, 40); if (q.bonus0 != null) m.bonus0 = q.bonus0 === '' ? '' : Math.round(+q.bonus0);
      put(db, 'members', m); tag(db, m, q.tag);
      if (q.pin) newPin(db, env, m, String(q.pin), true);
      if (!active(m)) dropPhones(db, m.id);
    },
    setTag: function (db, me, q) { boss(me); var m = person(db, q.id); if (!m) fail('Member not found.'); tag(db, m, q.tag); },
    setAdmin: function (db, me, q) { boss(me); var m = person(db, q.id); if (!m || !active(m)) fail('Member not found.'); if (!q.on) lastAdmin(db, m); m.admin = q.on ? 'Yes' : 'No'; m._d = true; },
    saveSchedule: function (db, me, q) {
      boss(me); (q.days || []).forEach(function (x) {
        if (DAYS.indexOf(x.day) < 0) return; var m = person(db, x.sid), r = by(db.schedule, 'day', x.day) || { day: x.day };
        if (x.sid !== '?') r.sensei = m ? m.name : 'No practice'; // ? = a name in the Sheet that is not in Members, left as typed
        r.from = clip(x.from, 12); r.to = clip(x.to, 12); put(db, 'schedule', r);
      });
    },
    decide: function (db, me, q, env) {
      boss(me); var d = String(q.date), S = sessionsOn(db, d), L = listsOn(db, d), known = uniq(L.map(function (l) { return l.sid; }).concat(dayInfo(db, d).expected)).filter(Boolean), t = uniq(q.sids || []).filter(function (x) { return known.indexOf(x) >= 0; });
      if (S.some(function (s) { return s.row && /confirmed/i.test(s.row.status); })) fail('That Keiko is already confirmed.');
      var r = keikoRow(db, { key: d, date: d, row: by(db.keiko, 'key', d) }), two = [1, 2].map(function (n) { return by(db.keiko, 'key', d + '#' + n); });
      if (q.how === 'undo') { r.decision = ''; r.sids = ''; r.sensei = ''; r.status = 'Open'; two.forEach(function (k) { if (k) { k.status = 'Undone'; k._d = true; } }); put(db, 'keiko', r); return; }
      if (!t.length || (q.how !== 'one' && t.length < 2)) fail('Pick one above.');
      var names = function (a) { return a.map(function (x) { return sname(db, x); }).join(', '); };
      r.by = me.name; r.at = env.stamp; r.status = 'Decided';
      if (q.how === 'two') {
        r.decision = 'Two Keiko'; r.sids = t.slice(0, 2).join(', '); r.sensei = names(t.slice(0, 2));
        [1, 2].forEach(function (n) { var k = two[n - 1] || { key: d + '#' + n, date: d, at: '', admin: '', by: '' }; k.sids = t[n - 1]; k.sensei = sname(db, t[n - 1]); k.status = 'Decided'; k.decision = 'Keiko ' + n + ' of 2'; put(db, 'keiko', k); });
      } else { t = q.how === 'shared' ? t.slice(0, 2) : t.slice(0, 1); r.decision = q.how === 'shared' ? 'Shared Keiko' : 'One sensei'; r.sids = t.join(', '); r.sensei = names(t); }
      put(db, 'keiko', r);
      t.slice(0, 2).forEach(function (id) { if (id !== me.id) tell(db, env, id, 'Decided', 'You are the sensei for ' + short(d), 'The dojo admin decided this. You can confirm the list now.'); });
    }
  };
  function staff(me) { if (me.tag !== 'Sensei' && !yes(me.admin)) fail('Only senseis and dojo admins can do this.'); }
  function boss(me) { if (!yes(me.admin)) fail('Only a dojo admin can do this.'); }
  function mayEdit(me, sp) { if (sp.by !== me.id && !yes(me.admin)) fail('Only the person who added this and the dojo admin can change it.'); }
  function lastAdmin(db, m) { if (yes(m.admin) && !db.members.some(function (x) { return x !== m && yes(x.admin) && active(x); })) fail('The dojo needs at least one admin.'); }
  function tag(db, m, t) { m.tag = ['Sensei', 'Substitute'].indexOf(t) < 0 ? 'Member' : t; m._d = true; }
  function guest(db, me, t, q) {
    if (by(db[t], 'id', q.id)) return; var name = clip(q.name, 80); if (!name) fail('Please enter a name.');
    put(db, t, { id: (t === 'guests' ? 'G' : 'S') + clip(q.id, 40).replace(/[^A-Za-z0-9]/g, '').slice(1), name: name.replace(/,/g, ' '), grade: clip(q.grade, 40), dojo: clip(q.dojo), event: clip(q.event), aikikai: clip(q.aikikai, 40), yuk: clip(q.yuk, 40), other: clip(q.other, 300), by: me.name });
  }

  // ---------- the monthly report
  function setting(db, name, v) { var r = by(db.settings, 'name', name); if (v !== undefined) { r = r || { name: name }; r.value = v; put(db, 'settings', r); } return r ? r.value : ''; }
  function mails(v) { return clip(v, 600).split(/[,; ]+/).filter(Boolean); }
  function goodMails(v) {
    var L = uniq(mails(v)); if (L.length > 5) fail('Please use 5 email addresses or fewer.');
    L.forEach(function (x) { if (!/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"'.]{2,}$/.test(x)) fail('This email address does not look right: ' + x); }); return L;
  }
  function monthName(m) { return MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4); }
  function monthBefore(m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)).toISOString().slice(0, 7); }
  function report(db, month, today) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7)) fail('Please choose a month.');
    var inM = function (d) { return String(d).slice(0, 7) === month; }, prev = monthBefore(month), held = [], waiting = [], off = [], guests = 0;
    db.keiko.forEach(function (k) {
      if (!inM(k.date)) return;
      if (k.status === 'No practice') return off.push(k.date);
      if (k.status !== 'Confirmed') return;
      var A = db.attendance.filter(function (a) { return a.key === k.key && a.status === 'Confirmed' && a.kind !== 'Sensei'; }), g = A.filter(function (a) { return !person(db, a.pid); }).length; guests += g;
      held.push({ d: k.date, s: k.sensei, n: A.length - g, g: g });
    });
    held.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    uniq(db.lists.filter(function (l) { return inM(l.date); }).map(idOf)).sort().forEach(function (d) { if (off.indexOf(day(d)) < 0 && !sessionsOn(db, d).every(done)) if (waiting.indexOf(day(d)) < 0) waiting.push(day(d)); });
    var dates = uniq(held.map(function (h) { return h.d; })), rows = db.members.filter(active).map(function (m) {
      var R = rowsOf(db, m.id), c = counts(db, m, today), on = {}, n = 0, p = 0, y = 0, taught = 0, last = '';
      R.forEach(function (r) {
        if (r.date > last) last = r.date;
        if (r.count === 'Fudoshin' && r.date.slice(0, 7) === prev) p++;
        if (r.count === 'Fudoshin' && r.date.slice(0, 4) === month.slice(0, 4)) y++;
        if (!inM(r.date)) return;
        if (r.kind === 'Sensei') { taught++; on[r.date] = on[r.date] || 'T'; } else on[r.date] = 'X';
        if (r.count === 'Fudoshin') n++;
      });
      return { id: m.id, n: m.name, g: m.grade, last: m.last, month: n, prev: p, taught: taught, year: y, since: c.known ? c.since : null, vouched: c.vouched, next: c.next, need: c.need, text: c.text, ready: c.ready, seen: last, on: on };
    }).sort(function (a, b) { return GRADES.indexOf(b.g) - GRADES.indexOf(a.g) || (a.n < b.n ? -1 : 1); });
    return { month: month, label: monthName(month), prevLabel: monthName(prev), held: held, waiting: waiting, off: off.sort(), guests: guests, dates: dates, rows: rows, came: rows.filter(function (r) { return Object.keys(r.on).length; }).length,
      promoted: db.promotions.filter(function (x) { return inM(x.date) && !/undone|cancel|removed/i.test(x.status); }).map(function (x) { return { n: x.name, to: x.to, d: x.date }; }) };
  }
  function esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function letter(r, who, today) { // the email: a page, the same in plain words, and a table for Excel
    var th = 'style="text-align:left;padding:6px 8px;border-bottom:2px solid #1D3A2E;font-size:13px;vertical-align:bottom"', td = 'style="padding:6px 8px;border-bottom:1px solid #DDE2DE;font-size:14px;vertical-align:top"';
    function table(H, B) { return '<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:8px 0 22px"><tr>' + H.map(function (h) { return '<th ' + th + '>' + esc(h) + '</th>'; }).join('') + '</tr>' + B.map(function (b) { return '<tr>' + b.map(function (c) { return '<td ' + td + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; }
    function h2(t) { return '<h2 style="font-size:18px;margin:0;color:#1D3A2E">' + esc(t) + '</h2>'; }
    function p(t) { return '<p style="margin:4px 0 14px;font-size:14px">' + esc(t) + '</p>'; }
    function since(x) { return x.since == null ? 'Older count not added' : x.since; }
    function day(d) { return d ? long(d) : ''; }
    var total = r.held.reduce(function (a, h) { return a + h.n; }, 0), sum = [r.held.length + ' Keiko confirmed', r.held.length ? 'about ' + Math.round(total / r.held.length * 10) / 10 + ' members per Keiko' : '', r.came + ' of ' + r.rows.length + ' active members came', r.guests ? r.guests + (r.guests === 1 ? ' guest visit' : ' guest visits') : ''].filter(Boolean).join(', ') + '.';
    var notes = [r.waiting.length ? 'Not confirmed yet, so not counted: ' + r.waiting.map(short).join(', ') + '.' : '', r.off.length ? 'No practice: ' + r.off.map(short).join(', ') + '.' : '', r.promoted.length ? 'Promoted: ' + r.promoted.map(function (x) { return x.n + ' to ' + x.to; }).join(', ') + '.' : ''].filter(Boolean);
    var html = '<div style="font-family:Arial,Helvetica,sans-serif;color:#1B1F1D;max-width:900px"><div style="background:#1D3A2E;color:#F1F3EF;padding:16px 18px;margin-bottom:16px"><div style="font-size:21px;font-weight:bold">Fudoshin Keiko, ' + esc(r.label) + '</div><div style="font-size:14px;margin-top:3px">Sent by ' + esc(who) + ' on ' + esc(long(today)) + '</div></div>'
      + h2('Attendance summary') + p(sum) + notes.map(p).join('')
      + (r.held.length ? table(['Date', 'Sensei', 'Members', 'Guests'], r.held.map(function (h) { return [long(h.d), h.s, h.n, h.g || '']; })) + h2('Who came') + p('X = attended, T = taught') + table(['Member'].concat(r.dates.map(short), 'Total'), r.rows.map(function (x) { return [x.n].concat(r.dates.map(function (d) { return x.on[d] || ''; }), Object.keys(x.on).length || ''); })) : '')
      + h2('Progress of every active member') + p('Counts are as of ' + long(today) + '. The minimum is only a guide, and the sensei decides who is ready.')
      + table(['Member', 'Grade', 'Last grading', monthOnly(r.month), monthOnly(monthBefore(r.month)), 'In ' + r.month.slice(0, 4), 'Since last grading', 'Next rank', 'Progress', 'Last Keiko'], r.rows.map(function (x) { return [x.n, x.g, day(x.last), x.month, x.prev, x.year, since(x) + (x.since != null && x.need ? ' of ' + x.need : ''), x.next, x.text, day(x.seen)]; }))
      + p('The attached table opens in Excel. Please keep this report private, because it has members’ names and records.') + '</div>';
    function cell(v) { v = v == null ? '' : v; if (typeof v === 'number') return String(v); v = String(v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var csv = [['Member', 'Grade', 'Last grading', 'Keiko in ' + r.label, 'Keiko in ' + r.prevLabel, 'Keiko in ' + r.month.slice(0, 4), 'Since last grading', 'Confirmed in the app', 'Next rank', 'Minimum Keiko', 'Progress', 'Last Keiko'].concat(r.dates)].concat(r.rows.map(function (x) { return [x.n, x.g, x.last, x.month, x.prev, x.year, x.since, x.vouched, x.next, x.need, x.text, x.seen].concat(r.dates.map(function (d) { return x.on[d] || ''; })); })).map(function (l) { return l.map(cell).join(','); }).join('\r\n');
    var text = 'Fudoshin Keiko, ' + r.label + '\nSent by ' + who + '\n\n' + [sum].concat(notes).join('\n') + '\n\n' + r.rows.map(function (x) { return x.n + ', ' + x.g + ': ' + x.month + ' Keiko, ' + x.year + ' in ' + r.month.slice(0, 4) + '. ' + x.text + '.'; }).join('\n');
    return { subject: 'Fudoshin Keiko report, ' + r.label, html: html, text: text, csv: csv, file: 'Fudoshin Keiko ' + r.month + '.csv' };
  }
  function monthOnly(m) { return MONTHS[+m.slice(5) - 1]; }

  // ---------- PINs and phones
  function hashPin(env, salt, pin) { var h = salt + '|' + pin + '|' + env.pepper; for (var i = 0; i < 300; i++) h = sha(h + salt); return h; }
  function newPin(db, env, m, pin, fresh) {
    if (!/^\d{6}$/.test(pin)) fail('The PIN needs 6 digits.');
    var l = by(db.logins, 'pid', m.id) || { pid: m.id }; l.salt = env.rnd(16); l.hash = hashPin(env, l.salt, pin); l.fresh = fresh ? 'Yes' : 'No'; l.fails = 0; l.until = 0; put(db, 'logins', l);
    m.pin = fresh ? 'First PIN given' : 'Own PIN set'; m._d = true; if (fresh) dropPhones(db, m.id);
  }
  function dropPhones(db, pid) { db.sessions.forEach(function (s) { if (s.pid === pid) { s.pid = ''; s.hash = ''; s._d = true; } }); }
  function login(db, q, env) {
    var m = byName(db, q.name), l = m && by(db.logins, 'pid', m.id), bad = 'The name or PIN is not right.';
    if (!m || !l) fail(bad, 'bad');
    if (+l.until > env.now) fail('The PIN was wrong 5 times.', 'wait:' + Math.ceil((l.until - env.now) / 60000));
    if (hashPin(env, l.salt, String(q.pin)) !== l.hash) {
      l.fails = (+l.fails || 0) + 1; l._d = true;
      if (l.fails >= TRIES) { l.fails = 0; l.until = env.now + WAIT_MIN * 60000; return { error: 'The PIN was wrong 5 times.', code: 'wait:' + WAIT_MIN }; }
      return { error: bad, code: 'bad' };
    }
    l.fails = 0; l.until = 0; l._d = true;
    if (!active(m)) return { error: 'Your membership is set to inactive. Please talk to your sensei or the dojo admin.', code: 'inactive' }; // only after the right PIN
    var token = env.rnd(40), free = by(db.sessions, 'pid', '') || {}; free.hash = sha(token); free.pid = m.id; free.used = env.today; put(db, 'sessions', free);
    return { token: token, me: m };
  }

  // ---------- what one person may see
  function view(db, me, env) {
    var today = env.today, isStaff = me.tag === 'Sensei' || yes(me.admin), admin = yes(me.admin), login1 = by(db.logins, 'pid', me.id), out = { today: today, cancels: true, abroad: true, senseiAdds: true, slots: true };
    out.me = { id: me.id, name: me.name, grade: me.grade, tag: me.tag, admin: admin, fresh: !!login1 && login1.fresh === 'Yes', shown: me.tag === 'Sensei' ? sname(db, me.id) : me.name };
    if (out.me.fresh) return out;
    var live = db.members.filter(active).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    out.members = live.map(function (m) { var o = { id: m.id, n: m.name, g: m.grade, s: m.tag === 'Sensei' }; if (o.s) o.t = sname(db, m.id); if (me.tag !== 'Member' || admin) o.sub = m.tag === 'Substitute'; return o; })
      .sort(function (a, b) { return (b.s - a.s) || GRADES.indexOf(b.g) - GRADES.indexOf(a.g) || (a.n < b.n ? -1 : 1); });
    function gst(t) { return function (g) { var o = { id: g.id, name: g.name, grade: g.grade, dojo: g.dojo, a: !!g.aikikai, y: !!g.yuk }; if (isStaff) { o.aikikai = g.aikikai; o.yuk = g.yuk; o.other = g.other; o.event = g.event; var ids = [g.id].concat(db.same.filter(function (x) { return x.answer === 'Same' && canon(db, x.b) === g.id; }).map(function (x) { return x.b; })); var seen = t === 's' ? db.keiko.filter(function (k) { return k.status === 'Confirmed' && split(k.sids).some(function (i) { return ids.indexOf(i) >= 0; }); }).map(function (k) { return k.date; }) : [].concat.apply([], ids.map(function (i) { return rowsOf(db, i).map(function (r) { return r.date; }); })); o.days = seen.filter(function (d, i) { return seen.indexOf(d) === i; }).sort().reverse().slice(0, 6); if (t === 's') o.here = tally(seen, today); else { var keys = {}; ids.forEach(function (i) { rowsOf(db, i).forEach(function (r) { keys[r.key] = r.date; }); }); o.here = tally(Object.keys(keys).map(function (k) { return keys[k]; }), today); o.said = tally(said(db, ids), today); } } return o; }; }
    function linked(g) { var o = this(g), into = canon(db, g.id); if (into !== g.id) o.into = into; if (into === g.id) db.same.filter(function (x) { return x.answer === 'Same' && canon(db, x.b) === g.id; }).forEach(function (x) { var b = by(db.guests, 'id', x.b) || by(db.gsensei, 'id', x.b); if (!b) return; ['grade', 'dojo'].concat(isStaff ? ['aikikai', 'yuk', 'other', 'event'] : []).forEach(function (k) { if (!o[k] && b[k]) o[k] = b[k]; }); if (b.aikikai) o.a = true; if (b.yuk) o.y = true; }); var aka = db.same.filter(function (x) { return x.answer === 'Same' && x.a === g.id; }).map(function (x) { var b = by(db.guests, 'id', x.b) || by(db.gsensei, 'id', x.b); return b ? b.name : ''; }).filter(Boolean); if (aka.length) o.aka = aka; return o; }
    out.guests = db.guests.map(linked, gst('p')); out.gsensei = db.gsensei.map(linked, gst('s'));
    out.more = true;
    out.lines = linesOf(db);
    // days that can be logged, and the days ahead
    out.days = [];
    out.weekdays = db.schedule.filter(function (x) { return x.sensei && x.sensei !== 'No practice'; }).map(function (x) { return x.day; });
    for (var i = LATE_DAYS; i >= -42; i--) {
      var d0 = add(today, -i); (both(anySpecial(db, d0)) ? [d0, d0 + '*'] : [d0]).forEach(addDay);
    }
    function addDay(id) {
      var d = day(id), f = dayInfo(db, id); if (!f.on) return;
      if (shut(db, id) && !db.lists.some(function (l) { return l.pid === me.id && idOf(l) === id; }) && !db.attendance.some(function (a) { return a.pid === me.id && String(a.key).split('#')[0] === id; })) return;
      var sp = anySpecial(db, d); if (sp && !both(sp) && sp.kind !== 'Practice' && d >= today && weekly(db, d) && mayKeep(db, me, sp) && !db.lists.some(function (l) { return l.date === d; })) f.canKeep = true;
      f.teacher = f.expected ? sname(db, f.expected) : ''; f.baseName = f.base ? sname(db, f.base) : ''; if (me.tag === 'Member' && !isStaff) delete f.sub;
      if (d === today && startOf(f) != null) { f.start = startOf(f); f.startAt = f.from; }
      if (d <= today) {
        var mine = db.lists.filter(function (l) { return l.pid === me.id && idOf(l) === id; })[0], S = sessionsOn(db, id); f.sent = !!mine;
        f.lead = S.some(function (s) { return s.teachers.indexOf(me.id) >= 0; }); // this member is the sensei of this Keiko
        if (S.every(done) && !f.no) {
          f.done = true; f.key = S[0].key; f.by = S.map(function (s) { return s.row.sensei; }).join(', '); f.boss = S[0].row.by;
          f.list = uniq(db.attendance.filter(function (a) { return String(a.key).split('#')[0] === id && a.status === 'Confirmed' && a.kind !== 'Sensei'; }).map(function (a) { return canon(db, a.pid); })).map(function (p) { var g = person(db, p) || by(db.guests, 'id', p) || {}; return { id: p, n: pname(db, p), g: g.grade }; });
          f.taught = S.some(function (s) { return s.teachers.indexOf(me.id) >= 0; });
          f.canGuest = !!f.guestsOk && f.sent && !f.taught && diff(today, d) <= LATE_DAYS && !listsOn(db, id, true).some(function (l) { return l.pid === me.id; });
        }
      }
      out.days.push(f);
    }
    out.mine = record(db, me, today);
    out.board = board(db, me, today);
    out.notices = db.notices.filter(function (n) { return n.pid === me.id; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 30).map(function (n) { return { id: n.id, label: n.label, title: n.title, text: n.text, at: n.at, seen: n.seen === 'Yes' }; });
    // Keiko this person can confirm
    out.confirm = [];
    var dates = uniq(db.lists.map(idOf).concat(out.days.filter(function (x) { return x.date <= today; }).map(function (x) { return x.date + (x.ev ? '*' : ''); }), db.keiko.filter(function (k) { return k.status === 'Confirmed' && diff(today, k.date) <= 45; }).map(function (k) { return String(k.key).split('#')[0]; }))).filter(function (d) { return d && day(d) <= today; }).sort().reverse();
    var issues = [];
    dates.forEach(function (d) {
      var all = null;
      function S() { return all || (all = sessionsOn(db, d)); }
      var closed = by(db.keiko, 'key', d), old = closed && closed.status === 'Confirmed' && diff(today, d) > 45; if (old) return;
      S().forEach(function (s) {
        if (mayConfirm(db, me, s, today)) out.confirm.push(sheet(db, s, me, today));
        if (!admin || s.info.no || done(s)) return;
        if (s.why || (s.mixed && !s.row)) issues.push(issue(db, s));
        else if (s.row && s.row.decision && s.row.status === 'Decided') issues.push(issue(db, s));
        else if (!s.row && !s.info.locked && s.lists.some(function (l) { return l.taught !== 'Yes' && l.sid !== s.info.expected && s.teachers.indexOf(l.sid) < 0 && helper(db, l.sid); })) { var o = issue(db, s); o.why = 'other'; issues.push(o); }
        else if (stale(s, today) && !(s.teachers.indexOf(me.id) >= 0)) issues.push({ date: day(d), key: s.key, stale: true, by: s.teachers.map(function (t) { return sname(db, t); }).join(', ') });
      });
    });
    if (admin) { var seen2 = {}; out.issues = issues.filter(function (x) { var k = x.stale ? x.key : x.date; if (seen2[k]) return false; return (seen2[k] = true); }); }
    if (me.tag !== 'Member') {
      out.teachers = live.filter(function (m) { return m.tag !== 'Member'; }).map(function (m) { return { id: m.id, n: sname(db, m.id), sub: m.tag === 'Substitute' }; });
    }
    if (me.tag === 'Member' && !isStaff && out.days.some(function (d) { return d.date >= today && d.expected === me.id; })) out.teachers = live.filter(function (m) { return m.tag === 'Sensei'; }).map(function (m) { return { id: m.id, n: sname(db, m.id), sub: false }; });
    if (isStaff) {
      out.special = uniq(db.special.filter(function (s) { return s.status !== 'Cancelled' && s.date >= add(today, -LATE_DAYS); }).map(function (s) { return s.group; })).map(function (g) {
        var r = db.special.filter(function (s) { return s.group === g && s.status !== 'Cancelled'; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }), f = r[0];
        return { group: g, kind: f.kind, name: f.name, place: f.place, names: f.names, from: f.from, to: f.to, by: f.byName, mine: f.by === me.id || admin, days: r.map(function (x) { return { date: x.date, sid: x.sid, sensei: x.sensei, held: +x.held, reg: both(x), times: timesOf(x), ks: slotSenseis(x) }; }) };
      });
      out.ranks = live.map(function (m) { var c = counts(db, m, today); return { id: m.id, n: m.name, g: m.grade, last: m.last, c: c }; });
      if (!out.teachers) out.teachers = live.filter(function (m) { return m.tag !== 'Member'; }).map(function (m) { return { id: m.id, n: sname(db, m.id), sub: m.tag === 'Substitute' }; });
    }
    if (admin) {
      var pairs = similar(db);
      out.same = { pairs: pairs, due: pairs.length > 0 && setting(db, 'Guest check') !== today.slice(0, 7), done: db.same.filter(function (x) { return x.answer === 'Same'; }).map(function (x) { return { id: x.id, names: x.names }; }), apart: db.same.filter(function (x) { return x.answer === 'Different'; }).map(function (x) { return { id: x.id, names: x.names }; }) };
      out.flags = db.flags.filter(function (f) { return f.status !== 'Done'; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 50).map(function (f) { return { id: f.id, name: f.name, at: String(f.at).slice(0, 16), text: f.text, ver: f.ver }; });
      out.all = db.members.map(function (m) { var l = by(db.logins, 'pid', m.id) || {}; return { app: String(l.appAt || '').slice(0, 10), web: String(l.webAt || '').slice(0, 10), webLast: String(l.webAt || '') > String(l.appAt || ''), id: m.id, name: m.name, grade: m.grade, tag: m.tag, admin: yes(m.admin), active: active(m), last: m.last, before: m.before == null ? '' : m.before, bonus0: m.bonus0 == null ? '' : m.bonus0, pin: m.pin || '', aikikai: m.aikikai || '', yuk: m.yuk || '' }; }).sort(function (a, b) { return (b.active - a.active) || (a.name < b.name ? -1 : 1); });
      out.schedule = DAYS.slice(1).concat(DAYS[0]).map(function (x) { var r = by(db.schedule, 'day', x) || {}, m = r.sensei && byName(db, r.sensei); return { day: x, sid: m ? m.id : '', miss: !m && r.sensei && r.sensei !== 'No practice' ? String(r.sensei) : '', from: r.from || '', to: r.to || '' }; });
    }
    return out;
  }
  // guests who may be the same person: the same number, the same words, or nearly the same spelling
  function plain(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean).sort().join(' '); }
  function near(a, b) { var max = Math.min(a.length, b.length) >= 8 ? 2 : 1; if (Math.abs(a.length - b.length) > max) return false; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } } return p[b.length] <= max; }
  function similar(db) {
    var out = [];
    ['guests', 'gsensei'].forEach(function (t) {
      var L = db[t].filter(function (g) { return canon(db, g.id) === g.id; }).map(function (g) { return { g: g, n: plain(g.name), s: String(g.name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ''), seen: db.attendance.filter(function (a) { return a.pid === g.id; }).length }; });
      for (var i = 0; i < L.length && out.length < 30; i++) for (var j = i + 1; j < L.length && out.length < 30; j++) {
        var a = L[i], b = L[j], x = a.g, y = b.g, w = a.n.split(' '), z = b.n.split(' '), short2 = w.length < z.length ? w : z, long2 = short2 === w ? z : w;
        var number = (x.aikikai && x.aikikai === y.aikikai) || (x.yuk && x.yuk === y.yuk);
        if (!number && !(a.n && b.n && (a.n === b.n || a.s === b.s || near(a.s, b.s) || near(a.n, b.n) || (short2.length > 1 && short2.every(function (s) { return long2.indexOf(s) >= 0; }))))) continue;
        var seen = by(db.same, 'id', [x.id, y.id].sort().join('~')); if (seen && seen.answer !== 'Undone') continue;
        var side = function (o) { return { id: o.g.id, name: o.g.name, info: [o.g.grade, o.g.dojo, o.g.aikikai && 'Aikikai ' + o.g.aikikai, o.g.yuk && 'Yukyusha ' + o.g.yuk, plural2(o.seen)].filter(Boolean).join(', ') }; };
        out.push({ sensei: t === 'gsensei', a: side(b.seen > a.seen ? b : a), b: side(b.seen > a.seen ? a : b), number: !!number });
      }
    });
    return out;
  }
  function plural2(n) { return n ? n + (n === 1 ? ' record' : ' records') : ''; }
  // What the Announcements screen shows: posts, then special days and cancelled Fudoshin Keiko by themselves. Past ones drop off.
  function board(db, me, today) {
    var posts = db.news.filter(function (n) { return n.status !== 'Removed' && (!n.until || n.until >= today); }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 30)
      .map(function (n) { var p = person(db, n.by); return { id: n.id, title: n.title, text: n.text, until: n.until || '', at: String(n.at).slice(0, 10), by: p ? sname(db, p.id) : n.byName, edit: n.by === me.id && (me.tag === 'Sensei' || yes(me.admin)), remove: n.by === me.id || yes(me.admin) }; });
    var groups = {};
    db.special.forEach(function (s) { if (s.status !== 'Cancelled' && s.date >= today) (groups[s.group] = groups[s.group] || []).push(s); });
    var special = Object.keys(groups).map(function (g) {
      var r = groups[g].sort(function (a, b) { return a.date < b.date ? -1 : 1; }), f = r[0];
      return { group: g, kind: f.kind, name: f.name, place: f.place, from: f.from, to: f.to, days: r.map(function (x) { return { date: x.date, sensei: x.sid === VARIOUS ? x.names || 'Various Sensei' : sname(db, x.sid), keiko: x.kind === 'Practice' ? '' : timesOf(x).join(', ') || (+x.held || 1) + ' Keiko', regular: x.kind !== 'Practice' && weekly(db, x.date) ? (both(x) ? 'on' : 'off') : '' }; }) };
    }).sort(function (a, b) { return a.days[0].date < b.days[0].date ? -1 : 1; });
    var off = db.keiko.filter(function (k) { return k.status === 'No practice' && k.date >= today && String(k.key).length === 10; }).map(function (k) { return k.date; }).sort();
    // someone else teaching on a regular day; taking the class back removes it
    var taught = uniq(db.subs.map(function (x) { return x.date; })).filter(function (d) { return d >= today; }).sort().map(function (d) { var i = dayInfo(db, d); return i.on && !i.no && !i.kind && i.base && i.sub && i.expected !== i.base ? { date: d, who: sname(db, i.expected), instead: sname(db, i.base) } : null; }).filter(Boolean);
    return { posts: posts, special: special, off: off, taught: taught };
  }
  function sheet(db, s, me, today) { // the list a sensei confirms
    var tags = {}, sent = [], ids = {}, skip = function (id) { return s.teachers.indexOf(id) >= 0; }, by1 = {}, isDone = done(s), part = !!s.row && s.row.status === 'Partly confirmed';
    s.lists.forEach(function (l) { uniq(split(l.who).map(function (x) { return canon(db, x); })).forEach(function (id) { if (id !== l.pid) (tags[id] = tags[id] || []).push(l.name); }); });
    db.attendance.forEach(function (a) { if (a.key === s.key && a.status === 'Confirmed') by1[canon(db, a.pid)] = a; });
    s.lists.forEach(function (l) { if (skip(l.pid) || l.taught === 'Yes') return; ids[l.pid] = 1; sent.push({ id: l.pid, n: l.name, w: split(l.which), k: +l.n || 1, by: tags[l.pid] || [], on: isDone || part ? !!by1[l.pid] : true }); });
    var tagged = Object.keys(tags).filter(function (id) { return !ids[id] && !skip(id) && (person(db, id) || s.info.guestsOk); }).map(function (id) { ids[id] = 1; return { id: id, n: pname(db, id), guest: !person(db, id), k: 0, by: tags[id], on: !!by1[id] }; });
    var own = {}; if (!isDone && !part) s.lists.forEach(function (l) { if (l.taught === 'Yes' && skip(l.pid)) split(l.who).forEach(function (id) { own[canon(db, id)] = 1; }); }); // ticked by the sensei on Log a Keiko
    tagged.forEach(function (r) { if (own[r.id]) r.on = r.own = true; });
    var extra = Object.keys(by1).filter(function (id) { return !ids[id] && !skip(id) && by1[id].kind !== 'Sensei'; }).map(function (id) { return { id: id, n: pname(db, id), guest: !person(db, id), on: true }; });
    sent.concat(tagged, extra).forEach(function (r) { if (by1[r.id]) { r.k = +by1[r.id].n || 1; r.w = split(by1[r.id].which); } });
    // not offered again; one already on the record stays in sight, marked, until the list is saved again
    var keep = function (r) { if (!twice(db, s, r.id)) return true; r.twice = true; r.on = false; return !!by1[r.id]; };
    tagged = tagged.filter(keep); extra = extra.filter(keep);
    return { key: s.key, date: s.date, mine: s.teachers.indexOf(me.id) >= 0 ? countOf(db, s, me.id) : '', sensei: s.teachers.map(function (t) { return sname(db, t); }).join(', '), taught: s.teachers.map(function (t) { var m = person(db, t) || by(db.gsensei, 'id', canon(db, t)); return m ? { name: m.name, aikikai: m.aikikai || '', yuk: m.yuk || '' } : null; }).filter(Boolean), guest: guestTaught(db, s), info: s.info, sent: sent, tagged: tagged, extra: extra, done: isDone, part: part, by: isDone ? s.row.by : '', at: isDone ? s.row.at : '', asAdmin: s.teachers.indexOf(me.id) < 0 && !covers(db, me, s) && !(guestTaught(db, s) && me.tag === 'Sensei'), senpai: senpaiTaught(db, s), cover: covers(db, me, s),
      quiet: s.teachers.indexOf(me.id) < 0 && !guestTaught(db, s) && (senpaiTaught(db, s) || !!s.info.locked) && diff(today, s.date) <= 2, // the teacher's reminder alone for 2 days
      rev: s.row && /confirmed/i.test(s.row.status) ? String(s.row.at) : '', forAdmin: yes(me.admin) && s.teachers.indexOf(me.id) < 0 && adminToo(db, s), picked: s.lists.length, shared: s.teachers.length > 1,
      late: isDone ? lateNames(db, s).filter(function (l) { return !twice(db, s, l.id); }).map(function (l) { return { id: l.id, n: pname(db, l.id), self: l.by.indexOf(l.id) >= 0, guest: !person(db, l.id), by: l.by.map(function (x) { return pname(db, x); }) }; }) : [], lateN: isDone ? listsOn(db, s.date, true).length : 0 };
  }
  function issue(db, s) {
    var L = listsOn(db, s.date), info = s.info, base = by(db.keiko, 'key', s.date) || {}, ids = uniq(L.map(function (l) { return l.sid; }).concat(info.expected)).filter(Boolean);
    return { date: s.date, why: s.why || 'mixed', n: L.length, decided: base.decision || '', sids: split(base.sids), sensei: base.sensei || '',
      opts: ids.map(function (id) { var m = person(db, id), claim = L.some(function (l) { return l.pid === id && l.taught === 'Yes'; }), v = L.filter(function (l) { return l.sid === id && l.taught !== 'Yes'; }).length; return { id: id, n: sname(db, id), kind: !m ? 'Guest sensei' : id === info.expected ? 'Regular' : m.tag, claim: claim, v: v }; }).sort(function (a, b) { return (b.claim - a.claim) || b.v - a.v; }) };
  }

  // ---------- the one door every phone uses
  // from the Home screen app or a browser tab: one time stamp for each, written at most once a day unless they switch
  function opened(db, me, mode, env) {
    var l = by(db.logins, 'pid', me.id), k = mode === 'app' ? 'appAt' : mode === 'browser' ? 'webAt' : '';
    if (!l || !k) return;
    if (String(l[k] || '').slice(0, 10) !== env.today || String(l[k]) < String(l[k === 'appAt' ? 'webAt' : 'appAt'] || '')) { l[k] = env.stamp; l._d = true; }
  }
  function run(db, req, env) {
    try {
      tidy(db); req = req || {};
      if (req.login) { var r = login(db, req.login, env); if (!r.error) opened(db, r.me, req.mode, env); return r.error ? { ok: false, error: r.error, code: r.code } : { ok: true, token: r.token, results: [], state: view(db, r.me, env) }; }
      var ses = req.token && by(db.sessions, 'hash', sha(String(req.token))), me = ses && person(db, ses.pid);
      if (!me || !active(me)) fail('Please log in again.', 'login');
      if (ses.used !== env.today) { ses.used = env.today; ses._d = true; }
      if (req.logout) { ses.pid = ''; ses.hash = ''; ses._d = true; return { ok: true }; }
      opened(db, me, req.mode, env);
      var fresh = by(db.logins, 'pid', me.id), results = (req.ops || []).slice(0, 60).map(function (o) {
        try {
          if (!Object.prototype.hasOwnProperty.call(OPS, o.op)) fail('This app is out of date. Please open it again.');
          if (fresh && fresh.fresh === 'Yes' && o.op !== 'setPin') fail('Please choose your own PIN first.');
          return { id: o.id, ok: true, data: OPS[o.op](db, me, o.data || {}, env) || null };
        } catch (e) { if (!(e instanceof Err)) throw e; return { id: o.id, ok: false, error: e.message, code: e.code }; }
      });
      return { ok: true, results: results, state: view(db, me, env) };
    } catch (e) { if (!(e instanceof Err)) throw e; return { ok: false, error: e.message, code: e.code }; }
  }
  function empty() { var db = {}; for (var t in TABLES) db[t] = []; return db; }
  return { TABLES: TABLES, LINES: LINES, PLACES: PLACES, lineRows: lineRows, GRADES: GRADES, DAYS: DAYS, HOME: HOME, run: run, empty: empty, newPin: newPin, tidy: tidy, byName: byName, short: short, long: long, add: add, diff: diff, sha: sha, active: active };
})();
if (typeof module !== 'undefined') module.exports = Keiko;
