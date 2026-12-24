// Browser test: import a file as its own sheet tab, connect it to the master sheet, change connections. Run via tests/run.sh
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:4100', DATA = path.resolve(process.env.DATA || 'test-data/ui'), db = require(DATA + '/db.json');
const bid = db.businesses[0].id, leads = db.sheets.find(s => s.name === 'Leads');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] }); const errs = [];
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/#/login'); await p.waitForSelector('#lgE'); await p.evaluate(async () => { await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'varrun-bags.admin', password: 'pass1234' }) }); });
  await p.goto(BASE + '/'); await p.waitForSelector('.sb .sbi');
  const csv = path.join(DATA, 'client-leads.csv');
  fs.writeFileSync(csv, 'Date,Number,Name,Business Name,Type,Assignee,Comment\n2026-10-08,863 924 8394,Arja Vara Prasad,,Website,Sam Staff,asked to call back\n2026-10-15,98499 28274,Naveen Reddy,,Both,Sam Staff,Intrested\n');
  await p.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
  await p.click('[data-act="import"]'); await p.setInputFiles('#isF', csv); await p.waitForSelector('.srcws'); await p.click('[data-act="impsheetgo"]');
  await p.waitForSelector('.tbs .tb.on .tbwait', { timeout: 8000 });
  const heads = await p.$$eval('.gs thead th.hn', e => e.map(x => x.textContent.trim()));
  ok(heads.some(h => /Business Name/.test(h)) && heads.some(h => /Assignee/.test(h)), 'imported file is its own sheet tab with original columns: ' + heads.join('|').slice(0, 120));
  ok(!(await p.$('.xlnote.mnote')) && await p.$('.tbs .tb.on .tbwait'), 'no header text on the sheet; the tab shows a small not-connected dot');
  await p.click('.tbs .tb.on', { button: 'right' }); await p.waitForSelector('.pop'); ok(/Connect to master sheet/.test(await p.textContent('.pop')), 'tab right-click offers Connect to master sheet'); await p.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.remove()));
  const sid = await p.evaluate(() => location.hash.split('/').pop());
  ok(await p.evaluate(sid => { const S = window.__crm.S; return S.sheets.find(x => x.id === sid).master.on === false; }, sid), 'not connected after import');
  await p.goto(BASE + `/#/b/${bid}/master`); await p.waitForSelector('.gs');
  ok(!(await p.evaluate(() => [...document.querySelectorAll('.gs tbody td')].some(td => /Arja Vara/.test(td.textContent)))), 'records not shown in the master sheet before connecting');
  // the one page
  await p.click('.sb [data-tip="Connect to master"]'); await p.waitForSelector('[data-act="shconnect"]');
  ok(/not connected/.test(await p.textContent('#main')) && /Connect these to the master sheet/.test(await p.textContent('#main')), 'Connect to master page lists every sheet with its state');
  await p.click(`[data-act="shconnect"][data-id="${sid}"]`); await p.waitForSelector('.shpick');
  const col = n => p.evaluate(([sid, n]) => window.__crm.S.sheets.find(x => x.id === sid).columns.find(c => c.name === n).id, [sid, n]);
  await p.dragAndDrop(`.cbl[data-h="${await col('Name')}"]`, '.cbr[data-k="name"]'); await p.waitForTimeout(300);
  ok((await p.inputValue(`.shpick[data-h="${await col('Name')}"]`)) === 'name', 'drag and drop connects a column');
  await p.click(`.cbl[data-h="${await col('Number')}"] .cbn`); await p.click('.cbr[data-k="phone"]');
  await p.click(`.cbl[data-h="${await col('Comment')}"] .cbn`); await p.click('.cbr[data-k="notes"]');
  await p.selectOption(`.shpick[data-h="${await col('Assignee')}"]`, 'owner'); await p.selectOption(`.shpick[data-h="${await col('Date')}"]`, 'added');
  { await p.waitForTimeout(300); const n = await p.evaluate(() => document.querySelectorAll('#cb .cbsvg path').length); ok(n === 5, 'five connections drawn: ' + n); }
  await p.click('[data-act="shconfirm"]'); await p.waitForTimeout(1200);
  await p.goto(BASE + `/#/b/${bid}/master`); await p.waitForSelector('.gs'); await p.fill('[data-act="gq"]', 'Arja'); await p.waitForTimeout(600);
  const row = await p.evaluate(() => { const r = window.__crm.S.rows.find(x => x.name === 'Arja Vara Prasad'); return r && [r.phone, r.notes, r.owner && window.__crm.S.users.find(u => u.id === r.owner).name]; });
  ok(row && row[0] === '863 924 8394' && row[1] === 'asked to call back' && row[2] === 'Sam Staff', 'after confirming, the records are in the master sheet with the right fields: ' + JSON.stringify(row));
  ok(await p.evaluate(() => [...document.querySelectorAll('.gs tbody td')].some(td => /Arja Vara/.test(td.textContent))), 'shown in the master sheet grid');
  // change the connections later
  await p.click('.sb [data-tip="Connect to master"]'); await p.waitForSelector(`[data-act="shconnect"][data-id="${sid}"]`); await p.click(`[data-act="shconnect"][data-id="${sid}"]`); await p.waitForSelector('.shpick');
  await p.selectOption(`.shpick[data-h="${await col('Type')}"]`, 'source'); await p.click('[data-act="shconfirm"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => window.__crm.S.rows.find(x => x.name === 'Arja Vara Prasad').source === 'Website'), 'changed connections are re-applied');
  // add a master column from the board while a sheet column is armed → connected straight away
  await p.click('.sb [data-tip="Connect to master"]'); await p.waitForSelector(`[data-act="shconnect"][data-id="${sid}"]`); await p.click(`[data-act="shconnect"][data-id="${sid}"]`); await p.waitForSelector('.shpick');
  ok(!(await p.$$eval('.cbr', e => e.map(x => x.textContent))).some(t => /custom field/.test(t)), 'right side shows only master columns');
  await p.click(`.cbl[data-h="${await col('Business Name')}"] .cbn`); await p.click('[data-act="mcadd"]'); await p.fill('#mcN', 'Shop name'); await p.click('[data-act="mcaddgo"]'); await p.waitForTimeout(800);
  ok(/Shop name/.test(await p.textContent('.cbr:last-of-type, #cb')), 'new master column shows on the board');
  await p.click('[data-act="shconfirm"]'); await p.waitForTimeout(1000);
  await p.goto(BASE + `/#/b/${bid}/master`); await p.waitForSelector('.gs');
  ok(await p.$('th.hn:has-text("Shop name")'), 'master sheet shows the new master column');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log(`master UI: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
