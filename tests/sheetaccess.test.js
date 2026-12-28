// Sheet + master sheet access for every role: who can see and who can edit which rows. node tests/sheetaccess.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
(async () => {
  const db = {}; const core = createCore(db, {});
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business; db.businesses.find(q => q.id === b.id).staffAll = true;   // the open mode: all leads in their sheets (own leads only: ownleads.test.js)
  const mkSh = async n => (await A('POST', '/sheets', { businessId: b.id, name: n, columns: [{ name: 'City', type: 'text' }] })).body;
  const shE = await mkSh('Edit sheet'), shV = await mkSh('View sheet'), shN = await mkSh('No access sheet');
  const mk = async (name, role) => { const id = (await A('POST', '/users', { name, role, businessId: b.id })).body.id; return db.users.find(u => u.id === id); };
  const owner = await mk('Owner', 'owner'), mgr = await mk('Manager', 'manager'), staff = await mk('Staff', 'staff'), staff2 = await mk('Staff two', 'staff'), viewer = await mk('Viewer', 'viewer');
  for (const sh of [shE, shV, shN]) await A('PUT', `/sheets/${sh.id}/access`, sh === shE ? { view: [viewer.id], edit: [staff.id] } : sh === shV ? { view: [staff.id, viewer.id], edit: [] } : { view: [], edit: [] });
  const O = as(owner), M = as(mgr), S = as(staff), S2 = as(staff2), V = as(viewer);
  const add = async (sh, name, own) => (await O('POST', '/rows', { sheetId: sh.id, name, phone: '9' + Math.floor(Math.random() * 1e9), owner: own || owner.id })).body;
  const rE = await add(shE, 'In edit sheet'), rV = await add(shV, 'In view sheet'), rN = await add(shN, 'In no-access sheet'), rMine = await add(shN, 'Assigned to staff', staff.id);
  const seen = async X => new Set(((await X('GET', '/bootstrap')).body.rows || []).map(r => r.id));
  const edit = async (X, r, how) => { const before = db.rows.find(x => x.id === r.id).status; const res = how === 'cells' ? await X('POST', '/rows/cells', { changes: [{ id: r.id, patch: { status: 'Interested' } }] }) : how === 'batch' ? await X('POST', '/rows/batch', { ids: [r.id], action: 'update', patch: { status: 'Interested' } }) : await X('PUT', '/rows/' + r.id, { status: 'Interested' });
    const now = db.rows.find(x => x.id === r.id).status, changed = now !== before; db.rows.find(x => x.id === r.id).status = 'New'; return changed; };
  const HOW = ['put', 'cells', 'batch'];

  // team member, no master access
  let s = await seen(S);
  ok(s.has(rE.id) && s.has(rV.id), 'staff sees rows of sheets shared with them');
  ok(!s.has(rN.id), 'staff does not see a sheet that was not shared');
  ok(s.has(rMine.id), 'staff sees a lead assigned to them');
  for (const h of HOW) {
    ok(await edit(S, rE, h), `staff edits a row in an edit-access sheet (${h})`);
    ok(!(await edit(S, rV, h)), `staff cannot edit a row in a view-only sheet (${h})`);
    ok(!(await edit(S, rN, h)), `staff cannot edit a row in a sheet without access (${h})`);
  }
  // team member WITH master view access: sees the master sheet, still cannot edit what they have no edit access to
  ok((await O('PUT', `/businesses/${b.id}/master-access`, { view: [staff.id, viewer.id] })).status === 200, 'admin gives master view access');
  s = await seen(S);
  ok(s.has(rN.id), 'staff with master view sees every row in the master sheet');
  for (const h of HOW) {
    ok(!(await edit(S, rN, h)), `master view access does not allow editing a no-access sheet row (${h})`);
    ok(!(await edit(S, rV, h)), `master view access does not allow editing a view-only sheet row (${h})`);
    ok(await edit(S, rE, h), `staff still edits their edit-access sheet row from the master sheet (${h})`);
  }
  ok((await S('DELETE', '/rows/' + rN.id, { confirm: true })).status >= 400 && db.rows.some(r => r.id === rN.id), 'staff with master view cannot delete rows');
  ok((await S('POST', '/rows', { sheetId: shN.id, name: 'sneak' })).status >= 400, 'staff cannot add rows to a no-access sheet');
  ok((await S('POST', '/rows', { sheetId: shV.id, name: 'sneak' })).status >= 400, 'staff cannot add rows to a view-only sheet');
  // staff two: nothing shared
  const s2 = await seen(S2); ok(![rE, rV, rN].some(r => s2.has(r.id)), 'a team member with no access sees no sheet rows');
  for (const h of HOW) ok(!(await edit(S2, rE, h)), `a team member with no access cannot edit (${h})`);
  // viewer: sees, never edits, even with master access
  const sv = await seen(V); ok(sv.has(rE.id) && sv.has(rN.id), 'viewer with master view sees all rows');
  for (const h of HOW) for (const r of [rE, rV, rN]) ok(!(await edit(V, r, h)), `viewer cannot edit ${r.name} (${h})`);
  // manager and owner edit everything
  for (const h of HOW) for (const r of [rE, rV, rN]) { ok(await edit(M, r, h), `manager edits ${r.name} (${h})`); ok(await edit(O, r, h), `owner edits ${r.name} (${h})`); }
  // removing access takes effect at once
  // master EDIT access: edits every row in the master sheet, adds dropdown options, still cannot delete
  ok((await O('PUT', `/businesses/${b.id}/master-access`, { view: [], edit: [staff.id, viewer.id] })).status === 200, 'admin gives master edit access');
  ok((db.businesses.find(x => x.id === b.id).masterAccess.edit || []).includes(staff.id), 'staff stored with master edit');
  { const ma = db.businesses.find(x => x.id === b.id).masterAccess; ok(!ma.edit.includes(viewer.id) && ma.view.includes(viewer.id), 'a viewer given master edit keeps view only'); }
  for (const h of HOW) { ok(await edit(S, rN, h), `master edit: staff edits a no-access sheet row (${h})`); ok(await edit(S, rV, h), `master edit: staff edits a view-only sheet row (${h})`); ok(!(await edit(V, rN, h)), `viewer never edits, even with master edit (${h})`); }
  ok((await S('DELETE', '/rows/' + rN.id, { confirm: true })).status >= 400 && db.rows.some(r => r.id === rN.id), 'master edit cannot delete rows');
  { const mc = db.businesses.find(x => x.id === b.id).masterCols.find(c => c.type === 'select' && c.fx === 'category'); if (mc) ok((await S('POST', `/businesses/${b.id}/mopt`, { col: mc.id, name: 'From staff' })).status === 200, 'master edit adds a dropdown option'); }
  ok((await S('PUT', `/businesses/${b.id}/master-access`, { view: [], edit: [staff.id] })).status >= 400, 'master edit cannot change access');
  ok((await S2('POST', '/rows/cells', { changes: [{ id: rN.id, patch: { status: 'Lost' } }] })) && db.rows.find(r => r.id === rN.id).status !== 'Lost', 'other staff without master edit still blocked');
  await O('PUT', `/businesses/${b.id}/master-access`, { view: [], edit: [] }); await A('PUT', `/sheets/${shE.id}/access`, { view: [], edit: [] });
  s = await seen(S); ok(!s.has(rN.id) && !s.has(rE.id), 'after access is removed, staff no longer sees those rows');
  for (const h of HOW) ok(!(await edit(S, rE, h)), `after access is removed, staff cannot edit (${h})`);
  console.log(out.join('\n')); console.log(`sheet access: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
