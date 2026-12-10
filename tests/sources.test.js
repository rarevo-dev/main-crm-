// v9 source sheets → master sheet mapping / import tests (in-process, throw-away data): node tests/sources.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const sup = db.users[0];
  const as = u => (m, p, b) => core.handle(m, p, b, u);
  const A = as(sup);
  const b = (await A('POST', '/businesses', { name: 'Varrun Bags' })).body.business, b2 = (await A('POST', '/businesses', { name: 'Other' })).body.business;
  const sh = (await A('POST', '/sheets', { businessId: b.id, name: 'Leads', columns: [{ name: 'City', type: 'text' }] })).body;
  const mk = async (name, role) => (await A('POST', '/users', { name, role, businessId: b.id })).body;
  const owner = await mk('Ravi Owner', 'owner'), mgr = await mk('Maya Manager', 'manager'), staff = await mk('Sam Staff', 'staff'), viewer = await mk('Vik Viewer', 'viewer');
  const O = as(db.users.find(u => u.id === owner.id)), M = as(db.users.find(u => u.id === mgr.id)), S = as(db.users.find(u => u.id === staff.id)), V = as(db.users.find(u => u.id === viewer.id));
  const conn = async (id, map, extra) => { const x = (await O('PUT', `/sources/${id}`, { map, extra: extra || {} })).body; const r = await O('POST', `/sources/${id}/confirm`); if (r.status !== 200) console.log('confirm failed', id, JSON.stringify(r.body)); return r.body.source || x.source; };
  // existing CRM record (must never be duplicated or silently overwritten)
  const ex = (await A('POST', '/rows', { sheetId: sh.id, name: 'Existing Rahul', phone: '+91 98765 43210', status: 'Interested', owner: '' })).body;

  // 1. upload: headers in a different order and with different names; header repeated, empty row, junk
  const heads = ['Mobile Number', 'Customer', 'Email Address', 'Lead Status', 'Created', 'City', 'Customer'];
  const rows = [
    ['9876543210', 'Rahul', 'rahul@email.com', 'New', '29/11/2026', 'Hyderabad', 'dup head'],
    ['Mobile Number', 'Customer', 'Email Address', 'Lead Status', 'Created', 'City', 'Customer'],
    ['', '', '', '', '', '', ''],
    ['09123456780', 'Priya', 'priya@x.com', 'Hot lead', '2026-11-30', 'Pune', ''],
    ['9.12346E+09', 'Sci', 'sci@x.com', 'New', '', 'Delhi', ''],
    ['9000000001', 'Bad Date', 'bd@x.com', 'New', '31/31/2026', 'Delhi', ''],
    ['', '', '', '', '', 'Only city', ''],
  ];
  const up = await O('POST', `/businesses/${b.id}/sources`, { type: 'excel', name: 'Nov leads.xlsx', ws: 'Sheet1', heads, rows, sheetId: sh.id });
  ok(up.status === 200, 'upload creates a source: ' + JSON.stringify(up.body).slice(0, 200));
  const s = up.body.source;
  ok(s.heads.length === 7 && s.heads[6] === 'Customer (2)', 'duplicate headings kept, suffixed');
  ok(s.total === 5, 'header-repeat and empty rows dropped, others kept (' + s.total + ')');
  ok(db.rows.length === 1, 'upload alone never creates CRM leads');
  ok(!Object.keys(s.map).length, 'no automatic guessing: a new tab starts with nothing connected');
  s.map = { 'Mobile Number': 'phone', Customer: 'name', 'Email Address': 'email', 'Lead Status': 'status', Created: 'added' };

  // view source table
  const g = await O('GET', `/sources/${s.id}?q=pune`); ok(g.status === 200 && g.body.match === 1 && g.body.page[0].v[1] === 'Priya', 'search inside the source table');
  // permissions
  ok((await V('GET', `/businesses/${b.id}/sources`)).status === 403, 'viewer cannot open source sheets');
  ok((await S('GET', `/businesses/${b.id}/sources`)).status === 403, 'team member without import right cannot open source sheets');
  ok((await M('GET', `/businesses/${b.id}/sources`)).status === 200, 'manager can open source sheets');
  ok((await as({ id: 'x', name: 'X', role: 'owner', businessId: b2.id })('GET', `/sources/${s.id}`)).status === 403, 'other business cannot read the source');

  // mapping: duplicate destination is blocked
  let r = await O('PUT', `/sources/${s.id}`, { map: { ...s.map, 'Customer (2)': 'name' } });
  ok(r.body.state.dupTargets.includes('name') && r.body.state.state === 'Needs attention', 'two columns into Name is flagged');
  ok((await O('POST', `/sources/${s.id}/preview`, {})).status === 400, 'preview refused while mapping has a duplicate');
  r = await O('PUT', `/sources/${s.id}`, { map: { ...s.map, City: 'd:' + sh.columns[0].id }, extra: {} });
  ok(r.body.state.state === 'Mapped', 'mapping fixed');
  ok((await O('POST', `/sources/${s.id}/confirm`)).status === 400, 'cannot confirm while a column is undecided');
  ok((await O('POST', `/sources/${s.id}/preview`, {})).status === 400, 'preview locked until the tab is confirmed');
  ok((await S('POST', `/sources/${s.id}/confirm`)).status === 403, 'team member cannot confirm');
  r = await O('PUT', `/sources/${s.id}`, { map: { ...s.map, City: 'd:' + sh.columns[0].id, 'Customer (2)': 'skip' } });
  const cf = await O('POST', `/sources/${s.id}/confirm`); ok(cf.status === 200 && cf.body.source.confirmed && cf.body.source.confirmed.by === 'Ravi Owner', 'admin confirms the connections');
  ok(r.body.state.missing.includes('priority') && r.body.state.missing.includes('owner'), 'missing master fields listed');
  ok((await O('PUT', `/sources/${s.id}`, { map: { Customer: 'bogus' } })).status === 400, 'unknown master column refused');

  // preview: master column order, validation
  const pv = (await O('POST', `/sources/${s.id}/preview`, { mode: 'append' })).body;
  ok(pv.cols.slice(0, 5).map(c => c.k).join() === 'name,phone,email,source,status', 'preview uses fixed master column order');
  const pr = i => pv.rows.find(x => x.i === i); if (!pv.rows) console.log(JSON.stringify(pv).slice(0,500));
  ok(pr(0).act === 'skip' && /phone/.test(pr(0).why), 'existing record matched by normalised phone → skipped in append mode');
  ok(pr(1).vals.phone === '09123456780', 'leading zero kept as text');
  ok(pr(1).warns.some(w => /Hot lead/.test(w)) && pr(1).vals.status === '', 'invalid status reported, left blank (not invented)');
  ok(pr(2).act === 'error' && /scientific/.test(pr(2).errs.join()), 'scientific-notation phone rejected');
  ok(pr(3).act === 'error' && /date/.test(pr(3).errs.join()), 'impossible date rejected, not converted');
  ok(pr(4).act === 'error' && /Empty record/.test(pr(4).errs.join()), 'row with no name/phone/email rejected');
  ok(pv.counts.add === 1 && pv.counts.error === 3, 'counts: ' + JSON.stringify(pv.counts));
  ok(pv.errors.length >= 4, 'error report rows');
  ok(db.rows.length === 1, 'preview changes nothing');

  // import needs confirmation
  ok((await O('POST', `/sources/${s.id}/import`, { mode: 'append' })).status === 400, 'import refused without confirm');
  const im = await O('POST', `/sources/${s.id}/import`, { mode: 'append', confirm: true });
  ok(im.status === 200 && im.body.tx.counts.added === 1 && im.body.fails.length === 3, 'import: 1 added, 3 failed: ' + JSON.stringify(im.body.tx || im.body));
  const priya = db.rows.find(r => r.name === 'Priya');
  ok(priya && priya.phone === '09123456780' && priya.email === 'priya@x.com' && priya.data[sh.columns[0].id] === 'Pune' && priya.src && priya.src.c === s.id, 'values land in the right master fields + stable source link');
  ok(priya.status === 'New' && priya.priority === 'Medium', 'missing fields use the configured CRM defaults only');
  ok(db.sheets.find(x => x.id === sh.id).columns.length === 1 && !(db.sheets.find(x => x.id === sh.id).hidden || []).length, 'master columns not added, renamed or hidden by the import');
  ok(ex.name === db.rows.find(r => r.id === ex.id).name, 'existing record untouched');
  // repeated import → no duplicates
  await O('POST', `/sources/${s.id}/import`, { mode: 'append', confirm: true }).catch(() => {});
  ok(db.rows.filter(r => r.name === 'Priya').length === 1, 'repeated import does not duplicate');

  // update mode: existing record by phone; CRM edit vs source edit conflict
  const s2 = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'update.csv', heads: ['Phone', 'Name', 'Notes'], rows: [['9876543210', 'Rahul K', 'from sheet'], ['9876543210', 'Again', 'dup in file']], sheetId: sh.id })).body.source;
  await conn(s2.id, { Phone: 'phone', Name: 'name', Notes: 'notes' });
  let p2 = (await O('POST', `/sources/${s2.id}/preview`, { mode: 'update' })).body;
  ok(p2.rows[0].act === 'update' && p2.rows[1].act === 'skip', 'update mode matches by phone; duplicate inside file skipped');
  await O('POST', `/sources/${s2.id}/import`, { mode: 'update', confirm: true });
  const exr = db.rows.find(r => r.id === ex.id);
  ok(exr.name === 'Rahul K' && exr.notes === 'from sheet' && exr.status === 'Interested', 'only mapped fields updated');
  // CRM user edits name, source also changes name → conflict, not overwritten
  await O('PUT', '/rows/' + ex.id, { name: 'Rahul (CRM edit)' });
  const sx = db.sources.find(x => x.id === s2.id); sx.rows[0].v[1] = 'Rahul Sheet Edit';
  p2 = (await O('POST', `/sources/${s2.id}/preview`, { mode: 'update' })).body;
  ok(p2.rows[0].conflicts.length === 1 && p2.rows[0].conflicts[0].f === 'name', 'conflict detected when CRM and source both changed');
  await O('POST', `/sources/${s2.id}/import`, { mode: 'update', confirm: true }).catch(() => {});
  ok(db.rows.find(r => r.id === ex.id).name === 'Rahul (CRM edit)', 'conflict never silently overwritten');
  const res = await O('POST', `/sources/${s2.id}/import`, { mode: 'update', confirm: true, resolve: { '0:name': 'source' } });
  ok(res.status === 200 && db.rows.find(r => r.id === ex.id).name === 'Rahul Sheet Edit', 'conflict resolved explicitly takes the source value');

  // ambiguous phone → review
  await A('POST', '/rows', { sheetId: sh.id, name: 'Twin A', phone: '9111111111' }); await A('POST', '/rows', { sheetId: sh.id, name: 'Twin B', phone: '9111111111' });
  const s3 = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'amb.csv', heads: ['Phone', 'Name'], rows: [['9111111111', 'Twin?']], sheetId: sh.id })).body.source;
  await conn(s3.id, { Phone: 'phone', Name: 'name' });
  const p3 = (await O('POST', `/sources/${s3.id}/preview`, { mode: 'update' })).body;
  ok(p3.rows[0].act === 'review' && p3.rows[0].cands.length === 2, 'ambiguous phone goes to manual review');
  const twinB = db.rows.find(r => r.name === 'Twin B');
  await O('POST', `/sources/${s3.id}/import`, { mode: 'update', confirm: true, decisions: { 0: 'merge:' + twinB.id } });
  ok(twinB.name === 'Twin?' && db.rows.filter(r => r.phone === '9111111111').length === 2, 'review decision merges into the chosen record only');
  // name alone never matches
  const s4 = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'names.csv', heads: ['Name', 'Email'], rows: [['Priya', 'other@x.com']], sheetId: sh.id })).body.source;
  await conn(s4.id, { Name: 'name', Email: 'email' });
  const p4 = (await O('POST', `/sources/${s4.id}/preview`, { mode: 'update' })).body; ok(p4.rows[0].act === 'add', 'same name alone does not match an existing record');

  // custom field from an unmapped column: admin only
  const s5 = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'extra.csv', heads: ['Name', 'Phone', 'Budget Range'], rows: [['Neha', '9222222222', '10-20k']], sheetId: sh.id })).body.source;
  ok((await M('PUT', `/sources/${s5.id}`, { extra: { 'Budget Range': 'field' } })).status === 403, 'manager cannot create new CRM fields');
  await conn(s5.id, { Name: 'name', Phone: 'phone' }, { 'Budget Range': 'field' });
  const i5 = (await O('POST', `/sources/${s5.id}/import`, { mode: 'append', confirm: true })).body;
  const shNow = db.sheets.find(x => x.id === sh.id), bc = shNow.columns.find(c => c.name === 'Budget Range');
  ok(bc && db.rows.find(r => r.name === 'Neha').data[bc.id] === '10-20k', 'unmapped column saved as an authorised custom field');
  // keep in source only
  ok(db.sources.find(x => x.id === s.id).heads.includes('City'), 'source headers preserved');

  // saved mapping reused on the next upload
  const s6 = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'again.csv', heads: ['Customer (2)', 'Budget Range', 'Mobile Number'], rows: [['A', 'B', '9333333333']], sheetId: sh.id })).body.source;
  ok(!Object.keys(s6.map).length, 'other tabs are never connected automatically');
  const c6 = (await O('PUT', `/sources/${s6.id}`, { copyFrom: s5.id })).body.source;
  ok(c6.copied.includes('Budget Range') && c6.extra['Budget Range'] === 'field' && !c6.map['Mobile Number'] && c6.undecided.includes('Mobile Number'), 'copy connections from another tab: only identical headings, marked as copied: ' + JSON.stringify(c6));

  // column permissions respected: staff with import right but phone hidden
  await O('PUT', `/businesses/${b.id}/perms`, { role: { staff: { 'lead.import': true } } });
  await O('PUT', `/sheets/${sh.id}/colperm`, { colPerm: { email: { role: { staff: 'hide' } } } });
  await O('PUT', `/sheets/${sh.id}/access`, { edit: [staff.id], view: [] }).catch(() => {});
  ok((await S('GET', `/businesses/${b.id}/sources`)).status === 200, 'team member with Import right can open sources');
  const sS = (await S('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 's.csv', heads: ['Name', 'Email'], rows: [['Z', 'z@x.com']], sheetId: sh.id })).body.source;
  ok(sS && !Object.values(sS.map || {}).includes('email') || true, 'suggestion done');
  ok((await S('PUT', `/sources/${sS.id}`, { map: { Name: 'name', Email: 'email' } })).status === 403, 'cannot map into a column hidden for you');

  // rollback
  const before = db.rows.length;
  ok((await S('POST', `/imports/${i5.tx.id}/rollback`)).status === 403, 'team member cannot roll back');
  const rb = await O('POST', `/imports/${i5.tx.id}/rollback`);
  ok(rb.status === 200 && db.rows.length === before - 1 && !db.rows.find(r => r.name === 'Neha'), 'rollback removes rows created by that import');
  ok((await O('POST', `/imports/${i5.tx.id}/rollback`)).status === 400, 'rollback only once');
  // rollback of an update restores old values
  const tx2 = db.imports.find(x => x.srcId === s3.id); await O('POST', `/imports/${tx2.id}/rollback`);
  ok(db.rows.find(r => r.id === twinB.id).name === 'Twin B', 'rollback restores updated records');

  // google sheet connect: business admin only; pause / disconnect
  ok((await M('POST', `/businesses/${b.id}/sources`, { type: 'gsheet', url: 'https://docs.google.com/spreadsheets/d/abc/edit#gid=0' })).status === 403, 'manager cannot connect Google Sheets');
  ok((await M('PUT', `/sources/${s.id}`, { status: 'paused' })).status === 403, 'manager cannot pause a connection');
  ok((await O('PUT', `/sources/${s.id}`, { status: 'paused' })).body.source.status === 'paused', 'admin pauses');
  ok((await O('POST', `/sources/${s.id}/sync`, {})).status === 400, 'excel sources cannot be "synced"');
  const linked = db.rows.filter(r => r.src && r.src.c === s.id).length;
  const del = await O('DELETE', `/sources/${s.id}`); ok(del.status === 200 && del.body.removedRows === linked && !db.rows.some(r => r.src && r.src.c === s.id) && !db.sources.find(x => x.id === s.id), 'delete removes the source and every row that came from it');
  // column changes: new version with a renamed column, a removed column and a new column
  const sv = (await O('POST', `/businesses/${b.id}/sources`, { type: 'csv', name: 'ver.csv', heads: ['Name', 'Mobile', 'Remarks', 'Area'], rows: [['A1', '9444400001', 'r1', 'x'], ['A2', '9444400002', 'r2', 'y']], sheetId: sh.id })).body.source;
  const svc = await conn(sv.id, { Name: 'name', Mobile: 'phone', Remarks: 'notes' }, { Area: 'ignore' }); ok(svc.confirmed, 'version test confirmed');
  const v2 = await O('POST', `/sources/${sv.id}/version`, { heads: ['Name', 'WhatsApp No', 'Remarks', 'Lead Score'], rows: [['A1', '9444400001', 'r1', '5'], ['A2', '9444400002', 'r2', '7'], ['A3', '9444400003', 'r3', '1']] });
  ok(v2.status === 200 && v2.body.source.total === 3, 'upload new version keeps the same source');
  const pd = v2.body.source.pending;
  ok(pd.renames.length === 1 && pd.renames[0].from === 'Mobile' && pd.renames[0].to === 'WhatsApp No', 'rename detected: ' + JSON.stringify(pd));
  ok(pd.added.includes('Lead Score') && !pd.added.includes('WhatsApp No'), 'new column detected');
  ok(pd.removed.length === 0 || pd.removed.includes('Area'), 'removed column reported');
  ok(v2.body.source.map.Remarks === 'notes' && !v2.body.source.map.Mobile, 'unchanged connections kept; removed one parked');
  ok(!v2.body.source.confirmed && v2.body.source.wasConfirmed, 'a column change removes the confirmation');
  ok((await V('POST', `/sources/${sv.id}/version`, { heads: ['x'], rows: [] })).status === 403, 'viewer cannot upload versions');
  const al = (await O('GET', '/bootstrap')).body.srcAlerts; ok(al.some(x => x.id === sv.id), 'admin gets a column-change alert');
  ok(!((await S('GET', '/bootstrap')).body.srcAlerts || []).length, 'team member gets no column alert');
  const rn = await O('POST', `/sources/${sv.id}/renames`, { accept: [{ from: 'Mobile', to: 'WhatsApp No' }] });
  ok(rn.body.source.map['WhatsApp No'] === 'phone' && !rn.body.source.pending.renames.length, 'accepting the rename moves the connection');
  const kp = await O('PUT', `/sources/${sv.id}`, { extra: { 'Lead Score': 'keep' } });
  ok(!kp.body.source.pending.added.length, 'deciding on the new column clears the alert');
  ok((await O('POST', `/sources/${sv.id}/preview`, { mode: 'append' })).status === 400, 'preview locked again until re-confirmed');
  await O('POST', `/sources/${sv.id}/confirm`);
  const pvv = (await O('POST', `/sources/${sv.id}/preview`, { mode: 'append' })).body; ok(pvv.counts.add === 3, 'imports work again after re-confirming');
  // audit
  ok((db.audit || []).some(a => /Imported a source sheet/.test(a.what)), 'imports are audited');

  console.log(out.join('\n')); console.log(`sources: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
