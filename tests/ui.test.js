// Browser tests of the new UI. node uitest.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://localhost:4100', db = require(require('path').resolve(process.env.DATA || 'test-data/ui') + '/db.json');
const bid = db.businesses[0].id, leads = db.sheets.find(s => s.name === 'Leads');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  const errs = [];
  const page = async (vw, vh) => { const c = await b.newContext({ viewport: { width: vw || 1366, height: vh || 768 } }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
  // 1. login page flow: pick business, sign in as manager
  let p = await page();
  await p.goto(BASE + '/#/login'); await p.waitForSelector('#lgB');
  await p.selectOption('#lgB', db.businesses[0].slug); await p.selectOption('#lgK', 'manager');
  await p.fill('#lgE', 'varrun-bags.maya'); await p.fill('#lgP', 'wrong-pass'); await p.click('#lgGo'); await p.waitForTimeout(500);
  ok(/Wrong login/.test(await p.textContent('#lgErr')), 'wrong password message');
  await p.fill('#lgP', 'pass1234'); await p.click('#lgGo'); await p.waitForSelector('.sb .sbi', { timeout: 5000 }).catch(() => {});
  ok(await p.$('.sb .sbi'), 'manager signs in from login page and lands in the business');
  ok(!(await p.$('.sb [data-go$="/settings"]')), 'manager has no business Settings in the sidebar');
  ok(await p.$('.sb [data-tip="Sheets"]') && await p.$('.sb [data-tip="Reports"]'), 'manager sees Sheets and Reports in the sidebar');
  await p.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
  // 2. edit a cell, Enter moves down, value saved on server
  await p.click('.gs tbody tr[data-rid] td[data-k=email]'); const L = (await p.inputValue('#nameBox')).replace(/\d+$/, ''); await p.keyboard.type('maya@edit.com'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok((await p.inputValue('#nameBox')) === L + '2', 'Enter saves and moves down');
  const saved = await p.evaluate(async () => { const r = window.__crm.S.rows.find(x => x.email === 'maya@edit.com'); const j = await (await fetch('/api/rows/' + r.id)).json(); return j.email; });
  ok(saved === 'maya@edit.com', 'cell value saved on the server');
  // 3. keyboard navigation past the drawn rows (virtual scrolling)
  for (let i = 0; i < 80; i++) await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(200);
  ok((await p.inputValue('#nameBox')) === L + '82', 'arrow keys move through virtual rows (row 82)');
  ok(await p.evaluate(() => { const td = document.querySelector('.gs td.cur'); if (!td) return false; const r = td.getBoundingClientRect(), w = document.querySelector('.sheetwrap').getBoundingClientRect(); return r.top >= w.top && r.bottom <= w.bottom + 1; }), 'selected cell is scrolled into view');
  ok(await p.evaluate(() => document.querySelectorAll('.gs tbody tr[data-rid]').length < 120), 'only visible rows are in the page');
  // 4. undo
  await p.keyboard.press('ArrowUp'); await p.keyboard.type('undo-me'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !window.__crm.S.rows.some(r => r.email === 'undo-me')), 'Ctrl+Z undoes the edit');
  // 5. More options drawer + search
  await p.click('[data-act="moreopts"]'); await p.waitForSelector('.drawer');
  ok((await p.$$('.drawer .mi')).length > 30, 'More options lists all tools');
  await p.fill('#moQ', 'history'); await p.waitForTimeout(100);
  { const t = await p.$$eval('.drawer .mi', els => els.map(e => e.textContent)); ok(t.length >= 3 && t.some(x => /Cell history/.test(x)) && !t.some(x => /Bold|Print/.test(x)), 'More options search filters'); }
  ok(!(await p.$('.drawer .mi[data-a="colperm"]:not([disabled])')), 'manager cannot open column permissions');
  await p.fill('#moQ', 'dropdown library'); await p.click('.drawer .mi[data-a="ddlib"]'); await p.waitForSelector('#box [data-act="ddstarter"]');
  await p.click('#box [data-act="ddstarter"]'); await p.waitForTimeout(600);
  ok((await p.$$('#box .dditem')).length === 5, 'starter dropdown library created');
  // edit one: rename option
  await p.click('#box .dditem:nth-child(3) [data-act="ddedit"]'); await p.waitForSelector('#ddOpts .ddrow');
  ok((await p.$$('#ddOpts .ddrow')).length === 5, 'dropdown editor shows options');
  await p.click('#box [data-act="ddadd"]'); await p.keyboard.type('Branding'); await p.click('#box [data-act="ddsave"]'); await p.waitForTimeout(600);
  ok(await p.evaluate(b => (window.__crm.S.businesses.find(x => x.id === b).dropdowns || []).some(d => d.options.some(o => o.label === 'Branding')), bid), 'new option saved to library');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // apply library dropdown to the Interest column via column menu
  const interest = leads.columns.find(c => c.name === 'Interest');
  await p.click(`th.hn:has-text("Interest") .hm`); await p.click(".pop [data-act=\"xfmore\"]"); await p.click('.pop [data-act="applydd"]'); await p.waitForSelector('#adD');
  const ddId = await p.evaluate(b => window.__crm.S.businesses.find(x => x.id === b).dropdowns.find(d => d.name === 'Lead interests').id, bid);
  await p.selectOption('#adD', ddId); await p.click('#box [data-act="doapplydd"]'); await p.waitForTimeout(600);
  ok(await p.evaluate(([s, c]) => { const col = window.__crm.S.sheets.find(x => x.id === s).columns.find(x => x.id === c); return col.dd && col.type === 'multi'; }, [leads.id, interest.id]), 'library dropdown applied to column (multi-select)');
  // cell history
  await p.evaluate(() => { const w = document.querySelector('.sheetwrap'); w.scrollTop = 0; w.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(300);
  await p.click('.gs tbody tr[data-rid] td[data-k=email]'); await p.click('.gs tbody tr[data-rid] td[data-k=email]', { button: 'right' }); await p.click('.pop [data-act="cellhist"]'); await p.waitForSelector('#box .hist, #box .empty');
  ok(/maya@edit\.com/.test(await p.textContent('#box')), 'cell history shows old → new');
  await p.keyboard.press('Escape');
  await p.screenshot({ path: '/tmp/ui-manager-sheet.png' });
  await p.context().close();
  // v8: business admin arranges an appointment, converts from the record panel, approves commission; pages render
  p = await page(1440, 900); await p.request.post(BASE + '/api/login', { data: { login: 'varrun-bags.admin', password: 'pass1234' } }); await p.goto(BASE + `/#/b/${bid}/master`); await p.waitForSelector('.gs');
  ok(await p.$('.vbar select[data-v="vw"] option[value="appt"]'), 'master sheet view dropdown');
  ok(await p.evaluate(() => { const L = [...document.querySelectorAll('.gs tr.hd th .hl')].map(t => t.textContent.trim()); return L.slice(0, 5).join('|').startsWith('Date|Name|Phone|Sheet|Business') && !L.some(x => /Appointed by/.test(x)); }), 'master sheet starts with the fixed columns; extra columns hidden by default');
  await p.evaluate(() => { const g = Object.entries(window.__crm.UI.grid).find(([k]) => /master/.test(k)); g[1].hc = []; }); await p.evaluate(() => window.__crm.render && window.__crm.render());
  await p.waitForTimeout(300); ok(await p.evaluate(() => [...document.querySelectorAll('.gs thead th')].some(t => /Appointed by/.test(t.textContent))), 'hidden master columns can be shown again (Appointed by)');
  const rid = await p.evaluate(() => window.__crm.S.rows.find(r => r.status !== 'Won').id);
  await p.evaluate(id => window.__crm.open(id), rid); await p.waitForSelector('#box [data-act="apnew"]');
  await p.click('#box [data-act="apnew"]'); await p.waitForSelector('#apAt'); await p.selectOption('#apSt', 'Completed'); await p.click('#box [data-act="apsave"]'); await p.waitForSelector('#box [data-act="cvnew"]');
  ok(/Appointed by/.test(await p.textContent('#box')), 'appointment shown in the record panel');
  await p.click('#box [data-act="cvnew"]'); await p.waitForSelector('#cvVal'); await p.fill('#cvVal', '100000'); await p.waitForTimeout(150);
  ok(/₹10,000/.test(await p.textContent('#cvPrev')), 'commission preview 10% of ₹1,00,000');
  await p.click('#box [data-act="cvsave"]'); await p.waitForSelector('#box .cmbox [data-act="cmok"]');
  ok(/Pending approval/.test(await p.textContent('#box .cmbox')), 'conversion creates commission pending approval');
  await p.click('#box .cmbox [data-act="cmok"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(id => window.__crm.S.comms.some(c => c.rid === id && c.status === 'Approved'), rid), 'commission approved from the UI');
  for (const [t, sel] of [['appointments', '.kpis'], ['commissions', '.tbl'], ['performance', '.tbl.perf tbody tr'], ['permissions', '.ea2 .ear'], ['config', '#cfRate']]) { await p.goto(BASE + `/#/b/${bid}/${t}`); ok(await p.waitForSelector(sel, { timeout: 4000 }).then(() => true).catch(() => false), t + ' page renders'); }
  await p.goto(BASE + `/#/b/${bid}/follow-ups`); await p.click('[data-act="fuview"][data-v="cal"]'); ok(await p.$('.calg .cdy'), 'follow-up calendar view');
  await p.context().close();
  // 6. super admin: business card menu, credentials reset shown once, revoke
  p = await page(); await p.request.post(BASE + '/api/login', { data: { login: 'admin', password: 'admin123' } }); await p.goto(BASE + '/#/'); await p.waitForSelector('.bcard');
  await p.waitForTimeout(600);
  ok(/Business admins/.test(await p.textContent('.sgrid')) && !/leads/i.test(await p.textContent('.sgrid')), 'super admin stats, without leads');
  await p.click('.bcard [data-act="bizmenu"]'); await p.waitForSelector('.pop');
  const items = await p.$$eval('.pop .mi', els => els.map(e => e.textContent));
  ok(['Open business', 'Login ID', 'Revoke access', 'Delete business', 'Activity history', 'Manage users'].every(x => items.some(t => t.includes(x))), 'business card actions menu');
  await p.click('.pop [data-act="bizcred"]'); await p.waitForSelector('#box [data-act="credreset"]');
  ok(/varrun-bags\.admin/.test(await p.textContent('#box')), 'credentials panel shows login ID');
  await p.click('#box [data-act="credreset"]'); await p.click('#box [data-act="docredreset"]'); await p.waitForTimeout(700);
  const pw = await p.evaluate(() => [...document.querySelectorAll('#box input')].map(i => i.value).find(v => /^\w{4}-\w{4}-\w{4}$/.test(v)));
  ok(!!pw, 'temporary password shown once');
  await p.keyboard.press('Escape');
  // owner logs in with temp password -> forced to change
  const o = await page(); const lr = await o.request.post(BASE + '/api/login', { data: { login: 'varrun-bags.admin', password: pw } }); ok(lr.ok(), 'temp password works');
  await o.goto(BASE + '/'); await o.waitForSelector('#pwN'); ok(true, 'owner forced to set new password');
  await o.fill('#pwC', pw); await o.fill('#pwN', 'ownerpass1'); await o.fill('#pwN2', 'ownerpass1'); await o.click('[data-act="savepw2"]'); await o.waitForTimeout(800);
  ok(await o.evaluate(() => document.getElementById('modal').hidden), 'password changed, modal closed');
  // column permissions modal by owner: hide phone for team members
  await o.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await o.waitForSelector('.gs tbody tr[data-rid]');
  await o.click('[data-act="moreopts"]'); await o.fill('#moQ', 'column permissions'); await o.click('.drawer .mi[data-a="colperm"]'); await o.waitForSelector('select[data-cpk="phone"][data-cpr="staff"]');
  await o.selectOption('select[data-cpk="phone"][data-cpr="staff"]', 'hide'); await o.check('input[data-cpk="priority"][data-cpx="lock"]'); await o.click('#box [data-act="savecolperm"]'); await o.waitForTimeout(600);
  ok(await o.evaluate(s => (window.__crm.S.sheets.find(x => x.id === s).colPerm || {}).phone.role.staff === 'hide', leads.id), 'column permissions saved from UI');
  ok(await o.$('th.hn:has-text("Priority") .lk'), 'locked column shows a lock');
  await o.screenshot({ path: '/tmp/ui-owner-sheet.png' });
  // 7. staff sees no phone column; viewer is read-only (team members only see sheets shared with them)
  { const sam = db.users.find(u => u.username === 'varrun-bags.sam').id; await o.request.put(BASE + `/api/sheets/${leads.id}/access`, { data: { view: [], edit: [sam] } }); }
  const st = await page(); await st.request.post(BASE + '/api/login', { data: { login: 'varrun-bags.sam', password: 'pass1234' } }); await st.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await st.waitForSelector('.gs tbody tr[data-rid]');
  ok(!(await st.$('th.hn:has-text("Phone")')), 'hidden column not shown to team member');
  ok(!(await st.evaluate(() => window.__crm.S.rows.some(r => r.phone))), 'hidden column data never reached the browser');
  ok(await st.$('.gs td[data-k=priority][data-ro]'), 'locked column is read-only for team member');
  await st.context().close();
  // business revoke from UI
  await p.goto(BASE + '/#/'); await p.waitForSelector('.bcard'); await p.click('.bcard [data-act="bizmenu"]'); await p.click('.pop [data-act="bizstatus"][data-v="revoked"]'); await p.click('#box [data-act="dobizstatus"]'); await p.waitForTimeout(600);
  ok(/Access revoked/.test(await p.textContent('.bcard')), 'revoked status on card');
  await o.reload(); await o.waitForTimeout(800); ok(await o.$('#loginForm'), 'revoked business user is sent to login');
  await p.screenshot({ path: '/tmp/ui-super-home.png' });
  // v7: theme, sidebar collapse, follow-up list, report totals reconcile
  const v = await page(); await v.request.post(BASE + '/api/login', { data: { login: 'admin', password: 'admin123' } }); await v.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await v.waitForSelector('.gs tbody tr[data-rid]');
  await v.fill('[data-act="gq"]', 'Lead 12'); await v.waitForTimeout(400);
  await v.click('[data-act="sbtoggle"]'); await v.waitForTimeout(250);
  ok(await v.evaluate(() => document.body.classList.contains('sb-c') && localStorage.getItem('rarevo-sb') === '1'), 'sidebar collapses and remembers');
  ok((await v.inputValue('[data-act="gq"]')) === 'Lead 12', 'collapsing the sidebar keeps the page filters');
  await v.click('[data-act="themecycle"]'); await v.waitForTimeout(200);
  ok(await v.evaluate(() => document.documentElement.dataset.theme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(17, 18, 20)'), 'dark theme applies without reload');
  ok(await v.evaluate(() => getComputedStyle(document.querySelector('.gs td.c')).backgroundColor !== 'rgb(255, 255, 255)'), 'grid cells follow the dark theme');
  await v.reload(); await v.waitForSelector('.sb'); ok(await v.evaluate(() => document.documentElement.dataset.theme === 'dark' && document.body.classList.contains('sb-c')), 'theme and sidebar remembered after reload');
  await v.evaluate(() => { localStorage.setItem('rarevo-sb', '0'); }); 
  await v.goto(BASE + `/#/b/${bid}/follow-ups`); await v.waitForSelector('.fr2[data-rid], .fc2, .fuc, .empty'); ok((await v.$$('.fr2[data-rid], .fc2')).length > 0, 'follow-ups list view (records)');
  await v.goto(BASE + `/#/b/${bid}/reports`); await v.selectOption('select[data-act="rf"][data-v="range"]', 'all'); await v.waitForTimeout(400);
  const rec = await v.evaluate(() => [...document.querySelectorAll('table.t tfoot')].map(f => f.querySelector('th:nth-child(2)').textContent.replace(/,/g, '')));
  const added = await v.evaluate(() => document.querySelector('.kpis .kpi b').textContent.replace(/,/g, ''));
  ok(rec.length >= 3 && rec.every(x => x === added), 'report person/sheet/source totals equal records added (' + rec.join('/') + ' vs ' + added + ')');
  await v.setViewportSize({ width: 390, height: 844 }); await v.click('[data-act="sbopen"]'); await v.waitForTimeout(300);
  ok(await v.evaluate(() => document.querySelector('.sb').getBoundingClientRect().left >= 0), 'mobile drawer opens');
  await v.click('.sb [data-tip="Sheets"]'); await v.waitForTimeout(400); ok(await v.evaluate(() => !document.body.classList.contains('sb-open') && /sheets/.test(location.hash)), 'drawer closes after navigating');
  await v.context().close();
  console.log(`${pass} passed, ${fail} failed`); if (errs.length) console.log('PAGE ERRORS:\n' + [...new Set(errs)].join('\n'));
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
