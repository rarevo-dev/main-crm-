// Public home page, the login choices and the Businesses page. BASE=... DATA=... node tests/landing.ui.test.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE, db = require(require('path').resolve(process.env.DATA) + '/db.json'), slug = db.businesses[0].slug;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] }), errs = [];
  const page = async (o = {}) => { const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...o })).newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const sign = async (p, id, pw) => { await p.fill('#lgE', id); await p.fill('#lgP', pw); await p.click('#lgGo'); await p.waitForSelector('.sb .sbi', { timeout: 6000 }).catch(() => {}); return !!(await p.$('.sb .sbi')); };
  // visitor
  let p = await page(); await p.goto(BASE + '/'); await p.waitForSelector('.lp h1'); ok(true, 'visitor sees the home page');
  ok(!(await p.textContent('.lp')).includes(db.businesses[0].name), 'home page does not name any client business');
  ok(/Sample data/.test(await p.textContent('.lpshot')), 'preview is marked as sample data');
  for (const s of ['features', 'why', 'connect', 'login', 'faq']) {
    await p.click(`.lpn nav [data-v="${s}"]`); await p.waitForTimeout(120);
    ok(await p.evaluate(s => { const r = document.getElementById('lp-' + s).getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, s), 'menu goes to ' + s);
  }
  await p.click('.lpq summary'); ok(await p.isVisible('.lpq details[open] p'), 'question opens');
  // login choices
  for (const [v, h, kind] of [['staff', '#/login', 'staff'], ['owner', '#/login', 'owner'], ['super', '#/admin', null]]) {
    await p.click(`.lpls [data-v="${v}"]`); await p.waitForSelector('#lgE');
    ok(await p.evaluate(() => location.hash) === h, v + ' opens ' + h);
    ok(kind ? await p.inputValue('#lgK') === kind : !(await p.$('#lgK')), v + ' account type is chosen');
    await p.click('.lgback'); await p.waitForSelector('.lp h1');
  }
  await p.click('.lpn [data-act="lplogin"]'); await p.waitForSelector('#lgB'); await p.selectOption('#lgB', slug); await p.selectOption('#lgK', 'staff');
  await p.evaluate(() => { window.__flash = 0; new MutationObserver(() => { if (document.querySelector('.lp')) window.__flash++; }).observe(document.getElementById('app'), { childList: true }); });
  ok(await sign(p, 'varrun-bags.sam', 'pass1234'), 'team member signs in'); ok(await p.evaluate(() => window.__flash) === 0, 'home page does not flash while signing in');
  // session ended while working
  await p.context().clearCookies(); await p.waitForSelector('#lgE', { timeout: 12000 }).catch(() => {}); ok(!!(await p.$('#lgE')), 'ended session goes to sign-in, not the home page');
  await p.goto(BASE + '/'); await p.reload(); await p.waitForSelector('#lgE', { timeout: 5000 }).catch(() => {}); ok(!!(await p.$('#lgE')), 'a returning team member gets the sign-in page directly');
  await p.click('.lgback'); await p.waitForSelector('.lp h1'); ok(true, 'and can go to the home page');
  p = await page(); await p.goto(BASE + '/login/' + slug); await p.waitForSelector('#lgE'); ok(await p.getAttribute('#loginForm', 'data-gate') === slug, 'business login link still works');
  // system admin
  p = await page(); await p.goto(BASE + '/#/admin'); await p.waitForSelector('#lgE'); ok(await sign(p, 'admin', 'admin123'), 'system admin signs in');
  await p.waitForSelector('.hv'); const t = await p.textContent('.hv');
  for (const w of ['Welcome back', 'Businesses', 'Business admins', 'Team members', 'Temporary passwords', 'Active', 'Onboarding', 'Paused', 'WhatsApp connected', 'Meta connected', 'Websites connected', 'Your businesses']) ok(t.includes(w), 'Businesses page shows ' + w);
  const dash = await p.$$eval('.hvs,.hvms,.bgrid', e => e.map(x => x.textContent).join(' ')); ok(!/lead|follow-up|sheets\b(?! *<)/i.test(dash.replace(/Details · WhatsApp · Meta · Sheets/, '').replace(/website leads/g, '')), 'no leads, follow-ups or sheet counts on the system admin dashboard');
  await p.waitForTimeout(2200); ok(!(await p.$('.top .badge.nb')) && !(await p.$('.toast')), 'no lead bell count or reminder on the dashboard');
  await p.goto(BASE + `/#/b/${db.businesses[0].id}/overview`); await p.waitForSelector('.dsh'); ok(/Total leads/.test(await p.textContent('.dsh')) && !!(await p.$('.top .badge.nb')), 'leads and the bell count show inside a business'); await p.goto(BASE + '/#/'); await p.waitForSelector('.hv');
  await p.waitForTimeout(500); await p.click('.hvm[data-v="paused"]'); await p.waitForTimeout(150); ok((await p.$$('.bcard')).length === db.businesses.filter(x => x.status === 'paused').length, 'Paused tile filters the cards');
  await p.click('.chip[data-v="all"]'); await p.fill('[data-act="homeq"]', db.businesses[1].name); await p.waitForTimeout(300); ok((await p.$$('.bcard')).length === 1, 'search finds one business');
  await p.fill('[data-act="homeq"]', ''); await p.waitForTimeout(300); await p.click('.hvk[data-go="/team"]'); await p.waitForSelector('.utbl'); ok(true, 'People tile opens Users');
  await p.goto(BASE + '/#/'); await p.waitForSelector('.hv'); await p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'logout'; document.body.appendChild(x); x.click(); });
  await p.waitForSelector('.lp h1', { timeout: 5000 }).catch(() => {}); ok(!!(await p.$('.lp h1')), 'signing out returns to the home page');
  // phone
  p = await page({ viewport: { width: 390, height: 844 } }); await p.goto(BASE + '/'); await p.waitForSelector('.lp h1'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  ok(!(await p.isVisible('.lpn nav')), 'phone menu closed'); await p.click('.lpmenu'); ok(await p.isVisible('.lpn nav'), 'phone menu opens'); await p.click('.lpn nav [data-v="login"]'); ok(!(await p.isVisible('.lpn nav')), 'phone menu closes after a choice');
  ok(!errs.length, 'no page errors: ' + errs.join(' | ')); console.log(`home page UI: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
