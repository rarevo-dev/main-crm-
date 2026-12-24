// Row selection by row numbers + side panel (instant apply) + right-click menu. Run via tests/run.sh
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:4100', db = require(path.resolve(process.env.DATA || 'test-data/ui') + '/db.json');
const bid = db.businesses[0].id, leads = db.sheets.find(s => s.name === 'Leads');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] }); const errs = [];
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/#/login'); await p.waitForSelector('#lgE'); await p.evaluate(async () => { await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'varrun-bags.admin', password: 'pass1234' }) }); });
  await p.goto(BASE + '/'); await p.waitForSelector('.sb .sbi');
  await p.goto(BASE + `/#/b/${bid}/sheets/${leads.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
  ok(!(await p.$('.gs tbody input[type=checkbox]')) && !(await p.$('.gs thead input[type=checkbox]')), 'no checkboxes in the sheet');
  const num = i => `.gs tbody tr[data-rid] .rnum2 >> nth=${i - 1}`;
  // click 1 → selected, panel opens
  await p.click(num(1)); await p.waitForSelector('.selp');
  ok(/1 row selected/.test(await p.textContent('.selp')), 'clicking a row number selects it and opens the side panel');
  // drag 1 → 4 (starting from an unselected row selects)
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const a = await p.$(num(1)), z = await p.$(num(4)); const ba = await a.boundingBox(), bz = await z.boundingBox();
  await p.mouse.move(ba.x + 5, ba.y + 5); await p.mouse.down(); await p.mouse.move(bz.x + 5, bz.y + 5, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok(/4 rows selected/.test(await p.textContent('.selp')), 'dragging down the row numbers selects several rows');
  // shift / ctrl
  await p.click(num(6), { modifiers: ['Shift'] }); await p.waitForTimeout(300); ok(/6 rows selected/.test(await p.textContent('.selp')), 'Shift+click extends the selection');
  await p.click(num(2), { modifiers: ['Control'] }); await p.waitForTimeout(300); ok(/5 rows selected/.test(await p.textContent('.selp')), 'Ctrl+click removes one row');
  const ids = await p.evaluate(() => [...window.__crm.UI.sel]);
  // instant apply
  await p.click('.selp [data-act="spset"][data-k="status"][data-v="Interested"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).status === 'Interested'), ids), 'status applies to all selected rows straight away (no Apply button)');
  await p.click('.selp [data-act="spcolor"][data-v="green"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).color === 'green'), ids), 'colour applies to all selected rows straight away');
  await p.click('.selp [data-act="spfu"][data-v="tm"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).followUp > Date.now()), ids), 'follow-up applies straight away');
  ok(!(await p.$('.selp [data-act="bulk"]')) && !/Apply/.test(await p.textContent('.selp')), 'panel has no Apply buttons');
  // undo
  await p.keyboard.press('Control+z'); await p.waitForTimeout(900); await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).color !== 'green'), ids), 'Ctrl+Z undoes the colour');
  // right-click menu
  await p.click(num(3), { button: 'right' }); await p.waitForSelector('.pop');
  ok(/rows selected/.test(await p.textContent('.pop')) && /Status/.test(await p.textContent('.pop')) && /Colour/.test(await p.textContent('.pop')), 'right-click opens the pop-up with the same actions');
  await p.click('.pop [data-act="spset"][data-v="Contacted"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(ids => ids.every(id => window.__crm.S.rows.find(r => r.id === id).status === 'Contacted'), ids), 'pop-up action applies to all selected rows');
  // esc clears
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(!(await p.$('.selp')), 'Esc clears the selection and closes the panel');
  // header: select all
  await p.click('.gs th.rnh'); await p.waitForSelector('.selp'); ok(/rows selected/.test(await p.textContent('.selp')), 'top-left cell selects all rows');
  // move: select row 1, drag its number onto row 5 → the record moves, numbers stay in order
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(() => { Object.values(window.__crm.UI.grid).forEach(g => { g.sort = 'pos'; g.dir = 1; }); window.__crm.render(); }); await p.waitForTimeout(400);   // rows move in sheet order (newest first is the default)
  const first = await p.evaluate(() => window.__crm.UI.vrows[0]);
  await p.click(num(1)); await p.waitForSelector('.selp');
  const m1 = await (await p.$(num(1))).boundingBox(), m5 = await (await p.$(num(5))).boundingBox();
  await p.mouse.move(m1.x + 5, m1.y + 5); await p.mouse.down(); await p.mouse.move(m5.x + 5, m5.y + 5, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1000);
  const at = await p.evaluate(id => window.__crm.UI.vrows.indexOf(id), first);
  ok(at === 4, 'dragging a selected row number moves the record (now at row ' + (at + 1) + ')');
  ok((await p.textContent(num(1))).trim() === '1', 'row numbers stay 1, 2, 3…');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
  ok(await p.evaluate(id => window.__crm.UI.vrows.indexOf(id), first) === 0, 'Ctrl+Z puts the row back');
  // delete: rows below move up
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const before = await p.evaluate(() => window.__crm.UI.vrows.length), third = await p.evaluate(() => window.__crm.UI.vrows[2]);
  await p.click(num(2)); await p.waitForSelector('.selp'); await p.click('.selp [data-act="spdel"]'); await p.click('[data-act="spdelgo"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => window.__crm.UI.vrows.length) === before - 1 && await p.evaluate(() => window.__crm.UI.vrows[1]) === third, 'deleting a row: the rows below move up, no gap');
  // insert below via panel
  await p.click(num(1)); await p.waitForSelector('.selp'); await p.click('.selp [data-act="spins"][data-v="down"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => { const r = window.__crm.S.rows.find(x => x.id === window.__crm.UI.vrows[1]); return r && !r.name; }), 'insert row below adds an empty row under the selected one');
  // add 100 at the end
  await p.keyboard.press('Escape'); const n0 = await p.evaluate(() => window.__crm.UI.vrows.length);
  await p.click('[data-act="addn"][data-v="100"]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => window.__crm.UI.vrows.length) === n0 + 100, 'Add 100 adds exactly 100 empty rows at the end');
  await p.fill('#addnN', '7'); await p.click('[data-act="addn"][data-v="custom"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => window.__crm.UI.vrows.length) === n0 + 107, 'custom number of rows');
  // master sheet works the same
  await p.keyboard.press('Escape'); await p.goto(BASE + `/#/b/${bid}/master`); await p.waitForSelector('.gs tbody tr[data-rid]'); await p.click(num(1)); await p.waitForSelector('.selp'); ok(true, 'same on the master sheet');
  // clicking a normal cell closes the selected-rows panel; shift-click keeps it
  await p.click('.gs tbody tr[data-rid] >> nth=4 >> td.c >> nth=3'); await p.waitForTimeout(500); ok(!(await p.$('.selp')), 'clicking a cell closes the row panel');
  await p.click(num(2)); await p.waitForSelector('.selp'); await p.click('.gs tbody tr[data-rid] >> nth=5 >> td.c >> nth=3', { modifiers: ['Shift'] }); await p.waitForTimeout(400); ok(!!(await p.$('.selp')), 'shift-click keeps the row panel');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); console.log(`select UI: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
