// Who is active and in which cell.  node tests/presence.test.js
const { createCore } = require('../public/js/core.js');
let ok = 0, bad = 0; const is = (n, c) => { if (c) ok++; else { bad++; console.log('  ✗ ' + n); } };
(async () => {
  const db = {}, c = createCore(db, {}); db.users.push({ id: 'a', name: 'Admin', username: 'admin', role: 'super', businessId: '' }); const as = id => async (m, p, b) => (await c.handle(m, p, b || {}, db.users.find(u => u.id === id))).body;
  const b = (await as('a')('POST', '/businesses', { name: 'B' })).business.id, o = (await as('a')('POST', '/businesses', { name: 'Other' })).business.id;
  for (const [id, r, z] of [['s', 'staff', b], ['t', 'staff', b], ['w', 'owner', b], ['x', 'owner', o]]) db.users.push({ id, name: id.toUpperCase(), username: id, role: r, businessId: z });
  const S = await as('a')('POST', '/sheets', { businessId: b, name: 'S' }), sid = S.id || S.sheet.id, r = await as('a')('POST', '/rows', { sheetId: sid, name: 'L', phone: '9876543210' }); await as('a')('PUT', '/rows/' + r.id, { owner: 's' }); await as('s')('PUT', '/rows/' + r.id, { notes: 'hi' });
  const at = (u, q) => as(u)('GET', '/presence?where=' + b + ':' + sid + (q || '')), see = async (u, w) => (await at(u)).here.find(p => p.id === w);
  await at('s', `&rid=${r.id}&k=notes&ed=1`); let p = await see('a', 's'); is('admin sees sheet, row, cell and typing', p && p.where === b + ':' + sid && p.cell.rid === r.id && p.cell.k === 'notes' && p.cell.ed === true); is('admin sees the last change', p.last && p.last.rid === r.id && p.last.k === 'notes'); is('business admin too', (await see('w', 's')).cell.rid === r.id);
  p = await see('t', 's'); is('another member: name only, not the lead', p && !p.cell && !p.last);
  await at('t', `&rid=${r.id}&k=name`); is('a lead one may not see is not reported', !(await see('a', 't')).cell);
  await at('s'); is('no cell selected', !(await see('a', 's')).cell); await at('t', '&as=1&rid=' + r.id); const h = await as('x')('GET', '/presence?where=' + b + ':' + sid); is('another business sees nobody', h.here.length === 0);
  const db2 = await as('a')('GET', '/presence?where=' + b + ':x'); is('three people', db2.here.map(q => q.id).sort().join() === 's,t,w');
  console.log(`presence: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('Error', e); process.exit(1); });
