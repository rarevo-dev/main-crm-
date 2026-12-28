// Every permission switch, off and on, for a manager and a team member: off must block the action on the server, on must allow it.
// node tests/switches.test.js
const path = require('path');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
const D = 864e5;
async function world(role, key, on) {
  const db = {}, core = createCore(db, {}); db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => async (m, p, b) => { const r = await core.handle(m, p, b || {}, u); return r; };
  const A = as(db.users[0]), must = async (m, p, b) => { const r = await A(m, p, b); if (r.status >= 400) throw new Error('setup ' + m + ' ' + p + ' ' + JSON.stringify(r.body)); return r.body; };
  const biz = (await must('POST', '/businesses', { name: 'Biz' })).business, sh = await must('POST', '/sheets', { businessId: biz.id, name: 'Leads', columns: [] });
  const mk = async (name, r) => { const id = (await must('POST', '/users', { name, role: r, businessId: biz.id })).id; return db.users.find(u => u.id === id); };
  const me = await mk('Me', role), mate = await mk('Mate', 'staff');
  await must('PUT', `/sheets/${sh.id}/access`, { view: [], edit: [me.id, mate.id] });
  const row = (n, o) => must('POST', '/rows', { sheetId: sh.id, name: 'L' + n, phone: '900000000' + n, owner: me.id, ...o });
  const r1 = await row(1, { budget: 500, price: 900 }), r2 = await row(2);
  await must('PUT', `/rows/${r1.id}`, { budget: 500, price: 900 });
  db.businesses.find(b => b.id === biz.id).staffFull = true;   // the permission switches on their own; "Update only" is in ownleads.test.js
  const set = p => must('PUT', `/businesses/${biz.id}/perms`, { user: { [me.id]: p } });
  await set({ [key]: on });
  return { db, A, must, me, mate, biz, sh, r1, r2, set, U: as(me), boot: async () => (await as(me)('GET', '/bootstrap')).body, R: id => db.rows.find(r => r.id === id) };
}
const good = r => r.status < 400;
const conv = (w, by) => w.must('POST', '/convs', { rid: w.r1.id, value: 1000, by: by || w.me.id });
const T = {
  'lead.add': { 'add a lead': async w => good(await w.U('POST', '/rows', { sheetId: w.sh.id, name: 'n', phone: '9111111111' })) && w.db.rows.length === 3 },
  'lead.edit': { 'edit a lead': async w => { await w.U('PUT', `/rows/${w.r1.id}`, { status: 'Contacted' }); return w.R(w.r1.id).status === 'Contacted'; }, 'edit cells': async w => { await w.U('POST', '/rows/cells', { changes: [{ id: w.r1.id, patch: { name: 'zz' } }] }); return w.R(w.r1.id).name === 'zz'; } },
  'lead.bulk': { 'bulk update': async w => { await w.U('POST', '/rows/batch', { ids: [w.r1.id, w.r2.id], action: 'update', patch: { status: 'Contacted' } }); return w.R(w.r2.id).status === 'Contacted'; } },
  'lead.assign': { 'assign in bulk': async w => { await w.U('POST', '/rows/batch', { ids: [w.r1.id], action: 'assign', patch: { owner: w.mate.id } }); return w.R(w.r1.id).owner === w.mate.id; }, 'assign a lead': async w => { await w.U('PUT', `/rows/${w.r1.id}`, { owner: w.mate.id }); return w.R(w.r1.id).owner === w.mate.id; } },
  'lead.import': { 'connect a file': async w => good(await w.U('POST', `/businesses/${w.biz.id}/sources`, { type: 'csv', name: 'f', fileName: 'f.csv', heads: ['Name', 'Phone'], rows: [['a', '9222222222']] })), 'import rows': async w => good(await w.U('POST', '/rows/bulk', { sheetId: w.sh.id, source: 'import', rows: [{ name: 'i', phone: '9333333333' }] })), 'sync a sheet from a file': async w => good(await w.U('POST', `/sheets/${w.sh.id}/sync`, { mode: 'add', heads: ['Name'], rows: [{ name: 'q', phone: '9444444444' }] })), 'open imported sources': async w => good(await w.U('GET', `/businesses/${w.biz.id}/sources`)) },
  'appt.create': { 'arrange an appointment': async w => good(await w.U('POST', '/appts', { rid: w.r1.id, at: Date.now() + D, status: 'Scheduled' })) },
  'appt.edit': { 'change an appointment': async w => { const a = await w.must('POST', '/appts', { rid: w.r1.id, at: Date.now() + D, status: 'Scheduled', by: w.me.id }); return good(await w.U('PUT', `/appts/${(a.appt || a).id}`, { status: 'Confirmed' })); } },
  'appt.changeBy': { 'change Appointed by': async w => { const a = await w.must('POST', '/appts', { rid: w.r1.id, at: Date.now() + D, status: 'Scheduled', by: w.me.id }); return good(await w.U('PUT', `/appts/${(a.appt || a).id}`, { by: w.mate.id, reason: 'x' })); } },
  'conv.create': { 'mark converted': async w => good(await w.U('POST', '/convs', { rid: w.r1.id, value: 1000, by: w.me.id })) },
  'conv.changeBy': { 'convert in another name': async w => good(await w.U('POST', '/convs', { rid: w.r1.id, value: 1000, by: w.mate.id })) },
  'conv.reverse': { 'reverse a conversion': async w => { await conv(w); return good(await w.U('POST', `/convs/${w.db.convs[0].id}/reverse`, { reason: 'x' })); } },
  'fin.viewBudget': { 'see the budget': async w => (await w.boot()).rows.find(r => r.id === w.r1.id).budget === 500 },
  'fin.editBudget': { 'change the budget': async w => { await w.U('PUT', `/rows/${w.r1.id}`, { budget: 700 }); return w.R(w.r1.id).budget === 700; } },
  'fin.viewDeal': { 'see the deal value': async w => (await w.boot()).rows.find(r => r.id === w.r1.id).price === 900 },
  'fin.editDeal': { 'change a conversion value': async w => { await conv(w); await w.set({ 'fin.editDeal': w.on, 'conv.create': true, 'comm.approve': true }); return good(await w.U('PUT', `/convs/${w.db.convs[0].id}`, { value: 2000, reason: 'x' })); }, 'change the deal value in the sheet': async w => { await w.set({ 'fin.editDeal': w.on, 'fin.viewDeal': true }); await w.U('PUT', `/rows/${w.r1.id}`, { price: 1234 }); return w.R(w.r1.id).price === 1234; } },
  'comm.viewOwn': { 'see own commission': async w => { await conv(w); return ((await w.boot()).comms || []).length > 0; } },
  'comm.viewAll': { 'see others’ commission': async w => { await conv(w, w.mate.id); return ((await w.boot()).comms || []).length > 0; } },
  'comm.approve': { 'approve commission': async w => { await conv(w); return good(await w.U('POST', `/comms/${w.db.comms[0].id}/approve`)); } },
  'comm.pay': { 'record a commission payment': async w => { await conv(w); const c = w.db.comms[0]; await w.must('POST', `/comms/${c.id}/approve`); return good(await w.U('POST', `/comms/${c.id}/pay`, { uid: w.me.id, amount: 1, date: Date.now(), at: Date.now(), method: 'UPI', mode: 'UPI' })); } },
  'fu.edit': { 'schedule a follow-up': async w => good(await w.U('POST', '/fus', { rid: w.r1.id, at: Date.now() + D })) },
  'fu.delete': { 'cancel a follow-up': async w => { await w.must('POST', '/fus', { rid: w.r1.id, at: Date.now() + D }); return good(await w.U('POST', `/fus/${w.db.fus.find(f => f.status === 'pending').id}/cancel`)); }, 'clear the follow-up in the sheet': async w => { await w.must('POST', '/fus', { rid: w.r1.id, at: Date.now() + D }); await w.U('PUT', `/rows/${w.r1.id}`, { followUp: null }); return !w.R(w.r1.id).followUp; } },
  'lists.edit': { 'change status options': async w => good(await w.U('PUT', `/businesses/${w.biz.id}/cfg`, { status: ['New', 'Won', 'Lost', 'Mine'] })) },
  'perf.viewAll': { 'see everyone’s performance': async w => { const r = await w.U('GET', `/businesses/${w.biz.id}/perf`); return good(r) && JSON.stringify(r.body).includes(w.mate.id); } },
  'perf.viewOwn': { 'see own performance': async w => { await w.set({ 'perf.viewOwn': w.on, 'perf.viewAll': false }); return good(await w.U('GET', `/businesses/${w.biz.id}/perf`)); } },
};
(async () => {
  let pass = 0, fail = 0;
  for (const role of ['manager', 'staff']) for (const [key, acts] of Object.entries(T)) for (const [what, f] of Object.entries(acts)) for (const on of [false, true]) {
    let got; try { const w = await world(role, key, on); w.on = on; got = await f(w); } catch (e) { got = 'ERROR ' + e.message; }
    if (got === on) pass++; else { fail++; console.log(`FAIL: ${role} · ${key} ${on ? 'ON' : 'OFF'} · ${what} → ${got === true ? 'allowed' : got === false ? 'blocked' : got}`); }
  }
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
  for (const role of ['manager', 'staff']) {
    // deleting leads has no switch: only the business admin deletes, whatever was saved before
    let w = await world(role, 'lead.delete', true); await w.U('POST', '/rows/batch', { ids: [w.r1.id], action: 'delete' });
    ok(w.R(w.r1.id) && !w.R(w.r1.id).deleted, role + ' cannot delete a lead'); ok(!(await w.boot()).actions.some(a => a.key === 'lead.delete'), 'no Delete leads switch on the permissions screen');
    // everyday work still allowed with the deal value and cancel switches off
    w = await world(role, 'fu.delete', false); await w.set({ 'fu.delete': false, 'fin.editDeal': false, 'fin.viewDeal': true }); const at = Date.now() + D;
    ok(good(await w.U('PUT', `/rows/${w.r1.id}`, { followUp: at })) && w.R(w.r1.id).followUp === at, role + ' sets a follow-up');
    ok(good(await w.U('PUT', `/rows/${w.r1.id}`, { followUp: at + D })) && w.R(w.r1.id).followUp === at + D, role + ' moves a follow-up');
    await w.U('POST', '/rows/cells', { changes: [{ id: w.r1.id, patch: { followUp: null, name: 'kept' } }] }); ok(w.R(w.r1.id).followUp === at + D && w.R(w.r1.id).name === 'kept', role + ': emptying is refused, the rest of the edit is saved');
    await w.U('POST', '/rows/batch', { ids: [w.r1.id], action: 'update', patch: { followUp: null } }); ok(w.R(w.r1.id).followUp === at + D, role + ' cannot remove follow-ups in bulk');
    ok(good(await w.U('PUT', `/rows/${w.r1.id}`, { followUp: '', fuDone: true, price: 900, status: 'Contacted', note: 'done' })) && !!w.R(w.r1.id).fuDone, role + ' marks a follow-up done (deal value sent back unchanged)');
    const n = (await w.U('POST', '/rows', { sheetId: w.sh.id, name: 'new', phone: '9555555555', price: 5 })).body; ok(n && w.R(n.id) && w.R(n.id).price == null, role + ' adds a lead, without a deal value');
    ok(good(await w.U('POST', '/convs', { rid: w.r2.id, value: 1000, by: w.me.id })), role + ' still enters the deal value when converting');
  }
  console.log(`switches: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
