// Permission switches on screen: assign, deal value, cancel follow-ups. BASE=... DATA=... node tests/switches.ui.test.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE, db = require(require('path').resolve(process.env.DATA) + '/db.json'), bid = db.businesses[0].id, sh = db.sheets.find(s => s.name === 'Leads'), U = n => db.users.find(u => u.username === 'varrun-bags.' + n);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] }), errs = [];
  const login = async (l, pw) => { const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.request.post(BASE + '/api/login', { data: { login: l, password: pw } }); return p; };
  const o = await login('varrun-bags.admin', 'pass1234'), put = (u, d) => o.request.put(BASE + '/api' + u, { data: d });
  await put(`/sheets/${sh.id}/access`, { view: [], edit: [U('sam').id] });
  const rows = db.rows.filter(r => r.sheetId === sh.id).slice(-3); for (const r of rows) await put('/rows/' + r.id, { price: 900, followUp: Date.now() + 36e5 });
  await o.goto(BASE + `/#/b/${bid}/permissions`); await o.click('[data-act="pmtab"][data-v="roles"]'); await o.waitForSelector('[data-act="pmrole"][data-v="lead.assign"]');
  ok(!(await o.$('[data-act="pmrole"][data-v="lead.delete"]')), 'no Delete leads switch on the permissions screen');
  for (const who of ['maya', 'sam']) for (const on of [false, true]) {
    const t = `${who} ${on ? 'ON' : 'OFF'}: `; await put(`/businesses/${bid}/perms`, { user: { [U(who).id]: { 'lead.assign': on, 'fin.editDeal': on, 'fin.viewDeal': true, 'fu.delete': on, 'lead.bulk': true } } });
    const p = await login('varrun-bags.' + who, 'pass1234'); await p.goto(BASE + `/#/b/${bid}/sheets/${sh.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
    const id = rows[0].id, cell = k => `.gs tr[data-rid="${id}"] td[data-k="${k}"]`; await p.waitForSelector(cell('owner'));
    ok(!!(await p.$(cell('owner') + '[data-ro]')) === !on, t + 'POC cell ' + (on ? 'editable' : 'read-only'));
    ok(!!(await p.$(cell('price') + '[data-ro]')) === !on, t + 'deal value cell ' + (on ? 'editable' : 'read-only'));
    const val = k => p.evaluate(async ([i, k]) => (await (await fetch('/api/rows/' + i)).json())[k], [id, k]);
    if (on) { await p.click(cell('price')); await p.keyboard.type('4321'); await p.keyboard.press('Enter'); await p.waitForTimeout(600); ok(await val('price') === 4321, t + 'deal value saved from the sheet');
      await p.click(cell('owner')); await p.waitForSelector('.ddov .ddo', { timeout: 4000 }).catch(() => {}); await p.click(`.ddov .ddo[data-dv="${U('sam').id}"]`, { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600); ok(await val('owner') === U('sam').id, t + 'lead assigned from the sheet'); await p.keyboard.press('Escape'); }
    await p.click(cell('followUp')); await p.keyboard.press('Delete'); await p.waitForTimeout(700); ok(!(await val('followUp')) === on, t + 'emptying a follow-up in the sheet ' + (on ? 'works' : 'is refused'));
    await p.click(`.gs tr[data-rid="${rows[1].id}"] td.rn`); await p.waitForSelector('.selp'); ok(!!(await p.$('.selp [data-act="spfu"][data-v="x"]')) === on, t + 'Remove follow-up button ' + (on ? 'shown' : 'hidden'));
    ok(!(await p.$('.selp [data-act="spdel"]')), t + 'no delete button'); 
    await put('/rows/' + id, { price: 900, owner: '', followUp: Date.now() + 36e5 }); await p.context().close();
  }
  ok(!errs.length, 'no page errors: ' + errs.join(' | ')); console.log(`switches UI: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
