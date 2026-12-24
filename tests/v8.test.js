// v8 business-logic tests: permissions, appointments, conversions, commission maths, payments, follow-up sync, masking, audit.
// Runs against a server started on a FRESH seed (tests/seed.js):  node tests/v8.test.js http://localhost:4112
const BASE = process.argv[2] || 'http://localhost:4112';
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
function client() {
  let ck = '';
  return async (m, p, b) => {
    const r = await fetch(BASE + '/api' + p, { method: m, headers: { 'Content-Type': 'application/json', ...(ck ? { Cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
    let j = {}; try { j = await r.json(); } catch {}
    return { s: r.status, j };
  };
}
(async () => {
  const A = client(), O = client(), M = client(), S = client(), S2 = client(), V = client();
  await A('POST', '/login', { login: 'admin', password: 'admin123' });
  await O('POST', '/login', { login: 'varrun-bags.admin', password: 'pass1234' });
  await M('POST', '/login', { login: 'varrun-bags.maya', password: 'pass1234' });
  await S('POST', '/login', { login: 'varrun-bags.sam', password: 'pass1234' });
  await V('POST', '/login', { login: 'varrun-bags.vik', password: 'pass1234' });
  const ob = (await O('GET', '/bootstrap')).j, bid = ob.businesses[0].id, sheet = ob.sheets.find(s => s.businessId === bid);
  const U = Object.fromEntries(ob.users.map(u => [u.username, u])), sam = U['varrun-bags.sam'], maya = U['varrun-bags.maya'];
  // a second team member
  const tm = await O('POST', '/users', { name: 'Ravi Closer', role: 'staff', password: 'pass12345', username: 'ravi' });
  ok(tm.s === 200, 'owner adds a second team member');
  const ravi = tm.j; await A('POST', '/users/' + ravi.id + '/credentials', { action: 'reset' });
  // defaults
  ok(ob.cfg[bid].commission.rate === 10 && ob.cfg[bid].commission.apptShare === 10, 'default commission 10% split 10 / 90 (booked 1%, closure 9%)');
  ok(ob.can[bid]['comm.approve'] === true, 'business admin can approve commission by default');
  const sb = (await S('GET', '/bootstrap')).j;
  ok(sb.can[bid]['lead.add'] === true && sb.can[bid]['comm.viewAll'] === false && sb.can[bid]['fin.viewDeal'] === false, 'team member default permissions');
  const vb = (await V('GET', '/bootstrap')).j;
  ok(Object.entries(vb.can[bid]).filter(([k, v]) => v && !/view|export/.test(k)).length === 0, 'viewer has no write actions');
  // a lead owned by sam
  const lead = (await O('POST', '/rows', { sheetId: sheet.id, name: 'Commission test client', owner: sam.id, budget: 150000 })).j;
  ok(lead.budget === 150000, 'client budget stored on the lead');
  // budget hidden from people without fin.viewBudget (viewer has it off)
  const vr = (await V('GET', '/bootstrap')).j.rows.find(r => r.id === lead.id);
  ok(!vr || vr.budget === null, 'viewer does not receive the client budget');
  // appointment by sam
  const ap = await S('POST', '/appts', { rid: lead.id, at: Date.now() - 864e5, type: 'In person', location: 'Office' });
  ok(ap.s === 200 && ap.j.by === sam.id, 'team member arranges an appointment (appointed by = self)');
  ok((await S('POST', '/appts', { rid: lead.id, at: Date.now(), by: ravi.id })).s === 403, 'team member cannot set someone else as “appointed by”');
  ok((await V('POST', '/appts', { rid: lead.id, at: Date.now() })).s === 403, 'viewer cannot create appointments');
  ok((await S('PUT', '/appts/' + ap.j.id, { status: 'Completed', outcome: 'Interested' })).j.status === 'Completed', 'complete the appointment');
  ok((await M('PUT', '/appts/' + ap.j.id, { by: ravi.id })).s === 400, 'changing “appointed by” needs a reason');
  // conversion by ravi (manager records it on his behalf)
  ok((await M('POST', '/convs', { rid: lead.id, by: ravi.id })).s === 400, 'final deal value is required');
  const cv = await M('POST', '/convs', { rid: lead.id, by: ravi.id, value: 100000 });
  ok(cv.s === 200, 'conversion recorded');
  ok(cv.j.comm === null, 'a manager without commission permission does not see the amounts');
  cv.j.comm = (await O('GET', '/bootstrap')).j.comms.find(c => c.convId === cv.j.conv.id);
  ok(cv.j.comm.total === 10000, '₹1,00,000 × 10% = ₹10,000 commission');
  const la = cv.j.comm.lines.find(l => l.role === 'appointment'), lc = cv.j.comm.lines.find(l => l.role === 'conversion');
  ok(la && la.uid === sam.id && la.amount === 1000, 'appointment booker gets ₹1,000 (1% of the deal)');
  ok(lc && lc.uid === ravi.id && lc.amount === 9000, 'closure POC gets ₹9,000 (9% of the deal)');
  ok(cv.j.comm.status === 'Pending approval' && cv.j.comm.snapshot.rate === 10, 'commission pending approval with rate snapshot');
  ok(cv.j.row.status === 'Won' && cv.j.row.budget === 150000, 'lead marked Won; client budget kept separate from deal value');
  ok((await M('POST', '/convs', { rid: lead.id, by: ravi.id, value: 5 })).s === 409, 'a lead cannot have two active conversions');
  // visibility of commission
  const sComm = (await S('GET', '/bootstrap')).j.comms.find(c => c.convId === cv.j.conv.id);
  ok(sComm && sComm.own && sComm.lines.length === 1 && sComm.total === 1000, 'team member sees only their own commission share');
  // config change does not change existing commission (snapshot)
  ok((await M('PUT', '/businesses/' + bid + '/cfg', { commission: { rate: 20, apptShare: 50 } })).s === 403, 'manager cannot change commission settings');
  ok((await O('PUT', '/businesses/' + bid + '/cfg', { commission: { rate: 20, apptShare: 50 } })).s === 403, 'business admin cannot change commission unless RAREVO allows it');
  ok((await A('PUT', '/businesses/' + bid + '/cfg', { commission: { rate: 12, apptShare: 40 } })).s === 200, 'system admin sets business commission 12% · 40/60');
  ok((await A('PUT', '/businesses/' + bid + '/cfg', { commission: { rate: 10, apptShare: 130 } })).s === 400, 'shares outside 0–100 are refused');
  const ob2 = (await O('GET', '/bootstrap')).j; ok(ob2.comms.find(c => c.convId === cv.j.conv.id).total === 10000, 'old commission keeps its snapshot after a rate change');
  // approval + payments
  const cmId = cv.j.comm.id;
  ok((await S('POST', '/comms/' + cmId + '/approve')).s === 403, 'team member cannot approve commission');
  ok((await O('POST', '/comms/' + cmId + '/pay', { amount: 100 })).s === 400, 'cannot pay before approval');
  ok((await O('POST', '/comms/' + cmId + '/approve')).j.status === 'Approved', 'business admin approves');
  const p1 = await O('POST', '/comms/' + cmId + '/pay', { amount: 4000, ref: 'UPI-1' }); ok(p1.j.status === 'Partially paid', 'partial payment → Partially paid');
  ok((await O('POST', '/comms/' + cmId + '/pay', { amount: 7000 })).s === 400, 'cannot pay more than is due');
  ok((await O('POST', '/comms/' + cmId + '/pay', { amount: 6000 })).j.status === 'Paid', 'remaining payment → Paid');
  // same person arranged and converted → one combined line; new rate 12% applies to new conversions
  const lead2 = (await O('POST', '/rows', { sheetId: sheet.id, name: 'Solo client', owner: sam.id })).j;
  await S('POST', '/appts', { rid: lead2.id, at: Date.now() - 3600e3, status: 'Completed' });
  const cv2 = await S('POST', '/convs', { rid: lead2.id, value: 100000 });
  ok(cv2.s === 200 && cv2.j.comm.lines.length === 1 && cv2.j.comm.lines[0].role === 'both' && cv2.j.comm.lines[0].amount === 12000, 'same person: one combined line at the new 12% rate');
  // no appointment → fallback 100% to conversion POC
  const lead3 = (await O('POST', '/rows', { sheetId: sheet.id, name: 'Walk-in', owner: sam.id })).j;
  const cv3 = await O('POST', '/convs', { rid: lead3.id, by: ravi.id, value: 50000 });
  ok(cv3.j.comm.lines.length === 1 && cv3.j.comm.lines[0].uid === ravi.id && cv3.j.comm.lines[0].amount === 6000, 'no appointment: full commission to the conversion POC');
  // reversal
  ok((await M('POST', '/convs/' + cv3.j.conv.id + '/reverse', { reason: 'Client cancelled' })).s === 403, 'manager cannot reverse by default');
  ok((await O('POST', '/convs/' + cv3.j.conv.id + '/reverse', {})).s === 400, 'reversal needs a reason');
  ok((await O('POST', '/convs/' + cv3.j.conv.id + '/reverse', { reason: 'Client cancelled' })).s === 200, 'business admin reverses');
  ok((await O('GET', '/bootstrap')).j.comms.find(c => c.convId === cv3.j.conv.id).status === 'Reversed', 'its commission becomes Reversed');
  ok((await O('POST', '/convs', { rid: lead3.id, by: ravi.id, value: 40000 })).s === 200, 'a reversed lead can be converted again');
  // permission builder: give sam fin.viewDeal individually; take lead.delete off managers
  const pr = await O('PUT', '/businesses/' + bid + '/perms', { role: { manager: { 'lead.delete': false }, viewer: { 'lead.add': true } }, user: { [sam.id]: { 'fin.viewDeal': true } } });
  ok(pr.s === 200, 'save permissions');
  ok((await S('GET', '/bootstrap')).j.can[bid]['fin.viewDeal'] === true, 'individual override applies');
  ok((await V('GET', '/bootstrap')).j.can[bid]['lead.add'] === false, 'viewers can never be given write actions');
  ok((await M('GET', '/bootstrap')).j.can[bid]['lead.delete'] === false, 'role default changed for managers');
  ok((await S('PUT', '/businesses/' + bid + '/perms', {})).s === 403, 'team member cannot change permissions');
  // employee access: one call sets actions + sheet + column access for one person
  const lead9 = (await O('POST', '/rows', { sheetId: sheet.id, name: 'Access test', owner: sam.id, phone: '9000000001' })).j;
  const ea = await O('PUT', '/businesses/' + bid + '/employee-access', { uid: sam.id, perms: { 'lead.delete': true, 'lead.edit': true }, sheets: { [sheet.id]: 'view' }, cols: { [sheet.id]: { phone: 'hide', email: 'view' } } });
  ok(ea.s === 200, 'save employee access');
  const sb2 = (await S('GET', '/bootstrap')).j;
  ok(sb2.can[bid]['lead.delete'] === false, 'no delete permission for an employee: only the business admin deletes');
  ok(sb2.rows.find(r => r.id === lead9.id).phone === '', 'hidden column is not sent to the employee');
  ok((await S('PUT', '/rows/' + lead9.id, { email: 'x@y.z' })).j.email !== 'x@y.z', 'view-only column cannot be edited');
  ok((await S('PUT', '/rows/' + lead9.id, { notes: 'ok' })).j.notes === 'ok', 'editable column can be edited');
  await O('PUT', '/businesses/' + bid + '/employee-access', { uid: sam.id, perms: { 'lead.edit': false, 'lead.delete': true } });
  ok((await S('PUT', '/rows/' + lead9.id, { notes: 'nope' })).s === 403, 'edit permission off → edits refused');
  ok((await S('DELETE', '/rows/' + lead9.id)).s === 403, 'only the business admin deletes: team member still cannot delete with the permission on');
  ok((await V('PUT', '/businesses/' + bid + '/employee-access', { uid: sam.id, perms: {} })).s === 403, 'only admins change employee access');
  await O('PUT', '/businesses/' + bid + '/employee-access', { uid: sam.id, perms: { 'fin.viewDeal': true }, sheets: {}, cols: { [sheet.id]: { phone: '', email: '' } } });
  // follow-up sync
  await S('PUT', '/rows/' + lead2.id, { followUp: Date.now() + 864e5 });
  let fu = (await S('GET', '/businesses/' + bid + '/fus?status=pending')).j.fus.filter(f => f.rid === lead2.id);
  ok(fu.length === 1, 'setting Next follow-up creates one follow-up record');
  await S('PUT', '/rows/' + lead2.id, { followUp: Date.now() + 2 * 864e5 });
  fu = (await S('GET', '/businesses/' + bid + '/fus')).j.fus.filter(f => f.rid === lead2.id);
  ok(fu.length === 1 && fu[0].hist.some(h => h.action === 'rescheduled'), 'changing it reschedules the same record (with history)');
  const done = await S('POST', '/fus/' + fu[0].id + '/complete', { notes: 'Called, sent quote', next: Date.now() + 5 * 864e5 });
  ok(done.s === 200 && done.j.fu.status === 'done', 'complete a follow-up');
  ok((await S('GET', '/businesses/' + bid + '/fus?status=pending')).j.fus.filter(f => f.rid === lead2.id).length === 1, 'completing with a next date schedules the next follow-up');
  // performance + finance (server side)
  const pf = (await O('GET', '/businesses/' + bid + '/perf')).j.people;
  const ps = pf.find(p => p.uid === sam.id), prv = pf.find(p => p.uid === ravi.id);
  ok(ps && ps.appts === 2 && ps.convFromAppts === 2 && ps.commAppt === 1000, 'POC performance: appointments + appointment commission');
  ok(prv && prv.converted === 2 && prv.commConv === 9000 + 4800, 'POC performance: conversions + conversion commission');
  const sp = (await S('GET', '/businesses/' + bid + '/perf')).j.people; ok(sp.length === 1 && sp[0].uid === sam.id, 'team member sees only own performance');
  const fin = (await O('GET', '/businesses/' + bid + '/finance')).j;
  ok(fin.deal === 100000 + 100000 + 40000 && fin.comm.paid === 10000, 'finance report: deal value from conversions, paid commission');
  ok(fin.budget >= 150000 && fin.deal !== fin.budget, 'client budget reported separately from deal value');
  ok((await V('GET', '/businesses/' + bid + '/finance')).s === 403, 'viewer cannot see finance');
  // audit
  const au = (await A('GET', '/audit')).j.items;
  ok(au.some(a => /Commission approved/.test(a.what)) && au.some(a => /Conversion reversed/.test(a.what)) && au.some(a => /Changed permissions/.test(a.what)), 'financial and permission changes are audited');
  // business isolation
  const other = ob.businesses[1] ? null : null; const ab = (await A('GET', '/bootstrap')).j, bid2 = ab.businesses.find(b => b.id !== bid).id;
  const oLead = (await A('POST', '/rows', { sheetId: ab.sheets.find(s => s.businessId === bid2).id, name: 'Other' })).j;
  ok((await O('POST', '/convs', { rid: oLead.id, value: 1000 })).s === 403, 'cannot convert another business lead');
  ok((await O('GET', '/businesses/' + bid2 + '/finance')).s === 403, 'cannot read another business finance');
  console.log(`${pass} passed, ${fail} failed`); out.forEach(x => console.log(x));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
