// Browser test of the v9 Source sheets flow + master-sheet column hiding. Run via tests/run.sh (needs Playwright).
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:4100', db = require(path.resolve(process.env.DATA || 'test-data/ui') + '/db.json');
const bid = db.businesses[0].id, leads = db.sheets.find(s => s.name === 'Leads');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  const errs = [];
  const login = async (user) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(BASE + '/#/login'); await p.waitForSelector('#lgE'); if (await p.$('#lgB')) await p.selectOption('#lgB', db.businesses[0].slug); await p.fill('#lgE', user); await p.fill('#lgP', 'pass1234'); await p.click('#lgGo'); await p.waitForSelector('.sb .sbi'); return p; };
  const p = await login('varrun-bags.admin');
  ok(await p.$('.sb [data-tip="Connect to master"]'), 'business admin sees Source sheets in the sidebar');
  await p.click('.sb [data-tip="Connect to master"]'); await p.waitForSelector('[data-act="import"]');
  const csv = path.resolve(process.env.DATA || 'test-data/ui', 'upload.csv');
  fs.writeFileSync(csv, 'Customer Name,WhatsApp Number,Email Address,Lead Status,City\nUi Person,9555500001,ui@x.com,New,Hyderabad\nUi Second,09555500002,ui2@x.com,Contacted,Pune\n9100000005 dup,9100000005,,New,Delhi\n');
  await p.click('[data-act="import"]'); await p.click('#box [data-act="srcupload"]'); await p.setInputFiles('#srcF', csv); await p.selectOption('#srcSh', leads.id); await p.waitForSelector('.srcws');
  await p.click('[data-act="srcupgo"]'); await p.waitForSelector('.srct', { timeout: 8000 });
  ok((await p.$$eval('.srct thead th', e => e.map(x => x.textContent))).some(t => /WhatsApp Number/.test(t)), 'source table shows the original headers');
  ok((await p.$$('.srct tbody tr')).length === 3, 'source table shows the rows');
  ok(await p.evaluate(() => window.__crm.S.rows.every(r => r.name !== 'Ui Person')), 'upload alone adds nothing to the master sheet');
  await p.fill('[data-act="srcq"]', 'pune'); await p.waitForTimeout(800);
  ok((await p.$$('.srct tbody tr')).length === 1, 'search inside the source table');
  await p.click('.srctab[data-v="map"]'); await p.waitForSelector('.srcpick');
  const vals = await p.$$eval('.srcpick', e => e.map(x => x.value));
  ok(vals.every(x => !x), 'nothing is connected automatically: ' + vals.join('|'));
  const pick = async (h, label) => { await p.fill(`.cbl .srcpick[data-h="${h}"]`, label); await p.dispatchEvent(`.cbl .srcpick[data-h="${h}"]`, 'change'); await p.waitForTimeout(500); };
  // type-to-pick
  await pick('Customer Name', 'Name'); await pick('City', 'Notes');
  { const cv = await p.inputValue('.srcpick[data-h="City"]'); ok(cv === 'Notes', 'typing a master column connects it: ' + cv); }
  ok(!(await p.$$eval('.cbr', e => e.map(x => x.textContent))).some(t => /custom field/.test(t)), 'the right side lists only master columns, never the sheet\'s own columns');
  // click-to-connect
  await p.click('.cbl[data-h="Email Address"] .cbn'); await p.waitForSelector('.cbl.arm');
  await p.click('.cbr[data-k="email"]'); await p.waitForTimeout(600);
  ok((await p.inputValue('.srcpick[data-h="Email Address"]')) === 'Email', 'click column then master column connects them');
  // drag and drop
  await p.dragAndDrop('.cbl[data-h="WhatsApp Number"]', '.cbr[data-k="phone"]'); await p.waitForTimeout(700);
  ok((await p.inputValue('.srcpick[data-h="WhatsApp Number"]')) === 'Phone', 'drag and drop connects columns');
  await p.dragAndDrop('.cbl[data-h="Lead Status"]', '.cbr[data-k="status"]'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.querySelectorAll('#cb .cbsvg path').length >= 5), 'connection lines are drawn');
  // disconnect + reconnect
  await p.click('.cbl[data-h="Email Address"] [data-act="srcclear"]'); await p.waitForTimeout(500);
  ok((await p.inputValue('.srcpick[data-h="Email Address"]')) === '', 'disconnect button works');
  await pick('Email Address', 'Email');
  // preview is locked until confirmed
  await p.click('.srctab[data-v="preview"]'); await p.waitForTimeout(300);
  ok(/Confirm this tab/.test(await p.textContent('.bmain')), 'preview locked before confirming');
  await p.click('.srctab[data-v="map"]'); await p.waitForSelector('[data-act="srcconfirm"]');
  await p.click('[data-act="srcconfirm"]'); await p.waitForSelector('.srcconf.ok', { timeout: 5000 });
  ok(/Confirmed/.test(await p.textContent('.srcconf')), 'connections confirmed');
  await p.click('.srctab[data-v="preview"]'); await p.waitForSelector('[data-act="srcimport"][data-v="all"]', { timeout: 8000 });
  const heads = await p.$$eval('.card.tblc thead th', e => e.map(x => x.textContent.trim()));
  ok(heads.slice(3, 6).join() === 'Name,Phone,Email', 'preview in master column order: ' + heads.slice(0, 8).join(','));
  ok(/1 skip/.test(await p.textContent('.bmain')), 'existing phone shown as skip');
  await p.click('[data-act="srcimport"][data-v="all"]'); await p.click('[data-act="srcimportgo"]'); await p.waitForSelector('text=Import finished', { timeout: 8000 });
  const got = await p.evaluate(() => window.__crm.S.rows.filter(r => /^Ui /.test(r.name)).map(r => r.phone + '|' + r.notes));
  ok(got.length === 2 && got.some(x => x.startsWith('09555500002') && /Pune/.test(x)), 'imported into the right fields, leading zero kept: ' + got.join(' / '));
  await p.click('.bmain [data-act="srcrollback"]'); await p.click('[data-act="srcrollbackgo"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !window.__crm.S.rows.some(r => /^Ui /.test(r.name))), 'rollback from the UI');
  // upload a new version with a renamed and a new column → banner + bell alert
  await p.click('[data-act="srcback"]'); await p.waitForSelector('.srcrow');
  await p.click('.srcrow [data-act="srcview"]'); await p.waitForSelector('[data-act="srcver"]');
  fs.writeFileSync(csv, 'Customer Name,Mobile No,Email Address,Lead Status,City,Lead Score\nUi Person,9555500001,ui@x.com,New,Hyderabad,5\nUi Second,09555500002,ui2@x.com,Contacted,Pune,7\n');
  await p.click('[data-act="srcver"]'); await p.setInputFiles('#srcVF', csv); await p.waitForSelector('.srcws'); await p.click('[data-act="srcvergo"]');
  await p.waitForSelector('.srcban', { timeout: 8000 });
  const ban = await p.textContent('.srcban');
  ok(/Lead Score/.test(ban) && /WhatsApp Number/.test(ban) && /Mobile No/.test(ban), 'banner shows new column and rename suggestion');
  ok(/[1-9]/.test(await p.textContent('[aria-label="Notifications"]')), 'bell shows a column-change alert');
  await p.click('[data-act="srcren"][data-v="1"]'); await p.waitForTimeout(700);
  ok((await p.inputValue('.cbl[data-h="Mobile No"] .srcpick')) === 'Phone', 'accepting the rename keeps the Phone connection');
  await p.selectOption('.srcban select[data-h="Lead Score"]', 'keep'); await p.waitForSelector('.srcban', { state: 'detached', timeout: 8000 }).catch(() => {});
  ok(!(await p.$('.srcban')), 'banner clears once every change is decided');
  // follow-up records: live timer, multi-select, multi-edit, inline edit
  await p.goto(BASE + `/#/b/${bid}/follow-ups`); await p.click('[data-act="fumode"][data-v="rows"]'); await p.waitForSelector('.fr2[data-rid]', { timeout: 8000 });
  const t1 = await p.textContent('.fr2list .futimer'); await p.waitForTimeout(2600); const t2 = await p.textContent('.fr2list .futimer');
  ok(/^(In|Overdue) /.test(t1) && t1 !== t2, 'records show a live countdown: ' + t1 + ' → ' + t2);
  const ids = await p.$$eval('.fr2[data-rid] [data-act="fusel"]', e => e.slice(0, 3).map(x => x.dataset.id));
  for (const id of ids) await p.check(`.fr2list [data-act="fusel"][data-id="${id}"]`);
  ok(/3 selected/.test(await p.textContent('.fubar')), 'multi-select shows the count');
  // inline change on a selected record applies to all selected
  await p.selectOption(`.fr2list select[data-act="fuset"][data-id="${ids[0]}"][data-k="status"]`, 'Interested'); await p.waitForTimeout(1200);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).status === 'Interested'), ids), 'changing one selected record edits every selected record');
  // multi-edit dialog
  await p.click('[data-act="fuedit"]'); await p.selectOption('#feP', 'Hot'); await p.selectOption('#feNm', 'add'); await p.fill('#feN', 'called twice'); await p.click('[data-act="fueditgo"]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(ids => ids.every(id => { const r = window.__crm.S.rows.find(x => x.id === id); return r.priority === 'Hot' && /called twice/.test(r.notes); }), ids), 'Edit selected changes priority and notes on all records');
  // undo the multi-edit notes
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok(await p.evaluate(ids => ids.every(id => !/called twice/.test(window.__crm.S.rows.find(x => x.id === id).notes || '')), ids), 'Ctrl+Z undoes the multi-edit');
  // bulk +1 day
  for (const id of ids) await p.check(`.fr2list [data-act="fusel"][data-id="${id}"]`).catch(() => {});
  const before = await p.evaluate(ids => ids.map(id => window.__crm.S.rows.find(r => r.id === id).followUp), ids);
  await p.click('[data-act="fubulk"][data-v="snz:1440"]'); await p.waitForTimeout(1500);
  const after = await p.evaluate(ids => ids.map(id => window.__crm.S.rows.find(r => r.id === id).followUp), ids);
  ok(after.every((x, i) => x >= before[i] + 864e5 - 1000 || x >= Date.now() + 864e5 - 60000), 'bulk +1 day moves the selected follow-ups');
  await p.click('.seg [data-act="fumode"][data-v="cards"]'); await p.waitForSelector('.fc2'); ok(true, 'cards layout still available');
  // column permissions: hide Email for team members on every sheet → master sheet has no Email column for them
  await p.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await p.waitForSelector('.gs');
  await p.evaluate(() => { document.querySelector('[data-act="moreopts"]').click(); });
  await p.waitForSelector('.drawer'); await p.click('.drawer [data-a="colperm"], .drawer [data-act="colperm"]').catch(() => {});
  await p.waitForSelector('[data-cpk="email"][data-cpr="manager"]', { timeout: 5000 });
  await p.selectOption('[data-cpk="email"][data-cpr="manager"]', 'hide'); if (await p.$('#cpAll')) await p.check('#cpAll');
  await p.click('[data-act="savecolperm"]'); await p.waitForTimeout(1000);
  const st = await login('varrun-bags.maya');
  await st.goto(BASE + `/#/b/${bid}/master`); await st.waitForSelector('.gs', { timeout: 8000 });
  const mh = await st.$$eval('.gs thead th', e => e.map(x => x.textContent.trim().toLowerCase()));
  ok(!mh.some(h => /^email/.test(h)) && mh.some(h => /^phone/.test(h)), 'hidden column not shown at all in the master sheet for the manager');
  const st2 = await login('varrun-bags.sam'); ok(!(await st2.$('.sb [data-tip="Connect to master"]')), 'team member without import right does not see Source sheets');
  // right-click on a sheet tab opens its menu; left-click opens the sheet
  await p.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
  await p.click(`.tbs .tb[data-go$="${leads.id}"]`, { button: 'right' }); await p.waitForSelector('.pop');
  ok(/Rename|Access/.test(await p.textContent('.pop')), 'right-click on a tab opens the tab menu');
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.remove()));
  // quick column visibility: hide Email from viewers from the header menu
  await p.click('.gs th.hn[data-k="email"]', { button: 'right' }).catch(async () => { await p.click('th.hn:has-text("Email")', { button: 'right' }); });
  await p.waitForSelector('.pop [data-act="xfmore"]'); await p.click('.pop [data-act="xfmore"]'); await p.waitForSelector('.pop [data-act="cvset"]');
  ok(/Who can see this column/.test(await p.textContent('.pop')), 'column menu has "who can see this column"');
  await p.click('.pop [data-act="cvset"][data-r="viewer"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(s => ((window.__crm.S.sheets.find(x => x.id === s).colPerm || {}).email || { role: {} }).role.viewer === 'hide', leads.id), 'Email hidden from viewers in one click');
  // share the sheet with the viewer, then check the viewer is read-only
  const vik = await p.evaluate(() => window.__crm.S.users.find(u => u.username === 'varrun-bags.vik').id);
  await p.evaluate(([sid, id]) => fetch('/api/sheets/' + sid + '/access', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ view: [id], edit: [] }) }), [leads.id, vik]);
  const vw = await login('varrun-bags.vik');
  await vw.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await vw.waitForSelector('.gs tbody tr[data-rid]', { timeout: 8000 });
  ok(!(await vw.$('[data-act="addrow"]')) && !(await vw.$('[data-act="quickcol"]')) && !(await vw.$('[data-act="ctxundo"]')), 'viewer has no add / column / undo buttons');
  ok(!(await vw.$('th.hn:has-text("Email")')), 'column hidden for viewers is not shown to the viewer');
  await vw.dblclick('.gs tbody tr[data-rid] td[data-k="name"]'); await vw.waitForTimeout(300);
  ok(!(await vw.$('.gs td.editing')), 'viewer cannot edit a cell');
  await vw.click('.gs tbody tr[data-rid] td[data-k="name"]', { button: 'right' }); await vw.waitForTimeout(300);
  const vm = (await vw.$('.pop')) ? await vw.textContent('.pop') : '';
  ok(!/Delete|Insert row|Clear|Paste/.test(vm), 'viewer right-click menu has no delete / insert / paste: ' + vm.slice(0, 80));
  await vw.keyboard.press('Escape'); await vw.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.remove()));
  await vw.evaluate(id => window.__crm.open(id), await vw.$eval('.gs tbody tr[data-rid]', e => e.dataset.rid)); await vw.waitForTimeout(500);
  const dt = await vw.evaluate(() => [...document.querySelectorAll('#box button, .drawer button, .rec button')].map(b => (b.dataset.act || '') + ':' + b.textContent.trim()).join(' | '));
  ok(!/delrow|Delete|Save|Mark converted|Arrange|Assign/i.test(dt), 'viewer record panel has no delete / save / convert buttons: ' + dt.slice(0, 160));
  await vw.keyboard.press('Escape');
  ok(!(await vw.$('.sb [data-tip="Connect to master"]')) && !(await vw.$('.sb [data-tip="Permissions & access"]')), 'viewer sees no admin pages');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log(`sources UI: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
