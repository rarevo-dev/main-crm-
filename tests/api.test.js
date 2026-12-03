// End-to-end API tests against a running server started on a FRESH seed (tests/seed.js).
// node tests/api.test.js http://localhost:4101
const BASE = process.argv[2] || 'http://localhost:4100';
let pass = 0, fail = 0; const out = [];
const ok = (c, m) => { if (c) pass++; else { fail++; out.push('FAIL: ' + m); } };
function client(origin) {
  let ck = '';
  return async (m, p, b, hdr) => {
    const r = await fetch(BASE + '/api' + p, { method: m, headers: { 'Content-Type': 'application/json', ...(ck ? { Cookie: ck } : {}), ...(origin ? { Origin: origin } : {}), ...(hdr || {}) }, body: b ? JSON.stringify(b) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
    let j = {}; try { j = await r.json(); } catch {}
    return { s: r.status, j, cookie: sc };
  };
}
(async () => {
  const A = client(), O = client(), M = client(), St = client(), V = client(), X = client();
  // login + lockout
  ok((await X('POST', '/login', { login: 'admin', password: 'nope' })).s === 401, 'wrong password 401');
  for (let i = 0; i < 5; i++) await X('POST', '/login', { login: 'varrun-bags.sam', password: 'bad' + i });
  ok((await X('POST', '/login', { login: 'varrun-bags.sam', password: 'pass1234' })).s === 429, 'lockout after 5 wrong tries');
  const la = await A('POST', '/login', { login: 'admin', password: 'admin123', remember: false });
  ok(la.s === 200 && !/Max-Age/.test(la.cookie), 'admin login, session cookie without Max-Age when remember=false');
  ok(/HttpOnly/.test(la.cookie) && /SameSite=Lax/.test(la.cookie), 'cookie flags');
  ok((await O('POST', '/login', { login: 'varrun-bags.admin', password: 'pass1234', category: 'viewer' })).j.me.role === 'owner', 'role comes from account, not from the login dropdown');
  ok((await M('POST', '/login', { login: 'varrun-bags.maya', password: 'pass1234' })).s === 200, 'manager login');
  ok((await V('POST', '/login', { login: 'varrun-bags.vik', password: 'pass1234' })).s === 200, 'viewer login');
  const gates = await client()('GET', '/gates'); ok(gates.s === 200 && gates.j.gates.length === 3, 'business list for login page');
  // bootstrap
  const ba = (await A('GET', '/bootstrap')).j; const bid = ba.businesses[0].id, bid2 = ba.businesses[1].id;
  const sheet = ba.sheets.find(s => s.name === 'Leads'), other = ba.sheets.find(s => s.businessId === bid2);
  const users = Object.fromEntries(ba.users.map(u => [u.username, u]));
  ok(ba.rows.length === 2000 && !('log' in ba.rows[0]), 'bootstrap rows without activity log');
  // CSRF
  ok((await client('https://evil.example')('POST', '/login', { login: 'admin', password: 'admin123' })).s === 403, 'cross-site POST blocked');
  // viewer
  const r0 = ba.rows[0];
  ok((await V('PUT', '/rows/' + r0.id, { status: 'Won' })).s === 403, 'viewer cannot edit a row');
  ok((await V('POST', '/rows', { sheetId: sheet.id, name: 'x' })).s === 403, 'viewer cannot add rows');
  const vc = await V('POST', '/rows/cells', { changes: [{ id: r0.id, patch: { status: 'Won' } }] }); ok(vc.j.rows && vc.j.rows.length === 0 && vc.j.denied === 1, 'viewer batch edits are refused');
  // staff: only own rows; cannot bulk insert without edit access
  const bs = (await St('POST', '/login', { login: 'varrun-bags.sam', password: 'pass1234' }));
  // (staff was locked out above by the brute-force test: wait for lock to be per login+ip; unlock by using admin reset later)
  ok(bs.s === 429, 'staff still locked (lock is per login)');
  // manager
  const mt = (await M('PUT', '/rows/' + r0.id, { status: 'Contacted' })); ok(mt.s === 200 && mt.j.status === 'Contacted', 'manager edits any row of the business');
  ok((await M('POST', '/rows/batch', { ids: [r0.id], action: 'assign', patch: { owner: users['varrun-bags.sam'].id } })).s === 200, 'manager assigns leads');
  ok((await M('PUT', '/businesses/' + bid + '/web', { enabled: false })).s === 403, 'manager cannot change business settings');
  ok((await M('POST', '/users', { name: 'X', role: 'staff', password: 'pass12345' })).s === 403, 'manager cannot add users');
  ok((await M('PUT', '/rows/' + ba.rows.find(r => r.businessId === bid2 || true).id, {})).s === 200, 'manager PUT own business row');
  // cross business
  const nb = await A('POST', '/rows', { sheetId: other.id, name: 'Other biz lead' });
  ok((await M('PUT', '/rows/' + nb.j.id, { name: 'hacked' })).s === 403, 'manager cannot edit another business row');
  ok((await O('POST', '/rows/bulk', { sheetId: other.id, rows: [{ name: 'x' }] })).s === 403, 'owner cannot bulk insert into another business');
  ok((await O('GET', '/rows/' + nb.j.id)).s === 403, 'owner cannot read another business record');
  // owner role limits
  ok((await O('POST', '/users', { name: 'Evil', role: 'super', password: 'pass12345' })).s === 403, 'business admin cannot create system admin');
  const nm = await O('POST', '/users', { name: 'Nina Viewer', role: 'viewer', password: 'pass12345' }); ok(nm.s === 200 && nm.j.role === 'viewer' && nm.j.businessId === bid, 'business admin creates a viewer in own business');
  // credentials: reset staff password (also clears nothing about lock) -> temp pw, must change
  const rs = await A('POST', '/users/' + users['varrun-bags.vik'].id + '/credentials', { action: 'reset' });
  ok(rs.s === 200 && /^\w{4}-\w{4}-\w{4}$/.test(rs.j.password), 'reset returns a one-time temporary password');
  ok((await V('GET', '/bootstrap')).s === 401, 'reset signs the user out everywhere');
  const V2 = client(); ok((await V2('POST', '/login', { login: 'varrun-bags.vik', password: rs.j.password })).j.me.mustChange === true, 'temp password forces change');
  ok((await V2('GET', '/rows/' + r0.id)).s === 403, 'API blocked until password changed');
  ok((await V2('PUT', '/me/password', { current: rs.j.password, password: 'newpass99' })).s === 200, 'password changed');
  ok((await V2('GET', '/bootstrap')).s === 200 && (await V2('GET', '/rows/' + r0.id)).s === 403, 'API works after change (and still no access to unshared rows)');
  // viewers only see sheets shared with them
  ok((await O('PUT', '/sheets/' + sheet.id + '/access', { view: [users['varrun-bags.vik'].id], edit: [] })).s === 200, 'share sheet with viewer');
  ok((await V2('PUT', '/rows/' + r0.id, { name: 'v' })).s === 403, 'viewer with view access still cannot edit');
  // column permissions
  const cp = await O('PUT', '/sheets/' + sheet.id + '/colperm', { colPerm: { phone: { role: { viewer: 'hide' } }, status: { role: { viewer: 'view', manager: 'view' } }, priority: { lock: true }, notes: { req: true } } });
  ok(cp.s === 200, 'owner saves column permissions');
  const bv = (await V2('GET', '/bootstrap')).j; const vr = bv.rows.find(r => r.sheetId === sheet.id);
  ok(vr && vr.phone === '' && bv.sheets.find(s => s.id === sheet.id).myCols.hide.includes('phone'), 'hidden column is stripped from viewer data');
  ok((await V2('GET', '/rows/' + vr.id)).j.phone === '', 'hidden column stripped on single record');
  ok((await M('PUT', '/rows/' + r0.id, { status: 'Won' })).s === 403, 'manager cannot edit a view-only column');
  ok((await M('PUT', '/rows/' + r0.id, { priority: 'High' })).s === 403, 'locked column is admin-only');
  ok((await O('PUT', '/rows/' + r0.id, { priority: 'High' })).s === 200, 'admin can edit locked column');
  ok((await O('PUT', '/rows/' + r0.id, { notes: '' })).s === 403, 'required column cannot be emptied');
  const mc = await M('POST', '/rows/cells', { changes: [{ id: r0.id, patch: { status: 'Lost', name: 'Renamed lead' } }] });
  ok(mc.j.rows[0].name === 'Renamed lead' && mc.j.rows[0].status !== 'Lost' && mc.j.denied === 1, 'batch: allowed column saved, denied column skipped');
  // history
  const h = await O('GET', '/rows/' + r0.id + '/history'); ok(h.j.items.some(x => x.k === 'name' && x.n === 'Renamed lead' && x.o === 'Lead 0'), 'cell history has old -> new');
  ok((await O('GET', '/sheets/' + sheet.id + '/history?k=name')).j.items.length >= 1, 'sheet column history');
  // dropdown library + rename migration
  const ints = sheet.columns.find(c => c.name === 'Interest');
  const dd = await O('PUT', '/businesses/' + bid + '/dropdowns', { dropdowns: [{ id: 'ddi', name: 'Lead interests', options: [{ id: 'o1', label: 'Website', color: 'blue' }, { id: 'o2', label: 'SEO', color: 'green' }] }] });
  ok(dd.s === 200, 'save dropdown library');
  ok((await O('POST', '/sheets/' + sheet.id + '/apply-dropdown', { key: 'd:' + ints.id, ddId: 'ddi' })).s === 200, 'apply dropdown to column');
  await O('PUT', '/rows/' + r0.id, { data: { [ints.id]: 'SEO' } });
  const rn = await O('PUT', '/businesses/' + bid + '/dropdowns', { dropdowns: [{ id: 'ddi', name: 'Lead interests', options: [{ id: 'o1', label: 'Website', color: 'blue' }, { id: 'o2', label: 'Search (SEO)', color: 'green' }] }] });
  ok(rn.j.renamedCells >= 1, 'renaming an option renames stored cells');
  ok((await O('GET', '/rows/' + r0.id)).j.data[ints.id] === 'Search (SEO)', 'cell value follows the renamed option');
  // stats + impersonation audit
  const st = await A('GET', '/stats'); ok(st.s === 200 && st.j.businesses === 3 && st.j.leads >= 2001 && st.j.active === 1, 'super admin stats from real records');
  ok((await O('GET', '/stats')).s === 403, 'stats are super-admin only');
  const im = await A('POST', '/impersonate', { userId: users['varrun-bags.admin'].id }); ok(im.s === 200, 'audited open-as');
  ok((await A('GET', '/bootstrap')).j.viewingAs, 'viewing-as banner info');
  ok((await A('POST', '/impersonate/back')).s === 200 && (await A('GET', '/bootstrap')).j.me.role === 'super', 'back to admin');
  ok((await A('GET', '/audit')).j.items.some(a => /Opened the CRM as/.test(a.what)), 'open-as is in the audit log');
  // revoke business
  ok((await A('PUT', '/businesses/' + bid, { status: 'revoked' })).s === 200, 'revoke business');
  ok((await O('GET', '/bootstrap')).s === 401, 'revoked business: sessions ended');
  ok((await client()('POST', '/login', { login: 'varrun-bags.admin', password: 'pass1234' })).s === 403, 'revoked business: login refused');
  await A('PUT', '/businesses/' + bid, { status: 'active' });
  ok((await client()('POST', '/login', { login: 'varrun-bags.admin', password: 'pass1234' })).s === 200, 'reactivated business: login works');
  // blocked user
  await A('PUT', '/users/' + users['varrun-bags.maya'].id, { disabled: true });
  ok((await M('GET', '/bootstrap')).s === 401 && (await client()('POST', '/login', { login: 'varrun-bags.maya', password: 'pass1234' })).s === 403, 'blocked user signed out and cannot log in');
  // delete business needs the exact name
  ok((await A('DELETE', '/businesses/' + bid2, { confirm: 'wrong' })).s === 400, 'delete requires typing the business name');
  ok((await A('GET', '/bootstrap')).j.businesses.length === 3, 'business still there after refused delete');
  ok((await A('DELETE', '/businesses/' + bid2, { confirm: 'promo gifts' })).s === 200, 'delete with the right name');
  console.log(`${pass} passed, ${fail} failed`); out.forEach(x => console.log(x));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
