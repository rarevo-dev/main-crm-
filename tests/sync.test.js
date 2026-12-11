// sheet ↔ master ↔ record panel two-way sync + signed-in devices:  node tests/sync.test.js
const path = require('path'), crypto = require('crypto');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const hash = (pw, salt = crypto.randomBytes(8).toString('hex')) => salt + ':' + crypto.scryptSync(String(pw), salt, 64).toString('hex');
  const check = (pw, st) => { const [s, h] = st.split(':'); return crypto.scryptSync(String(pw), s, 64).toString('hex') === h; };
  const db = {}; const core = createCore(db, { hash, check, newSid: () => crypto.randomBytes(16).toString('hex'), sidKey: r => crypto.createHash('sha256').update(r).digest('hex') });
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '', password: hash('admin123') });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business;
  const ob = (await A('POST', '/users', { name: 'Ravi', role: 'owner', businessId: b.id, password: 'ravipass123' })).body, owner = ob.user || ob;
  const O = as(db.users.find(u => u.id === owner.id));
  const heads = ['Date', 'WhatsApp Number', 'Customer Name', 'Status', 'Sale Amount', 'Follow up', 'Notes'];
  const im = await O('POST', `/businesses/${b.id}/import-sheet`, { name: 'WhatsApp Sales Tracker', heads, rows: [['26 Sept 2026', '85859 95197', '~Jannat', 'New', '', '', 'call by 2pm']] });
  if (im.status !== 200) { console.log(im); process.exit(1); }
  const sh = im.body.sheet, C = n => sh.columns.find(c => c.name === n).id;
  await O('PUT', `/sheets/${sh.id}/master`, { map: { [C('WhatsApp Number')]: 'phone', [C('Customer Name')]: 'name', [C('Status')]: 'status', [C('Sale Amount')]: 'price', [C('Follow up')]: 'followUp', [C('Notes')]: 'notes' }, confirm: true });
  const r = db.rows.find(x => x.sheetId === sh.id);
  ok(r.name === '~Jannat' && r.phone === '85859 95197', 'connected sheet row is in the master sheet');
  // sheet → master
  await O('PUT', '/rows/' + r.id, { data: { [C('Customer Name')]: 'Jannat K' } }); ok(r.name === 'Jannat K', 'sheet edit → master');
  ok(r.data[C('Customer Name')] === 'Jannat K', 'typed sheet text kept as typed');
  // connected sheet shows the master working columns it does not already feed
  const shx = db.sheets.find(x => x.id === sh.id);
  ok(['owner', 'source', 'priority'].every(k => !shx.hidden.includes(k)) && shx.mShown, 'POC / Source / Priority shown in the connected sheet: ' + JSON.stringify(shx.hidden));
  // Edited column data: who created, who last edited
  ok(r.cBy && r.eBy === 'Ravi' && r.eAt, 'last editor recorded: ' + JSON.stringify([r.cBy, r.eBy]));
  const eAt0 = r.eAt; await O('PUT', '/rows/' + r.id, { h: 40 }); ok(r.eAt === eAt0, 'row height change is not counted as an edit');
  // master / record panel → sheet
  await O('PUT', '/rows/' + r.id, { status: 'Contacted', notes: 'Didn\'t pick up' });
  ok(r.data[C('Status')] === 'Contacted' && r.data[C('Notes')] === 'Didn\'t pick up', 'master edit → sheet: ' + JSON.stringify(r.data));
  // follow-up from the record panel → sheet; completing it clears the sheet cell
  const at = Date.now() + 864e5; const fu = await O('POST', '/fus', { rid: r.id, at });
  ok(r.data[C('Follow up')] && r.data[C('Follow up')] !== '', 'follow-up scheduled → sheet column');
  const f = db.fus.find(x => x.rid === r.id && x.status === 'pending'); if (f) await O('POST', `/fus/${f.id}/complete`, {});
  ok(fu.status === 200 && r.data[C('Follow up')] === '', 'follow-up completed → sheet column cleared');
  // conversion (Mark converted / deal value) → sheet status + sale amount
  const cv = await O('POST', '/convs', { rid: r.id, value: 4500 });
  ok(cv.status === 200, 'conversion recorded ' + JSON.stringify(cv.body).slice(0, 200));
  ok(String(r.data[C('Sale Amount')]) === '4500' && r.data[C('Status')] === 'Won', 'conversion → sheet: ' + JSON.stringify([r.data[C('Sale Amount')], r.data[C('Status')]]));

  // ---- assign a whole sheet ----
  const sb = (await A('POST', '/users', { name: 'Kittu', role: 'staff', businessId: b.id, password: 'kittupass123' })).body, kit = sb.user || sb;
  for (let i = 0; i < 3; i++) await O('POST', '/rows', { sheetId: sh.id, data: { [C('Customer Name')]: 'X' + i } });
  const all = db.rows.filter(x => x.sheetId === sh.id).length;
  const as1 = await O('POST', `/sheets/${sh.id}/assign`, { owner: kit.id, newRows: true });
  ok(as1.status === 200 && db.rows.filter(x => x.sheetId === sh.id).every(x => x.owner === kit.id) && as1.body.changed >= 1, 'whole sheet assigned: ' + JSON.stringify([as1.status, as1.body.changed, all]));
  const nr2 = (await O('POST', '/rows', { sheetId: sh.id, data: { [C('Customer Name')]: 'Later' } })).body;
  ok(!nr2.owner, 'new rows stay unassigned (no auto-assign) until a manager or admin assigns them');
  ok((await O('POST', `/sheets/${sh.id}/assign`, { owner: 'no_such_user' })).status === 400, 'cannot assign to someone outside the business');
  const ks = as(db.users.find(x => x.id === kit.id)); ok((await ks('POST', `/sheets/${sh.id}/assign`, { owner: kit.id })).status === 403, 'team member cannot assign a whole sheet');

  // ---- devices ----
  const login = () => core.auth({ method: 'POST', path: '/login', body: { login: 'admin', password: 'admin123' }, ip: '1.2.3.4', ua: 'Mozilla/5.0 (iPhone) Safari/1' });
  const l1 = await login(), l2 = await login(); const sid1 = /sid=([^;]+)/.exec(l1.cookie)[1], sid2 = /sid=([^;]+)/.exec(l2.cookie)[1];
  const me1 = await core.auth({ method: 'GET', path: '/me/sessions', sid: sid1 });
  ok(me1.status === 200 && me1.body.sessions.length === 2 && me1.body.current, 'own devices listed with current marked');
  const dv = await A('GET', '/devices'); const ad = dv.body.users.find(x => x.uid === 'u_admin');
  ok(dv.status === 200 && ad.count === 2, 'system admin sees device count per login');
  const other = me1.body.sessions.find(s => s.id !== me1.body.current);
  ok((await O('GET', '/devices')).body.users.every(x => x.uid !== 'u_admin'), 'business admin does not see system admin devices');
  ok((await O('POST', `/users/u_admin/sessions/${other.id}/revoke`)).status === 403, 'business admin cannot remove system admin device');
  const rm = await A('POST', `/users/u_admin/sessions/${other.id}/revoke`);
  ok(rm.status === 200 && rm.body.sessions.length === 1, 'one device removed');
  ok((await core.auth({ method: 'GET', path: '/me', sid: sid2 })).status === 401 || (await core.auth({ method: 'GET', path: '/me', sid: sid1 })).status === 401, 'removed device is signed out');
  ok((await core.auth({ method: 'GET', path: '/me', sid: me1.body.current === other.id ? sid2 : sid1 })).status === 200, 'other device still signed in');

  console.log(`sync: ${pass} passed, ${fail} failed`); out.forEach(x => console.log(x)); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
