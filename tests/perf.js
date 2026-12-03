// node perf.js <base> <bizSheetHash> <cpuThrottle> <label>
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const [base, hash, thr, label] = process.argv.slice(2);
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); if (+thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
  await p.request.post(base + '/api/login', { data: { login: 'admin', password: 'admin123' } });
  const t0 = Date.now(); await p.goto(base + '/' + hash); await p.waitForSelector('.gs tbody tr[data-rid]', { timeout: 120000 }); const load = Date.now() - t0;
  const r = await p.evaluate(async () => {
    const w = document.querySelector('.sheetwrap'), n = window.__crm.UI.vlist.length, dom = () => document.querySelectorAll('.gs tbody tr').length;
    const frame = () => new Promise(r => requestAnimationFrame(() => r()));
    // scroll: 60 jumps across the whole sheet, time each frame
    const times = []; for (let i = 0; i < 60; i++) { const t = performance.now(); w.scrollTop = (w.scrollHeight - w.clientHeight) * (i / 59); w.dispatchEvent(new Event('scroll')); await frame(); await frame(); times.push(performance.now() - t); }
    times.sort((a, b) => a - b);
    // smooth scroll like a trackpad: 120px per frame for 150 frames, record frame intervals
    w.scrollTop = 0; await frame(); const iv = []; let last = performance.now();
    for (let i = 0; i < 150; i++) { w.scrollTop += 120; await frame(); const now = performance.now(); iv.push(now - last); last = now; }
    iv.sort((a, b) => a - b); const smoothP50 = +iv[75].toFixed(1), smoothP95 = +iv[142].toFixed(1), jank = iv.filter(x => x > 50).length;
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    // search
    const q = document.querySelector('[data-act="gq"]'); let t = performance.now(); q.value = 'Lead 4242'; q.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => { const iv = setInterval(() => { const x = document.querySelector('.gs tbody tr[data-rid] td[data-k=name]'); if (x && /4242/.test(x.textContent)) { clearInterval(iv); r(); } }, 5); setTimeout(() => { clearInterval(iv); r(); }, 20000); });
    const search = Math.round(performance.now() - t);
    q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 600));
    // select-all + paint
    t = performance.now(); document.querySelector('.gs tbody tr[data-rid] td[data-k=email]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true })); await frame(); const selAll = Math.round(performance.now() - t);
    // filter by status
    document.querySelector('[data-act="ftoggle"]').click(); await frame(); await frame(); const st = document.querySelector('select[data-v="st"]'); t = performance.now(); st.value = 'Won'; st.dispatchEvent(new Event('change', { bubbles: true })); await frame(); await frame(); const filter = Math.round(performance.now() - t);
    return { rows: n, domRows: dom(), smoothFrameP50: smoothP50, smoothFrameP95: smoothP95, framesOver50ms: jank, jumpMedian: +times[30].toFixed(1), jumpP95: +times[57].toFixed(1), heapMB: mem, searchMs: search, selectAllMs: selAll, filterMs: filter };
  });
  // edit a cell and time the save round-trip
  await p.click('.gs tbody tr[data-rid] td[data-k=email]'); const te = Date.now(); await p.keyboard.type('x@y.com'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => !document.querySelector('.gs td.editing'), null, { timeout: 20000 }); const edit = Date.now() - te;
  console.log(JSON.stringify({ label, cpu: thr + 'x', loadMs: load, ...r, editSaveMs: edit }));
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
