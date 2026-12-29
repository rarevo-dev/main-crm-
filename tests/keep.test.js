// Nothing is lost by itself: sheet text next to master columns, deleted rows, deleted commissions, backup files.  node tests/keep.test.js
const fs = require('fs'), os = require('os'), path = require('path');
const { createCore } = require('../public/js/core.js');
let ok = 0, bad = 0; const is = (n, c) => { if (c) ok++; else { bad++; console.log('  ✗ ' + n); } };
(async () => {
  const db = {}, c = createCore(db, {}); db.users.push({ id: 'a', name: 'Admin', username: 'admin', role: 'super', businessId: '' }, { id: 's', name: 'Staff', username: 's', role: 'staff', businessId: '' });
  const as = u => (m, p, b) => c.handle(m, p, b || {}, u), A = async (m, p, b) => { const r = await as(db.users[0])(m, p, b); if (r.status >= 400) throw new Error(m + ' ' + p + ': ' + JSON.stringify(r.body)); return r.body; };
  const biz = (await A('POST', '/businesses', { name: 'Biz' })).business; db.users[1].businessId = biz.id; const x = db.businesses.find(q => q.id === biz.id);
  const cat = x.masterCols.find(q => q.fx === 'category'); cat.options = ['Website', 'Bags']; cat.kw = { Website: 'web', Bags: 'bag' }; cat.auto = true;
  const S0 = await A('POST', '/sheets', { businessId: biz.id, name: 'Raw' }), sh = db.sheets.find(q => q.id === (S0.id || S0.sheet.id));
  sh.columns = [{ id: 'cc', name: 'Category', type: 'text' }, { id: 'cm', name: 'Comments', type: 'text' }, { id: 'cn', name: 'Name', type: 'text' }];
  sh.master = { on: true, raw: true, map: { cc: 'm:' + cat.id, cm: 'notes', cn: 'name' } };
  const mk = async (d, m) => { const r = await A('POST', '/rows', { sheetId: sh.id, name: 'L' }), R = db.rows.find(q => q.id === r.id); Object.assign(R.data, d); R.m = { ...R.m, [cat.id]: m }; R.name = d.cn || 'L'; R.notes = d.cm || ''; delete R.mAuto; return R; };
  // a status change never touches the Category typed in the sheet
  let r = await mk({ cc: 'some own words', cm: 'x', cn: 'N' }, ''); await A('PUT', '/rows/' + r.id, { status: 'Contacted' }); is('empty master value does not empty the sheet', r.data.cc === 'some own words');
  r = await mk({ cc: 'Web design', cm: 'x', cn: 'N' }, 'Bags'); await A('POST', '/rows/batch', { ids: [r.id], patch: { status: 'Interested' } }); is('different text stays', r.data.cc === 'Web design' && r.m[cat.id] === 'Bags');
  r = await mk({ cc: 'own', cm: 'wants web page', cn: 'N' }, ''); await A('PUT', '/rows/' + r.id, { status: 'Contacted' }); is('found category does not replace typed text', r.data.cc === 'own' && r.m[cat.id] === 'Website');
  r = await mk({ cc: '', cm: 'wants web page', cn: 'N' }, ''); await A('PUT', '/rows/' + r.id, { status: 'Contacted' }); is('found category fills an empty cell', r.data.cc === 'Website');
  await A('PUT', '/rows/' + r.id, { data: { cm: 'now a bag' } }); is('automatic value follows new words, in both places', r.m[cat.id] === 'Bags' && r.data.cc === 'Bags');
  // editing one cell leaves the other connected columns alone
  r = await mk({ cc: 'own', cm: 'x', cn: 'N' }, 'Bags'); await A('PUT', '/rows/' + r.id, { data: { cm: 'called' } }); is('comment edit keeps Category', r.m[cat.id] === 'Bags' && r.data.cc === 'own' && r.notes.includes('called'));
  // a person still can choose and clear
  await A('PUT', '/rows/' + r.id, { m: { [cat.id]: 'Website' } }); is('chosen value goes to the sheet', r.data.cc === 'Website');
  await A('PUT', '/rows/' + r.id, { m: { [cat.id]: '' } }); is('cleared by a person', r.data.cc === '');
  await A('PUT', '/rows/' + r.id, { data: { cc: 'Bags' } }); is('typed in the sheet goes to the master', r.m[cat.id] === 'Bags');
  // deleted rows: no time limit, no number limit, full log
  db.trash = []; for (let i = 0; i < 9000; i++) db.trash.push({ id: 't' + i, rid: 'x' + i, businessId: biz.id, sheetId: sh.id, at: 1000 + i, by: 'Admin', row: { id: 'x' + i, sheetId: sh.id, businessId: biz.id, name: 'Old ' + i, phone: '9' + i, status: 'New', data: {}, log: [] } });
  const del = await mk({ cn: 'Del' }, ''); del.log = Array.from({ length: 9 }, () => ({ t: 1, by: 'q', text: 'z' })); await A('DELETE', '/rows/' + del.id);
  is('old deleted rows stay', db.trash.length === 9001); is('its log stays whole', db.trash[0].row.log.length === 9);
  let T = await A('GET', `/businesses/${biz.id}/trash`); is('total', T.total === 9001 && T.items.length === 2000);
  T = await A('GET', `/businesses/${biz.id}/trash?q=old 8999`); is('search finds an old one', T.found === 1 && T.items[0].name === 'Old 8999');
  T = await A('GET', `/businesses/${biz.id}/trash?by=Admin&n=200&off=200`); is('filter and pages', T.items.length === 200 && T.found === 9001 && T.items[0].id !== 't0' && T.facets.by[0][1] === 9001);
  T = await A('GET', `/businesses/${biz.id}/trash?by=nobody`); is('filter without a match', T.found === 0 && T.total === 9001);
  db.trash.push({ id: 'n1', rid: 'n1', businessId: biz.id, sheetId: 'gone', at: 5, by: 'Q', row: { id: 'n1', sheetId: 'gone', businessId: biz.id, name: 'Lost', phone: '9123456780', data: {}, log: [] } }, { id: 'n2', rid: 'n2', businessId: biz.id, sheetId: 'gone', at: 4, by: 'Q', row: { id: 'n2', sheetId: 'gone', businessId: biz.id, name: 'Lost', phone: '919123456780', data: {}, log: [] } });
  T = await A('GET', `/businesses/${biz.id}/trash?only=new&sheet=-`); is('numbers not in the CRM, each once', T.found === 1 && T.items[0].id === 'n1'); db.trash.splice(-2);
  db.trash.push({ id: 'sp', rid: 'sp', businessId: biz.id, sheetId: sh.id, at: 3, by: 'Q', row: { id: 'sp', sheetId: sh.id, businessId: biz.id, name: 'Sp', phone: '99636 34738', data: {}, log: [] } }); for (const q of ['9963634738', '+91 99636-34738', '99636 34738']) { T = await A('GET', `/businesses/${biz.id}/trash?q=${encodeURIComponent(q)}`); is('number with a space is found: ' + q, T.found === 1); } db.trash.pop();
  await A('POST', '/trash/restore', { ids: ['t5'] }); is('restore an old one', db.rows.some(q => q.id === 'x5') && db.trash.length === 9000);
  // commissions
  const l = await A('POST', '/rows', { sheetId: sh.id, name: 'Client', phone: '9876543210' }), cv = await A('POST', '/convs', { rid: l.id, value: 10000, by: 's' }), id = cv.comm.id;
  is('only the admin deletes', (await as(db.users[1])('POST', '/comms/delete', { ids: [id] })).status === 403 && db.comms.length === 1);
  await A('POST', '/comms/delete', { ids: [id] }); is('commission gone', !db.comms.length && db.commTrash.length === 1); is('client and lead stay', db.convs.length === 1 && db.rows.some(q => q.id === l.id && q.status === 'Won'));
  is('kept in the history', db.hist.some(h => h.rid === l.id && h.k === 'c:Commission' && h.n === 'Deleted')); is('list is for admins', (await as(db.users[1])('GET', `/businesses/${biz.id}/commtrash`)).status === 403);
  let L = (await A('GET', `/businesses/${biz.id}/commtrash`)).items; is('listed', L.length === 1 && L[0].name === 'Client' && L[0].by === 'Admin');
  const R2 = await A('POST', '/commtrash/restore', { ids: [L[0].id] }); is('restored', db.comms.length === 1 && !db.commTrash.length && R2.comms[0].total === cv.comm.total);
  await A('POST', '/comms/delete', { ids: [id] }); await A('POST', `/convs/${cv.conv.id}/reverse`, { reason: 'x' }); await A('POST', '/commtrash/restore', { ids: [db.commTrash[0].id] }); is('restored after a reversal = reversed', db.comms[0].status === 'Reversed');
  await A('POST', '/comms/delete', { ids: [id] }); await A('POST', '/commtrash/purge', { ids: [db.commTrash[0].id] }); is('deleted forever', !db.commTrash.length && !db.comms.length);
  // backup files
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crmbk-')), bd = path.join(tmp, 'backups'), dd = path.join(tmp, 'data'); fs.mkdirSync(bd); fs.mkdirSync(dd);
  const put = (d, f, age, o) => { const p = path.join(d, f); fs.writeFileSync(p, JSON.stringify(o || { rows: [{ sheetId: 's' }], sheets: [{ id: 's', name: 'One' }] })); fs.utimesSync(p, Date.now() / 1000 - age, Date.now() / 1000 - age); };
  put(dd, 'db.json', 0); put(dd, 'server-info.json', 0); put(dd, 'db.before-x.json', 900); for (let i = 1; i <= 5; i++) put(bd, `db-2026-12-0${i}.json`, (6 - i) * 100); fs.writeFileSync(path.join(bd, 'auto-update.log'), 'x');
  const B = require('../server/backups.js')({ dir: bd, dataDir: dd }); let F = await B.list(); const no = async (p, m) => { try { await p(); is(m, false); } catch (e) { is(m, e.status >= 400); } };
  is('lists only backups', F.files.length === 6 && !F.files.some(f => f.name === 'db.json' || f.name === 'server-info.json')); is('newest 3 kept', F.files.filter(f => f.keep).map(f => f.name).join() === 'db-2026-12-05.json,db-2026-12-04.json,db-2026-12-03.json');
  const I = await B.info('backups/db-2026-12-01.json'); is('details', I.rows === 1 && I.sheets[0].name === 'One' && I.sheets[0].rows === 1);
  for (const n of ['data/db.json', 'backups/../data/db.json', 'backups/auto-update.log', '../../x']) { await no(() => B.del([n]), 'cannot delete ' + n); await no(() => B.info(n), 'cannot open ' + n); }
  await no(() => B.del(['backups/db-2026-12-05.json', 'backups/db-2026-12-01.json']), 'newest is protected'); is('nothing deleted then', (await B.list()).files.length === 6);
  F = await B.del(['backups/db-2026-12-01.json', 'data/db.before-x.json']); is('deleted', F.deleted.length === 2 && F.files.length === 4 && fs.existsSync(path.join(dd, 'db.json')));
  const c2 = createCore({}, { backups: B }); is('main admin only', (await c2.handle('GET', '/backup/files', {}, { id: 'o', role: 'owner', businessId: 'q' })).status === 403);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`keep: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('Error', e); process.exit(1); });
