// v10 sheet tabs → master sheet connection tests (in-process): node tests/master.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business;
  const owner = (await A('POST', '/users', { name: 'Ravi', role: 'owner', businessId: b.id })).body, staff = (await A('POST', '/users', { name: 'Sudhakar Reddy', role: 'staff', businessId: b.id })).body;
  const O = as(db.users.find(u => u.id === owner.id)), S = as(db.users.find(u => u.id === staff.id));
  const heads = ['Date', 'Number', 'Name', 'Business Name', 'Type', 'Assignee', 'Comment'];
  const rows = [['2026-10-08', '863 924 8394', 'Arja Vara Prasad', '', 'Website', 'Sudhakar Reddy', 'asked to call back'], ['Date', 'Number', 'Name', 'Business Name', 'Type', 'Assignee', 'Comment'], ['2026-10-15', '98499 28274', 'Naveen Reddy', '', 'Both', 'Sudhakar Reddy', 'Intrested'], ['', '', '', '', '', '', '']];
  const im = await O('POST', `/businesses/${b.id}/import-sheet`, { name: 'Client Leads - Oct', file: 'Client Leads - Oct.xlsx', ws: 'Potential leads', heads, rows });
  ok(im.status === 200 && im.body.added === 2, 'file imported as its own sheet (header repeat + empty row skipped)');
  const sh = im.body.sheet;
  ok(sh.columns.map(c => c.name).join() === heads.join() && sh.hidden.includes('name') && sh.master.on === false, 'sheet keeps the original column names, built-in columns hidden, not in master');
  const r0 = db.rows.find(r => r.sheetId === sh.id); ok(r0.name === '' && r0.data[sh.columns[2].id] === 'Arja Vara Prasad', 'values stay in the sheet columns');
  ok((await S('PUT', `/sheets/${sh.id}/master`, { map: {} })).status === 403, 'team member cannot connect sheets');
  const C = id => sh.columns.find(c => c.name === id).id;
  ok((await O('PUT', `/sheets/${sh.id}/master`, { map: { [C('Name')]: 'name', [C('Business Name')]: 'name' }, confirm: true })).status === 400, 'two columns into one master field refused');
  const cf = await O('PUT', `/sheets/${sh.id}/master`, { map: { [C('Date')]: 'added', [C('Number')]: 'phone', [C('Name')]: 'name', [C('Type')]: 'source', [C('Assignee')]: 'owner', [C('Comment')]: 'notes' }, confirm: true });
  ok(cf.status === 200 && cf.body.sheet.master.on && cf.body.sheet.master.conf.by === 'Ravi', 'connected and confirmed');
  const r1 = db.rows.find(r => r.sheetId === sh.id);
  ok(r1.name === 'Arja Vara Prasad' && r1.phone === '863 924 8394' && r1.source === 'Website' && r1.notes === 'asked to call back' && r1.owner === staff.id && new Date(r1.added).getDate() === 8, 'master fields filled from the connected columns: ' + JSON.stringify([r1.name, r1.phone, r1.source, r1.owner, r1.added]));
  // editing the sheet column updates the master field; editing the master field updates the sheet column
  await O('PUT', '/rows/' + r1.id, { data: { [C('Name')]: 'Arja V. Prasad' } }); ok(r1.name === 'Arja V. Prasad', 'sheet edit flows to the master sheet');
  await O('PUT', '/rows/' + r1.id, { phone: '9999999999' }); ok(r1.data[C('Number')] === '9999999999', 'master edit flows back into the sheet column');
  // a new row in a connected sheet is mapped straight away
  const nr = (await O('POST', '/rows', { sheetId: sh.id, data: { [C('Name')]: 'New One', [C('Number')]: '9000000009' } })).body; ok(nr.name === 'New One' && nr.phone === '9000000009', 'new rows in a connected sheet are mapped');
  // change mapping later
  await O('PUT', `/sheets/${sh.id}/master`, { map: { [C('Number')]: 'phone', [C('Business Name')]: 'name', [C('Comment')]: 'notes' }, confirm: true });
  ok(db.rows.find(r => r.id === r1.id).name === '', 'changing the connections re-applies them (Business Name now feeds Name)');
  // disconnect
  ok((await O('PUT', `/sheets/${sh.id}/master`, { on: false })).body.sheet.master.on === false, 'disconnect from master');
  // whatsapp-style sheet (built-in columns) connects with one confirm
  const ws = (await A('POST', '/sheets', { businessId: b.id, name: 'WA' })).body; db.sheets.find(x => x.id === ws.id).master = { on: false, raw: false, map: {} };
  ok((await O('PUT', `/sheets/${ws.id}/master`, { confirm: true })).body.sheet.master.on === true, 'built-in sheet connects with one confirm');
  // master columns: added once to the master sheet, connectable from any sheet
  ok((await S('PUT', `/businesses/${b.id}/master-cols`, { cols: [{ name: 'Business' }] })).status === 403, 'only the admin adds master columns');
  ok((await O('PUT', `/businesses/${b.id}/master-cols`, { cols: [{ name: 'Phone' }] })).status === 400, 'cannot add a master column that already exists');
  const mc = (await O('PUT', `/businesses/${b.id}/master-cols`, { cols: [{ name: 'Business', type: 'text' }] })).body.masterCols[0];
  await O('PUT', `/sheets/${sh.id}/master`, { map: { [C('Number')]: 'phone', [C('Name')]: 'name', [C('Business Name')]: 'm:' + mc.id }, confirm: true });
  const r3 = db.rows.find(r => r.sheetId === sh.id && r.data[C('Name')] === 'Arja V. Prasad'); await O('PUT', '/rows/' + r3.id, { data: { [C('Business Name')]: 'Arja Events' } });
  ok(r3.m && r3.m[mc.id] === 'Arja Events', 'sheet column flows into the master column');
  await O('PUT', '/rows/' + r3.id, { m: { [mc.id]: 'Arja Events Pvt' } }); ok(r3.data[C('Business Name')] === 'Arja Events Pvt', 'master column edit flows back to the sheet');
  await O('PUT', `/businesses/${b.id}/master-cols`, { cols: [] }); ok(!Object.values(db.sheets.find(x => x.id === sh.id).master.map).includes('m:' + mc.id), 'deleting a master column removes its connections');
  // older staged upload → its own sheet tab
  const st = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'Old.xlsx', ws: 'Sheet1', heads: ['Name', 'Mobile'], rows: [['A', '1'], ['B', '2']] })).body.source;
  const ts = await O('POST', `/sources/${st.id}/to-sheet`);
  ok(ts.status === 200 && ts.body.sheet.name === 'Old – Sheet1' && ts.body.added === 2 && ts.body.sheet.master.on === false && !db.sources.some(x => x.id === st.id), 'older staged upload becomes a sheet tab (not connected) and the staged copy is removed');
  // every sheet can be deleted, even the last; rows go to Deleted rows
  for (const x of db.sheets.filter(x => x.businessId === b.id)) ok((await O('DELETE', '/sheets/' + x.id)).status === 200, 'sheet deleted: ' + x.name);
  ok(!db.sheets.some(x => x.businessId === b.id) && !db.rows.some(r => r.businessId === b.id) && db.trash.some(t => t.businessId === b.id), 'all sheets deleted → master sheet empty, rows in Deleted rows');
  ok((await O('POST', `/sheets`, { businessId: b.id, name: 'Fresh' })).status === 200, 'a new sheet can be made afterwards');
  console.log(out.join('\n')); console.log(`master: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
