// Team members see only their own leads; monthly WhatsApp sheets and Repeated leads:  node tests/ownleads.test.js
const path = require('path'), crypto = require('crypto');
const { createCore } = require(path.join(__dirname, '..', 'public/js/core.js'));
let pass = 0, fail = 0; const out = []; const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
const RealNow = Date.now; let T = Date.UTC(2026, 11, 20, 6); Date.now = () => T;
(async () => {
  const hash = p => 'x:' + p, check = (p, s) => s === 'x:' + p; let list = [];
  const db = {}; const core = createCore(db, { hash, check, newSid: () => crypto.randomBytes(16).toString('hex'), sidKey: r => r, integrations: { rarevo: { summary: async () => ({}), contacts: async () => list, messages: async () => [{ text: 'hi' }] } } });
  db.users.push({ id: 'u_admin', name: 'Admin', username: 'admin', role: 'super', businessId: '', password: hash('admin123') });
  const as = u => (m, p, b) => core.handle(m, p, b || {}, u), A = as(db.users[0]);
  const b = (await A('POST', '/businesses', { name: 'Biz' })).body.business, x = db.businesses.find(q => q.id === b.id);
  x.rarevo = { url: 'http://x', key: 'k', password: 'p', status: 'ok' };
  const mk = async (name, role) => { const id = (await A('POST', '/users', { name, role, businessId: b.id, password: 'Pass-1234' })).body.id; return db.users.find(u => u.id === id); };
  const own = await mk('Owner', 'owner'), mgr = await mk('Manager', 'manager'), s1 = await mk('One', 'staff'), s2 = await mk('Two', 'staff');
  const O = as(own), M = as(mgr), S1 = as(s1), S2 = as(s2);
  const C = (n, o) => ({ number: '9198765000' + n, name: 'P' + n, lastMessage: 'hi', lastAt: T, firstAt: T, tags: [], category: '', ad: null, ...o });
  const sync = async () => { const r = await A('POST', `/businesses/${b.id}/rarevo/sync`); if (r.status !== 200) { console.log(r.body); process.exit(1); } };
  const rowsOf = n => db.rows.filter(r => String(r.phone).endsWith('5000' + n)), wa = () => db.sheets.filter(s => s.source === 'whatsapp');
  list = [C('01'), C('02'), C('03'), C('04')]; await sync();
  ok(wa().length === 1 && wa()[0].name.includes('December 2026') && db.rows.length === 4, 'December sheet with 4 leads');
  const dec = wa()[0]; ok(dec.master.on === true, 'a new business: WhatsApp leads are in the master sheet from the start');
  // whole sheet given to One, then two leads to Two, one left unassigned
  ok((await O('POST', `/sheets/${dec.id}/assign`, { owner: s1.id, access: true })).status === 200, 'admin assigns the whole sheet');
  await O('PUT', `/sheets/${dec.id}/access`, { view: [], edit: [s1.id, s2.id] });
  await O('PUT', `/businesses/${b.id}/master-access`, { view: [s1.id], edit: [s2.id] });
  const [a1, a2, a3, a4] = ['01', '02', '03', '04'].map(n => rowsOf(n)[0]);
  await M('PUT', '/rows/' + a2.id, { owner: s2.id }); await O('PUT', '/rows/' + a4.id, { owner: '' });
  ok(a1.owner === s1.id && a2.owner === s2.id && a3.owner === s1.id && !a4.owner, 'leads split between two people, one unassigned');
  const seen = async X => ((await X('GET', '/bootstrap')).body.rows || []).map(r => r.phone.slice(-2)).sort().join();
  ok(await seen(S1) === '01,03', 'One sees only own leads: ' + await seen(S1)); ok(await seen(S2) === '02', 'Two sees only own leads (also with master edit): ' + await seen(S2));
  ok(await seen(O) === '01,02,03,04' && await seen(M) === '01,02,03,04', 'admin and manager see everything');
  for (const [r, w] of [[a2, 'another person’s lead'], [a4, 'an unassigned lead']]) {
    ok((await S1('GET', '/rows/' + r.id)).status === 403, 'cannot open ' + w); ok((await S1('GET', `/rows/${r.id}/history`)).status === 403, 'cannot read the history of ' + w);
    ok((await S1('PUT', '/rows/' + r.id, { status: 'Lost' })).status === 403, 'cannot edit ' + w); await S1('POST', '/rows/cells', { changes: [{ id: r.id, patch: { status: 'Lost' } }] }); ok(r.status === 'New', 'cannot edit a cell of ' + w);
    ok((await S1('POST', `/rows/${r.id}/duplicate`)).status === 403, 'cannot copy ' + w);
    ok((await S1('GET', `/businesses/${b.id}/contacts/${'91' + r.phone}/messages`)).status === 403, 'cannot read the chat of ' + w); }
  ok((await S1('PUT', '/rows/' + a1.id, { status: 'Contacted' })).status === 200 && a1.status === 'Contacted', 'edits own lead');
  ok((await S1('GET', `/businesses/${b.id}/contacts/${'91' + a1.phone}/messages`)).status === 200, 'reads the chat of own lead');
  ok((await S1('GET', `/businesses/${b.id}/contacts`)).body.contacts.length === 2 && (await O('GET', `/businesses/${b.id}/contacts`)).body.contacts.length === 4, 'WhatsApp contacts: own only; admin all');
  ok((await S1('POST', `/sheets/${dec.id}/sync`, { mode: 'replace', rows: [] })).status === 403, 'cannot replace a sheet');
  await M('PUT', '/rows/' + a4.id, { owner: s1.id }); ok(await seen(S1) === '01,03,04', 'a newly assigned lead appears'); await M('PUT', '/rows/' + a4.id, { owner: s2.id }); ok(await seen(S1) === '01,03', 'a lead given to someone else disappears');
  { const r = (await S1('POST', '/rows', { sheetId: dec.id, name: 'Mine', phone: '9111111199' })).body; ok(r.owner === s1.id && (await seen(S1)).includes('99'), 'a lead they add themselves is theirs'); db.rows = db.rows.filter(q => q.id !== r.id); }
  ok((await S1('PUT', `/businesses/${b.id}`, { staffAll: true })).status >= 400 && (await M('PUT', `/businesses/${b.id}`, { staffAll: true })).status >= 400 && !x.staffAll, 'only the admin can change the rule');
  await O('PUT', `/businesses/${b.id}`, { staffAll: true }); ok(await seen(S1) === '01,02,03,04', 'admin can open it up'); await O('PUT', `/businesses/${b.id}`, { staffAll: false }); ok(await seen(S1) === '01,03', 'and close it again');
  // update only (chosen by the admin): comments and status yes, clearing and changing who the lead is no
  await O('PUT', `/businesses/${b.id}`, { staffFull: false });
  { const sh9 = (await O('POST', '/sheets', { businessId: b.id, name: 'Nov', columns: [{ name: 'Comments', type: 'text' }, { name: 'Number', type: 'text' }] })).body, [cc, cn] = db.sheets.find(q => q.id === sh9.id).columns.map(c => c.id);
    const id = (await O('POST', '/rows', { sheetId: sh9.id, name: 'Ravi', phone: '9222222201', email: '', notes: 'first note', owner: s1.id, source: 'Google Sheet', data: { [cc]: 'called', [cn]: '9222222201' } })).body.id, r = db.rows.find(q => q.id === id), mid = (x.masterCols.find(c => c.type === 'text') || {}).id; if (mid) r.m = { ...(r.m || {}), [mid]: 'kept' };
    const cell = async (patch, via) => (await S1('POST', '/rows/cells', { changes: [{ id, patch }], via })).body;
    await cell({ notes: 'first note, called again', status: 'Interested', priority: 'Hot', data: { [cc]: 'call back Monday' } }, 'master');
    ok(r.notes.endsWith('again') && r.status === 'Interested' && r.priority === 'Hot' && r.data[cc] === 'call back Monday', 'updates comments, status and priority of own lead, also from the master sheet');
    for (const [p, w] of [[{ notes: '' }, 'clear the notes'], [{ data: { [cc]: '' } }, 'clear a comment'], [{ data: { [cn]: '9' } }, 'change the number column'], [{ name: 'X' }, 'change the name'], [{ phone: '' }, 'clear the phone'], [{ phone: '9333333333' }, 'change the phone'], [{ source: 'Other' }, 'change the source'], [{ added: 1e12 }, 'change the date'], [{ sheetId: dec.id }, 'move it to another sheet'], ...(mid ? [[{ m: { [mid]: '' } }, 'clear a master column']] : [])]) {
      const was = JSON.stringify([r.name, r.phone, r.notes, r.source, r.added, r.sheetId, r.data, r.m]), d = await cell(p); ok(d.denied >= 1 && JSON.stringify([r.name, r.phone, r.notes, r.source, r.added, r.sheetId, r.data, r.m]) === was, 'cannot ' + w); ok((await S1('PUT', '/rows/' + id, p)).status === 403, 'cannot ' + w + ' (panel)'); await S1('POST', '/rows/batch', { ids: [id], action: 'update', patch: p }); ok(JSON.stringify([r.name, r.phone, r.notes, r.source, r.added, r.sheetId, r.data, r.m]) === was, 'cannot ' + w + ' (bulk bar)'); }
    ok((await S1('DELETE', '/rows/' + id)).status === 403, 'cannot delete own lead'); ok((await S1('PUT', '/rows/' + id, { name: r.name, phone: r.phone, notes: 'ok', email: 'r@x.co' })).status === 200 && r.email === 'r@x.co', 'unchanged details pass, an empty email can be filled');
    ok((await S1('PUT', '/rows/' + id, { followUp: T + 9e7 })).status === 200 && r.followUp, 'sets a follow-up');
    await M('PUT', '/rows/' + id, { notes: '', name: 'Ravi K' }); ok(r.notes === '' && r.name === 'Ravi K', 'a manager still changes and clears everything');
    await S1('PUT', `/businesses/${b.id}`, { staffFull: true }); ok(!x.staffFull, 'a team member cannot switch it');
    await O('PUT', `/businesses/${b.id}`, { staffFull: 'edit' }); await cell({ name: 'Ravi E', phone: '9222222209', notes: 'n2', data: { [cn]: '9222222209' } }); ok(x.staffFull === undefined && r.name === 'Ravi E' && r.phone === '9222222209' && r.data[cn] === '9222222209', 'edit, no clearing: name and phone can be changed'); await cell({ notes: '' }); await cell({ name: '' }); await cell({ data: { [cc]: '' } }); ok(r.notes === 'n2' && r.name === 'Ravi E' && r.data[cc] !== '', 'edit, no clearing: nothing can be emptied'); ok((await S1('DELETE', '/rows/' + id)).status === 403, 'edit, no clearing: cannot delete');
    await O('PUT', `/businesses/${b.id}`, { staffFull: true }); await cell({ data: { [cc]: '' }, name: 'Y' }); ok(r.data[cc] === '' && r.name === 'Y', 'admin can allow everything'); await O('PUT', `/businesses/${b.id}`, { staffFull: false });
    db.rows = db.rows.filter(q => q.id !== id); }
  await S1('PUT', `/businesses/${b.id}`, { staffSheets: false }); ok(x.staffSheets === undefined, 'a team member cannot switch the sheets option'); await O('PUT', `/businesses/${b.id}`, { staffSheets: false }); ok(x.staffSheets === false, 'admin switches it'); await O('PUT', `/businesses/${b.id}`, { staffSheets: true });
  // new month
  await O('PUT', '/rows/' + a1.id, { priority: 'Hot', email: 'a@b.co' });
  T = Date.UTC(2027, 0, 1, 1); await sync();
  const jan = wa().find(s => s.waMonth === '2027-01'), inJan = () => db.rows.filter(r => r.sheetId === jan.id);
  ok(jan && jan.name.includes('January 2027') && jan.access.edit.length === 2, 'January sheet made by itself with the same access');
  ok(inJan().length === 0, 'December people are not copied into January: ' + inJan().length);
  T += 36e5; list[0] = C('01', { firstAt: Date.UTC(2026, 11, 20, 6), lastMessage: 'again' }); list.push(C('05')); await sync();
  const rep = inJan().find(r => r.phone.endsWith('01')), nw = inJan().find(r => r.phone.endsWith('05'));
  ok(inJan().length === 2 && nw && nw.status === 'New' && !nw.owner, 'January has the new lead, unassigned');
  ok(rep && rep.status === 'Repeated' && rep.dupOf === a1.id && rep.owner === s1.id && rep.priority === 'Hot' && rep.email === 'a@b.co', 'who wrote again is Repeated with the first lead’s details: ' + JSON.stringify(rep && [rep.status, rep.owner, rep.priority]));
  ok(a1.status === 'Contacted' && a1.sheetId === dec.id, 'the first lead stays as it was'); await sync(); ok(inJan().length === 2, 'the next sync adds nothing twice');
  ok(await seen(S2) === '02,04' && (await seen(S1)) === '01,01,03', 'the repeat goes to the same person only');
  // WhatsApp leads stay until the admin deletes them, and then stay deleted until the person writes again
  { const n0 = db.rows.length; ok((await M('POST', `/sheets/${jan.id}/sync`, { mode: 'replace', heads: [{ name: 'Name', target: 'name' }], rows: [{ name: 'Z' }] })).status === 403 && db.rows.length === n0, 'a manager cannot replace the WhatsApp sheet');
    list.push(C('55')); await sync(); const q = inJan().find(r => r.phone.endsWith('55')); ok((await S1('DELETE', '/rows/' + q.id)).status === 403 && (await M('DELETE', '/rows/' + q.id)).status === 403 && db.rows.includes(q), 'only the admin deletes a WhatsApp lead');
    await O('DELETE', '/rows/' + q.id); await sync(); await sync(); ok(!inJan().some(r => r.phone.endsWith('55')) && db.trash.some(t => t.rid === q.id), 'deleted by the admin: stays deleted, a copy is kept');
    await O('POST', '/trash/restore', { ids: [db.trash.find(t => t.rid === q.id).id] }); await sync(); ok(inJan().filter(r => r.phone.endsWith('55')).length === 1, 'restored: there once'); await O('DELETE', '/rows/' + q.id);
    T += 6e4; list = list.map(c => c.number.endsWith('55') ? C('55', { lastMessage: 'new message' }) : c); await sync(); ok(inJan().filter(r => r.phone.endsWith('55')).length === 1, 'writes again: a new lead'); db.rows = db.rows.filter(r => !r.phone.endsWith('55')); list = list.filter(c => !c.number.endsWith('55')); }
  // admin options really work
  await S1('PUT', `/businesses/${b.id}`, { repMark: false }); ok(x.repMark === undefined, 'a team member cannot change admin options');
  ok(!nw.owner, 'new leads are unassigned by default'); await O('PUT', `/businesses/${b.id}`, { assign: { mode: 'round', pool: [s1.id, s2.id], idx: 0 } });
  list.push(C('06'), C('07'), C('02', { lastMessage: 'me again' })); list.splice(1, 1); await sync();
  const j = n => inJan().find(r => r.phone.endsWith(n)); ok([j('06').owner, j('07').owner].sort().join() === [s1.id, s2.id].sort().join(), 'round-robin on: new leads are shared out');
  ok(j('02') && j('02').status === 'Repeated' && j('02').owner === s2.id, 'a repeat still goes to the person of the first lead');
  { const r = (await O('POST', '/rows', { sheetId: jan.id, name: 'Typed', phone: '9111111188' })).body; ok(!r.owner, 'a row typed by hand is not shared out'); }
  { const r = (await O('POST', '/rows/bulk', { sheetId: jan.id, source: 'import', rows: [{ name: 'Up', phone: a1.phone, source: 'Excel' }], dedupe: false })).body.rows[0], q = db.rows.find(z => z.id === r.id); ok(q.status === 'Repeated' && q.owner === s1.id, 'an uploaded repeat goes to the person of the first lead: ' + q.status); }
  await O('PUT', `/businesses/${b.id}`, { assign: { mode: 'manual', pool: [s1.id, s2.id], idx: 0 } }); list.push(C('08')); await sync(); ok(!j('08').owner, 'round-robin off: unassigned again');
  await O('POST', `/sheets/${jan.id}/assign`, { owner: s2.id, only: 'unassigned', newRows: true }); list.push(C('09')); await sync(); ok(j('08').owner === s2.id && j('09').owner === s2.id, '“new rows too” gives new leads in this sheet to that person');
  await O('PUT', `/businesses/${b.id}`, { repMark: false }); const n0 = db.rows.length; list = list.filter(c => !c.number.endsWith('03')).concat(C('03', { lastMessage: 'no mark' })); await sync();
  ok(db.rows.length === n0 && a3.wa.msg === 'no mark', 'marking off: only the first row is updated'); await O('PUT', `/businesses/${b.id}`, { repMark: true, waMonthly: false });
  T = Date.UTC(2027, 1, 2, 6); list.push(C('10')); await sync(); ok(wa().length === 2 && j('10'), 'one sheet: February goes on in the newest sheet'); await O('PUT', `/businesses/${b.id}`, { waMonthly: true }); await sync(); ok(wa().length === 3 && wa().some(q => q.name.includes('February 2027')), 'monthly on again: February sheet made');
  db.sessions = { a: { uid: s1.id }, b: { uid: mgr.id }, c: { uid: own.id }, d: { uid: 'u_admin' } }; ok((await M('POST', `/businesses/${b.id}/signout`)).status === 403, 'a manager cannot sign the team out');
  ok((await O('POST', `/businesses/${b.id}/signout`)).body.people === 2 && Object.keys(db.sessions).join() === 'c,d', 'admin signs the team out and stays signed in');
  { const q = await S1('GET', '/changes?since=' + (T + 6e5), null); ok(q.status !== 200 || (q.body.me && q.body.me.id === s1.id), 'every check says who is signed in, so a saved copy of someone else is thrown away'); }
  { const q = (st, more) => { const r = { ...JSON.parse(JSON.stringify(a1)), id: 'q' + Math.random(), sheetId: jan.id, status: st, dupOf: a1.id, owner: '', ...more }; db.rows.push(r); return r; };
    const back = q('New'), worked = q('Interested'), lost = q('New', { dupOf: 'gone' }), other = q('New', { phone: '9000000001' }), plain = q('New', { dupOf: undefined }); db.repBack = 0; await A('GET', '/bootstrap');
    ok(back.status === 'Repeated' && !back.owner && a1.status !== 'Repeated', 'an earlier repeat set back to New is marked again; its first lead is not');
    ok(worked.status === 'Interested' && lost.status === 'New' && other.status === 'New' && plain.status === 'New', 'worked-on rows, rows without a first lead and rows with another number stay as they are');
    back.status = 'New'; await A('GET', '/bootstrap'); ok(back.status === 'New', 'it runs once only'); }
  // Repeated only while the number is in the master sheet twice; the older lead (by its Date) is the first one
  { const dc = x.masterCols.find(c => c.fx === 'date').id, mk2 = async (n, ph, day) => { const id = (await O('POST', '/rows', { sheetId: jan.id, name: n, phone: ph })).body.id; const r = db.rows.find(q => q.id === id); if (day) await O('PUT', '/rows/' + id, { m: { [dc]: day } }); return r; };
    const o1 = await mk2('First', '9444444401'), o2 = await mk2('Second', '9444444401'); ok(o1.status === 'New' && o2.status === 'Repeated' && o2.dupOf === o1.id, 'same number twice: the second is Repeated');
    await O('DELETE', '/rows/' + o1.id); ok(o2.status === 'New' && !o2.dupOf, 'the first one deleted: the mark goes away: ' + o2.status);
    const o3 = await mk2('Third', '9444444401'); ok(o3.status === 'Repeated', 'marked again when it is there twice'); await O('PUT', '/rows/' + o3.id, { phone: '9444444402' }); ok(o3.status === 'New', 'number corrected: the mark goes away'); await O('PUT', '/rows/' + o3.id, { phone: '9444444401' }); ok(o3.status === 'Repeated', 'and comes back when it is the same again');
    const hand = await mk2('By hand', '9444444403'); await O('PUT', '/rows/' + hand.id, { status: 'Repeated' }); await sync(); ok(hand.status === 'Repeated', 'a status chosen by hand stays');
    const nw2 = await mk2('Newer', '9444444404'); const up = (await O('POST', '/rows/bulk', { sheetId: jan.id, source: 'import', dedupe: false, rows: [{ name: 'Older', phone: '9444444404', source: 'Excel', added: Date.UTC(2026, 10, 2) }] })).body.rows[0], old = db.rows.find(q => q.id === up.id);
    ok(old.status === 'New' && nw2.status === 'Repeated' && nw2.dupOf === old.id, 'an older lead uploaded later is the first one: ' + old.status + '/' + nw2.status);
    const a5 = await mk2('Dec', '9444444405'), b5 = await mk2('Nov', '9444444405', '2026-11-05'), a6 = await mk2('Dec6', '9444444406'), b6 = await mk2('Nov6', '9444444406', '2026-11-06'); a5.status = 'New'; delete a5.dupOf; b5.status = 'Repeated'; b5.dupOf = a5.id; a6.status = 'Contacted'; b6.status = 'Repeated'; b6.dupOf = a6.id; delete a6.dupOf; db.repSwap = 0; await A('GET', '/bootstrap');
    ok(a5.status === 'Repeated' && a5.dupOf === b5.id && b5.status === 'New' && !b5.dupOf, 'a wrong old mark moves to the newer lead'); ok(a6.status === 'Contacted' && b6.status === 'Repeated', 'a lead someone works on keeps its status'); }
  Date.now = RealNow; console.log(`own leads: ${pass} passed, ${fail} failed`); out.forEach(l => console.log(l)); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
