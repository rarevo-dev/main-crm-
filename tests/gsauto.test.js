// Google Sheet link auto-update: per-link interval, new rows added, changed rows updated, master sheet follows. node tests/gsauto.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
let CSV = 'Name,Mobile,City\nKiran,9876500001,Pune\nMeena,9876500002,Delhi\n';
global.fetch = async () => ({ ok: true, status: 200, text: async () => CSV });
(async () => {
  const db = {}; const core = createCore(db, { syncMin: 30 });
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business;
  const mk = async (name, role) => { const id = (await A('POST', '/users', { name, role, businessId: b.id })).body.id; return db.users.find(u => u.id === id); };
  const owner = await mk('Owner', 'owner'), mgr = await mk('Manager', 'manager'); const O = as(owner), M = as(mgr);
  const r0 = await O('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/abc123/edit#gid=0', name: 'Leads GS' });
  ok(r0.status === 200, 'admin connects a Google Sheet link ' + r0.status + ' ' + JSON.stringify(r0.body).slice(0, 120));
  const so = db.sources.find(x => x.bid === b.id && x.type === 'gsheet'); const tab = () => db.sheets.find(x => x.id === so.tab);
  const tabRows = () => db.rows.filter(r => r.sheetId === so.tab);
  ok(tab() && tabRows().length === 2, 'link is copied into its own sheet tab (2 rows)');
  // interval
  const pub = async () => ((await O('GET', `/businesses/${b.id}/sources`)).body.sources || []).find(x => x.id === so.id);
  ok((await pub()).every === null && (await pub()).nextSync === so.lastSync + 30 * 60000, 'default interval follows the server setting (30 min)');
  ok((await O('PUT', '/sources/' + so.id, { every: 10 })).status === 200 && so.every === 10, 'admin sets auto-update every 10 min');
  ok((await pub()).nextSync === so.lastSync + 10 * 60000, 'next check is 10 min after the last one');
  ok((await O('PUT', '/sources/' + so.id, { every: 7 })).status === 400, 'only the offered intervals are accepted');
  ok((await M('PUT', '/sources/' + so.id, { every: 30 })).status === 403 && so.every === 10, 'a manager cannot change the interval');
  ok((await O('PUT', '/sources/' + so.id, { every: 0 })).status === 200 && (await pub()).nextSync === null, 'Off = no automatic checks');
  await O('PUT', '/sources/' + so.id, { every: 30 });
  // connect the tab to the master sheet: Name → name, Mobile → phone
  const sh = tab(), cName = sh.columns.find(c => c.name === 'Name').id, cMob = sh.columns.find(c => c.name === 'Mobile').id;
  const con = await O('PUT', `/sheets/${sh.id}/master`, { on: true, confirm: true, map: { [cName]: 'name', [cMob]: 'phone' } });
  ok(con.status === 200, 'tab connected to the master sheet ' + con.status + ' ' + JSON.stringify(con.body).slice(0, 140));
  const byName = n => tabRows().find(r => r.name === n);
  ok(byName('Kiran') && byName('Kiran').phone === '9876500001', 'master fields filled from the tab (name, phone)');
  // Google Sheet changes: one row edited, one new row
  CSV = 'Name,Mobile,City\nKiran,9876500099,Pune\nMeena,9876500002,Delhi\nRavi,9876500003,Mumbai\n';
  const sy = await A('POST', `/sources/${so.id}/sync`, {});
  ok(sy.status === 200, 'auto-sync runs ' + sy.status);
  ok(tabRows().length === 3, 'new Google Sheet row is added to the tab');
  ok(byName('Ravi') && byName('Ravi').phone === '9876500003', 'new row reaches the master sheet with its phone');
  ok(byName('Kiran').phone === '9876500099', 'changed Google Sheet row updates the master sheet');
  ok(byName('Kiran').data[sh.columns.find(c => c.name === 'City').id] === 'Pune', 'other columns kept');
  const again = await A('POST', `/sources/${so.id}/sync`, {});
  ok(again.status === 200 && tabRows().length === 3, 'syncing again adds no duplicates');
  console.log(out.join('\n')); console.log(`gsheet auto-update: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
