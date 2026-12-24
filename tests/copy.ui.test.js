// Copy, paste and typing in a sheet right after using the search box or a filter. BASE=... DATA=... node tests/copy.ui.test.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE, db = require(require('path').resolve(process.env.DATA) + '/db.json'), bid = db.businesses[0].id, sh = db.sheets.find(s => s.name === 'Leads');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] }), errs = [];
  const c = await b.newContext({ viewport: { width: 1600, height: 900 } }); await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.request.post(BASE + '/api/login', { data: { login: 'varrun-bags.admin', password: 'pass1234' } }); await p.goto(BASE + `/#/b/${bid}/sheets/${sh.id}`); await p.waitForSelector('.gs tbody tr[data-rid]');
  const rows = db.rows.filter(r => r.sheetId === sh.id && r.phone), r = rows[rows.length - 1], r2 = rows[rows.length - 2], Q = '[data-act="gq"]';
  const cell = (id, k) => `.gs tr[data-rid="${id}"] td[data-k="${k}"]`, setClip = t => p.evaluate(t => navigator.clipboard.writeText(t), t), clip = () => p.evaluate(() => navigator.clipboard.readText());
  const get = id => p.evaluate(async i => (await fetch('/api/rows/' + i)).json(), id), copy = async () => { await setClip('OLD'); await p.keyboard.press('Control+c'); await p.waitForTimeout(250); return clip(); };
  const search = async (q, w = 500) => { await p.click(Q); await p.fill(Q, q); await p.waitForTimeout(w); };
  await search(r.phone); await p.click(cell(r.id, 'phone')); ok(await copy() === r.phone, 'cell copied after a search');
  ok(await p.inputValue(Q) === r.phone, 'search text kept'); ok(!(await p.$('.gs tr[data-rid="' + r2.id + '"]')), 'sheet still filtered');
  await search(''); await search(r.phone, 0); await p.click(cell(r.id, 'phone')); await p.waitForTimeout(600); ok(await copy() === r.phone, 'cell clicked at once after typing the search is copied');
  await search(r.phone); await p.click(cell(r.id, 'name')); await p.hover(cell(r.id, 'name')); await p.mouse.down(); await p.hover(cell(r.id, 'phone')); await p.mouse.up(); { const t = await copy(); ok(t.startsWith(r.name) && t.endsWith(r.phone) && t.includes('\t'), 'dragged cells copied after a search: ' + JSON.stringify(t)); }
  await search(r.phone); await setClip('Pasted name'); await p.click(cell(r.id, 'name')); await p.keyboard.press('Control+v'); await p.waitForTimeout(700); ok((await get(r.id)).name === 'Pasted name', 'paste goes into the cell'); ok(await p.inputValue(Q) === r.phone, 'paste does not change the search');
  await search(r.phone); await p.click(cell(r.id, 'name')); await p.keyboard.type('Typed'); await p.keyboard.press('Enter'); await p.waitForTimeout(700); ok((await get(r.id)).name === 'Typed', 'typing goes into the cell'); ok(await p.inputValue(Q) === r.phone, 'typing does not change the search');
  await search(r.phone); await p.click(`.gs tr[data-rid="${r.id}"] td.rn`); await p.waitForTimeout(400); { const t = await copy(); ok(t.includes(r.phone) && t.includes('Typed') && !t.includes('\n'), 'selected row copied: ' + JSON.stringify(t)); }
  await search(''); await p.click(cell(r2.id, 'phone')); ok(await copy() === r2.phone, 'cell copied with no search');
  await p.click(Q); await p.keyboard.type('hello'); await p.keyboard.press('Control+a'); ok(await copy() === 'hello', 'copying text inside the search box still works');
  await search(''); ok(!errs.length, 'no page errors: ' + errs.join(' | ')); console.log(`copy UI: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
