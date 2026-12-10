// Google Sheet links: delete is final, sync cannot bring a deleted sheet back. In-process, Google is faked: node tests/gsheet-delete.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
let slow = null;   // when set, Google answers only after this promise resolves
globalThis.fetch = async () => { if (slow) await slow; return { ok: true, status: 200, text: async () => 'Name,Phone\nRahul,9876543210\nPriya,9123456780\n', json: async () => ({}) }; };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const A = (m, p, b) => core.handle(m, p, b, db.users[0]), SYS = (m, p, b) => core.handle(m, p, b, { id: 'system', name: 'Auto-sync', role: 'super', businessId: '' });
  const b = (await A('POST', '/businesses', { name: 'Rarevo' })).body.business;
  const URL1 = 'https://docs.google.com/spreadsheets/d/TRACK1/edit#gid=5';
  const add = () => A('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: URL1, name: 'WhatsApp Sales Tracker', ws: 'Dec Leads' });
  const r1 = await add(); ok(r1.status === 200, 'sheet link added: ' + JSON.stringify(r1.body).slice(0, 120));
  const s1 = db.sources.find(x => x.id === r1.body.source.id), tab1 = s1.tab;
  ok((await add()).status === 409, 'same Google tab cannot be added twice');

  // sync running while the admin deletes it: the finished sync must not rebuild the tab
  let go; slow = new Promise(r => { go = r; });
  const pending = SYS('POST', `/sources/${s1.id}/sync`, {});
  ok((await A('DELETE', `/sources/${s1.id}`)).status === 200, 'admin deletes the sheet');
  go(); slow = null; await pending;
  ok(!db.sources.some(x => x.url === URL1), 'source stays deleted');
  ok(!db.sheets.some(x => x.id === tab1 || x.gsrc === s1.id || /Dec Leads/.test(x.name)), 'no tab rebuilt by an auto-sync that was already running');
  ok(!db.rows.some(r => r.sheetId === tab1), 'its rows are gone');

  // added into an existing normal tab: deleting that tab ends the connection too
  const normal = (await A('POST', '/sheets', { businessId: b.id, name: 'Leads', columns: [] })).body;
  const r2 = await A('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: URL1, name: 'Tracker', ws: 'Dec', into: normal.id });
  ok(r2.status === 200, 'connecting it again works (into a normal tab)');
  await A('DELETE', `/sheets/${normal.id}`);
  ok(!db.sources.some(x => x.url === URL1), 'deleting the normal tab removes the Google connection that fed it');
  await Promise.all(db.sources.map(x => SYS('POST', `/sources/${x.id}/sync`, {})));
  ok(!db.sheets.some(x => /Tracker/.test(x.name)), 'auto-sync does not create a new tab afterwards');

  // a disconnected link does not block connecting the same tab again
  const r3 = await add(); const s3 = db.sources.find(x => x.id === r3.body.source.id);
  await A('PUT', `/sources/${s3.id}`, { status: 'disconnected' });
  ok((await add()).status === 200, 'a disconnected link can be connected again');

  console.log(out.join('\n')); console.log(`gsheet-delete: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
