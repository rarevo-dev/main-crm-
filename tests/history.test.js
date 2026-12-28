// every change to a record leaves history (who, old, new) and moves its "last update"
const { createCore, hasComment } = require('../public/js/core.js');
let ok = 0, bad = 0; const is = (n, c) => { if (c) ok++; else { bad++; console.log('FAIL ' + n); } };
(async () => {
  const db = {}, c = createCore(db, {}); db.users.push({ id: 'a', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const as = u => async (m, p, b) => { const [path, q] = p.split('?'); const r = await c.handle(m, path, b || {}, u, new URLSearchParams(q || '')); return r; };
  const adm = as(db.users[0]), A = async (m, p, b) => { const r = await adm(m, p, b); if (r.status >= 400) throw new Error(m + ' ' + p + ' ' + JSON.stringify(r.body)); return r.body; };
  const b = (await A('POST', '/businesses', { name: 'B', main: 'marketing' })).business, x = db.businesses[0];
  const sh = await A('POST', '/sheets', { businessId: b.id, name: 'S', columns: [{ name: 'Comments', type: 'text' }] }), col = sh.columns[0].id;
  const r = await A('POST', '/rows', { sheetId: sh.id, name: 'R', phone: '9876543210' }), R = () => db.rows.find(q => q.id === r.id), cat = x.masterCols.find(q => q.fx === 'category');
  const T = async (name, key, f) => { R().eBy = 'someone'; const h = db.hist.length; await new Promise(z => setTimeout(z, 3)); const t = Date.now(); await f(); const n = db.hist.slice(h); is(name + ': history', n.some(q => q.k === key && q.by === 'Admin' && q.rid === r.id)); is(name + ': last update', R().eBy === 'Admin' && R().eAt >= t && R().updated >= t); };
  db.hist = db.hist || [];
  await T('cell', 'd:' + col, () => A('POST', '/rows/cells', { changes: [{ id: r.id, patch: { data: { [col]: 'called' } } }] }));
  await T('master column', 'm:' + cat.id, () => A('PUT', '/rows/' + r.id, { m: { [cat.id]: cat.options[0] } }));
  await T('colour', 'color', () => A('PUT', '/rows/' + r.id, { color: 'red' }));
  await T('follow-up', 'followUp', () => A('PUT', '/rows/' + r.id, { followUp: Date.now() + 1e7 }));
  const fu = db.fus.find(f => f.rid === r.id && f.status === 'pending');
  await T('follow-up completed', 'fuDone', () => A('POST', `/fus/${fu.id}/complete`, { notes: 'spoke' }));
  let ap, cv; await T('appointment', 'x:Appointment', async () => { ap = await A('POST', '/appts', { rid: r.id, at: Date.now() + 1e8 }); });
  await T('appointment result', 'x:Appointment status', () => A('PUT', '/appts/' + ap.id, { status: 'Completed' }));
  await T('deal', 'v:Deal value', async () => { cv = (await A('POST', '/convs', { rid: r.id, value: 1000, by: 'a', payInit: 200 })).conv; });
  await T('payment', 'v:Initial payment', () => A('PUT', `/convs/${cv.id}/plan`, { payInit: 500 }));
  await T('deal corrected', 'v:Deal value', () => A('PUT', '/convs/' + cv.id, { value: 1500, reason: 'x' }));
  is('the lead shows the corrected deal value', R().price === 1500);
  const n0 = db.hist.length; await A('PUT', `/convs/${cv.id}/plan`, { payInit: 500 }); is('saving without a change adds nothing', !db.hist.slice(n0).some(q => q.k === 'v:Initial payment'));
  const cm = db.comms.find(q => q.convId === cv.id); await T('commission', 'c:Commission', async () => { cm.status = 'Pending approval'; await A('POST', `/comms/${cm.id}/approve`); });
  await T('commission paid', 'c:Commission paid', () => A('POST', `/comms/${cm.id}/pay`, { amount: 10 }));
  await T('reversed', 'x:Conversion', () => A('POST', `/convs/${cv.id}/reverse`, { reason: 'x' }));
  // a team member sees the history of the own lead, without money that is hidden from them
  db.users.push({ id: 's', name: 'Staff', username: 's', role: 'staff', businessId: b.id }); R().owner = 's';
  const h = (await as(db.users.find(u => u.id === 's'))('GET', `/rows/${r.id}/history`)); is('member may open it', h.status < 400);
  const staffDeal = x.perms && x.perms.role && x.perms.role.staff && x.perms.role.staff['fin.viewDeal']; if (!staffDeal) is('deal money is hidden', !h.body.items.some(q => q.k.startsWith('v:')));
  is('commission is hidden', !h.body.items.some(q => q.k.startsWith('c:')));
  // closing a lead closes its follow-up record; a commented lead is not "not called"
  const r2 = await A('POST', '/rows', { sheetId: sh.id, name: 'Q', phone: '9876543211' }); await A('PUT', '/rows/' + r2.id, { followUp: Date.now() + 1e7 }); await A('PUT', '/rows/' + r2.id, { status: 'Junk' });
  is('junk closes the follow-up', !db.fus.some(f => f.rid === r2.id && f.status === 'pending'));
  const q = db.rows.find(y => y.id === r2.id), S = db.sheets.find(y => y.id === sh.id); is('no comment', !hasComment(q, S)); q.data[col] = 'busy'; is('comment', hasComment(q, S));
  // changes from a connected sheet are kept too, under the sheet's name, without "last update" of a person
  q.eBy = 'Admin'; const n1 = db.hist.length; await as({ id: 'system', name: 'Live sheet', role: 'super', businessId: '' })('PUT', '/rows/' + r2.id, { name: 'Q2' });
  is('sheet change in history', db.hist.slice(n1).some(y => y.k === 'name' && y.by === 'Live sheet')); is('person stays', q.eBy === 'Admin');
  db.fus.push({ id: 'old', bid: b.id, rid: r2.id, status: 'pending', at: 1, hist: [] }); createCore(db, {}); is('leftover follow-up is closed on start', db.fus.find(f => f.id === 'old').status !== 'pending');
  console.log(`history: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('Error', e); process.exit(1); });
