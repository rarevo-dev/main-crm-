// Who can open the master sheet: No access / View / Edit per employee.  node tests/masteraccess.test.js
const { createCore } = require('../public/js/core.js');
let ok = 0, bad = 0; const is = (n, c) => { if (c) ok++; else { bad++; console.log('  ✗ ' + n); } };
(async () => {
  const db = {}, c = createCore(db, {}); db.users.push({ id: 'a', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = id => async (m, p, b) => c.handle(m, p, b || {}, db.users.find(u => u.id === id)), A = async (m, p, b) => { const r = await as('a')(m, p, b); if (r.status >= 400) throw new Error(p + JSON.stringify(r.body)); return r.body; };
  const b = (await A('POST', '/businesses', { name: 'Biz' })).business, x = db.businesses.find(q => q.id === b.id);
  for (const [id, role] of [['o', 'owner'], ['m', 'manager'], ['s', 'staff'], ['t', 'staff'], ['v', 'viewer']]) db.users.push({ id, name: id, username: id, role, businessId: b.id });
  const S0 = await A('POST', '/sheets', { businessId: b.id, name: 'S' }), sid = S0.id || S0.sheet.id, mine = await A('POST', '/rows', { sheetId: sid, name: 'Mine', phone: '9876543210' }), other = await A('POST', '/rows', { sheetId: sid, name: 'Other', phone: '9876543211' });
  await A('PUT', '/rows/' + mine.id, { owner: 's' }); await A('PUT', '/rows/' + other.id, { owner: 't' });
  const st = id => db.rows.find(r => r.id === id).status, edit = async (who, id, status) => { const r = await as(who)('POST', '/rows/cells', { via: 'master', changes: [{ id, patch: { status } }] }); return r.status < 400 && st(id) === status; };
  const set = (uid, master) => A('PUT', `/businesses/${b.id}/employee-access`, { uid, master }), sees = async who => (await as(who)('GET', '/bootstrap')).body.rows.map(r => r.name).sort().join();
  // own leads only (default): open for everybody, as before
  is('default: own lead can be updated in the master', await edit('s', mine.id, 'Contacted')); is('never somebody else’s', !(await edit('s', other.id, 'Lost')));
  await set('s', 'view'); is('View: read-only in the master', !(await edit('s', mine.id, 'Won'))); is('View: still only own leads', await sees('s') === 'Mine'); is('own lead can still be updated in its sheet', (await as('s')('PUT', '/rows/' + mine.id, { status: 'Interested' })).status === 200);
  await set('s', 'none'); is('No access: blocked', !(await edit('s', mine.id, 'Won')) && x.masterAccess.none.includes('s')); is('own leads stay visible', await sees('s') === 'Mine'); is('others not touched', await edit('t', other.id, 'Contacted'));
  await set('s', 'edit'); is('Edit again', await edit('s', mine.id, 'Negotiation') && !x.masterAccess.none.length); is('Edit never means all rows here', !(await edit('s', other.id, 'Lost')) && !x.masterAccess.edit.includes('s'));
  // the page saves the person's other settings too: no change of the master when nothing was chosen
  await set('s', 'view'); await A('PUT', `/businesses/${b.id}/employee-access`, { uid: 's', sheets: { [sid]: 'edit' } }); is('other saves keep it', x.masterAccess.ro.includes('s'));
  // team sees all leads in their sheets
  await A('PUT', '/businesses/' + b.id, { staffAll: true }); await set('t', 'none'); is('all leads: no access', (await sees('t')) === 'Other'); await set('t', 'view'); is('all leads: view shows every row', (await sees('t')) === 'Mine,Other' && !(await edit('t', mine.id, 'Lost'))); await set('t', 'edit'); is('all leads: edit every row', await edit('t', mine.id, 'Lost'));
  await set('v', 'edit'); is('viewer never gets edit', !x.masterAccess.edit.includes('v') && x.masterAccess.view.includes('v')); await set('v', 'none'); is('viewer: none', (await sees('v')) === '');
  const r = await A('PUT', `/businesses/${b.id}/master-access`, { levels: { s: 'edit', v: 'view', o: 'none', m: 'none' } }); is('several at once; admin and manager always keep it', x.masterAccess.edit.includes('s') && x.masterAccess.view.includes('v') && !x.masterAccess.none.includes('o') && !x.masterAccess.none.includes('m') && !!r.id);
  is('a member cannot give access', (await as('t')('PUT', `/businesses/${b.id}/employee-access`, { uid: 't', master: 'edit' })).status === 403);
  await A('PUT', `/businesses/${b.id}/master-access`, { view: [], edit: ['t'] }); is('older page still works', x.masterAccess.edit.join() === 't');
  console.log(`masteraccess: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('Error', e); process.exit(1); });
