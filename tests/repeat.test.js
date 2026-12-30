// Same number again: decided by the phone number only, the first lead's comment and details are copied, admin options.  node tests/repeat.test.js
const { createCore } = require('../public/js/core.js');
let ok = 0, bad = 0; const is = (n, c) => { if (c) ok++; else { bad++; console.log('  ✗ ' + n); } };
(async () => {
  let list = []; const db = {}, c = createCore(db, { integrations: { rarevo: { summary: async () => ({}), contacts: async () => list, messages: async () => [] } } });
  db.users.push({ id: 'a', name: 'Admin', username: 'admin', role: 'super', businessId: '' });
  const A = async (m, p, b) => { const r = await c.handle(m, p, b || {}, db.users[0]); if (r.status >= 400) throw new Error(m + ' ' + p + ': ' + JSON.stringify(r.body)); return r.body; };
  const b = (await A('POST', '/businesses', { name: 'Biz' })).business, x = db.businesses.find(q => q.id === b.id), R = id => db.rows.find(r => r.id === id); x.rarevo = { url: 'http://x', key: 'k', password: 'p', status: 'ok' };
  db.users.push({ id: 's', name: 'Asha', username: 's', role: 'staff', businessId: b.id });
  const S0 = await A('POST', '/sheets', { businessId: b.id, name: 'One' }), one = S0.id || S0.sheet.id, S1 = await A('POST', '/sheets', { businessId: b.id, name: 'Raw' }), raw = db.sheets.find(q => q.id === (S1.id || S1.sheet.id));
  raw.columns = [{ id: 'cn', name: 'Name', type: 'text' }, { id: 'cp', name: 'Number', type: 'text' }, { id: 'cc', name: 'Comments', type: 'text' }, { id: 'c2', name: 'Comments (2)', type: 'text' }]; raw.master = { on: true, raw: true, map: { cn: 'name', cp: 'phone', cc: 'notes' } };
  const add = async (sheetId, o) => R((await A('POST', '/rows', { sheetId, ...o })).id);
  const first = await add(raw.id, { data: { cn: 'Ravi', cp: '9876500001', cc: 'wants a website', c2: 'call after 5' } }); await A('PUT', '/rows/' + first.id, { owner: 's', priority: 'Hot', status: 'Contacted' });
  is('first lead', first.phone === '9876500001' && first.status === 'Contacted');
  // typed by hand
  let r = await add(one, { name: 'Someone else', phone: '+91 98765 00001' }); is('typed: Repeated by number', r.status === 'Repeated' && r.dupOf === first.id); is('comment copied, also the second comment column', r.notes.includes('wants a website') && r.notes.includes('call after 5') && r.notes.includes('Raw')); is('details copied', r.owner === 's' && r.priority === 'Hot'); is('name stays', r.name === 'Someone else');
  is('in the history', db.hist.some(h => h.rid === r.id && h.k === 'status' && h.n === 'Repeated') && db.hist.some(h => h.rid === r.id && h.k === 'notes'));
  is('first lead unchanged', first.status === 'Contacted' && first.notes === 'wants a website');
  await A('PUT', '/rows/' + first.id, { priority: 'Cold' }); is('copied once only', r.notes.split('wants a website').length === 2);
  // same name or e-mail is not a repeat
  r = await add(one, { name: 'Ravi', phone: '9876500002', email: 'q@w.co' }); is('same name, other number: New', r.status === 'New' && !r.dupOf && !r.notes); r = await add(one, { name: 'Ravi' }); is('same name, no number: New', r.status === 'New');
  await A('PUT', '/rows/' + r.id, { phone: '9876500001' }); is('number typed later is checked', r.status === 'Repeated' && r.notes.includes('wants a website'));
  await A('PUT', '/rows/' + r.id, { phone: '9876500009' }); is('number corrected: no longer Repeated', r.status === 'New' && !r.dupOf);
  // the new row has its own comment: it stays, and the sheet's Comments column shows both
  r = await add(raw.id, { data: { cn: 'R', cp: '9876500001', cc: 'own words' } }); is('own comment stays', r.notes.startsWith('own words') && r.notes.includes('wants a website')); is('written in the sheet too', r.data.cc === r.notes && r.status === 'Repeated');
  // decided in the master sheet: the same row shows it in its sheet
  await A('POST', '/rows/cells', { via: 'master', changes: [{ id: r.id, patch: { status: 'Contacted' } }] }); await A('PUT', '/rows/' + first.id, { priority: 'Warm' }); is('a status chosen in the master stays', r.status === 'Contacted');
  // upload, website form, WhatsApp
  let q = R((await A('POST', '/rows/bulk', { sheetId: one, source: 'import', rows: [{ name: 'Up', phone: '9876500001', source: 'Excel' }], dedupe: false })).rows[0].id); is('uploaded', q.status === 'Repeated' && q.notes.includes('wants a website'));
  const f = await A('POST', '/forms', { businessId: b.id, name: 'Web', sheetId: one }), form = f.form || f, n = db.rows.length; const fl = db.forms.find(z => z.id === form.id); const vals = {}; (fl.fields || []).forEach(z => { vals[z.key || z.k || z.id || z.map] = /phone/i.test(JSON.stringify(z)) ? '9876500001' : /email/i.test(JSON.stringify(z)) ? '' : 'Web person'; }); const dk = x.dupe; x.dupe = { match: ['phone'], mode: 'new', scope: 'business' };
  c.publicSubmit(form.id, vals, {}); q = db.rows.slice(n).find(z => z.phone.endsWith('9876500001')); if (q) is('website form, at once', q.status === 'Repeated' && q.notes.includes('wants a website')); else is('website form made a row', dbg(vals)); x.dupe = dk;
  list = [{ number: '919876500001', name: 'Wa', lastMessage: 'hi', lastAt: Date.now(), firstAt: Date.now(), tags: [], category: '', ad: null }]; await A('POST', `/businesses/${b.id}/rarevo/sync`); q = db.rows.find(z => z.ref === 'wa:9876500001'); is('WhatsApp', q && q.status === 'Repeated' && q.notes.includes('wants a website') && q.owner === 's');
  // a repeat nobody has gets the person when the first lead is given to somebody; a repeat with its own person stays
  db.users.push({ id: 's2', name: 'Bina', username: 's2', role: 'staff', businessId: b.id }); const f1 = await add(one, { name: 'F', phone: '9876511111' }), r1 = await add(one, { name: 'R1', phone: '98765 11111' }), r2 = await add(raw.id, { data: { cn: 'R2', cp: '9876511111' } }); await A('PUT', '/rows/' + r2.id, { owner: 's2' });
  is('repeat of a lead without a person: nobody', r1.status === 'Repeated' && !r1.owner && !f1.owner); await A('PUT', '/rows/' + f1.id, { owner: 's' }); is('given with the first lead', r1.owner === 's' && r1.asg.how === 'Same person as the first lead' && db.hist.some(h => h.rid === r1.id && h.k === 'owner' && h.n === 's')); is('its own person stays', r2.owner === 's2');
  await A('PUT', '/rows/' + r1.id, { owner: '' }); is('taken away by hand: stays without', !r1.owner); const r3 = await add(one, { name: 'R3', phone: '9876511111' }); is('a new repeat goes to the first person', r3.owner === 's'); await A('PUT', '/rows/' + r1.id, { owner: 's2' }); is('given to somebody else by hand', r1.owner === 's2' && f1.owner === 's');
  { db.repOwn = 0; r1.owner = ''; await createCore(db, {}).handle('GET', '/bootstrap', {}, db.users[0]); await new Promise(z => setTimeout(z, 50)); is('older repeats without a person, once', r1.owner === 's' && r2.owner === 's2' && db.repOwn === 1); }
  // options
  await A('PUT', '/businesses/' + b.id, { repCopy: false }); r = await add(one, { name: 'N', phone: '9876500001' }); is('copy off', r.status === 'Repeated' && !r.notes && !r.owner);
  await A('PUT', '/businesses/' + b.id, { repMark: false, repCopy: true }); r = await add(one, { name: 'N', phone: '9876500001' }); is('mark off', r.status === 'New' && !r.notes);
  is('member cannot switch', (await c.handle('PUT', '/businesses/' + b.id, { repCol: false }, db.users[1])).status >= 400 || x.repCol === undefined); const p = await A('PUT', '/businesses/' + b.id, { repCol: false }); is('option reaches the page', JSON.stringify(p).includes('"repCol":false'));
  console.log(`repeat: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('Error', e); process.exit(1); });
function dbg(v) { console.log(v); return false; }
