// Google Sheets extension (Apps Script push) tests, in-process on throw-away data: node tests/push.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => (m, p, b) => core.handle(m, p, b, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Varrun Bags' })).body.business;
  const sh = (await A('POST', '/sheets', { businessId: b.id, name: 'Leads', columns: [{ name: 'City', type: 'text' }] })).body;
  const owner = (await A('POST', '/users', { name: 'Ravi', role: 'owner', businessId: b.id })).body, mgr = (await A('POST', '/users', { name: 'Maya', role: 'manager', businessId: b.id })).body;
  const O = as(db.users.find(u => u.id === owner.id)), M = as(db.users.find(u => u.id === mgr.id));
  ok((await M('POST', `/businesses/${b.id}/pushkey`, {})).status === 403, 'only the business admin gets the extension key');
  const key = (await O('POST', `/businesses/${b.id}/pushkey`, {})).body.key; ok(/^pk_/.test(key), 'key issued');
  const push = body => { try { return { s: 200, j: core.pushHook(key, body) }; } catch (e) { return { s: e.status, j: { error: e.message } }; } };
  let e; try { core.pushHook('pk_wrong', { ssId: 'x', tabs: [{}] }); } catch (x) { e = x; } ok(e && e.status === 401, 'wrong key refused');
  const H = ['Client', 'WhatsApp No', 'City', 'CRM ID'];
  // first push: full tab, two tabs in one file
  let r = push({ ssId: 'SS1', ssName: 'Website leads', url: 'https://docs.google.com/spreadsheets/d/SS1/edit', tabs: [
    { gid: '0', name: 'Form', full: true, heads: H, rows: [['Rahul', '9876543210', 'Hyderabad', 'a1'], ['Priya', '9123456780', 'Pune', 'a2']] },
    { gid: '55', name: 'Walk-ins', full: true, heads: ['Name', 'Phone', 'CRM ID'], rows: [['Ravi', '9000000001', 'b1']] }] });
  ok(r.s === 200 && r.j.tabs.length === 2, 'push accepted');
  const src1 = db.sources.find(s => s.ssId === 'SS1' && s.gid === '0'), src2 = db.sources.find(s => s.gid === '55');
  ok(src1 && src2 && src1.ws === 'Form' && src2.ws === 'Walk-ins', 'each tab becomes its own source');
  ok(!src1.heads.includes('CRM ID') && src1.rows[0].rid === 'a1', 'CRM ID column is the row id, not data');
  const tab = db.sheets.find(x => x.id === src1.tab), tab2 = db.sheets.find(x => x.id === src2.tab);
  ok(tab && tab2 && tab.name === 'Website leads – Form' && tab2.name === 'Website leads – Walk-ins', 'each Google tab becomes its own sheet tab with a proper name');
  ok(tab.columns.map(c => c.name).join() === 'Client,WhatsApp No,City' && tab.master.on === false, 'sheet tab keeps the Google columns and is not in the master sheet yet');
  const tr = () => db.rows.filter(x => x.sheetId === tab.id);
  ok(tr().length === 2 && tr().every(x => !x.name), 'rows are in the sheet tab, master fields empty until connected');
  ok(r.j.tabs[0].waiting === 2, 'push reports rows waiting for the connection');
  const C = n => tab.columns.find(c => c.name === n).id;
  ok((await O('PUT', `/sheets/${tab.id}/master`, { map: { [C('Client')]: 'name', [C('WhatsApp No')]: 'phone' }, confirm: true })).status === 200, 'sheet connected to the master sheet');
  ok(tr().every(x => x.name && x.phone), 'connected: master fields filled');
  r = push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', heads: H, rows: [['Rahul Kumar', '9876543210', 'Hyderabad', 'a1'], ['Neha', '9555555555', 'Delhi', 'a3']] }] });
  ok(r.j.tabs[0].added === 1 && r.j.tabs[0].updated === 1, 'edit updates the row, new row adds a row instantly: ' + JSON.stringify(r.j));
  const rahul = tr().find(x => x.src.rid === 'g:a1');
  ok(rahul.name === 'Rahul Kumar' && tr().length === 3, 'master fields follow the Google edit');
  await O('PUT', '/rows/' + rahul.id, { status: 'Won' });
  push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', heads: H, rows: [['Rahul Kumar', '9876543210', 'Secunderabad', 'a1']] }] });
  ok(rahul.status === 'Won' && rahul.data[C('City')] === 'Secunderabad', 'CRM status kept, sheet column updated');
  push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', heads: H, rows: [['Rahul Kumar', '9876543210', 'Secunderabad', 'a1']] }] });
  ok(tr().length === 3, 'repeat push does not duplicate');
  push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', heads: H, rows: [], deleted: ['a2'] }] });
  ok(tr().find(x => x.src.rid === 'g:a2').src.gone, 'deleted Google row: kept in the CRM and marked');
  r = push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', heads: [...H.slice(0, 3), 'Budget', 'CRM ID'], rows: [['Rahul Kumar', '9876543210', 'Secunderabad', '10k', 'a1']] }] });
  ok(r.j.tabs[0].needFull, 'heading change asks the script for a full send');
  push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', full: true, heads: [...H.slice(0, 3), 'Budget', 'CRM ID'], rows: [['Rahul Kumar', '9876543210', 'Secunderabad', '10k', 'a1'], ['Neha', '9555555555', 'Delhi', '', 'a3'], ['New Guy', '9666666666', 'Goa', '', 'a4']] }] });
  ok(tab.columns.some(c => c.name === 'Budget') && tr().find(x => x.src.rid === 'g:a4').name === 'New Guy', 'new Google column is added to the sheet tab; connected columns keep flowing');
  // paused source ignores pushes
  await O('PUT', `/sources/${src2.id}`, { status: 'paused' });
  r = push({ ssId: 'SS1', tabs: [{ gid: '55', name: 'Walk-ins', full: true, heads: ['Name', 'Phone', 'CRM ID'], rows: [['Ravi', '9000000001', 'b1'], ['X', '9000000002', 'b2']] }] });
  ok(r.j.tabs[0].paused && db.rows.filter(x => x.sheetId === tab2.id).length === 1, 'paused tab ignores pushes');
  // undo of a deletion by the person who deleted (sheet undo)
  const row0 = db.rows[0]; await M('POST', '/rows/batch', { ids: [row0.id], action: 'delete' }).catch(() => {});
  await O('POST', '/rows/batch', { ids: [row0.id], action: 'delete' });
  const rs = await O('POST', '/trash/restore', { rowIds: [row0.id] }); ok(rs.status === 200 && rs.body.rows.length === 1, 'deleted row restored by row id (undo)');
  // "Connect a Google Sheet" by link: new tab (default) or into an existing tab
  global.fetch = async () => ({ ok: true, status: 200, text: async () => 'Client,Mobile\nKiran,9876500001\nMeena,9876500002\n' });
  const nTabs = db.sheets.length;
  const g1 = await O('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/AAA/edit#gid=0', name: 'Leads link', ws: 'Form' });
  ok(g1.status === 200 && db.sheets.length === nTabs + 1 && db.sheets.find(x => x.id === g1.body.source.tab).name === 'Leads link – Form', 'by default a Google link becomes a new tab');
  const into = await O('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/BBB/edit#gid=0', name: 'x', into: sh.id });
  ok(into.status === 200 && db.sheets.length === nTabs + 1 && into.body.source.tab === sh.id, 'choosing an existing tab adds into it (no new tab)');
  const shx = db.sheets.find(x => x.id === sh.id);
  ok(shx.columns.some(c => c.name === 'Mobile') && db.rows.filter(r => r.sheetId === sh.id && r.src && r.src.c === into.body.source.id).length === 2, 'Google rows and missing columns are added into that tab');
  ok((await O('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/CCC/edit#gid=0', into: 'nope' })).status === 400, 'unknown tab refused');
  // deleted in the CRM = gone for good: the extension / auto-sync cannot bring it back
  ok((await M('DELETE', `/sources/${src1.id}`)).status === 403, 'manager cannot delete a connected sheet');
  const d1 = await O('DELETE', `/sources/${src1.id}`);
  ok(d1.status === 200 && !db.sources.find(x => x.id === src1.id) && !db.sheets.find(x => x.id === tab.id) && !db.rows.some(x => x.sheetId === tab.id || (x.src && x.src.c === src1.id)), 'delete removes the source, its tab and its rows');
  r = push({ ssId: 'SS1', tabs: [{ gid: '0', name: 'Form', full: true, heads: H, rows: [['Rahul', '9876543210', 'Hyderabad', 'a1']] }] });
  ok(r.j.tabs[0].removed && !db.sources.some(x => x.ssId === 'SS1' && x.gid === '0'), 'push after delete does not recreate it');
  const t2 = db.sheets.find(x => x.id === src2.tab); await O('DELETE', `/sheets/${t2.id}`);
  ok(!db.sources.find(x => x.id === src2.id), 'deleting the sheet tab also deletes its connected Google Sheet');
  ok(!db.rows.some(x => x.sheetId === t2.id) && !JSON.stringify(db.trash || []).includes(t2.id), 'Google Sheet tab rows are deleted for good, not kept in Deleted rows');
  r = push({ ssId: 'SS1', tabs: [{ gid: '55', name: 'Walk-ins', full: true, heads: ['Name', 'Phone', 'CRM ID'], rows: [['Ravi', '9000000001', 'b1']] }] });
  ok(r.j.tabs[0].removed, 'deleted tab stays deleted');
  // a sheet added by link and later pushed by the extension is one connection, not two; adding it twice is refused
  const viaUrl = { id: 'srcU', bid: b.id, name: 'Tracker', ws: 'Dec', type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/SS9/edit#gid=7', status: 'connected', created: 1, by: 'Ravi', idCol: -1, map: {}, extra: {}, merge: [], hist: [], rows: [], heads: [] };
  db.sources.unshift(viaUrl);
  r = push({ ssId: 'SS9', tabs: [{ gid: '7', name: 'Dec', full: true, heads: ['Name', 'Phone', 'CRM ID'], rows: [['Z', '9000000009', 'z1']] }] });
  ok(r.j.tabs[0].source === 'srcU' && db.sources.filter(x => x.ssId === 'SS9' || (x.url || '').includes('SS9')).length === 1, 'extension push reuses the sheet added by link (no "(2)" copy)');
  const again = await O('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/SS9/edit#gid=7' });
  ok(again.status === 409, 'adding the same Google tab twice is refused');
  console.log(out.join('\n')); console.log(`push: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
