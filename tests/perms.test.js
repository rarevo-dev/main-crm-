// Permission matrix: every write route tried as viewer / team member / manager / another business's admin. node tests/perms.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business, b2 = (await A('POST', '/businesses', { name: 'Other' })).body.business;
  const sh = (await A('POST', '/sheets', { businessId: b.id, name: 'Leads', columns: [{ name: 'City', type: 'text' }] })).body;
  const sh2 = (await A('POST', '/sheets', { businessId: b.id, name: 'Private', columns: [] })).body;
  const mk = async (name, role, bid) => { const id = (await A('POST', '/users', { name, role, businessId: bid || b.id })).body.id; return db.users.find(u => u.id === id); };
  const owner = await mk('Owner', 'owner'), mgr = await mk('Manager', 'manager'), staff = await mk('Staff', 'staff'), viewer = await mk('Viewer', 'viewer'), other = await mk('Other owner', 'owner', b2.id);
  await A('PUT', `/sheets/${sh.id}/access`, { view: [viewer.id], edit: [staff.id] });
  const O = as(owner), M = as(mgr), S = as(staff), V = as(viewer), X = as(other);
  const r1 = (await O('POST', '/rows', { sheetId: sh.id, name: 'Lead A', phone: '9000000001', owner: staff.id })).body;
  const r2 = (await O('POST', '/rows', { sheetId: sh.id, name: 'Lead B', phone: '9000000002', owner: '' })).body;
  const rp = (await O('POST', '/rows', { sheetId: sh2.id, name: 'Private lead', phone: '9000000003', owner: mgr.id })).body;
  const fresh = () => db.rows.find(r => r.id === r1.id);
  const writes = (rid) => [
    ['POST', '/rows', { sheetId: sh.id, name: 'x' }], ['PUT', '/rows/' + rid, { status: 'Won' }], ['DELETE', '/rows/' + rid, { confirm: true }],
    ['POST', '/rows/cells', { changes: [{ id: rid, patch: { name: 'hack' } }] }], ['POST', '/rows/batch', { ids: [rid], action: 'delete' }], ['POST', '/rows/batch', { ids: [rid], action: 'update', patch: { status: 'Lost' } }],
    ['POST', '/rows/bulk', { sheetId: sh.id, rows: [{ name: 'y' }] }], ['POST', '/rows/' + rid + '/duplicate', {}],
    ['POST', '/sheets', { businessId: b.id, name: 'New' }], ['PUT', `/sheets/${sh.id}`, { name: 'Renamed' }], ['DELETE', `/sheets/${sh.id}`, { confirm: 'Leads' }],
    ['POST', `/sheets/${sh.id}/column`, { name: 'Z' }], ['PUT', `/sheets/${sh.id}/access`, { view: [], edit: [] }], ['PUT', `/sheets/${sh.id}/colperm`, { colPerm: {} }],
    ['POST', `/sheets/${sh.id}/sync`, { mode: 'add', heads: [], rows: [{ name: 'q' }] }], ['POST', `/sheets/${sh.id}/junk`, {}],
    ['POST', '/users', { name: 'Evil', role: 'staff', businessId: b.id }], ['PUT', `/users/${staff.id}`, { role: 'manager' }], ['DELETE', `/users/${staff.id}`, {}],
    ['PUT', `/businesses/${b.id}`, { name: 'Hacked' }], ['PUT', `/businesses/${b.id}/perms`, { role: { viewer: { 'lead.delete': true } } }], ['PUT', `/businesses/${b.id}/employee-access`, { uid: staff.id, perms: {}, sheets: {}, cols: {} }],
    ['PUT', `/businesses/${b.id}/master-access`, { view: [] }], ['POST', '/trash/purge', { ids: [] }], ['POST', `/businesses/${b.id}/sources`, { type: 'csv', heads: ['Name'], rows: [['a']] }],
    ['POST', `/businesses/${b.id}/pushkey`, {}], ['PUT', `/businesses/${b.id}/dropdowns`, { dropdowns: [] }],
  ];
  // viewer: nothing that writes may succeed, ever
  for (const [m, p, body] of writes(r1.id)) { const r = await V(m, p, body); ok(r.status >= 400 || (r.body && (r.body.denied || (Array.isArray(r.body.rows) && !r.body.rows.length))), `viewer must not: ${m} ${p} → ${r.status} ${JSON.stringify(r.body).slice(0, 80)}`); }
  ok(fresh() && fresh().status !== 'Won' && fresh().name === 'Lead A', 'viewer changed nothing');
  ok((await V('GET', '/bootstrap')).body.rows.some(r => r.id === r1.id), 'viewer can still view the shared sheet');
  ok(!(await V('GET', '/bootstrap')).body.rows.some(r => r.id === rp.id), 'viewer cannot see a sheet that was not shared');
  // another business's admin: no reads or writes on this business
  for (const [m, p, body] of writes(r1.id).filter(w => w[1] !== '/users')) { const r = await X(m, p, body); ok(r.status >= 400 || (r.body && Array.isArray(r.body.rows) && !r.body.rows.length), `other business must not: ${m} ${p} → ${r.status}`); }
  { const nu = (await X('POST', '/users', { name: 'Sneaky', role: 'staff', businessId: b.id })).body; ok(nu.businessId === b2.id, 'another admin can only add people to their own business'); }
  ok(!(await X('GET', '/bootstrap')).body.rows.some(r => r.businessId === b.id), 'other business sees none of these rows');
  ok((await X('GET', '/rows/' + r1.id)).status >= 400, 'other business cannot open a row by id');
  // team member: own / shared rows only; no admin actions; no delete by default
  const sb = (await S('GET', '/bootstrap')).body;
  ok(!sb.rows.some(r => r.id === rp.id), 'team member cannot see the private sheet');
  ok((await S('PUT', '/rows/' + r1.id, { status: 'Contacted' })).status === 200, 'team member edits a lead in a sheet they can edit');
  for (const [m, p, body] of [['POST', '/rows/batch', { ids: [r1.id], action: 'delete' }], ['PUT', `/sheets/${sh.id}/colperm`, { colPerm: {} }], ['PUT', `/sheets/${sh.id}/access`, { view: [], edit: [] }], ['POST', '/users', { name: 'E', role: 'staff' }], ['PUT', `/businesses/${b.id}/perms`, {}], ['DELETE', `/sheets/${sh.id}`, {}], ['POST', `/businesses/${b.id}/pushkey`, {}], ['PUT', '/rows/' + rp.id, { name: 'x' }]]) {
    const r = await S(m, p, body); ok(r.status >= 400, `team member must not: ${m} ${p} → ${r.status}`); }
  ok(db.rows.some(r => r.id === r1.id), 'team member could not delete');
  // admin gives delete to the team member → now allowed
  await O('PUT', `/businesses/${b.id}/perms`, { user: { [staff.id]: { 'lead.delete': true } } });
  ok((await S('POST', '/rows/batch', { ids: [r1.id], action: 'delete' })).status === 403 && db.rows.some(r => r.id === r1.id), 'only the business admin deletes: a team member cannot delete even with the permission');
  await S('POST', '/trash/restore', { rowIds: [r1.id] });
  // admin cannot give write rights to a viewer
  await O('PUT', `/businesses/${b.id}/perms`, { user: { [viewer.id]: { 'lead.delete': true, 'lead.edit': true } } });
  ok((await V('POST', '/rows/batch', { ids: [r2.id], action: 'delete' })).status >= 400 || db.rows.some(r => r.id === r2.id), 'a viewer never gets delete, even if switched on');
  // manager: works on leads, no team / permission / connection settings
  ok((await M('PUT', '/rows/' + r2.id, { status: 'Contacted' })).status === 200, 'manager edits leads');
  for (const [m, p, body] of [['PUT', `/sheets/${sh.id}/colperm`, { colPerm: {} }], ['POST', '/users', { name: 'E', role: 'staff' }], ['PUT', `/businesses/${b.id}/perms`, {}], ['PUT', `/businesses/${b.id}/employee-access`, { uid: staff.id }], ['POST', `/businesses/${b.id}/pushkey`, {}], ['PUT', `/businesses/${b.id}`, { name: 'x' }]]) {
    const r = await M(m, p, body); ok(r.status >= 400, `manager must not: ${m} ${p} → ${r.status}`); }
  // column hidden for one member only
  const cp = { phone: { role: { staff: 'hide', viewer: 'hide', manager: 'hide' }, user: { [staff.id]: 'view' } } };
  ok((await O('PUT', `/sheets/${sh.id}/colperm`, { colPerm: cp })).status === 200, 'admin sets "phone visible only to Staff"');
  db.businesses.find(q => q.id === b.id).staffAll = true;   // r2 is not theirs: show it, to test the column rule
  const ph = async (C) => ((await C('GET', '/bootstrap')).body.rows.find(r => r.id === r2.id) || {}).phone;
  ok(await ph(S) === '9000000002', 'that member sees the column');
  ok(!(await ph(M)) && !(await ph(V)), 'everyone else gets it hidden (removed on the server)');
  ok((await S('PUT', '/rows/' + r2.id, { phone: '1' })).status >= 400 || db.rows.find(r => r.id === r2.id).phone === '9000000002', 'view-only column cannot be edited');
  ok(await ph(O) === '9000000002', 'business admin always sees everything');
  // blocked users and revoked businesses cannot sign in (checked through auth)
  console.log(out.join('\n')); console.log(`perms: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
