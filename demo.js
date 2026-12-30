// Sample members for the demo. Nothing here is a real person, and nothing leaves this phone.
export function demo(Keiko, today) {
  const db = Keiko.empty(), env = envFor(today), add = Keiko.add, D = Keiko.DAYS;
  const M = (id, name, grade, tag, last, before, o) => db.members.push({ id, name, grade, tag, admin: 'No', active: 'Yes', last, before, pin: 'Own PIN set', ...o });
  const ago = (n) => add(today, -n);
  M('M001', 'Ren Mori', '5th Dan', 'Sensei', ago(1900), 400); M('M002', 'Lea Costa', '4th Dan', 'Sensei', ago(1200), 310);
  M('M003', 'Elif Demir', '2nd Kyu', 'Substitute', ago(200), 25, { admin: 'Yes' }); M('M004', 'Jun Watanabe', '1st Dan', 'Substitute', ago(440), 63); M('M005', 'Sam Okada', '1st Kyu', 'Member', ago(300), 52);
  M('M006', 'Mika Torres', '3rd Kyu', 'Member', ago(290), 21, { aikikai: 'Sample 0201', yuk: 'Sample 0202' }); M('M007', 'Lena Fischer', '4th Kyu', 'Member', ago(150), 5); M('M008', 'Noor Haddad', '5th Kyu', 'Member', ago(180), 9); M('M009', 'Paulo Reis', '6th Kyu', 'Member', ago(185), ''); M('M010', 'Tom Becker', '2nd Kyu', 'Member', ago(260), 40);
  D.forEach((day) => db.schedule.push({ day, sensei: { Tuesday: 'Ren Mori', Thursday: 'Lea Costa', Saturday: 'Ren Mori' }[day] || 'No practice', from: '6:45pm', to: '8:15pm' }));
  db.settings.push({ name: 'Report email', value: 'dojo@example.com' });
  const need = { '6th Kyu': 15, '5th Kyu': 20, '4th Kyu': 25, '3rd Kyu': 40, '2nd Kyu': 80, '1st Kyu': 80, '1st Dan': 100, '2nd Dan': 200 };
  Keiko.GRADES.slice(1).forEach((rank) => db.needs.push({ rank, keiko: need[rank] ?? '', years: { '2nd Dan': 2, '3rd Dan': 3, '4th Dan': 4 }[rank] ?? '' }));
  db.guests.push({ id: 'Gdemo1', name: 'Nadia Karim', grade: '2nd Kyu', dojo: 'Cebu', aikikai: 'Sample 0001', yuk: '', other: '', by: 'Sam Okada' }, { id: 'Gdemo2', name: 'Oscar Lind', grade: '1st Dan', dojo: 'Stockholm, Sweden', aikikai: '', yuk: 'Sample 0102', other: '', by: 'Sam Okada' });
  db.gsensei.push({ id: 'Sdemo1', name: 'Haruto Kato', grade: '6th Dan', dojo: 'Kyoto, Japan', event: 'Year-end seminar', aikikai: '', yuk: '', other: '', by: 'Mika Torres' });
  // five months of confirmed Keiko
  const name = (id) => db.members.find((m) => m.id === id).name;
  for (let i = 150; i > 9; i--) {
    const d = ago(i), w = new Date(d + 'T00:00:00Z').getUTCDay(), t = { 2: 'M001', 4: 'M002', 6: 'M001' }[w]; if (!t) continue;
    const sensei = t === 'M001' ? 'Mori Sensei' : 'Costa Sensei'; db.keiko.push({ key: d, date: d, sids: t, sensei, status: 'Confirmed', by: name(t), at: d + ' 21:00:00', admin: 'No', decision: '' });
    const row = (pid, kind, count) => db.attendance.push({ key: d, date: d, pid, name: name(pid), kind, n: 1, count, status: 'Confirmed', sensei, how: 'Submitted', at: d + ' 21:00:00' });
    row(t, 'Sensei', 'Bonus'); ['M003', 'M004', 'M005', 'M006', 'M007', 'M008', 'M009', 'M010'].forEach((p, k) => { if ((i * 7 + k * 5) % 11 > (k % 3) + 2) row(p, 'Member', 'Fudoshin'); });
  }
  db.extra.push({ id: 'x1', pid: 'M006', name: 'Mika Torres', date: ago(17), where: 'Another dojo', dojo: 'Cebu', sensei: '', notes: '' });
  // the last days, sent through the same rules as the real app
  const run = (pid, op, data, day) => { const r = Keiko.run(db, { token: tok(pid), ops: [{ id: '1', op, data }] }, envFor(day)); return r; }, toks = {};
  const tok = (pid) => { if (!toks[pid]) { toks[pid] = 'demo-' + pid; db.sessions.push({ hash: Keiko.sha(toks[pid]), pid, used: today }); db.logins.push({ pid, salt: 's', hash: 'none', fresh: 'No', fails: 0, until: 0 }); } return toks[pid]; };
  db.members.forEach((m) => tok(m.id));
  const past = []; for (let i = 0; i < 9; i++) if ({ 2: 1, 4: 1, 6: 1 }[new Date(ago(i) + 'T00:00:00Z').getUTCDay()]) past.push(ago(i));
  const reg = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() === 4 ? 'M002' : 'M001'); let n = 0;
  const list = (pid, d, sensei, who, o) => run(pid, 'submit', { id: 'demo' + (++n), date: d, sensei, who, ...o }, d);
  const [a, b, c] = past[0] === today ? past.slice(1) : past;
  if (c) { list('M006', c, reg(c), ['M005', 'M008']); list('M005', c, reg(c), ['M006']); run(reg(c), 'confirm', { date: c, key: c, list: [{ id: 'M005' }, { id: 'M006' }, { id: 'M008' }] }, c); }
  if (b) { list('M006', b, reg(b), ['M005', 'M008', 'Gdemo1']); list('M005', b, reg(b), ['M006', 'M010']); list('M009', b, reg(b), []); }
  if (a) { list('M010', a, reg(a), ['M005']); list('M005', a, 'M004', ['M010']); }
  db.logins.find((l) => l.pid === 'M009').fresh = 'Yes'; // shows the first login
  return db;
  function envFor(d) { let k = 0; return { now: Date.now(), today: d, stamp: d + ' 21:15:00', pepper: 'demo', rnd: (l) => { let s = ''; while (s.length < l) s += Math.random().toString(36).slice(2) + (k++).toString(36); return s.slice(0, l); } }; }
}
