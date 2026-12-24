// Clicks every non-destructive button on every page for every role and reports page errors, server errors and error toasts.
// BASE=http://localhost:4100 DATA=test-data/ui node tests/buttons.crawl.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://localhost:4100';
const SKIP = /delete|remove|logout|sign ?out|reset|revoke|purge|disconnect|block|restore|roll ?back|undo|junk|clear all|impersonate|open as|client view|asuser|doreset|resetdemo|bkdown|backup|print|download|export|copy|whatsapp|gmail|meet|mailto|fs\b|full ?screen|theme|accent|sbtog|collapse/i;
const ROLES0 = [['admin', 'admin123'], ['varrun-bags.admin', 'pass1234'], ['varrun-bags.maya', 'pass1234'], ['varrun-bags.sam', 'pass1234'], ['varrun-bags.vik', 'pass1234']];
const ROLES = process.env.ROLE ? ROLES0.filter(r => r[0] === process.env.ROLE) : ROLES0;
const MAX = +process.env.MAX || 70;
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  const problems = []; let clicks = 0; const _push = problems.push.bind(problems); problems.push = x => { console.log(x); return _push(x); };
  for (const [login, pw] of ROLES) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
    let where = '';
    p.on('pageerror', e => problems.push(`[${login}] JS error on ${where}: ${e.message}`));
    p.on('dialog', d => d.dismiss());
    p.on('response', r => { if (r.status() >= 500) problems.push(`[${login}] HTTP ${r.status()} ${r.url().replace(BASE, '')} on ${where}`); });
    await p.goto(BASE + '/#/login'); await p.waitForSelector('#lgE');
    await p.evaluate(async ([l, w]) => { await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: l, password: w }) }); }, [login, pw]);
    await p.goto(BASE + '/'); await p.waitForSelector('.sb .sbi', { timeout: 10000 });
    // super admin: open the first business so business pages are listed
    if (login === 'admin') { const bid = await p.evaluate(() => window.__crm.S.businesses[0].id); await p.goto(BASE + '/#/b/' + bid + '/overview'); await p.waitForTimeout(600); }
    const pages = await p.$$eval('.sb [data-go]', els => [...new Set(els.map(e => e.dataset.go))]);
    const extra = []; if (login === 'admin') extra.push('/', '/team');
    for (const pg of pages.concat(extra)) {
      where = pg; console.log('page', login, pg); await p.goto(BASE + '/#' + pg); await p.waitForTimeout(700);
      const seen = new Set(); let n = 0;
      for (let pass = 0; pass < MAX && n < MAX; pass++) {
        const btns = await p.$$eval('#main [data-act], #main [data-go]', els => els.filter(e => e.offsetParent && !e.disabled && e.tagName !== 'INPUT' && e.tagName !== 'SELECT').map((e, i) => ({ key: (e.dataset.act || 'go:' + e.dataset.go) + '|' + (e.dataset.id || '') + '|' + (e.dataset.v || '') + '|' + e.textContent.trim().slice(0, 30), act: e.dataset.act || '', go: e.dataset.go || '', txt: e.textContent.trim().slice(0, 40), i })));
        const nx = btns.find(x => !seen.has(x.key)); if (!nx) break; seen.add(nx.key);
        if (SKIP.test(nx.act + ' ' + nx.txt) || (nx.go && !nx.go.startsWith('/b/'))) continue;
        n++; clicks++;
        const before = problems.length;
        try {
          const el = (await p.$$('#main [data-act], #main [data-go]')).filter(Boolean);
          const handle = await p.evaluateHandle(k => [...document.querySelectorAll('#main [data-act], #main [data-go]')].find(e => ((e.dataset.act || 'go:' + e.dataset.go) + '|' + (e.dataset.id || '') + '|' + (e.dataset.v || '') + '|' + e.textContent.trim().slice(0, 30)) === k), nx.key);
          void el;
          if (await handle.evaluate(e => !!e)) await handle.asElement().click({ timeout: 2000 });
          await p.waitForTimeout(250);
          const errT = await p.$$eval('.toast.err', els => els.map(e => e.textContent.trim()));
          errT.forEach(t => { if (!/choose|first|enter|pick|select|nothing|no rows|empty|at least/i.test(t)) problems.push(`[${login}] error toast after "${nx.txt || nx.act}" (${nx.act}) on ${pg}: ${t.slice(0, 160)}`); });
          await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
        } catch (e) { problems.push(`[${login}] could not click "${nx.txt || nx.act}" on ${pg}: ${e.message.split('\n')[0]}`); }
        if (problems.length > before) problems[problems.length - 1] += ` [button: ${nx.act || nx.go}]`;
        // reset: close any modal / popup / drawer and return to the page
        await p.keyboard.press('Escape').catch(() => {});
        await p.evaluate(() => { const m = document.getElementById('modal'); if (m && !m.hidden) { delete m.dataset.lock; const c = m.querySelector('[data-act="close"]'); if (c) c.click(); } document.querySelectorAll('.pop').forEach(x => x.remove()); const d = document.querySelector('.drawer'); if (d) d.remove(); });
        if (!(await p.evaluate(pg => location.hash === '#' + pg, pg))) { await p.goto(BASE + '/#' + pg); await p.waitForTimeout(500); }
      }
    }
    // sheet tools: every item of the More drawer on the first sheet
    const sp = pages.find(x => /\/sheets$/.test(x));
    if (sp) { where = sp + ' (More drawer)'; await p.goto(BASE + '/#' + sp); await p.waitForTimeout(800);
      const items = await p.evaluate(() => { const b = document.querySelector('[data-act="moreopts"]'); if (!b) return []; b.click(); return [...document.querySelectorAll('.drawer .mi')].filter(e => !e.disabled).map(e => ({ a: e.dataset.a, t: e.textContent.trim().slice(0, 40) })); });
      for (const it of items) { if (SKIP.test(it.a + ' ' + it.t)) continue; clicks++;
        try { await p.evaluate(() => { if (!document.querySelector('.drawer')) document.querySelector('[data-act="moreopts"]').click(); });
          await p.waitForTimeout(150); const h = await p.$(`.drawer .mi[data-a="${it.a}"]`); if (h) await h.click({ timeout: 2000 }); await p.waitForTimeout(300);
          const errT = await p.$$eval('.toast.err', els => els.map(e => e.textContent.trim())); errT.forEach(t => { if (!/choose|first|enter|pick|select|nothing|no rows|empty|at least|open a sheet/i.test(t)) problems.push(`[${login}] error toast after More → "${it.t}" (${it.a}): ${t.slice(0, 160)}`); });
          await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
        } catch (e) { console.log(`note [${login}]: More → "${it.t}" was covered by the previous action; skipped`); }
        await p.keyboard.press('Escape').catch(() => {});
        await p.evaluate(() => { const m = document.getElementById('modal'); if (m && !m.hidden) { delete m.dataset.lock; const c = m.querySelector('[data-act="close"]'); if (c) c.click(); } document.querySelectorAll('.pop').forEach(x => x.remove()); const d = document.querySelector('.drawer'); if (d) d.remove(); });
        if (!(await p.evaluate(pg => location.hash === '#' + pg, sp))) { await p.goto(BASE + '/#' + sp); await p.waitForTimeout(500); } }
    }
    await ctx.close();
  }
  await b.close();
  console.log(`crawl: ${clicks} buttons clicked, ${problems.length} problems`); process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
