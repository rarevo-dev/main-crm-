/* RAREVO CRM — front end (vanilla JS, no build step) */
(function () {
'use strict';
// reload / refresh always opens at the top of the page (the browser must not jump back down to where it was)
try { history.scrollRestoration = 'manual'; } catch (e) {}
const toTop = () => { const e = document.scrollingElement; if (e) e.scrollTop = 0; document.querySelectorAll('main,.bmain').forEach(m => { m.scrollTop = 0; }); document.querySelectorAll('.sheetwrap').forEach(w => { w.scrollTop = 0; }); };
let touched = false; ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(e => window.addEventListener(e, () => { touched = true; }, { capture: true, passive: true, once: true })); // never pull the page back once someone is using it
window.addEventListener('load', () => { const t = () => { if (!touched) toTop(); }; t(); setTimeout(t, 300); setTimeout(t, 1200); });
window.addEventListener('pageshow', toTop);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIN = 6e4, HR = 36e5, DAY = 864e5;
const { STATUSES, PRIOS, COLORS, digits } = window.RCore;
const SOURCES = ['Meta Ads', 'WhatsApp', 'Website', 'Email', 'Manual', 'Import'];
// lead sources for a business: its category's list (set when a category is chosen), else the basic list
const srcOf = bid => { const b = bid && typeof B === 'function' ? B(bid) : null; return b && Array.isArray(b.sources) && b.sources.length ? [...new Set([...b.sources, ...SOURCES])] : SOURCES; };
const TEMPC = { Hot: 'tmp-hot', Warm: 'tmp-warm', Cold: 'tmp-cold' };
const catOf = k => ((S && S.bizCats) || []).find(c => c.k === k);
const SC = { 'Meta Ads': 'meta', WhatsApp: 'wa', Website: 'web', Email: 'em', Manual: 'man', Import: 'imp' };
const ROLE_N = { super: 'System admin', owner: 'Business admin', manager: 'Manager', staff: 'Team member', viewer: 'Viewer' };
const ROLE_D = { owner: 'Full control of one business: team, sheets, settings, connections', manager: 'Works on every sheet and lead, imports and assigns — no team or settings', staff: 'Sees leads assigned to them and sheets shared with them', viewer: 'Read-only: can look at shared sheets, never change anything' };
const BLABEL = { name: 'Name', phone: 'Phone', email: 'Email', source: 'Source', status: 'Status', priority: 'Priority', owner: 'POC', added: 'Date added', followUp: 'Next follow-up', closed: 'Closure date', price: 'Sale price', notes: 'Notes', budget: 'Client budget' };
const LABELS = { red: 'Hot', orange: 'Urgent', yellow: 'Waiting', green: 'Ready to close', blue: 'Info sent', purple: 'VIP' };
const pad = n => String(n).padStart(2, '0');
// formatters are created once (making a new one per cell made scrolling big sheets slow)
const IFD = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), IFDs = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }), IFT = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const fD = t => { if (!t) return ''; const d = new Date(t); return isNaN(d) ? '' : IFD.format(d); };
const fDs = t => { if (!t) return ''; const d = new Date(t); return isNaN(d) ? '' : IFDs.format(d); };
const fT = t => { const d = new Date(t); return isNaN(d) ? '' : IFT.format(d); };
const fDT = t => t ? fD(t) + ', ' + fT(t) : '';
const inDT = t => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const inD = t => t ? inDT(t).slice(0, 10) : '';
const ymd = t => inD(t);
const pDT = v => v ? new Date(v).getTime() : null;
const pD = v => v ? new Date(v + 'T00:00').getTime() : null;
const sod = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const rel = t => { const d = t - Date.now(), a = Math.abs(d); const s = a < HR ? Math.max(1, Math.round(a / MIN)) + ' min' : a < DAY ? Math.round(a / HR) + ' h' : Math.round(a / DAY) + ' d'; return d < 0 ? s + ' ago' : 'in ' + s; };
const q15 = t => Math.round(t / 9e5) * 9e5;
const num = n => Math.round(+n || 0).toLocaleString('en-IN');
const MONEYF = {};
function money(n, cur) { try { const k = cur || 'INR'; return (MONEYF[k] || (MONEYF[k] = new Intl.NumberFormat('en-IN', { style: 'currency', currency: k, maximumFractionDigits: 0 }))).format(+n || 0); } catch (e) { return '₹' + num(n); } }
const ICON = {
  master: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18"/><circle cx="18" cy="18" r="3" fill="currentColor"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', sheet: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M9 4v16"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>', team: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4a3.5 3.5 0 0 1 0 7M22 20c0-3-2-5-5-5.5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>', plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>', wa: '<path d="M4 20l1.4-4A8 8 0 1 1 8 19z"/>', meta: '<path d="M3 15c2-8 5-9 9 0s7 8 9 0"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', chev: '<path d="M9 6l6 6-6 6"/>', biz: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', form: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 8h8M8 12h8M8 16h5"/>', bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z"/>', italic: '<path d="M10 4h8M6 20h8M14 4l-4 16"/>', txtc: '<path d="M6 16L12 4l6 12M8.5 11h7"/>', fill: '<path d="M5 11l7-7 7 7-7 7z"/><path d="M19 15s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4"/>', clear: '<path d="M4 20h16M7 16l10-10M17 16L7 6"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', wrap: '<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-4M15 16l-2 2 2 2M4 18h5"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12l2-1-2-4-2 1-2-1V5h-4v2L9 8 7 7 5 11l2 1v0l-2 1 2 4 2-1 2 1v2h4v-2l2-1 2 1 2-4z"/>', sync: '<path d="M20 11a8 8 0 0 0-14-5l-2 2M4 13a8 8 0 0 0 14 5l2-2M4 4v4h4M20 20v-4h-4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
};
ICON.search = '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>'; ICON.sync = '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/>'; ICON.bolt = '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'; ICON.und = '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'; ICON.alg = '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'; ICON.trash = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'; ICON.clock = '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'; ICON.log = '<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>';
const ic = n => `<svg class="i" viewBox="0 0 24 24">${ICON[n] || ''}</svg>`;
// light icon for things repeated on every row: one <i> painted by a CSS mask instead of a full <svg> per row (sheets scroll much faster)
const icl = n => `<i class="il il-${n}" aria-hidden="true"></i>`;
(() => { try { const st = document.createElement('style'); st.textContent = '.il{display:inline-block;width:13px;height:13px;background:currentColor;flex:none}' + ['wa', 'cal'].map(n => { const u = 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`) + '")'; return `.il-${n}{-webkit-mask:${u} center/contain no-repeat;mask:${u} center/contain no-repeat}`; }).join(''); document.head.append(st); } catch (e) {} })();

/* ---------------- state + api ---------------- */
let MODE = 'server', S = null, DL = null;
const UI = { fs: false, wrap: false, cur: null, editing: null, popEl: null, uOpen: {}, fs2: false, noside: false, last: {}, em: { range: '30', from: '', to: '' }, grid: {}, scopes: {}, sel: new Set(), menu: null, home: { q: '', f: 'all' }, cat: {}, wa: {}, waSel: new Set(), waQ: '', meta: { range: '30', from: '', to: '' }, rep: { range: 'month', from: '', to: '', ow: '' }, fu: { biz: '', ow: '' }, imp: null };
async function api(m, p, b) {
  if (m !== 'GET' && typeof UI !== 'undefined') UI.myW = (UI.myW || 0) + 1;
  if (MODE === 'demo') { const r = await window.RDemo.handle(m, p, b || {}); if (r.status >= 400) throw new Error(r.body.error || 'Error'); return r.body; }
  const res = await fetch('/api' + p, { method: m, headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined, credentials: 'same-origin' });
  let j = {}; try { j = await res.json(); } catch (e) {}
  if (res.status === 401 && p !== '/login') { cacheClear(); if (S) UI.wasIn = true; S = null; renderLogin(); throw new Error('Please sign in'); }
  if (!res.ok) throw new Error(j.error || 'Request failed (' + res.status + ')');
  return j;
}
const loadScript = src => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('Could not load ' + src)); document.head.append(s); });
/* a new version of the CRM: an open page loads it by itself as soon as nobody is typing in it; until then a small bar offers it */
const MY_BUILD = (() => { const x = document.querySelector('script[src*="js/app.js?v="]'); return x ? (/\?v=([\w.-]+)/.exec(x.src) || [])[1] || '' : ''; })();
let lastTouch = Date.now(); ['keydown', 'pointerdown'].forEach(t => document.addEventListener(t, () => { lastTouch = Date.now(); }, true));
const busyNow = () => { const a = document.activeElement, m = document.querySelector('#modal'); return !!(UI.editing || (m && !m.hidden) || document.querySelector('td.editing') || (a && a.matches && a.matches('input:not([type=checkbox]),textarea,select,[contenteditable=true]') && (a.value || a.isContentEditable))); };
async function buildCheck() {
  if (MODE !== 'server' || !MY_BUILD || document.hidden && UI.newBuild) return; let j = {}; try { j = await (await fetch('/api/health', { cache: 'no-store' })).json(); } catch (e) { return; }
  if (!j.build || j.build === MY_BUILD) return; UI.newBuild = j.build;
  let tried = ''; try { tried = sessionStorage.getItem('rarevo-build'); } catch (e) {} if (tried !== j.build && !busyNow() && Date.now() - lastTouch > 8000) { try { sessionStorage.setItem('rarevo-build', j.build); } catch (e) {} return location.reload(); }
  if (!document.querySelector('#newb')) { const d = document.createElement('div'); d.id = 'newb'; d.setAttribute('role', 'status'); d.innerHTML = '<span>The CRM was updated</span><button class="btn sm pri" type="button">Refresh now</button>'; d.querySelector('button').onclick = () => location.reload(); document.body.append(d); }
}
setInterval(buildCheck, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) buildCheck(); });
async function boot() {
  try { const r = await fetch('/api/health', { cache: 'no-store' }); const j = await r.json(); MODE = j && j.mode === 'server' ? 'server' : 'demo'; } catch (e) { MODE = 'demo'; }
  if (MODE === 'demo') await loadScript('js/demo.js');
  const fm = (location.hash || '').match(/^#\/f\/([\w-]+)/); if (fm) return renderPublicForm(fm[1]);
  // open instantly from this browser's saved copy, then fetch only what changed; no saved copy → normal full load
  if (MODE === 'server' && await cacheLoad()) { try { applyTheme(); render(); } catch (e) {} await dataSync(true); } else await refresh();
  setInterval(tick, 30000); setTimeout(tick, 1500);
  setInterval(() => { if (!document.hidden) dataSync(); }, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) dataSync(); });
}
/* ---- live data: one full load, then only changes ----
   The data is kept in this browser (IndexedDB, per person) so the CRM opens at once; every 5 s while the tab is open
   it asks the server for rows changed since the last answer (a few KB, or "nothing changed"). Signing out, or another
   person signing in on this browser, removes the saved copy. A server restart / update loads everything fresh. */
const CACHE_DB = 'rarevo-cache';
function idb() { return new Promise((ok, bad) => { const q = indexedDB.open(CACHE_DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => bad(q.error); }); }
async function idbDo(mode, fn) { const d = await idb(); return new Promise((ok, bad) => { const t = d.transaction('s', mode), st = t.objectStore('s'); const q = fn(st); t.oncomplete = () => { ok(q && q.result); d.close(); }; t.onerror = () => { bad(t.error); d.close(); }; }); }
async function cacheLoad() { try { const uid = localStorage.getItem('rarevo-last-user'); if (!uid) return false; const c = await idbDo('readonly', st => st.get('u:' + uid)); if (!c || !c.S || !c.S.me || c.S.me.id !== uid || Date.now() - c.saved > 7 * 864e5) return false; S = c.S; UI.liveAt = c.at; UI.epoch = c.epoch; return true; } catch (e) { return false; } }
let cacheT = null;
function cacheSave() { if (MODE !== 'server' || !S || !S.me || !UI.liveAt) return; clearTimeout(cacheT); cacheT = setTimeout(() => { try { localStorage.setItem('rarevo-last-user', S.me.id); idbDo('readwrite', st => { st.clear(); st.put({ S, at: UI.liveAt, epoch: UI.epoch, saved: Date.now() }, 'u:' + S.me.id); }).catch(() => {}); } catch (e) {} }, 1500); }
function cacheClear() { try { localStorage.removeItem('rarevo-last-user'); idbDo('readwrite', st => st.clear()).catch(() => {}); } catch (e) {} UI.liveAt = 0; UI.epoch = ''; }
const LIST_KEYS = ['me', 'users', 'businesses', 'forms', 'sheets', 'requests', 'spend', 'emails', 'srcAlerts', 'appts', 'convs', 'comms', 'fus', 'can', 'cfg', 'brand'];
let liveBusy = false;
// fields that change all the time in the background (sync logs, counters, last-seen times, health): not a reason to redraw
const LIVE_NOISE = new Set(['updated', 'syncedAt', 'lastAt', 'at', 'syncs', 'count', 'waFailed', 'reqStats', 'lastSeen', 'seen', 'health', 'stats', 'lastErr', 'lastOk', 'lastRun', 'nextRun', 'idx', 'myCols']);
const onSheetTab = () => ['sheets', 'master', 'whatsapp'].includes(R.tab);
async function dataSync(first) {
  if (MODE !== 'server' || !S || !UI.liveAt || liveBusy) return;
  if (UI.stale && !UI.editing && $('#modal').hidden && !typing() && !UI.popEl) { UI.stale = false; try { (onSheetTab() ? softRender : render)(); } catch (e) {} }   // a change that waited for you to finish typing
  liveBusy = true;
  try {
    if (obAll().length) await obFlush();   // offline edits go up before fresh data comes down
    let d; try { d = await api('GET', '/changes?since=' + UI.liveAt); } catch (e) { if (!S) cacheClear(); else if (!(e instanceof TypeError) && !UI.syncBad) { UI.syncBad = 1; await refresh(); try { mustChangeCheck(); } catch (e2) {} } return; }   // refused (not offline): the copy on screen may belong to another login, so load it fresh once
    if (d.epoch !== UI.epoch || (d.me && S.me && d.me.id !== S.me.id)) { await refresh(); return; }
    UI.liveAt = d.now; if (d.same) { if (first) mustChangeCheck(); return; }
    const sig = k => JSON.stringify(S[k] ?? null, (x, v) => LIVE_NOISE.has(x) ? undefined : v), before = Object.fromEntries(LIST_KEYS.map(k => [k, sig(k)]));
    for (const k of Object.keys(d)) if (!['rows', 'ids', 'delta', 'now', 'epoch', 'rev'].includes(k)) S[k] = d[k];
    const listChanged = LIST_KEYS.some(k => before[k] !== sig(k));
    const keep = new Set(d.ids || []), gone = S.rows.filter(r => !keep.has(r.id)).map(r => r.id), have = new Set(S.rows.map(r => r.id));
    const busyRow = UI.editing && UI.editing.rid;   // the cell someone is typing in is never replaced under them
    const changed = (d.rows || []).filter(r => r.id !== busyRow && JSON.stringify(RW(r.id) || null) !== JSON.stringify(r));
    if ((d.ids || []).some(id => !have.has(id) && !(d.rows || []).some(r => r.id === id))) { await refresh(); return; }   // rows came back (restore) — reload once
    if (gone.length) { const g = new Set(gone); S.rows = S.rows.filter(r => !g.has(r.id)); try { RIX = null; } catch (e) {} }
    changed.forEach(putRow);
    if (!listChanged && !gone.length && !changed.length) return;
    UI.rev = d.rev;
    const quiet = !UI.editing && $('#modal').hidden && !typing() && !UI.popEl;
    const given = changed.filter(r => !have.has(r.id) && r.owner === S.me.id && r.asg && r.asg.by && r.asg.by !== S.me.id).length; if (given && S.me.role === 'staff') toast(given === 1 ? '1 new lead for you' : given + ' new leads for you', 'It is in your master sheet now');
    if (!listChanged && S.me.role !== 'staff' && (gone.length || changed.some(r => !have.has(r.id))) && onSheetTab() && !UI.editing) { let ok = false; try { ok = liveBody(); } catch (e) {} if (!ok) { if (quiet) softRender(); else UI.stale = true; } }
    else if (listChanged || gone.length || changed.some(r => !have.has(r.id))) { if (quiet) (onSheetTab() ? softRender : render)(); else UI.stale = true; }
    else if (onSheetTab()) changed.forEach(r => { try { redrawRow(r.id); } catch (e) {} });
    else if (quiet) render(); else UI.stale = true;   // other pages (clients, commissions, reports…) show the change right away too
    cacheSave();
  } finally { liveBusy = false; if (first) try { mustChangeCheck(); } catch (e) {} }
}
async function refresh() { try { S = await api('GET', '/bootstrap'); UI.liveAt = S.now || Date.now(); UI.epoch = S.epoch || ''; cacheSave(); applyTheme(); render(); mustChangeCheck(); } catch (e) { if (MODE === 'server' && !S) renderLogin(); else toast(e.message, '', 1); } }
async function run(fn, okMsg) { try { const t0 = UI.mTitle; const r = await fn(); mdSaved(t0); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message, '', 1); render(); return null; } }

const B = id => S.businesses.find(b => b.id === id), SH = id => S.sheets.find(s => s.id === id), U = id => S.users.find(u => u.id === id);
const uname = id => (U(id) || {}).name || 'Unassigned';
const isSuper = () => S.me.role === 'super';
const isAdmin = () => isSuper();
const isFull = () => S.me.role === 'super' && !S.me.limited;
const sperm = p => isFull() || (isSuper() && (S.me.perms || []).includes(p));
const PPK = { add: 'lead.add', delete: 'lead.delete', upload: 'lead.import', export: 'lead.export', reports: 'reports.view' };
const pperm = k => { const bid = (typeof ctxBiz === 'function' && ctxBiz()) || (S && S.me && S.me.businessId); if (S && S.can && bid && S.can[bid] && PPK[k]) return !!S.can[bid][PPK[k]]; if (isViewer() && ['add', 'delete', 'upload'].includes(k)) return false; return !['staff', 'manager', 'viewer'].includes(S.me.role) || (S.me.perms || {})[k] !== false && ((S.me.perms || {})[k] === true || ['add', 'export', 'reports'].includes(k)); };
const superIn = bid => isSuper() && (!S.me.limited || !(S.me.bizIds || []).length || (S.me.bizIds || []).includes(bid));
const canManage = bid => (bid ? superIn(bid) : isSuper()) || (S.me.role === 'owner' && !!bid && S.me.businessId === bid);
const canWork = bid => canManage(bid) || (S.me.role === 'manager' && !!bid && S.me.businessId === bid);
const isViewer = () => S.me.role === 'viewer';
const sheetPerm = sh => { if (!sh) return 'none'; let p = 'none'; if (canWork(sh.businessId)) p = 'edit'; else { const a = sh.access || {}; if ((a.edit || []).includes(S.me.id)) p = 'edit'; else if ((a.view || []).includes(S.me.id)) p = 'view'; } return isViewer() && p === 'edit' ? 'view' : p; };
const onMaster = () => !!(R && R.page === 'biz' && R.tab === 'master');
const masterRO = bid => onMaster() && !canWork(bid) && !masterEd(bid);
const ownOnly = bid => S.me.role === 'staff' && (B(bid) || {}).staffAll !== true;
const canEdit = r => !isViewer() && (!masterRO(r.businessId) || (ownOnly(r.businessId) && r.owner === S.me.id && mLevel(B(r.businessId), S.me.id) === 'edit')) && !(S.can && S.can[r.businessId] && S.can[r.businessId]['lead.edit'] === false) && (canWork(r.businessId) || r.owner === S.me.id || sheetPerm(SH(r.sheetId)) === 'edit' || (masterEd(r.businessId) && inMasterSh(SH(r.sheetId))));
// column permissions sent by the server per sheet: myCols = { hide: [keys], view: [keys or '*'] }
const colHidden = (sh, k) => !!sh && !!sh.myCols && sh.myCols.hide.includes(k);
// "Update only" (Settings → Admin options): a team member cannot change who the lead is once it is filled in; the server checks everything again
const updOnly = bid => S.me.role === 'staff' && !(((S.can || {})[bid] || {})['lead.who'] ?? ((B(bid) || {}).staffFull !== false));
const staffDef = (b, k) => k === 'lead.who' ? b.staffFull !== false : k === 'lead.clear' ? b.staffFull === true : null;   // a team member's right when nothing is set for the person or role
const colEditable = (r, k) => { if (['name', 'phone', 'email', 'source', 'added'].includes(k) && r[k] && updOnly(r.businessId)) return false; if (k === 'price' && !CAN(r.businessId, 'fin.editDeal')) return false; if (k === 'owner' && !canAsg(r.businessId)) return false; const sh = SH(r.sheetId), m = sh && sh.myCols; if (k.startsWith('d:') && !canAsg(r.businessId) && (((sh || {}).master || {}).map || {})[k.slice(2)] === 'owner') return false; if (!m) return true; return !m.view.includes('*') && !m.view.includes(k) && !m.hide.includes(k); };
// id -> index of S.rows, rebuilt only when the array is replaced or changes length
let RIX = null, RREF = null, RLEN = -1;
const rix = () => { if (RREF !== S.rows || RLEN !== S.rows.length) { RIX = new Map(); S.rows.forEach((r, i) => RIX.set(r.id, i)); RREF = S.rows; RLEN = S.rows.length; } return RIX; };
const RW = id => { if (!id || !S) return undefined; const i = rix().get(id), r = i != null ? S.rows[i] : null; return r && r.id === id ? r : S.rows.find(x => x.id === id); };
const masterEd = bid => S.me.role === 'staff' && (((B(bid) || {}).masterAccess || {}).edit || []).includes(S.me.id) && !(((B(bid) || {}).masterAccess || {}).none || []).includes(S.me.id);
const canMaster = bid => canWork(bid) || (!!B(bid) && mLevel(B(bid), S.me.id) !== 'none');
// master sheet for one person: none / view / edit — the same rule as masterLevel on the server
const mLevel = (b, id) => { const m = b.masterAccess || {}, on = k => (m[k] || []).includes(id), t = (S.me && S.me.id === id ? S.me : U(id)) || {}; if (['owner', 'manager', 'super'].includes(t.role)) return 'edit'; if (on('none')) return 'none'; if (t.role === 'staff' && t.businessId === b.id && b.staffAll !== true) return on('ro') ? 'view' : 'edit'; return t.role === 'staff' && on('edit') ? 'edit' : on('edit') || on('view') ? 'view' : 'none'; };
const mOpts = (b, id) => { const t = U(id) || {}, own = t.role === 'staff' && b.staffAll !== true; return [['none', 'No access'], ['view', own ? 'View own leads' : 'View'], ...(t.role === 'viewer' ? [] : [['edit', own ? 'Edit own leads' : 'Edit all rows']])]; };
const mSel = (b, id) => `<select class="sel sm" id="ua-master">${mOpts(b, id).map(([x, l]) => `<option value="${x}" ${mLevel(b, id) === x ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
async function saveMaster(b, uid, lvl) { putBiz(await api('PUT', `/businesses/${b.id}/master-access`, { levels: { [uid]: lvl } })); }
const gateLink = b => b ? location.origin + '/login/' + b.slug : appLink() + '#/admin';
const myReq = sid => (S.requests || []).find(q => q.userId === S.me.id && q.sheetId === sid && q.status === 'pending');
const pendingReqs = bid => (S.requests || []).filter(q => q.status === 'pending' && (!bid || q.businessId === bid) && canManage(q.businessId));
const homeBiz = () => (!isSuper() && S.me.businessId && B(S.me.businessId)) ? S.me.businessId : '';
// people a lead can be assigned to: this business's admins, managers and team members (not viewers, not RAREVO system admins)
// POCs = everyone registered in this business (admin, manager, team member, viewer) plus whoever is signed in; removed or blocked accounts are left out
const assignable = bid => { const L = S.users.filter(u => u.role !== 'super' && !u.disabled && !u.blocked && !u.deleted && (u.businessId === bid || (!u.businessId && u.role === 'staff'))); const me = S.me && S.users.find(u => u.id === S.me.id); return me && me.role !== 'viewer' && !L.some(u => u.id === me.id) ? [me, ...L] : [...L.filter(u => S.me && u.id === S.me.id), ...L.filter(u => !S.me || u.id !== S.me.id)]; };
const bizUsers = bid => S.users.filter(u => u.businessId === bid);
function genPw() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#'; const r = new Uint32Array(12); (window.crypto || window.msCrypto).getRandomValues(r); return [...r].map(x => a[x % a.length]).join(''); }
const appLink = () => location.origin + location.pathname;
const viewingAs = () => MODE === 'demo' ? !!(window.RDemo && window.RDemo.backId) : !!(S && S.viewingAs);
const sheetsOf = bid => S.sheets.filter(s => s.businessId === bid).map((s, i) => [s, i]).sort((a, b) => ((a[0].tab ?? 9999) - (b[0].tab ?? 9999)) || a[1] - b[1]).map(x => x[0]);
const inMasterSh = sh => !sh || !sh.master || sh.master.on !== false;
const rowsOf = bid => S.rows.filter(r => (!bid || r.businessId === bid) && inMasterSh(SH(r.sheetId)));
const open_ = r => !['Won', 'Lost'].includes(r.status);
const putRow = r => { try { liveRedraw(); } catch (e) {} const m = rix(); let i = m.get(r.id); if (i == null || !S.rows[i] || S.rows[i].id !== r.id) i = S.rows.findIndex(x => x.id === r.id); if (i < 0) { S.rows.push(r); m.set(r.id, S.rows.length - 1); RLEN = S.rows.length; } else S.rows[i] = r; };
const putBiz = b => { const i = S.businesses.findIndex(x => x.id === b.id); if (i < 0) S.businesses.push(b); else S.businesses[i] = b; };
const putSheet = s => { const i = S.sheets.findIndex(x => x.id === s.id); if (i >= 0 && !s.myCols) s.myCols = S.sheets[i].myCols; if (i < 0) S.sheets.push(s); else S.sheets[i] = s; };
const labelsOf = bid => (B(bid) || {}).colorLabels || LABELS;
const colorsOf = bid => { const l = (B(bid) || {}).colorLabels || {}; return [...COLORS, ...Object.keys(l).filter(k => /^k\d{1,2}$/.test(k))]; };
const srcCls = s => 's-' + (SC[s] || 'man');
function emailsOf(bid, from, to) { return (S.emails || []).filter(s => (!bid || s.businessId === bid) && (!from || s.date >= from) && (!to || s.date <= to)); }
function spendOf(bid, from, to) { return S.spend.filter(s => (!bid || s.businessId === bid) && (!from || s.date >= from) && (!to || s.date <= to)); }
const sum = (a, f) => a.reduce((x, y) => x + (+f(y) || 0), 0);

/* ---------------- toast, modal ---------------- */
function toast(t, sub, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.innerHTML = `<b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`; $('#toasts').append(d); setTimeout(() => d.remove(), err ? 7000 : 4200); }
function modal(title, body, foot, opt) {
  opt = opt || {};
  $('#box').className = 'box' + (opt.wide ? ' wide' : '') + (opt.xl ? ' xl9' : '');
  $('#box').innerHTML = `<header><div class="t"><h2>${esc(title)}</h2>${opt.sub ? `<p>${esc(opt.sub)}</p>` : ''}</div><button class="btn icon ghost" data-act="close" aria-label="Close">${ic('x')}</button></header><div class="bd">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
  $('#modal').hidden = false; mDraft(title, opt.nodraft ? '' : foot);
  setTimeout(() => { const f = $('#box .bd input:not([type=checkbox]):not([readonly]),#box .bd select,#box .bd textarea'); if (f && !opt.nofocus) f.focus(); }, 30);
}
/* forms keep what was typed until it is saved: closing the box keeps a draft (red "Not saved"), a successful save clears it (green "Saved") */
const MD_KEY = 'rarevo-drafts';
const mdAll = () => { try { return JSON.parse(localStorage.getItem(MD_KEY) || '{}'); } catch (e) { return {}; } };
const mdPut = o => { try { localStorage.setItem(MD_KEY, JSON.stringify(o)); } catch (e) {} };
const mdFields = () => [...document.querySelectorAll('#box .bd input[id],#box .bd select[id],#box .bd textarea[id]')].filter(x => !['password', 'file', 'hidden', 'button'].includes(x.type));
function mdTag(st) { const t = $('#mdst'); if (!t) return; t.className = 'mdst ' + st; t.textContent = st === 'bad' ? '● Not saved' : st === 'ok' ? '● Saved' : st === 'draft' ? '● Draft saved' : ''; }
function mDraft(title, foot) {
  UI.mTitle = null; if (!foot || !/btn pri/.test(foot)) return; UI.mTitle = title;
  const ft = $('#box footer'); if (ft && $('#box .bd input:not([type=hidden]):not([readonly]), #box .bd select, #box .bd textarea:not([readonly])') && !(S && S.me && isViewer())) ft.insertAdjacentHTML('afterbegin', '<span id="mdst" class="mdst"></span><button class="btn ghost" type="button" data-act="mdclear" title="Empty this form and forget the draft">Clear all</button><button class="btn" type="button" data-act="mddraft" title="Keep what is typed here for later, without submitting">Save draft</button><span class="sp"></span>');
  UI.mDef = {}; mdFields().forEach(x => { UI.mDef[x.id] = x.type === 'checkbox' || x.type === 'radio' ? x.checked : x.value; });
  const d = mdAll()[title];
  if (d && d.v) { mdFields().forEach(x => { if (!(x.id in d.v)) return; if (x.type === 'checkbox' || x.type === 'radio') x.checked = !!d.v[x.id]; else x.value = d.v[x.id]; }); setTimeout(() => mdFields().forEach(x => x.dispatchEvent(new Event('input', { bubbles: true }))), 40); mdTag('bad'); }
  UI.mKeep = () => keep(); const box = $('#box'), keep = () => { if (UI.mTitle !== title) return; const v = {}; mdFields().forEach(x => { v[x.id] = x.type === 'checkbox' || x.type === 'radio' ? x.checked : x.value; }); const all = mdAll(); all[title] = { v, at: Date.now() }; const ks = Object.keys(all); if (ks.length > 40) ks.sort((a, b) => all[a].at - all[b].at).slice(0, ks.length - 40).forEach(k => { all[k] = undefined; }); mdPut(all); mdTag('bad'); };
  box.oninput = keep; box.onchange = keep;
}
// Clear all: back to how the form looked when it opened (dates default to today, amounts empty) and the draft is forgotten
function mdClear() { const t = UI.mTitle, D = UI.mDef || {}; mdFields().forEach(x => { if (x.type === 'checkbox' || x.type === 'radio') x.checked = !!D[x.id]; else x.value = x.tagName === 'SELECT' ? (D[x.id] ?? x.value) : ''; /* typed fields emptied, dropdowns as opened */ delete x.dataset.typed; x.dispatchEvent(new Event('input', { bubbles: true })); }); if (t) { const all = mdAll(); all[t] = undefined; mdPut(all); } mdTag(''); }
function mdSaved(t) { if (!t) return; const all = mdAll(); all[t] = undefined; mdPut(all); if (UI.mTitle === t) mdTag('ok'); }
const closeModal = () => { if ($('#modal').dataset.lock) return; $('#modal').hidden = true; UI.mTitle = null; $('#box').innerHTML = ''; UI.imp = null; if (UI.ownRes) { const f = UI.ownRes; UI.ownRes = null; f(null); } };
/* giving a lead to somebody: if it, or another lead with the same number, already has a person, show who and ask first.
   Gives back the rows to change and the person, or null when nothing should change */
function askOwner(ids, to) {
  const rows = [...new Set(ids)].map(RW).filter(Boolean); if (!to || !rows.length) return Promise.resolve({ ids, to });
  const sib = r => sameNo(r).filter(x => x.owner && x.owner !== to && !ids.includes(x.id)), hit = rows.filter(r => (r.owner && r.owner !== to) || (r.owner !== to && sib(r).length)); if (!hit.length) return Promise.resolve({ ids, to });
  const since = r => { const a = r.asg; return a && a.at ? `given ${esc(rel(a.at))}${a.by && U(a.by) ? ' by ' + esc(uname(a.by)) : a.how ? ' · ' + esc(a.how) : ''}` : ''; };
  const line = (r, tag) => `<div class="owl ${tag === 'now' ? 'now' : ''}"><div class="tx"><b>${esc(r.name || rowPhone(r) || '(no name)')}</b><small>${esc(rowPhone(r))} · ${esc((SH(r.sheetId) || {}).name || '')} · ${esc(fDs(leadDate(r)))}</small></div>${stPill(r.status)}<div class="who"><b>${r.owner ? esc(uname(r.owner)) : 'Nobody yet'}</b><small>${r.owner ? since(r) : ''}</small></div></div>`;
  let body, foot, opt = {};
  if (rows.length === 1) {
    const r = rows[0], S2 = sameNo(r), others = S2.filter(x => x.owner !== to), prev = r.owner && r.owner !== to ? r.owner : (sib(r)[0] || {}).owner;
    opt = { keep: r.owner ? null : { ids: [r.id], to: prev }, one: { ids: [r.id], to }, all: { ids: [r.id, ...others.map(x => x.id)], to } };
    body = `<p style="margin:0 0 10px">${r.owner ? `This lead is already with <b>${esc(uname(r.owner))}</b>.` : `The same number is already with <b>${esc(uname(prev))}</b>.`} Give it to <b>${esc(uname(to))}</b>?</p>${line(r, 'now')}${S2.length ? `<div class="small muted" style="margin:12px 0 6px">Same number, ${S2.length} other lead${S2.length > 1 ? 's' : ''}</div>${S2.slice(0, 5).map(x => line(x)).join('')}` : ''}`;
    foot = `<button class="btn" data-act="ownpick" data-v="${opt.keep ? 'keep' : ''}">${opt.keep ? 'Give to ' + esc(uname(prev)) : 'Keep ' + esc(uname(r.owner))}</button><span class="sp"></span><button class="btn ${others.length ? '' : 'pri'}" data-act="ownpick" data-v="one">${others.length ? 'Only this lead' : 'Yes, give'} to ${esc(uname(to))}</button>${others.length ? `<button class="btn pri" data-act="ownpick" data-v="all">All ${others.length + 1} to ${esc(uname(to))}</button>` : ''}`;
  } else {
    const free = rows.filter(r => !hit.includes(r)).map(r => r.id), by = {}; hit.forEach(r => { const k = r.owner && r.owner !== to ? r.owner : sib(r)[0].owner; (by[k] = by[k] || []).push(r); });
    opt = { free: { ids: free, to }, one: { ids: rows.map(r => r.id), to } };
    body = `<p style="margin:0 0 10px"><b>${num(hit.length)} of ${num(rows.length)}</b> leads already have another person, or the same number is with another person.</p>${Object.entries(by).map(([k, l]) => `<div class="owl"><div class="tx"><b>${esc(uname(k))}</b><small>${esc(l.slice(0, 4).map(r => r.name || rowPhone(r) || 'no name').join(', '))}${l.length > 4 ? ` and ${num(l.length - 4)} more` : ''}</small></div><b>${num(l.length)}</b></div>`).join('')}`;
    foot = `<button class="btn" data-act="close">Cancel</button><span class="sp"></span>${free.length ? `<button class="btn" data-act="ownpick" data-v="free">Only the ${num(free.length)} without a person</button>` : ''}<button class="btn pri" data-act="ownpick" data-v="one">Give all ${num(rows.length)} to ${esc(uname(to))}</button>`;
  }
  if (UI.ownRes) { const f = UI.ownRes; UI.ownRes = null; f(null); }
  return new Promise(res => { UI.ownOpt = opt; modal('Already assigned', body, foot, { nofocus: true, nodraft: true, wide: rows.length === 1 }); UI.ownRes = res; });
}
const stPill = st => `<span class="chip2 st-${esc(String(st || 'New').split(' ')[0])}">${esc(st || 'New')}</span>`;
const v = id => { const e = document.getElementById(id); return e ? (e.type === 'checkbox' ? e.checked : e.value) : ''; };
function confirmBox(title, msg, act, data) { modal(title, `<p style="margin:0">${esc(msg)}</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="${act}" ${Object.entries(data || {}).map(([k, x]) => `data-${k}="${esc(x)}"`).join(' ')}>Confirm</button>`); }

/* ---------------- router ---------------- */
function parse() {
  const p = (location.hash || '#/').slice(1).split('/').filter(Boolean);
  if (p[0] === 'b' && p[1]) return { page: 'biz', bid: p[1], tab: p[2] || 'overview', sub: p[3] || '' };
  if (['master', 'follow-ups', 'team', 'server'].includes(p[0])) return { page: p[0] };
  return { page: 'home' };
}
let R = parse();
function go(path) { if (location.hash === '#' + path) { R = parse(); render(); } else location.hash = path; }
window.addEventListener('hashchange', () => { const fm = (location.hash || '').match(/^#\/f\/([\w-]+)/); if (fm) return renderPublicForm(fm[1]); if (!S) { if (MODE === 'server' && !UI.signing) renderLogin(); return; } R = parse(); UI.sel.clear(); UI.menu = null; render(); window.scrollTo(0, 0); });

/* ---------------- shell ---------------- */
// system admin: only the business that is open, nothing on the all-businesses pages
function dueBiz() { return homeBiz() || (isSuper() ? (R && R.page === 'biz' ? R.bid : '-') : ''); }
function dueRows() { const e = sod(Date.now()) + DAY, hb = dueBiz(); return S.rows.filter(r => r.followUp && r.followUp < e && canEdit(r) && (!hb || r.businessId === hb)).sort((a, b) => a.followUp - b.followUp); }
ICON.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'; ICON.moon = '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>'; ICON.monitor = '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>';
ICON.sliders = '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'; ICON.help = '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'; ICON.side = '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v16M15 10l-2 2 2 2"/>'; ICON.users = '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.6 4 2.8 4 6"/>';
/* ---------- theme (light / dark / system), remembered per user ---------- */
function themePref() { try { return localStorage.getItem('rarevo-theme:' + (S && S.me ? S.me.id : '')) || localStorage.getItem('rarevo-theme') || 'light'; } catch (e) { return 'light'; } }
function applyTheme(p) { document.documentElement.dataset.accent = accentPref(); p = p || themePref(); const dark = p === 'dark' || (p === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; }
function setTheme(p) { try { if (S && S.me) localStorage.setItem('rarevo-theme:' + S.me.id, p); localStorage.setItem('rarevo-theme', p); } catch (e) {} applyTheme(p); }
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme()); } catch (e) {}
/* accent colour: each person picks theirs (default black / near-white in dark). Business colours left at the old default red follow it too. */
const ACCENTS = [['graphite', 'Grey'], ['blue', 'Blue'], ['indigo', 'Indigo'], ['violet', 'Violet'], ['teal', 'Teal'], ['emerald', 'Emerald'], ['slate', 'Slate'], ['amber', 'Amber']];
const bcol = b => (b && b.color && !/^#dc2626$/i.test(b.color)) ? esc(b.color) : 'var(--pri);color:var(--prifg)';
function accentPref() { try { return localStorage.getItem('rarevo-accent:' + (S && S.me ? S.me.id : '')) || localStorage.getItem('rarevo-accent') || 'blue'; } catch (e) { return 'blue'; } }
function setAccent(a) { try { if (S && S.me) localStorage.setItem('rarevo-accent:' + S.me.id, a); localStorage.setItem('rarevo-accent', a); } catch (e) {} document.documentElement.dataset.accent = a; }
const accentPicker = () => `<div class="accs" role="group" aria-label="Accent colour">${ACCENTS.map(([k, l]) => `<button class="acc acc-${k} ${accentPref() === k ? 'on' : ''}" data-act="setaccent" data-v="${k}" title="${l}" aria-label="${l}" aria-pressed="${accentPref() === k}"></button>`).join('')}</div>`;
const sbCollapsed = () => { try { return localStorage.getItem('rarevo-sb') === '1'; } catch (e) { return false; } };
/* ---------- sidebar: grouped navigation mapped onto the existing pages ---------- */
// the business whose menu is shown. System admin: inside a business only that business's options; on the all-businesses pages only the system options
function ctxBiz() { const hb = homeBiz(); if (hb) return hb; return R.page === 'biz' && B(R.bid) ? R.bid : ''; }
function navGroups() {
  const cb = ctxBiz(), b = cb && B(cb), tabs = b ? bizTabs(b).map(t => t[0]) : [], due = dueRows(), reqN = pendingReqs(cb).length, onBiz = R.page === 'biz';
  const it = (key, label, icon, go, opt) => ({ key, label, icon, go, on: !!(opt && opt.on), badge: opt && opt.badge, act: opt && opt.act });
  const T = (k, label, icon, badge) => tabs.includes(k) ? it(k, label, icon, `/b/${cb}/${k}`, { on: onBiz && R.bid === cb && R.tab === k, badge }) : null;
  const G = [
    ['', [isSuper() && !b ? it('home', 'Businesses', 'n_biz', '/', { on: R.page === 'home' }) : null, b ? T('overview', 'Overview', 'n_overview') : null, b ? T('today', canManage(cb) || CAN(cb, 'perf.viewAll') ? 'Team today' : 'My day', 'n_perf') : null]],
    ['Leads', b ? [T('master', 'Master sheet', 'n_master'), T('sheets', 'Sheets', 'n_sheet'), T('whatsapp', 'WhatsApp', 'n_chat'), T('follow-ups', 'Follow-ups', 'n_cal', due.filter(r => r.businessId === cb).length), T('appointments', 'Appointments', 'n_appt', V8L(S.appts).filter(a => a.bid === cb && a.at >= sod(Date.now()) && a.at < sod(Date.now()) + DAY && !['Cancelled', 'Completed', 'No show'].includes(a.status)).length)] : []],
    ['Clients & money', b ? [T('clients', 'Clients', 'n_conv'), T('commissions', 'Commissions', 'n_comm', CAN(cb, 'comm.approve') ? V8L(S.comms).filter(c => c.bid === cb && c.status === 'Pending approval').length : 0)] : []],
    ['Results', b ? [T('reports', 'Reports', 'n_report'), T('performance', 'POC performance', 'n_perf')] : []],
    ['Lead sources', b ? [T('sources', 'Connect to master', 'n_link', canWork(cb) ? sheetsOf(cb).filter(x => !inMasterSh(x)).length + (S.srcAlerts || []).filter(x => x.bid === cb).length : 0), T('live', 'Live sheet sync', 'n_link'), T('web', 'Website & forms', 'n_globe'), T('meta', 'Meta ads', 'n_meta'), T('email', 'Email marketing', 'n_mail')] : []],
    ['Team', [b ? T('team', 'Team & access', 'n_team', reqN) : null, b ? T('permissions', 'Permissions & access', 'n_perm') : null, isSuper() && !b && sperm('users') ? it('users', 'Users', 'n_user', '/team', { on: R.page === 'team' }) : null]],
    ['Set-up & history', [b ? T('config', 'Business configuration', 'n_cfg') : null, b ? T('auto', 'Automation', 'n_auto') : null, b ? T('activity', 'Activity log', 'n_activity') : (isSuper() && sperm('audit') ? it('actall', 'Activity log', 'n_activity', '', { act: 'actall' }) : null), b ? T('syncs', 'Sync history', 'n_sync') : null, isFull() && !b ? it('server', 'Server & usage', 'n_report', '/server', { on: R.page === 'server' }) : null]],
  ];
  return G.map(([g, list]) => [g, list.filter(Boolean)]).filter(([, l]) => l.length);
}
function sidebar() {
  const cb = ctxBiz(), b = cb && B(cb), hb = homeBiz();
  const item = x => `<button class="sbi ${x.on ? 'on' : ''}" ${x.act ? `data-act="${x.act}"` : `data-go="${x.go}"`} data-tip="${esc(x.label)}" aria-label="${esc(x.label)}"${x.on ? ' aria-current="page"' : ''}>${ic(x.icon)}<span class="sbl">${esc(x.label)}</span>${x.badge ? `<span class="sbb">${x.badge > 99 ? '99+' : x.badge}</span>` : ''}</button>`;
  return `<aside class="sb" aria-label="Main navigation">
   <div class="sbh"><button class="brand" data-go="${hb ? '/b/' + hb : '/'}" aria-label="${esc(brandOf().name)} home">${logoMark()}<span class="bt"><b>${esc(brandOf().name)}</b><small>${esc(brandOf().sub)}</small></span></button><button class="sbx" data-act="sbtoggle" aria-label="Collapse or expand sidebar" title="Collapse / expand">${ic('n_side')}</button></div>
   <div class="sbctx">${hb ? `<div class="sbbiz" title="${esc(b.name)}">${bav(b, 'sm')}<span class="sbl"><b>${esc(b.name)}</b><small>${esc(ROLE_N[S.me.role])}</small></span></div>`
     : `<label class="sbbiz sel" title="Business">${b ? bav(b, 'sm') : `<span class="avatar sm" style="--c:var(--soft2);color:var(--mute)">${ic('n_biz')}</span>`}<span class="sbl"><select data-act="bizsel" aria-label="Choose business"><option value="">All businesses</option>${S.businesses.map(x => `<option value="${esc(x.id)}" ${x.id === cb ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></span></label>`}</div>
   <nav class="sbn">${navGroups().map(([g, l]) => `<div class="sbg">${g ? `<div class="sbgt">${esc(g)}</div>` : ''}${l.map(item).join('')}</div>`).join('')}</nav>
   <div class="sbf">${item({ label: 'Help & Support', icon: 'n_help', act: 'help' })}${b && canManage(cb) ? item({ label: 'Settings', icon: 'n_settings', go: `/b/${cb}/settings`, on: R.page === 'biz' && R.tab === 'settings' }) : item({ label: 'Settings', icon: 'n_settings', act: 'prefs' })}</div>
  </aside><div class="sbov" data-act="sbclose" aria-hidden="true"></div>`;
}
function crumbs() {
  const c = [], b = R.page === 'biz' ? B(R.bid) : null;
  if (isSuper()) c.push(['Businesses', '/']);
  if (R.page === 'team') c.push(['Users', '/team']);
  if (R.page === 'server') c.push(['Server & usage', '/server']);
  if (b) { c.push([b.name, '/b/' + b.id]); const t = bizTabs(b).find(x => x[0] === R.tab); if (t && R.tab !== 'overview') c.push([t[1].replace(/ \(.*\)$/, ''), '/b/' + b.id + '/' + R.tab]); if (R.tab === 'sheets') { const sh = SH(R.sub || UI.last[b.id]); if (sh) c.push([sh.name, '']); } }
  if (!c.length) c.push(['Home', '/']);
  return c.map(([l, g], i) => i === c.length - 1 ? `<span class="cr cur" aria-current="page">${esc(l)}</span>` : `<button class="cr" data-go="${g}">${esc(l)}</button><span class="crs">/</span>`).join('');
}
function bellMenu() {
  const hb = homeBiz(), due = dueRows(), sa = (S.srcAlerts || []).filter(x => !hb || x.bid === hb);
  return `${sa.length ? `<div class="mh"><b>Source sheet columns changed</b></div>${sa.map(x => `<button class="mi" data-act="srcalert" data-id="${x.id}"><span class="dot warn"></span><span style="flex:1"><b>${esc(x.name)}</b>${x.ws ? ' · ' + esc(x.ws) : ''}<br><small class="muted">${[x.added.length ? 'New: ' + x.added.join(', ') : '', x.renames.length ? 'Renamed? ' + x.renames.join(', ') : '', x.removed.length ? 'Removed: ' + x.removed.join(', ') : ''].filter(Boolean).map(esc).join(' · ')} · ${esc((B(x.bid) || {}).name || '')}</small></span></button>`).join('')}` : ''}${pendingReqs(hb).length ? `<div class="mh"><b>Access requests</b></div>${pendingReqs(hb).map(q => `<button class="mi" data-act="reqs" data-id="${q.businessId}"><span class="dot warn"></span><span style="flex:1"><b>${esc(uname(q.userId))}</b> wants to ${q.level === 'edit' ? 'edit' : 'view'} ${esc(q.sheetId === 'master' ? 'Master sheet' : (SH(q.sheetId) || {}).name || 'a sheet')}<br><small class="muted">${esc((B(q.businessId) || {}).name || '')} · ${esc(rel(q.at))}</small></span></button>`).join('')}` : ''}<div class="mh row"><b>Follow-ups due today</b><span class="sp"></span><button class="btn xs" data-go="${hb ? '/b/' + hb + '/follow-ups' : (ctxBiz() ? '/b/' + ctxBiz() + '/follow-ups' : '/')}">All</button></div>${due.slice(0, 12).map(r => `<button class="mi" data-act="open" data-id="${r.id}"><span class="dot ${r.followUp < Date.now() ? 'err' : 'warn'}"></span><span style="flex:1"><b>${esc(r.name || '(no name)')}</b><br><small class="muted">${esc(fT(r.followUp))} · ${esc(rel(r.followUp))}${hb ? '' : ' · ' + esc((B(r.businessId) || {}).name || '')}</small></span></button>`).join('') || '<div class="empty">Nothing due today</div>'}`;
}
function userMenu() {
  const hb = homeBiz(), hbb = hb && B(hb), tp = themePref();
  return `<div class="mh"><b>${esc(S.me.name)}</b><br><small class="muted">${esc(S.me.username || S.me.email)} · ${ROLE_N[S.me.role] || ''}${hbb ? ' · ' + esc(hbb.name) : ''}</small></div>
   <div class="mh small"><span class="muted">Appearance</span><div class="seg" role="group" aria-label="Theme">${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'monitor', 'System']].map(([k, i, l]) => `<button class="${tp === k ? 'on' : ''}" data-act="settheme" data-v="${k}" aria-pressed="${tp === k}">${ic(i)}${l}</button>`).join('')}</div><span class="muted" style="display:block;margin-top:8px">Accent colour</span>${accentPicker()}</div>
   ${MODE === 'demo' ? `<div class="mh small muted">Switch login (demo)</div>${(window.RDemo.allUsers ? window.RDemo.allUsers() : S.users).map(u => `<button class="mi" data-act="asuser" data-id="${u.id}">${u.id === S.me.id ? '✓ ' : ''}${esc(u.name)} <span class="muted small">${ROLE_N[u.role] || ''}</span></button>`).join('')}<button class="mi" data-act="resetdemo">Reset demo data</button>`
    : `${isFull() && R.page !== 'biz' ? '<button class="mi" data-act="brand">CRM logo &amp; name…</button>' : ''}${isSuper() && R.page !== 'biz' ? '<button class="mi" data-act="gates">Business login pages</button>' + (sperm('audit') ? '<button class="mi" data-act="actall">Activity log — all businesses</button>' : '') + (sperm('backup') ? '<button class="mi" data-act="backup">Backup &amp; restore</button>' : '') : ''}<button class="mi" data-act="ucred" data-id="${S.me.id}">My login &amp; devices</button>${(S.me.role === 'super' && R.page !== 'biz') || S.me.role === 'owner' ? '<button class="mi" data-act="devices">Logins &amp; devices — everyone</button>' : ''}<button class="mi" data-act="pw">Change password</button><button class="mi danger" data-act="logout">Sign out</button>`}`;
}
function top() {
  const due = dueRows(), hb = homeBiz(), n = due.length + pendingReqs(hb).length + (S.srcAlerts || []).filter(x => !hb || x.bid === hb).length, tp = themePref();
  return `<header class="top">
   <button class="btn icon ghost mnav" data-act="sbopen" aria-label="Open menu">${ic('menu')}</button>
   <nav class="crumbs" aria-label="Breadcrumb">${crumbs()}</nav>
   <span class="sp"></span>
   <button class="btn icon ghost" data-act="themecycle" title="Theme: ${tp} (click to change)" aria-label="Change theme">${ic(document.documentElement.dataset.theme === 'dark' ? 'moon' : 'sun')}</button>
   <button class="btn icon ghost" data-act="menu" data-v="bell" aria-label="Notifications" style="position:relative">${ic('bell')}${n ? `<span class="badge nb">${n > 99 ? '99+' : n}</span>` : ''}</button>
   <button class="avatar" style="--c:var(--ink);border:0" data-act="menu" data-v="user" aria-label="Account">${esc(ini(S.me.name))}</button>
   ${UI.menu === 'bell' ? `<div class="menu">${bellMenu()}</div>` : ''}${UI.menu === 'user' && UI.menuFrom !== 'sb' ? `<div class="menu">${userMenu()}</div>` : ''}
  </header>${viewingAs() ? `<div class="vas">${ic('eye')}<span>You are viewing the CRM as <b>${esc(S.me.name)}</b> (${esc(ROLE_N[S.me.role])}${S.me.businessId && B(S.me.businessId) ? ' · ' + esc(B(S.me.businessId).name) : ''}) — audited admin access.</span><button class="btn sm" data-act="backadmin">Back to RAREVO admin</button></div>` : ''}${MODE === 'demo' ? `<div class="demo"><b>Demo preview</b> Data is saved in this browser only; WhatsApp/Meta syncs return sample data. Use the account menu to switch between logins.</div>` : ''}`;
}
const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
// frozen columns: stored per sheet / master view; cells keep their place while scrolling sideways
const frzKey = () => 'rarevo-frz:' + location.hash.split('?')[0];
function frzN() { try { return +localStorage.getItem(frzKey()) || 0; } catch (e) { return 0; } }
function frzSet(n) { try { n ? localStorage.setItem(frzKey(), n) : localStorage.removeItem(frzKey()); } catch (e) {} frzApply(); }
function frzApply() {
  const t = document.querySelector('table.gs'); if (!t) return; const n = frzN();
  t.querySelectorAll('.fzc').forEach(c => { c.classList.remove('fzc', 'fzl'); c.style.left = ''; });
  if (!n) return; const first = [...t.querySelectorAll('tbody tr')].find(r => r.children.length > 3); if (!first) return;
  const lefts = []; let x = 0; [...first.children].slice(0, n).forEach(c => { lefts.push(x); x += c.offsetWidth; });
  t.querySelectorAll('tr').forEach(tr => { const cs = tr.children; if (cs.length < n) return; for (let i = 0; i < n; i++) { const c = cs[i]; c.classList.add('fzc'); if (i === n - 1) c.classList.add('fzl'); c.style.left = lefts[i] + 'px'; } });
}
new MutationObserver(() => { cancelAnimationFrame(window.__frzRaf); window.__frzRaf = requestAnimationFrame(frzApply); }).observe(document.documentElement, { childList: true, subtree: true });
function render() {
  if (!S) return;
  R = parse(); try { applyColors(); } catch (e) {}
  try { const L = CFG(R.bid || homeBiz() || (S.businesses && S.businesses.length === 1 ? S.businesses[0].id : '')); if (L.status && L.status.length) STATUSES.splice(0, STATUSES.length, ...L.status); if (L.prio && L.prio.length) PRIOS.splice(0, PRIOS.length, ...L.prio); } catch (e) {}
  const hb = homeBiz();
  if (hb && (R.page !== 'biz' || R.bid !== hb)) { R = { page: 'biz', bid: hb, tab: R.page === 'biz' ? R.tab : 'overview', sub: '' }; try { history.replaceState(null, '', '#/b/' + hb + (R.tab !== 'overview' ? '/' + R.tab : '')); } catch (e) {} }
  if (['master', 'follow-ups'].includes(R.page) || (!isSuper() && R.page === 'team')) R = { page: 'home' };
  closePop(); UI.editing = null;
  let body;
  try { body = view(); } catch (e) { console.error(e); body = `<div class="alert">Something went wrong showing this page: ${esc(e.message)}</div>`; }
  const bizPage = R.page === 'biz', sheetPage = bizPage && ['sheets', 'master'].includes(R.tab);
  const bc = document.body.classList; bc.toggle('app-on', true); bc.toggle('sb-c', sbCollapsed()); bc.remove('sb-open');
  if (bizPage && B(R.bid)) UI.lastBiz = R.bid;
  const pgKey = location.hash, pgEl = document.scrollingElement, pgY = pgEl ? pgEl.scrollTop : 0, mn0 = $('main'), mnY = mn0 ? mn0.scrollTop : 0, bm0 = $('.bmain'), bmY = bm0 ? bm0.scrollTop : 0; const sw0 = $('.sheetwrap'), swX = sw0 ? sw0.scrollLeft : 0, swY = sw0 ? sw0.scrollTop : 0, sc0 = UI.curScope;
  // same page redrawn (after a save, add, live update…): the page AND the sheet stay where they were — row 1500 stays on screen
  const keepPos = () => { if (location.hash !== pgKey) return; if (pgEl && Math.abs(pgEl.scrollTop - pgY) > 2) pgEl.scrollTop = pgY; const m = $('main'); if (m && Math.abs(m.scrollTop - mnY) > 2) m.scrollTop = mnY; const bm = $('.bmain'); if (bm && bm0 && Math.abs(bm.scrollTop - bmY) > 2) bm.scrollTop = bmY; const sw = $('.sheetwrap'); if (sw && sw0 && UI.curScope === sc0 && (Math.abs(sw.scrollTop - swY) > 2 || Math.abs(sw.scrollLeft - swX) > 2)) { sw.scrollLeft = swX; sw.scrollTop = swY; try { if (vOn()) vRender(true); } catch (e) {} } };
  if (UI.pgKey !== pgKey) UI.pgKey = pgKey; else { UI.keepPos = keepPos; setTimeout(keepPos, 0); }
  const sbn0 = $('.sbn'), sbTop = sbn0 ? sbn0.scrollTop : (UI.sbTop || 0); const tbs0 = $('.xltabs .tbs'); if (tbs0) UI.tbsX = tbs0.scrollLeft;
  $('#app').innerHTML = sidebar() + `<div class="mainc">${top()}<main class="wrap${bizPage ? ' biz' : ''}${sheetPage ? ' sheetpage' : ''}" id="main">${body}</main></div>`;
  for (const c of $$('table.stk td')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i++; const h = c.closest('table').querySelector('thead tr'); c.dataset.l = h && h.cells[i] ? h.cells[i].textContent : ''; }
  document.body.style.overflow = UI.fs && R.page === 'biz' && ['sheets', 'master'].includes(R.tab) ? 'hidden' : '';
  if (UI.cur && $('.gs')) { const ri = (UI.vrows || []).indexOf(UI.cur.rid), ci = (UI.dcols || []).findIndex(c => c.k === UI.cur.k); if (ri >= 0 && ci >= 0) { const keep = UI.rng; UI.anchor = { ri, ci }; UI.focus = UI.focus && keep ? UI.focus : UI.anchor; UI.rng = keep && keep.r2 < UI.vrows.length && keep.c2 < UI.dcols.length ? keep : normR(UI.anchor, UI.anchor); paint(); } else { UI.cur = null; UI.anchor = null; } } else if (!$('.gs')) { UI.anchor = null; }
  { const sbn = $('.sbn'); if (sbn) { sbn.scrollTop = sbTop; UI.sbTop = sbTop; const on = sbn.querySelector('.on,[aria-current]'); if (on) { const a = on.offsetTop, h = on.offsetHeight; if (a < sbn.scrollTop) sbn.scrollTop = a - 8; else if (a + h > sbn.scrollTop + sbn.clientHeight) sbn.scrollTop = a + h - sbn.clientHeight + 8; } sbn.onscroll = () => { UI.sbTop = sbn.scrollTop; }; } }
  // sheet tabs bar keeps its scroll position when a tab is picked; it only moves if the picked tab is out of view
  { const tb = $('.xltabs .tbs'); if (tb) { tb.scrollLeft = UI.tbsX || 0; tb.onscroll = () => { UI.tbsX = tb.scrollLeft; }; const on = tb.querySelector('.tb.on'); if (on) { const a = tb.getBoundingClientRect(), o = on.getBoundingClientRect(); if (o.left < a.left) tb.scrollLeft += o.left - a.left - 8; else if (o.right > a.right) tb.scrollLeft += o.right - a.right + 8; UI.tbsX = tb.scrollLeft; } } }
  after();
  if (vOn() && $('.gs')) { const old = UI.rh; vMeasure(); if (UI.vlist && UI.rh !== old) UI.voff = vOffsets(UI.vlist); vRender(true); }
  if (UI.keepPos) { const k = UI.keepPos; UI.keepPos = null; try { k(); } catch (e) {} }   // put the sheet back before the screen paints — no jump to the top
}
function view() {
  if (R.page === 'home') return vHome();
  if (R.page === 'team') return vUsers();
  if (R.page === 'server') return isSuper() ? vServer() : vHome();
  const b = B(R.bid);
  if (!b) return `<div class="empty">Business not found. ${isSuper() ? '<button class="btn sm" data-go="/">Back to businesses</button>' : ''}</div>`;
  const tabs = bizTabs(b);
  if (!tabs.some(t => t[0] === R.tab)) R.tab = 'overview';
  const f = { overview: vOver, today: vToday, sheets: x => vSheets(x, 'sheets'), master: x => vSheets(x, 'master'), live: vLive, activity: x => vAct(x.id), auto: vAuto, syncs: vSyncs, 'follow-ups': x => vFollow(x.id), web: vWeb, whatsapp: vWA, meta: vMeta, email: vEmail, reports: vRep, team: x => vTeam(x.id), settings: vSet, appointments: vAppts, commissions: vComm, clients: vClients, performance: vPerf, permissions: vPerms, config: vCfg, sources: vSources }[R.tab] || vOver;
  const reqN = pendingReqs(b.id).length;
  const on = k => R.tab === k;
  void on; void reqN;
  return `<div class="bwrap"><div class="bmain${['sheets', 'master'].includes(R.tab) ? ' sm' : ''}">${bizHead(b)}${f(b)}</div></div>`;
}
function bizTabs(b) {
  const m = canManage(b.id);
  return [['overview', 'Overview', 'home'], ["today", m || CAN(b.id, 'perf.viewAll') ? 'Team today' : 'My day', 'cal'], ...(canMaster(b.id) ? [['master', 'Master sheet (everything)', 'master']] : []), ['sheets', 'Sheets', 'sheet'], ...(m ? [['live', 'Live sheet sync (Google / Excel)', 'link']] : []), ['appointments', 'Appointments', 'cal'], ['follow-ups', 'Follow-ups', 'cal'], ['clients', 'Clients & payments', 'chart'], ...(CAN(b.id, 'comm.viewOwn') || CAN(b.id, 'comm.viewAll') ? [['commissions', 'Commissions', 'chart']] : []), ...(CAN(b.id, 'perf.viewOwn') || CAN(b.id, 'perf.viewAll') ? [['performance', 'POC performance', 'chart']] : []), ...(m ? [['permissions', 'Permissions & access', 'lock']] : []), ...(m || CAN(b.id, 'lists.edit') ? [['config', m ? 'Business configuration' : 'Status & priority options', 'gear']] : []), ...(canSources(b.id) ? [['sources', 'Connect to master', 'link']] : []), ['whatsapp', 'WhatsApp', 'wa'], ...(m ? [['web', 'Website & forms', 'globe'], ['meta', 'Meta ads', 'meta'], ['email', 'Email marketing', 'mail']] : []), ...(pperm('reports') ? [['reports', 'Reports', 'chart']] : []), ...(m ? [['auto', 'Automation', 'bolt'], ['syncs', 'Sync history & duplicates', 'sync'], ['team', 'Team & access', 'team'], ['activity', 'Activity log', 'log'], ['settings', 'Settings', 'gear']] : [])];
}
// colour every filter that is switched on (dropdown not on its first "All…" choice, search box with text)
function markFilters(root) {
  { let st = document.getElementById('fcolStyle'); if (!st) { st = document.createElement('style'); st.id = 'fcolStyle'; document.head.append(st); }
    const ks = document.querySelector('.gs') && UI.fcolKeys ? [...UI.fcolKeys] : [];
    st.textContent = ks.map(k => `.gs td.c[data-k="${CSS.escape(k)}"]`).join(',') + (ks.length ? '{box-shadow:inset 0 0 0 999px rgba(5,150,105,.07)}' : ''); }
  (root || document).querySelectorAll('#main select.sel, #main .search input, #main input[type=search]').forEach(el => {
    if (el.closest('#modal, .form, .pop, .selp, .drawer, td')) return;
    const first = el.tagName === 'SELECT' && el.options[0] ? el.options[0].text.trim() : '', blank = el.tagName === 'SELECT' && el.options[0] && el.options[0].value === '', on = el.tagName === 'SELECT' ? (el.options.length > 1 && el.selectedIndex > 0 && (blank || /^(all|any|everyone|every|no filter)\b/i.test(first))) : !!el.value.trim();
    el.classList.toggle('fon', on);
  });
}
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('#main select.sel')) markFilters(); });
document.addEventListener('input', e => { if (e.target.matches && e.target.matches('#main .search input, #main input[type=search]')) markFilters(); });
function after() {
  try { markFilters(); } catch (e) {}
  if (R.page === 'biz' && R.tab === 'sources' && UI.src && UI.src.step === 'map') requestAnimationFrame(srcLines);
  if (R.page === 'biz' && R.tab === 'sources' && UI.src && UI.src.step === 'shmap') requestAnimationFrame(shLines);
  if (R.page === 'biz' && R.tab === 'whatsapp') { const b = B(R.bid); if (b && b.rarevo && !UI.wa[b.id]) loadContacts(b.id); }
}

/* ---------------- home ---------------- */
function health(c) { if (!c) return ['off', 'Not connected']; if (c.status === 'error') return ['err', 'Needs attention']; if (c.status === 'ok') return ['ok', 'Healthy']; return ['warn', 'Pending']; }
function loadStats(force) {
  if (!isSuper() || MODE === 'demo') return;
  if (!force && UI.statsAt && Date.now() - UI.statsAt < 20000) return;
  UI.statsAt = Date.now();
  api('GET', '/stats').then(st => { UI.stats = st; if (R && R.page === 'home' && !UI.editing && $('#modal').hidden) render(); }).catch(() => {});
}
const STATUS_N = { active: 'Active', onboarding: 'Onboarding', paused: 'Paused', revoked: 'Access revoked' };
const STATUS_P = { active: 'ok', onboarding: 'info', paused: 'warn', revoked: 'err' };
/* server health + request usage for system admins */
function sysCard(compact) {
  const X = UI.sys, want = String(UI.sysR || 'today'); if (!X || X.range !== want || Date.now() - (UI.sysAt || 0) > 60000) { if (UI.sysLoading !== want) { UI.sysLoading = want; api('GET', '/system/stats?range=' + want).then(r => { if (String(UI.sysR || 'today') !== want) return; UI.sys = r; UI.sysAt = Date.now(); if (R.page === 'home' || R.page === 'server') render(); }).catch(() => {}).finally(() => { if (UI.sysLoading === want) UI.sysLoading = null; }); } if (!X) return ''; }
  const gb = b => (b / 1073741824).toFixed(b > 107374182400 ? 0 : 1) + ' GB', mb = b => b > 1073741824 ? gb(b) : Math.round(b / 1048576) + ' MB';
  const bar = (l, pc, sub) => { const c = pc >= 90 ? '#dc2626' : pc >= 75 ? '#d97706' : '#059669'; return `<div class="sysm"><div class="row" style="justify-content:space-between"><small>${l}</small><b style="color:${c}">${pc}%</b></div><div class="clbar"><i style="width:${pc}%;background:${c}"></i></div><span class="small muted">${sub}</span></div>`; };
  const y = X.sys, td = (X.days || []).slice(-1)[0] || { n: 0 }, yd = (X.days || []).slice(-2, -1)[0], mx = Math.max(1, ...(X.days || []).map(d => d.n));
  const up = t => { const d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600); return d ? `${d}d ${h}h` : `${h}h ${Math.floor(t % 3600 / 60)}m`; };
  return `<div class="card syscard"><div class="ch"><h2>Server & usage</h2><span class="pill ${X.host === 'vps' ? 'ok' : ''}">${X.host === 'vps' ? 'HostItSmart VPS' : 'Server'}</span><span class="sp"></span><span class="small muted">${UI.sysAt ? 'updated ' + esc(rel(UI.sysAt)) : 'loading…'}</span><button class="btn xs" data-act="sysrefresh">Refresh</button></div>
   <div class="sysg">${y ? bar('CPU', y.cpu, `${y.cores} cores · load ${y.load.map(x => x.toFixed(2)).join(' / ')}`) + bar('Memory (RAM)', Math.round((1 - y.mem.free / y.mem.total) * 100), `${mb(y.mem.total - y.mem.free)} of ${mb(y.mem.total)} · CRM uses ${mb(y.app)}`) + (y.disk ? bar('Storage', Math.round((1 - y.disk.free / y.disk.total) * 100), `${gb(y.disk.free)} free of ${gb(y.disk.total)} · CRM data ${mb(y.dbSize)}`) : '') + `<div class="sysm"><small>Uptime</small><b>${up(y.uptime)}</b><span class="small muted">CRM running ${up(y.appUptime)} · ${esc(y.node)}</span></div>` : '<div class="small muted">CPU, memory and storage show when the CRM runs on your VPS.</div>'}
    <div class="sysm"><small>Requests today</small><b>${num(td.n)}</b><span class="small muted">${yd ? 'yesterday ' + num(yd.n) : ''}</span></div>
    <div class="sysm"><small>Data</small><b>${num(X.counts.rows)} records</b><span class="small muted">${num(X.counts.sheets)} sheets · ${num(X.counts.trash)} deleted rows kept</span></div></div>
   ${compact ? `<div style="margin-top:8px"><button class="btn sm" data-go="/server">Open Server & usage — per business, users, traffic, containers →</button></div>` : ''}<div class="g2" style="margin-top:10px;${compact ? 'display:none' : ''}"><div><div class="small muted" style="margin-bottom:4px">Requests per day (14 days)</div><div class="sysbars">${(X.days || []).map(d => `<i style="height:${Math.max(2, d.n / mx * 100)}%" title="${esc(d.d)}: ${num(d.n)}"></i>`).join('')}</div></div>
    <div><div class="small muted" style="margin-bottom:4px">Most requests today</div><table class="t"><tbody>${(X.top || []).slice(0, 8).map(([k, n]) => `<tr><td><code class="small">${esc(k)}</code></td><td class="num">${num(n)}</td></tr>`).join('') || '<tr><td class="muted small">No requests yet</td></tr>'}</tbody></table></div></div></div>`;
}
function vHome() {
  const list = S.businesses, q = UI.home.q.toLowerCase(), f = UI.home.f, now = Date.now();
  const shown = list.filter(b => (f === 'all' || (b.status || 'active') === f) && (!q || (b.name + ' ' + b.industry + ' ' + (b.phone || '') + ' ' + b.slug + ' ' + b.id).toLowerCase().includes(q)));
  const cnt = s => list.filter(b => (b.status || 'active') === s).length;
  const sup = isSuper(); if (sup) loadStats();
  const X = UI.stats || {};
  const owners = S.users.filter(u => u.role === 'owner'), members = S.users.filter(u => ['manager', 'staff', 'viewer'].includes(u.role) && u.businessId);
  const fu = S.rows.filter(r => r.followUp && !r.fuDone), over = fu.filter(r => r.followUp < now);
  const st = (n, l, sub, cls, go, act) => `<div class="kpi ${cls || ''}" ${go ? `data-go="${go}" style="cursor:pointer"` : act ? `data-act="homef" data-v="${act}" style="cursor:pointer"` : ''}><small>${l}</small><b>${n}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  const bad = list.filter(b => (b.rarevo && b.rarevo.status === 'error') || (b.meta && b.meta.status === 'error'));
  // the system admin home is about businesses, people and connections only — leads and follow-ups are shown inside each business
  const tmp = S.users.filter(u => u.mustChange && !u.disabled).length;
  const big = (n, l, sub, icn, extra, attr, cls) => `<div class="kpi hvk ${cls || ''}" ${attr || ''}><small>${ic(icn)}${l}</small><div class="hvr"><b>${n}</b>${extra || ''}</div><span>${sub}</span></div>`;
  const mini = (n, l, attr, cls) => `<div class="hvm ${cls || ''}" ${attr || ''}><small>${l}</small><b>${n}</b></div>`, fa = k => `data-act="homef" data-v="${k}" role="button" tabindex="0"`, tm = 'data-go="/team" role="button" tabindex="0"';
  const stats = sup ? `<div class="sgrid hvs">
     ${big(num(X.businesses ?? list.length), 'Businesses', `${num(X.active ?? cnt('active'))} active`, 'n_biz', '', fa('all'))}
     ${big(num(X.admins ?? owners.length), 'Business admins', 'run their own business', 'n_user', '', tm)}
     ${big(num(X.members ?? members.length), 'Team members', 'managers · staff · viewers', 'n_team', '', tm)}
     ${big(num(tmp), 'Temporary passwords', tmp ? 'not changed yet' : 'everyone has their own', 'lock', '', tm, tmp ? 'warn' : '')}</div>
    <div class="hvms">${mini(num(X.active ?? cnt('active')), 'Active', fa('active'))}${mini(num(X.onboarding ?? cnt('onboarding')), 'Onboarding', fa('onboarding'))}${mini(num(X.paused ?? cnt('paused')), 'Paused' + ((X.revoked ?? cnt('revoked')) ? ` · ${X.revoked ?? cnt('revoked')} revoked` : ''), fa('paused'))}${mini(num(X.wa ?? list.filter(b => b.rarevo).length), 'WhatsApp connected')}${mini(num(X.meta ?? list.filter(b => b.meta).length), 'Meta connected')}${mini(num(X.web ?? list.filter(b => b.web && b.web.count).length), 'Websites connected' + (bad.length ? ` · ${bad.length} need attention` : ''), '', bad.length ? 'warn' : '')}
    </div>` : `<div class="kpis">${st(list.length, 'Businesses', '')}${st(num(S.rows.length), 'Total leads', `${S.rows.filter(open_).length} open`)}</div>`;
  const recent = sup && (X.recent || []).length ? `<div class="card recent"><div class="ch"><h2>Recent business activity</h2><span class="sp"></span>${sperm('audit') ? '<button class="btn sm" data-act="actall">All activity</button>' : ''}</div><div class="list">${X.recent.map(a => `<div class="li"><div class="tx"><b>${esc(a.what)}</b><small>${esc(a.name || '')}${a.bid && B(a.bid) ? ' · ' + esc(B(a.bid).name) : ''} · ${esc(rel(a.at))}</small></div></div>`).join('')}</div></div>` : '';
  return `<div class="hv"><div class="ph"><div class="t"><h1>${sup ? 'Welcome back, ' + esc(S.me.name) : 'Businesses'}</h1><p>${sup ? 'All your businesses in one place.' : 'Your businesses.'}</p></div>
   <div class="row">${sup ? `<button class="btn" data-act="devices">${ic('lock')}Logins &amp; devices</button><button class="btn" data-go="/team">${ic('team')}All users</button>${sperm('businesses') ? `<button class="btn pri" data-act="addbiz">${ic('plus')}Add business</button>` : ''}` : ''}</div></div>
  ${stats}
  <div class="row hvf"><h2>Your businesses</h2><span class="sp"></span><input class="inp search" type="search" placeholder="Search businesses…" data-act="homeq" value="${esc(UI.home.q)}">
   <div class="chips">${[['all', 'All', list.length], ['active', 'Active', cnt('active')], ['onboarding', 'Onboarding', cnt('onboarding')], ['paused', 'Paused', cnt('paused')], ...(cnt('revoked') ? [['revoked', 'Revoked', cnt('revoked')]] : [])].map(([k, l, n]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="homef" data-v="${k}">${l} <span class="n">${n}</span></button>`).join('')}</div></div>
  <div class="bgrid">${shown.map(bcard).join('')}${sup && sperm('businesses') ? `<div class="addcard" data-act="addbiz" role="button" tabindex="0"><span class="plus">+</span><b>Add business</b><span class="small">Details · WhatsApp · Meta · Sheets</span></div>` : ''}</div>
  ${!shown.length && !sup ? '<div class="empty">No businesses yet</div>' : ''}
  <div style="margin-top:12px">${bad.map(b => `<div class="alert"><b>Needs attention:</b> ${esc(b.name)} — ${esc((b.rarevo && b.rarevo.status === 'error' ? 'WhatsApp: ' + b.rarevo.error : '') || (b.meta ? 'Meta: ' + b.meta.error : ''))} ${sup ? `<button data-act="connect" data-id="${b.id}" data-v="${b.rarevo && b.rarevo.status === 'error' ? 'wa' : 'meta'}">See errors &amp; how to fix →</button>` : ''}</div>`).join('')}</div>
  ${recent ? `<div style="margin-top:16px">${recent}</div>` : ''}</div>`;
}
const ownerOf = bid => S.users.find(u => u.role === 'owner' && u.businessId === bid);
function bcard(b) {
  const P = (UI.stats && UI.stats.per && UI.stats.per[b.id]) || null, rows = P ? null : rowsOf(b.id);
  const leads = P ? P.rows : rows.length, last = P ? P.last : rows.reduce((m, r) => Math.max(m, r.updated || r.added || 0), 0);
  const fuN = P ? P.fu : rows.filter(r => r.followUp && !r.fuDone).length;
  const [wh, wt] = health(b.rarevo), [mh, mt] = health(b.meta), o = ownerOf(b.id), status = b.status || 'active';
  const team = S.users.filter(u => u.businessId === b.id && u.role !== 'owner').length, admins = S.users.filter(u => u.businessId === b.id && u.role === 'owner').length;
  const web = b.web && b.web.count ? ['ok', b.web.count + ' website leads'] : ['off', 'Not connected'];
  const sup = isSuper();
  return `<div class="bcard ${status === 'revoked' ? 'revoked' : ''}">
   <div class="hd">${bav(b, 'lg')}<div style="flex:1;min-width:0"><b class="nowrap" style="overflow:hidden;text-overflow:ellipsis">${esc(b.name)}</b><span class="small muted bcat">${catOf(b.mainCat) ? esc(catOf(b.mainCat).n) + ' · ' : ''}${esc(b.industry || 'Business')}</span></div><span class="pill ${STATUS_P[status] || ''}">${esc(STATUS_N[status] || cap(status))}</span>${isSuper() ? `<button class="btn icon ghost sm" data-act="bizmenu" data-id="${b.id}" aria-label="Business actions" title="Actions">⋯</button>` : ''}</div>
   <div class="meta2"><span>ID <code>${esc(b.slug)}</code></span><span>Admin: ${o ? `<b>${esc(o.name)}</b> · <code>${esc(o.username)}</code>${o.disabled ? ' <span class="pill err">blocked</span>' : o.mustChange ? ' <span class="pill warn">temp password</span>' : ''}` : '<span class="muted">none yet</span>'}</span><span>Created ${esc(fD(b.createdAt))}</span></div>
   <div class="conn" style="margin-top:6px"><div>${ic('wa')}<span>WhatsApp</span><span class="sp"></span><span class="dot ${wh}"></span><span class="small muted">${wt}</span></div>
    <div>${ic('meta')}<span>${esc(b.meta ? (b.meta.accountName || b.meta.adAccountId) : 'Meta ads')}</span><span class="sp"></span><span class="dot ${mh}"></span><span class="small muted">${mt}</span></div>
    <div>${ic('globe')}<span>Website</span><span class="sp"></span><span class="dot ${web[0]}"></span><span class="small muted">${web[1]}</span></div></div>
   ${sup ? `<div class="st st2"><div><button class="lnk2" data-act="gousers" data-id="${b.id}"><b>${admins}</b><small>Business admin${admins === 1 ? '' : 's'}</small></button></div><div><button class="lnk2" data-act="gousers" data-id="${b.id}"><b>${team}</b><small>Team member${team === 1 ? '' : 's'}</small></button></div></div>` : `<div class="st"><div><button class="lnk2" data-go="/b/${b.id}/master"><b>${num(leads)}</b><small>Leads</small></button></div><div><button class="lnk2" data-go="/b/${b.id}/sheets"><b>${P ? P.sheets : sheetsOf(b.id).length}</b><small>Sheets</small></button></div><div><button class="lnk2" data-go="/b/${b.id}/follow-ups"><b>${num(fuN)}</b><small>Follow-ups</small></button></div><div><button class="lnk2" data-act="gousers" data-id="${b.id}"><b>${admins} · ${team}</b><small>Admins · team</small></button></div></div>`}
   <div class="ft"><span class="small muted">${last ? 'Last activity ' + rel(last) : 'No activity yet'}${!o && isSuper() ? `<br><button class="lnk" data-act="clientlogin" data-id="${b.id}">+ Create business admin login</button>` : ''}</span><span class="sp"></span>${isSuper() && o ? `<button class="btn sm" data-act="bizcred" data-id="${b.id}" title="Login ID, password reset, sessions">${ic('lock')}Login</button>` : ''}${isSuper() && o && !isFull() ? '' : isSuper() && o ? `<button class="btn sm" data-act="viewas" data-id="${o.id}" title="Audited admin access: see the CRM exactly as the business admin">${ic('eye')}Client view</button>` : ''}<button class="btn sm pri" data-go="/b/${b.id}">Open ${ic('chev')}</button></div></div>`;
}
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

/* ---------------- business shell ---------------- */
const TAB_DESC = { clients: 'Won clients — deal, payments received and remaining, deadline, project status and who closed it.', sources: '', overview: 'Key numbers, sheets and what is due today.', master: 'Every record from every sheet in one place.', sheets: 'Work in your sheets like Excel — select, type, paste, filter.', live: 'Keep Google Sheets or Excel in sync with the CRM.', 'follow-ups': 'Who to call next — overdue, today and upcoming.', whatsapp: 'Contacts and chats synced (read-only) from Rarevo WhatsApp.', web: 'Collect leads from your website and hosted forms.', meta: 'Ad spend and lead-form leads from Meta (Facebook / Instagram).', email: 'Email campaign records and costs.', reports: 'Leads, wins, revenue and marketing cost for any period.', auto: 'Rules that assign, update and schedule leads automatically.', syncs: 'Every sync run and duplicate check, with errors.', team: 'People, roles and what each person can open.', activity: 'Who did what in this business.', settings: 'Business details, preferences and connections.', appointments: 'Meetings arranged with leads — who arranged them and how they went.', commissions: 'Commission from conversions — approval, payments and history.', performance: 'Assigned, appointment and conversion performance for each person.', permissions: 'What each role and each person may see and do.', config: 'Lists, commission policy and notifications for this business.' };
function bizHead(b) {
  const [wh, wt] = health(b.rarevo), [mh, mt] = health(b.meta), m = canManage(b.id);
  const tl = ((bizTabs(b).find(t => t[0] === R.tab) || ['', 'Sheets'])[1]).replace(/ \(.*\)$/, '');
  return `<div class="bh"><div class="t"><b>${esc(tl)}</b><span class="small muted bsub">${bav(b, 'xs')}${esc(b.name)} <span class="pill ${STATUS_P[b.status || 'active'] || ''}">${esc(STATUS_N[b.status || 'active'] || cap(b.status))}</span> ${TAB_DESC[R.tab] ? ' · ' + esc(TAB_DESC[R.tab]) : ''}${!isSuper() ? ' · signed in as ' + esc(ROLE_N[S.me.role]) : ''}</span></div>
   <div class="conns"><button data-go="/b/${b.id}/whatsapp"><span class="dot ${wh}"></span>WhatsApp · ${wt}</button>${m ? `<button data-go="/b/${b.id}/meta"><span class="dot ${mh}"></span>Meta · ${mt}</button><button data-act="connect" data-id="${b.id}">${ic('link')}Connect</button>` : ''}</div></div>`;
}
// Overview: the few numbers that matter now, same rules as Reports (report.js)
const OV_SRC = { wa: '#16A34A', meta: '#2563EB', ig: '#DB2777', web: '#EA580C', sheet: '#7C3AED', manual: '#64748B' };
const OV_ST = { New: '#2563EB', Contacted: '#0D9488', Interested: '#D97706', 'Meeting set': '#7C3AED', Negotiation: '#EA580C', Won: '#16A34A', Lost: '#DC2626' };
function vOver(b) {
  const D = UI.dash = UI.dash || { range: '30', src: '', ow: '', sh: '' }, now = Date.now(), t = sod(now), cur = b.currency, adm = canManage(b.id);
  const from = D.range === 'today' ? t : D.range === '7' ? t - 6 * DAY : D.range === '30' ? t - 29 * DAY : D.range === '90' ? t - 89 * DAY : 1, to = D.range === 'all' ? 9e15 : t + DAY - 1;
  const okO = v => !D.ow || (D.ow === '-' ? !v : v === D.ow), all = rowsOf(b.id).filter(r => !isBlankRow(r)), DT = new Map(all.map(r => [r.id, leadDate(r) || 0])), dt = r => DT.get(r.id) || 0;
  const fit = all.filter(r => (!D.src || srcGroup(r) === D.src) && (!D.sh || r.sheetId === D.sh)), rows = fit.filter(r => okO(r.owner || '')), has = new Set(fit.map(r => r.id));
  const cvAll = V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active'), conv = new Set(cvAll.map(c => c.rid)), cv = cvAll.filter(c => has.has(c.rid) && okO(c.by || ''));
  const calc = (f, e) => RReport.calc({ rows: rows.map(r => conv.has(r.id) && r.status === 'Won' ? { ...r, closed: null } : r), convs: cv, day: dt, from: f, to: e, fresh: wkUntouched }), X = calc(from, to), L = X.leads, n = L.length;
  const prev = D.range === 'all' ? null : calc(from - (t + DAY - from), from - 1).leads.length, pc = prev >= 10 ? Math.round((n - prev) / prev * 100) : null;
  const fu = rows.filter(r => r.followUp && !r.fuDone).sort((a, c) => a.followUp - c.followUp), over = fu.filter(r => r.followUp < now), due = fu.filter(r => r.followUp < t + DAY), todayL = rows.filter(r => RReport.isLead(r) && dt(r) >= t), today = todayL.length;
  const B = dBuckets(D.range, L.map(r => ({ added: dt(r) }))), per = (l, at) => B.map(x => l.filter(r => at(r) >= x.s && at(r) < x.e).length);
  const kpi = (l, v2, sub, c, go) => `<div class="kpi c-${c}${go ? ' go' : ''}" ${go ? `data-go="${go}" role="link" tabindex="0"` : ''}><small>${l}</small><b>${v2}</b><span>${sub}</span></div>`;
  const card = (c, h, body, right) => `<div class="card p0 rpt c-${c}"><div class="ch rph"><h2>${h}</h2><span class="sp"></span>${right || ''}</div>${body}</div>`;
  const bars = l => { const mx = Math.max(1, ...l.map(x => x[1])); return `<div class="ovbs">${l.map(([name, k, c]) => `<div class="ovb"><span>${esc(name)}</span><div><i style="width:${k ? Math.max(2, k / mx * 100) : 0}%;background:${c}"></i></div><b>${num(k)}</b><small>${n ? Math.round(k / n * 100) : 0}%</small></div>`).join('') || '<div class="empty">No leads in this period</div>'}</div>`; };
  const srcs = SRCG.filter(x => x[0]).map(([k, l]) => [l, L.filter(r => srcGroup(r) === k).length, OV_SRC[k]]).sort((a, c) => c[1] - a[1]);
  const sts = [...new Set([...STATUSES, ...L.map(r => r.status || 'New')])].map(k => [k, L.filter(r => (r.status || 'New') === k).length, OV_ST[k] || '#64748B']).filter(x => x[1]);
  const sel = (key, list, ph) => `<select class="sel sm" data-act="dashf" data-v="${key}" aria-label="${ph}"><option value="">${ph}</option>${list.map(([x, l]) => `<option value="${esc(x)}" ${D[key] === x ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const team = X.group(r => r.owner || '', k => k ? (U(k) || {}).name || 'Removed user' : 'Unassigned', w => w.who), odBy = {}; over.forEach(r => { const k = r.owner ? (U(r.owner) || {}).name || 'Removed user' : 'Unassigned'; odBy[k] = (odBy[k] || 0) + 1; });
  const isOpen = r => open_(r) && RReport.isLead(r), t30 = ymd(now - 29 * DAY), spend = adm ? sum(spendOf(b.id, t30), x => x.spend) : 0, days = [...Array(14)].map((_, k) => ymd(now - (13 - k) * DAY)), sheets = sheetsOf(b.id);
  // sources over time: one bar per day / month, split by source
  const sp = SRCG.filter(x => x[0]).map(([k, l]) => [k, l, per(L.filter(r => srcGroup(r) === k), dt)]), tops = B.map((x, i) => sum(sp, q => q[2][i])), mxT = Math.max(1, ...tops);
  const stack = `<div class="stk2">${B.map((x, i) => `<div class="sc" title="${esc(x.l)}: ${tops[i]}">${sp.map(([k, l, v2]) => v2[i] ? `<i style="height:${v2[i] / mxT * 100}%;background:${OV_SRC[k]}" title="${esc(x.l)} · ${esc(l)}: ${v2[i]}"></i>` : '').join('')}</div>`).join('')}</div><div class="axis"><span>${esc(B[0] ? B[0].l : '')}</span><span>${esc(B.length ? B[B.length - 1].l : '')}</span></div><div class="ovl wrap">${sp.map(([k, l]) => `<span><i style="background:${OV_SRC[k]}"></i>${esc(l)}</span>`).join('')}</div>`;
  const stN = l => L.filter(r => l.includes(r.status || 'New')).length, funnel = [['Leads', n, '#2563EB'], ['Contacted or further', n - X.fresh, '#0D9488'], ['Interested or further', n - stN(['New', 'Contacted', 'Lost']), '#D97706'], ['Won', stN(['Won']), '#16A34A']];
  // the whole business, whatever period is chosen above
  const m1 = new Date(); m1.setDate(1); m1.setHours(0, 0, 0, 0); const mon = calc(m1.getTime(), t + DAY - 1), wk = rows.filter(r => RReport.isLead(r) && dt(r) >= t - 6 * DAY).length, meta30 = rows.filter(r => r.source === 'Meta Ads' && dt(r) >= t - 29 * DAY).length, em = adm ? emailsOf(b.id, t30) : [];
  return `<div class="rpx ov"><div class="dbar"><span class="small muted">Each lead counts on its own date</span><span class="sp"></span>
    <select class="sel sm" data-act="dashf" data-v="range" aria-label="Period">${[['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time']].map(([x, l]) => `<option value="${x}" ${D.range === x ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${sel('src', SRCG.filter(x => x[0]), 'All sources')}${adm ? sel('ow', [['-', 'Unassigned'], ...assignable(b.id).map(u => [u.id, u.name])], 'All POCs') : ''}${sel('sh', sheets.map(x => [x.id, x.name]), 'All sheets')}</div>
   <div class="kpis rpk six">${kpi('Leads', num(n), pc == null ? `without ${num(X.junk + X.repeated)} junk / repeated` : `${pc >= 0 ? '▲' : '▼'} ${Math.abs(pc)}% · ${num(prev)} in the period before`, 'blue', `/b/${b.id}/reports`)}${idKpi('teal', "Today's leads", num(today), 'came in today', idA(b.id, "Today's leads", todayL.map(r => r.id)))}${idKpi('amber', 'Not contacted yet', num(X.fresh), n ? Math.round(X.fresh / n * 100) + '% of these leads' : '—', idA(b.id, 'Not contacted yet', X.leads.filter(wkUntouched).map(r => r.id)))}${kpi('Follow-ups open', num(fu.length), over.length ? `<b class="odt">${num(over.length)} overdue</b>` : 'nothing overdue', 'orange', `/b/${b.id}/follow-ups`)}${kpi('Won', num(X.won.length), X.rate == null ? 'closed in this period' : `win rate ${X.rate}%`, 'green', `/b/${b.id}/clients`)}${kpi('Lost', num(X.lost.length), 'closed in this period', 'red')}</div>
   <div class="ovg a">${card('blue', 'Leads over time', `<div class="ovp">${areaChart([{ n: 'Leads', v: per(L, dt), c: '#2563EB', id: 'a' }, { n: 'Won', v: per(X.won, w => w.at), c: '#16A34A', id: 'w' }, { n: 'Lost', v: per(X.lost, r => r.closed), c: '#DC2626', id: 'l' }], B)}</div>`, `<span class="ovl"><i style="background:#2563EB"></i>Leads<i style="background:#16A34A"></i>Won<i style="background:#DC2626"></i>Lost</span>`)}
    ${card('orange', 'To do today', `<div class="ovt">${due.slice(0, 6).map(r => `<button class="ovr" data-act="open" data-id="${r.id}"><span class="dot ${r.followUp < now ? 'err' : 'warn'}"></span><span class="tx"><b>${esc(r.name || rowPhone(r) || '(no name)')}</b><small>${esc(uname(r.owner))}</small></span><span class="wh ${r.followUp < now ? 'late' : ''}">${r.followUp < t ? 'overdue · ' + esc(fDs(r.followUp)) : esc(fT(r.followUp))}</span></button>`).join('') || '<div class="empty">No follow-ups for today</div>'}</div>`, `<button class="btn xs" data-go="/b/${b.id}/follow-ups">${due.length > 6 ? `All ${num(due.length)}` : 'All follow-ups'}</button>`)}</div>
   <h3 class="ovh">Business at a glance</h3><div class="kpis rpk gl">${kpi('Records', num(rows.length), `${num(rows.filter(isOpen).length)} open · ${num(rows.filter(r => isOpen(r) && !r.owner).length)} unassigned`, 'blue')}${kpi('New this week', num(wk), 'last 7 days', 'teal')}${kpi('Conversion', n ? Math.round(stN(['Won']) / n * 100) + '%' : '—', 'won ÷ leads', 'purple')}${kpi('Won this month', CAN(b.id, 'fin.viewDeal') || adm ? money(mon.value, cur) : num(mon.won.length), `${num(mon.won.length)} deals`, 'green')}${adm ? kpi('Meta spend · 30 days', money(spend, cur), `${num(meta30)} Meta leads in CRM`, 'grey') + kpi('Cost per lead · 30 days', spend && meta30 ? money(spend / meta30, cur) : '—', 'spend ÷ Meta leads', 'orange') + kpi('Emails sent · 30 days', num(sum(em, e => e.sent)), `${num(sum(em, e => e.leads))} leads`, 'amber') : ''}</div>
   <div class="ovg b">${card('teal', 'Where leads come from', bars(srcs))}${card('purple', 'Lead status', bars(sts))}${card('amber', 'Follow-up calendar', `<div class="ovp">${fuCal(b, rows)}</div>`)}</div>
   <div class="ovg c">${card('teal', 'Sources over time', `<div class="ovp">${stack}</div>`)}${card('green', 'Conversion funnel', bars(funnel))}</div>
   <div class="ovg c">${card('green', adm ? 'Team' : 'My leads', `<div class="scroll"><table class="t stk"><thead><tr><th>Person</th><th class="num">Leads</th><th class="num">Not contacted</th><th class="num">Won</th><th class="num">Lost</th><th class="num">Overdue</th><th class="num" title="Won ÷ leads">Conv.</th></tr></thead><tbody>${team.map(x => `<tr><td>${esc(x.name)}</td><td class="num"><b>${num(x.leads)}</b></td><td class="num">${num(x.fresh)}</td><td class="num">${num(x.won)}</td><td class="num">${num(x.lost)}</td><td class="num ${odBy[x.name] ? 'late' : ''}">${num(odBy[x.name] || 0)}</td><td class="num">${x.leads ? Math.round(x.won / x.leads * 100) + '%' : '—'}</td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">No leads in this period</div></td></tr>'}</tbody></table></div>`)}
    ${card('grey', 'Sheets', `<div class="scroll"><table class="t stk"><thead><tr><th>Sheet</th><th>Category</th><th class="num">Rows</th><th class="num">Open</th><th class="num">Won</th><th>Updated</th></tr></thead><tbody>${canMaster(b.id) ? `<tr class="lk" data-go="/b/${b.id}/master"><td><b>Master sheet</b></td><td>All</td><td class="num">${num(all.length)}</td><td class="num">${num(all.filter(isOpen).length)}</td><td class="num">${num(all.filter(r => r.status === 'Won').length)}</td><td></td></tr>` : ''}${sheets.map(x => { const rs = all.filter(r => r.sheetId === x.id); return `<tr class="lk" data-go="/b/${b.id}/sheets/${x.id}"><td>${esc(x.name)}</td><td>${esc(x.category || '')}</td><td class="num">${num(rs.length)}</td><td class="num">${num(rs.filter(isOpen).length)}</td><td class="num">${num(rs.filter(r => r.status === 'Won').length)}</td><td class="nowrap">${esc(rel(x.updated || x.createdAt))}</td></tr>`; }).join('')}</tbody></table></div>`, canWork(b.id) ? `<button class="btn xs" data-act="import" data-id="${b.id}">${ic('up')}Upload</button><button class="btn xs" data-act="newsheet" data-id="${b.id}">${ic('plus')}New</button>` : '')}</div>
   <div class="ovg ${adm ? 'c' : 'one'}">${adm ? card('blue', 'Meta spend · last 14 days', spend ? `<div class="ovp">${areaChart([{ n: 'Spend', v: days.map(d => sum(spendOf(b.id, d, d), x => x.spend)), c: '#2563EB', id: 'm' }], days.map(d => ({ l: fDs(pD(d)) })), x => money(x, cur))}</div>` : '<div class="empty">No spend recorded yet. Connect Meta or add spend by hand.</div>', `<button class="btn xs" data-go="/b/${b.id}/meta">Details</button>`) : ''}${card('grey', 'Connections', `<div class="ovp">${connLine(b, 'wa')}${adm ? connLine(b, 'meta') : ''}</div>`)}</div></div>`;
}
function connLine(b, k) {
  const c = k === 'wa' ? b.rarevo : b.meta, [h, t] = health(c);
  return `<div class="li row" style="padding:8px 0;border-bottom:1px solid var(--line)">${ic(k === 'wa' ? 'wa' : 'meta')}<div style="flex:1"><b class="small">${k === 'wa' ? 'Rarevo WhatsApp' : 'Meta ads'}</b><br><small class="muted">${c ? esc(k === 'wa' ? c.url : (c.accountName || c.adAccountId)) + (c.lastSync ? ' · synced ' + esc(rel(c.lastSync)) : '') : 'Not connected'}</small>${c && c.error ? `<br><small style="color:var(--red)">${esc(c.error)}</small>` : ''}</div><span class="dot ${h}"></span><span class="small muted">${t}</span></div>`;
}

/* ---------------- sheets ---------------- */
function vSheets(b, mode) {
  const all = sheetsOf(b.id), cats = [...new Set(all.map(s => s.category))].sort(), m = canWork(b.id), own = canManage(b.id);
  let cat = UI.cat[b.id] || ''; if (cat && !cats.includes(cat)) cat = UI.cat[b.id] = '';
  const mine = id => ownSheets(b.id) && S.rows.some(r => r.sheetId === id && r.owner === S.me.id);
  const shs = all.filter(s => (!cat || s.category === cat) && (canManage(b.id) || sheetPerm(s) !== 'none' || mine(s.id)));
  let sub;
  if (mode === 'master') sub = 'master';
  else { const want = [R.sub, UI.last[b.id]].find(id => id && SH(id) && SH(id).businessId === b.id && (!cat || SH(id).category === cat)); sub = want || (shs[0] || (m ? all[0] : null) || {}).id; }
  if (!sub) return `<div class="empty">${m ? 'No sheets yet.' : 'No sheets have been shared with you yet. Ask your business admin to give you access.'}</div>`;
  if (sub !== 'master') UI.last[b.id] = sub;
  const sh = sub === 'master' ? null : SH(sub);
  const sc = { bid: b.id, sid: sub, cat: sub === 'master' ? cat : '' };
  const perm = sh ? sheetPerm(sh) : (canMaster(b.id) ? (m && !isViewer() ? 'edit' : 'view') : 'none');
  const ownN = scopeRows(sc).length;
  const locked = sh ? (perm === 'none' && (!ownN || !ownSheets(b.id))) : perm === 'none';
  const count = id => S.rows.filter(r => r.sheetId === id).length;
  const tabs = `<div class="xltabs">${m ? `<button class="tb ic" data-act="newsheet" data-id="${b.id}" title="Add sheet" aria-label="Add sheet">${ic('plus')}</button>` : ''}<button class="tb ic" data-act="allsheets" data-id="${b.id}" title="All sheets" aria-label="All sheets">${ic('menu')}</button>
   <div class="tbs">${canMaster(b.id) ? `<button class="tb master ${sub === 'master' ? 'on' : ''}" data-go="/b/${b.id}/master">${ic('sheet')}Master sheet${m ? `<span class="tm" data-act="tabmenu" data-id="master" data-b="${b.id}">▾</span>` : ''}</button>` : ''}
   ${shs.map(s => { const p = sheetPerm(s); return `<button class="tb ${sub === s.id ? 'on' : ''}" data-go="/b/${b.id}/sheets/${s.id}" ${m ? `draggable="true" data-tabid="${s.id}" data-b="${b.id}" title="Hold and drag to move this tab"` : ''}>${s.live && s.live.url ? `<span class="livedot ${s.live.status === 'error' ? 'err' : ''}" title="Live sheet connected"></span>` : ''}${p === 'none' && !mine(s.id) ? ic('lock') : ''}${m && !inMasterSh(s) ? '<span class="tbwait" title="Not connected to the master sheet"></span>' : ''}${esc(s.name)}${s.assignTo ? `<span class="tbasg" title="New and assigned rows go to ${esc(s.assignTo === 'round' ? 'round-robin' : uname(s.assignTo))}${s.assignBy ? ' · assigned by ' + esc(uname(s.assignBy)) + (s.assignAt ? ' on ' + esc(fDT(s.assignAt)) : '') + ' (whole sheet)' : ''}">👤 ${esc(s.assignTo === 'round' ? 'Round-robin' : uname(s.assignTo).split(' ')[0])}${s.assignBy ? `<small class="tbby">by ${esc(uname(s.assignBy).split(' ')[0])}</small>` : ''}</span>` : ''}${m ? `<span class="tm" data-act="tabmenu" data-id="${s.id}">▾</span>` : `<span class="tn">${count(s.id)}</span>`}</button>`; }).join('')}</div>
   <span class="sp"></span><span class="small muted nowrap" id="cnt-${esc(sk(sc))}">${locked ? '' : rowsInfo(sc)}</span></div>`;
  const gm = sub === 'master' ? gs(sk(sc)) : null, mr = sub === 'master' ? scopeRows(sc) : [];
  const catChips = cats.length > 1 ? `<div class="chips">${['', ...cats].map(c => `<button class="chip ${cat === c ? 'on' : ''}" data-act="cat" data-id="${b.id}" data-v="${esc(c)}">${c ? esc(c) : 'All categories'} <span class="n">${c ? all.filter(s => s.category === c).length : all.length}</span>${c && m ? `<span class="tm" data-act="catmenu" data-id="${b.id}" data-v="${esc(c)}">▾</span>` : ''}</button>`).join('')}</div>` : (m && cats.length === 1 ? `<span class="small muted">Category: <b>${esc(cats[0])}</b> <button class="lnk" data-act="catmenu" data-id="${b.id}" data-v="${esc(cats[0])}">rename</button></span>` : '');
  const srcChips = '' && gm ? `<div class="chips">${SRCG.map(([k, l]) => `<button class="chip ${(gm.sg || '') === k ? 'on' : ''}" data-act="srcg" data-g="${esc(sk(sc))}" data-v="${k}">${l} <span class="n">${k ? mr.filter(r => srcGroup(r) === k).length : mr.length}</span></button>`).join('')}<label class="small row" style="gap:4px;margin-left:8px"><input type="checkbox" data-act="mergedup" data-g="${esc(sk(sc))}" ${gm.merge ? 'checked' : ''}>One row per person</label></div>` : '';
  const accB = own ? `<button class="btn sm" data-act="${sh ? 'access' : 'maccess'}" data-id="${sh ? sh.id : b.id}">${ic('lock')}Access</button>` : '';
  const cats2 = sub === 'master' ? viewBar(b, sc).replace('<span class="sp"></span>', '<span class="sp"></span>' + accB) : `<div class="xlcats">${catChips}<span class="sp"></span>
   ${accB}</div>`;
  let body;
  if (locked) {
    const q = myReq(sub);
    body = `<div class="lockbox">${ic('lock')}<h2>You don't have access to ${sub === 'master' ? 'the master sheet' : '“' + esc(sh.name) + '”'}</h2><p class="muted">Ask the business admin for access. They will see your request straight away.</p>${q ? `<div class="pill warn">Request sent ${esc(rel(q.at))} — waiting for approval</div>` : `<div class="row" style="justify-content:center"><button class="btn" data-act="reqaccess" data-id="${b.id}" data-v="${esc(sub)}" data-l="view">Request view access</button>${sub !== 'master' ? `<button class="btn pri" data-act="reqaccess" data-id="${b.id}" data-v="${esc(sub)}" data-l="edit">Request edit access</button>` : ''}</div>`}</div>`;
  } else {
    let note = '';
    if (isViewer()) note = `<div class="xlnote">${ic('eye')} Read-only account — you can look, search, filter and export, but not change anything.</div>`;
    else if (sh && perm === 'none') note = ownOnly(b.id) ? `<div class="xlnote">${ownN === 1 ? 'This lead is' : `These ${ownN} leads are`} assigned to you${CAN(b.id, 'lead.edit') ? ': you can edit them here' : ' (view only)'}. ${CAN(b.id, 'lead.edit') ? 'Your changes also show in the master sheet.' : 'Ask your admin if you need to edit.'}</div>` : `<div class="xlnote">You only see the ${ownN} records assigned to you. ${myReq(sub) ? '<b>Access requested — waiting for approval.</b>' : `<button class="lnk" data-act="reqaccess" data-id="${b.id}" data-v="${sh.id}" data-l="view">Request access to the whole sheet</button>`}</div>`;
    else if (sh && perm === 'view') note = `<div class="xlnote">${ic('eye')} View only — you can edit only the records assigned to you. ${myReq(sub) ? '<b>Edit access requested.</b>' : `<button class="lnk" data-act="reqaccess" data-id="${b.id}" data-v="${sh.id}" data-l="edit">Request edit access</button>`}</div>`;
    if (lockAll()) note = `<div class="xlnote lockn" role="status">${ic('lock')} <b>View only.</b> ${isViewer() ? 'Your login can look, search and filter, but not change anything.' : onMaster() ? 'You can read the master sheet, but not edit in it. Open the lead’s own sheet to edit your leads.' : 'Editing leads is switched off for your login. Ask your admin.'}</div>`;
    else if (S.me.role === 'staff') note += `<div class="lockk"><i></i>Red cells: you cannot edit them. ${byTouch() ? 'Tap' : 'Double-click'} a cell to ${byTouch() ? 'edit it, or to see why it is locked' : 'edit it or to see why it is locked'}.</div>`;
    body = note + grid(sc);
  }
  return `<div class="xl ${UI.fs ? 'fs' : ''}">${UI.fs ? '' : cats2}${body}${tabs}</div>`;
}
function rowsInfo(sc) { const k = sk(sc), g = gs(k), n = gfilter(sc).length, t = scopeRows(sc).length, sh = vOn() || UI.vSmall ? n : Math.min(n, g.limit); return `${n < t ? '⛃ ' : ''}${sh < n ? `${sh} of ` : ''}${n}${n < t ? ' of ' + t : ''} rows${sh < n ? ` · <button class="lnk" data-act="showall" data-g="${esc(k)}">Show all</button>` : ''}`; }
function vMasterAll() {
  const sc = { bid: '', sid: 'master', cat: '' };
  return `<div class="ph"><div class="t"><h1 class="row">${ic('sheet')} Master sheet</h1><p>Every record from every business and sheet. Filter, edit, assign and export from one place.</p></div></div>${grid(sc)}`;
}

/* grid */
const sk = sc => (sc.bid || 'all') + ':' + sc.sid + ':' + (sc.cat || '') + (sc.fu ? ':fu' : '');
const gs = k => UI.grid[k] || (UI.grid[k] = /:fu$/.test(k) ? { q: '', st: '', pr: '', ow: '', col: '', src: '', sort: 'followUp', dir: 1, limit: 2000, allCols: false, merge: false, fw: 'all' } : { q: '', st: '', pr: '', ow: '', col: '', src: '', sort: 'added', dir: -1, limit: 2000, allCols: false, merge: false });
function scopeSheets(sc) { return sc.sid === 'master' ? S.sheets.filter(s => (!sc.bid || s.businessId === sc.bid) && (!sc.cat || s.category === sc.cat) && (inMasterSh(s) || ownOnly(s.businessId))) : [SH(sc.sid)].filter(Boolean); }
const isBlankRow = r => !r.name && !r.phone && !r.email && !r.notes && !r.followUp && !r.price && !r.company && !Object.values(r.data || {}).some(x => x !== '' && x != null && x !== false) && !Object.values(r.m || {}).some(x => x !== '' && x != null && x !== false);
function scopeRows(sc) { const ids = new Set(scopeSheets(sc).map(s => s.id)), dn = sc.fu && (UI.grid[sk(sc)] || {}).fw === 'done', ms = sc.sid === 'master'; return S.rows.filter(r => ids.has(r.sheetId) && (!ms || !isBlankRow(r) || (UI.keepBlank && UI.keepBlank.has(r.id))) && (!sc.fu || (dn ? (r.fuDone && r.fuDone > Date.now() - 30 * DAY && canEdit(r)) : (r.followUp && canEdit(r))))); }
const FUW = [['all', 'All pending'], ['over', 'Overdue'], ['today', 'Today'], ['tom', 'Tomorrow'], ['week', 'This week'], ['done', 'Completed']];
function fuMatch(r, w) { const now = Date.now(), t = sod(now); if (w === 'done') return !!r.fuDone; if (!r.followUp) return false; return w === 'over' ? r.followUp < now : w === 'today' ? r.followUp < t + DAY : w === 'tom' ? r.followUp >= t + DAY && r.followUp < t + 2 * DAY : w === 'week' ? r.followUp < t + 7 * DAY : true; }
// who created / last edited a row (stored on the row; older rows fall back to the row's activity log)
function editInfo(r) {
  const lg = r.log || [], first = lg[lg.length - 1], last = lg.find(x => x.by && x.by !== 'Automation' && x.by !== 'System') || lg[0];
  return { cBy: r.cBy || (first && first.by) || '', cAt: r.cAt || (first && first.t) || r.added || null, eBy: r.eBy || (last && last.by) || '', eAt: r.eAt || (last && last.t) || r.updated || null };
}
const byName = id => (U(id) || {}).name || 'Admin';   // team members do not get the RAREVO admin in their people list
const asgText = r => { const a = r.asg; if (!a) return ''; return (a.by ? byName(a.by) + ' · ' : '') + a.how + (a.at ? ' · ' + fDT(a.at) : ''); };
const shortT = t => { if (!t) return ''; const d = Date.now() - t; if (d < 60e3) return 'just now'; if (d < 36e5) return Math.round(d / 60e3) + 'm ago'; if (d < 864e5) return Math.round(d / 36e5) + 'h ago'; return fD(t); };
const editText = r => { const e = editInfo(r); return (e.eBy ? 'Last edited by ' + e.eBy + ' · ' + fDT(e.eAt) : '') + (e.cBy ? ' | First: ' + e.cBy + ' · ' + fDT(e.cAt) : ''); };
// leads given to a team member also open in their own sheet, only those rows (Settings → Admin options → Assigned leads in sheets)
const ownSheets = bid => S.me.role !== 'staff' || (B(bid) || {}).staffSheets !== false;
const hasOwn = sh => S.rows.some(r => r.sheetId === sh.id && r.owner === S.me.id);
const canOpenSheet = sh => !!sh && (canWork(sh.businessId) || sheetPermOf(S.me, sh) !== 'none' || (ownSheets(sh.businessId) && hasOwn(sh)));
// open a page (a sheet or the master sheet) and jump to one row: scrolled into view, selected and flashed
function jumpTo(path, rid, key) {
  UI.cur = null; const old = UI.vrows; go(path); let n = 0;
  const t = setInterval(() => {
    const gs = $('.gs'); if (++n > 60) return clearInterval(t); if (!gs || !(UI.vrows || []).length || UI.vrows === old) return; clearInterval(t);
    const ri = UI.vrows.indexOf(rid); if (ri < 0) return toast('This row is hidden by the filters or search on this page — clear them to see it', '', 1);
    const sw = gs.closest('.sheetwrap') || gs, rh = UI.rh || 27, top = vOn() && UI.voff ? UI.voff[ri] : ri * rh; sw.scrollTop = Math.max(0, top - sw.clientHeight / 3);
    sw.dispatchEvent(new Event('scroll')); try { if (vOn()) vRender(true); } catch (e) {} let k = 0; const hit = () => { const g2 = $('.gs') || gs, tr = g2.querySelector(`tr[data-rid="${rid}"]`); if (!tr) { if (++k < 25) setTimeout(hit, 80); return; } const cs = [...tr.cells], td = (key && cs.find(x => x.dataset.k === key)) || cs.find(x => x.dataset.k && !['act', 'color'].includes(x.dataset.k)); tr.scrollIntoView({ block: 'center', inline: 'nearest' }); if (td) { selCell(td, false); if (key && td.dataset.k === key) td.scrollIntoView({ block: 'center', inline: 'center' }); } tr.classList.add('flashrow'); setTimeout(() => tr.classList.remove('flashrow'), 2600); }; setTimeout(hit, 60);
  }, 50);
}
// sort columns by a saved order; a column missing from it stays right after the column it naturally follows
function ordKeep(cols, order) {
  const known = cols.filter(x => order.includes(x.k)).sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
  cols.forEach((x, i) => { if (order.includes(x.k)) return; let j = -1; for (let p = i - 1; p >= 0 && j < 0; p--) j = known.indexOf(cols[p]); known.splice(j + 1, 0, x); });
  return known;
}
function gcols(sc) {
  const shs = scopeSheets(sc), one = sc.sid !== 'master' ? shs[0] : null;
  let lw = {}; try { lw = JSON.parse(localStorage.getItem('rarevo-colw-' + sk(sc)) || '{}'); } catch (e) {}
  const W = (k, d) => (one && one.widths && one.widths[k]) || lw[k] || d;
  const lb = k => (one && one.labels && one.labels[k]) || BLABEL[k];
  const hid = new Set(one ? one.hidden || [] : []);
  const base = [['name', 170], ['phone', 130], ['email', 180], ['source', 115], ['status', 125], ['priority', 95], ['owner', 130], ['added', 165], ['followUp', 160], ['closed', 110], ['price', 100], ['budget', 110]];
  let c = [{ k: 'color', w: 30, l: '' }, ...base.filter(([k]) => k === 'owner' || !hid.has(k)).map(([k, w]) => ({ k, l: lb(k), w: W(k, w), built: true }))];
  if (sc.sid === 'master') { if (!sc.bid) c.push({ k: 'business', l: 'Business', w: W('business', 125) }); c.push({ k: 'sheet', l: 'Sheet', w: W('sheet', 140) }, { k: 'category', l: 'Category', w: W('category', 115) }); Object.entries(V8K).forEach(([k, l]) => { if ((k === 'deal' && sc.bid && !CAN(sc.bid, 'fin.viewDeal') && !canManage(sc.bid)) || ((k === 'comm' || k === 'commSt') && sc.bid && !CAN(sc.bid, 'comm.viewOwn') && !CAN(sc.bid, 'comm.viewAll'))) return; c.push({ k, l, w: W(k, k === 'apptAt' ? 150 : 125), v8: true }); }); }
  if (!one && sc.bid) mcolsOf(sc.bid).forEach(x => c.push({ k: 'm:' + x.id, l: x.name, w: W('m:' + x.id, 150), mcol: x }));
  if (one) one.columns.forEach(x => c.push({ k: 'd:' + x.id, l: x.name, w: W('d:' + x.id, x.type === 'check' ? 90 : 150), def: x }));
  if (one && inMasterSh(one) && one.businessId) { const fed = new Set(Object.values((one.master || {}).map || {})); const at = c.findIndex(x => x.k === 'phone') + 1 || c.length; c.splice(at, 0, ...mcolsOf(one.businessId).filter(x => !fed.has('m:' + x.id)).map(x => ({ k: 'm:' + x.id, l: x.name, w: W('m:' + x.id, 150), mcol: x, mlink: true }))); }
  else if (gs(sk(sc)).allCols) { const m = new Map(); shs.forEach(s => s.columns.forEach(x => { const n = x.name.trim().toLowerCase(); if (!m.has(n)) m.set(n, { k: 'x:' + n, l: x.name, w: W('x:' + n, 150), def: x }); })); c.push(...m.values()); }
  else if (sc.sid === 'master' && sc.bid) masterExtra(sc, shs).forEach(x => c.push({ ...x, w: W(x.k, x.w) }));
  // the POC dropdown is always on the sheet; where it was hidden it starts first, and the admin can drag it anywhere (saved order wins)
  if (hid.has('owner')) { const i = c.findIndex(x => x.k === 'owner'); if (i > 1) c.splice(1, 0, ...c.splice(i, 1)); }
  if (!hid.has('notes')) c.push({ k: 'notes', l: lb('notes'), w: W('notes', 260), built: true });
  if (sc.sid === 'master' || (one && one.source === 'whatsapp')) c.push({ k: 'wa', l: 'Last WhatsApp', w: W('wa', 220) }, { k: 'waAt', l: 'Last chat', w: W('waAt', 140) });
  if (one && one.order && one.order.length) { const fixed = c.filter(x => x.k === 'color'), rest = ordKeep(c.filter(x => x.k !== 'color'), one.order); c.length = 0; c.push(...fixed, ...rest); }
  if ((B(one ? one.businessId : sc.bid) || {}).repCol !== false) c.push({ k: 'rep', l: 'Same number in', w: W('rep', 250) });   // the other rows with this phone number
  const srvAt = sc.sid === 'master' ? ((B(sc.bid) || {}).ordAt || 0) : ((one && one.ordAt) || 0);
  if (sc.sid === 'master' && sc.bid && ((B(sc.bid) || {}).masterOrder || []).length) { const fixed = c.filter(x => x.k === 'color'), rest = ordKeep(c.filter(x => x.k !== 'color'), B(sc.bid).masterOrder); c.length = 0; c.push(...fixed, ...rest); }
  { let po = colOrderGet(sc, srvAt); if (Array.isArray(po) && po.length) { const idx = k => { const i = po.indexOf(k); return i < 0 ? 999 : i; }; const fixed = c.filter(x => x.k === 'color'), rest = c.filter(x => x.k !== 'color'); rest.sort((a, b) => idx(a.k) - idx(b.k)); c.length = 0; c.push(...fixed, ...rest); } }
  c.push({ k: 'asg', l: 'Assigned by', w: W('asg', 170) }, { k: 'edited', l: 'Edited', w: W('edited', 150) }, { k: 'act', l: '', w: (sc.sid !== 'master' && one && inMasterSh(one) && canMaster(one.businessId)) || sc.sid === 'master' ? 146 : 118 });
  if (sc.sid === 'master' && sc.bid) { // fixed master layout: Date, Name, Phone, Sheet, Business, Category, Assignee, Status, Source, Priority, Next follow-up, Notes
    const fx = f => { const m = mcolsOf(sc.bid).find(x => x.fx === f); return m ? 'm:' + m.id : ''; };
    const FX = [fx('date'), 'name', 'phone', 'sheet', fx('business'), fx('category'), fx('product'), 'owner', 'status', fx('temp'), 'source', 'priority', 'followUp', 'notes', ...c.filter(x => x.unm && x.note).map(x => x.k)].filter(Boolean);
    c.forEach(x => { if (FX.includes(x.k) && !x.unm) x.fixed = true; });
    const po = colOrderGet(sc, srvAt);
    if (!(Array.isArray(po) && po.length) && !((B(sc.bid) || {}).masterOrder || []).length) { const idx = k => { const i = FX.indexOf(k); return i < 0 ? 100 : i; }; const fixed = c.filter(x => x.k === 'color'), act = c.filter(x => x.k === 'act'), rest = c.filter(x => x.k !== 'color' && x.k !== 'act'); rest.sort((a, b) => idx(a.k) - idx(b.k)); c = [...fixed, ...rest, ...act]; }
    const g0 = gs(sk(sc)); if (g0.hc && !g0.shv) g0.hc = g0.hc.filter(k => k !== 'sheet'); g0.shv = 1;   // the Sheet column (which sheet a row comes from) is shown by default
    if (!g0.hc) g0.hc = ['email', 'added', 'closed', 'price', 'budget', 'category', 'business', 'wa', 'waAt', ...Object.keys(V8K)].filter(k => c.some(x => x.k === k));
  }
  // "Same number in" stands right after Status (or Phone) until someone drags it to another place
  { const po = colOrderGet(sc, srvAt) || [], saved = [po, one ? one.order || [] : (B(sc.bid) || {}).masterOrder || []].some(o => Array.isArray(o) && o.includes('rep')), i = c.findIndex(x => x.k === 'rep'); if (!saved && i >= 0) { const x = c.splice(i, 1)[0]; let at = c.findIndex(y => y.k === 'status'); if (at < 0) at = c.findIndex(y => y.k === 'phone' || (y.def && /phone|mobile|whats ?app|^numbers?$/i.test(y.l))); c.splice(at < 0 ? c.length - 1 : at + 1, 0, x); } }
  { const hc = (UI.grid[sk(sc)] || {}).hc; if (hc && hc.length) c = c.filter(x => !hc.includes(x.k)); }
  if (one && one.myCols && one.myCols.hide.length) c = c.filter(x => !one.myCols.hide.includes(x.k));
  // master sheet: a column the admin hid for this person on EVERY sheet in view is not shown at all (not just blank cells)
  if (!one && shs.length) { const hidAll = k => shs.every(s2 => s2.myCols && s2.myCols.hide.includes(k)); const hidName = n => { const has = shs.filter(s2 => s2.columns.some(x => x.name.trim().toLowerCase() === n)); return has.length && has.every(s2 => { const cc = s2.columns.find(x => x.name.trim().toLowerCase() === n); return s2.myCols && s2.myCols.hide.includes('d:' + cc.id); }); };
    c = c.filter(x => !(x.built && hidAll(x.k)) && !(x.k.startsWith('x:') && hidName(x.k.slice(2)))); }
  if (one && one.colPerm) c.forEach(x => { const p = one.colPerm[x.k]; if (p && p.lock) x.lock = true; if (p && p.req) x.req = true; });
  let n = 0; c.forEach(x => { if (x.k !== 'color' && x.k !== 'act') x.letter = colLetter(n++); });
  return c;
}
const colLetter = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function colDef(r, col) { if (col.k.startsWith('d:')) return col.def; const n = col.k.slice(2), sh = SH(r.sheetId) || {}, d = (sh.columns || []).find(x => x.name.trim().toLowerCase() === n); return d && col.unm && mLinked(sh, d.id) ? undefined : d; }
// columns of the sheets that are not linked to a master column but hold data for the rows on screen (second comment columns and so on):
// the master sheet shows them too, so nothing written about a lead is missing there. Admins get the comment columns; team members get all.
const mLinked = (sh, id) => !!(((sh.master || {}).map || {})[id]);
const IS_NOTE = n => /comment|remark|note|update|feedback|response/i.test(n) || /^\s*\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\s*$/.test(n);
function masterExtra(sc, shs) {
  const key = [sc.bid, sc.cat, S.rows.length, S.sheets.length, S.me.id].join('|'), M = UI.mxt; if (M && M.key === key && M.rows === S.rows && Date.now() - M.at < 4000) return M.cols;
  const ids = new Map(); shs.forEach(s => { const l = s.columns.filter(x => !mLinked(s, x.id) && (IS_NOTE(x.name) || (S.me.role === 'staff' && !/assignee/i.test(x.name)))); if (l.length) ids.set(s.id, l); });
  const m = new Map(); S.rows.forEach(r => { const l = ids.get(r.sheetId); if (l) l.forEach(x => { const n = x.name.trim().toLowerCase(), v = (r.data || {})[x.id]; if (!m.has(n) && v != null && String(v).trim() !== '') m.set(n, x); }); });
  const cols = [...m].map(([n, x]) => ({ k: 'x:' + n, l: x.name, w: IS_NOTE(x.name) ? 240 : 150, def: x, unm: true, note: IS_NOTE(x.name) })).sort((a, b) => b.note - a.note);
  UI.mxt = { key, rows: S.rows, at: Date.now(), cols }; return cols;
}
// the other rows of the business with the same phone number (only the number counts, never the name); the first lead comes first
function sameNo(r) {
  let M = UI.sno; if (!M || M.rows !== S.rows || M.n !== S.rows.length || M.st !== S.sheets || Date.now() - M.at > 1500) { const m = new Map(), ok = new Map(S.sheets.map(x => [x.id, inMasterSh(x)])); S.rows.forEach(x => { const d = digits(x.phone); if (d.length < 7 || !ok.get(x.sheetId)) return; const k = x.businessId + '|' + d, g = m.get(k); if (g) g.push(x); else m.set(k, [x]); }); M = UI.sno = { rows: S.rows, n: S.rows.length, st: S.sheets, at: Date.now(), m }; }
  const g = M.m.get(r.businessId + '|' + digits(r.phone)); if (!g || g.length < 2 || !g.includes(r)) return [];
  return g.filter(x => x !== r).sort((a, b) => (b.id === r.dupOf) - (a.id === r.dupOf) || (a.status === 'Repeated') - (b.status === 'Repeated') || (leadDate(a) || 0) - (leadDate(b) || 0));
}
const sameTx = x => `${(SH(x.sheetId) || {}).name || ''} · ${x.name || 'no name'} · ${fDs(leadDate(x))} · ${x.status || 'New'}`;
const sameText = r => { const L = sameNo(r); return L.length ? L.map(sameTx).join(' | ') : r.status === 'Repeated' && r.dupOf && !RW(r.dupOf) ? 'Another lead (not yours)' : ''; };
// a search for a phone number: 9963634738, 99636 34738, +91 99636-34738 and 099636 34738 all find the same lead
const telHit = (q, ...vals) => { if (!/^[+\d\s().-]+$/.test(q)) return false; let d = q.replace(/\D/g, ''); if (d.length > 10) d = d.slice(-10); return d.length >= 4 && vals.some(x => { const t = String(x ?? ''); return !/[a-z]/i.test(t) && t.replace(/\D/g, '').length >= 7 && t.replace(/\D/g, '').includes(d); }); };
function sval(r, k, col) {
  if (k === 'rep') return sameText(r);
  if (k.startsWith('m:')) return (r.m || {})[k.slice(2)] ?? '';
  if (k === 'wa') return r.wa ? r.wa.msg : ''; if (k === 'waAt') return r.wa ? r.wa.at : null; if (k === 'edited') return editInfo(r).eAt; if (k === 'asg') return r.asg ? r.asg.at : null;
  if (V8K[k]) return v8val(r, k, false);
  if (k === 'owner') return uname(r.owner); if (k === 'sheet') return (SH(r.sheetId) || {}).name; if (k === 'category') return (SH(r.sheetId) || {}).category; if (k === 'business') return (B(r.businessId) || {}).name;
  if (k.startsWith('d:') || k.startsWith('x:')) { const d = col && colDef(r, col); return d ? (r.data || {})[d.id] : ''; }
  return r[k];
}
const SRCG = [['', 'All'], ['wa', 'WhatsApp'], ['ig', 'Instagram'], ['meta', 'Facebook / Meta'], ['web', 'Website & forms'], ['sheet', 'Excel / sheets'], ['manual', 'Added by hand']];
function srcGroup(r) { const s = String(r.source || '').toLowerCase(); if (s.includes('whatsapp')) return 'wa'; if (/instagram|\big\b|insta/.test(s)) return 'ig'; if (/meta|facebook|instagram|\bfb\b|\big\b/.test(s)) return 'meta'; if (/website|form|web|landing/.test(s)) return 'web'; if (!s || s === 'manual') return 'manual'; return 'sheet'; }
function dateRange(g) {
  const t = sod(Date.now());
  if (g.dr === 'today') return [t, t + DAY]; if (g.dr === 'yday') return [t - DAY, t];
  if (g.dr === '7') return [t - 6 * DAY, t + DAY]; if (g.dr === '30') return [t - 29 * DAY, t + DAY];
  if (g.dr === 'custom' && (g.df || g.dt)) return [g.df ? pD(g.df) : 0, g.dt ? pD(g.dt) + DAY : 9e15];
  return null;
}
// g.wt: the WhatsApp sheet, where a day also includes people who chatted on it, not only new leads
const inDays = (r, d, wt) => (r.added >= d[0] && r.added < d[1]) || !!(wt && r.wa && r.wa.at >= d[0] && r.wa.at < d[1]);
function gfilter(sc) {
  const g = gs(sk(sc)), q = g.q.trim().toLowerCase();
  const dr = dateRange(g);
  let rows = scopeRows(sc).filter(r => (!dr || inDays(r, dr, g.wt)) && (!g.st || r.status === g.st) && (!g.pr || r.priority === g.pr) && (!g.col || r.color === g.col) && (!g.src || r.source === g.src) && (!g.sg || srcGroup(r) === g.sg) && (!g.shf || r.sheetId === g.shf) && (!sc.fu || fuMatch(r, g.fw || 'all')) && (g.ow === '' || (g.ow === '-' ? !r.owner : r.owner === g.ow)) && (!g.vw || vwMatch(r, g.vw)));
  if (q) rows = rows.filter(r => [r.name, r.phone, r.email, r.notes, r.source, r.status, uname(r.owner), ...Object.values(r.data || {})].join(' ').toLowerCase().includes(q) || telHit(q, r.phone, ...Object.values(r.data || {})));
  const cols = gcols(sc), col = cols.find(c => c.k === g.sort);
  // “Lead date”: the real date of the lead (the Date column), not the day it was imported; same day → newest entry
  if (g.sort === 'added') { const kd = new Map(rows.map(r => [r, sod(leadDate(r) || 0)])); rows.sort((a, b) => ((kd.get(a) - kd.get(b)) || ((a.added || 0) - (b.added || 0))) * g.dir); }
  else rows.sort((a, b) => { const x = sval(a, g.sort, col) ?? (g.sort === 'pos' ? a.added : null), y = sval(b, g.sort, col) ?? (g.sort === 'pos' ? b.added : null); if (x == null || x === '') return 1; if (y == null || y === '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * g.dir; });
  const xfs = Object.keys(g).filter(x => x.startsWith('xf:') && Array.isArray(g[x]));
  if (xfs.length) rows = rows.filter(r => xfs.every(x => { const c = cols.find(y => y.k === x.slice(3)); if (!c) return true; const vs = xfVals(r, c); return vs.some(v => g[x].includes(v)); }));
  const cfs = Object.keys(g).filter(x => x.startsWith('cf:') && g[x]);
  if (cfs.length) rows = rows.filter(r => cfs.every(x => { const c = cols.find(y => y.k === x.slice(3)); if (!c) return true; const val = rawVal(r, c), w = g[x]; const d = colDef(r, c); if (d && d.type === 'check') return w === '1' ? !!val : !val; const sv = String(val ?? '').trim(); return w === '-' ? !sv : (d && d.type === 'multi' ? sv.split(',').map(x => x.trim()).includes(w) : sv === w); }));
  UI.dups = {};
  if (sc.sid === 'master' && g.merge) {
    const seen = new Map(), out = [];
    for (const r of rows) { const keyP = digits(r.phone), keyE = String(r.email || '').toLowerCase(); const k1 = keyP ? 'p' + keyP : keyE ? 'e' + keyE : ''; if (k1 && seen.has(k1)) { const f = seen.get(k1); (UI.dups[f.id] = UI.dups[f.id] || []).push(r); continue; } if (k1) seen.set(k1, r); out.push(r); }
    rows = out;
  }
  return rows;
}
function rngRowIds() { const R = UI.rng; if (!R) return []; return UI.vrows.slice(R.r1, R.r2 + 1); }
function cvKey(r, c) { if (c.k.startsWith('d:') || c.k.startsWith('x:')) { const d = colDef(r, c); return d ? r.id + '|d:' + d.id : null; } return r.id + '|' + c.k; }
function cvOf(r, c) { const sh = SH(r.sheetId), k = cvKey(r, c); return sh && sh.cellv && k ? sh.cellv[k] || null : null; }
function cvOpts(v) { return v.type === 'yesno' ? ['Yes', 'No'] : (v.options || []); }
function cfFilters(sc, cols, sel) {
  const rows = scopeRows(sc);
  return cols.filter(c => (c.k.startsWith('d:') || c.k.startsWith('x:')) && cellType(c) !== 'ro').map(c => {
    const d = rows.map(r => colDef(r, c)).find(Boolean); if (!d || !['select', 'multi', 'yesno', 'check'].includes(d.type)) return '';
    if (d.type === 'check') return sel('cf:' + c.k, [['1', c.l + ': ticked'], ['0', c.l + ': not ticked']], c.l);
    const base = d.type === 'yesno' ? ['Yes', 'No'] : (d.options || []);
    const vals = [...new Set([...base, ...rows.flatMap(r => d.type === 'multi' ? String(rawVal(r, c) ?? '').split(',') : [String(rawVal(r, c) ?? '')]).map(x => x.trim()).filter(Boolean)])];
    return sel('cf:' + c.k, [...vals.map(x => [x, c.l + ': ' + x]), ['-', c.l + ': (empty)']], c.l);
  }).join('');
}
function grid(sc) {
  const k = sk(sc); UI.scopes[k] = sc; const g = gs(k), cols = gcols(sc), rows = gfilter(sc);
  UI.cols = {}; cols.forEach(c => { UI.cols[c.k] = c; }); UI.curScope = k; UI.dcols = cols.filter(c => c.letter); UI.domIdx = UI.dcols.map(c => 1 + cols.indexOf(c));
  const lab = sc.bid ? labelsOf(sc.bid) : LABELS, single = sc.sid !== 'master', m = sc.bid ? canWork(sc.bid) : isSuper();
  const sel = (f, list, ph) => `<select class="sel sm" data-act="gf" data-g="${esc(k)}" data-v="${f}" aria-label="${ph}"><option value="">${ph}</option>${list.map(([x, l]) => `<option value="${esc(x)}" ${g[f] === x ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const allSel = rows.length && rows.slice(0, vOn() || UI.vSmall ? rows.length : g.limit).every(r => UI.sel.has(r.id));
  const canAdd = single && !isViewer() && sheetPerm(SH(sc.sid)) === 'edit';
  const tw = 46 + cols.reduce((a, c) => a + c.w, 0) + 0;
  // organised toolbar: search · filters · sort | add row · add column · import · export · view · more
  const fkeys = Object.keys(g).filter(x => ['dr', 'st', 'pr', 'src', 'ow', 'shf', 'col'].includes(x) || x.startsWith('cf:')).filter(x => g[x]);
  // columns that have a filter on (filter bar, Excel-style column filter, custom-column filter) are coloured
  const FK = new Set([...fkeys.map(x => ({ dr: 'added', st: 'status', pr: 'priority', src: 'source', ow: 'owner', shf: 'sheet', col: 'color' })[x] || (x.startsWith('cf:') ? x.slice(3) : '')), ...(g.sg ? ['source'] : []), ...Object.keys(g).filter(x => x.startsWith('xf:') && Array.isArray(g[x])).map(x => x.slice(3))].filter(Boolean)); UI.fcolKeys = FK;
  const fOpen = UI.fopen && UI.fopen[k] !== undefined ? UI.fopen[k] : fkeys.length > 0;
  const sortL = g.sort === 'added' ? 'Lead date' : (UI.cols[g.sort] || {}).l || (g.sort === 'pos' ? 'Sheet order' : g.sort);
  const canCol = single && m && !isViewer(), canImp = (single ? (m || (pperm('upload') && sheetPerm(SH(sc.sid)) === 'edit')) : m) && sc.bid;
  return `<div class="xltool"><input class="inp sm search" type="search" placeholder="Search name, phone, email…" data-act="gq" data-g="${esc(k)}" value="${esc(g.q)}" aria-label="Search this sheet">
   <button class="btn sm ${fOpen ? 'on2' : ''}" data-act="ftoggle" data-g="${esc(k)}" aria-expanded="${fOpen}">${ic('menu')}Filters${fkeys.length ? `<span class="cnt">${fkeys.length}</span>` : ''}</button>
   <button class="btn sm" data-act="sortmenu" data-g="${esc(k)}" title="Sort">⇅ ${esc(sortL || 'Sort')} ${g.dir > 0 ? '↑' : '↓'}</button>
   ${fkeys.length || g.q || g.vw === 'ids' ? `<button class="btn sm ghost" data-act="fclear" data-g="${esc(k)}">Clear</button>` : ''}
   <span class="sp"></span>
   ${!isViewer() ? `<button class="btn sm icon" data-act="ctxundo" title="Undo (Ctrl+Z)" aria-label="Undo">↶</button><button class="btn sm icon" data-act="ctxredo" title="Redo (Ctrl+Y)" aria-label="Redo">↷</button>` : ''}
   ${canAdd && pperm('add') ? `<button class="btn sm pri" data-act="addrow" data-id="${sc.sid}">${ic('plus')}Row</button>` : ''}${canCol ? `<button class="btn sm" data-act="quickcol" data-id="${sc.sid}">${ic('plus')}Column</button>` : ''}${!single && sc.bid && canManage(sc.bid) ? `<button class="btn sm" data-act="mcmanage" data-id="${sc.bid}" title="Your own extra master columns">${ic('plus')}Master column</button>` : ''}${(single ? (m || canAdd) : sc.bid && (m || S.me.role === 'staff')) && !isViewer() ? `<button class="btn sm icon" data-act="insmenu" title="Insert rows, columns, dropdowns" aria-label="Insert">⊕</button>` : ''}
   ${canImp ? `<button class="btn sm" data-act="import" data-id="${esc(sc.bid)}" ${single ? `data-v="${sc.sid}"` : ''}>${ic('up')}Import</button>` : ''}${pperm('export') ? `<button class="btn sm" data-act="export" data-g="${esc(k)}">${ic('down')}Export</button>` : ''}
   <button class="btn sm" data-act="viewmenu" data-g="${esc(k)}" aria-label="View settings">${ic('eye')}View ▾</button>
   <button class="btn sm" data-act="moreopts" title="Search all tools" aria-label="Search all tools">⌕ All tools</button></div>

  ${fOpen ? `<div class="xlfilt">${sel('dr', [['today', g.wt ? 'New or chatted today' : 'Added today'], ['yday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['custom', 'Custom dates…']], 'Any date')}${g.dr === 'custom' ? `<input type="date" class="inp sm" style="width:135px" data-act="gdate" data-g="${esc(k)}" data-v="df" value="${esc(g.df || '')}" aria-label="From"><input type="date" class="inp sm" style="width:135px" data-act="gdate" data-g="${esc(k)}" data-v="dt" value="${esc(g.dt || '')}" aria-label="To">` : ''}${sel('st', STATUSES.map(s => [s, s]), 'Status')}${sel('pr', PRIOS.map(s => [s, s]), 'Priority')}${sel('src', SOURCES.map(s => [s, s]), 'Source')}${m ? sel('ow', [['-', 'Unassigned'], ...(sc.bid ? assignable(sc.bid) : S.users).map(u => [u.id, u.name])], 'Assigned to') : ''}${!single && sc.bid ? sel('shf', sheetsOf(sc.bid).map(x => [x.id, 'Sheet: ' + x.name]), 'All sheets') : ''}${cfFilters(sc, cols, sel)}
   <div class="colors" role="group" aria-label="Colour label">${colorsOf(sc.bid).map(c => `<button class="${g.col === c ? 'on' : ''}" data-act="gcol" data-g="${esc(k)}" data-v="${c}" title="${esc(lab[c] || c)}" aria-label="Colour: ${esc(lab[c] || c)}"><i class="cd" style="--c:var(--c-${c})"></i><span>${esc(lab[c] || c)}</span></button>`).join('')}${sc.bid && canManage(sc.bid) ? `<button data-act="addcolor" data-id="${esc(sc.bid)}" title="Add more colours">＋</button><button data-act="editcolors" data-id="${esc(sc.bid)}" title="Rename or recolour these labels">✎</button>` : ''}</div>
   ${!single ? `<label class="sw small"><input type="checkbox" data-act="allcols" data-g="${esc(k)}" ${g.allCols ? 'checked' : ''}>All columns</label>` : ''}</div>` : ''}
  <div class="toolrow"><div class="ribbon" role="toolbar" aria-label="Tools">${RIBBON.map(([gname, icn], i) => `<button class="rbn" data-act="rbn" data-v="${i}" title="${esc(gname)}">${ic(icn)}<span>${esc(gname)}</span><i>▾</i></button>`).join('')}</div><div class="fbar"><div class="fmt">${[['fmtb', 'bold', 'Bold (Ctrl+B)'], ['fmti', 'italic', 'Italic (Ctrl+I)'], ['fmtu', 'und', 'Underline (Ctrl+U)'], ['fmta', 'alg', 'Align left / centre / right'], ['fmtc', 'txtc', 'Text colour'], ['fmtfill', 'fill', 'Row fill colour'], ['fmtclearall', 'clear', 'Clear all formatting (whole sheet)']].map(([a, i2, t2]) => `<button class="fb" data-act="${a}" title="${t2}" aria-label="${t2}">${ic(i2)}</button>`).join('')}</div><input class="namebox" id="nameBox" readonly value="" aria-label="Cell"><span class="fx">fx</span><input class="fxin" id="fx" placeholder="${byTouch() ? 'Tap a cell to edit it' : 'Select a cell — double-click or start typing to edit'}" aria-label="Cell value"></div><div class="pres" id="presBar">${presHtml(sc)}</div></div>
  <div class="sheetwrap ${UI.wrap ? 'wrapon' : ''} ${UI.frz ? 'frz' : ''}"><table class="gs" style="width:${tw}px"><colgroup><col style="width:46px">${cols.map(c => `<col data-k="${esc(c.k)}" style="width:${c.w}px">`).join('')}</colgroup>
   <thead><tr class="lt"><th class="corner" data-act="selallcells" title="Select all"></th>${cols.map(c => `<th class="${c.letter ? 'lc' : 'nol'}${FK.has(c.k) ? ' fcol' : ''}" ${c.letter ? `data-ci="${UI.dcols.indexOf(c)}" title="Click to select column · drag to move · right-click for options"` : ''}>${c.letter || ''}${c.k !== 'act' && c.k !== 'color' ? `<span class="rz" data-rk="${esc(c.k)}"></span>` : ''}</th>`).join('')}${single && m ? '<th></th>' : ''}</tr>
   <tr class="hd"><th class="rnh" data-act="selallrows" data-g="${esc(k)}" title="Select all rows" aria-label="Select all rows">${allSel ? '✓' : ''}</th>${cols.map(c => {
     if (c.k === 'act' || c.k === 'color') return '<th></th>';
     const ren = single && m && (c.built || c.def);
     return `<th class="hn${FK.has(c.k) ? ' fcol' : ''}" ${ren ? `data-ren="${esc(c.k)}" data-sid="${esc(sc.sid)}" title="Double-click to rename"` : ''}><span class="hl">${esc(c.l)}${c.req ? ' <span style="color:var(--red)" title="Required">*</span>' : ''}</span>${c.lock ? '<span class="lk" title="Locked by the business admin">🔒</span>' : ''}${g.sort === c.k ? `<span class="ar">${g.dir > 0 ? '↑' : '↓'}</span>` : ''}<button class="hm ${Array.isArray(g['xf:' + c.k]) ? 'flt' : ''}" data-act="colfilt" data-g="${esc(k)}" data-v="${esc(c.k)}" aria-label="Filter and column menu" title="Filter">▾</button></th>`;
   }).join('')}</tr></thead>
   <tbody id="tb-${esc(k)}">${gbody(sc, rows, cols)}</tbody></table></div>

  ${single && SH(sc.sid) && sheetPerm(SH(sc.sid)) === 'edit' && pperm('add') && !isViewer() ? `<div class="addrows">${(() => { const eb = rows.filter(isBlankRow).length; return eb ? `<span class="small" style="color:#b45309">${eb} empty row${eb > 1 ? 's' : ''}</span><button class="btn xs" data-act="delblank" data-id="${sc.sid}">Delete empty rows</button><span class="addsep"></span>` : ''; })()}<span class="small muted">Add rows at the end</span><button class="btn xs" data-act="addn" data-v="1" data-id="${sc.sid}">＋ 1</button><button class="btn xs" data-act="addn" data-v="10" data-id="${sc.sid}">＋ 10</button><button class="btn xs" data-act="addn" data-v="100" data-id="${sc.sid}">＋ 100</button><input class="inp xs" id="addnN" type="number" min="1" max="1000" placeholder="How many" aria-label="How many rows"><button class="btn xs" data-act="addn" data-v="custom" data-id="${sc.sid}">Add</button>${m ? `<span class="addsep"></span><span class="small muted">Add columns at the end</span><button class="btn xs" data-act="addcn" data-v="1" data-id="${sc.sid}">＋ 1</button><button class="btn xs" data-act="addcn" data-v="5" data-id="${sc.sid}">＋ 5</button><button class="btn xs" data-act="addcn" data-v="10" data-id="${sc.sid}">＋ 10</button><input class="inp xs" id="addcN" type="number" min="1" max="50" placeholder="How many" aria-label="How many columns"><button class="btn xs" data-act="addcn" data-v="custom" data-id="${sc.sid}">Add</button><button class="btn xs" data-act="quickcol" data-id="${sc.sid}" title="Add a named column with a type (dropdown, date…)">＋ Custom column…</button>` : ''}</div>` : ''}
  ${sc.sid === 'master' && !isViewer() && pperm('add') && !masterRO(sc.bid) ? (() => { const tabs = sheetsOf(sc.bid).filter(x => inMasterSh(x) && sheetPerm(x) === 'edit'); return `<div class="addrows"><span class="small muted">Add rows into</span><select class="sel xs" id="addnS" aria-label="Sheet tab for new rows">${tabs.map(x => `<option value="${x.id}" ${UI.addnS === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('') || '<option value="">No connected tab you can edit</option>'}</select>${tabs.length ? `<button class="btn xs" data-act="addn" data-v="1" data-id="master">＋ 1</button><button class="btn xs" data-act="addn" data-v="10" data-id="master">＋ 10</button><button class="btn xs" data-act="addn" data-v="100" data-id="master">＋ 100</button><input class="inp xs" id="addnN" type="number" min="1" max="1000" placeholder="How many" aria-label="How many rows"><button class="btn xs" data-act="addn" data-v="custom" data-id="master">Add</button>` : ''}${canManage(sc.bid) ? `<span class="addsep"></span><span class="small muted">Columns</span><button class="btn xs" data-act="mcadd" data-id="${sc.bid}">＋ Master column</button>` : ''}</div>`; })() : ''}
  ${UI.sel.size ? selPanel(sc) : ''}`;
}
/* ---------- virtual rows: only the rows in view (+ a small buffer) are in the page, so 100,000 rows scroll like 50 ---------- */
const VBUF = 10;
// sheets up to VSMALL rows are drawn whole: smoother scrolling than adding/removing rows while scrolling
const VSMALL = 6000;   // cells (rows x columns)
const vOn = () => !UI.wrap && !UI.vSmall;
function vMeasure() { const tr = document.querySelector('.gs tbody tr[data-rid]'); if (tr && tr.offsetHeight > 10 && !tr.style.height) UI.rh = tr.offsetHeight; return UI.rh || 27; }
function vOffsets(rows) { if (!rows.some(r => r.h)) return null; const rh = UI.rh || 27, off = new Float64Array(rows.length + 1); for (let i = 0; i < rows.length; i++) off[i + 1] = off[i] + (rows[i].h ? rows[i].h + 1 : rh); return off; }
const vTop = i => UI.voff ? UI.voff[i] : i * (UI.rh || 27);
function vAt(y) { const n = UI.vlist.length; if (!UI.voff) return Math.max(0, Math.min(n - 1, Math.floor(y / (UI.rh || 27)))); let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (UI.voff[m] <= y) lo = m; else hi = m - 1; } return lo; }
function vWindow() {
  const w = $('.sheetwrap'), n = UI.vlist.length; if (!w || !n) return [0, Math.min(n, 60)];
  const head = (w.querySelector('thead') || {}).offsetHeight || 54, y0 = Math.max(0, w.scrollTop), y1 = y0 + (w.clientHeight || 700);
  return [Math.max(0, vAt(Math.max(0, y0 - head)) - VBUF), Math.min(n, vAt(Math.max(0, y1 - head)) + 1 + VBUF)];
}
function vHtml(a, b) {
  const L = UI.vlist, cols = UI.vcols, span = cols.length + 1 + (UI.extra || 0), total = vTop(L.length);
  const pad = (h, c) => `<tr class="vpad ${c}" aria-hidden="true"><td colspan="${span}" style="height:${Math.max(0, h)}px"></td></tr>`;
  let h = pad(vTop(a), 'vt'); for (let i = a; i < b; i++) h += rowHtml(L[i], i, cols, UI.extra); return h + pad(total - vTop(b), 'vb');
}
const vRows = (a, b) => { let h = ''; for (let i = a; i < b; i++) h += rowHtml(UI.vlist[i], i, UI.vcols, UI.extra); return h; };
function vRender(force) {
  if (!vOn() || !UI.vlist || UI.editing) return false;
  const w0 = $('.sheetwrap'), st = w0 ? w0.scrollTop : 0, dir = st >= (UI.vlastTop || 0) ? 1 : -1; UI.vlastTop = st;
  const [a, b] = vWindow(); if (!force && UI.vwin && a >= UI.vwin[0] && b <= UI.vwin[1]) return false;
  const tb = document.getElementById('tb-' + UI.curScope); if (!tb) return false;
  const ahead = Math.max(VBUF, b - a); const a2 = Math.max(0, a - (dir < 0 ? ahead : VBUF)), b2 = Math.min(UI.vlist.length, b + (dir > 0 ? ahead : VBUF));
  const old = UI.vwin, vt = tb.querySelector('tr.vt'), vb = tb.querySelector('tr.vb');
  // small scroll: only add / remove the rows that came into or went out of view (much cheaper on slow laptops)
  if (!force && old && vt && vb && a2 < old[1] && b2 > old[0]) {
    let tr = vt.nextElementSibling; while (tr && tr !== vb && vIdx(tr.dataset.rid) < a2) { const n = tr.nextElementSibling; tr.remove(); tr = n; }
    tr = vb.previousElementSibling; while (tr && tr !== vt && vIdx(tr.dataset.rid) >= b2) { const p = tr.previousElementSibling; tr.remove(); tr = p; }
    if (a2 < old[0]) vt.insertAdjacentHTML('afterend', vRows(a2, Math.min(old[0], b2)));
    if (b2 > old[1]) vb.insertAdjacentHTML('beforebegin', vRows(Math.max(old[1], a2), b2));
    vt.firstElementChild.style.height = vTop(a2) + 'px'; vb.firstElementChild.style.height = Math.max(0, vTop(UI.vlist.length) - vTop(b2)) + 'px';
    UI.vwin = [a2, b2]; paint(); return true;
  }
  UI.vwin = [a2, b2]; tb.innerHTML = vHtml(a2, b2); paint(); return true;
}
// scroll the grid so row ri is visible, then draw it
function vEnsure(ri) {
  const w = $('.sheetwrap'); if (!w || !vOn() || !UI.vlist) return;
  const head = (w.querySelector('thead') || {}).offsetHeight || 54, y = vTop(ri), h = vTop(ri + 1) - y;
  if (y < w.scrollTop) w.scrollTop = y; else if (head + y + h > w.scrollTop + w.clientHeight) w.scrollTop = head + y + h - w.clientHeight;
  if (!UI.vwin || ri < UI.vwin[0] || ri >= UI.vwin[1]) vRender(true);
}
function gbody(sc, rows, cols) {
  const g = gs(sk(sc)), extra = UI.extra = sc.sid !== 'master' && (sc.bid ? canWork(sc.bid) : isSuper()) ? 1 : 0;
  UI.vpos = new Map(); UI.vlist = null; UI.vwin = null;
  if (!rows.length) { UI.vrows = []; } if (!rows.length) return `<tr><td colspan="${cols.length + 1 + extra}"><div class="empty">${scopeRows(sc).length ? 'No rows match these filters' : 'No records yet — add a row or upload a sheet'}</div></td></tr>`;
  UI.vSmall = rows.length * Math.max(1, cols.length) <= VSMALL;
  if (vOn()) {
    UI.vlist = rows; UI.vcols = cols; UI.vrows = rows.map(r => r.id); rows.forEach((r, i) => UI.vpos.set(r.id, i)); UI.voff = vOffsets(rows);
    const w = $('.sheetwrap'), keep = w ? w.scrollTop : 0, head = 54, vis = Math.ceil(((w && w.clientHeight) || innerHeight) / (UI.rh || 27));
    const a = Math.max(0, vAt(Math.max(0, keep - head)) - VBUF * 2), b = Math.min(rows.length, a + vis + VBUF * 4);
    UI.vwin = [a, b]; return vHtml(a, b);
  }
  UI.vlist = null; const shown = UI.vSmall ? rows : rows.slice(0, g.limit); UI.vrows = shown.map(r => r.id); shown.forEach((r, i) => UI.vpos.set(r.id, i));
  return shown.map((r, i) => rowHtml(r, i, cols, extra)).join('');
}
// colour of the whole row by its status; the admin chooses it (Settings → Row colours). A colour given to one row by hand wins.
const ST_COL = { New: '', Contacted: 'blue', Interested: 'orange', 'Meeting set': '#0D9488', Negotiation: 'yellow', Won: 'green', Lost: 'red', Junk: 'grey', Repeated: 'purple' };
const stColor = (b, st) => { const c = ((b || {}).stColors || {})[st]; return c !== undefined ? c : st === 'Repeated' && b && b.repColor === false ? '' : ST_COL[st] !== undefined ? ST_COL[st] : '#6366F1'; };   // only New is white; a status the admin added gets a colour too
const colCss = c => !c ? '' : c[0] === '#' ? `color-mix(in srgb,${esc(c)} 20%,var(--surface))` : `var(--t-${c})`;
const isFirst = r => r.status !== 'Repeated' && sameNo(r).some(x => x.status === 'Repeated');
// only the status decides the colour; stCell = colour only the Status cell instead of the whole row (Settings → Row colours by status)
const stCss = r => { if (r.repNew && r.status === 'Repeated') return '';   // just came in: white until somebody changes it
  const c = colCss(stColor(B(r.businessId), r.status || 'New')); return c ? `--rb:${c};` : ''; };
const stRow = r => (B(r.businessId) || {}).stCell === true ? '' : stCss(r);
const ST_PAL = [['', 'No colour'], ['grey', 'Grey'], ['red', 'Red'], ['orange', 'Orange'], ['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['purple', 'Purple']];
function stColBox(b) {
  const L = [...new Set([...(CFG(b.id).status || STATUSES), 'Repeated'])], n = {}; S.rows.forEach(r => { if (r.businessId === b.id) n[r.status || 'New'] = (n[r.status || 'New'] || 0) + 1; });
  return `<div class="stcs">${L.map(st => { const c = stColor(b, st), own = c && c[0] === '#'; return `<div class="stc" style="--rb:${colCss(c) || 'var(--surface)'}"><div class="smp"><b>${esc(st)}</b><small>${num(n[st] || 0)} lead${n[st] === 1 ? '' : 's'}</small></div><div class="sws" role="group" aria-label="Row colour for ${esc(st)}">${ST_PAL.map(([k, l]) => `<button class="sw2 ${c === k ? 'on' : ''} ${k ? '' : 'no'}" style="--c:${colCss(k) || 'var(--surface)'}" data-act="stcol" data-id="${b.id}" data-s="${esc(st)}" data-v="${k}" title="${l}" aria-label="${esc(st)}: ${l}" aria-pressed="${c === k}"></button>`).join('')}<label class="sw2 own ${own ? 'on' : ''}" title="Any other colour" ${own ? `style="--c:${esc(c)}"` : ''}><input type="color" data-stown="${esc(st)}" data-id="${b.id}" value="${own ? esc(c) : '#0d9488'}" aria-label="${esc(st)}: any other colour"></label></div></div>`; }).join('')}</div>`;
}
const stColSave = (bid, st, v2) => run(async () => { putBiz(await api('PUT', '/businesses/' + bid, { stColors: { [st]: v2 } })); const m = $('#stcM'); if (m) m.innerHTML = stColBox(B(bid)); (onSheetTab() ? softRender : render)(); });
function stColModal(bid) { modal('Row colours by status', `<p class="hint" style="margin-top:0">The whole row gets this colour in the master sheet and in every sheet, for the whole team. A colour you give to one row by hand stays on that row.</p><div id="stcM">${stColBox(B(bid))}</div>`, `<button class="btn" data-act="stcolreset" data-id="${bid}">Back to standard colours</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button>`, { wide: true, nofocus: true, nodraft: true }); }
function rowHtml(r, i, cols, extra) {
  return `<tr data-rid="${r.id}" class="${UI.sel.has(r.id) ? 'chk' : ''}${r.status === 'Repeated' && r.dupOf ? ' dupn' : isFirst(r) ? ' dupo' : ''}" style="${r.color ? `--rb:var(--t-${r.color});` : stRow(r)}${r.h ? `height:${r.h}px` : ''}"><td class="rn">${r.status === 'Repeated' && r.dupOf ? `<i class="dpt" title="${r.repNew ? 'Just came in, nobody changed it yet. ' : ''}Repeated: this number came before">New</i>` : isFirst(r) ? '<i class="dpt o" title="First lead: this number came again">Old</i>' : ''}<span class="rnum2" title="Click to select · drag to select more · Shift / Ctrl+click">${i + 1}</span><span class="rzr" title="Drag to change row height · double-click to reset"></span></td>${cols.map(c => cellHtml(r, c)).join('')}${extra ? '<td class="c" data-ro="1"></td>' : ''}</tr>`;
}
function cellType(c) {
  if (['status', 'priority', 'owner', 'source', 'sheet'].includes(c.k)) return 'select';
  if (c.k === 'followUp') return 'datetime'; if (c.k === 'closed') return 'date'; if (c.k === 'price' || c.k === 'budget') return 'number'; if (c.mcol && (c.mcol.type === 'number' || c.mcol.type === 'price')) return 'number'; if (c.mcol && c.mcol.type === 'select') return 'select';
  if (['added', 'business', 'category', 'act', 'color', 'wa', 'waAt', 'edited', 'asg', 'rep'].includes(c.k) || V8K[c.k]) return 'ro';
  if (c.k === 'notes') return 'long';
  if (c.def && c.def.type === 'multi') return 'multi';
  if (c.def) return ['select', 'yesno'].includes(c.def.type) ? 'select' : c.def.type === 'check' ? 'check' : c.def.type === 'number' ? 'number' : c.def.type === 'date' ? 'date' : 'long';
  return 'text';
}
function rawVal(r, c) {
  if (c.k === 'rep') return sameText(r);
  if (c.k.startsWith('m:')) return (r.m || {})[c.k.slice(2)] ?? '';
  if (V8K[c.k]) return v8val(r, c.k, false);
  if (c.k === 'wa') return r.wa ? r.wa.msg : ''; if (c.k === 'waAt') return r.wa ? r.wa.at : ''; if (c.k === 'edited') return editText(r); if (c.k === 'asg') return asgText(r);
  if (c.k.startsWith('d:') || c.k.startsWith('x:')) { const d = colDef(r, c); return d ? (r.data || {})[d.id] ?? '' : ''; }
  if (c.k === 'owner') return r.owner; if (c.k === 'sheet') return r.sheetId;
  return r[c.k] ?? '';
}
function shownVal(r, c) {
  if (c.k === 'rep') return sameText(r);
  const v = rawVal(r, c);
  if (V8K[c.k]) return String(v8val(r, c.k, true) ?? '');
  if (c.k === 'wa') return r.wa ? r.wa.msg : ''; if (c.k === 'waAt') return r.wa && r.wa.at ? fDT(r.wa.at) : ''; if (c.k === 'edited') return editText(r); if (c.k === 'asg') return asgText(r);
  if (c.k === 'owner') return uname(v); if (c.k === 'sheet') { const n = (SH(r.sheetId) || {}).name || ''; const d = (UI.dups || {})[r.id]; return d ? n + '  +' + d.map(x => (SH(x.sheetId) || {}).name).join(', ') : n; }
  if (c.k === 'category') return (SH(r.sheetId) || {}).category || ''; if (c.k === 'business') return (B(r.businessId) || {}).name || '';
  if (c.mcol && c.mcol.type === 'price') { const n = String(v ?? '').replace(/[^\d.-]/g, ''); return n !== '' && !isNaN(+n) ? money(+n, 'INR') : String(v ?? ''); }
  if (c.k === 'added' || c.k === 'followUp') return v ? fDT(v) : ''; if (c.k === 'closed') return v ? fD(v) : '';
  if (c.k === 'price' || c.k === 'budget') return v === '' || v == null ? '' : money(v, (B(r.businessId) || {}).currency);
  if (cellType(c) === 'date' && v && /^\d{4}-\d{2}-\d{2}$/.test(v)) return fD(pD(v));
  if (cellType(c) === 'check') return v ? 'Yes' : 'No';
  if ((c.k.startsWith('d:') || c.k.startsWith('x:')) && v) { const dt = fullDate(v); if (dt) return dt; }
  return String(v ?? '');
}
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
function fullDate(v) {
  const s = String(v).trim(); let m, d = null;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/))) d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  else if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; d = new Date(y, +m[2] - 1, +m[1]); if (d.getMonth() !== +m[2] - 1) d = null; }
  else if ((m = s.match(/^(\d{1,2})[\s-]([a-z]{3,4})[a-z]*[\s,-]+(\d{2}|\d{4})$/i)) && MON[m[2].toLowerCase()] != null) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; d = new Date(y, MON[m[2].toLowerCase()], +m[1]); }
  if (!d || isNaN(d)) return '';
  return (m && m[4]) ? fDT(d.getTime()) : fD(d.getTime());
}
const DDC = (r, c) => { const d = (c.k.startsWith('d:') || c.k.startsWith('x:')) ? colDef(r, c) : null; if (!d || !d.dd) return null; const L = ((B(r.businessId) || {}).dropdowns || []).find(x => x.id === d.dd); return L ? new Map(L.options.map(o => [o.label, o.color])) : null; };
// why a row is Repeated: always the phone number, never the name. o = the first lead with that number, if this person may see it
function repWhy(r) {
  if (r.status !== 'Repeated' || !r.dupOf) return null; const o = RW(r.dupOf), n = digits(r.phone);
  return { o, n, text: o ? `Same phone number ${n} as “${o.name || 'no name'}” in ${(SH(o.sheetId) || {}).name || 'another sheet'} (${o.status || 'New'})` : `Same phone number ${n} as another lead` };
}
// why this person cannot change this cell ('' = they can). Columns the CRM fills in by itself are not "locked", they are the same for everybody.
function lockWhy(r, c) {
  if (!r || !c || (canWork(r.businessId) && canEdit(r) && colEditable(r, c.k))) return ''; if (cellType(c) === 'ro' || ['rep', 'act', 'color', 'sheet'].includes(c.k)) return '';
  if (isViewer()) return 'Your login is view only.';
  if (onMaster() && mLevel(B(r.businessId) || {}, S.me.id) === 'view') return 'You can only view the master sheet. Open the lead’s own sheet to edit it.';
  if (!CAN(r.businessId, 'lead.edit')) return 'Editing leads is switched off for your login. Ask your admin.';
  if (!canEdit(r)) return r.owner && r.owner !== S.me.id ? 'This lead is given to ' + (uname(r.owner) || 'someone else') + '.' : 'This lead is not assigned to you.';
  if (colEditable(r, c.k)) return '';
  if (c.k === 'owner' || (c.k.startsWith('d:') && !canAsg(r.businessId) && (((SH(r.sheetId) || {}).master || {}).map || {})[c.k.slice(2)] === 'owner')) return 'Only the admin or a manager changes who the lead is given to.';
  if (['name', 'phone', 'email', 'source', 'added'].includes(c.k) && r[c.k] && updOnly(r.businessId)) return 'This is already filled in, and your login may only add to leads. Ask your admin to change it.';
  if (c.k === 'price') return 'Only people with the right to change deal values can edit this.';
  return 'Your admin locked this column for you.';
}
const lockAll = () => { const b = S && S.me && B(R && R.bid); return !!b && (isViewer() || (onMaster() && !canWork(b.id) && mLevel(b, S.me.id) === 'view') || (S.me.role === 'staff' && !CAN(b.id, 'lead.edit'))); };
const lockToast = td => { const tr = td.closest('tr[data-rid]'), w = tr && lockWhy(RW(tr.dataset.rid), UI.cols[td.dataset.k]); if (w) toast('You cannot edit this cell', w, 1); return !!w; };
/* phones and tablets: one tap on a cell opens a large box to type in */
let lastPT = ''; document.addEventListener('pointerdown', e => { lastPT = e.pointerType; }, true);
const byTouch = () => lastPT === 'touch' || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
const isTelCol = (r, c) => c.k === 'phone' || (c.k.startsWith('d:') && ((((SH(r.sheetId) || {}).master || {}).map || {})[c.k.slice(2)] === 'phone' || /phone|mobile|whats ?app|^numbers?$|contact (no|number)/i.test(String(c.l || '').trim())));
const telHref = v2 => { const d = String(v2 ?? '').replace(/\D/g, ''); return d.length < 7 ? '' : 'tel:+' + (d.length === 10 ? '91' + d : d.length === 11 && d[0] === '0' ? '91' + d.slice(1) : d); };
function touchEdit(td, why) {
  const r = RW(td.parentElement.dataset.rid), c = UI.cols[td.dataset.k]; if (!r || !c) return; const t = cellType(c), raw = rawVal(r, c); UI.tE = { rid: r.id, k: c.k };
  const f = t === 'datetime' ? `<input class="inp big" id="teV" type="datetime-local" value="${inDT(raw)}">` : t === 'date' ? `<input class="inp big" id="teV" type="date" value="${esc(c.k === 'closed' ? inD(raw) : raw)}">` : t === 'number' ? `<input class="inp big" id="teV" type="text" inputmode="decimal" value="${esc(raw ?? '')}">` : `<textarea class="inp big" id="teV" rows="${Math.min(9, Math.max(2, Math.ceil(String(raw ?? '').length / 34) + 1))}" ${/phone|number|mobile/i.test(c.l || '') && String(raw || '').length < 20 ? 'inputmode="tel"' : ''}>${esc(raw ?? '')}</textarea>`;
  const at = (d, hh) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(hh, 0, 0, 0); return x.getTime(); };
  const quick = t !== 'datetime' ? '' : `<div class="row" style="margin-top:10px;gap:8px">${[['In 1 hour', q15(Date.now() + 36e5)], ['Today 6 pm', at(0, 18)], ['Tomorrow 10 am', at(1, 10)], ['In 3 days', at(3, 10)], ['Next week', at(7, 10)]].filter(q => q[1] > Date.now()).map(([l, ms]) => `<button class="btn" data-act="tequick" data-v="${ms}">${l}</button>`).join('')}</div>`;
  const tel = isTelCol(r, c);
  modal(c.l || 'Edit', `<label class="f">${esc(r.name || rowPhone(r) || 'Lead')}${f}</label>${quick}${why ? `<p class="hint" style="color:var(--red)">${esc(why)}</p>` : ''}`, `<button class="btn" data-act="close">${why ? 'Close' : 'Cancel'}</button>${tel ? `<a class="btn telb" id="teCall">${API_.phone}Call</a>` : ''}${why ? '' : '<button class="btn pri" data-act="tesave">Save</button>'}`, { nofocus: true, nodraft: true });
  const el = $('#teV'), call = $('#teCall'); if (call) { const set = () => { const h = telHref(el.value); call.hidden = !h; if (h) call.href = h; }; set(); el.addEventListener('input', set); }
  if (why) { el.readOnly = true; return; } if (tel && raw) return;   // a number that is there: Call first, the keyboard opens when the number is tapped
  el.focus(); if (el.tagName === 'TEXTAREA') el.setSelectionRange(el.value.length, el.value.length);   // at once, so the phone opens its keyboard
}
function cellHtml(r, c) {
  const t = cellType(c), ed = canEdit(r) && t !== 'ro' && colEditable(r, c.k), ddc = DDC(r, c);
  const fm = (r.fmt || {})[c.k] || {};
  const xs = (c.k === 'status' && !r.color && (B(r.businessId) || {}).stCell === true ? stCss(r) : '') + (fm.bg ? `background:${fm.bg};` : '') + (fm.fg ? `color:${fm.fg};` : '');
  const base = `class="c t-${t}${c.k === 'name' || fm.b ? ' bold' : ''}${fm.i ? ' ital' : ''}${fm.u ? ' und' : ''}${fm.a ? ' al-' + fm.a : ''}${fm.c ? ' tc-' + fm.c : ''}${c.k === 'followUp' && r.followUp && r.followUp < Date.now() ? ' over' : ''}" data-k="${esc(c.k)}" data-c="${c.letter || ''}"${ed ? '' : ' data-ro="1"'}${!ed && lockWhy(r, c) ? ' data-lock="1"' : ''}${xs ? ` style="${xs}"` : ''}`;
  if (c.k === 'color') return `<td class="c cc" data-k="color" data-ro="1"><button class="cbtn" data-act="color" data-id="${r.id}" ${canEdit(r) && !isViewer() ? '' : 'disabled'} title="${esc(labelsOf(r.businessId)[r.color] || 'No colour')} — click to change"><i class="cd" ${r.color ? `style="--c:var(--c-${r.color})"` : ''}></i></button></td>`;
  if (c.k === 'sheet') { const s0 = SH(r.sheetId); return `<td ${base}>${s0 ? (canOpenSheet(s0) ? `<button class="shlink" data-act="rowsheet" data-id="${r.id}" title="Open this row in “${esc(s0.name)}”">${esc(s0.name)} <span aria-hidden="true">↗</span></button>` : `<span class="muted" title="You do not have access to this sheet">${esc(s0.name)}</span>`) : ''}</td>`; }
  if (c.k === 'rep') { const L = sameNo(r), tx = sameText(r); return `<td class="c t-ro" data-k="rep" data-c="${c.letter || ''}" data-ro="1"${tx ? ` title="${esc(tx.split(' | ').join('\n'))}"` : ''}><div class="repc">${L.slice(0, 1).map(x => canOpenSheet(SH(x.sheetId)) ? `<button class="shlink" data-act="rowsheet" data-id="${x.id}" title="${esc('Same number ' + digits(r.phone) + ': ' + sameTx(x))}. Click to open that row">${esc((SH(x.sheetId) || {}).name || '')} · ${esc(x.name || 'no name')} <span aria-hidden="true">↗</span></button>` : `<span class="muted">${esc((SH(x.sheetId) || {}).name || 'Another lead')}</span>`).join('') || (tx ? `<span class="muted">${esc(tx)}</span>` : '')}${L.length > 1 ? `<button class="repb" data-act="reprows" data-id="${r.id}" title="Show all ${L.length + 1} rows with this number">+${L.length - 1}</button>` : ''}</div></td>`; }
  if (c.k === 'asg') { const a = r.asg; return `<td class="c t-ro ced" data-k="asg" data-ro="1" title="${esc(asgText(r))}"><div class="ed1">${a && a.by ? `<b>${esc(byName(a.by))}</b> · ${esc(shortT(a.at))}` : a ? `<b>${esc(a.how)}</b> · ${esc(shortT(a.at))}` : '<span class="muted">—</span>'}</div><div class="ed2">${a && a.by ? esc(a.how) : ''}</div></td>`; }
  if (c.k === 'edited') { const e = editInfo(r); return `<td class="c t-ro ced" data-k="edited" data-ro="1" title="${esc(editText(r))}"><div class="ed1">${e.eBy ? `<b>${esc(e.eBy)}</b> · ${esc(shortT(e.eAt))}` : '<span class="muted">—</span>'}</div><div class="ed2">${e.cBy ? `first: ${esc(e.cBy)} · ${esc(shortT(e.cAt))}` : ''}</div></td>`; }
  if (c.k === 'act') { const ph = rowPhone(r); return `<td class="c ca" data-k="act" data-ro="1"><div class="acts"><button class="abtn wa ${ph ? '' : 'off'}" data-act="chat" data-id="${r.id}" title="${ph ? 'WhatsApp ' + esc(ph) : 'No phone number in this row'}" aria-label="WhatsApp">${icl('wa')}</button><button class="abtn" data-act="meet" data-id="${r.id}" title="Meeting / calendar" aria-label="Meeting">${icl('cal')}</button>${R.tab !== 'master' && inMasterSh(SH(r.sheetId)) && canMaster(r.businessId) ? `<button class="abtn" data-act="gomaster" data-id="${r.id}" title="Show this row in the master sheet" aria-label="Show in master sheet">M</button>` : ''}${R.tab === 'master' && canOpenSheet(SH(r.sheetId)) ? `<button class="abtn" data-act="rowsheet" data-id="${r.id}" title="Go to this row in “${esc(SH(r.sheetId).name)}”" aria-label="Go to this row in its sheet">S</button>` : ''}<button class="abtn op" data-act="open" data-id="${r.id}" title="Open record" aria-label="Open record">Open</button></div></td>`; }
  if ((c.k.startsWith('d:') || c.k.startsWith('x:')) && !colDef(r, c)) return `<td class="c" data-k="${esc(c.k)}" data-c="${c.letter || ''}" data-ro="1"><span class="muted">—</span></td>`;
  const v = shownVal(r, c), cvv = !['select', 'check', 'ro'].includes(t) && cvOf(r, c);
  if (cvv) { const ops = cvOpts(cvv), vs = cvv.type === 'multi' ? String(v || '').split(',').map(x => x.trim()).filter(Boolean) : (v ? [String(v)] : []);
    return `<td ${base.replace('class="c ', 'class="c cv ')}>${vs.map(x => `<span class="chip2 ${cvv.type === 'yesno' ? (x === 'Yes' ? 'yn-y' : x === 'No' ? 'yn-n' : '') : 'op' + (Math.max(0, ops.indexOf(x)) % 8)}">${esc(x)}${cvv.type !== 'multi' && ed ? '<i>▾</i>' : ''}</span>`).join(' ') || (ed ? '<span class="chip2 cvph">Choose ▾</span>' : '')}</td>`; }
  if (t === 'select') {
    if (!v && !ed) return `<td ${base}></td>`;
    const rw = c.k === 'status' ? repWhy(r) : null;
    const cd = c.mcol ? { type: 'select', options: c.mcol.options } : (c.k.startsWith('d:') || c.k.startsWith('x:')) ? colDef(r, c) : null, dt = cd && cd.type, oi = dt === 'select' ? (cd.options || []).indexOf(v) : -1;
    const cls = ddc && ddc.has(v) ? 'dd-' + ddc.get(v) : dt === 'yesno' ? (v === 'Yes' ? 'yn-y' : v === 'No' ? 'yn-n' : '') : TEMPC[v] && c.mcol && c.mcol.fx === 'temp' ? TEMPC[v] : oi >= 0 ? 'op' + (oi % 8) : c.k === 'status' ? 'st-' + esc(String(v).split(' ')[0]) : c.k === 'priority' ? 'pr-' + esc(v) : c.k === 'source' ? 'src ' + srcCls(v) : '';
    return `<td ${base}><span class="chip2 ${cls}">${esc(v || '—')}${ed ? '<i>▾</i>' : ''}</span>${rw ? `<button class="repb" data-act="reprows" data-id="${r.id}" title="${esc(rw.text)}. Click to see them together" aria-label="${esc(rw.text)}. Show them together">${rw.o ? '2×' : '='}</button>` : ''}</td>`;
  }
  if (t === 'multi') { const ops = (colDef(r, c) || {}).options || [], vs = String(v || '').split(',').map(x => x.trim()).filter(Boolean); return `<td ${base}>${vs.map(x => `<span class="chip2 ${ddc && ddc.has(x) ? 'dd-' + ddc.get(x) : 'op' + (Math.max(0, ops.indexOf(x)) % 8)}">${esc(x)}</span>`).join(' ')}${ed ? '<span class="chip2 madd">＋</span>' : ''}</td>`; }
  if (t === 'check') return `<td ${base}><input type="checkbox" class="cb" data-act="chk" data-id="${r.id}" data-k="${esc(c.k)}" ${rawVal(r, c) ? 'checked' : ''} ${ed ? '' : 'disabled'} aria-label="${esc(c.l)}"></td>`;
  return `<td ${base}><div class="cx">${esc(v)}</div></td>`;
}
function bulkBar(sc) {
  const n = UI.sel.size, bids = new Set(S.rows.filter(r => UI.sel.has(r.id)).map(r => r.businessId));
  const oneBiz = bids.size === 1 ? [...bids][0] : '', m = oneBiz ? canManage(oneBiz) : isSuper();
  return `<div class="bulk"><b>${n} selected</b>
   ${(oneBiz ? canAsg(oneBiz) : m) ? `<select class="sel" id="bkOw"><option value="">Assign to…</option><option value="-">Unassigned</option>${(oneBiz ? assignable(oneBiz) : S.users).map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select><button class="btn" data-act="bulk" data-v="assign">Assign</button>` : ''}
   <select class="sel" id="bkSt"><option value="">Set status…</option>${STATUSES.map(s => `<option>${s}</option>`).join('')}</select><button class="btn" data-act="bulk" data-v="status">Apply</button>
   <span class="bkfu">Follow-up <input class="inp" type="datetime-local" id="bkFu" style="height:30px;width:190px"><button class="btn" data-act="bulk" data-v="fu">Set</button><button class="btn" data-act="bulkfu" data-v="1">Tomorrow 10am</button>${oneBiz && !CAN(oneBiz, 'fu.delete') ? '' : '<button class="btn" data-act="bulkfu" data-v="0">Remove</button>'}</span>
   ${m && oneBiz ? `<select class="sel" id="bkSh"><option value="">Move to sheet…</option>${sheetsOf(oneBiz).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select><button class="btn" data-act="bulk" data-v="move">Move</button>` : ''}
   ${oneBiz ? bulkColors(oneBiz) : ''}
   <span class="sp"></span>${pperm('export') ? '<button class="btn" data-act="bulk" data-v="export">Export</button>' : ''}${m || pperm('delete') ? `<button class="btn danger" data-act="bulk" data-v="delete">Delete</button>` : ''}<button class="btn" data-act="bulk" data-v="clear">Clear</button></div>`;
}
function refreshBody(k) {
  const sc = UI.scopes[k]; if (!sc) return; const rows = gfilter(sc), tb = document.getElementById('tb-' + k), cn = document.getElementById('cnt-' + k);
  if (vOn()) { const w = $('.sheetwrap'); if (w) w.scrollTop = 0; }
  if (tb) tb.innerHTML = gbody(sc, rows, gcols(sc)); if (cn) cn.innerHTML = rowsInfo(sc);
  // a cell clicked while the search was still finishing stays selected
  const cur = UI.cur, keep = cur && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  UI.cur = null; UI.anchor = null; UI.rng = null; setFx(null);
  if (keep) { const ri = vIdx(cur.rid), ci = UI.dcols.findIndex(c => c.k === cur.k); if (ri >= 0 && ci >= 0) selRange(ri, ci, ri, ci); }
}
/* ---------- spreadsheet interaction: select, edit, keyboard, resize ---------- */
function setFx(td) {
  const nb = $('#nameBox'), fx = $('#fx'); if (!nb || !fx) return;
  if (!td) { nb.value = ''; fx.value = ''; fx.readOnly = true; return; }
  const r = RW(td.parentElement.dataset.rid), c = UI.cols[td.dataset.k];
  const rn = td.parentElement.querySelector('.rn span');
  nb.value = (td.dataset.c || '') + (rn ? rn.textContent : '');
  const t = c ? cellType(c) : 'ro';
  fx.value = r && c ? (['text', 'long', 'number'].includes(t) ? String(rawVal(r, c) ?? '') : shownVal(r, c)) : '';
  fx.readOnly = !!td.dataset.ro || !['text', 'long', 'number'].includes(t);
}
const vIdx = id => { const i = UI.vpos && UI.vpos.get(id); return i == null ? UI.vrows.indexOf(id) : i; };
function cellPos(td) { return { ri: vIdx(td.parentElement.dataset.rid), ci: UI.dcols.findIndex(c => c.k === td.dataset.k) }; }
function tdAt(ri, ci) { const id = UI.vrows[ri], c = UI.dcols[ci]; if (!id || !c) return null; const tr = document.querySelector(`.gs tr[data-rid="${CSS.escape(id)}"]`); return tr ? tr.children[UI.domIdx[ci]] : null; }
function normR(a, b) { return { r1: Math.min(a.ri, b.ri), r2: Math.max(a.ri, b.ri), c1: Math.min(a.ci, b.ci), c2: Math.max(a.ci, b.ci) }; }
function paint() {
  $$('.gs .insel,.gs .cur,.gs .lsel,.gs .rsel').forEach(x => x.classList.remove('insel', 'cur', 'lsel', 'rsel'));
  $$('.gs .fh').forEach(x => x.remove());
  if (!UI.anchor) return;
  const R = UI.rng || normR(UI.anchor, UI.anchor), many = R.r1 !== R.r2 || R.c1 !== R.c2;
  // only the rows that are actually drawn are painted (fast even when 100,000 rows are selected)
  if (many) for (const tr of $$('.gs tbody tr[data-rid]')) { const ri = vIdx(tr.dataset.rid); if (ri < R.r1 || ri > R.r2) continue; tr.querySelector('.rn').classList.add('rsel'); for (let ci = R.c1; ci <= R.c2; ci++) { const td = tr.children[UI.domIdx[ci]]; if (td) td.classList.add('insel'); } }
  for (let ci = R.c1; ci <= R.c2; ci++) { const th = document.querySelector(`.gs tr.lt th[data-ci="${ci}"]`); if (th) th.classList.add('lsel'); }
  const td = tdAt(UI.anchor.ri, UI.anchor.ci);
  if (td) { td.classList.add('cur'); if (!td.dataset.ro) td.insertAdjacentHTML('beforeend', '<span class="fh" title="Drag down to fill"></span>'); UI.cur = { rid: UI.vrows[UI.anchor.ri], k: UI.dcols[UI.anchor.ci].k }; setFx(td); }
  const nb = $('#nameBox'); if (nb && many) nb.value = UI.dcols[R.c1].letter + (R.r1 + 1) + ':' + UI.dcols[R.c2].letter + (R.r2 + 1);
}
function selCell(td, quiet, extend) {
  if (!td || !td.dataset.k || td.dataset.k === 'act' || td.dataset.k === 'color') return;
  const p = cellPos(td); if (p.ri < 0 || p.ci < 0) return;
  if (extend && UI.anchor) { UI.focus = p; UI.rng = normR(UI.anchor, p); }
  else { UI.anchor = p; UI.focus = p; UI.rng = normR(p, p); }
  paint(); if (!quiet) td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function selRange(r1, c1, r2, c2) { UI.anchor = { ri: r1, ci: c1 }; UI.focus = { ri: r2, ci: c2 }; UI.rng = normR(UI.anchor, UI.focus); paint(); }
function curTd() { return UI.anchor ? tdAt(UI.anchor.ri, UI.anchor.ci) : null; }
function moveSel(dr, dc, extend) {
  if (!UI.anchor) return;
  const base = extend ? UI.focus : UI.anchor, n = { ri: Math.max(0, Math.min(UI.vrows.length - 1, base.ri + dr)), ci: Math.max(0, Math.min(UI.dcols.length - 1, base.ci + dc)) };
  vEnsure(n.ri);
  if (extend) { UI.focus = n; UI.rng = normR(UI.anchor, n); paint(); } else { UI.anchor = n; UI.focus = n; UI.rng = normR(n, n); paint(); }
  const td = tdAt(n.ri, n.ci); if (td) td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function editorOpts(r, c) {
  if (c.k === 'status') return STATUSES.map(x => [x, x]); if (c.k === 'priority') return PRIOS.map(x => [x, x]);
  if (c.k === 'source') return [...[...new Set([...srcOf(r.businessId), r.source])].filter(Boolean).map(x => [x, x]), ...(canWork(r.businessId) ? [['__newsrc', '+ Add new source…']] : [])];
  if (c.k === 'owner') return [['', 'Unassigned'], ...assignable(r.businessId).map(u => [u.id, u.name + (S.me && u.id === S.me.id ? ' (you)' : '') + ' · ' + roleL(u.role)]), ...(canManage(r.businessId) ? [['__newpoc', '+ Add new POC…'], ['__editpoc', '✎ Edit POCs (Team & access)…']] : [])];
  if (c.k === 'sheet') return sheetsOf(r.businessId).map(x => [x.id, x.name]);
  if (c.mcol) { const v0 = String(rawVal(r, c) || ''); return [['', ''], ...[...new Set([...(c.mcol.options || []), ...(v0 ? [v0] : [])])].map(x => [x, x]), ...(c.mcol.fx !== 'temp' && (canWork(r.businessId) || masterEd(r.businessId)) ? [['__newm', '+ Add new…']] : [])]; }
  const d = colDef(r, c); const v = String(rawVal(r, c) || ''); let base = d.type === 'yesno' ? ['Yes', 'No'] : (d.options || []);
  if (d.dep && d.dep.col) { const pv = String((r.data || {})[d.dep.col] ?? ''), allow = d.dep.map[pv]; if (allow && allow.length) base = base.filter(x => allow.includes(x)); }
  return [['', ''], ...[...new Set([...base, ...(v ? [v] : [])])].map(x => [x, x]), ...(d.type === 'select' && (canManage(r.businessId) || canWork(r.businessId)) ? [['__new', '+ Add new option…']] : [])];
}
// dropdown picker: a small card in the middle of the screen with a search box (instead of a long browser list)
function ddCard(td, r, c) {
  // several cells selected and this one is among them: the pick goes to all of them (every row, every dropdown column)
  const p0 = cellPos(td), R0 = UI.rng, inR = R0 && p0.ri >= R0.r1 && p0.ri <= R0.r2 && p0.ci >= R0.c1 && p0.ci <= R0.c2 && (R0.r1 !== R0.r2 || R0.c1 !== R0.c2);
  const multi = inR ? rangeCells().filter(x => cellType(x.c) === cellType(c) && canEdit(x.r)) : null;
  if (!multi || multi.length < 2) selCell(td, true); ddClose();
  const raw = String(rawVal(r, c) ?? ''), opts = editorOpts(r, c), lab = c.l || (c.mcol && c.mcol.name) || '';
  const ov = document.createElement('div'); ov.className = 'ddov'; ov.innerHTML = `<div class="ddcard" role="dialog"><div class="ddh"><b>${esc(lab)}</b><span class="muted small">${multi && multi.length > 1 ? `Set for ${multi.length} selected cells` : esc(r.name || '')}</span><button class="btn icon ghost sm" data-dd="x" aria-label="Close">×</button></div>
   <input class="inp ddq" placeholder="Search…"><div class="ddl"></div></div>`;
  document.body.appendChild(ov); UI.dd = { td, rid: r.id, k: c.k, multi: multi && multi.length > 1 ? multi : null };
  const L = ov.querySelector('.ddl'), q = ov.querySelector('.ddq');
  const draw = () => { const f = q.value.trim().toLowerCase(); const vis = opts.filter(([x, l]) => !f || String(l).toLowerCase().includes(f) || String(x).startsWith('__'));
    L.innerHTML = vis.map(([x, l], i) => `<button class="ddo ${String(x) === raw ? 'on' : ''} ${String(x).startsWith('__') ? 'add' : ''}" data-dv="${esc(x)}">${x === '' ? '<span class="muted">— Clear —</span>' : String(x).startsWith('__') ? esc(l) : `<span class="chip2 op${i % 8}">${esc(l)}</span>`}${String(x) === raw && x !== '' ? '<span class="sp"></span>✓' : ''}</button>`).join('') || '<div class="muted small" style="padding:8px">No match</div>'; };
  draw(); q.addEventListener('input', draw); setTimeout(() => q.focus(), 0);
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); ddClose(); } if (e.key === 'Enter') { e.preventDefault(); const b = L.querySelector('.ddo:not(.add)') || L.querySelector('.ddo'); if (b) ddPick(b.dataset.dv); } });
  ov.addEventListener('click', e => { const o = e.target.closest('.ddo'); if (o) return ddPick(o.dataset.dv); if (e.target === ov || e.target.closest('[data-dd="x"]')) ddClose(); });
}
function ddClose() { const o = $('.ddov'); if (o) o.remove(); UI.dd = null; }
function ddPick(val) {
  const D = UI.dd; ddClose(); if (!D) return;
  if (D.multi && !String(val).startsWith('__')) { const ch = D.multi.filter(({ r, c }) => val === '' || editorOpts(r, c).some(([x]) => String(x) === String(val))).map(({ r, c }) => ({ r, c, val }));
    applyChanges(ch, 'set ' + ch.length + ' cells').then(n => { n && toast(`Set ${n} cell${n > 1 ? 's' : ''} to ${val === '' ? 'empty' : val}`, 'Ctrl+Z to undo'); }); return; }
  const td = D.td; if (!td || !td.isConnected) return;
  td.classList.add('editing'); UI.editing = { td, rid: D.rid, k: D.k, html: td.innerHTML };
  td.innerHTML = `<select class="ed"><option value="${esc(val)}" selected></option></select>`; commitEdit(false);
}
function startEdit(td, init) {
  if (UI.editing && !UI.editing.td.isConnected) UI.editing = null;   // that cell is gone (the sheet was drawn again): never block editing
  if (!td || td.dataset.ro || UI.editing) return;
  if (td.dataset.k === 'owner' && !canAsg((RW(td.parentElement.dataset.rid) || {}).businessId)) return toast('You do not have permission to assign leads');
  const r = RW(td.parentElement.dataset.rid), c = UI.cols[td.dataset.k]; if (!r || !c) return;
  const t = cellType(c), raw = rawVal(r, c);
  if (t === 'multi') return multiPick(td, r, c);
  const cvv = !['select', 'check', 'ro'].includes(t) && cvOf(r, c);
  if (cvv && cvv.type === 'multi') return multiPick(td, r, c, cvv);
  if (cvv) { selCell(td, true); td.classList.add('editing'); UI.editing = { td, rid: r.id, k: c.k, html: td.innerHTML }; td.innerHTML = `<select class="ed">${[['', ''], ...[...new Set([...cvOpts(cvv), ...(raw ? [String(raw)] : [])])].map(x => [x, x]), ...(cvv.type !== 'yesno' && canManage(r.businessId) ? [['__cvnew', '+ Add new option…'], ['__cvedit', '✎ Edit / rename options…']] : [])].map(([x, l]) => `<option value="${esc(x)}" ${String(x) === String(raw ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; const el = td.querySelector('.ed'); el.focus(); try { el.showPicker && el.showPicker(); } catch (e) {} return; }
  if (t === 'select') return ddCard(td, r, c);
  selCell(td, true); td.classList.add('editing');
  UI.editing = { td, rid: r.id, k: c.k, html: td.innerHTML };
  let h;
  if (t === 'select') h = `<select class="ed">${editorOpts(r, c).map(([x, l]) => `<option value="${esc(x)}" ${String(x) === String(raw ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (t === 'datetime') h = `<input class="ed" type="datetime-local" value="${inDT(raw)}">`;
  if (t === 'datetime') {   // quick follow-up picks under the cell: one click sets the date & time and saves
    const at = (d, hh) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(hh, 0, 0, 0); return x.getTime(); };
    const Q = [['In 1 hour', q15(Date.now() + 36e5)], ['Today 6 pm', at(0, 18)], ['Tomorrow 10 am', at(1, 10)], ['Tomorrow 4 pm', at(1, 16)], ['In 3 days', at(3, 10)], ['Next week', at(7, 10)]].filter(q => q[1] > Date.now());
    h += `<div class="fuq">${Q.map(([l, ms]) => `<button type="button" data-ms="${ms}">${l}</button>`).join('')}${raw && (c.k !== 'followUp' || CAN(r.businessId, 'fu.delete')) ? '<button type="button" data-ms="" class="x">Clear</button>' : ''}</div>`;
  }
  else if (t === 'date') h = `<input class="ed" type="date" value="${esc(c.k === 'closed' ? inD(raw) : raw)}">`;
  else if (t === 'number') h = `<input class="ed num" type="text" inputmode="decimal" value="${esc(init != null ? init : raw ?? '')}">`;
  else h = `<textarea class="ed" rows="1">${esc(init != null ? init : raw ?? '')}</textarea>`;
  td.innerHTML = h;
  const el = td.querySelector('.ed'); el.focus();
  td.querySelectorAll('.fuq button').forEach(btn => btn.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); el.value = btn.dataset.ms ? inDT(+btn.dataset.ms) : ''; commitEdit(); }));
  if (el.tagName === 'TEXTAREA') { const fit = () => { el.style.height = 'auto'; el.style.height = Math.max(td.clientHeight - 2, el.scrollHeight) + 'px'; }; fit(); el.addEventListener('input', fit); const n = el.value.length; el.setSelectionRange(n, n); }
  else if (el.type === 'text') el.setSelectionRange(el.value.length, el.value.length);   // the cursor goes after the first typed digit (4321 was saved as 3214)
  if (el.tagName === 'SELECT') { try { el.showPicker && el.showPicker(); } catch (e) {} }
}
// add a category / product (any dropdown master column option) with its keywords; used from a cell and from the manage screen
function mOptModal(bid, colId, rid) {
  const c = mcolsOf(bid).find(x => x.id === colId); if (!c) return; UI.mopt = { bid, colId, rid };
  modal(`Add to “${c.name}”`, `<div class="form"><label class="f full">Name<input class="inp" id="moN" placeholder="${c.fx === 'product' ? 'e.g. Leather tote bag' : 'e.g. Website'}"></label><label class="f full">Keywords (comma separated)<input class="inp" id="moK" placeholder="e.g. website, landing page, wordpress"></label></div><p class="hint">When a row's name, notes or any cell has one of these words (or the name itself), “${esc(c.name)}” is filled in automatically if it is empty. Anyone can still change it.</p>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savemopt">Add</button>`);
}
// Categories & products: options + keywords of every dropdown master column, auto-detect on/off, new dropdown columns
function mOptsModal(bid) {
  UI.mo = { bid, cols: mcolsOf(bid).filter(c => c.type === 'select' && c.fx !== 'temp').map(c => ({ id: c.id, name: c.name, fx: c.fx, auto: c.auto !== false, ops: (c.options || []).map(o => ({ n: o, k: (c.kw || {})[o] || '', a: (c.kw || {})[o] != null })) })) };
  modal('Categories & products', `<p class="hint" style="margin-top:0">Each option can have keywords. When a row mentions one of them (in its name, notes or any cell), the empty column is filled in automatically, so leads sort themselves into categories and products. Everyone can still pick by hand.</p><div id="moBox"></div>`,
    `<button class="btn" data-act="moaddcol">+ New dropdown column</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="mosave">Save</button>`);
  moDraw();
}
function moKeep() { $$('.mox').forEach(x => { const [i, j] = x.dataset.ij.split(','); UI.mo.cols[i].ops[j].x = x.checked; }); $$('.mon').forEach(x => { const [i, j] = x.dataset.ij.split(','); UI.mo.cols[i].ops[j].n = x.value; }); $$('.mok').forEach(x => { const [i, j] = x.dataset.ij.split(','); UI.mo.cols[i].ops[j].k = x.value; }); $$('.moa').forEach(x => { UI.mo.cols[x.dataset.i].auto = x.checked; }); }
function moDraw() {
  const box = $('#moBox'); if (!box) return;
  box.innerHTML = UI.mo.cols.map((c, i) => `<div class="wsec" style="margin-bottom:10px"><div class="row" style="gap:8px;margin-bottom:6px"><b>${esc(c.name)}</b><span class="muted small">${c.ops.length} options</span><span class="sp"></span><label class="sw small"><input type="checkbox" class="moa" data-i="${i}" ${c.auto ? 'checked' : ''}>Auto-detect</label></div>
   <div style="max-height:260px;overflow:auto">${c.ops.map((o, j) => `<div class="row" style="gap:6px;margin-bottom:4px"><input type="checkbox" class="mox" data-ij="${i},${j}" ${o.x ? 'checked' : ''} aria-label="Select"><input class="inp mon" style="width:34%" data-ij="${i},${j}" value="${esc(o.n)}" placeholder="Name"><input class="inp mok" style="flex:1" data-ij="${i},${j}" value="${esc(o.k)}" placeholder="keywords, comma separated"><button class="btn icon ghost sm" data-act="model" data-v="${i},${j}" aria-label="Remove">×</button></div>`).join('') || '<span class="muted small">No options yet</span>'}</div>
   <div class="row" style="gap:6px;margin-top:4px"><button class="btn xs" data-act="mosel" data-v="${i}">Select all</button><button class="btn xs" data-act="mounused" data-v="${i}">Select unused</button><button class="btn xs danger" data-act="modelsel" data-v="${i}">Delete selected (${c.ops.filter(o => o.x).length})</button><span class="sp"></span>
   <button class="btn xs" data-act="moadd" data-v="${i}">+ Add ${c.fx === 'product' ? 'product' : c.fx === 'category' ? 'category' : 'option'}</button></div></div>`).join('');
}
function newOptModal(r, c) {
  UI.newOpt = { rid: r.id, cid: colDef(r, c).id };
  modal('Add option to “' + c.l + '”', `<label class="f">New option<input class="inp" id="noN" placeholder="e.g. Interested"></label><p class="hint">It is added to the dropdown for every row in this sheet. To rename or remove options: right-click the column letter → Change type / options.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savenewopt">Add &amp; use</button>`);
}
function optDraw() { const L = $('#optList'); if (L) L.innerHTML = UI.opts.map((o, i) => `<span class="chip2 op${i % 8}">${esc(o)} <button class="x" data-act="optdel" data-v="${i}" aria-label="Remove">×</button></span>`).join('') || '<span class="muted small">No options yet</span>'; const h = $('#qcO'); if (h) h.value = UI.opts.join(','); }
function cvEdit(r, c) {
  const v = cvOf(r, c); if (!v) return; UI.cvE = { rid: r.id, k: cvKey(r, c), ck: c.k, list: cvOpts(v).map(o => ({ o, n: o })) };
  modal('Edit dropdown options', `<div id="cveList" class="stack"></div><div class="row" style="gap:6px;margin-top:8px"><input class="inp" id="cveNew" placeholder="New option" style="flex:1"><button class="btn" data-act="cveadd">+ Add</button></div><p class="hint">Change a name and it is renamed in the cell too.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvesave">Save</button>`);
  cveDraw();
}
function cveDraw() { const L = $('#cveList'); if (!L) return; L.innerHTML = UI.cvE.list.map((x, i) => `<div class="row" style="gap:6px"><span class="chip2 op${i % 8}" style="min-width:14px">&nbsp;</span><input class="inp" data-cve="${i}" value="${esc(x.n)}" style="flex:1"><button class="btn sm" data-act="cvemv" data-v="${i}" data-d="-1" ${i ? '' : 'disabled'}>↑</button><button class="btn sm" data-act="cvemv" data-v="${i}" data-d="1" ${i < UI.cvE.list.length - 1 ? '' : 'disabled'}>↓</button><button class="btn sm danger" data-act="cvedel" data-v="${i}">×</button></div>`).join('') || '<span class="muted small">No options</span>'; }
function cveKeep() { $$('[data-cve]').forEach(i => { UI.cvE.list[+i.dataset.cve].n = i.value.trim(); }); }
function multiPick(td, r, c, cvv) {
  const d = cvv ? { options: cvv.options, id: null } : (colDef(r, c) || {}), cur = String(rawVal(r, c) || '').split(',').map(x => x.trim()).filter(Boolean), ops = [...new Set([...(d.options || []), ...cur])];
  UI.mp = { rid: r.id, cid: d.id, k: c.k, cv: cvv ? cvKey(r, c) : null };
  popMenu(td, `<div class="mh small muted">${esc(c.l)} — pick any</div><div class="mplist">${ops.map(o => `<label class="mi"><input type="checkbox" class="mpc" value="${esc(o)}" ${cur.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>${canManage(r.businessId) ? `<div class="row" style="padding:4px 8px;gap:4px"><input class="inp" id="mpNew" placeholder="+ New option" style="height:28px;flex:1"></div>` : ''}<div class="row" style="padding:6px 8px;justify-content:space-between">${cvv && canManage(r.businessId) ? '<button class="btn sm" data-act="cvedit">✎ Edit options</button>' : '<span></span>'}<button class="btn sm pri" data-act="mpsave">Done</button></div>`);
  setTimeout(() => { const n = $('#mpNew'); if (n) n.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A.mpsave(); } }); }, 0);
}
function cancelEdit() { const E = UI.editing; if (!E) return; UI.editing = null; E.td.classList.remove('editing'); E.td.innerHTML = E.html; }
async function commitEdit(move) {
  const E = UI.editing; if (!E) return; const el = E.td.querySelector('.ed'); if (!el) { UI.editing = null; return; }
  const r = RW(E.rid), c = UI.cols[E.k]; let val = el.value;
  UI.editing = null; E.td.classList.remove('editing');
  if (val === '__new') { E.td.innerHTML = E.html; return newOptModal(r, c); }
  if (val === '__newsrc') { E.td.innerHTML = E.html; UI.newSrc = r.id; return modal('Add a new source', `<label class="f">Source name<input class="inp" id="nsN" placeholder="e.g. Instagram"></label><p class="hint">It is added to the Source dropdown of every row in this business.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savenewsrc">Add</button>`); }
  if (val === '__newm') { E.td.innerHTML = E.html; return mOptModal(r.businessId, c.mcol.id, r.id); }
  if (val === '__newpoc') { E.td.innerHTML = E.html; return userModal(null, r.businessId, 'staff'); }
  if (val === '__editpoc') { E.td.innerHTML = E.html; return go('/b/' + r.businessId + '/team'); }
  if (val === '__cvedit') { E.td.innerHTML = E.html; return cvEdit(r, c); }
  if (val === '__cvnew') { E.td.innerHTML = E.html; UI.cvNew = { rid: r.id, k: cvKey(r, c), ck: c.k }; return modal('Add option', `<label class="f">New option<input class="inp" id="noN"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savecvopt">Add &amp; use</button>`); }
  const t = cellType(c), old = rawVal(r, c);
  if (t === 'number') val = val.replace(/[^\d.-]/g, '');
  const same = t === 'datetime' ? inDT(old) === val : t === 'date' && c.k === 'closed' ? inD(old) === val : String(old ?? '') === String(val);
  // show the new text and go to the next cell at once; the save runs behind it, so fast typing is never lost
  if (same) E.td.innerHTML = E.html; else if (t !== 'select' && el.tagName !== 'SELECT') E.td.innerHTML = `<div class="cx">${esc(val)}</div>`;
  const saved = same ? null : saveCell(r, c, val);
  if (move) moveSel(move[0], move[1]);
  if (saved) await saved;
}
function patchFor(r, c, val) {
  if (c.k.startsWith('m:')) return { m: { [c.k.slice(2)]: val } };
  if (c.k.startsWith('d:') || c.k.startsWith('x:')) { const d = colDef(r, c); if (!d) return null; return { data: { [d.id]: val } }; }
  if (c.k === 'sheet') return { sheetId: val };
  if (['wa', 'waAt', 'added', 'business', 'category', 'act', 'color', 'edited', 'rep'].includes(c.k) || V8K[c.k]) return null;
  return { [c.k]: val === '' && ['followUp', 'closed', 'price', 'budget'].includes(c.k) ? null : val };
}
function mergeP(a, b) { if (!b) return a; const o = { ...a, ...b }; if (a.data || b.data) o.data = { ...(a.data || {}), ...(b.data || {}) }; if (a.m || b.m) o.m = { ...(a.m || {}), ...(b.m || {}) }; return o; }
async function applyChanges(changes, label, noUndo) {
  // a new person: ask first when the lead or its number already has one
  if (!noUndo) { const own = changes.filter(x => x.c && x.c.k === 'owner' && x.val && x.r), tos = [...new Set(own.map(x => x.val))];
    for (const to of tos) { const mine = own.filter(x => x.val === to), c = mine[0].c, a = await askOwner(mine.map(x => x.r.id), to); changes = changes.filter(x => !mine.includes(x)); if (a) changes = changes.concat(a.ids.map(id => ({ r: RW(id), c, val: a.to }))); else mine.forEach(x => { try { redrawRow(x.r.id); } catch (e) {} }); }
    if (tos.length && !changes.length) { paint(); toast('Nothing was changed'); return 0; } }
  const after = {}, before = {};
  for (const { r, c, val } of changes) {
    if (!r || !c || !canEdit(r)) continue;
    if (c.k === 'owner' && !canAsg(r.businessId)) continue;
    if (c.k === 'followUp' && r.followUp && !String(val ?? '').trim() && !CAN(r.businessId, 'fu.delete')) { toast('You do not have permission to cancel follow-ups', '', 1); continue; }
    const p = patchFor(r, c, val), o = patchFor(r, c, rawVal(r, c) ?? ''); if (!p) continue;
    after[r.id] = mergeP(after[r.id] || {}, p); before[r.id] = mergeP(before[r.id] || {}, o);
  }
  const ids = Object.keys(after); if (!ids.length) return 0;
  try {
    const res = await api('POST', '/rows/cells', { changes: ids.map(id => ({ id, patch: after[id] })), via: onMaster() ? 'master' : '' });
    res.rows.forEach(putRow); res.rows.forEach(x => redrawRow(x.id));
    if (res.denied) toast(changes.length > 1 ? 'Some cells were not changed' : 'Not changed', S.me.role === 'staff' ? (updOnly((RW(ids[0]) || {}).businessId) ? 'A filled name, phone or date cannot be changed, and filled cells cannot be cleared. Ask your admin.' : 'Filled cells cannot be cleared: type the new value instead. Ask your admin if it must be empty.') : 'You do not have permission to change them', 1); if (res.denied >= changes.length) { paint(); return 0; }
    if (!noUndo) { UI.undo = (UI.undo || []).concat([{ label, before: ids.map(id => ({ id, patch: before[id] })), after: ids.map(id => ({ id, patch: after[id] })) }]).slice(-60); UI.redo = []; }
    paint(); return ids.length;
  } catch (e) {
    // no connection: keep the edit on screen and in this browser, and send it to the server as soon as the connection is back
    if (e instanceof TypeError) { const body = { changes: ids.map(id => ({ id, patch: after[id] })), via: onMaster() ? 'master' : '' }; obPush(body); ids.forEach(id => { const r = RW(id), p = after[id]; if (r) { putRow({ ...r, ...p, data: { ...(r.data || {}), ...(p.data || {}) }, m: { ...(r.m || {}), ...(p.m || {}) } }); redrawRow(id); } }); toast('Saved on this device', 'No connection — it is sent to the server automatically when you are back online'); return ids.length; }
    toast(e.message, '', 1); ids.forEach(redrawRow); return 0; }
}
// two-finger sideways swipe over a sheet scrolls the sheet only — the browser never goes back / forward from inside it
document.addEventListener('wheel', e => { if (!e.deltaX || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; const w = e.target && e.target.closest && e.target.closest('.sheetwrap,.scroll,.tblc'); if (!w) return; const atL = w.scrollLeft <= 0 && e.deltaX < 0, atR = w.scrollLeft + w.clientWidth >= w.scrollWidth - 1 && e.deltaX > 0; if (atL || atR) e.preventDefault(); }, { passive: false });
// mouse wheel over the sidebar or the top bar: a long menu scrolls first, then the page itself goes on (not while a box or menu is open)
document.addEventListener('wheel', e => {
  if (e.ctrlKey || e.defaultPrevented || !e.deltaY || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const t = e.target, md = $('#modal'); if (!t || !t.closest || (md && !md.hidden) || t.closest('.pop,.menu,.drawer,select,textarea')) return;
  const page = [$('.bmain'), $('main')].find(x => x && x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (!page || page.contains(t)) return;
  for (let n = t; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY) && (e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return;
  page.scrollBy(0, e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * page.clientHeight : e.deltaY);
}, { passive: true });
const OB_KEY = 'rarevo-outbox';
const obAll = () => { try { return JSON.parse(localStorage.getItem(OB_KEY) || '[]'); } catch (e) { return []; } };
function obPush(body) { const q = obAll(); q.push({ at: Date.now(), body }); try { localStorage.setItem(OB_KEY, JSON.stringify(q.slice(-500))); } catch (e) {} }
let obBusy = false;
async function obFlush() {
  if (obBusy || MODE !== 'server' || !S) return; const q = obAll(); if (!q.length) return; obBusy = true; let sent = 0;
  try { while (q.length) { try { const res = await api('POST', '/rows/cells', q[0].body); (res.rows || []).forEach(putRow); (res.rows || []).forEach(x => { try { redrawRow(x.id); } catch (e) {} }); } catch (e) { if (e instanceof TypeError) break; } q.shift(); sent++; localStorage.setItem(OB_KEY, JSON.stringify(q)); } }
  finally { obBusy = false; if (sent) toast('Saved to the server', sent + ' change' + (sent === 1 ? '' : 's') + ' made while offline'); }
}
window.addEventListener('online', () => setTimeout(obFlush, 500)); setInterval(obFlush, 15000);
async function undoRedo(redo) {
  const st = redo ? UI.redo : UI.undo; if (!st || !st.length) return toast(redo ? 'Nothing to redo' : 'Nothing to undo');
  const e = st.pop();
  if (e.fn) { try { await (redo ? e.fn.redo : e.fn.undo)(); (redo ? (UI.undo = UI.undo || []) : (UI.redo = UI.redo || [])).push(e); softRender(); toast((redo ? 'Redone: ' : 'Undone: ') + e.label); } catch (err) { toast(err.message, '', 1); } return; }
  try { const res = await api('POST', '/rows/cells', { changes: redo ? e.after : e.before }); res.rows.forEach(putRow); res.rows.forEach(x => redrawRow(x.id)); if ((e.before || []).some(x => x.patch && 'pos' in x.patch)) softRender(); (redo ? (UI.undo = UI.undo || []) : (UI.redo = UI.redo || [])).push(e); paint(); toast((redo ? 'Redone: ' : 'Undone: ') + e.label); }
  catch (err) { toast(err.message, '', 1); }
}
// undo for row actions (bulk edits, colours, moves, assign, add and delete rows) — works the same on sheets and the master sheet
const undoPush = e => { UI.undo = (UI.undo || []).concat([e]).slice(-60); UI.redo = []; };
const pickP = (r, patch) => { const o = {}; for (const k in patch) { if (k === 'data') { o.data = {}; for (const c in patch.data) o.data[c] = (r.data || {})[c] ?? ''; } else o[k] = r[k] ?? (k === 'owner' || k === 'color' ? '' : null); } return o; };
async function batchU(body, label) {
  { const to = (body.action === 'assign' || body.action === 'update') && body.patch && body.patch.owner; if (to && !body.sure) { const a = await askOwner(body.ids || [], to); if (!a) throw new Error('Nothing was changed'); body = { ...body, ids: a.ids, patch: { ...body.patch, owner: a.to } }; } }
  const ids = body.ids || [], rows0 = ids.map(id => S.rows.find(r => r.id === id)).filter(Boolean);
  const before = body.action === 'update' || body.action === 'assign' ? rows0.map(r => ({ id: r.id, patch: pickP(r, body.action === 'assign' ? { owner: 1 } : body.patch || {}) })) : null;
  const res = await api('POST', '/rows/batch', body);
  const lbl = label || (body.action === 'delete' ? `delete ${ids.length} row${ids.length === 1 ? '' : 's'}` : `update ${ids.length} row${ids.length === 1 ? '' : 's'}`);
  if (body.action === 'delete') undoPush({ label: lbl, fn: { undo: async () => { const r = await api('POST', '/trash/restore', { rowIds: ids }); r.rows.forEach(putRow); }, redo: async () => { await batchU({ ids, action: 'delete' }); S.rows = S.rows.filter(r => !ids.includes(r.id)); } } });
  else if (before) { const after = ids.map(id => ({ id, patch: body.action === 'assign' ? { owner: (body.patch || {}).owner ?? body.owner ?? '' } : body.patch })); undoPush({ label: lbl, before, after }); }
  return res;
}
async function addU(body, label) {
  const r = await api('POST', '/rows', body); let id = r.id;
  undoPush({ label: label || 'add row', fn: { undo: async () => { await api('POST', '/rows/batch', { ids: [id], action: 'delete' }); S.rows = S.rows.filter(x => x.id !== id); }, redo: async () => { const x = await api('POST', '/trash/restore', { rowIds: [id] }); x.rows.forEach(putRow); } } });
  return r;
}
async function bulkU(body, label) {
  const res = await api('POST', '/rows/bulk', body), ids = res.rows.map(r => r.id);
  if (ids.length) undoPush({ label: label || `add ${ids.length} rows`, fn: { undo: async () => { await batchU({ ids, action: 'delete' }); S.rows = S.rows.filter(x => !ids.includes(x.id)); }, redo: async () => { const x = await api('POST', '/trash/restore', { rowIds: ids }); x.rows.forEach(putRow); } } });
  return res;
}
async function saveCell(r, c, val) { return applyChanges([{ r, c, val }], 'edit ' + (c.l || c.k)); }
function rangeCells() { const R = UI.rng; if (!R) return []; const out = []; for (let ri = R.r1; ri <= R.r2; ri++) for (let ci = R.c1; ci <= R.c2; ci++) { const r = RW(UI.vrows[ri]), c = UI.dcols[ci]; if (r && c) out.push({ r, c, ri, ci }); } return out; }
function clearRange() {
  const ch = rangeCells().filter(({ r, c }) => { const t = cellType(c); return t !== 'ro' && !['status', 'priority', 'source', 'sheet'].includes(c.k); }).map(({ r, c }) => ({ r, c, val: cellType(c) === 'check' ? false : '' }));
  if (!ch.length) return toast('Nothing here can be cleared');
  applyChanges(ch, 'clear ' + ch.length + ' cells').then(n => n && toast(`Cleared ${n} row${n > 1 ? 's' : ''}`, 'Ctrl+Z to undo'));
}
// clicking the sheet takes the keyboard away from the search box / filters, so Ctrl+C, Ctrl+V, Delete and typing go to the cell
function gridFocus() { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.classList.contains('ed')) a.blur(); }
const copyCell = (r, c) => String(['text', 'long', 'number'].includes(cellType(c)) ? rawVal(r, c) ?? '' : shownVal(r, c)).replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
function copyRows() {
  const ids = UI.vrows.filter(id => UI.sel.has(id)), cols = UI.dcols.filter(c => !['act', 'color'].includes(c.k)); if (!ids.length) return;
  copyText(ids.map(id => { const r = RW(id); return cols.map(c => copyCell(r, c)).join('\t'); }).join('\n'), `Copied ${ids.length} row${ids.length > 1 ? 's' : ''}`);
}
function copyRange() {
  const R = UI.rng; if (!R || !UI.anchor) return; const lines = [], n = (R.r2 - R.r1 + 1) * (R.c2 - R.c1 + 1);
  for (let ri = R.r1; ri <= R.r2; ri++) { const r = RW(UI.vrows[ri]); if (!r) continue; const cells = []; for (let ci = R.c1; ci <= R.c2; ci++) cells.push(copyCell(r, UI.dcols[ci])); lines.push(cells.join('\t')); }
  copyText(lines.join('\n'), n === 1 ? 'Copied' : `Copied ${n} cells`);
}
function convertIn(c, v, r) {
  v = String(v ?? '').trim(); const t = cellType(c);
  if (c.k === 'status') return STATUSES.find(x => x.toLowerCase() === v.toLowerCase()) ?? null;
  if (c.k === 'priority') return PRIOS.find(x => x.toLowerCase() === v.toLowerCase()) ?? null;
  if (c.k === 'owner') { if (!v) return ''; const u = assignable(r.businessId).find(x => x.name.toLowerCase() === v.toLowerCase() || x.username === v.toLowerCase()); return u ? u.id : null; }
  if (c.k === 'sheet') return null;
  if (t === 'check') return /^(yes|y|true|1|✓|x)$/i.test(v);
  if (t === 'number') return v.replace(/[^\d.-]/g, '');
  return v;
}
async function pasteText(txt) {
  if (!UI.anchor) return;
  const lines = txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
  const ch = [], extra = [];
  lines.forEach((cells, i) => {
    const ri = UI.anchor.ri + i, rid = UI.vrows[ri], r = rid && RW(rid);
    if (!r) { extra.push(cells); return; }
    cells.forEach((v, j) => { const c = UI.dcols[UI.anchor.ci + j]; if (!c) return; const tdv = convertIn(c, v, r); if (tdv === null || cellType(c) === 'ro') return; ch.push({ r, c, val: tdv }); });
  });
  const n = ch.length ? await applyChanges(ch, 'paste') : 0;
  const sc = UI.scopes[UI.curScope];
  if (extra.length && sc && sc.sid !== 'master') {
    const list = extra.map(cells => { const o = { data: {}, source: 'Manual' }; cells.forEach((v, j) => { const c = UI.dcols[UI.anchor.ci + j]; if (!c) return; v = String(v ?? '').trim(); if (!v) return; if (c.k.startsWith('d:')) o.data[c.k.slice(2)] = v; else if (['name', 'phone', 'email', 'notes', 'source', 'status', 'priority', 'price', 'followUp', 'closed'].includes(c.k)) o[c.k] = v; }); return o; });
    try { const res = await bulkU({ sheetId: sc.sid, rows: list, dedupe: false }, 'paste new rows'); res.rows.forEach(putRow); softRender(); toast(`Pasted into ${n} rows and added ${res.rows.length} new rows`); return; } catch (e) { toast(e.message, '', 1); }
  }
  if (n) toast(`Pasted into ${n} row${n > 1 ? 's' : ''}`, 'Ctrl+Z to undo');
}
async function fillDown(toRi) {
  const R = UI.rng; if (!R || toRi <= R.r2) return;
  const ch = [];
  for (let ci = R.c1; ci <= R.c2; ci++) { const c = UI.dcols[ci], src = RW(UI.vrows[R.r1]); const val = rawVal(src, c); for (let ri = R.r2 + 1; ri <= toRi; ri++) { const r = RW(UI.vrows[ri]); if (r) ch.push({ r, c, val: val ?? '' }); } }
  const n = await applyChanges(ch, 'fill down'); if (n) { selRange(R.r1, R.c1, toRi, R.c2); toast(`Filled ${n} rows`, 'Ctrl+Z to undo'); }
}
async function moveColumn(from, to) {
  const sc = UI.scopes[UI.curScope]; if (!sc || from === to) return;
  const keys = UI.dcols.map(c => c.k); const [k] = keys.splice(from, 1); keys.splice(to, 0, k);
  const sh = sc.sid === 'master' ? null : SH(sc.sid);
  if (!sh && sc.sid === 'master' && sc.bid && canManage(sc.bid)) { try { localStorage.removeItem('rarevo-colord-' + sk(sc)); } catch (e) {} UI.cur = { rid: UI.vrows[UI.anchor ? UI.anchor.ri : 0], k }; UI.rng = null; return run(async () => { putBiz(await api('PUT', '/businesses/' + sc.bid, { masterOrder: keys.filter(x => x !== 'color' && x !== 'act') })); softRender(); }, 'Column order saved for everyone'); }
  if (!sh || !canManage(sh.businessId)) { colOrderMine(sc, keys); UI.cur = { rid: UI.vrows[UI.anchor ? UI.anchor.ri : 0], k }; UI.rng = null; softRender(); return toast('Column moved', 'Only on your screen — the business admin sets the order for everyone'); }
  try { localStorage.removeItem('rarevo-colord-' + sk(sc)); } catch (e) {}
  const rest = (sh.order || []).filter(x => !keys.includes(x));
  try { putSheet(await api('PUT', '/sheets/' + sh.id, { order: keys.concat(rest) })); UI.cur = { rid: UI.vrows[UI.anchor ? UI.anchor.ri : 0], k }; UI.rng = null; softRender(); } catch (e) { toast(e.message, '', 1); }
}
async function moveRow(from, to) {
  const sc = UI.scopes[UI.curScope], g = gs(UI.curScope);
  if (!sc || sc.sid === 'master') return toast('Move rows inside a sheet');
  if (g.sort !== 'pos') { g.sort = 'pos'; g.dir = 1; softRender(); return toast('Switched to sheet order — drag the row again'); }
  const ids = UI.vrows.slice(); const [id] = ids.splice(from, 1); ids.splice(to, 0, id);
  const pos = i => (RW(ids[i]) || {}).pos;
  const before = to > 0 ? pos(to - 1) : null, after = to < ids.length - 1 ? pos(to + 1) : null;
  const np = before == null ? (after ?? 1) - 1 : after == null ? before + 1 : (before + after) / 2;
  const r = RW(id); if (!canEdit(r)) return toast('You can only view this record');
  try { const res = await api('POST', '/rows/cells', { changes: [{ id, patch: { pos: np } }] }); res.rows.forEach(putRow); softRender(); } catch (e) { toast(e.message, '', 1); }
}
function liveBody() {
  const k = UI.curScope, sc = k && UI.scopes[k], tb = k && document.getElementById('tb-' + k), w = $('.sheetwrap'); if (!sc || !tb || !w) return false;
  const x = w.scrollLeft, y = w.scrollTop, cur = UI.cur, cols = Object.values(UI.cols), rows = gfilter(sc);
  UI.vpos = new Map(); tb.innerHTML = gbody(sc, rows, cols); w.scrollLeft = x; w.scrollTop = y; if (vOn()) vRender(true);
  if (cur) { const td = document.querySelector(`.gs tr[data-rid="${CSS.escape(cur.rid)}"] td[data-k="${CSS.escape(cur.k)}"]`); if (td) selCell(td, true); }
  const cn = document.getElementById('cnt-' + k); if (cn) cn.innerHTML = rowsInfo(sc); return true;
}
function redrawRow(id) {
  const tr = document.querySelector(`.gs tr[data-rid="${CSS.escape(id)}"]`), r = RW(id); if (!tr || !r) return;
  const i = vIdx(id) >= 0 ? vIdx(id) : (+(tr.querySelector('.rn span') || {}).textContent - 1 || 0), cols = Object.values(UI.cols), extra = UI.extra || 0;
  const wasCur = UI.cur && UI.cur.rid === id ? UI.cur.k : null;
  const E = UI.editing, html = rowHtml(r, i, cols, extra);
  if (E && E.rid === id && tr.contains(E.td)) {   // somebody is typing in this row: every other cell is renewed, the open one stays
    const t = document.createElement('tbody'); t.innerHTML = html; const nw = [...t.rows[0].cells], old = [...tr.cells], at = old.indexOf(E.td);
    if (nw.length === old.length) { old.forEach((td, k) => { if (k === at) E.html = nw[k].innerHTML; else td.replaceWith(nw[k]); }); }
    return;
  }
  tr.outerHTML = html;
  if (wasCur) { const td = document.querySelector(`.gs tr[data-rid="${CSS.escape(id)}"] td[data-k="${CSS.escape(wasCur)}"]`); if (td) selCell(td, true); }
  const k = UI.curScope, cn = k && document.getElementById('cnt-' + k); if (cn && UI.scopes[k]) cn.innerHTML = rowsInfo(UI.scopes[k]);
}
/* Excel-style column filter: tick the values to show, then optionally set one value for all shown rows */
function xfVals(r, c) {
  let v = c.k === 'owner' ? (r.owner ? uname(r.owner) : 'Unassigned') : c.k === 'source' ? String(r.source || '') : String(shownVal(r, c) ?? '');
  if (c.k === 'added' || c.k === 'followUp' || c.k === 'closed') v = rawVal(r, c) ? fDs(rawVal(r, c)) : '';
  const d = (c.k.startsWith('d:') || c.k.startsWith('x:')) ? colDef(r, c) : null;
  if (d && d.type === 'multi') { const L = v.split(',').map(x => x.trim()).filter(Boolean); return L.length ? L : ['(Blanks)']; }
  v = v.trim(); return [v || '(Blanks)'];
}
function xfOptions(sc, c) {
  if (c.k === 'status') return STATUSES; if (c.k === 'priority') return PRIOS; if (c.k === 'source') return srcOf(R.bid);
  if (c.k === 'owner') return ['Unassigned', ...assignable(sc.bid).map(u => u.name)];
  const d = c.def || (c.k.startsWith('x:') ? scopeSheets(sc).flatMap(s2 => s2.columns).find(x => x.name.trim().toLowerCase() === c.k.slice(2)) : null);
  if (d && ['select', 'multi'].includes(d.type)) return d.options || []; if (d && d.type === 'yesno') return ['Yes', 'No'];
  return [];
}
function popMenu(anchor, html) {
  closePop(); const d = document.createElement('div'); d.className = 'pop'; d.innerHTML = html; document.body.append(d);
  const a = anchor.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
  let x = Math.min(a.left, innerWidth - w - 8), y = a.bottom + 4; if (y + h > innerHeight - 8) y = Math.max(8, a.top - h - 4);
  d.style.left = Math.max(8, x) + 'px'; d.style.top = y + 'px'; UI.popEl = d;
}
function closePop() { if (UI.popEl) { UI.popEl.remove(); UI.popEl = null; } }
const pi = (act, label, data, cls) => `<button class="mi ${cls || ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, x]) => `data-${k}="${esc(x)}"`).join(' ')}>${label}</button>`;
function softRender() { const w = $('.sheetwrap'), x = w && w.scrollLeft, y = w && w.scrollTop; render(); const n = $('.sheetwrap'); if (n) { n.scrollLeft = x || 0; n.scrollTop = y || 0; if (vOn()) vRender(true); } }

/* ---------------- csv / export ---------------- */
const csvq = x => { const s = String(x ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (h, rows) => [h, ...rows].map(r => r.map(csvq).join(',')).join('\r\n');
function rowsCsv(list) {
  const names = []; const seen = new Set();
  list.forEach(r => ((SH(r.sheetId) || {}).columns || []).forEach(c => { const n = c.name.trim(); if (!seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); names.push(n); } }));
  const cv = (r, n) => { const c = ((SH(r.sheetId) || {}).columns || []).find(x => x.name.trim().toLowerCase() === n.toLowerCase()); return c ? (r.data || {})[c.id] ?? '' : ''; };
  return toCsv(['Business', 'Sheet', 'Category', 'Name', 'Phone', 'Email', 'Source', 'Status', 'Priority', 'Colour', 'POC', 'Date added', 'Next follow-up', 'Closure date', 'Sale price', ...names, 'Notes'],
    list.map(r => [(B(r.businessId) || {}).name, (SH(r.sheetId) || {}).name, (SH(r.sheetId) || {}).category, r.name, r.phone, r.email, r.source, r.status, r.priority, labelsOf(r.businessId)[r.color] || '', uname(r.owner), fDT(r.added), fDT(r.followUp), fD(r.closed), r.price ?? '', ...names.map(n => cv(r, n)), r.notes]));
}
async function download(name, text) {
  const data = '﻿' + text;
  if (window.claude && window.claude.use) {
    try { if (!DL) DL = await window.claude.use('downloads'); if (DL) { await DL.save({ filename: name, data }); toast('Saved', name); return; } } catch (e) { if (e && e.code === 'declined') return; }
    return copyText(text, 'Copied — paste into Excel or Google Sheets');
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: name.endsWith('.json') ? 'application/json' : 'text/csv' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
async function copyText(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg || 'Copied'); } catch (e) { modal('Copy this', `<textarea class="inp" style="min-height:260px" readonly>${esc(t)}</textarea>`); } }

/* ---------------- import (CSV / Excel) ---------------- */
function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const d = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === d) { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f || row.length) { row.push(f); out.push(row); }
  return out.filter(r => r.some(x => String(x).trim()));
}
const JUNK_RE = /^(total|grand total|sub ?total|auto-?calculated|summary|numbers reached|note[:\s]|remarks?:)/i;
const HEAD_RE = /name|phone|mobile|whats|email|e-mail|status|source|date|city|contact|number|lead|customer|client|remark|follow|price|amount|stage|poc|owner/i;
function detectHead(raw) {
  let best = 0, bs = -1;
  raw.slice(0, 15).forEach((r, i) => { const cells = r.map(x => String(x ?? '').trim()).filter(Boolean); if (!cells.length) return; const txt = cells.filter(x => !/^[\d\s.,:/+-]+$/.test(x)).length, kw = cells.filter(x => HEAD_RE.test(x) && x.length < 40).length; const sc = kw * 3 + txt - (cells.length === 1 ? 5 : 0); if (sc > bs) { bs = sc; best = i; } });
  return best;
}
function rowIsJunk(r, headers) {
  const cells = r.map(x => String(x ?? '').trim()), first = cells.find(Boolean) || '';
  if (cells.some(x => x.replace(/\D/g, '').length >= 7 && x.replace(/\D/g, '').length <= 15 && /^[\d\s+()-]+$/.test(x)) || cells.some(x => /@.+\./.test(x))) return false;
  if (JUNK_RE.test(first)) return true;
  if (headers && cells.filter(Boolean).length && cells.every((x, i) => !x || x.toLowerCase() === String(headers[i] || '').toLowerCase())) return true;
  return cells.filter(Boolean).length === 1 && first.length > 25;
}
function setHead(bk, h) {
  bk.hrow = h; const hr = bk.raw[h] || [], w = Math.max(hr.length, ...bk.raw.slice(h + 1, h + 50).map(r => r.length));
  bk.headers = [...Array(w)].map((_, i) => String(hr[i] ?? '').trim() || 'Column ' + (i + 1));
  const body = bk.raw.slice(h + 1); bk.rows = body.filter(r => !rowIsJunk(r, bk.headers)); bk.junk = body.length - bk.rows.length;
  const keep = bk.headers.map((_, i) => bk.rows.some(r => String(r[i] ?? '').trim()) || !/^Column \d+$/.test(bk.headers[i]));
  bk.headers = bk.headers.filter((_, i) => keep[i]); bk.rows = bk.rows.map(r => { const n = r.filter((_, i) => keep[i]); n.st = (r.st || []).filter((_, i) => keep[i]); return n; });
  guess(bk);
}
function toBook(name, arr) {
  const raw = arr.filter(r => r.some(x => String(x ?? '').trim()));
  const bk = { name, raw, include: true }; setHead(bk, detectHead(raw)); return bk;
}
const TARGETS = [['skip', 'Skip'], ['column', 'Keep as column'], ['name', 'Name'], ['name2', 'Name (add to name)'], ['phone', 'Phone / WhatsApp'], ['email', 'Email'], ['source', 'Source'], ['status', 'Status'], ['priority', 'Priority'], ['owner', 'POC (name or email)'], ['added', 'Date added'], ['followUp', 'Next follow-up'], ['closed', 'Closure date'], ['price', 'Sale price'], ['notes', 'Notes']];
function guess(book) {
  const used = new Set();
  const rules = [['name', /first.?name/i], ['name2', /last.?name|surname/i], ['name', /^(name|full.?name|customer|client|lead.?name|contact.?name|customer.?name|client.?name)$/i], ['phone', /phone|mobile|whats|contact.?(no|num)|^number$|cell/i], ['email', /e-?mail/i], ['source', /source|platform|channel/i], ['status', /status|stage/i], ['priority', /priority/i], ['owner', /assign|poc|owner|agent|executive|sales.?person/i], ['followUp', /follow/i], ['closed', /clos/i], ['added', /^date$|created|added|enquiry.?date|lead.?date|timestamp|submitted/i], ['price', /price|amount|value|deal|revenue|sale/i], ['notes', /note|remark|comment|message|requirement/i], ['name', /name/i]];
  book.target = book.headers.map(h => { for (const [t, re] of rules) if (re.test(h) && !used.has(t)) { used.add(t); return t; } return 'column'; });
}
async function readFile(file) {
  const ext = file.name.split('.').pop().toLowerCase(), base = file.name.replace(/\.[^.]+$/, '');
  if (['xlsx', 'xls', 'xlsm', 'ods'].includes(ext)) {
    if (!window.XLSX) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js').catch(() => { throw new Error('Excel reader could not load (needs internet). Save the file as CSV and upload that instead.'); });
    const wb = window.XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, cellStyles: true });
    return wb.SheetNames.map(n => toBook(wb.SheetNames.length > 1 ? n : base, xlsGrid(wb.Sheets[n]))).filter(b => b.headers.length);
  }
  return [toBook(base, parseCsv(await file.text()))];
}
// read every cell as shown in Excel; dates become yyyy-mm-dd; keep fill / font colour per cell (row.st)
function xlsGrid(ws) {
  const X = window.XLSX; if (!ws || !ws['!ref']) return [];
  const rg = X.utils.decode_range(ws['!ref']), out = [];
  const hex = c => { const v = c && (c.rgb || ''); return /^[0-9a-f]{6,8}$/i.test(v) ? '#' + v.slice(-6).toLowerCase() : ''; };
  const p2 = n => String(n).padStart(2, '0');
  for (let r = rg.s.r; r <= Math.min(rg.e.r, rg.s.r + 60000); r++) {
    const row = [], st = [];
    for (let c = rg.s.c; c <= rg.e.c; c++) {
      const cell = ws[X.utils.encode_cell({ r, c })]; let val = '';
      if (cell) {
        if (cell.t === 'd' && cell.v instanceof Date && !isNaN(cell.v)) { const d = cell.v, hm = d.getHours() || d.getMinutes(); val = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}${hm ? ` ${p2(d.getHours())}:${p2(d.getMinutes())}` : ''}`; }
        else val = cell.w != null ? cell.w : (cell.v != null ? String(cell.v) : '');
        const s2 = cell.s || {}, bg = s2.patternType && s2.patternType !== 'none' ? hex(s2.fgColor) : '', fg = s2.font ? hex(s2.font.color) : '';
        if (bg || fg || (s2.font && (s2.font.bold || s2.font.italic))) st[c - rg.s.c] = { bg, fg, b: !!(s2.font && s2.font.bold), i: !!(s2.font && s2.font.italic) };
      }
      row.push(val);
    }
    row.st = st; out.push(row);
  }
  return out;
}
function openImport(bid, sheetId) {
  UI.imp = { bid, into: sheetId || '', books: [] };
  impModal();
}
function impModal() {
  const I = UI.imp, b = B(I.bid), cats = [...new Set(sheetsOf(I.bid).map(s => s.category))], into = I.into ? SH(I.into) : null;
  const inc = I.books.filter(x => x.include), n = into ? (inc[0] ? inc[0].rows.length : 0) : sum(inc, x => x.rows.length);
  const st0 = I.books.length ? (() => { const all = I.books.filter(x => x.include); const rows = all.flatMap(x => x.rows.map(r => ({ r, bk: x }))); const bad = rows.filter(({ r, bk }) => { const ni = bk.target.indexOf('name'), pi2 = bk.target.indexOf('phone'), ei = bk.target.indexOf('email'); return ![ni, pi2, ei].some(i => i >= 0 && String(r[i] || '').trim()); }).length; const seen = new Set(); let dup = 0; rows.forEach(({ r, bk }) => { const pi2 = bk.target.indexOf('phone'), d = pi2 >= 0 ? digits(r[pi2]) : ''; if (d) { if (seen.has(d)) dup++; seen.add(d); } }); const ex = new Set(S.rows.filter(x => x.businessId === I.bid).map(x => digits(x.phone)).filter(Boolean)); const already = [...seen].filter(d => ex.has(d)).length;
      return `<div class="stats" style="margin-bottom:10px"><div class="stat"><b>${esc(I.file || '')}</b><span>${I.size ? (I.size / 1024).toFixed(0) + ' KB · ' : ''}${I.books.length} tab${I.books.length > 1 ? 's' : ''}</span></div><div class="stat"><b>${rows.length}</b><span>rows to import</span></div><div class="stat"><b>${Math.max(0, seen.size - already)}</b><span>new phone numbers</span></div><div class="stat ${already ? 'warn' : ''}"><b>${already}</b><span>already in this business</span></div><div class="stat ${dup ? 'warn' : ''}"><b>${dup}</b><span>repeated inside the file</span></div><div class="stat ${bad ? 'warn' : ''}"><b>${bad}</b><span>no name, phone or email</span></div></div>`; })() : '';
  const body = `${st0}<div class="form"><label class="f full drop" id="impDrop">Excel or CSV file — drag &amp; drop here or browse<input class="inp" type="file" id="impFile" accept=".csv,.tsv,.txt,.xlsx,.xls,.xlsm,.ods" style="padding-top:5px"></label>
   <label class="f">Put rows into<select class="sel" id="impInto" data-act="impinto"><option value="">New sheet for each tab in the file</option>${sheetsOf(I.bid).map(s => `<option value="${esc(s.id)}" ${I.into === s.id ? 'selected' : ''}>Existing: ${esc(s.name)}</option>`).join('')}</select></label>
   ${into ? `<label class="f">How to update “${esc(into.name)}”<select class="sel" id="impMode" data-act="impmode">${[['update', 'Update matching rows + add new ones (safe)'], ['replace', 'Replace — make it exactly like the file'], ['add', 'Only add new people']].map(([k, l]) => `<option value="${k}" ${(I.mode || 'update') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`
   : `<label class="f">Category (for new sheets)<input class="inp" id="impCat" list="catlist" value="${esc(I.cat || (cats[0] || 'General'))}"><datalist id="catlist">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>`}
   <label class="f">Source for new records<select class="sel" id="impSrc">${srcOf(R.bid).map(s => `<option ${s === (I.src || 'Import') ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
   ${I.found && into && into.name === I.found ? `<div class="alert ok" style="margin:8px 0 0">Found the matching sheet <b>“${esc(I.found)}”</b> — this upload will update it instead of making a copy. Pick “New sheet” above if you want a separate one.</div>` : ''}
   ${into ? `<p class="hint" style="margin:8px 0 0">${{ replace: 'The sheet will match the file: same columns in the same order, people not in the file are removed. Status, POC, follow-ups and colours are kept for people who are still there.', update: 'People already in the sheet (same phone, email or name) get their details updated. New people are added. Nobody is removed.', add: 'Only people not already in the sheet are added. Existing rows are not touched.' }[I.mode || 'update']} You can undo it afterwards.${I.books.length > 1 ? ' Only the first ticked tab goes into this sheet.' : ''}</p>` : ''}
   <div id="impBooks" style="margin-top:12px">${I.books.map((bk, i) => `<div class="wsec"><div class="row" style="margin-bottom:8px;flex-wrap:wrap"><label class="sw"><input type="checkbox" data-act="impinc" data-v="${i}" ${bk.include ? 'checked' : ''}><b>${esc(bk.name)}</b></label><span class="muted small">${bk.rows.length} rows · ${bk.headers.length} columns${bk.junk ? ` · <b style="color:var(--red)">${bk.junk} title/total rows skipped</b>` : ''}</span><span class="sp"></span>
     <label class="small row" style="gap:4px">Headings are in row <select class="sel" style="height:28px;max-width:260px" data-act="imphead" data-v="${i}">${bk.raw.slice(0, 15).map((r, k) => `<option value="${k}" ${bk.hrow === k ? 'selected' : ''}>${k + 1}: ${esc(r.map(x => String(x ?? '').trim()).filter(Boolean).join(' | ').slice(0, 50))}</option>`).join('')}</select></label>
     ${I.into ? '' : `<input class="inp" style="height:28px;width:180px" data-act="impname" data-v="${i}" value="${esc(bk.name)}" aria-label="Sheet name">`}</div>
     <div class="map">${bk.headers.map((h, j) => `<div class="h">${esc(h)}<span class="ex">${esc(bk.rows.slice(0, 3).map(r => r[j]).filter(Boolean).join(' · ').slice(0, 60))}</span></div><span class="muted">→</span><select class="sel" style="height:28px" data-act="impmap" data-v="${i}:${j}">${TARGETS.map(([t, l]) => `<option value="${t}" ${bk.target[j] === t ? 'selected' : ''}>${l}</option>`).join('')}</select>`).join('')}</div></div>`).join('') || `<p class="hint">Choose a file. Each tab in an Excel file becomes its own sheet. The heading row is found automatically (you can change it), and title or “Total…” rows are skipped.</p>`}</div>`;
  modal('Upload sheet — ' + b.name, body, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="impgo" ${n ? '' : 'disabled'}>${into ? 'Check changes' : 'Import ' + n + ' rows'}</button>`, { wide: true, nofocus: true });
}
function impDetect() {
  const I = UI.imp; I.found = ''; if (I.into || I.books.length !== 1) return;
  const bk = I.books[0], base = String(I.file || '').replace(/\.[^.]+$/, '').toLowerCase().trim(), heads = new Set(bk.headers.map(h => h.toLowerCase().trim()));
  let best = null, bs = 0;
  sheetsOf(I.bid).forEach(sh => {
    const names = new Set([...sh.columns.map(c => c.name.toLowerCase()), ...Object.values(sh.labels || {}).map(x => String(x).toLowerCase())]);
    const hit = [...heads].filter(h => names.has(h)).length, score = (sh.name.toLowerCase() === base || sh.name.toLowerCase() === bk.name.toLowerCase() ? 5 : 0) + (heads.size ? hit / heads.size * 4 : 0);
    const people = S.rows.filter(r => r.sheetId === sh.id), ph = new Set(people.map(r => digits(r.phone)).filter(Boolean));
    const pi = bk.target.indexOf('phone'), same = pi < 0 ? 0 : bk.rows.slice(0, 200).filter(r => ph.has(digits(r[pi]))).length / Math.min(200, bk.rows.length || 1);
    const sc = score + same * 6; if (sc > bs) { bs = sc; best = sh; }
  });
  if (best && bs >= 4) { I.into = best.id; I.mode = 'update'; I.found = best.name; }
}
function impKeep() { const I = UI.imp; if (!I) return; if ($('#impCat')) I.cat = v('impCat'); I.src = v('impSrc'); I.into = v('impInto'); if ($('#impMode')) I.mode = v('impMode'); }
function impPayload(bk, src) {
  const heads = bk.headers.map((h, j) => ({ name: h, target: bk.target[j] }));
  const rows = bk.rows.map(r => {
    const o = { source: src || 'Import', cols: {}, fmt: {} };
    bk.headers.forEach((h, j) => { const t = bk.target[j], x = r[j] == null ? '' : String(r[j]).trim(); if (t === 'skip') return; const st = (r.st || [])[j]; if (st && t !== 'name2' && t !== 'notes') o.fmt[t === 'column' ? 'col:' + h : t] = st; if (x === '') return; if (t === 'column') o.cols[h] = x; else if (t === 'name2') o.name = ((o.name || '') + ' ' + x).trim(); else if (t === 'notes') o.notes = o.notes ? o.notes + ' · ' + x : x; else o[t] = x; });
    return o;
  }).filter(o => o.name || o.phone || o.email || Object.keys(o.cols).length);
  return { heads, rows };
}
async function impGo() {
  impKeep(); const I = UI.imp, books = I.books.filter(b => b.include);
  if (!books.length) return toast('Choose at least one tab to import', '', 1);
  if (I.into) {
    const bk = books[0], p = impPayload(bk, I.src), mode = I.mode || 'update';
    return run(async () => {
      const r = await api('POST', `/sheets/${I.into}/sync`, { mode, ...p, preview: true }), x = r.summary; UI.impP = { mode, p, file: bk.name };
      modal('Confirm upload', `<div class="stats"><div class="stat"><b>${x.add}</b><span>new people added</span></div><div class="stat"><b>${x.update}</b><span>rows updated</span></div><div class="stat ${x.remove ? 'warn' : ''}"><b>${x.remove}</b><span>rows removed (not in file)</span></div>${x.skip ? `<div class="stat"><b>${x.skip}</b><span>already there, left as is</span></div>` : ''}</div>
       <p class="hint">${mode === 'replace' ? 'Columns will be set to the file’s columns in the same order. Removed columns go to “Deleted columns” so you can bring them back.' : ''} Changed your mind later? Sheet ▾ menu → <b>Undo last upload</b>.</p>`, `<button class="btn" data-act="impback">Back</button><button class="btn pri" data-act="impconfirm">Apply changes</button>`);
    });
  }
  const btn = $('[data-act="impgo"]'); if (btn) { btn.disabled = true; btn.textContent = 'Importing…'; }
  let added = 0, firstSheet = null;
  try {
    for (const bk of books) {
      const sh = await api('POST', '/sheets', { businessId: I.bid, name: bk.name, category: I.cat || 'General', source: 'upload', columns: [] }); putSheet(sh);
      const r = await api('POST', `/sheets/${sh.id}/sync`, { mode: 'replace', ...impPayload(bk, I.src), file: bk.name });
      putSheet(r.sheet); S.rows = S.rows.filter(x => x.sheetId !== sh.id).concat(r.rows); added += r.summary.added; firstSheet = firstSheet || sh;
    }
    closeModal(); toast(`Imported ${added} records`, `${books.length} sheet${books.length > 1 ? 's' : ''} created`);
    if (firstSheet) go(`/b/${firstSheet.businessId}/sheets/${firstSheet.id}`); else render();
  } catch (e) { toast(e.message, '', 1); if (btn) { btn.disabled = false; btn.textContent = 'Try again'; } }
}
async function impConfirm() {
  const I = UI.imp, P = UI.impP; if (!I || !P) return;
  await run(async () => { const r = await api('POST', `/sheets/${I.into}/sync`, { mode: P.mode, ...P.p, file: P.file }); putSheet(r.sheet); S.rows = S.rows.filter(x => x.sheetId !== r.sheet.id).concat(r.rows); closeModal(); UI.rng = null; go(`/b/${r.sheet.businessId}/sheets/${r.sheet.id}`); toast(`Done: ${r.summary.added} added · ${r.summary.updated} updated · ${r.summary.remove} removed`, 'Sheet ▾ → Undo last upload'); });
}

/* ---------------- WhatsApp (Rarevo, view-only) ---------------- */
async function loadContacts(bid, force) {
  if (UI.wa[bid] && UI.wa[bid].loading) return;
  UI.wa[bid] = { loading: true, contacts: (UI.wa[bid] || {}).contacts || [] };
  try {
    if (force) { const r = await api('POST', `/businesses/${bid}/rarevo/sync`); putBiz(r.business); toast(`Synced ${r.count} WhatsApp contacts`, (r.added || r.updated) ? `${r.added || 0} new · ${r.updated || 0} updated in the WhatsApp sheet` : ''); try { const nb = await api('GET', '/bootstrap'); S = nb; } catch (e) {} }
    const r = await api('GET', `/businesses/${bid}/contacts`); UI.wa[bid] = { contacts: r.contacts, summary: r.summary };
  } catch (e) { UI.wa[bid] = { contacts: [], error: e.message }; if (force) { toast(e.message, '', 1); await refresh(); return; } }
  if (R.page === 'biz' && R.bid === bid) render();
}
function catMove(bid, from, to) { run(async () => { const r = await api('POST', `/businesses/${bid}/categories`, { from, to }); r.sheets.forEach(putSheet); if (UI.cat[bid] === from) UI.cat[bid] = to; render(); }, 'Category updated'); }
function vWA(b) {
  if (!b.rarevo) return connectCard(b, 'wa');
  const W = UI.wa[b.id] || { loading: true, contacts: [] }, [h, t] = health(b.rarevo);
  const inCrm = new Map(); rowsOf(b.id).forEach(r => { const d = digits(r.phone); if (d) inCrm.set(d, r); });
  const q = UI.waQ.toLowerCase();
  const list = (W.contacts || []).filter(c => !q || (c.name + ' ' + c.number + ' ' + c.lastMessage).toLowerCase().includes(q)).sort((a, c) => (c.lastAt || 0) - (a.lastAt || 0));
  const sumObj = W.summary || b.summary || {}, nums = Object.entries(sumObj).filter(([, x]) => typeof x === 'number').slice(0, 6);
  const notIn = list.filter(c => !inCrm.has(digits(c.number)));
  return `<div class="card" style="margin-bottom:12px"><div class="row"><span class="dot ${h}"></span><b>Rarevo WhatsApp · ${t}</b><span class="small muted">${esc(b.rarevo.url)} · key ${esc(b.rarevo.keyHint || '')}${b.rarevo.lastSync ? ' · synced ' + esc(rel(b.rarevo.lastSync)) : ''}</span><span class="sp"></span>${canManage(b.id) ? `<label class="sw small" title="Every WhatsApp chat is added to the master sheet; people already in a sheet get their last message updated"><input type="checkbox" data-act="waauto" data-id="${b.id}" ${b.waAuto !== false ? 'checked' : ''}>Auto-add chats to CRM</label>` : ''}<button class="btn sm" data-act="wasync" data-id="${b.id}">${ic('sync')}Sync now</button>${canManage(b.id) ? `<button class="btn sm" data-act="connect" data-id="${b.id}" data-v="wa">Connection</button>` : ''}</div>
   ${b.rarevo.error ? `<div class="alert" style="margin:10px 0 0">${esc(b.rarevo.error)}</div>` : ''}
   <p class="hint" style="margin-top:6px">View-only: the CRM reads contacts and chats from your Rarevo platform — replies and automations stay in Rarevo.</p></div>
  ${(() => { const t0 = sod(Date.now()), wr = rowsOf(b.id).filter(r => srcGroup(r) === 'wa' || String(r.ref || '').startsWith('wa:')), td = wr.filter(r => (r.added || 0) >= t0), yd = wr.filter(r => (r.added || 0) >= t0 - DAY && (r.added || 0) < t0).length;
    return `<div class="kpis"><div class="kpi ok"><small>Today's leads</small><b>${num(td.length)}</b><span>${num(td.filter(r => !r.owner).length)} unassigned · yesterday ${num(yd)}</span></div>${nums.map(([k, x]) => `<div class="kpi"><small>${esc(cap(k.replace(/[_-]/g, ' ')))}</small><b>${num(x)}</b></div>`).join('')}</div>`; })()}
  ${waSheetView(b) || `<div class="card p0"><div class="toolbar" style="padding:10px 12px"><h2>WhatsApp contacts</h2><span class="muted small">${(W.contacts || []).length} total · ${notIn.length} not in CRM yet</span><span class="sp"></span><input class="inp search" type="search" placeholder="Search contacts…" data-act="waq" value="${esc(UI.waQ)}">
   <select class="sel" id="waSheet" aria-label="Sheet">${sheetsOf(b.id).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
   <button class="btn sm pri" data-act="waadd" data-id="${b.id}" ${UI.waSel.size ? '' : 'disabled'}>Add ${UI.waSel.size || ''} to sheet</button><button class="btn sm" data-act="waaddall" data-id="${b.id}" ${notIn.length ? '' : 'disabled'}>Add all new (${notIn.length})</button></div>
   ${W.loading ? '<div class="empty">Loading contacts…</div>' : W.error ? `<div class="alert" style="margin:0 12px 12px">${esc(W.error)}</div>` : `<div class="scroll"><table class="t stk"><thead><tr><th style="width:30px"></th><th>Name</th><th>Number</th><th>Last message</th><th>Last active</th><th>In CRM</th><th></th></tr></thead><tbody>
   ${list.slice(0, 500).map(c => { const r = inCrm.get(digits(c.number)); return `<tr><td><input type="checkbox" class="cb" data-act="wasel" data-v="${esc(c.number)}" ${UI.waSel.has(c.number) ? 'checked' : ''} ${r ? 'disabled' : ''} aria-label="Select"></td><td><b>${esc(c.name || '—')}</b>${(c.tags || []).map(tg => ` <span class="pill">${esc(tg)}</span>`).join('')}</td><td class="nowrap">${esc(c.number)}</td><td class="muted" style="max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.lastMessage)}</td><td class="nowrap small">${c.lastAt ? esc(rel(c.lastAt)) : ''}</td><td>${r ? `<button class="btn xs" data-act="open" data-id="${r.id}">${esc((SH(r.sheetId) || {}).name || 'Open')}</button>` : '<span class="pill warn">Not added</span>'}</td><td><button class="btn xs" data-act="wachat" data-id="${b.id}" data-v="${esc(c.number)}" data-n="${esc(c.name)}">View chat</button></td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">No contacts yet — press Sync now</div></td></tr>'}
   </tbody></table></div>`}</div>`}`;
}
function waSheetView(b) {
  if (b.waAuto === false) return '';
  const sh = S.sheets.filter(x => x.businessId === b.id && x.source === 'whatsapp').sort((x, y) => String(y.waMonth || '').localeCompare(String(x.waMonth || '')) || (y.createdAt || 0) - (x.createdAt || 0))[0];   // this month's WhatsApp sheet
  if (!sh) return `<div class="card"><div class="empty">The WhatsApp sheet is created on the first sync. <button class="btn sm pri" data-act="wasync" data-id="${b.id}">${ic('sync')}Sync now</button></div></div>`;
  const sc = { bid: b.id, sid: sh.id, cat: '' }, k = sk(sc), g = gs(k); g.wt = 1; if (!g.waInit) { g.waInit = 1; g.sort = 'waAt'; g.dir = -1; g.dr = 'today'; }   // the WhatsApp page opens on today's people (new, or chatted today); the Today button shows everyone
  const n = gfilter(sc).length;
  return `<div class="xl ${UI.fs ? 'fs' : ''}"><div class="xlcats"><b>WhatsApp sheet</b><span class="small muted">${n < scopeRows(sc).length ? `<b>${n}</b> of ${scopeRows(sc).length}` : n} people${g.dr === 'today' ? ' · <b>new or chatted today</b>' : ''} · newest chat first · tick rows (or click row numbers, Shift-click for a range), then use the black bar to <b>Move to sheet</b>, assign or set follow-ups</span><span class="sp"></span>${(() => { const t0 = sod(Date.now()), tn = scopeRows(sc).filter(r => inDays(r, [t0, t0 + DAY], 1)).length; return `<button class="btn sm ${g.dr === 'today' ? 'pri' : ''}" data-act="watoday" data-g="${esc(k)}" title="${g.dr === 'today' ? 'Showing people who are new or chatted today — click to show all' : 'Show only people who are new or chatted today'}">${g.dr === 'today' ? `Today <b>${num(tn)}</b> · show all` : `Today <b>${num(tn)}</b>`}</button>`; })()}<button class="btn sm" data-act="waselall" data-g="${esc(k)}">Select all ${n}</button><button class="btn sm" data-go="/b/${b.id}/sheets/${sh.id}">Open as sheet</button></div>${grid(sc)}</div>`;
}
async function waChat(bid, number, name) {
  modal('WhatsApp · ' + (name || number), '<div class="empty">Loading chat…</div>', `<a class="btn" href="https://wa.me/${esc(digits(number).length === 10 ? '91' + digits(number) : String(number).replace(/\D/g, ''))}" target="_blank" rel="noopener">Open in WhatsApp</a><button class="btn" data-act="close">Close</button>`, { sub: number + ' · view only, from Rarevo', nofocus: true });
  try {
    const r = await api('GET', `/businesses/${bid}/contacts/${encodeURIComponent(number)}/messages`);
    const bd = $('#box .bd'); if (!bd) return;
    bd.innerHTML = `<div class="msgs">${r.messages.map(m => `<div class="m ${m.dir === 'out' ? 'out' : ''}">${esc(m.text)}<small>${m.by ? esc(m.by) + ' · ' : ''}${m.t ? esc(fDT(m.t)) : ''}</small></div>`).join('') || '<div class="empty">No messages</div>'}</div>`;
    const ms = $('.msgs'); if (ms) ms.scrollTop = ms.scrollHeight;
  } catch (e) { const bd = $('#box .bd'); if (bd) bd.innerHTML = `<div class="alert">${esc(e.message)}</div>`; }
}

/* ---------------- Meta ---------------- */
function mRange() {
  const m = UI.meta, n = Date.now(), d = new Date();
  if (m.range === '7') return [ymd(n - 6 * DAY), ymd(n), 'Last 7 days'];
  if (m.range === '30') return [ymd(n - 29 * DAY), ymd(n), 'Last 30 days'];
  if (m.range === 'month') return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(n), 'This month'];
  if (m.range === 'last') return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0)), 'Last month'];
  return [m.from || ymd(n - 29 * DAY), m.to || ymd(n), 'Custom'];
}
function vMeta(b) {
  const [from, to, label] = mRange(), sp = spendOf(b.id, from, to), cur = b.currency;
  const spend = sum(sp, s => s.spend), clicks = sum(sp, s => s.clicks), imp = sum(sp, s => s.impressions), mleads = sum(sp, s => s.leads);
  const f0 = pD(from), t1 = pD(to) + DAY;
  const crm = rowsOf(b.id).filter(r => r.source === 'Meta Ads' && r.added >= f0 && r.added < t1);
  const won = rowsOf(b.id).filter(r => r.source === 'Meta Ads' && r.status === 'Won' && r.closed >= f0 && r.closed < t1), rev = sum(won, r => r.price);
  const days = []; for (let t = f0; t < t1 && days.length < 120; t += DAY) days.push(ymd(t));
  const dv = days.map(d => sum(sp.filter(s => s.date === d), s => s.spend)), mx = Math.max(1, ...dv);
  const camps = {}; sp.forEach(s => { const c = camps[s.campaign] || (camps[s.campaign] = { spend: 0, clicks: 0, imp: 0, leads: 0 }); c.spend += s.spend; c.clicks += s.clicks; c.imp += s.impressions; c.leads += s.leads; });
  const [h, t] = health(b.meta);
  return `${b.meta ? `<div class="card" style="margin-bottom:12px"><div class="row"><span class="dot ${h}"></span><b>Meta ads · ${t}</b><span class="small muted">${esc(b.meta.accountName || '')} ${esc(b.meta.adAccountId)}${b.meta.pageId ? ' · page ' + esc(b.meta.pageId) : ''}${b.meta.lastSync ? ' · synced ' + esc(rel(b.meta.lastSync)) : ''}</span><span class="sp"></span><button class="btn sm" data-act="metasync" data-id="${b.id}">${ic('sync')}Sync spend</button><button class="btn sm" data-act="metaleads" data-id="${b.id}">${ic('down')}Import lead-form leads</button>${canManage(b.id) ? `<button class="btn sm" data-act="connect" data-id="${b.id}" data-v="meta">Connection</button>` : ''}</div>${b.meta.error ? `<div class="alert" style="margin:10px 0 0">${esc(b.meta.error)}</div>` : ''}</div>` : connectCard(b, 'meta')}
  <div class="row" style="margin-bottom:12px"><div class="chips">${[['7', '7 days'], ['30', '30 days'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Custom']].map(([k, l]) => `<button class="chip ${UI.meta.range === k ? 'on' : ''}" data-act="mrange" data-v="${k}">${l}</button>`).join('')}</div>
   ${UI.meta.range === 'custom' ? `<input class="inp" type="date" data-act="mfrom" value="${esc(from)}"><input class="inp" type="date" data-act="mto" value="${esc(to)}">` : ''}<span class="sp"></span>${canManage(b.id) ? `<button class="btn sm" data-act="addspend" data-id="${b.id}">${ic('plus')}Add spend</button><button class="btn sm" data-act="spendcsv" data-id="${b.id}">${ic('up')}Import spend CSV</button>` : ''}</div>
  <div class="kpis"><div class="kpi"><small>Spend · ${esc(label)}</small><b>${money(spend, cur)}</b><span>${sp.length} day × campaign rows</span></div><div class="kpi"><small>Impressions</small><b>${num(imp)}</b><span>${num(clicks)} clicks · CTR ${imp ? (clicks / imp * 100).toFixed(2) : 0}%</span></div>
   <div class="kpi"><small>Leads reported by Meta</small><b>${num(mleads)}</b><span>${mleads ? money(spend / mleads, cur) + ' per lead' : '—'}</span></div><div class="kpi"><small>Meta leads in CRM</small><b>${crm.length}</b><span>${crm.length ? money(spend / crm.length, cur) + ' cost per lead' : 'none in range'}</span></div>
   <div class="kpi"><small>Won from Meta</small><b>${money(rev, cur)}</b><span>${won.length} deals · ROAS ${spend ? (rev / spend).toFixed(2) + '×' : '—'}</span></div></div>
  <div class="g2"><div class="card"><h2 style="margin-bottom:8px">Daily spend</h2>${spend ? `<div class="bars">${dv.map((x, i) => `<div class="bc" title="${esc(fDs(pD(days[i])))}: ${esc(money(x, cur))}"><i style="height:${x / mx * 100}%;--c:var(--meta)"></i></div>`).join('')}</div><div class="axis"><span>${esc(fDs(f0))}</span><span>${esc(fDs(pD(to)))}</span></div>` : '<div class="empty">No spend in this range</div>'}</div>
   <div class="card p0"><h2 style="padding:12px 14px 4px">By campaign</h2><div class="scroll"><table class="t stk"><thead><tr><th>Campaign</th><th class="num">Spend</th><th class="num">Clicks</th><th class="num">CTR</th><th class="num">Leads</th><th class="num">CPL</th></tr></thead><tbody>${Object.entries(camps).sort((a, c) => c[1].spend - a[1].spend).map(([n, c]) => `<tr><td>${esc(n)}</td><td class="num">${money(c.spend, cur)}</td><td class="num">${num(c.clicks)}</td><td class="num">${c.imp ? (c.clicks / c.imp * 100).toFixed(2) + '%' : '—'}</td><td class="num">${num(c.leads)}</td><td class="num">${c.leads ? money(c.spend / c.leads, cur) : '—'}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">No campaigns</div></td></tr>'}</tbody></table></div></div></div>
  <div class="card p0" style="margin-top:12px"><div class="ch" style="padding:12px 14px 0"><h2>Spend records</h2><span class="muted small">every day and campaign stored in the CRM</span><span class="sp"></span><button class="btn sm" data-act="spendexport" data-id="${b.id}">${ic('down')}Export</button></div>
   <div class="scroll" style="max-height:360px;overflow:auto"><table class="t stk"><thead><tr><th>Date</th><th>Campaign</th><th class="num">Spend</th><th class="num">Impressions</th><th class="num">Clicks</th><th class="num">Leads</th><th>From</th><th></th></tr></thead><tbody>${[...sp].sort((a, c) => c.date.localeCompare(a.date)).slice(0, 300).map(s => `<tr><td class="nowrap">${esc(fD(pD(s.date)))}</td><td>${esc(s.campaign)}</td><td class="num">${money(s.spend, cur)}</td><td class="num">${num(s.impressions)}</td><td class="num">${num(s.clicks)}</td><td class="num">${num(s.leads)}</td><td><span class="pill ${s.source === 'meta' ? 'info' : ''}">${s.source === 'meta' ? 'Meta sync' : 'Manual'}</span></td><td>${canManage(b.id) ? `<button class="btn xs ghost danger" data-act="delspend" data-id="${s.id}" aria-label="Delete">${ic('x')}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8"><div class="empty">No spend records</div></td></tr>'}</tbody></table></div></div>`;
}
async function metaLeads(bid) {
  modal('Import leads from Meta lead forms', '<div class="empty">Loading lead forms…</div>', `<button class="btn" data-act="close">Cancel</button>`, { nofocus: true });
  try {
    const r = await api('GET', `/businesses/${bid}/meta/forms`);
    $('#box .bd').innerHTML = `<div class="stack"><div>${r.forms.map(f => `<label class="sw" style="display:flex;padding:6px 0"><input type="checkbox" class="mform" value="${esc(f.id)}" checked><span><b>${esc(f.name)}</b> <span class="muted small">${esc(f.status || '')}${f.count != null ? ' · ' + f.count + ' leads' : ''}</span></span></label>`).join('') || '<div class="empty">No lead forms on this page</div>'}</div>
      <div class="form"><label class="f">Add leads to sheet<select class="sel" id="mlSheet">${sheetsOf(bid).map(s => `<option value="${esc(s.id)}">${esc(s.name)} · ${esc(s.category)}</option>`).join('')}</select></label><label class="f">Only leads since<input class="inp" type="date" id="mlSince" value="${ymd(Date.now() - 30 * DAY)}"></label></div>
      <p class="hint">Leads already in the sheet are skipped. Extra form questions become columns. New leads are assigned using the business's assignment rule.</p></div>`;
    $('#box footer').innerHTML = `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="mlgo" data-id="${bid}">Import leads</button>`;
  } catch (e) { $('#box .bd').innerHTML = `<div class="alert">${esc(e.message)}</div>`; }
}

/* ---------------- reports ---------------- */
function rRange() {
  const u = UI.rep, n = Date.now(), d = new Date(), w = sod(n) - ((d.getDay() + 6) % 7) * DAY;
  if (u.range === 'today') return [sod(n), n, 'Today']; if (u.range === 'yesterday') return [sod(n) - DAY, sod(n) - 1, 'Yesterday'];
  if (u.range === 'd7') return [sod(n) - 6 * DAY, n, 'Last 7 days']; if (u.range === 'd30') return [sod(n) - 29 * DAY, n, 'Last 30 days'];
  if (u.range === 'year') return [new Date(d.getFullYear(), 0, 1).getTime(), n, 'This year'];
  if (u.range === 'week') return [w, n, 'This week']; if (u.range === 'lastweek') return [w - 7 * DAY, w - 1, 'Last week'];
  if (u.range === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), n, 'This month'];
  if (u.range === 'lastmonth') return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime() - 1, 'Last month'];
  if (u.range === 'all') return [1, 9e15, 'All time'];
  return [pD(u.from) || 0, (pD(u.to) || sod(n)) + DAY - 1, 'Custom'];
}
// the numbers of the Reports page for the chosen period and filters (rules: report.js)
function report(b) {
  const [from, to, label] = rRange(), u = UI.rep, fxm = f => mcolsOf(b.id).find(x => x.fx === f), mv = (r, f) => { const x = fxm(f); return x ? String((r.m || {})[x.id] || '').trim() : ''; };
  const okV = (want, v) => !want || (want === '-' ? !v : v === want), okR = r => okV(u.fc, mv(r, 'category')) && okV(u.fb, mv(r, 'business'));
  const base = rowsOf(b.id).filter(r => !isBlankRow(r) && okR(r)), mine = new Set(base.map(r => r.id)), cv = V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active' && (mine.has(c.rid) || (!u.fc && !u.fb && !RW(c.rid))) && okV(u.ow, c.by || ''));
  // with a person chosen: the leads of that person, and the deals that person closed
  const conv = new Set(V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active').map(c => c.rid)), rows = base.filter(r => okV(u.ow, r.owner || ''));
  const Rp = RReport.calc({ rows: rows.map(r => conv.has(r.id) && r.status === 'Won' ? { ...r, closed: null } : r), convs: cv.map(c => c), day: leadDate, from, to, fresh: wkUntouched });
  const spend = u.ow || u.fc || u.fb ? 0 : sum(spendOf(b.id, u.range === 'all' ? '' : ymd(from), u.range === 'all' ? '' : ymd(to)), x => x.spend), ecost = u.ow || u.fc || u.fb ? 0 : sum(emailsOf(b.id, u.range === 'all' ? '' : ymd(from), u.range === 'all' ? '' : ymd(to)), x => x.cost);
  const none = '(not filled)', dates = fxm('date'), who = k => k ? (U(k) || {}).name || 'Removed user' : 'Unassigned';
  return Object.assign(Rp, { label, from, to, all: u.range === 'all', spend, ecost, rows, convs: cv, money: canManage(b.id) || CAN(b.id, 'fin.viewDeal'),
    noDate: dates ? Rp.leads.filter(r => !String((r.m || {})[dates.id] || '').trim()).length : 0,
    byP: Rp.group(r => r.owner || '', who, w => w.who), bySrc: Rp.group(r => String(r.source || 'Manual')),
    byCol: key => Rp.group(r => repVal(r, key) || none).sort((a, c) => (a.name === none) - (c.name === none)),
    bySt: STATUSES.concat([...new Set(Rp.got.map(r => r.status))].filter(x => x && !STATUSES.includes(x))).map(n => ({ name: n, n: Rp.got.filter(r => (r.status || 'New') === n).length })).filter(x => x.n) });
}
const repVal = (r, by) => String((by.startsWith('m:') ? (r.m || {})[by.slice(2)] : by === 'sheet' ? (SH(r.sheetId) || {}).name : r[by]) ?? '').trim();
const repCols = b => { const mc = mcolsOf(b.id), fx = f => mc.find(x => x.fx === f); return [...['category', 'business', 'product', 'temp'].map(fx).filter(Boolean).map(x => ['m:' + x.id, x.name]), ['sheet', 'Sheet'], ['priority', 'Priority'], ...mc.filter(x => !x.fx && x.type === 'select').map(x => ['m:' + x.id, x.name])]; };
const repBy = b => { const o = repCols(b), u = UI.rep; return o.find(x => x[0] === u.by) || o[0]; };
// month by month: the last 12 months, empty months at the start left out
function repMonthRows(b, Rp) {
  const d = new Date(), out = []; for (let i = 0; i < 12; i++) { const f = new Date(d.getFullYear(), d.getMonth() - i, 1).getTime(), t = new Date(d.getFullYear(), d.getMonth() - i + 1, 1).getTime() - 1; const x = RReport.calc({ rows: Rp.rows, convs: Rp.convs, day: leadDate, from: f, to: t, fresh: wkUntouched }); out.push({ m: new Date(f).toLocaleString('en-IN', { month: 'long', year: 'numeric' }), x }); }
  while (out.length > 1 && !out[out.length - 1].x.got.length && !out[out.length - 1].x.won.length && !out[out.length - 1].x.pays.length) out.pop();
  return out;
}
/* ---------- Clients & payments: every won client in one live table ---------- */
const PROJ = ['Not started', 'In progress', 'On hold', 'Delivered'];
// the real date a lead came in: the fixed Date master column (from the client's sheet) if filled, else when it was added to the CRM
function leadDate(r) { const f = mcolsOf(r.businessId).find(x => x.fx === 'date'), v0 = f ? String((r.m || {})[f.id] || '').trim() : ''; if (v0) { const m = v0.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || v0.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (m) { const d = m[1].length === 4 ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(+m[3], +m[2] - 1, +m[1]); if (!isNaN(d)) return d.getTime(); } } return r.added || null; }
// monthly charge on a client: months from the start month, for N months or with no end; which months are received; the next one to collect
const mKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
function mPlan(c, now) {
  if (!c.monthly || !c.monthlyFrom) return null;
  const st = new Date(c.monthlyFrom), day = st.getDate(), paid = new Set(c.monthlyPaid || []), N = c.monthlyMonths || null, cur = mKey(now);
  const due = i => { const d = new Date(st.getFullYear(), st.getMonth() + i, 1), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return d.getTime(); };
  let next = null;
  for (let i = 0; N == null || i < N; i++) { const t = due(i), k = mKey(t); if (!paid.has(k)) { next = { t, k }; break; } if (k > cur && i > 600) break; if (i > 1200) break; }
  return { amt: c.monthly, N, got: paid.size, next, total: N ? c.monthly * N : null, done: N != null && paid.size >= N };
}
function dueTag(t, now) { const d = Math.round((t - sod(now)) / DAY); return d < 0 ? ['bad', `Overdue by ${-d} day${d === -1 ? '' : 's'}`] : d === 0 ? ['bad', 'Collect today'] : d <= 5 ? ['warn', `Collect in ${d} day${d === 1 ? '' : 's'}`] : ['mute', `${d} days left to collect`]; }
const mFields = c => `<div class="f full cvsec">Monthly charge (optional)</div>
   <label class="f">Every month (₹)<input class="inp" type="number" min="0" id="cvM" value="${c && c.monthly != null ? c.monthly : ''}" placeholder="e.g. 5000"></label>
   <label class="f">First month due on<input class="inp" type="date" id="cvMd" value="${c && c.monthlyFrom ? ymd(c.monthlyFrom) : ''}"></label>
   <label class="f">For how long<select class="sel" id="cvMn">${[['', 'No end (until stopped)'], ['3', '3 months'], ['6', '6 months'], ['12', '1 year'], ['24', '2 years'], ['36', '3 years'], ['60', '5 years']].concat(c && c.monthlyMonths && ![3, 6, 12, 24, 36, 60].includes(c.monthlyMonths) ? [[String(c.monthlyMonths), c.monthlyMonths + ' months']] : []).map(([x, l]) => `<option value="${x}" ${String((c && c.monthlyMonths) || '') === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label><span></span>`;
function vClients(b) {
  const cu = cur(b.id), now = Date.now(), U2 = UI.cl2 = UI.cl2 || { q: '', f: '' }, mc = mcolsOf(b.id), fx = f => mc.find(x => x.fx === f);
  const fB = fx('business'), fC = fx('category');
  let L = V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active').map(c => { const r = RW(c.rid) || {}, paid = c.paidFull ? c.value : (c.payInit || 0), rem = c.paidFull ? 0 : (c.payRem != null ? c.payRem : Math.max(0, (c.value || 0) - paid));
    return { c, r, paid, rem, late: rem > 0 && c.payRemAt && c.payRemAt < now, dlate: c.deadline && c.deadline < now && c.proj !== 'Delivered' }; });
  const q = U2.q.trim().toLowerCase();
  if (q) L = L.filter(x => [x.r.name, x.r.phone, fB && (x.r.m || {})[fB.id], uname(x.c.by), uname(x.c.apptBy)].join(' ').toLowerCase().includes(q) || telHit(q, x.r.phone));
  const allL = L; if (U2.nm) L = L.filter(x => x.c.rid === U2.nm);
  if (U2.ps) L = L.filter(x => (x.c.proj || 'Not started') === U2.ps);
  if (U2.by) L = L.filter(x => x.c.by === U2.by || x.c.apptBy === U2.by);
  if (U2.d) { const sd = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, t0 = sd(now), DAYMS = 864e5, mo = new Date(t0); mo.setDate(1);
    const pm = new Date(mo); pm.setMonth(pm.getMonth() - 1);
    const [from, to] = U2.d === 'today' ? [t0, now + 1] : U2.d === 'yday' ? [t0 - DAYMS, t0] : U2.d === '7' ? [t0 - 6 * DAYMS, now + 1] : U2.d === '30' ? [t0 - 29 * DAYMS, now + 1] : U2.d === 'month' ? [mo.getTime(), now + 1] : U2.d === 'lastmonth' ? [pm.getTime(), mo.getTime()]
      : [U2.df ? new Date(U2.df + 'T00:00').getTime() : 0, U2.dt ? new Date(U2.dt + 'T00:00').getTime() + DAYMS : 9e15];
    L = L.filter(x => x.c.at >= from && x.c.at < to); }
  if (U2.f === 'due') L = L.filter(x => x.rem > 0); if (U2.f === 'late') L = L.filter(x => x.late || x.dlate); if (U2.f === 'open') L = L.filter(x => x.c.proj !== 'Delivered'); if (U2.f === 'done') L = L.filter(x => x.c.proj === 'Delivered');
  L.sort((a, c) => (c.late - a.late) || ((a.c.payRemAt || 9e15) - (c.c.payRemAt || 9e15)));
  const all = V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active'), tv = sum(all, c => c.value || 0), rc = sum(all, c => c.paidFull ? c.value : (c.payInit || 0));
  const k = (l, v2, s2, cls) => `<div class="kpi ${cls || ''}"><small>${l}</small><b>${v2}</b><span>${s2}</span></div>`;
  const remAll = Math.max(0, tv - rc), lateN = L.filter(x => x.late).length;
  const mode = U2.mode || 'cards', dd = x => Math.max(0, Math.round(x / DAY));
  const pr = c => (c.proj || 'Not started').replace(/ /g, '');
  const projSel = c => `<select class="sel sm clproj p-${pr(c)}" data-act="clproj" data-id="${esc(c.id)}" aria-label="Project status">${PROJ.map(x => `<option ${(c.proj || 'Not started') === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
  const bar = (paid, val) => { const pc = val ? Math.min(100, Math.round(paid / val * 100)) : 0; return `<div class="clbar" title="${pc}% received"><i style="width:${pc}%"></i></div>`; };
  const steps = (c, r) => { const ld = leadDate(r), ap = (V8L(S.appts).filter(a => a.rid === c.rid).sort((a1, a2) => a1.at - a2.at)[0] || {}).at;
    const S2 = [['Lead came', ld, false], ['Appointment', ap, false], ['Closed', c.at, false], ['Deadline', c.deadline, c.deadline && c.deadline < now && c.proj !== 'Delivered'], ['Completed', c.doneAt, false]];
    return `<div class="cltl">${S2.map(([l, t, bad]) => `<div class="st ${t ? 'on' : ''} ${bad ? 'bad' : ''}"><i></i><small>${l}</small><b>${t ? esc(fD(t)) : '—'}</b></div>`).join('')}</div>
     <div class="small muted cldays">${ld ? `${dd(c.at - ld)} days to close` : ''}${c.doneAt ? ` · ${dd(c.doneAt - c.at)} days to deliver${c.deadline ? (c.doneAt <= c.deadline + DAY ? ' · <span class="pill ok">on time</span>' : ' · <span class="pill warn">late</span>') : ''}` : ''}</div>`; };
  const acts = (c, rem) => `${rem > 0 ? `<button class="btn xs pri" data-act="clpaid" data-id="${esc(c.id)}" title="Mark the remaining payment as received">✓ Received</button>` : ''}<button class="btn xs" data-act="cvplan" data-id="${esc(c.id)}" data-r="${esc(c.rid)}">Edit</button><button class="btn xs" data-act="opm" data-id="${esc(c.rid)}" title="Open in the master sheet">Open</button>${canMaster(c.bid) ? `<button class="btn xs" data-act="clmaster" data-id="${esc(c.rid)}" title="Show this client's row in the master sheet">Master sheet</button>` : ''}`;
  const clDue = (c, rem, cu) => { const mp = mPlan(c, now), out = [];
    if (rem > 0) out.push(c.payRemAt ? [c.payRemAt, `Remaining ${money(rem, cu)}`, ''] : [null, `Remaining ${money(rem, cu)} · no date set`, '']);
    if (mp && mp.next) out.push([mp.next.t, `Monthly ${money(mp.amt, cu)} · ${esc(new Date(mp.next.t).toLocaleString('en-IN', { month: 'short', year: 'numeric' }))}`, `<button class="btn xs pri" data-act="clmpaid" data-id="${esc(c.id)}" data-k="${mp.next.k}">✓ Month received</button>`]);
    const mline = mp ? `<div class="small muted">Monthly ${money(mp.amt, cu)} · ${mp.got} of ${mp.N ? mp.N + ' months' : '∞ (no end)'} received${mp.N ? ` · final total ${money((c.value || 0) + mp.total, cu)}` : ` · deal ${money(c.value || 0, cu)} + ${money(mp.amt, cu)}/month`}</div>` : '';
    if (!out.length) return `<div class="cldue ok">✓ All payments received</div>${mline}`;
    return out.map(([t, l, btn]) => { const [cls, tx] = t ? dueTag(t, now) : ['warn', 'Set a due date']; return `<div class="cldue ${cls}"><b>⏱ ${tx}</b><span>${l}${t ? ' · due ' + esc(fD(t)) : ''}</span>${btn}</div>`; }).join('') + mline; };
  const money2 = (l, v2, cls) => `<div class="clm ${cls || ''}"><small>${l}</small><b>${v2}</b></div>`;
  const row = ({ c, r, paid, rem, late }) => `<div class="clr ${late ? 'late' : ''}">
     <div class="clh"><span class="fav">${esc(String(r.name || r.phone || '?').replace(/^[~\s]+/, '').slice(0, 1).toUpperCase())}</span><div class="fc2n"><button class="lnk" data-act="opm" data-id="${esc(c.rid)}" title="Open in the master sheet">${esc(r.name || r.phone || '(no name)')}</button><small>${esc(r.phone || '')}${fB && (r.m || {})[fB.id] ? ' · ' + esc(r.m[fB.id]) : ''}${fC && (r.m || {})[fC.id] ? ' · ' + esc(r.m[fC.id]) : ''}</small></div></div>
     <div class="clmon">${money2('Budget', r.budget != null ? money(r.budget, cu) : '—', 'mute')}${money2('Deal', c.value != null ? money(c.value, cu) : '—')}${money2('Received', money(paid, cu), 'ok')}${money2(rem > 0 ? 'Remaining' + (c.payRemAt ? ' · due ' + fD(c.payRemAt) : '') : 'Remaining', rem > 0 ? money(rem, cu) : 'Paid ✓', rem > 0 ? (late ? 'bad' : 'warn') : 'ok')}${bar(paid, c.value)}</div>
     <div class="clmid">${steps(c, r)}</div>
     <div class="clside">${projSel(c)}<div class="small muted">Closed by <b>${esc(uname(c.by))}</b>${c.apptBy ? ` · booked by <b>${esc(uname(c.apptBy))}</b>` : ''}</div><div class="clacts">${acts(c, rem)}</div></div></div>`;
  const card = ({ c, r, paid, rem, late }) => `<div class="clc ${late ? 'late' : ''}">
     <div class="clh"><span class="fav">${esc(String(r.name || r.phone || '?').replace(/^[~\s]+/, '').slice(0, 1).toUpperCase())}</span><div class="fc2n"><button class="lnk" data-act="opm" data-id="${esc(c.rid)}" title="Open in the master sheet">${esc(r.name || r.phone || '(no name)')}</button><small>${esc(r.phone || '')}</small></div>${projSel(c)}</div>
     ${fB || fC ? `<div class="fchips">${fB && (r.m || {})[fB.id] ? `<span class="fpill">${esc(r.m[fB.id])}</span>` : ''}${fC && (r.m || {})[fC.id] ? `<span class="fpill st">${esc(r.m[fC.id])}</span>` : ''}</div>` : ''}
     <div class="clgrid">${money2('Budget', r.budget != null ? money(r.budget, cu) : '—', 'mute')}${money2('Deal value', c.value != null ? money(c.value, cu) : '—')}${money2('Received', money(paid, cu), 'ok')}${money2('Remaining', rem > 0 ? money(rem, cu) : 'Paid ✓', rem > 0 ? (late ? 'bad' : 'warn') : 'ok')}</div>
     ${bar(paid, c.value)}${clDue(c, rem, cu)}
     ${steps(c, r)}
     <div class="small muted">Closed by <b>${esc(uname(c.by))}</b>${c.apptBy ? ` · booked by <b>${esc(uname(c.apptBy))}</b>` : ''}</div>
     <div class="clacts">${acts(c, rem)}</div></div>`;
  return `<div class="kpis">${k('Live clients', num(all.length), all.filter(c => c.proj !== 'Delivered').length + ' projects open')}${k('Total deal value', money(tv, cu), 'final deal values')}${k('Received', money(rc, cu), tv ? Math.round(rc / tv * 100) + '% collected' : '—')}${k('Remaining', money(remAll, cu), lateN + ' payment' + (lateN === 1 ? '' : 's') + ' overdue', lateN ? 'warn' : '')}${k('Delivered', num(all.filter(c => c.proj === 'Delivered').length), 'projects completed')}</div>
   ${wonTodo(b)}<div class="fubar card"><div class="search">${ic('search')}<input class="inp" placeholder="Search client, phone, POC…" value="${esc(U2.q)}" data-act="clq"></div>
    <select class="sel sm" data-act="clf">${[['', 'All clients'], ['due', 'Payment remaining'], ['late', 'Overdue (payment or deadline)'], ['open', 'Project not delivered'], ['done', 'Delivered']].map(([x, l]) => `<option value="${x}" ${U2.f === x ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="sel sm" data-act="clf2" data-v="nm" aria-label="Client"><option value="">All client names</option>${allL.slice().sort((x, y) => String(x.r.name || '').localeCompare(String(y.r.name || ''))).map(x => `<option value="${esc(x.c.rid)}" ${U2.nm === x.c.rid ? 'selected' : ''}>${esc(String(x.r.name || x.r.phone || '(no name)').replace(/^[~\s]+/, ''))}</option>`).join('')}</select>
    <select class="sel sm" data-act="clf2" data-v="ps" aria-label="Project status"><option value="">Any project status</option>${PROJ.map(x => `<option ${U2.ps === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <select class="sel sm" data-act="clf2" data-v="d" aria-label="Closed date"><option value="">Closed: any time</option>${[['today', 'Closed today'], ['yday', 'Closed yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Custom dates…']].map(([x, l]) => `<option value="${x}" ${U2.d === x ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${U2.d === 'custom' ? `<input type="date" class="inp sm" style="width:140px" data-act="clf2" data-v="df" value="${esc(U2.df || '')}" aria-label="From"><input type="date" class="inp sm" style="width:140px" data-act="clf2" data-v="dt" value="${esc(U2.dt || '')}" aria-label="To">` : ''}
    <select class="sel sm" data-act="clf2" data-v="by" aria-label="Closed or booked by"><option value="">Everyone</option>${people(b.id).map(u => `<option value="${esc(u.id)}" ${U2.by === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
    ${U2.f || U2.ps || U2.d || U2.by || U2.q ? '<button class="btn sm ghost" data-act="clclear">Clear filters</button>' : ''}<span class="sp"></span><span class="small muted">${L.length} client${L.length === 1 ? '' : 's'}</span>
    <div class="seg" role="group" aria-label="Layout"><button class="${mode === 'rows' ? 'on' : ''}" data-act="clmode" data-v="rows">Records</button><button class="${mode === 'cards' ? 'on' : ''}" data-act="clmode" data-v="cards">Cards</button></div></div>
   ${!L.length ? '<div class="card"><div class="empty">No won clients yet — open a lead and press <b>Mark converted</b>.</div></div>' : mode === 'cards' ? `<div class="clcards">${L.map(card).join('')}</div>` : `<div class="cllist">${L.map(row).join('')}</div>`}`;
}

function vRep(b) {
  const Rp = report(b), u = UI.rep, cur = b.currency, M = Rp.money, pc = x => x == null ? '—' : x + '%', S1 = (l, k) => sum(l, x => x[k]);
  const sel = (f, list) => `<select class="sel" data-act="rf" data-v="${f}">${list.map(([x, l]) => `<option value="${esc(x)}" ${u[f] === x ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const kpi = (l, v2, sub, cls) => `<div class="kpi ${cls || ''}"><small>${l}</small><b>${v2}</b><span>${sub}</span></div>`;
  const tbl = (rows, h) => { const W = S1(rows, 'won'), X = S1(rows, 'lost'); return `<div class="scroll" style="max-height:460px;overflow:auto"><table class="t stk"><thead><tr><th>${esc(h)}</th><th class="num">Leads</th><th class="num" title="Status is New, nobody updated the lead and no comment is written">Not contacted</th><th class="num">Won</th><th class="num">Lost</th><th class="num" title="Won ÷ (won + lost)">Win rate</th>${M ? '<th class="num">Deal value</th>' : ''}</tr></thead><tbody>${rows.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${num(x.leads)}</td><td class="num">${num(x.fresh)}</td><td class="num">${num(x.won)}</td><td class="num">${num(x.lost)}</td><td class="num">${pc(x.rate)}</td>${M ? `<td class="num">${money(x.val, cur)}</td>` : ''}</tr>`).join('') || `<tr><td colspan="7"><div class="empty">Nothing in this period</div></td></tr>`}</tbody>${rows.length ? `<tfoot><tr><th>Total</th><th class="num">${num(S1(rows, 'leads'))}</th><th class="num">${num(S1(rows, 'fresh'))}</th><th class="num">${num(W)}</th><th class="num">${num(X)}</th><th class="num">${W + X ? Math.round(W / (W + X) * 100) + '%' : '—'}</th>${M ? `<th class="num">${money(S1(rows, 'val'), cur)}</th>` : ''}</tr></tfoot>` : ''}</table></div>`; };
  const card = (h, body, right, c) => `<div class="card p0 rpt c-${c}"><div class="ch rph"><h2>${h}</h2><span class="sp"></span>${right || ''}</div>${body}</div>`;
  const by = repBy(b), mo = repMonthRows(b, Rp), cost = Rp.spend + Rp.ecost, tn = Rp.got.length;
  return `<div class="rpx"><div class="toolbar" style="padding-top:0">${sel('range', [['today', 'Today'], ['yesterday', 'Yesterday'], ['d7', 'Last 7 days'], ['week', 'This week'], ['lastweek', 'Last week'], ['d30', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['all', 'All time'], ['custom', 'Custom dates']])}
   ${u.range === 'custom' ? `<input class="inp" type="date" data-act="rf" data-v="from" value="${esc(u.from)}"><input class="inp" type="date" data-act="rf" data-v="to" value="${esc(u.to)}">` : ''}${canManage(b.id) ? sel('ow', [['', 'All POCs'], ['-', 'Unassigned'], ...assignable(b.id).map(x => [x.id, x.name])]) : ''}${['category', 'business'].map(f => { const x = mcolsOf(b.id).find(m => m.fx === f); if (!x) return ''; const vals = [...new Set([...(x.options || []), ...rowsOf(b.id).map(r => String((r.m || {})[x.id] || '').trim()).filter(Boolean)])].sort((a, c2) => a.localeCompare(c2)); return sel(f === 'category' ? 'fc' : 'fb', [['', 'All ' + x.name.toLowerCase()], ['-', '(not filled)'], ...vals.map(o => [o, o])]); }).join('')}
   <span class="sp"></span><button class="btn sm" data-act="repcopy" data-id="${b.id}">Copy</button><button class="btn sm pri" data-act="repcsv" data-id="${b.id}">${ic('down')}Download report</button></div>
  <div class="ch" style="margin:0 0 8px"><h2>${esc(Rp.label)}</h2><span class="muted small">${Rp.all ? '' : `${esc(fDs(Rp.from))} – ${esc(fDs(Rp.to))} · `}each lead counts on its own date, not on the day it was uploaded${Rp.noDate ? ` · ${num(Rp.noDate)} without a date count on the upload day` : ''}</span></div>
  <div class="kpis rpk">${kpi('Leads', num(Rp.leads.length), `without ${num(Rp.junk)} junk and ${num(Rp.repeated)} repeated`, 'c-blue')}${kpi('Not contacted yet', num(Rp.fresh), Rp.leads.length ? Math.round(Rp.fresh / Rp.leads.length * 100) + '% of these leads' : '—', 'c-amber')}${kpi('Won', num(Rp.won.length), 'closed in this period', 'c-green')}${kpi('Lost', num(Rp.lost.length), 'closed in this period', 'c-red')}${kpi('Win rate', pc(Rp.rate), 'won ÷ (won + lost)', 'c-purple')}</div>
  ${M ? `<div class="kpis rpk rpmoney">${kpi('Deal value', money(Rp.value, cur), Rp.noValue ? `<button class="lnk" data-act="gotab" data-v="clients">${num(Rp.noValue)} won without a deal value: add it</button>` : 'of the won deals', 'c-teal')}${kpi('Received', money(Rp.received, cur), 'money that came in, in this period', 'c-green')}${kpi('Still to receive', money(Rp.remaining, cur), 'from all clients, as of today', 'c-orange')}${cost ? kpi('Marketing cost', money(cost, cur), Rp.leads.length ? money(cost / Rp.leads.length, cur) + ' per lead' : 'Meta and email', 'c-grey') : ''}</div>` : ''}
  <div class="card p0 rpt c-blue" style="margin-bottom:12px"><div class="ch rph"><h2>By month</h2></div><div class="scroll"><table class="t stk"><thead><tr><th>Month</th><th class="num">Leads</th><th class="num">Junk</th><th class="num">Repeated</th><th class="num">Won</th><th class="num">Lost</th>${M ? '<th class="num">Deal value</th><th class="num">Received</th>' : ''}</tr></thead><tbody>${mo.map(({ m, x }) => `<tr><td>${esc(m)}</td><td class="num"><b>${num(x.leads.length)}</b></td><td class="num">${num(x.junk)}</td><td class="num">${num(x.repeated)}</td><td class="num">${num(x.won.length)}</td><td class="num">${num(x.lost.length)}</td>${M ? `<td class="num">${money(x.value, cur)}</td><td class="num">${money(x.received, cur)}</td>` : ''}</tr>`).join('')}</tbody><tfoot><tr><th>Total</th>${[x => x.leads.length, x => x.junk, x => x.repeated, x => x.won.length, x => x.lost.length].map(f => `<th class="num">${num(sum(mo, q => f(q.x)))}</th>`).join('')}${M ? `<th class="num">${money(sum(mo, q => q.x.value), cur)}</th><th class="num">${money(sum(mo, q => q.x.received), cur)}</th>` : ''}</tr></tfoot></table></div></div>
  ${card('By team member', tbl(Rp.byP, 'Person'), '', 'purple')}
  <div class="g2" style="margin-top:12px">${card('By source', tbl(Rp.bySrc, 'Source'), '', 'teal')}
   ${card('By status', `<div class="scroll"><table class="t stk"><thead><tr><th>Status</th><th class="num">Rows</th><th class="num">Share</th></tr></thead><tbody>${Rp.bySt.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${num(x.n)}</td><td class="num">${Math.round(x.n / tn * 100)}%</td></tr>`).join('') || '<tr><td colspan="3"><div class="empty">Nothing in this period</div></td></tr>'}</tbody>${tn ? `<tfoot><tr><th>Total, with junk and repeated</th><th class="num">${num(tn)}</th><th class="num">100%</th></tr></tfoot>` : ''}</table></div>`, '', 'amber')}</div>
  <div style="margin-top:12px">${card('By ' + esc(by[1].toLowerCase()), tbl(Rp.byCol(by[0]), by[1]), `<label class="small muted row" style="gap:6px">Group by<select class="sel sm" data-act="rf" data-v="by">${repCols(b).map(([k, l]) => `<option value="${esc(k)}" ${k === by[0] ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`, 'green')}</div></div>`;
}
function repCsv(b) {
  const Rp = report(b), M = Rp.money, by = repBy(b), pc = x => x == null ? '' : x + '%', H = h => [h, 'Leads', 'Not contacted', 'Won', 'Lost', 'Win rate', ...(M ? ['Deal value'] : [])], T = (h, l) => toCsv(H(h), l.map(x => [x.name, x.leads, x.fresh, x.won, x.lost, pc(x.rate), ...(M ? [x.val] : [])]));
  const top = [['Report', b.name], ['Period', Rp.label + (Rp.all ? '' : ` (${fD(Rp.from)} - ${fD(Rp.to)})`)], ['Leads', Rp.leads.length], ['Junk', Rp.junk], ['Repeated', Rp.repeated], ['Not contacted yet', Rp.fresh], ['Won', Rp.won.length], ['Lost', Rp.lost.length], ['Win rate', pc(Rp.rate)], ...(M ? [['Deal value', Rp.value], ['Received in this period', Rp.received], ['Still to receive (today)', Rp.remaining]] : [])];
  return top.map(x => x.map(csvq).join(',')).join('\r\n') + '\r\n\r\n' + toCsv(['Month', 'Leads', 'Junk', 'Repeated', 'Won', 'Lost', ...(M ? ['Deal value', 'Received'] : [])], repMonthRows(b, Rp).map(({ m, x }) => [m, x.leads.length, x.junk, x.repeated, x.won.length, x.lost.length, ...(M ? [x.value, x.received] : [])]))
    + '\r\n\r\n' + T('Team member', Rp.byP) + '\r\n\r\n' + T('Source', Rp.bySrc) + '\r\n\r\n' + toCsv(['Status', 'Rows'], Rp.bySt.map(x => [x.name, x.n])) + '\r\n\r\n' + T(by[1], Rp.byCol(by[0]));
}

/* ---------------- settings ---------------- */
// one admin option: what it does + two choices; saved at once
const optRow = (b, k, title, hint, val, on, off) => `<div class="row optrow" style="gap:12px;flex-wrap:wrap;padding:10px 0"><div style="flex:1;min-width:240px"><b>${title}</b><div class="hint">${hint}</div></div><div class="seg" role="group" aria-label="${title}">${[[true, on], [false, off]].map(([x, l]) => `<button class="${val === x ? 'on' : ''}" aria-pressed="${val === x}" data-act="bizopt" data-id="${b.id}" data-k="${k}" data-v="${x ? 1 : 0}">${l}</button>`).join('')}</div></div>`;
const optSee = b => optRow(b, 'own', 'Team members see', b.staffAll === true ? 'Every lead in the sheets they can open, also leads of other people. Admins and managers always see everything.' : 'Only the leads assigned to them. Unassigned leads and other people’s leads stay hidden in every sheet, the master sheet and WhatsApp. Admins and managers always see everything.', b.staffAll !== true, 'Only their own leads', 'All leads in their sheets');
const optSheets = b => optRow(b, 'staffSheets', 'Assigned leads in sheets', b.staffSheets === false ? 'Team members find their leads in the master sheet only. Sheets open only for people who have sheet access.' : 'When you give a lead to a team member, its sheet opens for them too, with only their own leads in it.', b.staffSheets !== false, 'Show in the sheet too', 'Master sheet only');
const UPD_L = ['Update only', 'Edit, no clearing', 'Change everything'], UPD_TX = ['Comments, status, priority, category, follow-ups and empty cells. A filled name, phone, email or date cannot be changed, and nothing can be cleared.', 'Every field, also name, phone, email and date. A filled cell cannot be emptied.', 'Every field, and they can also clear cells.'];
const optUpd = b => { const lv = b.staffFull === true ? 2 : b.staffFull === false ? 0 : 1; return `<div class="row optrow" style="gap:12px;flex-wrap:wrap;padding:10px 0"><div style="flex:1;min-width:240px"><b>Team members can</b><div class="hint">${UPD_TX[lv]} A lead you give to someone opens for them by itself. Only admins delete leads. For one person you can choose something else in Permissions &amp; access → Employee access.</div></div><div class="seg" role="group" aria-label="Team members can">${UPD_L.map((l, k) => `<button class="${lv === k ? 'on' : ''}" aria-pressed="${lv === k}" data-act="bizopt" data-id="${b.id}" data-k="upd" data-v="${k}">${l}</button>`).join('')}</div></div>`; };
function vAdminOpts(b) {
  const team = bizUsers(b.id).filter(u => !u.disabled);
  return `<div class="card" style="margin-bottom:14px"><h2>Admin options</h2><p class="hint">Only admins see this. A change works at once for the whole team.</p>
   ${optSee(b)}
   ${optSheets(b)}
   ${optUpd(b)}
   ${optRow(b, 'waMonthly', 'WhatsApp sheet', b.waMonthly === false ? 'All chats go into one sheet.' : 'A new sheet starts by itself on the 1st of every month, with the same columns and access. People who wrote earlier stay in their month.', b.waMonthly !== false, 'New sheet every month', 'One sheet')}
   ${optRow(b, 'repMark', 'Same number again', b.repMark === false ? 'Nothing is marked. A WhatsApp contact who writes again only updates the first row.' : 'Every new lead is checked by phone number only, never by name. If the number is already in the master sheet, the new row gets the status Repeated. The first lead stays as it is.', b.repMark !== false, 'Mark as Repeated', 'Do not mark')}
   ${optRow(b, 'repCopy', 'Copy from the first lead', 'A new Repeated row goes to the person who has the first lead, also when its sheet names somebody else, and gets the comment, category and other details by itself. A person you choose by hand stays.', b.repCopy !== false, 'Copy comment and details', 'Do not copy')}
   ${optRow(b, 'repCol', 'Column “Same number in”', 'Shows in the master sheet and in every sheet where the other row with the same number is. Click it to open that row.', b.repCol !== false, 'Show', 'Hide')}
   <div class="optrow" style="padding:10px 0"><div class="row" style="gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><b>Row colours by status</b><div class="hint">Only the status decides the colour, in the master sheet and in every sheet: Won, Lost, Junk, Repeated and the others. A repeated lead that just came in stays white until somebody changes it. Click a colour to change it; it is saved at once. A colour given to one row by hand stays.</div></div><div class="seg" role="group" aria-label="What gets the colour" style="margin:0">${[[0, 'Full row'], [1, 'Only the Status cell']].map(([k, l]) => `<button class="${(b.stCell === true) === !!k ? 'on' : ''}" aria-pressed="${(b.stCell === true) === !!k}" data-act="bizopt" data-id="${b.id}" data-k="stCell" data-v="${k}">${l}</button>`).join('')}</div><button class="btn sm" data-act="stcolreset" data-id="${b.id}">Standard colours</button></div>${stColBox(b)}</div>
   ${b.rarevo ? optRow(b, 'waAuto', 'New WhatsApp chats', 'New chats are added to the WhatsApp sheet every minute.', b.waAuto !== false, 'Add to the CRM', 'Do not add') : ''}
   <div class="row optrow" style="gap:12px;flex-wrap:wrap;padding:10px 0"><div style="flex:1;min-width:240px"><b>Logins</b><div class="hint">${team.length} login${team.length === 1 ? '' : 's'} in this business. Signing the team out ends every session except yours; they sign in again with the same password.</div></div><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-go="/b/${b.id}/team">Team &amp; logins</button><button class="btn sm" data-go="/b/${b.id}/permissions">Permissions</button><button class="btn sm danger" data-act="signoutteam" data-id="${b.id}">Sign out the team</button></div></div></div>`;
}
function vSet(b) {
  if (!canManage(b.id)) return '<div class="empty">Only the business admin can change settings.</div>';
  const a = b.assign || { mode: 'manual', pool: [] }, owners = bizUsers(b.id).filter(u => u.role === 'owner'), tp = themePref(), sc = sbCollapsed();
  const app = `<div class="card setapp" style="margin-bottom:14px"><div class="setrow"><div><h2>Appearance</h2><p class="hint">Saved for your login on this browser. Changes apply instantly.</p></div>
    <div><span class="small muted">Theme</span><div class="seg">${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'monitor', 'System']].map(([k, i, l]) => `<button class="${tp === k ? 'on' : ''}" data-act="settheme" data-v="${k}" aria-pressed="${tp === k}">${ic(i)}${l}</button>`).join('')}</div></div>
    <div><span class="small muted">Accent colour</span>${accentPicker()}</div>
    <div><span class="small muted">Sidebar</span><div class="seg"><button class="${!sc ? 'on' : ''}" data-act="sbset" data-v="0">Expanded</button><button class="${sc ? 'on' : ''}" data-act="sbset" data-v="1">Icons only</button></div></div>
    <div><span class="small muted">Account</span><div class="row" style="margin-top:6px"><button class="btn sm" data-act="pw">Change password</button><button class="btn sm" data-act="ucred" data-id="${S.me.id}">Sessions</button></div></div></div></div>`;
  return app + vAdminOpts(b) + `<div class="g2"><div class="stack"><div class="card stack"><h2>Business details</h2><div class="form">
   <label class="f">Name<input class="inp" id="bsName" value="${esc(b.name)}"></label><label class="f">Industry<input class="inp" id="bsInd" value="${esc(b.industry)}"></label>
   <div class="full wsec" style="margin:4px 0"><b>Business category</b>${catOf(b.mainCat) ? ` <span class="pill ok">${esc(catOf(b.mainCat).n)}${b.subCat ? ' · ' + esc(b.subCat) : ''}</span>` : ' <span class="pill warn">Not set</span>'}<div class="form" style="margin-top:6px">${catPicker('bsc', b.mainCat || '', b.subCat || '')}</div>
   <div class="row" style="margin-top:6px;gap:8px"><button class="btn sm pri" data-act="applycat" data-id="${b.id}">Apply category</button><span class="hint">Adds this category's master sheet columns and lead sources. Nothing you already have is removed or changed.</span></div>
   <div class="row" style="margin-top:6px;gap:8px"><button class="btn sm" data-act="mopts" data-id="${b.id}">Categories &amp; products…</button><button class="btn sm" data-act="modetect" data-id="${b.id}">Auto-detect existing rows</button><span class="hint">Add your own categories and products with keywords.</span></div></div>
   ${isSuper() ? `<label class="f">Status<select class="sel" id="bsSt">${['active', 'onboarding', 'paused'].map(s => `<option value="${s}" ${b.status === s ? 'selected' : ''}>${cap(s)}</option>`).join('')}</select></label>` : ''}<label class="f">Colour<input class="inp" type="color" id="bsCol" value="${esc(b.color)}" style="padding:2px"></label>
   <label class="f">WhatsApp number (shown on the card)<input class="inp" id="bsPh" value="${esc(b.phone || '')}"></label><label class="f">Currency<input class="inp" id="bsCur" value="${esc(b.currency || 'INR')}" maxlength="3"></label>
   <label class="f full">Default emails on every Google Calendar meeting<textarea class="inp" id="bsMeet" style="min-height:52px">${esc(b.meetEmails || '')}</textarea></label></div>
   <div><b class="small">Colour labels</b><div class="form" style="margin-top:6px">${COLORS.map(c => `<label class="row" style="gap:6px"><i class="cd" style="--c:var(--c-${c})"></i><input class="inp" style="flex:1" id="bsL-${c}" value="${esc((b.colorLabels || LABELS)[c])}"></label>`).join('')}</div></div>
   <div class="row"><button class="btn" data-act="bizlogo" data-id="${b.id}">${bav(b, 'sm')} Change logo…</button><span class="sp"></span><button class="btn pri" data-act="savebiz" data-id="${b.id}">Save details</button></div></div>
   <div class="card stack"><h2>Lead assignment</h2><label class="f">New leads from Meta, WhatsApp and uploads<select class="sel" id="asMode"><option value="round" ${a.mode === 'round' ? 'selected' : ''}>Share out round-robin between these people</option><option value="manual" ${a.mode !== 'round' ? 'selected' : ''}>Leave unassigned — business admin assigns</option></select></label>
    <div class="row">${assignable(b.id).filter(u => u.role !== 'super').map(u => `<label class="sw"><input type="checkbox" class="aspool" value="${esc(u.id)}" ${(a.pool || []).includes(u.id) ? 'checked' : ''}>${esc(u.name)}</label>`).join('') || '<span class="muted small">Add staff in the Team tab first</span>'}</div>
    <div class="row"><span class="sp"></span><button class="btn" data-act="saveassign" data-id="${b.id}">Save assignment</button></div></div></div>
  <div class="stack"><div class="card"><div class="ch"><h2>Client login</h2><span class="sp"></span><button class="btn sm pri" data-act="clientlogin" data-id="${b.id}">${ic('plus')}Create client login</button></div>
    <label class="f" style="margin-bottom:8px">Login page for ${esc(b.name)}<span class="row"><input class="inp" style="flex:1" readonly value="${esc(gateLink(b))}"><button class="btn" data-act="copyv" data-v="${esc(gateLink(b))}">Copy</button></span></label>${isSuper() ? `<label class="f" style="margin-bottom:8px">Link name<span class="row"><input class="inp" style="flex:1" id="bsSlug" value="${esc(b.slug)}"><button class="btn" data-act="saveslug" data-id="${b.id}">Save</button></span></label>` : ''}<p class="hint" style="margin-bottom:8px">The business admin signs in and sees only ${esc(b.name)} — its sheets, master sheet, follow-ups, WhatsApp, Meta, email marketing, reports and team. Nothing from other businesses.</p>
    <div class="list">${owners.map(u => `<div class="li"><span class="avatar sm" style="--c:#374151">${esc(ini(u.name))}</span><div class="tx"><b>${esc(u.name)}</b><small>Login ID <code>${esc(u.username)}</code> · ${u.lastLogin ? 'last sign-in ' + esc(rel(u.lastLogin)) : 'not signed in yet'}</small></div>${isSuper() ? `<button class="btn xs" data-act="viewas" data-id="${u.id}">${ic('eye')}Open as</button>` : ''}<button class="btn xs" data-act="resetpw" data-id="${u.id}">New password</button></div>`).join('') || '<div class="empty">No client login yet</div>'}</div></div>
   <div class="card"><h2 style="margin-bottom:6px">Connections</h2>${connLine(b, 'wa')}${connLine(b, 'meta')}<div class="row" style="margin-top:10px"><button class="btn sm" data-act="connect" data-id="${b.id}" data-v="wa">WhatsApp connection</button><button class="btn sm" data-act="connect" data-id="${b.id}" data-v="meta">Meta connection</button></div></div>
   ${isSuper() ? `<div class="card"><h2 style="margin-bottom:6px;color:var(--red)">Delete business</h2><p class="hint">Removes the business with all its sheets, records, spend and email results from the CRM. Nothing is deleted in Rarevo or Meta.</p><button class="btn danger sm" style="margin-top:8px" data-act="delbiz" data-id="${b.id}">Delete ${esc(b.name)}</button></div>` : ''}</div></div>`;
}
function connectCard(b, k) {
  if (!canManage(b.id)) return `<div class="card empty">${k === 'wa' ? 'WhatsApp' : 'Meta'} is not connected for this business yet. Ask the business admin to connect it.</div>`;
  return `<div class="card" style="margin-bottom:12px"><div class="row"><span class="dot off"></span><b>${k === 'wa' ? 'Rarevo WhatsApp is not connected' : 'Meta ads are not connected'}</b><span class="sp"></span><button class="btn pri sm" data-act="connect" data-id="${b.id}" data-v="${k}">${ic('link')}Connect ${k === 'wa' ? 'WhatsApp' : 'Meta'}</button></div><p class="hint" style="margin-top:6px">${k === 'wa' ? 'In Rarevo open Businesses → this business → CRM, copy the API URL, API key and API password, and paste them here. The CRM can only read, never change, Rarevo data.' : 'Connect the ad account to store daily spend, clicks and leads per campaign, and to import leads from Facebook/Instagram lead forms. You can also add spend manually below.'}</p></div>`;
}
function connectModal(bid, which) {
  const b = B(bid); which = which || 'wa';
  const c = which === 'wa' ? b.rarevo : b.meta;
  const st = c ? (c.status === 'error' ? `<div class="alert">Connected ${esc(fD(c.connectedAt))}, but the last check failed: ${esc(c.error)}<br><span class="small">${which === 'wa' ? 'Fix: in Rarevo, open this business → CRM and copy a fresh key and password (an expired WhatsApp token in Rarevo also stops data). If the CRM runs in Docker, use http://host.docker.internal instead of localhost.' : 'Fix: create a new System User access token in Meta Business Settings with ads_read and leads_retrieval, then paste it again.'}</span></div>` : `<div class="alert ok">Connected ${esc(fD(c.connectedAt))}${c.lastSync ? ' · last sync ' + esc(rel(c.lastSync)) : ' · not synced yet'}. Credentials stay saved until you disconnect.</div>`) : '';
  const tabs = `<div class="tabs" style="margin:-4px 0 12px">${[['wa', 'Rarevo WhatsApp'], ['meta', 'Meta ads']].map(([k, l]) => `<button class="${which === k ? 'on' : ''}" data-act="connect" data-id="${bid}" data-v="${k}">${l}</button>`).join('')}</div>`;
  const body = which === 'wa' ? `${tabs}${st}<div class="form"><label class="f full">API URL<input class="inp" id="cnUrl" value="${esc(c ? c.url : '')}" placeholder="http://localhost/api/crm/v1"></label>
     <label class="f">API key<input class="inp" id="cnKey" type="password" placeholder="${esc(c ? 'Saved ' + (c.keyHint || '') + ' — paste to replace' : 'rvk_live_…')}"></label><label class="f">API password<input class="inp" id="cnPw" type="password" placeholder="${c ? 'Saved — paste to replace' : ''}"></label></div>
     <div class="code" style="margin-top:12px">Where to find these: Rarevo → Businesses → ${esc(b.name)} → CRM → “Connect to CRM”.\nThe CRM sends on every GET request:\nAuthorization: Bearer &lt;API key&gt; · X-Api-Password: &lt;API password&gt;\nGET /summary · /contacts (paged) · /contacts/:number/messages</div>`
    : `${tabs}${st}<div class="form"><label class="f">Ad account ID<input class="inp" id="cnAct" value="${esc(c ? c.adAccountId : '')}" placeholder="act_1234567890"></label><label class="f">Facebook Page ID (for lead forms)<input class="inp" id="cnPage" value="${esc(c ? c.pageId : '')}"></label>
     <label class="f full">Access token<input class="inp" id="cnTok" type="password" placeholder="${esc(c ? 'Saved ' + (c.tokenHint || '') + ' — paste to replace' : 'System user token')}"></label><label class="f">Graph API version<input class="inp" id="cnVer" value="${esc(c ? c.version : 'v23.0')}"></label></div>
     <div class="code" style="margin-top:12px">Meta Business Settings → System users → Generate token.\nPermissions: ads_read, leads_retrieval, pages_show_list, pages_read_engagement, pages_manage_ads.\nThe token stays on your server and is never shown again.</div>`;
  modal('Connect · ' + b.name, body, `${c ? `<button class="btn danger" data-act="disconnect" data-id="${bid}" data-v="${which}">Disconnect</button>` : ''}<span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="saveconn" data-id="${bid}" data-v="${which}">${c ? 'Save & re-check' : 'Connect'}</button>`, { sub: which === 'wa' ? 'View-only link — the CRM reads this business’s WhatsApp contacts and chats from Rarevo' : 'Store ad spend and import lead-form leads', nofocus: !!c });
}

/* ---------------- follow-ups ---------------- */
function vFollow(bid) {
  if (!bid) return vFollowAll();
  const vt = `<div class="seg fuv" role="group" aria-label="Follow-up view"><button class="${UI.fuView !== 'sheet' ? 'on' : ''}" data-act="fuview" data-v="list">${ic('cal')}List</button><button class="${UI.fuView === 'sheet' ? 'on' : ''}" data-act="fuview" data-v="sheet">${ic('sheet')}Sheet</button><button class="${UI.fuView === 'cal' ? 'on' : ''}" data-act="fuview" data-v="cal">${ic('n_cal')}Calendar</button></div>`;
  if (UI.fuView === 'cal') return vt + `<div style="margin-top:10px">${vFuCal(bid)}</div>`;
  if (UI.fuView !== 'sheet') return vt + vFollowAll(bid);
  const sc = { bid, sid: 'master', cat: '', fu: true }, g = gs(sk(sc)), all = scopeRows(sc);
  return vt + `<div class="xl ${UI.fs ? 'fs' : ''}"><div class="xlcats"><div class="chips">${FUW.map(([k, l]) => `<button class="chip ${g.fw === k ? 'on' : ''}" data-act="fuw" data-g="${esc(sk(sc))}" data-v="${k}">${l} <span class="n">${all.filter(r => fuMatch(r, k)).length}</span></button>`).join('')}</div><span class="sp"></span><span class="small muted">Reminder 30 min before · set the date in “Next follow-up”</span></div>${grid(sc)}</div>`;
}
function vFollowAll(bid) {
  const now = Date.now(), t = sod(now), f = UI.fu, biz = bid || f.biz, q = String(f.q || '').toLowerCase().trim();
  const base = S.rows.filter(r => r.followUp && (!biz || r.businessId === biz) && (!f.ow || (f.ow === '-' ? !r.owner : r.owner === f.ow)) && (canEdit(r) || isViewer()) && (!q || (r.name + ' ' + r.phone + ' ' + r.email + ' ' + r.notes).toLowerCase().includes(q) || telHit(q, r.phone)));
  const done = base.filter(r => r.fuDone).sort((a, b) => b.fuDone - a.fuDone).slice(0, 50);
  const items = base.filter(r => !r.fuDone).sort((a, b) => a.followUp - b.followUp);
  const G = [['Overdue', r => r.followUp < now], ['Next 30 minutes', r => r.followUp < now + 30 * MIN], ['Later today', r => r.followUp < t + DAY], ['Tomorrow', r => r.followUp < t + 2 * DAY], ['This week', r => r.followUp < t + 7 * DAY], ['Later', () => true]];
  const used = new Set(), groups = G.map(([l, fn]) => { const g = items.filter(r => !used.has(r.id) && fn(r)); g.forEach(r => used.add(r.id)); return [l, g]; }).filter(([, g]) => g.length);
  if (f.show === 'done') groups.splice(0, groups.length, ['Completed (latest 50)', done]);
  const cnt = { over: items.filter(r => r.followUp < now).length, today: items.filter(r => r.followUp >= now && r.followUp < t + DAY).length, up: items.filter(r => r.followUp >= t + DAY).length, done: done.length };
  const people = bid ? assignable(bid) : S.users, m = bid ? canManage(bid) : isSuper();
  return `<div class="kpis" style="margin-top:10px"><div class="kpi ${cnt.over ? 'warn' : ''}"><small>Overdue</small><b>${num(cnt.over)}</b></div><div class="kpi"><small>Later today</small><b>${num(cnt.today)}</b></div><div class="kpi"><small>Upcoming</small><b>${num(cnt.up)}</b></div><div class="kpi" data-act="fuf2" data-v="${f.show === 'done' ? '' : 'done'}" style="cursor:pointer"><small>Completed</small><b>${num(cnt.done)}</b><span>${f.show === 'done' ? 'click to show open' : 'click to show'}</span></div></div>
   <div class="ph"><div class="t"><p>One reminder 30 minutes before each follow-up (grouped when several are due) while the CRM is open.</p></div>
   <div class="row"><input class="inp sm search" type="search" placeholder="Search lead, phone, notes…" data-act="fuq" value="${esc(f.q || '')}" aria-label="Search follow-ups">${bid ? '' : `<select class="sel" data-act="fuf" data-v="biz"><option value="">All businesses</option>${S.businesses.map(b => `<option value="${esc(b.id)}" ${f.biz === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>`}${m ? `<select class="sel" data-act="fuf" data-v="ow"><option value="">Everyone</option>${people.map(u => `<option value="${esc(u.id)}" ${f.ow === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>` : ''}</div></div>
  ${fuBoard(groups, bid, now)}`;
}
/* ---------------- website & forms ---------------- */
const crmBase = () => location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
const formLink = f => appLink() + '#/f/' + f.id;
function vWeb(b) {
  if (!canManage(b.id)) return '<div class="empty">Only the business admin can manage the website connection.</div>';
  const w = b.web || {}, snippet = `<script src="${crmBase()}/embed.js" data-key="${w.key}" async></script>`;
  const forms = (S.forms || []).filter(f => f.businessId === b.id), local = /localhost|127\.0\.0\.1/.test(location.hostname);
  return `<div class="g2"><div class="stack">
   <div class="card stack"><div class="row"><h2 style="flex:1">${ic('globe')} Website plugin</h2><label class="sw"><input type="checkbox" data-act="webon" data-id="${b.id}" ${w.enabled ? 'checked' : ''}>Collecting</label></div>
    <p class="hint">Every form filled on the website (contact, enquiry, sign-up, checkout) is added to a sheet automatically. The same person is updated, never duplicated.</p>
    <div class="kpis" style="margin:0"><div class="kpi"><small>Received from website</small><b>${num(w.count || 0)}</b><span>${w.lastAt ? 'last ' + esc(rel(w.lastAt)) : 'nothing yet'}</span></div><div class="kpi"><small>Website records in CRM</small><b>${num(rowsOf(b.id).filter(r => r.source === 'Website').length)}</b><span>source “Website”</span></div></div>
    <label class="f">Save new website leads into<select class="sel" data-act="websheet" data-id="${b.id}">${sheetsOf(b.id).map(x => `<option value="${esc(x.id)}" ${(w.sheetId || sheetsOf(b.id)[0].id) === x.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.category)}</option>`).join('')}</select></label>
    <label class="f">Website key<span class="row"><input class="inp" style="flex:1" readonly value="${esc(w.key)}"><button class="btn" data-act="copyv" data-v="${esc(w.key)}">Copy</button><button class="btn" data-act="newkey" data-id="${b.id}" title="Old key stops working">New key</button></span></label>
    ${local ? `<div class="alert info" style="margin:0">The CRM is running on <b>localhost</b>. A live website can only send leads when the CRM has a public address (for example <code>https://crm.rarevo.in</code>). You can still test from this computer.</div>` : ''}
    <div class="row"><button class="btn" data-act="webtest" data-id="${b.id}">Send a test lead</button><span class="hint">Adds “Website test” to the sheet so you can see it working.</span></div></div>
   <div class="card stack"><h2>1 · Any website (HTML, Shopify, Wix, Webflow, custom)</h2><p class="hint">Paste this just before <code>&lt;/body&gt;</code> on every page. All forms are captured; the forms keep working as before.</p><div class="code">${esc(snippet)}</div><div><button class="btn sm" data-act="copyv" data-v="${esc(snippet)}">Copy code</button></div>
    <p class="hint">Only some forms? add <code>data-forms=".contact-form"</code>. Skip a form: add <code>data-crm-ignore</code> to it.</p></div>
   <div class="card stack"><h2>2 · WordPress / WooCommerce plugin</h2><ol class="steps"><li>Download the plugin and upload it in WordPress → Plugins → Add New → Upload Plugin, then Activate.</li><li>Open Settings → RAREVO CRM and paste the CRM address <code>${esc(crmBase())}</code> and the website key.</li><li>Press <b>Send a test lead</b>, then <b>Sync existing users now</b> — every user and WooCommerce customer already on the site comes into the sheet.</li></ol>
    <p class="hint">Works with Contact Form 7, WPForms, Elementor forms, Gravity Forms, Fluent Forms, new user sign-ups and WooCommerce orders.</p><div><a class="btn sm pri" href="downloads/rarevo-crm-connector.zip" download>${ic('down')}Download WordPress plugin</a></div></div>
  </div>
  <div class="stack"><div class="card"><div class="ch"><h2>${ic('form')} Forms</h2><span class="sp"></span><button class="btn sm pri" data-act="newform" data-id="${b.id}">${ic('plus')}Create form</button></div>
   <p class="hint" style="margin-bottom:8px">Build a form, share its link on WhatsApp, Instagram or ads, or embed it on any website. Every answer becomes a row in the sheet you choose.</p>
   <div class="list">${forms.map(f => `<div class="li" style="align-items:flex-start"><span class="ni" style="background:${esc(f.color)}22;color:${esc(f.color)}">${ic('form')}</span><div class="tx"><b>${esc(f.name)} ${f.active ? '<span class="pill ok">Live</span>' : '<span class="pill">Closed</span>'}</b><small>${f.fields.length} questions · into “${esc((SH(f.sheetId) || {}).name || '?')}” · ${num(f.submissions || 0)} responses${f.lastAt ? ' · last ' + esc(rel(f.lastAt)) : ''}</small>
     <div class="row" style="margin-top:6px"><button class="btn xs" data-act="editform" data-id="${f.id}">Edit</button><button class="btn xs" data-act="copyv" data-v="${esc(formLink(f))}">${ic('link')}Copy link</button><a class="btn xs" href="${esc(formLink(f))}" target="_blank" rel="noopener">Open</a><button class="btn xs" data-act="copyv" data-v="${esc(`<iframe src="${formLink(f)}" style="width:100%;height:720px;border:0" title="${f.title}"></iframe>`)}">Embed code</button><a class="btn xs" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(f.title + ' ' + formLink(f))}">${ic('wa')}Share</a><button class="btn xs danger" data-act="delform" data-id="${f.id}">Delete</button></div></div></div>`).join('') || '<div class="empty">No forms yet</div>'}</div></div></div></div>`;
}
const FT = { text: 'Short text', textarea: 'Long text', phone: 'Phone', email: 'Email', number: 'Number', date: 'Date', select: 'Dropdown', check: 'Checkbox' };
function formModal(id, bid) {
  const f = id ? (S.forms || []).find(x => x.id === id) : null; if (!f) return;
  UI.ff = JSON.parse(JSON.stringify(f.fields));
  const sheets = sheetsOf(f.businessId);
  modal('Form builder — ' + f.name, `<div class="fbuild"><div class="stack">
   <div class="form"><label class="f">Form name (for you)<input class="inp" id="fmN" value="${esc(f.name)}"></label><label class="f">Save answers into<select class="sel" id="fmS">${sheets.map(x => `<option value="${esc(x.id)}" ${x.id === f.sheetId ? 'selected' : ''}>${esc(x.name)} · ${esc(x.category)}</option>`).join('')}</select></label>
   <label class="f full">Title shown on the form<input class="inp" id="fmT" value="${esc(f.title)}"></label><label class="f full">Short intro<textarea class="inp" id="fmI" style="min-height:52px">${esc(f.intro)}</textarea></label>
   <label class="f">Button text<input class="inp" id="fmB" value="${esc(f.button || 'Submit')}"></label><label class="f">Colour<input class="inp" type="color" id="fmC" value="${esc(f.color || '#dc2626')}" style="padding:2px"></label>
   <label class="f full">Thank-you message<input class="inp" id="fmY" value="${esc(f.thanks)}"></label><label class="sw full"><input type="checkbox" id="fmA" ${f.active ? 'checked' : ''}>Form is live (accepting answers)</label></div>
   <div><div class="row" style="margin-bottom:6px"><h3 style="flex:1">Questions</h3><button class="btn sm" data-act="ffadd">${ic('plus')}Add question</button></div><div id="ffList">${ffList()}</div>
   <p class="hint" style="margin-top:6px">Questions called Name, Phone, Email and Message go into those CRM fields. Every other question becomes a column in the sheet.</p></div></div></div>`,
    `<a class="btn" href="${esc(formLink(f))}" target="_blank" rel="noopener">Preview</a><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveform" data-id="${f.id}">Save form</button>`, { wide: true, nofocus: true });
}
function ffList() {
  return UI.ff.map((q, i) => `<div class="ffrow"><input class="inp" data-ff="${i}" data-p="label" value="${esc(q.label)}" aria-label="Question"><select class="sel" data-ff="${i}" data-p="type">${Object.entries(FT).map(([k, l]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
   <label class="sw small"><input type="checkbox" data-ff="${i}" data-p="required" ${q.required ? 'checked' : ''}>Required</label>
   <span class="row" style="gap:2px"><button class="btn xs" data-act="ffmove" data-v="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn xs" data-act="ffmove" data-v="${i}" data-d="1" ${i < UI.ff.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn xs danger" data-act="ffdel" data-v="${i}" aria-label="Remove">${ic('x')}</button></span>
   ${q.type === 'select' ? `<input class="inp full2" data-ff="${i}" data-p="options" value="${esc((q.options || []).join(', '))}" placeholder="Options, comma separated">` : ''}</div>`).join('');
}
async function renderPublicForm(id) {
  document.body.classList.remove('app-on');
  let f;
  try { f = MODE === 'demo' ? window.RDemo.publicForm(id) : await fetch('/api/forms/' + encodeURIComponent(id) + '/public').then(r => r.ok ? r.json() : r.json().then(j => { throw new Error(j.error); })); }
  catch (e) { $('#app').innerHTML = `<div class="login"><div class="card"><h1>Form not found</h1><p class="hint">${esc(e.message)}</p></div></div>`; return; }
  const inp = q => { const a = `name="${esc(q.id)}" ${q.required ? 'required' : ''}`; if (q.type === 'textarea') return `<textarea class="inp" ${a} rows="4"></textarea>`; if (q.type === 'select') return `<select class="sel" ${a}><option value="">Choose…</option>${q.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`; if (q.type === 'check') return `<label class="sw"><input type="checkbox" ${a} value="1">${esc(q.label)}</label>`; return `<input class="inp" type="${q.type === 'phone' ? 'tel' : q.type === 'number' ? 'number' : q.type === 'date' ? 'date' : q.type === 'email' ? 'email' : 'text'}" ${a}>`; };
  document.title = f.title;
  $('#app').innerHTML = `<div class="pform" style="--fc:${esc(f.color && f.color.toLowerCase() !== '#dc2626' ? f.color : '#111827')}"><form class="card stack" id="pubForm" data-id="${esc(f.id)}"><div class="pfh"><span class="avatar" style="--c:${esc(f.business.color || f.color)}">${esc(ini(f.business.name || 'R').slice(0, 1))}</span><span class="small muted">${esc(f.business.name || '')}</span></div><h1>${esc(f.title)}</h1>${f.intro ? `<p class="muted" style="margin:0">${esc(f.intro)}</p>` : ''}
   ${f.active ? f.fields.map(q => q.type === 'check' ? `<div>${inp(q)}</div>` : `<label class="f"><span>${esc(q.label)}${q.required ? ' <span style="color:var(--red)">*</span>' : ''}</span>${inp(q)}</label>`).join('') + `<input name="_hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><div id="pfErr"></div><button class="btn pri" type="submit" style="height:40px">${esc(f.button || 'Submit')}</button>` : '<div class="alert">This form is closed.</div>'}
   <p class="hint" style="text-align:center">Powered by RAREVO CRM</p></form></div>`;
}
/* ---------------- users (system admin) ---------------- */
function userRow(u, opts) {
  const rs = S.rows.filter(r => r.owner === u.id);
  return `<tr class="${opts && opts.sub ? 'subrow' : ''}"><td><div class="row" style="flex-wrap:nowrap">${opts && opts.sub ? '<span class="muted">└</span>' : ''}<span class="avatar sm" style="--c:${u.role === 'owner' ? 'var(--blue)' : u.role === 'super' ? 'var(--red)' : '#6b7280'}">${esc(ini(u.name))}</span><div><b>${esc(u.name)}</b>${u.id === S.me.id ? ' <span class="pill">you</span>' : ''}${isActive(u.id) && u.id !== S.me.id ? ' <span class="pill ok">● active now</span>' : ''}<br><small class="muted">${esc(u.email || u.phone || '')}</small></div></div></td><td><code>${esc(u.username)}</code></td><td><span class="pill ${u.role === 'super' ? 'err' : u.role === 'owner' ? 'info' : ''}">${ROLE_N[u.role]}</span></td><td>${u.disabled ? '<span class="pill err">Blocked</span>' : u.mustChange ? '<span class="pill warn">Temp password</span>' : '<span class="pill ok">Active</span>'}</td><td class="num">${num(rs.length)} <span class="muted small">(${num(rs.filter(open_).length)} open)</span></td><td class="small muted nowrap">${u.lastLogin ? esc(rel(u.lastLogin)) : 'never'}</td><td class="small muted nowrap">${esc(fD(u.createdAt))}</td>
   <td class="tact"><div class="tacts">${u.role !== 'super' && isSuper() ? `<button class="btn xs" data-act="viewas" data-id="${u.id}" title="Open the CRM as this person, no password needed">${ic('eye')}Open as</button>` : ''}<button class="btn xs" data-act="user" data-id="${u.id}" data-b="${esc(u.businessId || '')}">Edit</button><button class="btn xs" data-act="ucred" data-id="${u.id}" title="Login ID, temporary password, sessions, block">${ic('lock')}Login</button>${u.id !== S.me.id && !u.disabled ? `<button class="btn xs pri" data-act="sendlogin" data-id="${u.id}" title="Makes a new password and opens the message to send on WhatsApp or Gmail">${ic('wa')}Send login</button>` : ''}${u.id !== S.me.id ? `<button class="btn xs danger" data-act="deluser" data-id="${u.id}">Remove</button>` : ''}</div></td></tr>`;
}
function vUsers() {
  if (!isSuper()) return '<div class="empty">Only the system admin can see this page.</div>';
  const head = '<thead><tr><th>Name</th><th>Login ID</th><th>Role</th><th>Status</th><th class="num">Leads</th><th>Last sign-in</th><th>Created</th><th></th></tr></thead>';
  const supers = S.users.filter(u => u.role === 'super');
  return `<div class="ph"><div class="t"><h1 class="row">${ic('team')} Users</h1><p>Every business has its own login page. Click “Show employees” on a business to see its team.</p></div><button class="btn pri" data-act="user" data-b="">${ic('plus')}Add user</button></div>
  <div class="card p0" style="margin-bottom:12px"><div class="ch" style="padding:12px 14px 0"><h2>System admins</h2><span class="muted small">sign in at ${esc(appLink())}#/admin</span></div><div class="scroll"><table class="t stk utbl">${head}<tbody>${supers.map(u => userRow(u)).join('')}</tbody></table></div></div>
  ${S.businesses.map(b => { const us = bizUsers(b.id), owners = us.filter(u => u.role === 'owner'), staff = us.filter(u => u.role !== 'owner'); const open = UI.uOpen[b.id] || UI.uOpen.all;
    return `<div class="card p0" style="margin-bottom:12px" id="u-${esc(b.id)}"><div class="ch" style="padding:12px 14px 0">${bav(b, 'sm')}<h2>${esc(b.name)}</h2><span class="pill">${us.length} users</span><span class="small muted">${owners.length} admin · ${staff.length} employees</span><span class="sp"></span>${owners.length && staff.length ? `<button class="btn xs" data-act="utoggle" data-id="${esc(b.id)}" aria-expanded="${!!open}">${open ? 'Hide' : 'Show'} employees (${staff.length})</button>` : ''}<button class="btn xs" data-act="copyv" data-v="${esc(gateLink(b))}">${ic('link')}Copy login page link</button><button class="btn xs" data-act="clientlogin" data-id="${b.id}">+ Business admin</button><button class="btn xs" data-act="user" data-b="${b.id}">+ Team member</button><button class="btn xs" data-go="/b/${b.id}">Open</button></div>
     <div class="scroll"><table class="t stk utbl">${head}<tbody>${owners.map(u => userRow(u)).join('') || `<tr><td colspan="8" class="small muted">No business admin yet</td></tr>`}${(open || !owners.length) ? staff.map(u => userRow(u, { sub: 1 })).join('') : ''}</tbody></table></div></div>`; }).join('')}`;
}
/* ---------------- team ---------------- */
function vTeam(bid) {
  if (!canManage(bid)) return '<div class="empty">Only the business admin can manage the team.</div>';
  const b = B(bid), list = bizUsers(bid), reqs = pendingReqs(bid);
  const sheetsN = u => sheetsOf(bid).filter(s => sheetPermOf(u, s) !== 'none').length;
  return `<div class="ph"><div class="t"><h2>Team &amp; access</h2><p>Business admins manage everything. Managers work on every sheet and lead. Team members see the leads assigned to them plus the sheets you share. Viewers can only look.</p></div><button class="btn" data-act="sharelogin" data-id="${esc(bid)}">${ic('link')}Share login link</button><button class="btn pri" data-act="user" data-b="${esc(bid)}">${ic('plus')}Add team member</button></div>
  ${reqs.length ? `<div class="card" style="margin-bottom:12px;border-color:#fde68a"><h2 style="margin-bottom:6px">Access requests <span class="pill warn">${reqs.length}</span></h2><div class="list">${reqs.map(q => `<div class="li"><span class="avatar sm" style="--c:#6b7280">${esc(ini(uname(q.userId)))}</span><div class="tx"><b>${esc(uname(q.userId))} wants to ${q.level === 'edit' ? 'edit' : 'view'} ${esc(q.sheetId === 'master' ? 'the Master sheet' : '“' + ((SH(q.sheetId) || {}).name || 'sheet') + '”')}</b><small>${esc(rel(q.at))}${q.note ? ' · “' + esc(q.note) + '”' : ''}</small></div>${q.sheetId !== 'master' ? `<button class="btn xs" data-act="reqok" data-id="${q.id}" data-l="view">Allow view</button><button class="btn xs pri" data-act="reqok" data-id="${q.id}" data-l="edit">Allow edit</button>` : `<button class="btn xs pri" data-act="reqok" data-id="${q.id}" data-l="view">Allow</button>`}<button class="btn xs danger" data-act="reqno" data-id="${q.id}">Deny</button></div>`).join('')}</div></div>` : ''}
  <div class="card p0"><div class="scroll"><table class="t stk"><thead><tr><th>Name</th><th>Login ID</th><th>Role</th><th>Sheet access</th><th class="num">Records</th><th class="num">Open</th><th>Last sign-in</th><th>Added</th><th></th></tr></thead><tbody>${list.map(u => { const rs = S.rows.filter(r => r.owner === u.id); return `<tr><td><div class="row" style="flex-wrap:nowrap"><span class="avatar sm" style="--c:${u.role === 'owner' ? 'var(--blue)' : '#6b7280'}">${esc(ini(u.name))}</span><div><b>${esc(u.name)}</b>${u.id === S.me.id ? ' <span class="pill">you</span>' : ''}<br><small class="muted">${esc(u.email || u.phone || '')}</small></div></div></td><td><code>${esc(u.username)}</code></td><td><span class="pill ${u.role === 'owner' ? 'info' : ''}">${ROLE_N[u.role]}</span>${u.disabled ? ' <span class="pill err">Blocked</span>' : u.mustChange ? ' <span class="pill warn">Temp password</span>' : ''}</td><td class="small">${u.role === 'owner' ? 'Everything' : u.role === 'manager' ? 'All sheets (manager)' : `${sheetsN(u)} of ${sheetsOf(bid).length} sheets${((b.masterAccess || {}).view || []).includes(u.id) ? ' + master' : ''}`}</td><td class="num">${rs.length}</td><td class="num">${rs.filter(open_).length}</td><td class="small muted">${u.lastLogin ? esc(rel(u.lastLogin)) : 'never'}</td><td class="small muted nowrap">${u.createdAt ? esc(fDT(u.createdAt)) : '—'}</td><td class="tact"><div class="tacts">${u.role !== 'owner' ? `<button class="btn xs" data-act="uaccess" data-id="${u.id}">Access</button>` : ''}<button class="btn xs" data-act="user" data-id="${u.id}" data-b="${esc(bid)}">Edit</button><button class="btn xs" data-act="ucred" data-id="${u.id}" title="Login ID, temporary password, sessions, block">${ic('lock')}Login</button>${u.id !== S.me.id && !u.disabled ? `<button class="btn xs pri" data-act="sendlogin" data-id="${u.id}" title="Makes a new password and opens the message to send on WhatsApp or Gmail">${ic('wa')}Send login</button>` : ''}${u.id !== S.me.id ? `<button class="btn xs danger" data-act="deluser" data-id="${u.id}">Remove</button>` : ''}</div></td></tr>`; }).join('') || '<tr><td colspan="9"><div class="empty">No people yet</div></td></tr>'}</tbody></table></div></div>`;
}
function sheetPermOf(u, sh) { if (u.role === 'super' || (u.role === 'owner' && u.businessId === sh.businessId)) return 'edit'; const a = sh.access || {}; return (a.edit || []).includes(u.id) ? 'edit' : (a.view || []).includes(u.id) ? 'view' : 'none'; }
function accessModal(sid) {
  const sh = SH(sid), people = bizUsers(sh.businessId).filter(u => ['staff', 'viewer'].includes(u.role));
  const reqs = pendingReqs(sh.businessId).filter(q => q.sheetId === sid);
  modal('Access — ' + sh.name, `<p class="hint">Business admins always have full access. Choose what each employee can do with this sheet. People with “No access” still see records assigned to them.</p>
   ${reqs.length ? `<div class="alert info" style="margin:10px 0">${reqs.length} pending request${reqs.length > 1 ? 's' : ''} — approve them in Team &amp; access, or set the access below.</div>` : ''}
   <table class="t" style="margin-top:8px"><thead><tr><th>POC</th><th>Access</th></tr></thead><tbody>${people.map(u => `<tr><td><b>${esc(u.name)}</b> <small class="muted">${esc(u.username)}</small></td><td><select class="sel sm acc" data-u="${esc(u.id)}">${[['none', 'No access'], ['view', 'Can view'], ['edit', 'Can edit']].map(([x, l]) => `<option value="${x}" ${sheetPermOf(u, sh) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td colspan="2"><div class="empty">Add employees in Team &amp; access first</div></td></tr>'}</tbody></table>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveaccess" data-id="${sid}">Save access</button>`, { nofocus: true });
}
function maccessModal(bid) {
  const b = B(bid), people = bizUsers(bid).filter(u => ['staff', 'viewer'].includes(u.role)), v = (b.masterAccess || {}).view || [];
  modal('Access — Master sheet', `<p class="hint">The master sheet shows every sheet of ${esc(b.name)} together. ${b.staffAll !== true ? 'Team members see only their own leads in it (Settings → Admin options). ' : ''}View: read-only here. Edit: can also change the rows they see. Nobody here can delete records or change access and settings.</p><div class="stack" style="margin-top:10px">${people.map(u => `<div class="row" style="justify-content:space-between;gap:10px"><span>${esc(u.name)} <span class="muted small">${esc(u.username)} · ${u.role === 'viewer' ? 'Viewer' : 'Team member'}</span></span><select class="sel sm macc" data-u="${esc(u.id)}">${mOpts(b, u.id).map(([x, l]) => `<option value="${x}" ${mLevel(b, u.id) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('') || '<div class="empty">No employees yet</div>'}</div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savemaccess" data-id="${bid}">Save</button>`, { nofocus: true });
}
function uaccessModal(uid) {
  const u = U(uid), b = B(u.businessId), shs = sheetsOf(u.businessId);
  modal('Sheet access — ' + u.name, `<table class="t"><thead><tr><th>Sheet</th><th>Category</th><th>Access</th></tr></thead><tbody>
   <tr><td><b>Master sheet</b></td><td>All</td><td>${mSel(b, uid)}</td></tr>
   ${shs.map(sh => `<tr><td><b>${esc(sh.name)}</b></td><td>${esc(sh.category)}</td><td><select class="sel sm ua" data-s="${esc(sh.id)}">${[['none', 'No access'], ['view', 'Can view'], ['edit', 'Can edit']].map(([x, l]) => `<option value="${x}" ${sheetPermOf(u, sh) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table><p class="hint" style="margin-top:8px">With “No access”, ${esc(u.name)} still sees the records assigned to them.</p>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveuaccess" data-id="${uid}">Save access</button>`, { nofocus: true });
}
function accessRows(u, bid) {
  const b = B(bid), shs = sheetsOf(bid).filter(s => s.source !== 'whatsapp' || true);
  const mv = u.id && ((b.masterAccess || {}).view || []).includes(u.id);
  return `<table class="t"><thead><tr><th>Sheet</th><th>Category</th><th>Access</th></tr></thead><tbody>
   <tr><td><b>Master sheet</b></td><td>All</td><td>${mSel(b, u.id)}</td></tr>
   ${shs.map(sh => `<tr><td><b>${esc(sh.name)}</b></td><td>${esc(sh.category)}</td><td><select class="sel sm ua" data-s="${esc(sh.id)}">${[['none', 'No access'], ['view', 'Can view'], ['edit', 'Can edit']].map(([x, l]) => `<option value="${x}" ${u.id && sheetPermOf(u, sh) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>`;
}
async function saveAccessFor(uid) {
  const u = U(uid); if (!u || u.role !== 'staff' || !u.businessId) return;
  for (const x of $$('.ua')) { const sh = SH(x.dataset.s); if (!sh) continue; const cur = sheetPermOf(u, sh); if (cur === x.value) continue; const a = { view: ((sh.access || {}).view || []).filter(i => i !== uid), edit: ((sh.access || {}).edit || []).filter(i => i !== uid) }; if (x.value !== 'none') a[x.value].push(uid); putSheet(await api('PUT', `/sheets/${sh.id}/access`, a)); }
  if ($('#ua-master') && $('#ua-master').value !== mLevel(B(u.businessId), uid)) await saveMaster(B(u.businessId), uid, $('#ua-master').value);
}
function userModal(id, bid, role) {
  const u = id ? U(id) : { name: '', email: '', phone: '', username: '', role: role || (bid ? 'staff' : 'owner'), businessId: bid || '' };
  const roles = isSuper() ? ['owner', 'manager', 'staff', 'viewer', 'super'] : ['manager', 'staff', 'viewer'];
  if (!roles.includes(u.role)) roles.unshift(u.role);
  modal(id ? 'Edit ' + u.name : (u.role === 'owner' ? 'Create business admin login' : 'Add team member'), `<div class="form"><label class="f">Full name<input class="inp" id="usName" value="${esc(u.name)}"></label>
   <label class="f">Login ID<input class="inp" id="usUser" value="${esc(u.username || '')}" placeholder="${id ? '' : 'Created automatically from the name'}"></label>
   <label class="f">Role<select class="sel" id="usRole" ${id === S.me.id ? 'disabled' : ''}>${roles.map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_N[r]} — ${r === 'super' ? 'RAREVO team (full or limited, set below)' : esc(ROLE_D[r] || '')}</option>`).join('')}</select></label>
   ${isSuper() ? `<label class="f">Business<select class="sel" id="usBiz"><option value="">— none (system admin) —</option>${S.businesses.map(b => `<option value="${esc(b.id)}" ${u.businessId === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}
   <label class="f">Email (optional, for meeting invites)<input class="inp" id="usEmail" type="email" value="${esc(u.email || '')}"></label><label class="f">Phone (optional)<input class="inp" id="usPhone" value="${esc(u.phone || '')}"></label>
   ${permBox(u)}
   ${(['staff', 'viewer'].includes(u.role) && (u.businessId || bid)) ? `<div class="f full" id="usAcc"><b>Which sheets can this person open?</b><span class="hint">They only see the sheets you allow here (plus records assigned to them). You can change this anytime.</span>${accessRows(u, u.businessId || bid)}</div>` : ''}
   ${id ? '' : `<label class="f full">Password<span class="row"><input class="inp" id="usPw" style="flex:1" value="${esc(genPw())}"><button class="btn" type="button" data-act="regen">Generate</button></span><span class="hint">Generated by the system. You will see a ready message to share after saving.</span></label>`}</div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveuser" data-id="${esc(id || '')}">${id ? 'Save' : 'Create login'}</button>`);
}
const HEXD = { red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7' };
function applyColors() { const b = R && R.bid ? B(R.bid) : null, x = (b && b.colorHex) || {}, st = document.documentElement.style; (b ? colorsOf(b.id) : COLORS).forEach(c => { if (x[c]) { st.setProperty('--c-' + c, x[c]); st.setProperty('--t-' + c, x[c] + '2e'); } else { st.removeProperty('--c-' + c); st.removeProperty('--t-' + c); } }); }
function colorModal(bid, addOne) {
  const b = B(bid), lab = labelsOf(bid), hx = b.colorHex || {};
  if (!UI.cl || UI.cl.bid !== bid) UI.cl = { bid, list: colorsOf(bid).map(k => ({ k, l: lab[k] || LABELS[k] || 'Label', h: hx[k] || HEXD[k] || '#14b8a6' })) };
  if (addOne) { let n = 1; while (UI.cl.list.some(x => x.k === 'k' + n)) n++; if (n > 30) return toast('Up to 30 extra colours', '', 1); const pal = ['#14b8a6', '#ec4899', '#84cc16', '#0ea5e9', '#f43f5e', '#6366f1', '#a16207', '#64748b']; UI.cl.list.push({ k: 'k' + n, l: 'New label', h: pal[(n - 1) % pal.length] }); }
  modal('Colour labels — ' + b.name, `<p class="hint" style="margin-top:0">Rename, recolour or add your own colour labels. Rows already marked keep their label and get the new colour.</p><div class="stack">${UI.cl.list.map((x, i) => `<div class="row" style="gap:8px"><input type="color" class="clh" data-i="${i}" value="${esc(x.h)}" style="width:42px;height:32px;padding:0;border:1px solid var(--line);border-radius:3px;background:none"><input class="inp cll" data-i="${i}" value="${esc(x.l)}" style="flex:1" maxlength="30">${COLORS.includes(x.k) ? `<button class="btn sm" data-act="colreset" data-v="${i}" title="Default colour">↺</button>` : `<button class="btn sm danger" data-act="coldel2" data-v="${i}" title="Remove this colour">×</button>`}</div>`).join('')}</div>
   <button class="btn sm" style="margin-top:10px" data-act="coladd2">${ic('plus')}Add more colour</button>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savecolors" data-id="${bid}">Save</button>`);
}
function clKeep() { $$('.clh').forEach(e => { UI.cl.list[+e.dataset.i].h = e.value; }); $$('.cll').forEach(e => { UI.cl.list[+e.dataset.i].l = e.value; }); }
function shareModal(bid) {
  const b = B(bid), link = gateLink(b), us = S.users.filter(u => u.businessId === bid && (isSuper() ? true : u.role !== 'owner' || u.id === S.me.id)).sort((a, c) => (a.role === 'owner' ? -1 : 1) - (c.role === 'owner' ? -1 : 1));
  const invite = u => `Hi ${u ? u.name : ''},\n\nHere is your secure login page for ${b.name} CRM:\n${link}\n\n${u ? 'Login ID: ' + u.username + '\n' : ''}Your password will be sent separately. Please don't share it with anyone.\n\n— RAREVO MEDIA`;
  modal('Share login — ' + b.name, `<label class="f">Secure login page for ${esc(b.name)}<span class="row"><input class="inp" style="flex:1" readonly value="${esc(link)}"><button class="btn" data-act="copyv" data-v="${esc(link)}">Copy link</button><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Open</a></span></label>
   <p class="hint">Only people of ${esc(b.name)} can sign in on this page. Logins from other businesses are refused, 5 wrong passwords lock it for 15 minutes, and new users must set their own password on first sign-in.</p>
   <table class="t" style="margin-top:8px"><thead><tr><th>Person</th><th>Login ID</th><th>Last sign-in</th><th></th></tr></thead><tbody>${us.map(u => `<tr><td><b>${esc(u.name)}</b><br><span class="small muted">${esc(ROLE_N[u.role])}${u.disabled ? ' · <b style="color:var(--red)">blocked</b>' : u.mustChange ? ' · first sign-in pending' : ''}</span></td><td><code>${esc(u.username)}</code></td><td class="small muted">${u.lastLogin ? esc(rel(u.lastLogin)) : 'never'}</td>
     <td class="nowrap"><a class="btn xs" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(invite(u))}">${ic('wa')}Link</a><button class="btn xs" data-act="copyv" data-v="${esc(invite(u))}">Copy invite</button><button class="btn xs pri" data-act="shresend" data-id="${u.id}" title="Makes a new password and shows the full message to send">New password &amp; send</button><button class="btn xs ${u.disabled ? '' : 'danger'}" data-act="shblock" data-id="${u.id}">${u.disabled ? 'Unblock' : 'Block'}</button></td></tr>`).join('') || `<tr><td colspan="4" class="muted">No logins yet for ${esc(b.name)}.</td></tr>`}</tbody></table>`,
    `${isSuper() && !S.users.some(u => u.role === 'owner' && u.businessId === bid) ? `<button class="btn pri" data-act="clientlogin" data-id="${bid}">+ Create client login</button>` : ''}<span class="sp"></span><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(invite(null))}">${ic('wa')}Send link on WhatsApp</a><button class="btn pri" data-act="close">Done</button>`, { wide: true, nofocus: true });
}
const nbPerson = i => `<div class="nbt"><input class="inp" id="nbT${i}" placeholder="Name of person ${i + 1}" aria-label="Name of person ${i + 1}"><select class="sel" id="nbR${i}" aria-label="Role of person ${i + 1}"><option value="staff">Team member</option><option value="manager">Manager</option></select></div>`;
const loginLink = u => { const b = B(u.businessId); return b ? gateLink(b) : appLink() + '#/admin'; };
// after creating a business: what was made, every login once, and anything that did not work
function nbDone(b, made, bad, waMsg) {
  UI.nbMade = made; UI.nbLink = gateLink(B(b.id) || b);
  modal(b.name + ' is ready', `${bad.length ? `<div class="alert err" style="margin-bottom:10px"><b>The business was created, but this did not work:</b><br>${bad.map(esc).join('<br>')}</div>` : ''}
   <div class="alert ok" style="margin-bottom:10px">Copy the logins now: the passwords are shown only once. Everyone sets their own password at the first sign-in.</div>
   <div class="small" style="margin-bottom:6px"><b>Login page</b> <code>${esc(UI.nbLink)}</code></div>
   ${made.map((x, i) => `<div class="nbl"><div><b>${esc(x.u.name)}</b><small>${esc(ROLE_N[x.u.role])}</small></div><div><small>Login ID</small><code>${esc(x.u.username)}</code></div><div><small>Password</small><code>${esc(x.pw)}</code></div><button class="btn sm" data-act="nbcopy" data-i="${i}">Copy message</button></div>`).join('') || '<p class="muted">No logins were made.</p>'}
   <p class="small" style="margin:12px 0 0"><b>WhatsApp:</b> ${esc(waMsg)}</p>`, `<button class="btn" data-act="nbopen" data-id="${b.id}">Open its settings</button><span class="sp"></span>${made.length ? '<button class="btn" data-act="nbcopyall">Copy all logins</button>' : ''}<button class="btn pri" data-act="close">Done</button>`, { wide: true, nofocus: true });
}
const loginMsg = (u, pw) => { const b = B(u.businessId); return `Hi ${u.name},\n\nYour ${b ? b.name + ' ' : ''}CRM login is ready.\n\nLogin page: ${loginLink(u)}\nLogin ID: ${u.username}\nPassword: ${pw}\n\nYou will be asked to set your own password the first time you sign in.\n\n— RAREVO MEDIA`; };
function credModal(u, pw) {
  const b = B(u.businessId), link = loginLink(u);
  const msg = loginMsg(u, pw);
  UI.cred = msg;
  const line = (l, x) => `<label class="f">${l}<span class="row"><input class="inp" style="flex:1" readonly value="${esc(x)}"><button class="btn" data-act="copyv" data-v="${esc(x)}">Copy</button></span></label>`;
  modal('Login ready — share with ' + u.name, `<div class="alert ok" style="margin-bottom:12px">${esc(ROLE_N[u.role])}${b ? ' for ' + esc(b.name) : ''}. Copy the details now — the password is not shown again (you can always create a new one).</div>
   <div class="stack">${line(b ? b.name + ' login page' : 'Admin login page', link)}${line('Login ID', u.username)}${line('Password', pw)}</div>
   <label class="f" style="margin-top:12px">Message to send<textarea class="inp" readonly style="min-height:170px">${esc(msg)}</textarea></label>
   <label class="f" style="margin-top:12px">${ic('wa')} Their WhatsApp number <span class="muted small">— Send on WhatsApp opens the chat with this number, message ready</span><input class="inp" id="credPh" inputmode="tel" placeholder="e.g. 98765 43210" value="${esc(u.phone || '')}"></label>${MODE === 'demo' ? '<p class="hint">Demo preview: passwords are not checked here. They work in the real project.</p>' : ''}`,
    `<button class="btn" data-act="credwa">${ic('wa')}Send on WhatsApp</button><a class="btn" target="_blank" rel="noopener" href="https://mail.google.com/mail/?view=cm${u.email ? '&to=' + encodeURIComponent(u.email) : ''}&su=${encodeURIComponent('Your CRM login')}&body=${encodeURIComponent(msg)}">Send with Gmail</a><span class="sp"></span><button class="btn" data-act="copycred">Copy message</button><button class="btn pri" data-act="close">Done</button>`, { nofocus: true });
}
function colsModal(id) {
  const s = SH(id), lab = s.labels || {}, hid = new Set(s.hidden || []);
  modal('Columns & headers — ' + s.name, `<p class="hint">Rename any header (for example “Phone” → “WhatsApp number”), hide built-in columns you don't need, and add or edit your own columns. Tip: double-click a header in the sheet to rename it quickly.</p>
   <h3 style="margin:12px 0 6px">Built-in columns</h3><div class="colgrid">${Object.keys(BLABEL).map(k => `<span class="muted small">${BLABEL[k]}</span><input class="inp" id="bl-${k}" value="${esc(lab[k] || '')}" placeholder="${esc(BLABEL[k])}"><label class="sw"><input type="checkbox" id="bs-${k}" ${hid.has(k) ? '' : 'checked'} ${k === 'name' ? 'disabled' : ''}>Show</label>`).join('')}</div>
   <h3 style="margin:16px 0 6px">Your columns</h3><div class="stack">${s.columns.map((c, i) => `<div class="row"><input class="inp" style="flex:1 1 150px" id="ec-${i}" value="${esc(c.name)}" aria-label="Column name"><select class="sel" id="et-${i}">${['text', 'number', 'date', 'select', 'multi', 'yesno', 'check'].map(t => `<option value="${t}" ${c.type === t ? 'selected' : ''}>${{ text: 'Text', number: 'Number', date: 'Date', select: 'Dropdown', multi: 'Multi-select', yesno: 'Yes / No', check: 'Checkbox' }[t]}</option>`).join('')}</select><input class="inp" style="flex:1 1 150px" id="eo-${i}" value="${esc((c.options || []).join(', '))}" placeholder="Dropdown options, comma separated"><label class="sw"><input type="checkbox" id="ed-${i}">Delete</label></div>`).join('') || '<div class="small muted">None yet</div>'}
    <div class="row" style="border-top:1px dashed var(--line);padding-top:10px"><input class="inp" style="flex:1 1 150px" id="nc-n" placeholder="New column name"><select class="sel" id="nc-t"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown (your options)</option><option value="multi">Multi-select (pick many)</option><option value="yesno">Yes / No</option><option value="check">Checkbox</option></select><input class="inp" style="flex:1 1 150px" id="nc-o" placeholder="Dropdown options (optional)"></div></div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savecols" data-id="${s.id}">Save columns</button>`, { wide: true, nofocus: true });
}
function eRange() { const keep = UI.meta; UI.meta = UI.em; const r = mRange(); UI.meta = keep; return r; }
function vEmail(b) {
  const [from, to, label] = eRange(), cur = b.currency, list = emailsOf(b.id, from, to).sort((a, c) => c.date.localeCompare(a.date));
  const t = k => sum(list, e => e[k]), sent = t('sent'), del = t('delivered') || sent, op = t('opened'), cl = t('clicked'), leads = t('leads'), cost = t('cost');
  const f0 = pD(from), t1 = pD(to) + DAY, crm = rowsOf(b.id).filter(r => r.source === 'Email' && r.added >= f0 && r.added < t1);
  const pct = (a, c) => c ? (a / c * 100).toFixed(1) + '%' : '—';
  const m = canManage(b.id);
  return `<div class="card" style="margin-bottom:12px"><div class="row"><b>Email marketing results</b><span class="small muted">Track campaigns sent from Gmail, Mailchimp, Brevo or any tool — add them by hand or import the CSV report.</span><span class="sp"></span>${m ? `<button class="btn sm" data-act="emimport" data-id="${b.id}">${ic('up')}Import CSV</button><button class="btn sm pri" data-act="emadd" data-id="${b.id}">${ic('plus')}Add campaign</button>` : ''}</div></div>
  <div class="row" style="margin-bottom:12px"><div class="chips">${[['7', '7 days'], ['30', '30 days'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Custom']].map(([k, l]) => `<button class="chip ${UI.em.range === k ? 'on' : ''}" data-act="erange" data-v="${k}">${l}</button>`).join('')}</div>
   ${UI.em.range === 'custom' ? `<input class="inp" type="date" data-act="efrom" value="${esc(from)}"><input class="inp" type="date" data-act="eto" value="${esc(to)}">` : ''}<span class="sp"></span><button class="btn sm" data-act="emexport" data-id="${b.id}">${ic('down')}Export</button></div>
  <div class="kpis"><div class="kpi"><small>Campaigns · ${esc(label)}</small><b>${list.length}</b><span>${num(sent)} emails sent</span></div><div class="kpi"><small>Delivered</small><b>${pct(del, sent)}</b><span>${num(del)} delivered</span></div>
   <div class="kpi"><small>Open rate</small><b>${pct(op, del)}</b><span>${num(op)} opened</span></div><div class="kpi"><small>Click rate</small><b>${pct(cl, del)}</b><span>${num(cl)} clicked · ${num(t('replies'))} replies</span></div>
   <div class="kpi"><small>Leads</small><b>${num(leads)}</b><span>${crm.length} with source “Email” in CRM</span></div><div class="kpi"><small>Cost</small><b>${money(cost, cur)}</b><span>${leads ? money(cost / leads, cur) + ' per lead' : '—'}</span></div></div>
  <div class="card p0"><div class="scroll"><table class="t stk"><thead><tr><th>Date</th><th>Campaign</th><th class="num">Sent</th><th class="num">Delivered</th><th class="num">Opened</th><th class="num">Clicked</th><th class="num">Replies</th><th class="num">Leads</th><th class="num">Unsub.</th><th class="num">Cost</th><th class="num">CPL</th><th></th></tr></thead><tbody>
  ${list.map(e => `<tr><td class="nowrap">${esc(fD(pD(e.date)))}</td><td><b>${esc(e.campaign)}</b>${e.subject && e.subject !== e.campaign ? `<br><small class="muted">${esc(e.subject)}</small>` : ''}</td><td class="num">${num(e.sent)}</td><td class="num">${num(e.delivered)}</td><td class="num">${num(e.opened)} <small class="muted">${pct(e.opened, e.delivered || e.sent)}</small></td><td class="num">${num(e.clicked)} <small class="muted">${pct(e.clicked, e.delivered || e.sent)}</small></td><td class="num">${num(e.replies)}</td><td class="num">${num(e.leads)}</td><td class="num">${num(e.unsubscribed)}</td><td class="num">${money(e.cost, cur)}</td><td class="num">${e.leads ? money(e.cost / e.leads, cur) : '—'}</td><td class="nowrap">${m ? `<button class="btn xs" data-act="emadd" data-id="${b.id}" data-v="${esc(e.id)}">Edit</button><button class="btn xs ghost danger" data-act="emdel" data-id="${esc(e.id)}" aria-label="Delete">${ic('x')}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="12"><div class="empty">No email campaigns in this range yet</div></td></tr>'}
  </tbody></table></div></div>`;
}
/* ---------------- record modals ---------------- */
// rows arrive without their activity log (keeps page load small) — fetch it when a record is opened
function detail(id) {
  if (MODE === 'demo' || !RW(id)) return detailDraw(id);
  api('GET', '/rows/' + id).then(full => { UI.rlog = UI.rlog || {}; UI.rlog[id] = full.log || []; if (full.v8) UI.rv8[id] = full.v8; if (full.budget !== undefined) { const r = RW(id); if (r) r.budget = full.budget; } detailDraw(id); }).catch(() => detailDraw(id));
}
function detailDraw(id) {
  const r = RW(id); if (!r) return toast('Record not found', '', 1);
  const b = B(r.businessId), sh = SH(r.sheetId), lab = labelsOf(r.businessId);
  modal(r.name || '(no name)', `<div class="row" style="margin-bottom:10px"><span class="pill"><span class="src ${srcCls(r.source)}">${esc(r.source)}</span></span><span class="pill st-${esc(r.status.split(' ')[0])}">${esc(r.status)}</span><span class="pill pr-${esc(r.priority)}">${esc(r.priority)}</span>${r.color ? `<span class="pill"><i class="cd" style="--c:var(--c-${r.color})"></i>${esc(lab[r.color])}</span>` : ''}</div>
   <div class="kvg"><div class="kvc"><small>Business</small><div>${esc(b ? b.name : '')}</div></div><div class="kvc"><small>Sheet</small><div>${esc(sh ? sh.name : '')}</div></div><div class="kvc"><small>Phone</small><div>${esc(r.phone) || '—'}</div></div><div class="kvc"><small>Email</small><div>${esc(r.email) || '—'}</div></div><div class="kvc"><small>POC</small><div>${esc(uname(r.owner))}</div></div><div class="kvc"><small>Date added</small><div>${esc(fDT(r.added))}</div></div>${repWhy(r) ? `<div class="kvc"><small>Why Repeated</small><div>${esc(repWhy(r).text)} <button class="lnk" data-act="reprows" data-id="${r.id}">Show both</button></div></div>` : ''}<div class="kvc"><small>Last update</small><div>${esc(editInfo(r).eBy ? editInfo(r).eBy + ' · ' : '')}${esc(fDT(editInfo(r).eAt)) || '—'}</div></div><div class="kvc"><small>Added by</small><div>${esc(editInfo(r).cBy) || '—'}</div></div><div class="kvc"><small>Next follow-up</small><div>${r.followUp ? esc(fDT(r.followUp) + ' (' + rel(r.followUp) + ')') : '—'}</div></div><div class="kvc"><small>Closure date</small><div>${esc(fD(r.closed)) || '—'}</div></div><div class="kvc"><small>Sale price</small><div>${r.price != null ? money(r.price, b && b.currency) : '—'}</div></div>
   ${(sh ? sh.columns : []).map(c => `<div class="kvc"><small>${esc(c.name)}</small><div>${esc((r.data || {})[c.id] ?? '') || '—'}</div></div>`).join('')}</div>
   ${v8detail(r)}
   <label class="f" style="margin-top:12px">Notes<textarea class="inp" data-id="${r.id}" data-f="notes" ${canEdit(r) ? '' : 'disabled'}>${esc(r.notes)}</textarea></label>
   <h3 style="margin:14px 0 6px">Activity <button class="lnk" data-act="rowhist" data-id="${r.id}" style="margin-left:6px">Full history (every change)</button></h3><div class="log">${(r.log || (UI.rlog || {})[r.id] || []).map(l => `<div>${esc(l.text)}<br><small class="muted">${esc(fDT(l.t))} · ${esc(l.by || '')}</small></div>`).join('') || '<span class="muted">No activity</span>'}</div>`,
    `${r.phone ? `<button class="btn" data-act="chat" data-id="${r.id}">${ic('wa')}WhatsApp</button>` : ''}${r.followUp && canEdit(r) ? `<button class="btn" data-act="done" data-id="${r.id}">Follow-up done</button>` : ''}<span class="sp"></span><button class="btn" data-go="/b/${r.businessId}/sheets/${r.sheetId}">Open sheet</button><button class="btn pri" data-act="meet" data-id="${r.id}">Schedule meeting</button>`, { nofocus: true, wide: true }); $('#box').dataset.rid = r.id;
}
const gfmt = t => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
function gUrl() { const st = pDT(v('mS')) || Date.now(), en = st + Number(v('mDur')) * MIN; return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(v('mTi')) + '&dates=' + gfmt(st) + '/' + gfmt(en) + '&details=' + encodeURIComponent(v('mDe')) + '&add=' + encodeURIComponent(v('mG').split(/[\s,;]+/).filter(Boolean).join(',')); }
function meet(id) {
  const r = RW(id); if (!r) return; const b = B(r.businessId) || {};
  const st = r.followUp && r.followUp > Date.now() ? r.followUp : sod(Date.now()) + DAY + 11 * HR;
  const g = [...String(b.meetEmails || '').split(/[\s,;]+/), (U(r.owner) || {}).email, r.email].filter(Boolean);
  modal('Schedule Google Calendar meeting', `<div class="form"><label class="f full">Title<input class="inp" id="mTi" value="${esc('Meeting – ' + (r.name || 'Lead') + ' (' + (b.name || '') + ')')}"></label>
   <label class="f">Start<input class="inp" type="datetime-local" id="mS" value="${inDT(st)}"></label><label class="f">Duration<select class="sel" id="mDur"><option value="15">15 min</option><option value="30" selected>30 min</option><option value="45">45 min</option><option value="60">1 hour</option></select></label>
   <label class="f full">Guests — default emails + POC + lead<textarea class="inp" id="mG" style="min-height:52px">${esc([...new Set(g)].join(', '))}</textarea></label>
   <label class="f full">Description<textarea class="inp" id="mDe">${esc(`Lead: ${r.name}\nPhone: ${r.phone}\nSource: ${r.source}\nPOC: ${uname(r.owner)}\nNotes: ${r.notes}`)}</textarea></label></div>
   <p class="hint" style="margin-top:8px">Opens Google Calendar with everything filled in — press Save there to send the invites. The follow-up here moves to the meeting time so reminders go out 30 minutes before.</p>`,
    `<button class="btn" data-act="close">Cancel</button><a class="btn pri" id="gLink" target="_blank" rel="noopener" href="#" data-act="gsave" data-id="${r.id}">Create in Google Calendar</a>`);
  $('#gLink').href = gUrl();
}
function doneModal(id) {
  const r = RW(id); if (!r) return;
  modal('Follow-up done — ' + (r.name || ''), `<div class="form"><label class="f">Status now<select class="sel" id="dS">${STATUSES.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">Next follow-up<input class="inp" type="datetime-local" id="dF" value="${inDT(q15(Date.now() + DAY))}"></label>
   <label class="f">Sale price (if won)<input class="inp" type="number" id="dP" value="${r.price ?? ''}" ${CAN(r.businessId, 'fin.editDeal') ? '' : 'disabled title="You do not have permission to edit the deal value"'}></label><label class="f full">What happened?<textarea class="inp" id="dN" placeholder="Spoke to client, sending quote…"></textarea></label></div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savedone" data-id="${r.id}">Save</button>`);
}
// find a phone number for a row: the Phone column first, then any cell that looks like a phone number
function rowPhone(r) {
  if (!r) return '';
  const ok = v => { const d = String(v ?? '').replace(/\D/g, ''); return d.length >= 10 && d.length <= 13 && !/^20\d\d[01]\d[0-3]\d$/.test(d) ? String(v).trim() : ''; };
  if (ok(r.phone)) return ok(r.phone);
  for (const v of [...Object.values(r.data || {}), ...Object.values(r.m || {})]) { if (typeof v !== 'string' && typeof v !== 'number') continue; const x = ok(v); if (x && !/[a-z@]/i.test(String(v))) return x; }
  return '';
}
function chat(id) {
  const r = RW(id); if (!r) return; const ph = rowPhone(r); if (!ph) return toast('No phone number found in this row — type one in the Phone column', '', 1);
  const b = B(r.businessId);
  if (b && b.rarevo && b.rarevo.status !== 'error') return waChat(b.id, ph, r.name);
  window.open('https://wa.me/' + (digits(ph).length === 10 ? '91' + digits(ph) : String(ph).replace(/\D/g, '')), '_blank', 'noopener');
}

/* ---------------- reminders ---------------- */
const remKey = 'rarevo-crm-reminded';
function tick() {
  if (!S) return; let seen = {}; try { seen = JSON.parse(localStorage.getItem(remKey) || '{}'); } catch (e) {}
  const now = Date.now(), due = [];
  const only = dueBiz();
  S.rows.forEach(r => {
    if (only && r.businessId !== only) return;
    if (!r.followUp || r.fuDone || seen[r.id] === r.followUp || r.followUp < now - 5 * MIN || r.followUp - now > 30 * MIN) return;
    if (!canEdit(r)) return;
    seen[r.id] = r.followUp; due.push(r);
  });
  due.sort((a, c) => a.followUp - c.followUp); remind(due);
  try { localStorage.setItem(remKey, JSON.stringify(seen)); } catch (e) {}
  if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('.sheetwrap,#box')) { const b = $('.top .badge'); const n = dueRows().length; if (b) b.textContent = n; }
}

/* ---------------- public home page + login ---------------- */
// visitors see the home page; people who were working (session ended) or who always use one business go straight to sign-in
function wantsLanding() {
  if (MODE !== 'server' || UI.wasIn || !window.RLanding) return false;
  const h = (location.hash || '').slice(1); if (h === '/home') return true; if (h && h !== '/') return false;
  try { return !localStorage.getItem('rarevo-gate'); } catch (e) { return true; }
}
function renderLanding() {
  document.body.classList.remove('app-on'); applyTheme();
  const draw = () => { if (S || !wantsLanding()) return; const br = brandOf(); const h = window.RLanding({ name: br.name || 'RAREVO', mark: logoMark(), esc }); if (UI.lpHtml !== h || !$('#lp')) { UI.lpHtml = h; $('#app').innerHTML = h; } };
  draw(); if (!UI.loginBrand) fetch('/api/gates').then(r => r.ok ? r.json() : null).then(j => { if (j && j.brand && !S) { UI.loginBrand = j.brand; if (scrollY < 40) draw(); } }).catch(() => {});
}
function renderLogin() {
  if (wantsLanding()) return renderLanding();
  document.body.classList.remove('app-on'); applyTheme();
  const h = (location.hash || '').slice(1), m = h.match(/^\/login\/([^/]+)/), admin = /^\/admin/.test(h);
  let gate = m ? decodeURIComponent(m[1]) : ''; if (!gate && !admin) { try { gate = localStorage.getItem('rarevo-gate') || ''; } catch (e) {} }
  let remembered = ''; try { remembered = localStorage.getItem('rarevo-login') || ''; } catch (e) {}
  const draw = (g, gates) => {
    if (S) return; if (g && g.brand) UI.loginBrand = { ...g.brand, sub: 'CRM workspace' };
    const cats = [['owner', 'Business admin'], ['manager', 'Manager'], ['staff', 'Team member'], ['viewer', 'Viewer / read-only'], ['super', 'RAREVO system admin']];
    const showBiz = !g && !admin && gates && gates.length;
    $('#app').innerHTML = `<div class="login"><form class="card stack" id="loginForm" data-gate="${esc(g ? g.slug : '')}" novalidate>
     <button type="button" class="lgback" data-act="lphome">← Home</button>
     ${g ? `<div class="lh">${bav(g, 'lg')}<div><b>${esc(g.name)}</b><small>${esc(g.industry || 'CRM')} · secure login</small></div></div>`
       : `<div class="lh">${logoMark()}<div><b>${esc(brandOf().name)} CRM</b><small>${admin ? 'System admin sign in' : 'Sign in to your workspace'}</small></div></div>`}
     ${showBiz ? `<label class="f">Business<select class="sel" id="lgB"><option value="">Choose your business…</option>${gates.map(x => `<option value="${esc(x.slug)}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
     ${!admin ? `<label class="f">Account type<select class="sel" id="lgK">${cats.map(([k, l]) => `<option value="${k}" ${k === (UI.loginAs && UI.loginAs !== 'super' ? UI.loginAs : 'owner') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
     <label class="f">Login ID<input class="inp" id="lgE" autocomplete="username" required placeholder="e.g. ${esc(g ? g.slug : 'business')}.admin" value="${esc(remembered)}" autocapitalize="none" spellcheck="false"></label>
     <label class="f">Password<span class="pwwrap"><input class="inp" id="lgP" type="password" autocomplete="current-password" required><button type="button" class="pweye" data-act="pweye" aria-label="Show password">${ic('eye')}</button></span></label>
     <div id="lgCaps" class="small" style="color:var(--red)" hidden>Caps Lock is on</div>
     <div class="lrow"><label><input type="checkbox" id="lgR" ${remembered ? 'checked' : 'checked'}>Remember me</label><button type="button" class="lnk" data-act="forgotpw">Forgot password?</button></div>
     <div id="lgHelp" hidden class="acct">Passwords are never stored in a way anyone can read. ${g ? `Ask the <b>${esc(g.name)}</b> business admin to reset it` : 'Ask your business admin to reset it'} — they will give you a temporary password that you change after signing in. Business admins: contact RAREVO MEDIA.</div>
     <div id="lgErr" aria-live="polite"></div>
     <button class="btn pri" type="submit" id="lgGo">${ic('lock')}Sign in securely</button>
     <p class="hint" style="text-align:center;margin:0">Your role and access come from your account. 5 wrong tries lock the login for 15 minutes.</p>
     <p class="hint" style="text-align:center;margin:0">Powered by RAREVO MEDIA${g ? ` · <a href="#/login" data-act="toadmin">Other business</a>` : (admin ? ` · <a href="#/login" data-act="toadmin">Business login</a>` : ` · <a href="#/admin" data-act="toadmin">System admin</a>`)}</p></form></div>`;
    const e = remembered ? $('#lgP') : $('#lgB') || $('#lgE'); if (e) e.focus();
    const sel = $('#lgB'); if (sel && gate) sel.value = gate;
    const k = $('#lgK'); if (k) k.addEventListener('change', () => { const bb = $('#lgB'); if (bb) bb.closest('label').hidden = k.value === 'super'; });
    const pw = $('#lgP'); if (pw) pw.addEventListener('keyup', ev => { const c = $('#lgCaps'); if (c && ev.getModifierState) c.hidden = !ev.getModifierState('CapsLock'); });
  };
  const gatesP = (!gate && !admin) ? fetch('/api/gates').then(r => r.ok ? r.json() : { gates: [] }).then(j => { UI.loginBrand = j.brand || null; return j.gates || []; }).catch(() => []) : Promise.resolve([]);
  if (gate) fetch('/api/gate/' + encodeURIComponent(gate)).then(r => r.ok ? r.json() : null).then(g => g ? draw(g, []) : gatesP.then(gs => draw(null, gs))).catch(() => draw(null, [])); else gatesP.then(gs => draw(null, gs));
}
function mustChangeCheck() {
  if (!S || !S.me || !S.me.mustChange || MODE === 'demo' || S.viewingAs || UI.mcShown) return; UI.mcShown = true;
  modal('Set your own password', `<p class="hint" style="margin-top:0">For security, please replace the password you were given with your own before you continue.</p><div class="form"><label class="f full">Password you were given<input class="inp" type="password" id="pwC" autocomplete="current-password"></label><label class="f full">New password (min 8 characters)<input class="inp" type="password" id="pwN" autocomplete="new-password"></label><label class="f full">Type it again<input class="inp" type="password" id="pwN2" autocomplete="new-password"></label></div>`, `<button class="btn pri" data-act="savepw2">Save password</button>`, { nofocus: false });
  const x = $('#box .x, #box [data-act="close"]'); if (x) x.remove(); $('#modal').dataset.lock = '1';
}
/* ---------------- actions ---------------- */
async function updateRow(id, patch, hard) {
  if (patch && patch.owner) { const a = await askOwner([id], patch.owner); if (!a) { softRender(); return toast('Nothing was changed'); } if (a.ids.length > 1 || a.to !== patch.owner) { try { const r = await api('POST', '/rows/batch', { ids: a.ids, action: 'assign', patch: { owner: a.to } }); r.rows.forEach(putRow); softRender(); toast('Given to ' + uname(a.to)); } catch (e) { toast(e.message, '', 1); } return; } }
  try { const r = await api('PUT', '/rows/' + id, patch); putRow(r); if (hard) softRender(); }
  catch (e) { toast(e.message, '', 1); softRender(); }
}
const A = {
  close: closeModal,
  menu: el => { const from = el.dataset.from || ''; UI.menu = UI.menu === el.dataset.v && UI.menuFrom === from ? null : el.dataset.v; UI.menuFrom = from; if (UI.menu === 'bell') { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} } render(); },
  asuser: el => { window.RDemo.setUser(el.dataset.id); UI.menu = null; UI.sel.clear(); refresh(); },
  resetdemo: () => confirmBox('Reset demo data?', 'All demo businesses, sheets and records go back to the sample data.', 'doreset'),
  doreset: () => { window.RDemo.reset(); closeModal(); UI.menu = null; refresh(); },
  logout: async () => { await api('POST', '/logout').catch(() => {}); cacheClear(); S = null; UI.wasIn = false; if (location.hash && location.hash !== '#/') location.hash = '/'; renderLogin(); scrollTo(0, 0); },
  pw: () => { UI.menu = null; render(); modal('Change password', `<div class="form"><label class="f full">Current password<input class="inp" type="password" id="pwC"></label><label class="f full">New password<input class="inp" type="password" id="pwN"></label></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savepw">Save</button>`); },
  savepw2: () => { if (v('pwN').length < 8) return toast('Use at least 8 characters', '', 1); if (v('pwN') !== v('pwN2')) return toast('The two new passwords do not match', '', 1);
    run(async () => { await api('PUT', '/me/password', { current: v('pwC'), password: v('pwN') }); S.me.mustChange = false; delete $('#modal').dataset.lock; closeModal(); }, 'Password saved — you are all set'); },
  pweye: el => { const i = el.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); },
  sharelogin: el => shareModal(el.dataset.id),
  // the old password cannot be shown (only a scrambled copy is stored), so sending the login makes a new one; ask first
  sendlogin: el => { const u = U(el.dataset.id); if (!u) return; confirmBox('Send login to ' + u.name + '?', `A new password is made for ${u.name} (${u.username}) and the login message opens to send on WhatsApp or Gmail. Their old password stops working, and they set their own password at first sign-in.`, 'shresend', { id: u.id }); },
  shresend: el => { const u = S.users.find(x => x.id === el.dataset.id), pw = genPw(); run(async () => { await api('PUT', '/users/' + u.id, { password: pw }); credModal(u, pw); }); },
  shblock: el => { const u = S.users.find(x => x.id === el.dataset.id), on = !u.disabled; run(async () => { const r = await api('PUT', '/users/' + u.id, { disabled: on }); Object.assign(u, r); shareModal(u.businessId); }, on ? u.name + ' can no longer sign in' : u.name + ' can sign in again'); },
  shnew: el => { closeModal(); A.clientlogin ? A.clientlogin(el) : userModal('', el.dataset.id, 'owner'); },
  savepw: () => run(async () => { await api('PUT', '/me/password', { current: v('pwC'), password: v('pwN') }); closeModal(); }, 'Password changed'),
  homef: el => { UI.home.f = el.dataset.v; render(); },
  addbiz: () => {
    const two = (id, t, h, a, b2) => `<div><b class="small">${t}</b><div class="hint" style="margin:0">${h}</div></div><select class="sel" id="${id}" aria-label="${t}"><option value="1">${a}</option><option value="0">${b2}</option></select>`;
    modal('Add business', `<div class="form"><label class="f full">Business name<input class="inp" id="nbN" placeholder="e.g. City Homes"></label>${catPicker('nbc', '', '')}<label class="f">Status<select class="sel" id="nbS"><option value="active">Active</option><option value="onboarding">Onboarding</option><option value="paused">Paused</option></select></label><label class="f">WhatsApp number<input class="inp" id="nbP" placeholder="+91…"></label><label class="f">Colour<input class="inp" type="color" id="nbC" value="#2563eb" style="padding:2px"></label></div>
    <div class="nbs"><h3>Owner login</h3><p class="hint">The business admin. Sees and changes everything of this business, nothing of other businesses.</p><label class="sw"><input type="checkbox" id="nbL" checked>Create the owner login</label><div class="form" style="margin-top:8px"><label class="f">Owner name<input class="inp" id="nbON" placeholder="Client's name"></label><label class="f">Email (optional)<input class="inp" id="nbOE" type="email" placeholder="client@company.com"></label></div></div>
    <div class="nbs"><h3>Team logins <span class="muted small">optional</span></h3><p class="hint">Manager: sees and assigns every lead. Team member: works on the leads given to them.</p><div id="nbTm">${[0, 1, 2].map(nbPerson).join('')}</div><button class="btn sm" type="button" data-act="nbmore">${ic('plus')}Add another person</button></div>
    <div class="nbs"><h3>WhatsApp <span class="muted small">optional, can be connected later</span></h3><p class="hint">In Rarevo WhatsApp open this business → CRM and copy these three. Chats then come in every minute.</p><div class="form"><label class="f full">API URL<input class="inp" id="nbWU" placeholder="https://wa.rarevoindia.com/api/crm/v1"></label><label class="f">API key<input class="inp" id="nbWK" type="password" autocomplete="off" placeholder="rvk_live_…"></label><label class="f">API password<input class="inp" id="nbWP" type="password" autocomplete="new-password"></label></div></div>
    <div class="nbs"><h3>Options</h3><p class="hint">The owner finds all of these in Settings and can change them there.</p><div class="nbo">
     ${two('nbOwn', 'Team members see', 'Other people’s and unassigned leads stay hidden', 'Only their own leads', 'All leads in their sheets')}${two('nbUpd', 'Team members can', 'Edit every field of their leads. Filled cells cannot be cleared, and only admins delete', 'Edit, no clearing', 'Change everything')}${two('nbShs', 'Assigned leads in sheets', 'The sheet of a lead opens for its person, with only their leads', 'Show in the sheet too', 'Master sheet only')}${two('nbMan', 'New leads', 'Unassigned until an admin or manager gives them to someone', 'Leave unassigned', 'Share out to the team')}${two('nbMon', 'WhatsApp sheet', 'A new sheet starts by itself on the 1st', 'New sheet every month', 'One sheet')}${two('nbRep', 'Same number again', 'The new row gets the status Repeated', 'Mark as Repeated', 'Do not mark')}${two('nbCol', 'Colour of Repeated rows', 'Light purple row', 'Purple row', 'No colour')}</div></div>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savenewbiz">Create business</button>`, { wide: true }); },
  nbmore: () => { const t = $('#nbTm'), n = t.children.length; if (n < 30) t.insertAdjacentHTML('beforeend', nbPerson(n)); $('#nbT' + n) && $('#nbT' + n).focus(); },
  // everything is checked before the business is made; after that a step that fails is shown in the summary, nothing is made twice
  savenewbiz: el => run(async () => {
    const name = v('nbN').trim(), on = v('nbON').trim(), oe = v('nbOE').trim(), wa = { url: v('nbWU').trim(), key: v('nbWK').trim(), password: v('nbWP').trim() }, wn = Object.values(wa).filter(Boolean).length;
    if (!name) throw new Error('Business name is required');
    if (v('nbL') && !on) throw new Error('Enter the owner name, or untick “Create the owner login”');
    if (wn && wn < 3) throw new Error('WhatsApp needs all three: API URL, key and password. Or leave all three empty');
    const people = [...$('#nbTm').children].map((x, i) => ({ name: v('nbT' + i).trim(), role: v('nbR' + i) })).filter(x => x.name), cv = catVal('nbc'); if (!cv.main) throw new Error('Choose the main category');
    if (v('nbMan') === '0' && !people.length) throw new Error('To share out new leads, add at least one person to the team');
    const opt = { staffAll: v('nbOwn') === '0', staffFull: v('nbUpd') === '0' ? true : 'edit', staffSheets: v('nbShs') === '1', waMonthly: v('nbMon') === '1', repMark: v('nbRep') === '1', repColor: v('nbCol') === '1' }, share = v('nbMan') === '0', head = { name, main: cv.main, sub: cv.sub, industry: cv.sub, status: v('nbS'), phone: v('nbP'), color: v('nbC') };
    if (v('nbL')) people.unshift({ name: on, email: oe, role: 'owner' });
    el.disabled = true; el.textContent = 'Creating…';
    let r; try { r = await api('POST', '/businesses', head); } catch (e) { el.disabled = false; el.textContent = 'Create business'; throw e; }
    const id = r.business.id, made = [], bad = [], step = async (what, f) => { try { return await f(); } catch (e) { bad.push(what + ': ' + e.message); return null; } }; putBiz(r.business); putSheet(r.sheet);
    for (const p of people) { const pw = genPw(), u = await step('Login for ' + p.name, () => api('POST', '/users', { name: p.name, email: p.email || '', role: p.role, businessId: id, password: pw })); if (u) { S.users.push(u); made.push({ u, pw }); } }
    const pool = made.filter(x => ['manager', 'staff'].includes(x.u.role)).map(x => x.u.id), b2 = await step('Options', () => api('PUT', '/businesses/' + id, { ...opt, assign: { mode: share ? 'round' : 'manual', pool, idx: 0 } })); if (b2) putBiz(b2);
    let waMsg = 'Not connected yet. The owner or you can do it in Settings → WhatsApp connection';
    if (wn) { const w = await step('WhatsApp', () => api('PUT', `/businesses/${id}/rarevo`, wa)); if (w) { putBiz(w); if (w.rarevo && w.rarevo.status === 'error') { bad.push('WhatsApp was saved, but the check failed: ' + w.rarevo.error); waMsg = 'Saved, but not working yet'; } else { waMsg = 'Connected'; const sy = await step('First WhatsApp sync', () => api('POST', `/businesses/${id}/rarevo/sync`)); if (sy && sy.business) putBiz(sy.business); } } }
    render(); nbDone(r.business, made, bad, waMsg);
  }),
  nbcopy: el => { const x = (UI.nbMade || [])[+el.dataset.i]; if (x) copyText(loginMsg(x.u, x.pw), 'Login message copied'); },
  nbcopyall: () => copyText((UI.nbMade || []).map(x => `${x.u.name} (${ROLE_N[x.u.role]})\nLogin ID: ${x.u.username}\nPassword: ${x.pw}`).join('\n\n') + `\n\nLogin page: ${UI.nbLink}`, 'All logins copied'),
  nbopen: el => { closeModal(); refresh().then(() => go(`/b/${el.dataset.id}/settings`)); },
  connect: el => connectModal(el.dataset.id, el.dataset.v),
  saveconn: el => run(async () => {
    const id = el.dataset.id, w = el.dataset.v, b = B(id); el.disabled = true; el.textContent = 'Checking…';
    let r;
    if (w === 'wa') { const key = v('cnKey') || '', pw = v('cnPw') || ''; if (b.rarevo && (!key || !pw)) throw new Error('Paste the API key and password again to save changes'); r = await api('PUT', `/businesses/${id}/rarevo`, { url: v('cnUrl'), key, password: pw }); }
    else { const tok = v('cnTok'); if (b.meta && !tok) throw new Error('Paste the access token again to save changes'); r = await api('PUT', `/businesses/${id}/meta`, { adAccountId: v('cnAct'), pageId: v('cnPage'), token: tok, version: v('cnVer') }); }
    putBiz(r); delete UI.wa[id]; render(); connectModal(id, w);
    const c = w === 'wa' ? r.rarevo : r.meta; if (c.status === 'error') toast('Saved, but the check failed', c.error, 1); else toast('Connected', w === 'wa' ? 'Press Sync now on the WhatsApp tab to load contacts' : 'Press Sync spend on the Meta tab');
  }),
  disconnect: el => confirmBox('Disconnect?', 'The saved credentials are removed from the CRM. Records already in sheets stay.', 'dodisconnect', { id: el.dataset.id, v: el.dataset.v }),
  dodisconnect: el => run(async () => { const r = await api('DELETE', `/businesses/${el.dataset.id}/${el.dataset.v === 'wa' ? 'rarevo' : 'meta'}`); putBiz(r); delete UI.wa[el.dataset.id]; closeModal(); render(); }, 'Disconnected'),
  cat: el => { const bid = el.dataset.id; UI.cat[bid] = el.dataset.v; UI.sel.clear(); if (R.tab === 'master') return render(); const f = sheetsOf(bid).find(s => !el.dataset.v || s.category === el.dataset.v); go(f ? `/b/${bid}/sheets/${f.id}` : `/b/${bid}/master`); },
  fs: () => { UI.fs = !UI.fs; render(); },
  side: () => { UI.noside = !UI.noside; render(); },
  newsheet: el => { const cats = [...new Set(sheetsOf(el.dataset.id).map(s => s.category))]; modal('New sheet', `<div class="form"><label class="f">Sheet name<input class="inp" id="nsN" value="Sheet ${sheetsOf(el.dataset.id).length + 1}"></label><label class="f">Category<input class="inp" id="nsC" list="nscats" value="${esc(UI.cat[el.dataset.id] || 'General')}"><datalist id="nscats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label><label class="f full">Extra columns (comma separated, optional)<input class="inp" id="nsCols" placeholder="City, Budget, Product"></label></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savesheet" data-id="${el.dataset.id}">Create sheet</button>`); },
  savesheet: el => run(async () => { const s = await api('POST', '/sheets', { businessId: el.dataset.id, name: v('nsN'), category: v('nsC'), columns: v('nsCols').split(',').map(x => x.trim()).filter(Boolean).map(n => ({ name: n })) }); putSheet(s); closeModal(); go(`/b/${s.businessId}/sheets/${s.id}`); }, 'Sheet created'),
  editsheet: el => { const s = SH(el.dataset.id); modal('Sheet details', `<div class="form"><label class="f">Name<input class="inp" id="esN" value="${esc(s.name)}"></label><label class="f">Category<input class="inp" id="esC" value="${esc(s.category)}"></label></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveeditsheet" data-id="${s.id}">Save</button>`); },
  saveeditsheet: el => run(async () => { putSheet(await api('PUT', '/sheets/' + el.dataset.id, { name: v('esN'), category: v('esC') })); closeModal(); render(); }, 'Sheet saved'),
  delsheet: el => { closePop(); const s = SH(el.dataset.id); confirmBox('Delete sheet?', `“${s.name}” is removed for everyone and its ${S.rows.filter(r => r.sheetId === s.id).length} records leave the master sheet. The records can be restored from Deleted rows (Master sheet tab ▾) any time.`, 'dodelsheet', { id: s.id }); },
  dodelsheet: el => run(async () => { const s = SH(el.dataset.id); await api('DELETE', '/sheets/' + s.id); S.sheets = S.sheets.filter(x => x.id !== s.id); S.rows = S.rows.filter(r => r.sheetId !== s.id); closeModal(); if (R.tab === 'sources') render(); else go(`/b/${s.businessId}/master`); }, 'Sheet deleted'),
  addcol: el => modal('Add column', `<div class="form"><label class="f">Column name<input class="inp" id="acN" placeholder="e.g. Budget"></label><label class="f">Type<select class="sel" id="acT"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown (your options)</option><option value="multi">Multi-select (pick many)</option><option value="yesno">Yes / No</option><option value="check">Checkbox</option></select></label><label class="f full">Dropdown options (comma separated)<input class="inp" id="acO"></label></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveaddcol" data-id="${el.dataset.id}">Add column</button>`),
  saveaddcol: el => run(async () => { const s = SH(el.dataset.id); if (!v('acN').trim()) throw new Error('Column name is required'); putSheet(await api('PUT', '/sheets/' + s.id, { columns: [...s.columns, { name: v('acN'), type: v('acT'), options: v('acO').split(',').map(x => x.trim()).filter(Boolean) }] })); closeModal(); render(); }, 'Column added'),
  cols: el => colsModal(el.dataset.id),
  savecols: el => run(async () => {
    const s = SH(el.dataset.id), labels = {}, hidden = [];
    Object.keys(BLABEL).forEach(k => { const x = v('bl-' + k).trim(); if (x && x !== BLABEL[k]) labels[k] = x; if (k !== 'name' && !v('bs-' + k)) hidden.push(k); });
    const cols = s.columns.map((c, i) => ({ id: c.id, name: v('ec-' + i) || c.name, type: v('et-' + i) || c.type, options: String(v('eo-' + i)).split(',').map(x => x.trim()).filter(Boolean), del: v('ed-' + i) })).filter(c => !c.del);
    if (v('nc-n').trim()) cols.push({ name: v('nc-n').trim(), type: v('nc-t'), options: String(v('nc-o')).split(',').map(x => x.trim()).filter(Boolean) });
    putSheet(await api('PUT', '/sheets/' + s.id, { columns: cols, labels, hidden })); closeModal(); render();
  }, 'Columns saved'),
  saverename: el => run(async () => {
    const s = SH(el.dataset.id), k = el.dataset.v, name = v('rnN').trim();
    if (k.startsWith('d:')) { const cols = s.columns.map(c => c.id === k.slice(2) ? { ...c, name: name || c.name } : c); putSheet(await api('PUT', '/sheets/' + s.id, { columns: cols })); }
    else { const labels = { ...(s.labels || {}) }; if (name && name !== BLABEL[k]) labels[k] = name; else delete labels[k]; putSheet(await api('PUT', '/sheets/' + s.id, { labels })); }
    closeModal(); softRender();
  }, 'Header renamed'),
  import: el => impSheetModal(el.dataset.id, el.dataset.v),
  impgo: impGo, impconfirm: impConfirm, impback: () => impModal(),
  addrow: el => run(async () => { const r = await addU({ sheetId: el.dataset.id, source: 'Manual' }); putRow(r); const k = Object.keys(UI.scopes).find(x => UI.scopes[x].sid === el.dataset.id); if (k) { gs(k).sort = 'added'; gs(k).dir = -1; gs(k).q = ''; } render(); setTimeout(() => { const i = $(`[data-id="${r.id}"][data-f="name"]`); if (i) i.focus(); }, 40); }),
  sort: el => { const go2 = () => { const g = gs(el.dataset.g); g.dir = g.sort === el.dataset.v ? -g.dir : 1; g.sort = el.dataset.v; softRender(); }; clearTimeout(UI.sortT); if (el.dataset.ren) UI.sortT = setTimeout(go2, 260); else go2(); },
  gcol: el => { const g = gs(el.dataset.g); g.col = g.col === el.dataset.v ? '' : el.dataset.v; softRender(); },
  more: el => { gs(el.dataset.g).limit += 500; softRender(); },
  color: el => { const r = RW(el.dataset.id), L = colorsOf(r.businessId), i = L.indexOf(r.color); updateRow(r.id, { color: i === L.length - 1 ? '' : L[i + 1] }, true); },
  selrow: el => { el.checked ? UI.sel.add(el.dataset.id) : UI.sel.delete(el.dataset.id); softRender(); },
  selall: el => { const sc = UI.scopes[el.dataset.g], g = gs(el.dataset.g), ids = gfilter(sc).slice(0, vOn() || UI.vSmall ? 1e9 : g.limit).map(r => r.id); if (el.checked) ids.forEach(i => UI.sel.add(i)); else ids.forEach(i => UI.sel.delete(i)); softRender(); },
  bulk: el => {
    const ids = [...UI.sel], w = el.dataset.v;
    if (w === 'clear') { UI.sel.clear(); return softRender(); }
    if (w === 'export') return download(`records-${ymd(Date.now())}.csv`, rowsCsv(S.rows.filter(r => UI.sel.has(r.id))));
    if (w === 'delete') return confirmBox('Delete records?', `${ids.length} records will be deleted for everyone.`, 'dobulkdel');
    let patch = null, action = 'update';
    if (w === 'assign') { const o = v('bkOw'); if (!o) return toast('Choose who to assign to', '', 1); patch = { owner: o === '-' ? '' : o }; action = 'assign'; }
    if (w === 'status') { if (!v('bkSt')) return toast('Choose a status', '', 1); patch = { status: v('bkSt') }; }
    if (w === 'fu') { const t = pDT(v('bkFu')); if (!t) return toast('Pick a date and time', '', 1); patch = { followUp: t }; }
    if (w === 'move') { if (!v('bkSh')) return toast('Choose a sheet', '', 1); patch = { sheetId: v('bkSh') }; }
    run(async () => { const r = await batchU({ ids, action, patch }); r.rows.forEach(putRow); UI.sel.clear(); softRender(); }, `Updated ${ids.length} records`);
  },
  bulkfu: el => { const ids = UI.sel.size ? [...UI.sel] : rngRowIds(); if (!ids.length) return toast('Tick rows first'); closePop(); const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 0, 0, 0); const fu = el.dataset.v === '1' ? t.getTime() : el.dataset.v === '0' ? null : +el.dataset.v;
    run(async () => { const r = await batchU({ ids, action: 'update', patch: { followUp: fu } }); r.rows.forEach(putRow); softRender(); }, fu ? `${ids.length} added to follow-ups · ${fT(fu)}` : 'Follow-up removed'); },
  ctxfu: () => { const ids = UI.sel.size ? [...UI.sel] : rngRowIds(); const n = ids.length, now = new Date(), at = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.getTime(); };
    popMenu(UI.popAnchor || $('.gs'), `<div class="mh small muted">Follow-up for ${n} record${n > 1 ? 's' : ''}</div>` + pi('bulkfu', 'In 1 hour', { v: Date.now() + HR }) + pi('bulkfu', 'Today 6 pm', { v: at(0, 18) }) + pi('bulkfu', 'Tomorrow 10 am', { v: 1 }) + pi('bulkfu', 'In 3 days', { v: at(3, 10) }) + pi('bulkfu', 'Next week', { v: at(7, 10) }) + pi('ctxfupick', 'Pick date & time…') + (ids.some(id => CAN((RW(id) || {}).businessId, 'fu.delete')) ? '<hr>' + pi('bulkfu', 'Remove follow-up', { v: 0 }) : '')); },
  ctxfupick: () => { closePop(); modal('Set follow-up', `<label class="f">Date & time<input class="inp" type="datetime-local" id="cfu"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="docfu">Save</button>`); },
  docfu: () => { const t = pDT(v('cfu')); if (!t) return toast('Pick a date and time', '', 1); closeModal(); A.bulkfu({ dataset: { v: t } }); },
  ctxtick: () => { closePop(); rngRowIds().forEach(id => UI.sel.add(id)); softRender(); },
  ctxmove: el => { const ids = UI.sel.size ? [...UI.sel] : rngRowIds(), r0 = RW(ids[0]); if (!r0) return; popMenu(UI.popAnchor || el, `<div class="mh small muted">Move ${ids.length} to sheet…</div>` + sheetsOf(r0.businessId).map(x => pi('domove', esc(x.name), { id: x.id })).join('')); },
  domove: el => { const ids = UI.sel.size ? [...UI.sel] : rngRowIds(); closePop(); run(async () => { const r = await batchU({ ids, action: 'update', patch: { sheetId: el.dataset.id } }); r.rows.forEach(putRow); softRender(); }, `Moved to ${SH(el.dataset.id).name}`); },
  dobulkdel: () => run(async () => { const ids = [...UI.sel]; await batchU({ ids, action: 'delete' }); S.rows = S.rows.filter(r => !UI.sel.has(r.id)); UI.sel.clear(); closeModal(); softRender(); }, 'Deleted'),
  export: el => { const sc = UI.scopes[el.dataset.g]; download(`${sc.bid ? ((B(sc.bid) || {}).name || 'crm') : 'all-businesses'}-${sc.sid === 'master' ? 'master' : ((SH(sc.sid) || {}).name || 'sheet')}-${ymd(Date.now())}.csv`.replace(/[^\w.-]+/g, '-'), rowsCsv(gfilter(sc))); },
  open: el => { UI.menu = null; detail(el.dataset.id); },
  meet: el => meet(el.dataset.id),
  gsave: el => { const r = RW(el.dataset.id), st = pDT(v('mS')); el.href = gUrl(); if (r && st) { const p = { followUp: inDT(st), note: 'Meeting scheduled for ' + fDT(st) + ' with ' + v('mG') }; if (STATUSES.indexOf(r.status) < 3) p.status = 'Meeting set'; updateRow(r.id, p, true); } setTimeout(closeModal, 60); },
  done: el => doneModal(el.dataset.id),
  savedone: el => { const p = { note: 'Follow-up done' + (v('dN') ? ': ' + v('dN') : ''), status: v('dS'), fuDone: true }; if (v('dN')) p.notes = v('dN'); if (v('dP') !== '') p.price = v('dP'); if (!['Won', 'Lost'].includes(v('dS'))) p.followUp = v('dF'); closeModal(); updateRow(el.dataset.id, p, true); toast('Follow-up saved'); },
  snooze: el => { const r = RW(el.dataset.id); updateRow(r.id, { followUp: inDT(q15(Math.max(Date.now(), r.followUp) + Number(el.dataset.v) * MIN)) }, true); },
  chat: el => chat(el.dataset.id),
  wasync: el => loadContacts(el.dataset.id, true),
  wasel: el => { el.checked ? UI.waSel.add(el.dataset.v) : UI.waSel.delete(el.dataset.v); render(); },
  wachat: el => waChat(el.dataset.id, el.dataset.v, el.dataset.n),
  waadd: el => waImport(el.dataset.id, [...UI.waSel]),
  waaddall: el => { const inCrm = new Set(rowsOf(el.dataset.id).map(r => digits(r.phone))); waImport(el.dataset.id, ((UI.wa[el.dataset.id] || {}).contacts || []).filter(c => !inCrm.has(digits(c.number))).map(c => c.number)); },
  metasync: el => { const [from, to] = mRange(); run(async () => { el.disabled = true; const r = await api('POST', `/businesses/${el.dataset.id}/meta/sync-spend`, { since: from, until: to }); S.spend = S.spend.filter(s => s.businessId !== el.dataset.id).concat(r.spend); putBiz(r.business); render(); return r; }).then(r => r && toast(`Synced ${r.count} spend rows from Meta`)).finally(() => render()); },
  metaleads: el => metaLeads(el.dataset.id),
  mlgo: el => run(async () => { const forms = $$('.mform').filter(x => x.checked).map(x => x.value); el.disabled = true; el.textContent = 'Importing…'; const r = await api('POST', `/businesses/${el.dataset.id}/meta/import-leads`, { formIds: forms, sheetId: v('mlSheet'), since: v('mlSince') }); r.rows.forEach(putRow); if (r.sheet) putSheet(r.sheet); closeModal(); render(); toast(`Imported ${r.rows.length} Meta leads`, r.skipped ? r.skipped + ' already in the sheet' : ''); }),
  mrange: el => { UI.meta.range = el.dataset.v; render(); },
  addspend: el => modal('Add spend', `<div class="form"><label class="f">Date<input class="inp" type="date" id="spD" value="${ymd(Date.now())}"></label><label class="f">Campaign<input class="inp" id="spC" placeholder="Campaign name"></label><label class="f">Spend<input class="inp" type="number" id="spS"></label><label class="f">Clicks<input class="inp" type="number" id="spK"></label><label class="f">Impressions<input class="inp" type="number" id="spI"></label><label class="f">Leads<input class="inp" type="number" id="spL"></label></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savespend" data-id="${el.dataset.id}">Save</button>`),
  savespend: el => run(async () => { if (!v('spS')) throw new Error('Enter the amount spent'); const r = await api('POST', '/spend/bulk', { businessId: el.dataset.id, rows: [{ date: v('spD'), campaign: v('spC') || 'Manual entry', spend: v('spS'), clicks: v('spK'), impressions: v('spI'), leads: v('spL') }] }); S.spend = S.spend.filter(s => s.businessId !== el.dataset.id).concat(r.spend); closeModal(); render(); }, 'Spend saved'),
  spendcsv: el => modal('Import spend CSV', `<p class="hint">Columns: date, campaign, spend, impressions, clicks, leads (the export from Meta Ads Manager works — use “Day” breakdown).</p><input class="inp" type="file" id="spF" accept=".csv,.txt" style="margin-top:10px;padding-top:5px;width:100%">`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dospendcsv" data-id="${el.dataset.id}">Import</button>`),
  dospendcsv: el => run(async () => {
    const f = $('#spF').files[0]; if (!f) throw new Error('Choose a CSV file'); const arr = parseCsv(await f.text()); const h = arr.shift().map(x => x.toLowerCase());
    const ix = re => h.findIndex(x => re.test(x)), di = ix(/date|day|reporting starts/), ci = ix(/campaign/), si = ix(/spen|amount/), ii = ix(/impression/), ki = ix(/click/), li = ix(/lead|result/);
    if (di < 0 || si < 0) throw new Error('Need at least a date column and a spend column');
    const rows = arr.map(r => { const t = new Date(String(r[di]).trim() + (String(r[di]).length === 10 ? 'T00:00' : '')); return { date: isNaN(t) ? '' : ymd(t.getTime()), campaign: ci >= 0 ? r[ci] : 'Imported', spend: parseFloat(String(r[si]).replace(/[^\d.]/g, '')) || 0, impressions: ii >= 0 ? +String(r[ii]).replace(/\D/g, '') : 0, clicks: ki >= 0 ? +String(r[ki]).replace(/\D/g, '') : 0, leads: li >= 0 ? +String(r[li]).replace(/\D/g, '') : 0 }; }).filter(r => r.date);
    const r = await api('POST', '/spend/bulk', { businessId: el.dataset.id, rows }); S.spend = S.spend.filter(s => s.businessId !== el.dataset.id).concat(r.spend); closeModal(); render(); toast(`Imported ${r.count} spend rows`);
  }),
  delspend: el => run(async () => { await api('DELETE', '/spend/' + el.dataset.id); S.spend = S.spend.filter(s => s.id !== el.dataset.id); render(); }),
  spendexport: el => { const b = B(el.dataset.id), [f, t] = mRange(); download(`meta-spend-${ymd(Date.now())}.csv`, toCsv(['Date', 'Campaign', 'Spend', 'Impressions', 'Clicks', 'Leads', 'From'], spendOf(b.id, f, t).sort((a, c) => a.date.localeCompare(c.date)).map(s => [s.date, s.campaign, s.spend, s.impressions, s.clicks, s.leads, s.source]))); },
  repcsv: el => { const b = B(el.dataset.id); download(`${b.name}-report-${ymd(Date.now())}.csv`.replace(/[^\w.-]+/g, '-'), repCsv(b)); },
  repcopy: el => copyText(repCsv(B(el.dataset.id)).replace(/,/g, '\t'), 'Report copied'),
  savebiz: el => run(async () => { const labels = { ...((B(el.dataset.id) || {}).colorLabels || {}) }; COLORS.forEach(c => { labels[c] = v('bsL-' + c) || LABELS[c]; }); putBiz(await api('PUT', '/businesses/' + el.dataset.id, { name: v('bsName'), industry: v('bsInd'), status: v('bsSt'), color: v('bsCol'), phone: v('bsPh'), currency: (v('bsCur') || 'INR').toUpperCase(), meetEmails: v('bsMeet'), colorLabels: labels })); render(); }, 'Saved'),
  saveassign: el => run(async () => { const b = B(el.dataset.id); putBiz(await api('PUT', '/businesses/' + b.id, { assign: { mode: v('asMode'), pool: $$('.aspool').filter(x => x.checked).map(x => x.value), idx: (b.assign || {}).idx || 0 } })); render(); }, 'Assignment saved'),
  delbiz: el => confirmBox('Delete business?', `${B(el.dataset.id).name} and all its sheets, records and spend will be removed from the CRM.`, 'dodelbiz', { id: el.dataset.id }),
  dodelbiz: el => run(async () => { await api('DELETE', '/businesses/' + el.dataset.id); closeModal(); await refresh(); go('/'); }, 'Business deleted'),
  user: el => userModal(el.dataset.id, el.dataset.b || (R.page === 'biz' ? R.bid : '')),
  clientlogin: el => userModal('', el.dataset.id, 'owner'),
  regen: () => { const i = $('#usPw'); if (i) i.value = genPw(); },
  copyv: el => copyText(el.dataset.v, 'Copied'),
  copycred: () => copyText(UI.cred || '', 'Message copied — paste it in WhatsApp or email'),
  // a number given: open that person's chat with the login message typed in; no number: WhatsApp asks whom to send it to
  credwa: () => { const d = String(v('credPh') || '').replace(/\D/g, ''); if (d && d.length < 10) return toast('Enter the full WhatsApp number', 'With country code for numbers outside India', 1); const n = d.length === 10 ? '91' + d : d.replace(/^0+/, ''); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(UI.cred || ''), '_blank', 'noopener'); },
  resetpw: el => { const u = U(el.dataset.id); confirmBox('Create a new password?', `${u.name}'s old password stops working. You'll see the new one to share.`, 'doresetpw', { id: u.id }); },
  doresetpw: el => run(async () => { const pw = genPw(); const u = await api('PUT', '/users/' + el.dataset.id, { password: pw }); credModal(u, pw); }),
  saveuser: el => run(async () => {
    const id = el.dataset.id, body = { name: v('usName').trim(), email: v('usEmail').trim(), phone: v('usPhone').trim(), role: v('usRole') };
    if ($('#pmBox')) { if (body.role === 'super' && $('#pmLim')) { body.limited = v('pmLim'); body.perms = $$('.pmS').filter(x => x.checked).map(x => x.value); body.bizIds = $$('.pmB').filter(x => x.checked).map(x => x.value); } if (['staff', 'manager'].includes(body.role)) { body.perms = {}; $$('.pmP').forEach(x => { body.perms[x.value] = x.checked; }); } }
    if (v('usUser').trim()) body.username = v('usUser').trim().toLowerCase();
    if (!body.name) throw new Error('Name is required');
    if ($('#usBiz')) body.businessId = body.role === 'super' ? '' : v('usBiz');
    else if (!id) body.businessId = S.me.businessId;
    if ((body.role === 'owner') && $('#usBiz') && !body.businessId) throw new Error('Choose the business for this business admin');
    if (!id) { body.password = v('usPw') || genPw(); if (body.password.length < 6) throw new Error('Password must be at least 6 characters'); }
    const u = await api(id ? 'PUT' : 'POST', '/users' + (id ? '/' + id : ''), body);
    const i = S.users.findIndex(x => x.id === u.id); if (i < 0) S.users.push(u); else S.users[i] = u;
    if ($('#usAcc') && ['staff', 'viewer'].includes(u.role)) await saveAccessFor(u.id);
    if (id) { closeModal(); render(); toast('Saved'); } else { render(); credModal(u, body.password); }
  }),
  emadd: el => { const e = (S.emails || []).find(x => x.id === el.dataset.v) || { date: ymd(Date.now()), campaign: '', subject: '' };
    const f = (id, l, val, t) => `<label class="f">${l}<input class="inp" id="${id}" type="${t || 'number'}" value="${esc(val ?? '')}"></label>`;
    modal(el.dataset.v ? 'Edit email campaign' : 'Add email campaign', `<div class="form">${f('emD', 'Date sent', e.date, 'date')}${f('emC', 'Campaign name', e.campaign, 'text')}<label class="f full">Subject line<input class="inp" id="emS" value="${esc(e.subject || '')}"></label>${f('emSe', 'Sent', e.sent)}${f('emDe', 'Delivered', e.delivered)}${f('emO', 'Opened', e.opened)}${f('emK', 'Clicked', e.clicked)}${f('emR', 'Replies', e.replies)}${f('emL', 'Leads', e.leads)}${f('emU', 'Unsubscribed', e.unsubscribed)}${f('emCo', 'Cost', e.cost)}</div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveem" data-id="${el.dataset.id}" data-v="${esc(el.dataset.v || '')}">Save</button>`); },
  saveem: el => run(async () => {
    if (!v('emC').trim()) throw new Error('Campaign name is required');
    const old = (S.emails || []).find(x => x.id === el.dataset.v);
    if (old && (old.date !== v('emD') || old.campaign !== v('emC').trim())) await api('DELETE', '/emails/' + old.id);
    const r = await api('POST', '/emails/bulk', { businessId: el.dataset.id, rows: [{ date: v('emD'), campaign: v('emC').trim(), subject: v('emS'), sent: v('emSe'), delivered: v('emDe'), opened: v('emO'), clicked: v('emK'), replies: v('emR'), leads: v('emL'), unsubscribed: v('emU'), cost: v('emCo') }] });
    S.emails = (S.emails || []).filter(s => s.businessId !== el.dataset.id).concat(r.emails); closeModal(); render();
  }, 'Campaign saved'),
  emdel: el => run(async () => { await api('DELETE', '/emails/' + el.dataset.id); S.emails = S.emails.filter(s => s.id !== el.dataset.id); render(); }),
  erange: el => { UI.em.range = el.dataset.v; render(); },
  emimport: el => modal('Import email campaign results', `<p class="hint">CSV with columns like: date, campaign, subject, sent, delivered, opened, clicked, replies, leads, unsubscribed, cost. Exports from Mailchimp, Brevo, Zoho or a Google Sheet work — column names are matched automatically.</p><input class="inp" type="file" id="emF" accept=".csv,.txt" style="margin-top:10px;padding-top:5px;width:100%">`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="doemimport" data-id="${el.dataset.id}">Import</button>`),
  doemimport: el => run(async () => {
    const f = $('#emF').files[0]; if (!f) throw new Error('Choose a CSV file'); const arr = parseCsv(await f.text()); const h = (arr.shift() || []).map(x => x.toLowerCase().trim());
    const ix = re => h.findIndex(x => re.test(x)), I = { date: ix(/date|sent on|send time|day/), campaign: ix(/campaign|name|title/), subject: ix(/subject/), sent: ix(/^sent|emails sent|recipients|total sent/), delivered: ix(/deliver/), opened: ix(/open/), clicked: ix(/click/), replies: ix(/repl/), leads: ix(/lead|conversion/), unsubscribed: ix(/unsub/), cost: ix(/cost|spend|amount/) };
    if (I.date < 0 || I.campaign < 0) throw new Error('Need at least a date column and a campaign column');
    const n = x => +String(x || '').replace(/[^\d.]/g, '') || 0;
    const rows = arr.map(r => { const t = new Date(String(r[I.date]).trim().length === 10 && /^\d{4}/.test(String(r[I.date]).trim()) ? r[I.date] + 'T00:00' : r[I.date]); const o = { date: isNaN(t) ? '' : ymd(t.getTime()), campaign: r[I.campaign], subject: I.subject >= 0 ? r[I.subject] : '' }; ['sent', 'delivered', 'opened', 'clicked', 'replies', 'leads', 'unsubscribed', 'cost'].forEach(k => { o[k] = I[k] >= 0 ? n(r[I[k]]) : 0; }); return o; }).filter(r => r.date && r.campaign);
    const r = await api('POST', '/emails/bulk', { businessId: el.dataset.id, rows, source: 'import' }); S.emails = (S.emails || []).filter(s => s.businessId !== el.dataset.id).concat(r.emails); closeModal(); render(); toast(`Imported ${r.count} campaigns`);
  }),
  emexport: el => { const [f, t] = eRange(); download(`email-marketing-${ymd(Date.now())}.csv`, toCsv(['Date', 'Campaign', 'Subject', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Replies', 'Leads', 'Unsubscribed', 'Cost'], emailsOf(el.dataset.id, f, t).sort((a, c) => a.date.localeCompare(c.date)).map(e => [e.date, e.campaign, e.subject, e.sent, e.delivered, e.opened, e.clicked, e.replies, e.leads, e.unsubscribed, e.cost]))); },
  deluser: el => confirmBox('Remove team member?', 'Their records become unassigned so an admin can reassign them.', 'dodeluser', { id: el.dataset.id }),
  dodeluser: el => run(async () => { await api('DELETE', '/users/' + el.dataset.id); closeModal(); await refresh(); }, 'Removed')
  ,ctxcopy: () => { closePop(); copyRange(); },
  ctxpaste: async () => { closePop(); try { const t = await navigator.clipboard.readText(); if (t) pasteText(t); } catch (e) { toast('Press Ctrl+V to paste'); } },
  ctxclear: () => { closePop(); clearRange(); },
  ctxundo: () => { closePop(); undoRedo(false); },
  selallcells: () => { if (UI.vrows && UI.vrows.length) selRange(0, 0, UI.vrows.length - 1, UI.dcols.length - 1); },
  colsel: el => { closePop(); const ci = UI.dcols.findIndex(c => c.k === el.dataset.v); selRange(0, ci, Math.max(0, UI.vrows.length - 1), ci); },
  colclear: el => { closePop(); const sh = SH(el.dataset.id); run(async () => { const r = await api('POST', `/sheets/${sh.id}/column`, { action: 'clear', key: el.dataset.v }); putSheet(r.sheet); r.rows.forEach(putRow); softRender(); toast('Column emptied', 'Restore it from the sheet ▾ menu → Deleted columns'); }); },
  coldel: el => { closePop(); const sh = SH(el.dataset.id), c = UI.cols[el.dataset.v]; confirmBox('Delete column “' + (c ? c.l : '') + '”?', 'The column and its values move to “Deleted columns” in this sheet’s ▾ menu, where you can restore them.', 'docoldel', { id: sh.id, v: el.dataset.v }); },
  docoldel: el => run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/column`, { action: 'delete', key: el.dataset.v }); putSheet(r.sheet); r.rows.forEach(putRow); closeModal(); UI.rng = null; softRender(); }, 'Column deleted — restore from Deleted columns'),
  colmove: el => { closePop(); const ci = UI.dcols.findIndex(c => c.k === el.dataset.v); moveColumn(ci, ci + +el.dataset.d); },
  colswap: el => { const ci = UI.dcols.findIndex(c => c.k === el.dataset.v); popMenu(el, `<div class="mh small muted">Swap “${esc(UI.dcols[ci].l)}” with…</div>` + UI.dcols.map((c, i) => i === ci ? '' : pi('doswap', `<b>${c.letter}</b>&nbsp; ${esc(c.l)}`, { a: ci, b: i })).join('')); },
  doswap: el => { closePop(); const a = +el.dataset.a, b = +el.dataset.b, sc = UI.scopes[UI.curScope], sh = SH(sc.sid); const keys = UI.dcols.map(c => c.k); [keys[a], keys[b]] = [keys[b], keys[a]]; if (!sh && sc.sid === 'master' && sc.bid && canManage(sc.bid)) { try { localStorage.removeItem('rarevo-colord-' + sk(sc)); } catch (e) {} return run(async () => { putBiz(await api('PUT', '/businesses/' + sc.bid, { masterOrder: keys.filter(x => x !== 'color' && x !== 'act') })); softRender(); }, 'Column order saved for everyone'); }
  if (!sh || !canManage(sh.businessId)) { colOrderMine(sc, keys); softRender(); return toast('Columns swapped'); } run(async () => { putSheet(await api('PUT', '/sheets/' + sh.id, { order: keys.concat((sh.order || []).filter(x => !keys.includes(x))) })); softRender(); }, 'Columns swapped'); },
  sortpos: el => { closePop(); const g = gs(el.dataset.g); g.sort = 'pos'; g.dir = 1; softRender(); },
  bin: el => { closePop(); const sh = SH(el.dataset.id); modal('Deleted columns — ' + sh.name, (sh.bin || []).length ? `<table class="t"><thead><tr><th>Column</th><th>What happened</th><th class="num">Values</th><th>When</th><th></th></tr></thead><tbody>${sh.bin.map(b => `<tr><td><b>${esc(b.label)}</b></td><td>${b.type === 'clear' ? 'Emptied' : b.type === 'hide' ? 'Removed (built-in)' : 'Deleted'}</td><td class="num">${b.count || 0}</td><td class="small muted">${esc(rel(b.at))} · ${esc(b.by || '')}</td><td><button class="btn xs pri" data-act="restorecol" data-id="${sh.id}" data-v="${esc(b.id)}">Restore</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nothing deleted yet</div>', `<button class="btn pri" data-act="close">Done</button>`, { nofocus: true }); },
  restorecol: el => run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/column`, { action: 'restore', binId: el.dataset.v }); putSheet(r.sheet); r.rows.forEach(putRow); closeModal(); softRender(); }, 'Restored'),
  undoimport: el => { closePop(); const sh = SH(el.dataset.id); confirmBox('Undo the last upload?', `“${sh.name}” goes back to how it was before: ${sh.undo ? sh.undo.label + ', ' + rel(sh.undo.at) : ''}.`, 'doundoimport', { id: sh.id }); },
  doundoimport: el => run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/undo-import`); putSheet(r.sheet); S.rows = S.rows.filter(x => x.sheetId !== r.sheet.id).concat(r.rows); closeModal(); softRender(); }, 'Upload undone'),
  junk: el => { closePop(); run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/junk`, { preview: true }); if (!r.count) return toast('No junk rows found', 'Rows need a name plus a phone or email'); modal('Remove junk rows?', `<p style="margin:0 0 8px">Found <b>${r.count}</b> rows that look like titles or totals, not leads:</p><ul class="small">${r.sample.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="hint">You can undo this from the sheet ▾ menu → Undo last upload.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dojunk" data-id="${el.dataset.id}">Remove ${r.count} rows</button>`); }); },
  dojunk: el => run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/junk`, {}); putSheet(r.sheet); await refresh(); closeModal(); toast(`Removed ${r.removed} junk rows`); }),
  srcg: el => { gs(el.dataset.g).sg = el.dataset.v; UI.rng = null; softRender(); },
  mergedup: el => { gs(el.dataset.g).merge = el.checked; softRender(); },
  waauto: el => run(async () => { putBiz(await api('PUT', `/businesses/${el.dataset.id}/wa-auto`, { on: el.checked })); render(); }, el.checked ? 'New WhatsApp chats will be added to the CRM' : 'Auto-add turned off'),
  catmenu: el => { const bid = el.dataset.id, c = el.dataset.v, others = [...new Set(sheetsOf(bid).map(s => s.category))].filter(x => x !== c); popMenu(el, pi('catren', 'Rename category', { id: bid, v: c }) + (others.length ? pi('catmove', 'Move its sheets to…', { id: bid, v: c }) : '') + pi('catdel', 'Remove category (sheets go to General)', { id: bid, v: c }, 'danger')); },
  catren: el => { closePop(); UI.catFrom = el.dataset.v; modal('Rename category', `<label class="f">New name<input class="inp" id="catN" value="${esc(el.dataset.v)}"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="docat" data-id="${el.dataset.id}">Save</button>`); },
  catmove: el => { const bid = el.dataset.id, c = el.dataset.v; popMenu(el, [...new Set(sheetsOf(bid).map(s => s.category))].filter(x => x !== c).map(x => pi('docatto', esc(x), { id: bid, v: c, to: x })).join('')); },
  catdel: el => { closePop(); catMove(el.dataset.id, el.dataset.v, el.dataset.v === 'General' ? 'Other' : 'General'); },
  docatto: el => { closePop(); catMove(el.dataset.id, el.dataset.v, el.dataset.to); },
  docat: el => { const to = v('catN').trim(); if (!to) return toast('Type a name', '', 1); closeModal(); catMove(el.dataset.id, UI.catFrom, to); },
  fuw: el => { gs(el.dataset.g).fw = el.dataset.v; UI.rng = null; softRender(); },
  savenewsrc: () => { const n = v('nsN').trim(); if (!n) return toast('Type the source', '', 1); const r = RW(UI.newSrc); if (!r) return;
    run(async () => { const x = await api('POST', '/businesses/' + r.businessId + '/source', { name: n }); putBiz(x.business); putRow(await api('PUT', '/rows/' + r.id, { source: n })); closeModal(); softRender(); }, 'Source added'); },
  savenewopt: () => { const n = v('noN').trim(); if (!n) return toast('Type the option', '', 1); const N = UI.newOpt, r = RW(N.rid), sh = SH(r.sheetId), cid = N.cid;
    run(async () => { putSheet(await api('PUT', '/sheets/' + sh.id, { columns: sh.columns.map(c => c.id === cid ? { ...c, options: [...new Set([...(c.options || []), n])] } : c) })); putRow(await api('PUT', '/rows/' + r.id, { data: { [cid]: n } })); closeModal(); softRender(); }, 'Option added'); },
  settype: el => { closePop(); const sh = SH(el.dataset.id), k = el.dataset.v, t = el.dataset.t;
    const vals = [...new Set(S.rows.filter(r => r.sheetId === sh.id).map(r => k.startsWith('d:') ? (r.data || {})[k.slice(2)] : r[k]).map(x => String(x ?? '').trim()).filter(Boolean))];
    UI.st = { id: sh.id, k, t };
    if (t === 'select' || t === 'multi') return modal('Make “' + (UI.cols[k] || {}).l + '” a dropdown', `<label class="f">Options (comma separated)<input class="inp" id="stO" value="${esc(vals.slice(0, 30).join(', '))}" placeholder="e.g. Called, Visited, Booked"></label><p class="hint">Filled with the values already in this column. Existing values are kept.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dosettype">Make dropdown</button>`);
    A.dosettype();
  },
  dosettype: () => run(async () => {
    const { id, k, t } = UI.st, sh = SH(id), opts = (t === 'select' || t === 'multi') && $('#stO') ? v('stO').split(',').map(x => x.trim()).filter(Boolean) : [];
    if (k.startsWith('d:')) { const cid = k.slice(2); putSheet(await api('PUT', '/sheets/' + id, { columns: sh.columns.map(c => c.id === cid ? { ...c, type: t, options: opts } : c) }));
      if (t === 'yesno') { const ch = S.rows.filter(r => r.sheetId === id && (r.data || {})[cid] != null && (r.data || {})[cid] !== '').map(r => { const x = String(r.data[cid]).trim(); const y = /^(y|yes|true|1|ha|haan)$/i.test(x) ? 'Yes' : /^(n|no|false|0)$/i.test(x) ? 'No' : x; return y !== r.data[cid] ? { id: r.id, patch: { data: { [cid]: y } } } : null; }).filter(Boolean); if (ch.length) (await api('POST', '/rows/cells', { changes: ch })).rows.forEach(putRow); } }
    else {
      const label = (UI.cols[k] || {}).l || k; let ns = await api('PUT', '/sheets/' + id, { columns: [...sh.columns, { name: label, type: t, options: opts }] }); const nc = ns.columns[ns.columns.length - 1];
      const rows = S.rows.filter(r => r.sheetId === id && r[k] != null && String(r[k]).trim() !== '');
      const yn = x => /^(y|yes|true|1|ha|haan)$/i.test(String(x).trim()) ? 'Yes' : /^(n|no|false|0)$/i.test(String(x).trim()) ? 'No' : String(x);
      if (rows.length) { const r = await api('POST', '/rows/cells', { changes: rows.map(r => ({ id: r.id, patch: { data: { [nc.id]: t === 'yesno' ? yn(r[k]) : t === 'check' ? !!r[k] : r[k] } } })) }); r.rows.forEach(putRow); }
      const keys = UI.dcols.map(c => c.k), at = keys.indexOf(k); keys.splice(at, 1, 'd:' + nc.id);
      ns = await api('PUT', '/sheets/' + id, { order: keys.concat((ns.order || []).filter(x => !keys.includes(x) && x !== k)), hidden: [...new Set([...(ns.hidden || []), k])] }); putSheet(ns);
    }
    closeModal(); softRender();
  }, 'Column type changed'),
  insmenu: el => {
    const sc = UI.scopes[UI.curScope]; if (!sc) return; const ms = sc.sid === 'master';
    const a = UI.anchor, ar = a && RW(UI.vrows[a.ri]);
    const sh = ms ? (ar ? SH(ar.sheetId) : sheetsOf(sc.bid)[0]) : SH(sc.sid); if (!sh) return toast('Add a sheet first');
    const m = canManage(sh.businessId), col = a && UI.dcols[a.ci], k = ms ? '' : col && col.k; UI.insSheet = sh.id;
    const fixed = ['name', 'status', 'priority', 'owner', 'source', 'added', 'followUp', 'closed', 'color', 'act', 'rep', 'asg', 'edited'];
    let h = (ms ? `<div class="mh small muted">Adds to sheet: <b>${esc(sh.name)}</b></div>` : '') + `<div class="mh small muted">${a ? 'Selected: ' + esc(col ? col.letter + (a.ri + 1) + ' · ' + col.l : '') : 'Click a cell first to insert next to it'}</div>`;
    if (a && m) { const n = UI.rng ? (UI.rng.r2 - UI.rng.r1 + 1) * (UI.rng.c2 - UI.rng.c1 + 1) : 1, any = rangeCells().some(({ r, c }) => cvOf(r, c));
      h += `<div class="mh small muted">In ${n === 1 ? 'this cell only' : 'these ' + n + ' cells only'}</div>` + pi('cvmake', '▾ Dropdown here…', { t: 'select' }) + pi('cvmake', '✓ Yes / No here', { t: 'yesno' }) + pi('cvmake', '☰ Multi-select here…', { t: 'multi' }) + (any ? pi('cvedit', '✎ Edit / rename options…') + pi('cvclear', 'Remove dropdown from cell', {}, 'danger') : '') + '<hr>'; }
    h += pi('insrow', 'Row above', { d: 0 }) + pi('insrow', 'Row below', { d: 1 }) + (ar ? pi('duprow', 'Duplicate this row', { id: ar.id }) : '');
    if (m) {
      h += '<hr>' + (k ? pi('quickcol', 'Column left', { id: sh.id, at: k, side: 0 }) + pi('quickcol', 'Column right', { id: sh.id, at: k, side: 1 }) : pi('quickcol', 'New column', { id: sh.id }));
      h += '<hr><div class="mh small muted">+ New column with…</div>' + [['select', 'Dropdown (your options)'], ['multi', 'Multi-select (pick many)'], ['yesno', 'Yes / No'], ['check', 'Checkbox'], ['date', 'Date'], ['number', 'Number']].map(([t, l]) => pi('insnewcol', '+ ' + l, { id: sh.id, at: k || '', t })).join('');
      if (ms) h += pi('golsheet', 'Open “' + esc(sh.name) + '” to change a column…', { id: sh.id });
      if (k && !fixed.includes(k)) h += `<hr><div class="mh small muted">Make column “${esc(col.l)}”…</div>` + [['select', 'Dropdown…'], ['multi', 'Multi-select…'], ['yesno', 'Yes / No'], ['check', 'Checkbox'], ['date', 'Date'], ['number', 'Number'], ['text', 'Text']].map(([t, l]) => pi('settype', l, { id: sh.id, v: k, t })).join('');
      if (k && k.startsWith('d:') && (colDef(RW(UI.vrows[a.ri]) || {}, col) || {}).type === 'select') h += pi('cols', 'Edit dropdown options…', { id: sh.id });
    }
    popMenu(el, h);
  },
  insnewcol: el => { A.quickcol({ dataset: { id: el.dataset.id, at: el.dataset.at || '', side: 1 } }); if (!el.dataset.at) UI.qcAt = null; setTimeout(() => { const t = $('#qcT'); if (t) t.value = el.dataset.t; const n = $('#qcN'); if (n) n.focus(); }, 0); },
  golsheet: el => { closePop(); go(`/b/${SH(el.dataset.id).businessId}/sheets/${el.dataset.id}`); },
  insrow: el => { closePop(); const sc = UI.scopes[UI.curScope], g = gs(UI.curScope), d = +el.dataset.d; if (!sc) return;
    if (sc.sid === 'master') return run(async () => { const r = await addU({ sheetId: UI.insSheet, source: 'Manual' }); putRow(r); g.sort = 'added'; g.dir = -1; g.sg = ''; softRender(); const ni = UI.vrows.indexOf(r.id); if (ni >= 0) selRange(ni, 0, ni, 0); }, 'Row added to ' + SH(UI.insSheet).name);
    run(async () => {
      if (g.sort !== 'pos') { g.sort = 'pos'; g.dir = 1; softRender(); }
      const ri = UI.anchor ? UI.anchor.ri : (d ? UI.vrows.length - 1 : 0), ids = UI.vrows, P = i => (RW(ids[i]) || {}).pos;
      const lo = d ? P(ri) : (ri > 0 ? P(ri - 1) : null), hi = d ? (ri + 1 < ids.length ? P(ri + 1) : null) : P(ri);
      const pos = lo == null && hi == null ? 1 : lo == null ? hi - 1 : hi == null ? lo + 1 : (lo + hi) / 2;
      let r = await addU({ sheetId: sc.sid, source: 'Manual' }); r = (await api('POST', '/rows/cells', { changes: [{ id: r.id, patch: { pos } }] })).rows[0] || r; putRow(r);
      softRender(); const ni = UI.vrows.indexOf(r.id); if (ni >= 0) selRange(ni, 0, ni, 0);
    }, 'Row inserted');
  },
  mpsave: () => { const M = UI.mp; if (!M) return; const r = RW(M.rid), sh = SH(r.sheetId); const vals = $$('.pop .mpc').filter(x => x.checked).map(x => x.value), nw = ($('#mpNew') || {}).value ? $('#mpNew').value.split(',').map(x => x.trim()).filter(Boolean) : []; closePop();
    if (M.cv) return run(async () => { if (nw.length) { const x = sh.cellv[M.cv]; putSheet(await api('PUT', '/sheets/' + sh.id, { cellv: { [M.cv]: { ...x, options: [...new Set([...x.options, ...nw])] } } })); } await saveCell(r, UI.cols[M.k], [...new Set([...vals, ...nw])].join(', ')); redrawRow(r.id); paint(); });
    run(async () => { if (nw.length) putSheet(await api('PUT', '/sheets/' + sh.id, { columns: sh.columns.map(c => c.id === M.cid ? { ...c, options: [...new Set([...(c.options || []), ...nw])] } : c) })); const all = [...new Set([...vals, ...nw])].join(', '); putRow(await api('PUT', '/rows/' + r.id, { data: { [M.cid]: all } })); redrawRow(r.id); paint(); }); },
  optadd: () => { const i = $('#optIn'); if (!i) return; i.value.split(',').map(x => x.trim()).filter(Boolean).forEach(x => { if (!UI.opts.includes(x)) UI.opts.push(x); }); i.value = ''; optDraw(); i.focus(); },
  optdel: el => { UI.opts.splice(+el.dataset.v, 1); optDraw(); },
  savecvopt: () => { const n = v('noN').trim(); if (!n) return toast('Type the option', '', 1); const N = UI.cvNew, r = RW(N.rid), sh = SH(r.sheetId), x = sh.cellv[N.k];
    run(async () => { putSheet(await api('PUT', '/sheets/' + sh.id, { cellv: { [N.k]: { ...x, options: [...new Set([...x.options, n])] } } })); closeModal(); await saveCell(r, UI.cols[N.ck], n); redrawRow(r.id); paint(); }); },
  cvmake: el => { closePop(); const t = el.dataset.t, cells = rangeCells().filter(({ c }) => !['select', 'check', 'ro'].includes(cellType(c)) && c.k !== 'name'); if (!cells.length) return toast('Pick a normal cell (text, email, phone, notes…)', '', 1);
    UI.cvT = { t, cells: cells.map(({ r, c }) => ({ rid: r.id, k: c.k })) };
    if (t === 'yesno') return A.docv();
    UI.opts = []; const cur = cells.map(({ r, c }) => String(rawVal(r, c) ?? '').trim()).filter(Boolean); if (cells.length > 1) cur.forEach(x => { if (!UI.opts.includes(x)) UI.opts.push(x); });
    modal((t === 'multi' ? 'Multi-select' : 'Dropdown') + ' in ' + (cells.length === 1 ? 'this cell only' : cells.length + ' selected cells'), `<div class="f full"><span>Options</span><div id="optList" class="optlist"></div><div class="row" style="gap:6px"><input class="inp" id="optIn" placeholder="Type an option and press Enter" style="flex:1"><button class="btn" data-act="optadd">+ Add</button></div><input type="hidden" id="qcO"></div><p class="hint">Only ${cells.length === 1 ? 'this cell gets' : 'these cells get'} the dropdown — no new row or column.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="docv">Save</button>`);
    setTimeout(() => { optDraw(); const i = $('#optIn'); if (i) { i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A.optadd(); } }); } }, 0); },
  docv: () => { if ($('#optIn') && $('#optIn').value.trim()) A.optadd(); const T = UI.cvT; if (T.t !== 'yesno' && !UI.opts.length) return toast('Add at least one option', '', 1);
    const by = {}; T.cells.forEach(({ rid, k }) => { const r = RW(rid), key = cvKey(r, UI.cols[k]); if (key) (by[r.sheetId] = by[r.sheetId] || {})[key] = { type: T.t, options: T.t === 'yesno' ? [] : UI.opts.slice() }; });
    run(async () => { for (const sid in by) putSheet(await api('PUT', '/sheets/' + sid, { cellv: by[sid] })); closeModal(); softRender(); }, 'Dropdown added to ' + T.cells.length + ' cell' + (T.cells.length > 1 ? 's' : '')); },
  cvclear: () => { closePop(); const by = {}; rangeCells().forEach(({ r, c }) => { const k = cvKey(r, c); if (k && cvOf(r, c)) (by[r.sheetId] = by[r.sheetId] || {})[k] = null; }); if (!Object.keys(by).length) return toast('No cell dropdowns here');
    run(async () => { for (const sid in by) putSheet(await api('PUT', '/sheets/' + sid, { cellv: by[sid] })); softRender(); }, 'Cell dropdown removed'); },
  cveadd: () => { cveKeep(); const n = v('cveNew').trim(); if (n) UI.cvE.list.push({ o: null, n }); $('#cveNew').value = ''; cveDraw(); $('#cveNew').focus(); },
  cvedel: el => { cveKeep(); UI.cvE.list.splice(+el.dataset.v, 1); cveDraw(); },
  cvemv: el => { cveKeep(); const L = UI.cvE.list, i = +el.dataset.v, j = i + +el.dataset.d; [L[i], L[j]] = [L[j], L[i]]; cveDraw(); },
  cvesave: () => { cveKeep(); if ($('#cveNew').value.trim()) A.cveadd(); const E = UI.cvE, r = RW(E.rid), sh = SH(r.sheetId), x = sh.cellv[E.k], c = UI.cols[E.ck];
    const list = E.list.filter(y => y.n), opts = [...new Set(list.map(y => y.n))];
    run(async () => { putSheet(await api('PUT', '/sheets/' + sh.id, { cellv: { [E.k]: { ...x, options: opts } } }));
      const cur = String(rawVal(r, c) ?? ''), ren = {}; E.list.forEach(y => { if (y.o && y.o !== y.n) ren[y.o] = y.n; });
      const nv = x.type === 'multi' ? cur.split(',').map(z => z.trim()).filter(Boolean).map(z => ren[z] ?? z).filter(z => opts.includes(z)).join(', ') : (ren[cur] ?? cur);
      if (nv !== cur) await saveCell(r, c, nv); closeModal(); redrawRow(r.id); paint(); }, 'Options saved'); },
  cvedit: () => { closePop(); const a = curTd(); if (!a) return; const r = RW(a.parentElement.dataset.rid); cvEdit(r, UI.cols[a.dataset.k]); },
  editcolors: el => { UI.cl = null; colorModal(el.dataset.id); },
  addcolor: el => { UI.cl = null; colorModal(el.dataset.id, true); },
  coladd2: () => { clKeep(); colorModal(UI.cl.bid, true); },
  coldel2: el => { clKeep(); const x = UI.cl.list[+el.dataset.v], n = S.rows.filter(r => r.businessId === UI.cl.bid && r.color === x.k).length; if (n && !confirm(`${n} rows use “${x.l}”. Remove the colour from them?`)) return; UI.cl.list.splice(+el.dataset.v, 1); colorModal(UI.cl.bid); },
  colreset: el => { clKeep(); const x = UI.cl.list[+el.dataset.v]; x.h = HEXD[x.k]; colorModal(UI.cl.bid); },
  savecolors: el => { clKeep(); const labels = {}, hex = {}; UI.cl.list.forEach(x => { labels[x.k] = String(x.l || '').trim() || LABELS[x.k] || 'Label'; if (!COLORS.includes(x.k) || (x.h && x.h.toLowerCase() !== HEXD[x.k])) hex[x.k] = x.h; }); UI.cl = null;
    run(async () => { putBiz(await api('PUT', '/businesses/' + el.dataset.id, { colorLabels: labels, colorHex: hex })); closeModal(); render(); }, 'Colour labels saved'); },
  waselall: el => { const sc = UI.scopes[el.dataset.g]; gfilter(sc).forEach(r => UI.sel.add(r.id)); softRender(); },
  mhide: el => { closePop(); const g = gs(el.dataset.g); g.hc = [...new Set([...(g.hc || []), el.dataset.v])]; UI.rng = null; softRender(); toast('Column hidden', 'Right-click any column letter → Show hidden columns'); },
  mshow: el => { closePop(); gs(el.dataset.g).hc = []; softRender(); toast('All columns shown'); },
  showall: el => { gs(el.dataset.g).limit = 1e9; softRender(); },
  webon: el => run(async () => { putBiz(await api('PUT', `/businesses/${el.dataset.id}/web`, { enabled: el.checked })); render(); }, 'Saved'),
  newkey: el => confirmBox('Create a new website key?', 'The old key stops working. Update the code on the website / the WordPress plugin with the new key.', 'donewkey', { id: el.dataset.id }),
  donewkey: el => run(async () => { putBiz(await api('PUT', `/businesses/${el.dataset.id}/web`, { newKey: true })); closeModal(); render(); }, 'New key created'),
  webtest: el => run(async () => { const b = B(el.dataset.id), payload = { fields: { Name: 'Website test', Email: 'test+' + Date.now() + '@example.com', Phone: '+91 90000 ' + String(Date.now()).slice(-5), Message: 'Test lead from the website plugin' }, form: 'Test from CRM', page: crmBase() };
    const r = MODE === 'demo' ? window.RDemo.collect(b.web.key, payload) : await fetch('/api/collect/' + encodeURIComponent(b.web.key), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(x => x.json().then(j => { if (!x.ok) throw new Error(j.error); return j; }));
    await refresh(); toast('Test lead received', `${r.created} added · ${r.updated} updated — open the sheet to see it`); }),
  newform: el => run(async () => { const f = await api('POST', '/forms', { businessId: el.dataset.id }); S.forms = (S.forms || []).concat([f]); render(); formModal(f.id); }),
  editform: el => formModal(el.dataset.id),
  ffadd: () => { UI.ff.push({ label: 'New question', type: 'text', required: false, options: [] }); $('#ffList').innerHTML = ffList(); const ins = $$('#ffList input[data-p=label]'); ins[ins.length - 1].focus(); ins[ins.length - 1].select(); },
  ffdel: el => { UI.ff.splice(+el.dataset.v, 1); $('#ffList').innerHTML = ffList(); },
  ffmove: el => { const i = +el.dataset.v, j = i + +el.dataset.d; [UI.ff[i], UI.ff[j]] = [UI.ff[j], UI.ff[i]]; $('#ffList').innerHTML = ffList(); },
  saveform: el => run(async () => { if (!UI.ff.length) throw new Error('Add at least one question'); const f = await api('PUT', '/forms/' + el.dataset.id, { name: v('fmN'), sheetId: v('fmS'), title: v('fmT'), intro: v('fmI'), button: v('fmB'), color: v('fmC'), thanks: v('fmY'), active: v('fmA'), fields: UI.ff }); S.forms = S.forms.map(x => x.id === f.id ? f : x); closeModal(); render(); }, 'Form saved'),
  delform: el => confirmBox('Delete form?', 'The link stops working. Answers already in the sheet stay.', 'dodelform', { id: el.dataset.id }),
  dodelform: el => run(async () => { await api('DELETE', '/forms/' + el.dataset.id); S.forms = S.forms.filter(f => f.id !== el.dataset.id); closeModal(); render(); }, 'Form deleted'),
  fmtb: () => fmtCell('b'), fmti: () => fmtCell('i'),
  fmtc: el => popMenu(el, `<div class="mh small muted">Text colour</div><div class="pal">${['', ...COLORS].map(c => `<button class="sw2" data-act="setfc" data-v="${c}" title="${c || 'Default'}" style="--c:${c ? `var(--c-${c})` : '#111827'}"></button>`).join('')}</div><div class="mh small muted">Any colour</div><div class="row" style="padding:4px 10px 8px;gap:8px"><label class="small row" style="gap:4px">Text <input type="color" class="anyc" data-p="fg" value="#111827"></label><label class="small row" style="gap:4px">Cell fill <input type="color" class="anyc" data-p="bg" value="#fff59d"></label><button class="btn xs" data-act="clrany">Clear</button></div>`),
  clrany: () => { closePop(); fmtCell('clr'); },
  fmtfill: el => popMenu(el, `<div class="mh small muted">Row fill colour${UI.sel.size ? ` · ${UI.sel.size} selected rows` : ''}</div><div class="pal">${['', ...colorsOf(R.bid)].map(c => `<button class="sw2 fillsw" data-act="setfill" data-v="${c}" title="${c ? esc(labelsOf(R.bid)[c] || c) : 'No fill'}" style="--c:${c ? `var(--t-${c})` : '#fff'};--b:${c ? `var(--c-${c})` : '#d1d5db'}"></button>`).join('')}</div>`),
  setfc: el => { closePop(); fmtCell('c', el.dataset.v); },
  setfill: el => { closePop(); const ids = UI.sel.size ? [...UI.sel] : (UI.cur ? [UI.cur.rid] : []); if (!ids.length) return toast('Select a cell or tick rows first'); run(async () => { const r = await batchU({ ids, action: 'update', patch: { color: el.dataset.v } }); r.rows.forEach(putRow); softRender(); }); },
  fmtclear: () => { const g = UI.rng; if (!g) { const td = curTd(); if (!td) return toast('Select a cell first'); return saveFmt(RW(td.parentElement.dataset.rid), td.dataset.k, {}); }
    const ids = UI.vrows.slice(g.r1, g.r2 + 1).filter(id => canEdit(RW(id) || {})), keys = UI.dcols.slice(g.c1, g.c2 + 1).map(c => c.k).filter(k => k && k !== 'act');
    fmtWipe(ids, keys, g.c1 === 0 && g.c2 >= UI.dcols.length - 2); },
  fmtclearall: () => { closePop(); fmtWipe(UI.vrows.filter(id => canEdit(RW(id) || {})), UI.dcols.map(c => c.k).filter(k => k && k !== 'act'), true); },
  viewas: el => run(async () => { UI.menu = null; if (MODE === 'demo') window.RDemo.viewAs(el.dataset.id); else await api('POST', '/impersonate', { userId: el.dataset.id }); closeModal(); location.hash = '/'; UI.sel.clear(); await refresh(); toast('Now viewing as ' + (S.me.name), 'Use “Back to RAREVO admin” to return'); }),
  backadmin: () => run(async () => { if (MODE === 'demo') window.RDemo.back(); else await api('POST', '/impersonate/back'); location.hash = '/'; await refresh(); }),
  gates: () => { UI.menu = null; render(); modal('Business login pages', `<p class="hint">Send each client their own login page. Use “Open as admin” to enter any business without a password.</p><table class="t" style="margin-top:10px"><thead><tr><th>Business</th><th>Login page</th><th>Business admin</th><th></th></tr></thead><tbody>${S.businesses.map(b => { const o = S.users.find(u => u.role === 'owner' && u.businessId === b.id); return `<tr><td><b>${esc(b.name)}</b></td><td><code>#/login/${esc(b.slug)}</code></td><td>${o ? `<code>${esc(o.username)}</code>` : '<span class="muted small">none yet</span>'}</td><td class="nowrap"><button class="btn xs" data-act="copyv" data-v="${esc(gateLink(b))}">Copy link</button><a class="btn xs" href="${esc(gateLink(b))}" target="_blank" rel="noopener">Open</a>${o ? `<button class="btn xs pri" data-act="viewas" data-id="${o.id}">Open as admin</button>` : `<button class="btn xs" data-act="clientlogin" data-id="${b.id}">Create login</button>`}</td></tr>`; }).join('')}</tbody></table>`, `<button class="btn pri" data-act="close">Done</button>`, { wide: true, nofocus: true }); }
  ,toadmin: el => { const h = (el && el.getAttribute && el.getAttribute('href')) || '#/admin'; if (h !== '#/admin') { try { localStorage.removeItem('rarevo-gate'); } catch (e) {} location.hash = '/login'; } else location.hash = '/admin'; setTimeout(renderLogin, 0); },
  lphome: () => { UI.wasIn = false; location.hash = '/home'; renderLogin(); scrollTo(0, 0); },
  lplogin: el => { UI.loginAs = el.dataset.v; const h = el.dataset.v === 'super' ? '/admin' : '/login'; if (location.hash === '#' + h) renderLogin(); else location.hash = h; scrollTo(0, 0); },
  lpgo: el => { const t = document.getElementById('lp-' + el.dataset.v), n = $('.lpn'); if (n) n.classList.remove('open'); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  lpmenu: el => { const o = $('.lpn').classList.toggle('open'); el.setAttribute('aria-expanded', o); },
  forgotpw: () => { const x = $('#lgHelp'); if (x) x.hidden = !x.hidden; },
  gousers: el => { UI.uOpen[el.dataset.id] = true; go('/team'); setTimeout(() => { const n = document.getElementById('u-' + el.dataset.id); if (n) n.scrollIntoView({ block: 'start' }); }, 60); },
  utoggle: el => { UI.uOpen[el.dataset.id] = !UI.uOpen[el.dataset.id]; render(); },
  reqs: el => { UI.menu = null; go(`/b/${el.dataset.id}/team`); },
  wrap: () => { UI.wrap = !UI.wrap; softRender(); },
  tabmenu: el => { const id = el.dataset.id;
    if (id === 'master') return popMenu(el, pi('maccess', 'Who can open the master sheet…', { id: el.dataset.b }) + pi('trash', 'Deleted rows (restore)…', { id: el.dataset.b }));
    const own = canManage(SH(id).businessId);
    popMenu(el, (canWork(SH(id).businessId) ? pi('shconnect', inMasterSh(SH(id)) && SH(id).master ? '🔗 Master sheet connections…' : '🔗 Connect to master sheet…', { id }) + '<hr>' : '') + (canWork(SH(id).businessId) && CAN(SH(id).businessId, 'lead.assign') ? pi('shassign', '👤 Assign whole sheet to…' + (SH(id).assignTo ? ' <span class="kb">' + esc(SH(id).assignTo === 'round' ? 'round-robin' : uname(SH(id).assignTo)) + '</span>' : ''), { id }) : '') + pi('editsheet', 'Rename / change category', { id }) + (own && SH(id).source === 'whatsapp' ? pi('waname', '📅 Monthly WhatsApp sheet name format…', { id: SH(id).businessId }) : '') + pi('cols', 'Columns &amp; headers…', { id }) + (own ? pi('access', 'Access — who can view / edit…', { id }) + pi('colperm', 'Column permissions…', { id }) : '') + pi('ddlib', 'Dropdown library…', { id: SH(id).businessId }) + pi('import', 'Upload Excel / CSV into this sheet', { id: SH(id).businessId, v: id }) + (own ? pi('golive', (SH(id).live && SH(id).live.url ? '● ' : '') + 'Connect live Google / Excel sheet…', { id }) : '') + pi('shhist', 'Sheet history (cell changes)…', { id }) + (SH(id).undo ? pi('undoimport', 'Undo last upload <span class="kb">' + esc(rel(SH(id).undo.at)) + '</span>', { id }) : '') + pi('junk', 'Remove junk rows (titles, totals)', { id }) + pi('trash', 'Deleted rows (restore)…', { id: SH(id).businessId }) + pi('bin', 'Deleted columns' + ((SH(id).bin || []).length ? ' (' + SH(id).bin.length + ')' : ''), { id }) + (own ? '<hr>' + pi('delsheet', 'Delete sheet', { id }, 'danger') : '')); },
  allsheets: el => { const bid = el.dataset.id; popMenu(el, `<div class="mh small muted">All sheets</div>` + (canMaster(bid) ? pi('gosheet', '▦ Master sheet', { v: `/b/${bid}/master` }) : '') + sheetsOf(bid).filter(x => canManage(bid) || sheetPerm(x) !== 'none' || S.rows.some(r => r.sheetId === x.id && r.owner === S.me.id)).map(x => pi('gosheet', `${sheetPerm(x) === 'none' ? '🔒 ' : ''}${esc(x.name)} <span class="muted small">· ${esc(x.category)}</span>`, { v: `/b/${bid}/sheets/${x.id}`, c: x.category })).join('')); },
  waname: el => { closePop(); const bid = el.dataset.id, b = B(bid), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const prev = () => { const d = new Date(); d.setMonth(d.getMonth() + 1); const m = d.getMonth(), y = String(d.getFullYear()); const t = v('wanP').trim() || 'WhatsApp Leads – {Month} {Year}'; $('#wanX').textContent = t.replace(/\{Month\}/gi, M[m]).replace(/\{Mon\}/gi, M[m].slice(0, 3)).replace(/\{MM\}/g, String(m + 1).padStart(2, '0')).replace(/\{Year\}/gi, y).replace(/\{YY\}/g, y.slice(2)); };
    modal('Monthly WhatsApp sheet name', `<label class="f full">Name format for each new month<input class="inp" id="wanP" value="${esc(b.waName || 'WhatsApp Leads – {Month} {Year}')}"></label>
      <p class="hint">Use <code>{Month}</code> January · <code>{Mon}</code> Jan · <code>{MM}</code> 01 · <code>{Year}</code> 2027 · <code>{YY}</code> 27</p><p>Next month's sheet will be called: <b id="wanX"></b></p>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="wanC" style="flex:none"> Also rename this month's WhatsApp sheet to this format</label>
      <p class="hint">To rename just one sheet without changing the format, right-click its tab → Rename.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wansave" data-id="${bid}">Save</button>`);
    prev(); $('#wanP').addEventListener('input', prev); },
  wansave: el => run(async () => { const r = await api('PUT', `/businesses/${el.dataset.id}/wa-name`, { pattern: v('wanP').trim(), renameCurrent: !!($('#wanC') || {}).checked }); putBiz(r.business); if (r.sheet) putSheet(r.sheet); closeModal(); render(); toast('Name format saved', 'Next month: ' + r.next); }),
  gosheet: el => { closePop(); const bid = R.bid; if (el.dataset.c !== undefined) UI.cat[bid] = ''; go(el.dataset.v); },
  colmenu: el => { UI.cmAnchor = el; if (el.dataset && el.dataset.g && UI.scopes[el.dataset.g]) UI.cvScope = UI.scopes[el.dataset.g]; const k = el.dataset.v, sc = UI.scopes[el.dataset.g], c = UI.cols[k] || {}, single = sc.sid !== 'master', m = (sc.bid ? canWork(sc.bid) : isSuper()) && !(single && ((SH(sc.sid) || {}).colPerm || {})[k] && SH(sc.sid).colPerm[k].lock && !canManage(sc.bid)), g = el.dataset.g;
    let h = pi('colfilt', '⏷ Filter this column…', { g, v: k }) + pi('colsel', 'Select whole column', { v: k }) + pi('sortc', 'Sort A → Z', { g, v: k, d: 1 }) + pi('sortc', 'Sort Z → A', { g, v: k, d: -1 }) + (single ? pi('sortpos', 'Sheet order (as uploaded)', { g }) : '') + '<hr>' + pi('frzto', 'Freeze up to this column', { v: k }) + (frzN() ? pi('frzoff', 'Unfreeze columns') : '');
    if (single && k.startsWith('m:')) h += '<hr><div class="mh small muted">Master column — what you type here updates the master sheet and every report</div>' + (canManage(sc.bid) ? pi('mcmanage', 'Rename / delete master columns…', { id: sc.bid }) : '');
    if (single && m && !k.startsWith('m:')) {
      const ci = UI.dcols.findIndex(x => x.k === k);
      h += '<hr>' + pi('rencol', 'Rename column', { id: sc.sid, v: k }) + pi('quickcol', 'Insert column left', { id: sc.sid, at: k, side: 0 }) + pi('quickcol', 'Insert column right', { id: sc.sid, at: k, side: 1 }) + (ci > 0 ? pi('colmove', 'Move left  <span class="kb">Alt+←</span>', { v: k, d: -1 }) : '') + (ci < UI.dcols.length - 1 ? pi('colmove', 'Move right  <span class="kb">Alt+→</span>', { v: k, d: 1 }) : '') + pi('colswap', 'Swap with…', { v: k });
      if (k.startsWith('d:')) h += '<hr>' + pi('applydd', '▤ Use a dropdown from the library…', { id: sc.sid, v: k }) + pi('colhist', 'Column history…', { id: sc.sid, v: k });
      if (canManage(sc.bid)) h += pi('colperm', '🔒 Column permissions…', { id: sc.sid, v: k });
      if (!['name', 'status', 'priority', 'owner', 'source', 'added', 'followUp', 'closed', 'color', 'act', 'rep', 'asg', 'edited'].includes(k)) h += '<hr><div class="mh small muted">Make this column</div>' + pi('settype', 'Dropdown…', { id: sc.sid, v: k, t: 'select' }) + pi('settype', 'Multi-select…', { id: sc.sid, v: k, t: 'multi' }) + pi('settype', 'Yes / No', { id: sc.sid, v: k, t: 'yesno' }) + pi('settype', 'Checkbox', { id: sc.sid, v: k, t: 'check' }) + pi('settype', 'Number', { id: sc.sid, v: k, t: 'number' }) + pi('settype', 'Text', { id: sc.sid, v: k, t: 'text' });
      if (canManage(sc.bid)) h += '<hr>' + ((c.def || ['name', 'phone', 'email', 'notes', 'price', 'followUp', 'closed'].includes(k)) ? pi('colclear', 'Clear column (keep it empty)', { id: sc.sid, v: k }) : '') + (k !== 'name' && (c.def || c.built) ? pi('coldel', 'Delete column', { id: sc.sid, v: k }, 'danger') : '') + pi('bin', 'Deleted columns…', { id: sc.sid });
    }
    if (ddOptsOf(sc, c) && sc.bid && canManage(sc.bid)) h += '<hr>' + pi('ddoptdel', '🗑 Delete dropdown options…', { g, v: k }, 'danger');
    if (sc.bid && canManage(sc.bid)) h += cvMenu(sc, k);
    if (!single && k.startsWith('m:') && sc.bid && canManage(sc.bid)) h += '<hr>' + pi('mcmanage', 'Rename / delete master columns…', { id: sc.bid });
    if (!single) { const shs = scopeSheets(sc); h += '<hr>' + pi('mhide', 'Hide column (this view only)', { g, v: k }) + ((gs(g).hc || []).length ? pi('mshow', 'Show hidden columns (' + gs(g).hc.length + ')', { g }) : '') + '<hr><div class="mh small muted">To delete or empty a column, open its sheet:</div>' + shs.slice(0, 8).map(x => pi('golsheet', 'Open “' + esc(x.name) + '”', { id: x.id })).join(''); }
    popMenu(el, h); },
  sortc: el => { const g = gs(el.dataset.g); g.sort = el.dataset.v; g.dir = +el.dataset.d; closePop(); softRender(); },
  rencol: el => { closePop(); const th = document.querySelector(`th[data-ren="${CSS.escape(el.dataset.v)}"]`); if (th) th.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); },
  hidecol: el => run(async () => { const sh = SH(el.dataset.id); closePop(); putSheet(await api('PUT', '/sheets/' + sh.id, { hidden: [...new Set([...(sh.hidden || []), el.dataset.v])] })); softRender(); }, 'Column removed — built-in columns can be brought back from Columns & headers'),
  delcol2: el => { closePop(); const sh = SH(el.dataset.id), c = sh.columns.find(x => 'd:' + x.id === el.dataset.v); confirmBox('Delete column?', `“${c.name}” and its values will be removed from every row of ${sh.name}.`, 'dodelcol', { id: sh.id, v: c.id }); },
  dodelcol: el => run(async () => { const sh = SH(el.dataset.id); putSheet(await api('PUT', '/sheets/' + sh.id, { columns: sh.columns.filter(c => c.id !== el.dataset.v) })); closeModal(); softRender(); }, 'Column deleted'),
  quickcol: el => { closePop(); UI.opts = []; setTimeout(() => { optDraw(); const i = $('#optIn'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A.optadd(); } }); }, 0); UI.qcAt = el.dataset.at ? { k: el.dataset.at, side: +el.dataset.side } : null; modal('New column', `<div class="form"><label class="f">Column name<input class="inp" id="qcN" placeholder="e.g. Budget"></label><label class="f">Type<select class="sel" id="qcT"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown (your options)</option><option value="multi">Multi-select (pick many)</option><option value="yesno">Yes / No</option><option value="check">Checkbox</option></select></label><div class="f full"><span>Options <span class="muted small">(for Dropdown / Multi-select)</span></span><div id="optList" class="optlist"></div><div class="row" style="gap:6px"><input class="inp" id="optIn" placeholder="Type an option and press Enter (or paste: A, B, C)" style="flex:1"><button class="btn" data-act="optadd">+ Add</button></div><input type="hidden" id="qcO"></div></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savequickcol" data-id="${el.dataset.id}">Add column</button>`); },
  savequickcol: el => run(async () => { if ($('#optIn') && $('#optIn').value.trim()) A.optadd(); const sh = SH(el.dataset.id); if (!v('qcN').trim()) throw new Error('Column name is required'); let ns = await api('PUT', '/sheets/' + sh.id, { columns: [...sh.columns, { name: v('qcN').trim(), type: v('qcT'), options: v('qcO').split(',').map(x => x.trim()).filter(Boolean) }] });
    if (UI.qcAt) { const nc = ns.columns[ns.columns.length - 1], keys = UI.dcols.map(c => c.k), at = keys.indexOf(UI.qcAt.k); keys.splice(at < 0 ? keys.length : at + UI.qcAt.side, 0, 'd:' + nc.id); ns = await api('PUT', '/sheets/' + sh.id, { order: keys.concat((ns.order || []).filter(x => !keys.includes(x))) }); }
    putSheet(ns); closeModal(); softRender(); }, 'Column added'),
  access: el => { closePop(); accessModal(el.dataset.id); },
  maccess: el => { closePop(); maccessModal(el.dataset.id); },
  saveaccess: el => run(async () => { const view = [], edit = []; $$('.acc').forEach(x => { if (x.value === 'view') view.push(x.dataset.u); if (x.value === 'edit') edit.push(x.dataset.u); }); putSheet(await api('PUT', `/sheets/${el.dataset.id}/access`, { view, edit })); closeModal(); render(); }, 'Access saved'),
  savemaccess: el => run(async () => { putBiz(await api('PUT', `/businesses/${el.dataset.id}/master-access`, { levels: Object.fromEntries($$('.macc').map(x => [x.dataset.u, x.value])) })); closeModal(); render(); }, 'Master sheet access saved'),
  uaccess: el => uaccessModal(el.dataset.id),
  saveuaccess: el => run(async () => { await saveAccessFor(el.dataset.id); closeModal(); render(); }, 'Access saved'),
  reqaccess: el => modal('Request access', `<p style="margin:0 0 10px">Ask for <b>${el.dataset.l === 'edit' ? 'edit' : 'view'}</b> access to ${el.dataset.v === 'master' ? 'the master sheet' : '“' + esc((SH(el.dataset.v) || {}).name) + '”'}.</p><label class="f">Message to your admin (optional)<textarea class="inp" id="rqN" placeholder="Why you need it"></textarea></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="sendreq" data-id="${el.dataset.id}" data-v="${esc(el.dataset.v)}" data-l="${el.dataset.l}">Send request</button>`),
  sendreq: el => run(async () => { const q = await api('POST', '/requests', { businessId: el.dataset.id, sheetId: el.dataset.v, level: el.dataset.l, note: v('rqN') }); S.requests = (S.requests || []).filter(x => x.id !== q.id).concat([q]); closeModal(); render(); }, 'Request sent to your admin'),
  reqok: el => run(async () => { const r = await api('PUT', '/requests/' + el.dataset.id, { status: 'approved', level: el.dataset.l }); S.requests = S.requests.map(q => q.id === r.request.id ? r.request : q); if (r.sheet) putSheet(r.sheet); putBiz(r.business); UI.menu = null; render(); }, 'Access granted'),
  reqno: el => run(async () => { const r = await api('PUT', '/requests/' + el.dataset.id, { status: 'denied' }); S.requests = S.requests.map(q => q.id === r.request.id ? r.request : q); render(); }, 'Request denied'),
  saveslug: el => run(async () => { putBiz(await api('PUT', '/businesses/' + el.dataset.id, { slug: v('bsSlug') })); render(); }, 'Login link updated'),
  chk: el => { const r = RW(el.dataset.id), c = UI.cols[el.dataset.k]; if (r && c) saveCell(r, c, el.checked); }
};
async function waImport(bid, numbers) {
  if (!numbers.length) return toast('Choose contacts first', '', 1);
  const sheetId = v('waSheet');
  await run(async () => { const r = await api('POST', `/businesses/${bid}/contacts/import`, { numbers, sheetId }); r.rows.forEach(putRow); UI.waSel.clear(); render(); toast(`Added ${r.rows.length} contacts to ${(SH(sheetId) || {}).name}`, r.skipped ? r.skipped + ' already in that sheet' : ''); });
}

/* ---------------- events ---------------- */
/* master sheet with "Can view" only: look, search, filter, sort, export — nothing else. Every button that could change
   something (rows, columns, colours, formats, dropdowns, meetings, undo) and every drag (move / resize rows and columns,
   fill handle) is stopped before it starts. The server refuses master-sheet edits from these people as well. */
const RO_OK = new Set(['presgo', 'idgo', 'reprows', 'cmst', 'cmview', 'cmclr', 'cmhist', 'allsheets', 'rowhist', 'chat', 'colfilt', 'colmenu', 'export', 'ftoggle', 'gf', 'gq', 'help', 'menu', 'moreopts', 'moclose', 'open', 'prefs', 'rbn', 'rowsheet', 'gosheet', 'gomaster', 'sbclose', 'sbopen', 'sbtoggle', 'selallcells', 'sortmenu', 'viewmenu', 'vwsave', 'themecycle', 'ctxcopy', 'cellhist', 'close', 'copyv', 'logout', 'pw', 'ucred', 'reqaccess', 'notif', 'bell', 'closepop', 'tabmenu', 'search', 'find', 'findnext', 'freeze', 'frz', 'wrap', 'wraptoggle', 'print', 'fs', 'fullscreen']);
const roOk = a => RO_OK.has(a) || /^(sort|vw|view|go|exp|hist|xf|gs|gr|filt|flt|cf|tz|zoom|theme|req)/i.test(a) && !/del|clear|purge|save(?!view)|apply-?dd/i.test(a);
const roNow = () => { try { const sc = UI.scopes && UI.scopes[UI.curScope]; return onMaster() && sc && masterRO(sc.bid) && mLevel(B(sc.bid) || {}, S.me.id) !== 'edit'; } catch (e) { return false; } };
const roStop = (e, why) => { e.preventDefault(); e.stopImmediatePropagation(); toast('View only', why || 'You can look at the master sheet but not change it — ask your admin for edit access'); };
document.addEventListener('click', e => { if (!roNow()) return; const el = e.target.closest && e.target.closest('[data-act]'); if (!el || e.target.closest('.sb, .top, header')) return; const act = el.dataset.act === 'mo' ? el.dataset.a : el.dataset.act; if (!roOk(act)) roStop(e); }, true);
document.addEventListener('mousedown', e => { if (!roNow() || e.button !== 0) return; const t = e.target; if (!t.closest) return;
  if (t.closest('.rz') || t.classList.contains('fh') || t.classList.contains('rzr') || t.closest('.gs tr.lt th.lc') || t.closest('.gs .rnum2') || t.closest('.gs tbody td.rn')) roStop(e, 'Moving, resizing and filling rows or columns is turned off in the master sheet for view-only access'); }, true);
document.addEventListener('dragstart', e => { if (roNow()) roStop(e); }, true);
document.addEventListener('drop', e => { if (roNow()) roStop(e); }, true);
document.addEventListener('paste', e => { if (roNow() && !(e.target.closest && e.target.closest('input, textarea'))) roStop(e); }, true);
document.addEventListener('click', e => {
  const goEl = e.target.closest('[data-go]');
  const el = e.target.closest('[data-act]');
  if (el && el.tagName === 'SELECT') return;
  if (UI.popEl && !e.target.closest('.pop') && !(el && ['colmenu', 'tabmenu', 'allsheets', 'insmenu', 'ctxfu', 'ctxmove', 'catmenu', 'colswap', 'catmove'].includes(el.dataset.act))) closePop();
  const ctd = e.target.closest('.gs td.c');
  if (ctd && !e.target.closest('button,input:not(.ed),a,select,textarea')) {
    if (ctd.classList.contains('editing')) return;
    if (ctd.dataset.lock && (byTouch() || e.target.closest('.chip2'))) { const r = RW(ctd.parentElement.dataset.rid), c = UI.cols[ctd.dataset.k]; if (byTouch() && r && c && isTelCol(r, c) && telHref(rawVal(r, c))) touchEdit(ctd, lockWhy(r, c)); else lockToast(ctd); return; }
    if ((e.target.closest('.chip2') || ctd.classList.contains('t-multi') || ctd.classList.contains('cv')) && !ctd.dataset.ro && !e.shiftKey) startEdit(ctd);
    else if (byTouch() && !ctd.dataset.ro && !UI.editing) { const c = UI.cols[ctd.dataset.k], t = c ? cellType(c) : 'ro'; if (['text', 'long', 'number', 'date', 'datetime'].includes(t)) touchEdit(ctd); else if (t !== 'ro' && t !== 'check') startEdit(ctd); }
    return;
  }
  if (el && el.tagName === 'INPUT' && !['selrow', 'selall', 'wasel', 'chk', 'webon', 'mergedup', 'waauto'].includes(el.dataset.act)) return;
  if (UI.menu && !e.target.closest('.menu') && !(el && el.dataset.act === 'menu')) { UI.menu = null; if (!el && !goEl) return render(); }
  if (e.target === $('#modal')) return closeModal();
  if (el && el.tagName === 'INPUT') { if (['selrow', 'selall', 'wasel', 'chk', 'webon'].includes(el.dataset.act)) A[el.dataset.act](el); return; }
  if (el && el.closest('.pop') && el.dataset.act !== 'mpsave' && !el.dataset.keep) { closePop(); }
  if (el && A[el.dataset.act]) { if (el.tagName === 'A' && el.dataset.act !== 'gsave') e.preventDefault(); if (el.classList.contains('tm')) { e.preventDefault(); e.stopPropagation(); } A[el.dataset.act](el); return; }
  if (goEl) { e.preventDefault(); if (!$('#modal').hidden) closeModal(); UI.menu = null; go(goEl.dataset.go); }
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (el.classList.contains('ed')) { if (el.tagName === 'SELECT') commitEdit(); return; }
  if (d.ff !== undefined) { const q = UI.ff[+d.ff]; if (d.p === 'required') q.required = el.checked; else if (d.p === 'options') q.options = el.value.split(',').map(x => x.trim()).filter(Boolean); else q[d.p] = el.value; if (d.p === 'type') $('#ffList').innerHTML = ffList(); return; }
  if (d.act === 'websheet') { run(async () => { putBiz(await api('PUT', `/businesses/${d.id}/web`, { sheetId: el.value })); }, 'Website leads will go into ' + ((SH(el.value) || {}).name || 'that sheet')); return; }
  if (d.act === 'bizsel') { if (!el.value) UI.lastBiz = ''; return go(el.value ? '/b/' + el.value : '/'); }
  if (el.id === 'addnS') { UI.addnS = el.value; return; }
  if (d.act === 'gf') { gs(d.g)[d.v] = el.value; if (d.v === 'sg') UI.rng = null; return softRender(); }
  if (el.classList.contains('anyc')) { closePop(); fmtCell(el.dataset.p, el.value); return; }
  if (d.act === 'auditq') { UI.auditQ = el.value; return render(); }
  if (d.act === 'gdate') { gs(d.g)[d.v] = el.value; return softRender(); }
  if (d.act === 'allcols') { gs(d.g).allCols = el.checked; return softRender(); }
  if (d.act === 'rf') { UI.rep[d.v] = el.value; return render(); }
  if (d.act === 'fuf') { UI.fu[d.v] = el.value; return render(); }
  if (d.act === 'mfrom' || d.act === 'mto') { UI.meta[d.act === 'mfrom' ? 'from' : 'to'] = el.value; return render(); }
  if (d.act === 'efrom' || d.act === 'eto') { UI.em[d.act === 'efrom' ? 'from' : 'to'] = el.value; return render(); }
  if (d.act === 'impmap') { const [i, j] = d.v.split(':').map(Number), bk = UI.imp.books[i]; bk.target[j] = el.value; if (!['skip', 'column', 'notes', 'name2'].includes(el.value)) bk.target.forEach((t, k) => { if (k !== j && t === el.value) bk.target[k] = 'column'; }); impKeep(); return impModal(); }
  if (d.act === 'imphead') { impKeep(); setHead(UI.imp.books[+d.v], +el.value); return impModal(); }
  if (d.act === 'impmode') { impKeep(); return impModal(); }
  if (d.act === 'impinc') { impKeep(); UI.imp.books[+d.v].include = el.checked; return impModal(); }
  if (d.act === 'impname') { UI.imp.books[+d.v].name = el.value; return; }
  if (d.act === 'impinto') { impKeep(); UI.imp.found = ''; return impModal(); }
  if (el.id === 'impFile' && el.files[0]) {
    impKeep();
    impPick(el.files[0]);
    return;
  }
  if (d.id && d.f) {
    const f = d.f, val = el.type === 'checkbox' ? el.checked : el.value;
    let patch;
    if (f.startsWith('d:')) patch = { data: { [f.slice(2)]: val } };
    else if (f === 'followUp') patch = { followUp: val || null };
    else patch = { [f]: val };
    updateRow(d.id, patch, ['status', 'owner', 'followUp', 'closed', 'priority', 'sheetId', 'source'].includes(f));
  }
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.act === 'gq') { gs(d.g).q = el.value; clearTimeout(UI.gqT); UI.gqT = setTimeout(() => refreshBody(d.g), S.rows.length > 5000 ? 220 : 90); }
  if (d.act === 'homeq') { UI.home.q = el.value; const pos = el.selectionStart; render(); const n = $('[data-act="homeq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (d.act === 'waq') { UI.waQ = el.value; const pos = el.selectionStart; render(); const n = $('[data-act="waq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (['mS', 'mDur', 'mG', 'mTi', 'mDe'].includes(el.id) && $('#gLink')) $('#gLink').href = gUrl();
});
document.addEventListener('dblclick', e => {
  const ctd = e.target.closest('.gs td.c'); if (ctd && !ctd.classList.contains('editing') && !e.target.closest('button,input,a')) { if (ctd.dataset.lock) lockToast(ctd); else if (!byTouch()) startEdit(ctd); return; }
  const th = e.target.closest('th[data-ren]'); if (!th) return; clearTimeout(UI.sortT);
  const sh = SH(th.dataset.sid), k = th.dataset.ren; if (!sh || th.querySelector('.hin')) return;
  const cur = k.startsWith('d:') ? (sh.columns.find(c => c.id === k.slice(2)) || {}).name : ((sh.labels || {})[k] || BLABEL[k]);
  const hl = th.querySelector('.hl'); hl.innerHTML = `<input class="hin" value="${esc(cur)}" aria-label="Column name">`;
  const inp = hl.querySelector('input'); inp.focus(); inp.select();
  let done = false;
  const fin = save => { if (done) return; done = true; const name = inp.value.trim(); if (save && name && name !== cur) saveHeader(sh.id, k, name); else softRender(); };
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); fin(true); } if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fin(false); } });
  inp.addEventListener('blur', () => fin(true));
});
function fmtCell(prop, val) {
  const td = curTd(); if (!td) return toast('Select a cell first');
  const cells = (typeof rangeCells === 'function' && UI.rng) ? rangeCells() : [td];
  const r0 = RW(td.parentElement.dataset.rid), k0 = td.dataset.k, f0 = ((r0 && r0.fmt) || {})[k0] || {};
  const on = ['c', 'fg', 'bg'].includes(prop) ? val : !f0[prop], by = {};
  cells.forEach(c => { const rid = c.parentElement ? c.parentElement.dataset.rid : c.r.id, k = c.dataset ? c.dataset.k : c.c.k; if (!rid || !k || k === 'act' || k === 'color') return; const r = RW(rid); if (!r || !canEdit(r)) return; (by[rid] = by[rid] || {})[k] = prop === 'clr' ? { ...((r.fmt || {})[k] || {}), fg: '', bg: '' } : { ...((r.fmt || {})[k] || {}), [prop]: on }; });
  const changes = Object.entries(by).map(([id, fmt]) => ({ id, patch: { fmt } }));
  if (!changes.length) return toast('You can only view this record');
  api('POST', '/rows/cells', { changes }).then(r => { r.rows.forEach(x => { putRow(x); redrawRow(x.id); }); paint(); }).catch(e => toast(e.message, '', 1));
}
// clear bold / italic / colours of many cells at once (and row fill when whole rows are chosen); one undoable batch
async function fmtWipe(ids, keys, rows) {
  ids = ids.filter(id => { const r = RW(id) || {}; return (r.fmt && keys.some(k => r.fmt[k])) || (rows && r.color); }); if (!ids.length) return toast('No formatting to clear');
  const patch = { fmt: Object.fromEntries(keys.map(k => [k, null])) }; if (rows) patch.color = '';
  try { const res = await batchU({ ids, action: 'update', patch }, 'clear formatting'); (res.rows || []).forEach(putRow); softRender(); toast('Formatting cleared', ids.length + ' row' + (ids.length > 1 ? 's' : '') + ' · Ctrl+Z to undo'); } catch (e) { toast(e.message, '', 1); }
}
async function saveFmt(r, k, f) {
  if (!canEdit(r)) return toast('You can only view this record');
  try { const nr = await api('PUT', '/rows/' + r.id, { fmt: { [k]: f } }); putRow(nr); redrawRow(nr.id); } catch (e) { toast(e.message, '', 1); }
}
async function saveHeader(sid, k, name) {
  const sh = SH(sid);
  try {
    if (k.startsWith('d:')) putSheet(await api('PUT', '/sheets/' + sh.id, { columns: sh.columns.map(c => c.id === k.slice(2) ? { ...c, name } : c) }));
    else { const labels = { ...(sh.labels || {}) }; if (name !== BLABEL[k]) labels[k] = name; else delete labels[k]; putSheet(await api('PUT', '/sheets/' + sh.id, { labels })); }
    toast('Column renamed', name);
  } catch (e) { toast(e.message, '', 1); }
  softRender();
}
document.addEventListener('contextmenu', e => {
  const lth = e.target.closest('.gs tr.lt th.lc');
  if (lth) { e.preventDefault(); const ci = +lth.dataset.ci; if (!UI.rng || ci < UI.rng.c1 || ci > UI.rng.c2) selRange(0, ci, Math.max(0, UI.vrows.length - 1), ci); A.colfilt({ dataset: { g: UI.curScope, v: UI.dcols[ci].k }, getBoundingClientRect: () => lth.getBoundingClientRect() }); return; }
  const ctd = e.target.closest('.gs td.c');
  if (ctd && !ctd.classList.contains('editing')) { e.preventDefault(); const p = cellPos(ctd); if (!UI.rng || p.ri < UI.rng.r1 || p.ri > UI.rng.r2 || p.ci < UI.rng.c1 || p.ci > UI.rng.c2) selCell(ctd, true); UI.popAnchor = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) }; popMenu({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) }, (() => { const rr = RW(ctd.parentElement.dataset.rid) || {}, ed = canEdit(rr) && !ctd.dataset.ro, bz = rr.businessId;
  // read-only people (viewers, view-only sheets, locked or view-only columns) only get copy, history and open
  if (!canEdit(rr)) return pi('ctxcopy', 'Copy  <span class="kb">Ctrl+C</span>') + pi('cellhist', 'Cell history…') + pi('rowhist', 'Record history (all changes)…', { id: rr.id }) + '<hr>' + pi('open', 'Open record', { id: rr.id }) + '<div class="mh small muted">View only</div>';
  return pi('ctxcopy', 'Copy  <span class="kb">Ctrl+C</span>') + (ed ? pi('ctxpaste', 'Paste  <span class="kb">Ctrl+V</span>') + pi('ctxclear', 'Clear cells  <span class="kb">Delete</span>') : '') + pi('cellhist', 'Cell history…') + pi('rowhist', 'Record history (all changes)…', { id: rr.id }) + '<hr>' + (canManage(bz) ? pi('cvmake', 'Dropdown in this cell…', { t: 'select' }) + pi('cvmake', 'Yes / No in this cell', { t: 'yesno' }) : '') + (CAN(bz, 'fu.edit') || canWork(bz) ? pi('ctxfu', 'Add to follow-up…') : '') + (canWork(bz) || CAN(bz, 'lead.bulk') ? pi('ctxmove', 'Move to sheet…') + pi('ctxtick', 'Tick these rows (bulk edit)') : '') + '<hr>' + (ed ? pi('fmtb', 'Bold  <span class="kb">Ctrl+B</span>') : '') + pi('ctxundo', 'Undo  <span class="kb">Ctrl+Z</span>') + pi('open', 'Open record', { id: rr.id }); })()); return; }
  const th = e.target.closest('.gs th.hn'); if (!th) return; const b = th.querySelector('.hm'); if (!b) return; e.preventDefault(); A.colfilt(b);
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'pubForm') {
    e.preventDefault(); const form = e.target, id = form.dataset.id, values = {};
    for (const el of form.elements) { if (!el.name || el.name === '_hp') continue; values[el.name] = el.type === 'checkbox' ? el.checked : el.value; }
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
    try {
      let r;
      if (MODE === 'demo') r = window.RDemo.publicSubmit(id, values, { page: location.href });
      else { const res = await fetch('/api/forms/' + encodeURIComponent(id) + '/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values, page: location.href, _hp: form.elements._hp ? form.elements._hp.value : '' }) }); r = await res.json(); if (!res.ok) throw new Error(r.error); }
      form.innerHTML = `<div class="pfdone">${ic('form')}<h1>${esc(r.thanks || 'Thank you!')}</h1><p class="muted">Your details have been received.</p></div>`;
    } catch (err) { btn.disabled = false; btn.textContent = 'Try again'; $('#pfErr').innerHTML = `<div class="alert" style="margin:0">${esc(err.message)}</div>`; }
    return;
  }
  if (e.target.id !== 'loginForm') return; e.preventDefault();
  const gate = e.target.dataset.gate || ($('#lgB') && !$('#lgB').closest('label').hidden ? $('#lgB').value : '') || '';
  const login = v('lgE').trim(), password = v('lgP'), remember = !!($('#lgR') && $('#lgR').checked), category = $('#lgK') ? $('#lgK').value : '';
  const err = m => { $('#lgErr').innerHTML = `<div class="alert" style="margin:0">${esc(m)}</div>`; };
  if (!login || !password) return err('Enter your login ID and password');
  if ($('#lgB') && !$('#lgB').closest('label').hidden && !gate && category !== 'super') return err('Choose your business');
  const btn = $('#lgGo'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Signing in…'; $('#lgErr').innerHTML = '';
  try {
    const r = await api('POST', '/login', { login, password, gate, remember, category });
    try { if (gate) localStorage.setItem('rarevo-gate', gate); else localStorage.removeItem('rarevo-gate'); if (remember) localStorage.setItem('rarevo-login', login); else localStorage.removeItem('rarevo-login'); } catch (x) {}
    if (r && r.note) setTimeout(() => toast(r.note.replace('Signed in as ', 'Signed in as ') , 'Your account decides your access'), 600);
    UI.signing = true; UI.wasIn = true; location.hash = gate ? '' : '/'; try { await refresh(); } finally { UI.signing = false; }
  } catch (x) { err(x.message); btn.disabled = false; btn.innerHTML = ic('lock') + 'Sign in securely'; }
});
document.addEventListener('keydown', e => {
  const t = e.target, inField = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  if (UI.editing && t.classList && t.classList.contains('ed')) {
    if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) { e.preventDefault(); commitEdit([1, 0]); return; }
    if (e.key === 'Tab') { e.preventDefault(); commitEdit([0, e.shiftKey ? -1 : 1]); return; }
    return;
  }
  if (t && t.id === 'fx' && e.key === 'Enter') { e.preventDefault(); const td = curTd(); if (td && !t.readOnly) { const r = RW(td.parentElement.dataset.rid), c = UI.cols[td.dataset.k]; saveCell(r, c, t.value).then(() => moveSel(1, 0)); } return; }
  if (e.key === 'Escape') { if (UI.popEl) return closePop(); if (!$('#modal').hidden) return closeModal(); if (UI.menu) { UI.menu = null; return render(); } if (UI.fs) { UI.fs = false; return render(); } }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c' && !inField && !UI.editing && $('.gs') && $('#modal').hidden && !String(getSelection())) {
    if (UI.sel.size) { e.preventDefault(); return copyRows(); }
    if (UI.anchor) { e.preventDefault(); return copyRange(); }
  }
  if (UI.anchor && !inField && $('#modal').hidden && curTd()) {
    const td = curTd(), mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (mv && e.altKey && mv[1]) { e.preventDefault(); const ci = UI.anchor.ci, to = ci + mv[1]; if (to >= 0 && to < UI.dcols.length) moveColumn(ci, to); return; }
    if (mv) { e.preventDefault(); return moveSel(mv[0], mv[1], e.shiftKey); }
    if (e.key === 'Tab') { e.preventDefault(); return moveSel(0, e.shiftKey ? -1 : 1); }
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); return startEdit(td); }
    if (ctrl && key === 'a') { e.preventDefault(); return selRange(0, 0, UI.vrows.length - 1, UI.dcols.length - 1); }
    if (ctrl && (key === 'z' && !e.shiftKey)) { e.preventDefault(); return undoRedo(false); }
    if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); return undoRedo(true); }
    if (ctrl && ['b', 'i', 'u'].includes(key)) { e.preventDefault(); return fmtCell(key); }
    if (ctrl && key === 'c') { e.preventDefault(); return copyRange(); }
    if (ctrl && key === 'x') { e.preventDefault(); copyRange(); return clearRange(); }
    if (ctrl && key === 'r') { e.preventDefault(); return fillRight(); }
    if (ctrl && key === 'd') { e.preventDefault(); const R2 = UI.rng; if (R2 && R2.r2 > R2.r1) return fillDown(R2.r2); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return clearRange(); }
    const c = UI.cols[td.dataset.k], ty = c ? cellType(c) : 'ro';
    if (e.key.length === 1 && !ctrl && !e.altKey && td.dataset.lock) { e.preventDefault(); lockToast(td); return; }
    if (e.key.length === 1 && !ctrl && !e.altKey && !td.dataset.ro) { if (['text', 'long', 'number'].includes(ty)) { e.preventDefault(); return startEdit(td, e.key); } if (ty === 'select') { e.preventDefault(); return startEdit(td); } }
  }
  if (e.key === 'Enter' && t.classList && t.classList.contains('cell') && t.tagName === 'INPUT') t.blur();
  if ((e.key === 'Enter' || e.key === ' ') && t.classList && t.classList.contains('addcard')) { e.preventDefault(); A.addbiz(); }
});
document.addEventListener('focusout', e => { if (UI.editing && e.target.classList && e.target.classList.contains('ed') && e.target.tagName !== 'SELECT') setTimeout(() => { if (UI.editing && UI.editing.td.contains(e.target)) commitEdit(); }, 0); });
document.addEventListener('paste', e => {
  if (!UI.anchor || UI.editing || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || !$('#modal').hidden) return;
  const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!txt) return;
  e.preventDefault(); pasteText(txt);
});
let DR = null;
let VRAF = 0;
document.addEventListener('scroll', e => { const w = e.target; if (w.classList && w.classList.contains('sheetwrap') && vOn()) { if (!VRAF) VRAF = requestAnimationFrame(() => { VRAF = 0; vRender(); }); return; } if (!w.classList || !w.classList.contains('sheetwrap') || UI.moreBusy || UI.vSmall) return; if (w.scrollTop + w.clientHeight < w.scrollHeight - 200) return; const k = UI.curScope, sc = k && UI.scopes[k]; if (!sc) return; const g = gs(k); if (gfilter(sc).length <= g.limit) return; UI.moreBusy = 1; g.limit += 300; softRender(); setTimeout(() => { UI.moreBusy = 0; }, 150); }, true);
document.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  const t = e.target;
  if (t.closest('.rz')) return;
  if (t.classList.contains('fh')) { e.preventDefault(); DR = { type: 'fill', to: UI.rng ? UI.rng.r2 : 0 }; return; }
  if (t.classList.contains('rzr')) { e.preventDefault(); const tr = t.closest('tr'); DR = { type: 'rh', tr, y: e.clientY, h: tr.offsetHeight }; document.body.classList.add('rowsizing'); return; }
  const th = t.closest('.gs tr.lt th.lc');
  if (th) { e.preventDefault(); gridFocus(); if (UI.editing) commitEdit(); DR = { type: 'col', ci: +th.dataset.ci, x: e.clientX, shift: e.shiftKey, moved: false }; return; }
  const rn = t.closest('.gs .rnum2') || t.closest('.gs tbody td.rn');
  if (rn) { e.preventDefault(); gridFocus(); if (UI.editing) commitEdit(); const id = rn.closest('tr').dataset.rid, ri = UI.vrows.indexOf(id), ctrl = e.ctrlKey || e.metaKey;
    if (e.shiftKey && UI.selAnchor != null) { if (!ctrl) UI.sel.clear(); rowRange(UI.selAnchor, ri).forEach(x => UI.sel.add(x)); DR = { type: 'rowsel', start: UI.selAnchor, base: new Set(UI.sel) }; }
    else if (ctrl) { UI.sel.has(id) ? UI.sel.delete(id) : UI.sel.add(id); UI.selAnchor = ri; DR = { type: 'rowsel', start: ri, base: new Set(UI.sel), noDrag: true }; }
    else if (UI.sel.has(id)) { UI.selAnchor = ri; DR = { type: 'rowmove', ri, y: e.clientY, id, moved: false }; }
    else { UI.sel.clear(); UI.sel.add(id); UI.selAnchor = ri; DR = { type: 'rowsel', start: ri, base: new Set() }; }
    paintRowSel(); return; }
  const td = t.closest('.gs td.c');
  if (td && !td.classList.contains('editing') && !t.closest('button,input,a,select,textarea')) {
    gridFocus(); if (UI.editing) commitEdit();
    if (!td.dataset.k || td.dataset.k === 'act' || td.dataset.k === 'color') return;
    // clicking a dropdown chip inside a multi-cell selection keeps the selection, so the pick fills every selected cell
    if (!e.shiftKey && t.closest('.chip2') && UI.rng && (UI.rng.r1 !== UI.rng.r2 || UI.rng.c1 !== UI.rng.c2)) { const p = cellPos(td); if (p.ri >= UI.rng.r1 && p.ri <= UI.rng.r2 && p.ci >= UI.rng.c1 && p.ci <= UI.rng.c2) { e.preventDefault(); return; } }
    const closeSel = UI.sel.size > 0 && !e.shiftKey && !(e.ctrlKey || e.metaKey); if (closeSel) { UI.sel.clear(); UI.selAnchor = null; paintRowSel(); } // clicking a cell closes the selected-rows panel
    e.preventDefault(); selCell(td, true, e.shiftKey); DR = { type: 'sel', closeSel };
  }
});
document.addEventListener('mouseover', e => {
  if (!DR) return;
  if (DR.type === 'rowmove') { const tr = e.target.closest && e.target.closest('.gs tbody tr[data-rid]'); if (!tr) return; if (tr.dataset.rid !== DR.id) { DR.moved = true; document.body.classList.add('dragging'); } $$('.gs .drop,.gs .dropb').forEach(x => x.classList.remove('drop', 'dropb')); if (DR.moved) { const ti = UI.vrows.indexOf(tr.dataset.rid); tr.classList.add(ti > DR.ri ? 'dropb' : 'drop'); DR.target = ti; } return; }
  if (DR.type === 'rowsel' && !DR.none && !DR.noDrag) { const tr = e.target.closest && e.target.closest('.gs tr[data-rid]'); if (!tr) return; if (tr.dataset.rid !== DR.startId) DR.moved = true; const ri = UI.vrows.indexOf(tr.dataset.rid); UI.sel = new Set(DR.base); rowRange(DR.start, ri).forEach(x => UI.sel.add(x)); paintRowSel(); return; }
  if (DR.type === 'sel') { const td = e.target.closest('.gs td.c'); if (td && td.dataset.k && td.dataset.k !== 'act' && td.dataset.k !== 'color') selCell(td, true, true); }
  if (DR.type === 'fill') { const tr = e.target.closest('.gs tr[data-rid]'); if (!tr) return; const ri = UI.vrows.indexOf(tr.dataset.rid); DR.to = Math.max(ri, UI.rng.r2); $$('.gs .fillp').forEach(x => x.classList.remove('fillp')); for (let r = UI.rng.r2 + 1; r <= DR.to; r++) for (let c = UI.rng.c1; c <= UI.rng.c2; c++) { const x = tdAt(r, c); if (x) x.classList.add('fillp'); } }
});
document.addEventListener('mousemove', e => {
  if (!DR) return;
  if (DR.type === 'rh') { const h = Math.max(24, Math.min(400, DR.h + e.clientY - DR.y)); DR.tr.style.height = h + 'px'; DR.nh = h; }
  if (DR.type === 'col' || DR.type === 'row') {
    if (!DR.moved && Math.abs(DR.type === 'col' ? e.clientX - DR.x : e.clientY - DR.y) > 6) { DR.moved = true; document.body.classList.add('dragging'); }
    if (DR.moved) { $$('.gs .drop').forEach(x => x.classList.remove('drop')); const el = document.elementFromPoint(e.clientX, e.clientY); const tgt = el && (DR.type === 'col' ? el.closest('.gs tr.lt th.lc') : el.closest('.gs tr[data-rid]')); if (tgt) { tgt.classList.add('drop'); DR.target = DR.type === 'col' ? +tgt.dataset.ci : UI.vrows.indexOf(tgt.dataset.rid); } }
  }
});
document.addEventListener('mouseup', e => {
  if (!DR) return; const d = DR; DR = null; document.body.classList.remove('dragging', 'rowsizing'); $$('.gs .drop,.gs .dropb,.gs .fillp').forEach(x => x.classList.remove('drop', 'dropb', 'fillp'));
  if (d.type === 'rowmove') { if (d.moved && d.target != null) return moveRows([...UI.sel], d.target); if (UI.sel.size === 1) { UI.sel.clear(); UI.selAnchor = null; } else { UI.sel.clear(); UI.sel.add(d.id); } softRender(); return; }
  if (d.type === 'rowsel') { if (d.toggleOff && !d.moved) { UI.sel.clear(); UI.selAnchor = null; } softRender(); return; }
  if (d.type === 'sel' && d.closeSel) { softRender(); return; }
  if (d.type === 'fill') return fillDown(d.to);
  if (d.type === 'rh') { if (d.nh) { const id = d.tr.dataset.rid; api('POST', '/rows/cells', { changes: [{ id, patch: { h: d.nh } }] }).then(r => r.rows.forEach(putRow)).catch(err => toast(err.message, '', 1)); } return; }
  if (d.type === 'col') { if (d.moved && d.target != null) return moveColumn(d.ci, d.target); const last = UI.vrows.length - 1; if (last < 0) return; if (d.shift && UI.anchor) return selRange(0, UI.anchor.ci, last, d.ci); return selRange(0, d.ci, last, d.ci); }
  if (d.type === 'row') { if (d.moved && d.target != null && d.target >= 0) return moveRow(d.ri, d.target); const lastc = UI.dcols.length - 1; if (d.shift && UI.anchor) selRange(UI.anchor.ri, 0, d.ri, lastc); else selRange(d.ri, 0, d.ri, lastc); if (!(e.ctrlKey || e.metaKey)) UI.sel.clear(); rngRowIds().forEach(id => UI.sel.add(id)); const k = UI.curScope, R0 = UI.rng; softRender(); UI.rng = R0; paint(); return; }
});
/* v10.14 — auto-scroll the sheet box while dragging (move rows / columns, select cells / rows, fill) */
(() => {
  let mx = 0, my = 0, on = false;
  const kinds = ['col', 'row', 'rowmove', 'rowsel', 'sel', 'fill'];
  const step = () => {
    if (!DR || !kinds.includes(DR.type)) { on = false; return; }
    const w = $('.sheetwrap'); if (!w) { on = false; return; }
    const R = w.getBoundingClientRect(), th = w.querySelector('thead'), hh = th ? th.offsetHeight : 54, E = 48;
    const L = R.left + 46, T = R.top + hh; let dx = 0, dy = 0;
    const sp = d => Math.min(40, Math.max(4, Math.round(d / 2)));
    if (DR.type !== 'rowmove' && DR.type !== 'rowsel' && DR.type !== 'fill' && DR.type !== 'row') { if (mx > R.right - E) dx = sp(mx - (R.right - E)); else if (mx < L + E) dx = -sp(L + E - mx); }
    if (DR.type !== 'col') { if (my > R.bottom - E) dy = sp(my - (R.bottom - E)); else if (my < T + E) dy = -sp(T + E - my); }
    if (dx || dy) {
      const x0 = w.scrollLeft, y0 = w.scrollTop; w.scrollLeft += dx; w.scrollTop += dy;
      if (w.scrollLeft !== x0 || w.scrollTop !== y0) {
        const px = Math.min(R.right - 8, Math.max(L + 4, mx)), py = DR.type === 'col' ? Math.min(T - 4, Math.max(R.top + 4, my)) : Math.min(R.bottom - 12, Math.max(T + 4, my));
        const el = document.elementFromPoint(px, py);
        if (el) { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: px, clientY: py })); document.dispatchEvent(new MouseEvent('mousemove', { clientX: px, clientY: py })); }
      }
    }
    requestAnimationFrame(step);
  };
  document.addEventListener('mousemove', e => { if (!e.isTrusted) return; mx = e.clientX; my = e.clientY; if (DR && kinds.includes(DR.type) && !on) { on = true; requestAnimationFrame(step); } });
})();
document.addEventListener('click', e => { const i = e.target.closest && e.target.closest('.fmv'); if (i) { const inp = i.querySelector('input'); try { inp.showPicker(); } catch (x) { inp.focus(); } } });
document.addEventListener('dblclick', e => {
  if (e.target.classList && e.target.classList.contains('rzr')) { const id = e.target.closest('tr').dataset.rid; api('POST', '/rows/cells', { changes: [{ id, patch: { h: null } }] }).then(r => { r.rows.forEach(putRow); redrawRow(id); }).catch(() => {}); }
}, true);
let RZ = null;
document.addEventListener('mousedown', e => {
  const h = e.target.closest('.rz'); if (!h) return; e.preventDefault();
  const col = document.querySelector(`.gs col[data-k="${CSS.escape(h.dataset.rk)}"]`), table = h.closest('table'); if (!col) return;
  RZ = { k: h.dataset.rk, x: e.clientX, w: parseInt(col.style.width) || col.offsetWidth, col, table, tw: parseInt(table.style.width) || table.offsetWidth };
  document.body.classList.add('resizing');
});
document.addEventListener('mousemove', e => { if (!RZ) return; const w = Math.max(50, Math.min(900, RZ.w + e.clientX - RZ.x)); RZ.col.style.width = w + 'px'; RZ.table.style.width = (RZ.tw + w - RZ.w) + 'px'; RZ.nw = w; });
document.addEventListener('mouseup', async () => {
  if (!RZ) return; const z = RZ; RZ = null; document.body.classList.remove('resizing'); if (!z.nw) return;
  const k = UI.curScope, sc = UI.scopes[k]; const sh = sc && sc.sid !== 'master' ? SH(sc.sid) : null;
  if (sh && canManage(sh.businessId)) { try { putSheet(await api('PUT', '/sheets/' + sh.id, { widths: { ...(sh.widths || {}), [z.k]: z.nw } })); } catch (err) { toast(err.message, '', 1); } }
  else { try { const key = 'rarevo-colw-' + k, o = JSON.parse(localStorage.getItem(key) || '{}'); o[z.k] = z.nw; localStorage.setItem(key, JSON.stringify(o)); } catch (err) {} }
});


/* ---------------- live sheet sync (Google Sheets / Excel) ---------------- */
const liveHook = sh => sh.live && sh.live.token ? location.origin + '/api/live/' + sh.live.token : '';
function gsScript(sh) {
  return `// RAREVO CRM — instant sync for "${sh.name}"
// 1) Extensions → Apps Script → paste this → Save
// 2) Triggers (clock icon) → Add trigger → pushToCrm → From spreadsheet → On change → Save → allow access
function pushToCrm() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]; // or .getSheetByName('Sheet1')
  var range = sheet.getDataRange();
  UrlFetchApp.fetch('${liveHook(sh)}', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ rows: range.getDisplayValues(), bg: range.getBackgrounds() })
  });
}`;
}
function xlScript(sh) {
  return `// RAREVO CRM — Excel (Microsoft 365) sync for "${sh.name}"
// Excel → Automate tab → New script → paste this → Save → Run (or add a button / schedule)
async function main(workbook: ExcelScript.Workbook) {
  const ws = workbook.getWorksheets()[0];
  const range = ws.getUsedRange();
  const rows = range.getTexts();
  await fetch('${liveHook(sh)}', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows })
  });
}`;
}
function vLive(b) {
  const shs = sheetsOf(b.id).filter(s => s.source !== 'whatsapp'), open = UI.liveOpen || (UI.liveOpen = {});
  const card = sh => {
    const L = sh.live || {}, on = !!L.url, st = !on ? ['off', 'Not connected'] : L.status === 'error' ? ['err', 'Needs attention'] : L.lastAt ? ['ok', 'Live · synced ' + rel(L.lastAt)] : ['warn', 'Saved — not synced yet'];
    const ex = open[sh.id] || !on || !!(sh.ms && sh.ms.connected);
    return `<div class="card livec"><div class="ch"><span class="dot ${st[0]}"></span><h2>${esc(sh.name)}</h2><span class="pill">${esc(sh.category)}</span><span class="small muted">${S.rows.filter(r => r.sheetId === sh.id).length} rows · ${esc(st[1])}</span><span class="sp"></span>
      ${on ? `<button class="btn sm" data-act="livesync" data-id="${sh.id}">${ic('up')}Sync now</button>` : ''}<button class="btn sm" data-go="/b/${b.id}/sheets/${sh.id}">Open sheet</button><button class="btn sm icon" data-act="livetog" data-id="${sh.id}" aria-label="Show settings">${ex ? '▴' : '▾'}</button></div>
     ${L.msg ? `<div class="small ${L.status === 'error' ? 'errtxt' : 'muted'}" style="margin:2px 0 6px">${esc(L.msg)}</div>` : ''}
     ${ex ? `<div class="livebox">
       <div class="livegrid">
        <div class="lbox"><h3>① Google Sheets link <span class="pill ok">auto every 30 min</span></h3>
         <p class="hint">In Google Sheets: <b>Share → General access → Anyone with the link → Viewer</b>, then copy the link from the address bar and paste it here.</p>
         <input class="inp" id="lvU-${sh.id}" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc(L.url || '')}">
         <div class="row" style="margin-top:8px;flex-wrap:wrap"><label class="small">When the sheet changes <select class="sel sm" id="lvM-${sh.id}">${[['replace', 'Make CRM exactly like the sheet'], ['update', 'Update + add, never remove'], ['add', 'Only add new people']].map(([k, l]) => `<option value="${k}" ${(L.mode || 'replace') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="small row" style="gap:4px"><input type="checkbox" id="lvO-${sh.id}" ${L.on !== false ? 'checked' : ''}>Auto-sync</label><span class="sp"></span>
          ${on ? `<button class="btn sm danger" data-act="liveoff" data-id="${sh.id}">Disconnect</button>` : ''}<button class="btn sm pri" data-act="livesave" data-id="${sh.id}">${ic('link')}Save &amp; sync</button></div>
         <p class="hint">Status, Priority, POC, follow-ups and notes you set in the CRM are kept for people who are still in the sheet. Colours and dates come across as in the sheet.</p></div>
        <div class="lbox"><h3>② Instant updates <span class="pill">optional</span></h3>
         ${L.token ? `<p class="hint">Push every change the moment it happens (also sends cell colours). Use the script for your sheet:</p>
          <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="copyv" data-v="${esc(gsScript(sh))}">Copy Google Apps Script</button><button class="btn sm" data-act="copyv" data-v="${esc(xlScript(sh))}">Copy Excel Office Script</button><button class="btn sm" data-act="copyv" data-v="${esc(liveHook(sh))}">${ic('link')}Copy sync URL</button></div>
          <p class="hint">Sync URL (keep private): <code class="wrapcode">${esc(liveHook(sh))}</code> ${L.pushAt ? '· last push ' + esc(rel(L.pushAt)) : ''} <button class="lnk" data-act="livetoken" data-id="${sh.id}">make a new URL</button></p>
          <p class="hint"><b>Excel files on OneDrive/SharePoint:</b> use the Office Script (Excel → Automate → New script). A plain OneDrive link can't be read live.</p>`
          : `<p class="hint">Click <b>Save &amp; sync</b> (or <button class="lnk" data-act="livetoken" data-id="${sh.id}">create a sync URL</button>) to get a script for Google Sheets or Excel that pushes every change instantly — even without a link above.</p>`}</div>
        ${msBox(sh)}
       </div></div>` : ''}</div>`;
  };
  return `<div class="ph"><div class="t"><h1 class="row">${ic('link')} Live sheet sync</h1><p>Connect a Google Sheet or Excel file to a CRM sheet. When someone edits the sheet, the CRM updates by itself — same columns, same order, same colours.</p></div>
    <button class="btn pri" data-act="livenew" data-id="${b.id}">${ic('plus')}Connect a new sheet</button></div>
   <div class="stack">${shs.map(card).join('') || '<div class="empty">No sheets yet</div>'}</div>`;
}
Object.assign(A, {
  golive: el => { closePop(); const sh = SH(el.dataset.id); (UI.liveOpen = UI.liveOpen || {})[sh.id] = true; go(`/b/${sh.businessId}/live`); },
  livetog: el => { const o = UI.liveOpen = UI.liveOpen || {}; o[el.dataset.id] = !o[el.dataset.id]; softRender(); },
  livesave: el => { const id = el.dataset.id, url = v('lvU-' + id).trim(); if (!url) return toast('Paste the sheet link first', '', 1);
    run(async () => { putSheet(await api('PUT', `/sheets/${id}/live`, { url, mode: v('lvM-' + id), on: v('lvO-' + id) })); el.disabled = true; el.textContent = 'Syncing…'; await liveSync(id); }); },
  livesync: el => { el.disabled = true; el.textContent = 'Syncing…'; liveSync(el.dataset.id); },
  liveoff: el => run(async () => { putSheet(await api('PUT', `/sheets/${el.dataset.id}/live`, { url: '' })); render(); }, 'Live sheet disconnected — the rows stay in the CRM'),
  livetoken: el => run(async () => { putSheet(await api('PUT', `/sheets/${el.dataset.id}/live`, { newToken: true })); (UI.liveOpen = UI.liveOpen || {})[el.dataset.id] = true; render(); }, 'Sync URL ready'),
  livenew: el => { const bid = el.dataset.id, cats = [...new Set(sheetsOf(bid).map(s => s.category))];
    modal('Connect a live sheet', `<div class="form"><label class="f full">Google Sheets link<input class="inp" id="lnU" placeholder="https://docs.google.com/spreadsheets/d/…"></label><label class="f">Name in the CRM<input class="inp" id="lnN" placeholder="e.g. Dec 2026 Leads"></label><label class="f">Category<input class="inp" id="lnC" value="${esc(cats[0] || 'General')}"></label></div><p class="hint">Share the Google Sheet as <b>Anyone with the link → Viewer</b> first. Using Excel? Leave the link empty — you'll get an Excel script to paste instead.</p>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="livenewgo" data-id="${bid}">Create &amp; sync</button>`); },
  livenewgo: el => { const bid = el.dataset.id, url = v('lnU').trim(), name = v('lnN').trim() || 'Live sheet', cat = v('lnC').trim() || 'General';
    run(async () => { const sh = await api('POST', '/sheets', { businessId: bid, name, category: cat, source: 'live', columns: [] }); putSheet(sh);
      putSheet(await api('PUT', `/sheets/${sh.id}/live`, url ? { url, mode: 'replace', on: true } : { newToken: true })); closeModal(); (UI.liveOpen = UI.liveOpen || {})[sh.id] = true;
      if (url) await liveSync(sh.id); else render(); }); },
});
async function liveSync(id) {
  try { const r = await api('POST', `/sheets/${id}/live/sync`); putSheet(r.sheet); S.rows = S.rows.filter(x => x.sheetId !== id).concat(r.rows); toast(r.unchanged ? 'Already up to date' : 'Sheet synced', r.sheet.live && r.sheet.live.msg || ''); }
  catch (e) { toast(e.message, '', 1); try { S = await api('GET', '/bootstrap'); } catch (x) {} }
  render();
}

/* ---------------- drag sheet tabs to reorder ---------------- */
document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('[data-tabid]'); if (!t) return; UI.dragTab = t.dataset.tabid; t.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', t.dataset.tabid); } catch (x) {} });
document.addEventListener('dragover', e => { if (!UI.dragTab) return; const t = e.target.closest && e.target.closest('[data-tabid]'); $$('.tb.dropL,.tb.dropR').forEach(x => x.classList.remove('dropL', 'dropR')); if (!t || t.dataset.tabid === UI.dragTab) return; e.preventDefault(); const r = t.getBoundingClientRect(); t.classList.add(e.clientX < r.left + r.width / 2 ? 'dropL' : 'dropR'); });
document.addEventListener('dragend', () => { UI.dragTab = null; $$('.tb.dragging,.tb.dropL,.tb.dropR').forEach(x => x.classList.remove('dragging', 'dropL', 'dropR')); });
document.addEventListener('drop', e => {
  const from = UI.dragTab, t = e.target.closest && e.target.closest('[data-tabid]'); if (!from || !t || t.dataset.tabid === from) return; e.preventDefault();
  const bid = t.dataset.b, after = t.classList.contains('dropR'), ids = sheetsOf(bid).map(s => s.id).filter(id => id !== from);
  ids.splice(ids.indexOf(t.dataset.tabid) + (after ? 1 : 0), 0, from); UI.dragTab = null;
  ids.forEach((id, i) => { const s = SH(id); if (s) s.tab = i; }); softRender();
  api('POST', `/businesses/${bid}/sheet-order`, { ids }).then(r => { r.sheets.forEach(putSheet); }).catch(er => toast(er.message, '', 1));
});


/* ---------------- fill right, trash, activity, backup, snooze ---------------- */
function fillRight() {
  const R2 = UI.rng; if (!R2 || R2.c2 <= R2.c1) return toast('Select cells across columns first (Shift+→)');
  const ch = [];
  for (let ri = R2.r1; ri <= R2.r2; ri++) { const r = RW(UI.vrows[ri]); if (!r || !canEdit(r)) continue; const src = UI.dcols[R2.c1], val = rawVal(r, src); for (let ci = R2.c1 + 1; ci <= R2.c2; ci++) { const c = UI.dcols[ci]; if (c && cellType(c) !== 'ro') ch.push({ r, c, val: val == null ? '' : String(val) }); } }
  if (ch.length) applyChanges(ch, 'fill right');
}
async function trashModal(bid, keep) {
  const X = UI.tr = keep && UI.tr && UI.tr.bid === bid ? UI.tr : { bid, q: '', sheet: '', by: '', day: '', only: '', sel: new Set() }; X.items = []; X.off = 0;
  try { await trLoad(); } catch (e) { return toast(e.message, '', 1); }
  modal('Deleted rows', `<div class="mdf"><label class="cmfl grow"><small>Search</small><input class="inp sm search" id="trQ" type="search" placeholder="Name, phone or email…" value="${esc(X.q)}"></label>
    <label class="cmfl"><small>Deleted on</small><select class="sel sm" data-tr="day"></select></label><label class="cmfl"><small>Sheet</small><select class="sel sm" data-tr="sheet"></select></label><label class="cmfl"><small>Deleted by</small><select class="sel sm" data-tr="by"></select></label>
    <label class="cmfl"><small>Show</small><select class="sel sm" data-tr="only"><option value="">All deleted rows</option><option value="new">Only numbers not in the CRM now</option></select></label></div>
   <div id="trL"></div><p class="hint">Rows stay here until an admin presses “Delete forever”. Restore puts them back in their sheet with their status, POC, notes and history. If the sheet itself was deleted, they go to the first sheet of the business.</p>`,
    `<button class="btn danger" data-act="trpurge" data-id="${bid}">Delete forever</button><span class="small muted" id="trN"></span><span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="trrestore" data-id="${bid}">Restore selected</button>`, { wide: true, xl: true, nofocus: true, nodraft: true, sub: (B(bid) || {}).name });
  trDraw();
  const again = () => run(async () => { X.items = []; X.off = 0; X.sel.clear(); await trLoad(); trDraw(); });
  $('#trQ').addEventListener('input', e => { X.q = e.target.value; clearTimeout(X.t); X.t = setTimeout(again, 300); });
  $$('[data-tr]').forEach(e => e.addEventListener('change', () => { X[e.dataset.tr] = e.value; again(); }));
}
async function trLoad() { const X = UI.tr, id = X.req = (X.req || 0) + 1, p = new URLSearchParams({ n: 200, off: X.off }); ['q', 'sheet', 'by', 'day', 'only'].forEach(k => { if (X[k]) p.set(k, X[k]); }); const T = await api('GET', `/businesses/${X.bid}/trash?${p}`); if (id !== X.req) return; X.items = X.off ? X.items.concat(T.items) : T.items; X.T = T; }
function trDraw() {
  const X = UI.tr, T = X.T, box = $('#trL'); if (!box) return; const F = T.facets || {}, n = ['q', 'sheet', 'by', 'day', 'only'].filter(k => X[k]).length;
  const put = (k, first, L) => { const e = $(`[data-tr="${k}"]`); if (e) { e.innerHTML = `<option value="">${first}</option>` + L.map(([x, l, c]) => `<option value="${esc(x)}" ${X[k] === x ? 'selected' : ''}>${esc(l)} (${num(c)})</option>`).join(''); e.classList.toggle('on', !!X[k]); } };
  put('day', 'Any day', (F.day || []).map(([k, c]) => [k, fD(pD(k)), c])); put('by', 'Anyone', (F.by || []).map(([k, c]) => [k, k || '—', c]));
  put('sheet', 'Any sheet', (F.sheet || []).map(([k, c]) => [k, k === '-' ? 'Deleted sheets' : (SH(k) || {}).name || k, c])); const o = $('[data-tr="only"]'); if (o) { o.value = X.only; o.classList.toggle('on', !!X.only); }
  box.innerHTML = `<div class="mdc"><b>${num(T.found)}</b> ${n ? 'found' : 'deleted rows'}${n ? ` <span class="muted">of ${num(T.total)}</span> <button class="lnk" data-act="trclr">Clear filters</button>` : ''}</div><div class="mdl"><table class="t rsp"><thead><tr><th class="ck"><input type="checkbox" id="trAll" aria-label="Select all shown" ${X.items.length && X.items.every(t => X.sel.has(t.id)) ? 'checked' : ''}></th><th>Name</th><th>Phone</th><th>Status</th><th>Sheet</th><th>Deleted</th></tr></thead><tbody>${X.items.map(t => `<tr><td class="ck"><input type="checkbox" class="trc" value="${esc(t.id)}" aria-label="Select" ${X.sel.has(t.id) ? 'checked' : ''}></td><td data-l="Name"><b>${esc(t.name || '(no name)')}</b>${t.email ? `<small>${esc(t.email)}</small>` : ''}</td><td data-l="Phone" class="nowrap">${esc(t.phone || '—')}</td><td data-l="Status">${t.status ? `<span class="pill">${esc(t.status)}</span>` : '—'}</td><td data-l="Sheet">${esc((SH(t.sheetId) || {}).name || 'deleted sheet')}</td><td data-l="Deleted" class="nowrap">${esc(fDT(t.at))}<small>by ${esc(t.by || '')}</small></td></tr>`).join('') || `<tr><td colspan="6"><div class="empty">${n ? 'No deleted row matches these filters' : 'No deleted rows'}</div></td></tr>`}</tbody></table>${T.found > X.items.length ? `<button class="btn sm mdm" data-act="trmore">Show more (${num(T.found - X.items.length)} left)</button>` : ''}</div>`;
  const cnt = () => { const e = $('#trN'); if (e) e.textContent = X.sel.size ? `${num(X.sel.size)} selected` : ''; const a = $('#trAll'); if (a) a.checked = X.items.length > 0 && X.items.every(t => X.sel.has(t.id)); }; cnt();
  $$('#trL .trc').forEach(x => x.addEventListener('change', () => { if (x.checked) X.sel.add(x.value); else X.sel.delete(x.value); cnt(); }));
  $('#trAll').addEventListener('change', e => { X.items.forEach(t => { if (e.target.checked) X.sel.add(t.id); else X.sel.delete(t.id); }); $$('#trL .trc').forEach(x => { x.checked = e.target.checked; }); cnt(); });
}
const trPicked = () => $$('.trc').filter(x => x.checked).map(x => x.value);
function auditList(items, showBiz) {
  return `<table class="t"><thead><tr><th>When</th><th>Who</th>${showBiz ? '<th>Business</th>' : ''}<th>What</th></tr></thead><tbody>${items.map(a => `<tr><td class="nowrap small">${esc(fDT(a.at))}<br><span class="muted">${esc(rel(a.at))}</span></td><td><b>${esc(a.name)}</b><br><small class="muted">${esc(ROLE_N[a.role] || '')}</small></td>${showBiz ? `<td>${esc((B(a.bid) || {}).name || '—')}</td>` : ''}<td>${esc(a.what)}</td></tr>`).join('') || `<tr><td colspan="${showBiz ? 4 : 3}"><div class="empty">No activity yet</div></td></tr>`}</tbody></table>`;
}
function vAct(bid) {
  UI.audit = UI.audit || {};
  const A2 = UI.audit[bid];
  if (!A2) { UI.audit[bid] = { loading: true }; api('GET', '/audit?bid=' + encodeURIComponent(bid)).then(r => { UI.audit[bid] = { items: r.items }; if (R.tab === 'activity') render(); }).catch(e => { UI.audit[bid] = { items: [], err: e.message }; render(); }); }
  const F = UI.auditF = UI.auditF || { who: '', days: '', kind: '' }, all = (A2 && A2.items) || [], cut = F.days ? Date.now() - (+F.days) * DAY : 0;
  const KIND = { login: /Signed in|password|Opened the CRM as/i, edit: /Edited|Updated|Assigned|Changed a column|Applied a dropdown/i, del: /Deleted|Removed|purge/i, import: /Uploaded|Undid|Live sheet|Restored/i, access: /access|permission|user|login|Revoke|Blocked/i };
  const q = (UI.auditQ || '').toLowerCase(), items = all.filter(a => (!q || (a.name + ' ' + a.what).toLowerCase().includes(q)) && (!F.who || a.uid === F.who) && (!cut || a.at >= cut) && (!F.kind || KIND[F.kind].test(a.what)));
  const people = [...new Map(all.map(a => [a.uid, a.name])).entries()];
  const sel = (k, opts, ph) => `<select class="sel sm" data-act="auditf" data-v="${k}" aria-label="${ph}"><option value="">${ph}</option>${opts.map(([v2, l]) => `<option value="${esc(v2)}" ${F[k] === v2 ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="row" style="margin-bottom:12px"><input class="inp sm search" style="width:240px" placeholder="Search person or action…" data-act="auditq" value="${esc(UI.auditQ || '')}">${sel('who', people, 'Everyone')}${sel('kind', [['login', 'Sign-ins & passwords'], ['edit', 'Edits'], ['del', 'Deletions'], ['import', 'Imports & syncs'], ['access', 'Access & users']], 'All actions')}${sel('days', [['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days']], 'Any time')}${F.who || F.kind || F.days || q ? '<button class="btn sm ghost" data-act="auditclr">Clear</button>' : ''}<span class="sp"></span><span class="small muted">${num(items.length)} of ${num(all.length)}</span><button class="btn sm" data-act="auditrf" data-id="${esc(bid)}">${ic('sync')}Refresh</button></div>
   <div class="card p0">${!A2 || A2.loading ? '<div class="empty">Loading…</div>' : auditList(items.slice(0, 500), false)}</div>`;
}
function snoozeAt(kind) { const n = Date.now(), t = sod(n); return kind === '1h' ? q15(n + 36e5) : kind === '3h' ? q15(n + 3 * 36e5) : kind === 'tm' ? t + DAY + 10 * 36e5 : kind === '3d' ? t + 3 * DAY + 10 * 36e5 : t + 7 * DAY + 10 * 36e5; }
Object.assign(A, {
  fmtu: () => fmtCell('u'),
  fmta: el => popMenu(el, `<div class="mh small muted">Align</div>` + pi('setal', '⟸ Left', { v: 'l' }) + pi('setal', '⟺ Centre', { v: 'c' }) + pi('setal', '⟹ Right', { v: 'r' })),
  setal: el => { closePop(); fmtCell('a', el.dataset.v === 'l' ? '' : el.dataset.v); },
  frz: () => { UI.frz = !UI.frz; softRender(); },
  // freeze every column from the left up to the chosen one (with several columns selected: up to the right-most)
  frzto: el => { closePop(); const tds = [...([...document.querySelectorAll('table.gs tbody tr')].find(r => r.children.length > 3) || { children: [] }).children]; const keys = tds.map(t => t.dataset.k);
    let i = keys.indexOf(el.dataset.v); const selK = [...document.querySelectorAll('table.gs td.sel, table.gs td.insel, table.gs td.selected')].map(t => keys.indexOf(t.dataset.k)); if (selK.length) i = Math.max(i, ...selK);
    if (i < 0) return; frzSet(i + 1); toast('Columns frozen', 'Right-click a column header → Unfreeze columns to undo'); },
  frzoff: () => { closePop(); frzSet(0); },
  duprow: el => { closePop(); run(async () => { const r = await api('POST', `/rows/${el.dataset.id}/duplicate`); putRow(r); softRender(); }, 'Row duplicated'); },
  trash: el => { closePop(); trashModal(el.dataset.id); },
  trclr: () => { trashModal(UI.tr.bid); },
  trmore: () => run(async () => { UI.tr.off = UI.tr.items.length; const e = $('.mdl'), y = e ? e.scrollTop : 0; await trLoad(); trDraw(); const n = $('.mdl'); if (n) n.scrollTop = y; }),
  trrestore: el => { const ids = [...UI.tr.sel]; if (!ids.length) return toast('Tick the rows to restore', '', 1); run(async () => { const r = await api('POST', '/trash/restore', { ids }); r.rows.forEach(putRow); closeModal(); render(); toast(`Restored ${r.rows.length} rows`); }); },
  trpurge: el => { const ids = [...UI.tr.sel]; if (!ids.length) return toast('Tick the rows first', '', 1); if (!confirm(`Delete ${ids.length} rows forever? This cannot be undone.`)) return; run(async () => { await api('POST', '/trash/purge', { ids }); UI.tr.sel.clear(); await trashModal(el.dataset.id, true); }, 'Deleted forever'); },
  auditrf: el => { (UI.audit || {})[el.dataset.id] = null; render(); },
  actall: () => { UI.menu = null; render(); api('GET', '/audit').then(r => { UI.auditAll = r.items; modal('Activity log — all businesses', `<div style="max-height:62vh;overflow:auto">${auditList(r.items.slice(0, 800), true)}</div>`, `<button class="btn pri" data-act="close">Close</button>`, { wide: true, nofocus: true }); }).catch(e => toast(e.message, '', 1)); },
  backup: () => { UI.menu = null; render(); modal('Backup & restore', `<div class="stack"><div class="card"><h3 style="margin-top:0">Download a backup</h3><p class="hint">One file with every business, user, sheet, row, colour and setting. Keep it somewhere safe (Google Drive). Do this every week.</p><button class="btn pri" data-act="dobackup">${ic('down')}Download backup</button></div>
     <div class="card"><h3 style="margin-top:0">Backup files on the server</h3><p class="hint">Every file with its name, date, size and what is inside. Select and delete the ones you do not need.</p><button class="btn" data-act="bkfiles">Show backup files</button></div>
     <div class="card"><h3 style="margin-top:0">Restore from a backup</h3><p class="hint"><b style="color:var(--red)">This replaces ALL current data</b> with the backup. Download a fresh backup first.</p><input type="file" id="rsFile" accept=".json" class="inp" style="padding-top:5px"><button class="btn danger" style="margin-top:8px" data-act="dorestore">Restore this backup</button></div></div>`, `<button class="btn" data-act="close">Close</button>`, { nofocus: true }); },
  dobackup: () => run(async () => { const d = await api('GET', '/backup'); await download(`rarevo-crm-backup-${ymd(Date.now())}.json`, JSON.stringify(d)); }, 'Backup downloaded'),
  dorestore: () => { const f = $('#rsFile') && $('#rsFile').files[0]; if (!f) return toast('Choose the backup file', '', 1); if (!confirm('Replace ALL current CRM data with this backup?')) return;
    run(async () => { const data = JSON.parse(await f.text()); const r = await api('POST', '/restore', { data }); closeModal(); await refresh(); toast('Backup restored', `${r.businesses} businesses · ${r.rows} rows`); }); },
  snooze: el => popMenu(el, `<div class="mh small muted">Move follow-up to…</div>` + [['1h', 'In 1 hour'], ['3h', 'In 3 hours'], ['tm', 'Tomorrow 10 am'], ['3d', 'In 3 days'], ['7d', 'Next week']].map(([k, l]) => pi('dosnooze', l, { id: el.dataset.id, v: k })).join('') + '<hr>' + pi('done', '✓ Mark done…', { id: el.dataset.id })),
  dosnooze: el => { closePop(); updateRow(el.dataset.id, { followUp: snoozeAt(el.dataset.v), note: 'Follow-up snoozed' }, true); toast('Follow-up moved', fDT(snoozeAt(el.dataset.v))); },
});


/* ---------------- permissions box (user form) ---------------- */
const SP_N = { businesses: 'Create / edit / pause businesses', users: 'Manage logins (business admins & POCs)', audit: 'See activity log of all businesses', backup: 'Download backups' };
const PP_N = { add: 'Add new rows', delete: 'Delete rows', upload: 'Upload Excel / CSV into sheets they can edit', export: 'Export to CSV / Excel', reports: 'See reports' };
function permBox(u) {
  const sp2 = isFull() ? `<div class="f full pm-super" ${u.role === 'super' ? '' : 'hidden'}><b>RAREVO team permissions</b>
    <label class="sw"><input type="checkbox" id="pmLim" ${u.limited ? 'checked' : ''}>Limited team member (not a full system admin)</label>
    <span class="hint">Limited members can work in the businesses ticked below (none ticked = all), and only do the extra things you allow.</span>
    <div class="row" style="flex-wrap:wrap;gap:4px 14px">${Object.entries(SP_N).map(([k, l]) => `<label class="sw small"><input type="checkbox" class="pmS" value="${k}" ${(u.perms || []).includes && (u.perms || []).includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <div class="small muted" style="margin-top:6px">Businesses</div><div class="row" style="flex-wrap:wrap;gap:4px 14px">${S.businesses.map(b => `<label class="sw small"><input type="checkbox" class="pmB" value="${esc(b.id)}" ${(u.bizIds || []).includes(b.id) ? 'checked' : ''}>${esc(b.name)}</label>`).join('')}</div></div>` : '';
  const pv = (u.perms && !Array.isArray(u.perms)) ? u.perms : {}, on = k => k in pv ? !!pv[k] : ['add', 'export', 'reports'].includes(k);
  const st2 = `<div class="f full pm-staff" ${['staff', 'manager'].includes(u.role) ? '' : 'hidden'}><b>What can this person do?</b><div class="row" style="flex-wrap:wrap;gap:4px 14px">${Object.entries(PP_N).map(([k, l]) => `<label class="sw small"><input type="checkbox" class="pmP" value="${k}" ${on(k) ? 'checked' : ''}>${l}</label>`).join('')}</div><span class="hint">Editing records always follows the sheet access below.</span></div>`;
  return `<div id="pmBox" class="full" style="grid-column:1/-1">${sp2}${st2}</div>`;
}
document.addEventListener('change', e => { if (e.target.id !== 'usRole') return; const r = e.target.value; $$('.pm-super').forEach(x => { x.hidden = r !== 'super'; }); $$('.pm-staff').forEach(x => { x.hidden = r !== 'staff'; }); const a = $('#usAcc'); if (a) a.hidden = r !== 'staff'; });

/* ---------------- automation ---------------- */
const SRC_N = [['any', 'Any source'], ['whatsapp', 'WhatsApp'], ['web', 'Website & forms'], ['meta', 'Meta (Facebook / Instagram)'], ['sheet', 'Excel / sheet upload'], ['manual', 'Added by hand']];
function vAuto(b) {
  UI.rules = UI.rules || {}; if (!UI.rules[b.id]) UI.rules[b.id] = JSON.parse(JSON.stringify(b.rules || []));
  const L = UI.rules[b.id], shs = sheetsOf(b.id), ppl = assignable(b.id), lab = labelsOf(b.id);
  const o = (list, val, blank) => (blank ? `<option value="">${blank}</option>` : '') + list.map(([k, l]) => `<option value="${esc(k)}" ${String(val || '') === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const card = (q, i) => { const a = q.act || {}; return `<div class="card rule ${q.on === false ? 'off' : ''}"><div class="ch"><label class="sw"><input type="checkbox" data-ru="${i}" data-f="on" ${q.on !== false ? 'checked' : ''}></label><input class="inp" style="flex:1;font-weight:600" data-ru="${i}" data-f="name" value="${esc(q.name || '')}" placeholder="Rule name"><button class="btn sm danger" data-act="ruledel" data-v="${i}" data-id="${b.id}">Delete</button></div>
    <div class="rgrid"><div><div class="rh">WHEN</div>
      <select class="sel sm" data-ru="${i}" data-f="trigger">${o([['new', 'A new lead comes in'], ['status', 'Status changes']], q.trigger || 'new')}</select>
      <select class="sel sm" data-ru="${i}" data-f="statusIs">${o(STATUSES.map(x => [x, 'to ' + x]), q.statusIs, 'to any status')}</select>
      <div class="rh">ONLY IF</div>
      <select class="sel sm" data-ru="${i}" data-f="src">${o(SRC_N, q.src || 'any')}</select>
      <select class="sel sm" data-ru="${i}" data-f="inSheet">${o(shs.map(x => [x.id, 'in sheet ' + x.name]), q.inSheet, 'in any sheet')}</select>
      <div class="row" style="gap:4px"><input class="inp sm" style="width:40%" data-ru="${i}" data-f="field" value="${esc(q.field || '')}" placeholder="any field"><span class="small muted">contains</span><input class="inp sm" style="flex:1" data-ru="${i}" data-f="contains" value="${esc(q.contains || '')}" placeholder="e.g. jute bag"></div></div>
     <div><div class="rh">THEN</div>
      <select class="sel sm" data-ru="${i}" data-f="act.sheet">${o(shs.map(x => [x.id, 'Move to ' + x.name]), a.sheet, "Don't move")}</select>
      <select class="sel sm" data-ru="${i}" data-f="act.owner">${o([['round', 'Assign round-robin'], ...ppl.map(u => [u.id, 'Assign to ' + u.name])], a.owner, "Don't change POC")}</select>
      <select class="sel sm" data-ru="${i}" data-f="act.status">${o(STATUSES.map(x => [x, 'Status → ' + x]), a.status, "Don't change status")}</select>
      <select class="sel sm" data-ru="${i}" data-f="act.priority">${o(PRIOS.map(x => [x, 'Priority → ' + x]), a.priority, "Don't change priority")}</select>
      <select class="sel sm" data-ru="${i}" data-f="act.color">${o(colorsOf(b.id).map(c => [c, 'Colour → ' + (lab[c] || c)]), a.color, 'No colour')}</select>
      <div class="row" style="gap:4px"><span class="small muted">Follow-up in</span><input class="inp sm" type="number" min="0" style="width:70px" data-ru="${i}" data-f="act.fuHours" value="${esc(a.fuHours || '')}"><span class="small muted">hours</span></div>
      <input class="inp sm" data-ru="${i}" data-f="act.note" value="${esc(a.note || '')}" placeholder="Add a note (optional)"></div></div></div>`; };
  const log2 = (b.autoLog || []).slice(0, 100);
  return `<div class="ph"><div class="t"><h2>Automation</h2><p>Rules run by themselves when a lead arrives (WhatsApp, website, Meta, upload or by hand) or when its status changes. Each rule runs only once per lead, so nothing gets duplicated.</p></div><button class="btn" data-act="ruleadd" data-id="${b.id}">${ic('plus')}Add rule</button><button class="btn pri" data-act="rulesave" data-id="${b.id}">Save rules</button></div>
   <div class="stack">${L.map(card).join('') || `<div class="card empty">No rules yet. Example: “When a new lead comes from WhatsApp and the message contains <b>jute</b> → move to <b>Bags</b>, assign round-robin, follow-up in 2 hours.”</div>`}
   <div class="card p0"><div class="ch" style="padding:12px 14px 0"><h2>History</h2><span class="small muted">last ${log2.length} runs</span></div><table class="t"><thead><tr><th>When</th><th>Rule</th><th>Lead</th><th>Did</th></tr></thead><tbody>${log2.map(x => `<tr><td class="small nowrap">${esc(fDT(x.at))}</td><td>${esc(x.rule)}</td><td>${S.rows.some(r => r.id === x.rid) ? `<button class="lnk" data-act="open" data-id="${esc(x.rid)}">${esc(x.who || 'open')}</button>` : esc(x.who)}</td><td class="small">${esc(x.did || '—')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No runs yet</td></tr>'}</tbody></table></div></div>`;
}
function rulesKeep(bid) {
  const L = UI.rules[bid];
  $$('[data-ru]').forEach(e => { const q = L[+e.dataset.ru]; if (!q) return; const f = e.dataset.f, val = e.type === 'checkbox' ? e.checked : e.value; if (f.startsWith('act.')) { q.act = q.act || {}; q.act[f.slice(4)] = val; } else q[f] = val; });
}
Object.assign(A, {
  ruleadd: el => { const bid = el.dataset.id; rulesKeep(bid); UI.rules[bid].push({ id: 'r' + Date.now().toString(36), on: true, name: 'New rule', trigger: 'new', src: 'any', act: {} }); render(); },
  ruledel: el => { const bid = el.dataset.id; rulesKeep(bid); UI.rules[bid].splice(+el.dataset.v, 1); render(); },
  rulesave: el => { const bid = el.dataset.id; rulesKeep(bid); run(async () => { const b = await api('PUT', '/businesses/' + bid, { rules: UI.rules[bid] }); putBiz(b); UI.rules[bid] = null; render(); }, 'Rules saved'); },
});


/* ---------------- upload drag & drop ---------------- */
function impPick(f) { if (!UI.imp) return; readFile(f).then(books => { UI.imp.books = books; UI.imp.file = f.name; UI.imp.size = f.size; if (!books.length) toast('No rows found in that file', '', 1); else impDetect(); impModal(); }).catch(err => toast(err.message, '', 1)); }
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('#impDrop'); if (!d) return; e.preventDefault(); d.classList.add('over'); });
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#impDrop'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#impDrop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { impKeep(); impPick(f); } });

/* ---------------- lead dashboard (v10.9 charts) ---------------- */
function dBuckets(range, all) {
  const now = Date.now(), t = sod(now), B = [];
  if (range === 'today') { for (let h = 0; h < 24; h++) B.push({ l: h + ':00', s: t + h * 3600e3, e: t + (h + 1) * 3600e3 }); return B; }
  if (range !== 'all') { const n = +range; for (let i = n - 1; i >= 0; i--) { const s = t - i * DAY; B.push({ l: fDs(s), s, e: s + DAY }); } return B; }
  const first = Math.min(now, ...all.map(r => r.added || now)), d = new Date(first); d.setDate(1); d.setHours(0, 0, 0, 0);
  const end = new Date(now); end.setDate(1); end.setHours(0, 0, 0, 0); const L = [];
  while (d <= end) { const s = d.getTime(); d.setMonth(d.getMonth() + 1); L.push({ l: new Date(s).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }), s, e: d.getTime() }); }
  return L.slice(-24);
}
function areaChart(series, B, unit) {
  const W = 600, H = 200, mx = Math.max(1, ...series.flatMap(s => s.v)), n = Math.max(1, B.length - 1);
  const X = i => i / n * W, Y = x => H - 6 - x / mx * (H - 16);
  const path = v => v.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x).toFixed(1)}`).join('');
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="0" x2="${W}" y1="${Y(mx * f)}" y2="${Y(mx * f)}" class="gl" vector-effect="non-scaling-stroke"/>`).join('');
  const hit = B.map((b, i) => `<rect x="${(X(i) - W / n / 2).toFixed(1)}" y="0" width="${(W / n).toFixed(1)}" height="${H}" class="hit"><title>${esc(b.l)}\n${series.map(s => s.n + ': ' + (unit ? unit(s.v[i]) : num(s.v[i]))).join('\n')}</title></rect>`).join('');
  const step = Math.max(1, Math.ceil(B.length / 7)), ax = B.map((b, i) => i % step === 0 || i === B.length - 1 ? `<span style="left:${(i / n * 100).toFixed(2)}%">${esc(b.l)}</span>` : '').join('');
  return `<div class="ach"><div class="ay"><span>${unit ? unit(mx) : num(mx)}</span><span>${unit ? unit(mx / 2) : num(Math.round(mx / 2))}</span><span>0</span></div><div class="ap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${grid}${series.map((s, k) => `<defs><linearGradient id="ag${k}${s.id || ''}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.c}" stop-opacity=".1"/><stop offset="1" stop-color="${s.c}" stop-opacity=".1"/></linearGradient></defs><path d="${path(s.v)}L${W},${H}L0,${H}Z" fill="url(#ag${k}${s.id || ''})"/><path d="${path(s.v)}" fill="none" stroke="${s.c}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`).join('')}${hit}</svg><div class="ax">${ax}</div></div></div>`;
}
function ring(pc, c, lab) { return `<svg class="ring" viewBox="0 0 42 42"><circle r="15.915" cx="21" cy="21" fill="none" class="trk" stroke-width="4"/><circle r="15.915" cx="21" cy="21" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${pc} ${100 - pc}" stroke-dashoffset="25"/><text x="21" y="23.5" text-anchor="middle">${lab}</text></svg>`; }
function fuCal(b, all) {
  const C = UI.dcal = UI.dcal || 0, now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + C, 1), y = m.getFullYear(), mo = m.getMonth();
  const days = new Date(y, mo + 1, 0).getDate(), lead = (m.getDay() + 6) % 7, map = {};
  all.filter(r => r.followUp && !r.fuDone).forEach(r => { const d = new Date(r.followUp); if (d.getFullYear() === y && d.getMonth() === mo) map[d.getDate()] = (map[d.getDate()] || 0) + 1; });
  const td = C === 0 ? now.getDate() : -1, cells = [...Array(lead)].map(() => '<span></span>').concat([...Array(days)].map((_, i) => { const d = i + 1, n = map[d] || 0, past = C < 0 || (C === 0 && d < td); return `<span class="dd ${d === td ? 'now' : ''} ${n ? (past ? 'od' : 'has') : ''}" ${n ? `title="${n} follow-up${n > 1 ? 's' : ''} due"` : ''}>${d}${n ? `<i>${n}</i>` : ''}</span>`; }));
  return `<div class="ch"><h2>Follow-up calendar</h2><span class="sp"></span><button class="btn xs" data-act="dcal" data-v="-1" aria-label="Previous month">‹</button><b class="small" style="min-width:92px;text-align:center">${esc(m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</b><button class="btn xs" data-act="dcal" data-v="1" aria-label="Next month">›</button></div>
   <div class="dcalg"><b>Mon</b><b>Tue</b><b>Wed</b><b>Thu</b><b>Fri</b><b>Sat</b><b>Sun</b>${cells.join('')}</div>
   <div class="lgd row small" style="gap:12px;margin-top:8px"><span><i class="cdot has"></i>due</span><span><i class="cdot od"></i>overdue</span><span class="sp"></span><button class="lnk" data-go="/b/${b.id}/follow-ups">Open follow-ups</button></div>`;
}
A.dcal = el => { UI.dcal = (UI.dcal || 0) + (+el.dataset.v); render(); };

/* ---------------- sync history & duplicates ---------------- */
function vSyncs(b) {
  const dm = b.dupe || { match: ['phone', 'email', 'ref'], mode: 'update', scope: 'business' }, f = b.waFailed || [], DG = (UI.dups2 || {})[b.id];
  return `<div class="ph"><div class="t"><h2>Sync history &amp; duplicates</h2><p>Every WhatsApp, Meta and live-sheet sync, failed records you can retry, and how repeat contacts are handled.</p></div>${b.rarevo ? `<button class="btn" data-act="wasync" data-id="${b.id}">${ic('sync')}Sync WhatsApp now</button>` : ''}</div>
   <div class="g2"><div class="stack">
    <div class="card"><div class="ch"><h2>Duplicate rules</h2></div>
     <p class="hint" style="margin-top:0">When the same person messages again on WhatsApp or sends another website form:</p>
     <div class="row" style="flex-wrap:wrap;gap:6px 14px"><span class="small muted">Same person if same</span>${[['phone', 'Phone'], ['email', 'Email'], ['ref', 'Source ID']].map(([k2, l]) => `<label class="sw small"><input type="checkbox" class="dpm" value="${k2}" ${dm.match.includes(k2) ? 'checked' : ''}>${l}</label>`).join('')}</div>
     <label class="f" style="margin-top:8px">Then<select class="sel" id="dpMode">${[['update', 'Update the existing record and keep the old message in its history (recommended)'], ['skip', 'Ignore the new one'], ['new', 'Always create a new row']].map(([k2, l]) => `<option value="${k2}" ${dm.mode === k2 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
     <label class="f">Look for the same person in<select class="sel" id="dpScope"><option value="business" ${dm.scope !== 'sheet' ? 'selected' : ''}>All sheets of this business</option><option value="sheet" ${dm.scope === 'sheet' ? 'selected' : ''}>Only the sheet the lead goes into</option></select></label>
     <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn pri sm" data-act="dpsave" data-id="${b.id}">Save rules</button></div></div>
    <div class="card"><div class="ch"><h2>Find &amp; merge duplicates</h2><span class="sp"></span><button class="btn sm" data-act="dpfind" data-id="${b.id}">Find duplicates</button></div>
     ${DG ? (DG.length ? `<div class="list">${DG.slice(0, 60).map((gq, i) => { const rs = gq.ids.map(id => RW(id)).filter(Boolean); return `<div class="li" style="align-items:flex-start"><div class="tx"><b>${esc(gq.by === 'phone' ? 'Phone ' : 'Email ')}${esc(gq.key)}</b><small>${rs.map(r => `${esc(r.name || '(no name)')} · ${esc((SH(r.sheetId) || {}).name || '')} · ${esc(r.status)}`).join('<br>')}</small></div><button class="btn xs pri" data-act="dpmerge" data-id="${b.id}" data-v="${i}" title="Keeps the oldest record and moves notes, history and empty fields into it">Merge ${rs.length}</button></div>`; }).join('')}</div>` : '<div class="empty">No duplicates found 🎉</div>') : '<p class="hint">Checks every sheet of this business for the same phone number or email.</p>'}</div>
   </div><div class="stack">
    ${f.length ? `<div class="card"><div class="ch"><h2 style="color:var(--red)">Failed WhatsApp records (${f.length})</h2><span class="sp"></span><button class="btn sm pri" data-act="waretry" data-id="${b.id}">Retry failed</button></div><table class="t"><tbody>${f.slice(0, 50).map(x => `<tr><td>${esc(x.name || '')}<br><small class="muted">${esc(x.number)}</small></td><td class="small" style="color:var(--red)">${esc(x.err)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="card p0"><div class="ch" style="padding:12px 14px 0"><h2>Sync history</h2><span class="small muted">${b.rarevo && b.rarevo.lastSync ? 'WhatsApp last synced ' + esc(rel(b.rarevo.lastSync)) + ' · auto every 30 min' : ''}</span></div>
     <table class="t"><thead><tr><th>When</th><th>What</th><th>Result</th></tr></thead><tbody>${(b.syncs || []).slice(0, 100).map(x => `<tr><td class="small nowrap">${esc(fDT(x.at))}</td><td>${esc(x.kind)}</td><td class="small" ${x.ok ? '' : 'style="color:var(--red)"'}>${x.ok ? '✓ ' : '✗ '}${esc(x.msg)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No syncs yet</td></tr>'}</tbody></table></div>
   </div></div>`;
}
Object.assign(A, {
  dpsave: el => run(async () => { putBiz(await api('PUT', `/businesses/${el.dataset.id}/dupe`, { match: $$('.dpm').filter(x => x.checked).map(x => x.value), mode: v('dpMode'), scope: v('dpScope') })); render(); }, 'Duplicate rules saved'),
  dpfind: el => run(async () => { const r = await api('GET', `/businesses/${el.dataset.id}/duplicates`); UI.dups2 = UI.dups2 || {}; UI.dups2[el.dataset.id] = r.groups; render(); }),
  dpmerge: el => { const bid = el.dataset.id, gq = UI.dups2[bid][+el.dataset.v], rs = gq.ids.map(id => RW(id)).filter(Boolean).sort((a, c) => (a.added || 0) - (c.added || 0));
    run(async () => { const r = await api('POST', `/businesses/${bid}/merge`, { keep: rs[0].id, ids: rs.map(x => x.id) }); putRow(r.row); S.rows = S.rows.filter(x => !r.removed.includes(x.id)); UI.dups2[bid].splice(+el.dataset.v, 1); render(); }, 'Merged — the extra copies are in Deleted rows for 30 days'); },
  waretry: el => run(async () => { const r = await api('POST', `/businesses/${el.dataset.id}/rarevo/retry`); putBiz(r.business); await refresh(); toast(`${r.added} added · ${r.updated} updated`, r.failed ? r.failed + ' still failing' : 'All fixed'); }),
  wasync: el => run(async () => { await loadContacts(el.dataset.id, true); }),
});
document.addEventListener('change', e => { const d = e.target.dataset; if (d && d.act === 'dashf') { UI.dash[d.v] = e.target.value; render(); } });


/* ---------------- Excel (OneDrive / SharePoint) two-way box ---------------- */
function msBox(sh) {
  const M = sh.ms || {}, st = !M.connected ? '' : M.status === 'error' ? `<span class="pill err">Needs attention</span>` : M.lastAt ? `<span class="pill ok">Synced ${esc(rel(M.lastAt))}</span>` : '<span class="pill warn">Connected</span>';
  return `<div class="lbox" style="grid-column:1/-1"><h3>③ Excel on OneDrive / SharePoint — two-way ${st}</h3>
   ${!M.connected ? `<p class="hint">Sign in with the Microsoft account that owns the Excel file. Rows added or edited in Excel come into the CRM, and the CRM writes <b>Status, Priority, POC, Next follow-up and Notes</b> back into the workbook.</p>${S.msReady ? `<button class="btn sm pri" data-act="msstart" data-id="${sh.id}">Sign in with Microsoft</button>` : `<p class="hint warntxt">Microsoft sign-in isn't set up on this server yet. Add <code>MS_CLIENT_ID</code> and <code>MS_CLIENT_SECRET</code> (see README → Excel sync), then this button appears.</p>`}`
   : `<p class="hint">Signed in as <b>${esc(M.account || 'Microsoft account')}</b>. ${M.file ? `Workbook: <b>${esc(M.file)}</b>` : 'Now paste the workbook link (in Excel: Share → Copy link).'}</p>
     <div class="row" style="gap:6px;flex-wrap:wrap"><input class="inp" id="msL-${sh.id}" style="flex:1;min-width:260px" placeholder="https://…sharepoint.com/… or https://1drv.ms/x/…" value="${esc(M.link || '')}"><button class="btn sm" data-act="mslink" data-id="${sh.id}">Use this workbook</button></div>
     ${M.sheets ? `<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px"><label class="small">Worksheet <select class="sel sm" id="msW-${sh.id}" data-act="msset" data-id="${sh.id}" data-v="ws">${M.sheets.map(n => `<option ${n === M.ws ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
       <label class="small">From Excel <select class="sel sm" data-act="msset" data-id="${sh.id}" data-v="mode">${[['update', 'Update + add, never remove'], ['replace', 'Make CRM exactly like Excel'], ['add', 'Only add new people']].map(([k, l]) => `<option value="${k}" ${((sh.live || {}).mode || 'update') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
       <label class="sw small"><input type="checkbox" data-act="msset" data-id="${sh.id}" data-v="push" ${M.pushBack !== false ? 'checked' : ''}>Write CRM columns back to Excel</label>
       <label class="sw small"><input type="checkbox" data-act="msset" data-id="${sh.id}" data-v="auto" ${M.auto !== false ? 'checked' : ''}>Auto every 30 min</label><span class="sp"></span>
       <button class="btn sm pri" data-act="mssync" data-id="${sh.id}">${ic('sync')}Sync now</button></div>` : ''}
     ${M.msg ? `<p class="small ${M.status === 'error' ? 'errtxt' : 'muted'}">${esc(M.msg)}</p>` : ''}
     <p class="hint">If the same field was changed in both places, the CRM keeps its value unless it was changed in Excel after the last sync. <button class="lnk" data-act="msoff" data-id="${sh.id}">Disconnect Microsoft</button></p>`}</div>`;
}
Object.assign(A, {
  msstart: el => run(async () => { const r = await api('GET', `/sheets/${el.dataset.id}/ms/start?origin=${encodeURIComponent(location.origin)}`); location.href = r.url; }),
  mslink: el => { const link = v('msL-' + el.dataset.id).trim(); if (!link) return toast('Paste the workbook link', '', 1); run(async () => { putSheet(await api('PUT', `/sheets/${el.dataset.id}/ms`, { link })); render(); }, 'Workbook found — pick the worksheet and press Sync now'); },
  mssync: el => { el.disabled = true; el.textContent = 'Syncing…'; run(async () => { const r = await api('POST', `/sheets/${el.dataset.id}/ms/sync`); putSheet(r.sheet); S.rows = S.rows.filter(x => x.sheetId !== r.sheet.id).concat(r.rows); render(); toast('Excel synced', r.sheet.ms && r.sheet.ms.msg || ''); }); },
  msoff: el => run(async () => { putSheet(await api('PUT', `/sheets/${el.dataset.id}/ms`, { disconnect: true })); render(); }, 'Microsoft disconnected'),
});
document.addEventListener('change', e => { const d = e.target.dataset; if (!d || d.act !== 'msset') return; const body = {}; body[d.v] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; run(async () => { putSheet(await api('PUT', `/sheets/${d.id}/ms`, body)); render(); }, 'Saved'); });

/* ===================== v6 (2026-11-29): Super Admin tools, credentials, More Options, dropdown library, column permissions, history ===================== */
const DDCOLS = ['gray', 'blue', 'green', 'yellow', 'red', 'purple', 'teal', 'orange', 'pink'];
const nid = p => p + Math.random().toString(36).slice(2, 9);
const curScope = () => UI.scopes[UI.curScope] || null;
const curSheet = () => { const sc = curScope(); return sc && sc.sid !== 'master' ? SH(sc.sid) : null; };
const curColKey = () => (UI.anchor && UI.dcols[UI.anchor.ci] ? UI.dcols[UI.anchor.ci].k : '');
const colName = (sh, k, bid) => /^[xvc]:/.test(k) ? k.slice(2) : k === 'fuDone' ? 'Follow-up done' : k === 'color' ? 'Row colour' : k === 'added' ? 'Date' : k === 'sheetId' ? 'Sheet' : k.startsWith('m:') ? ((((B(bid || sh.businessId) || {}).masterCols || []).find(c => c.id === k.slice(2)) || {}).name || 'Master column') : k.startsWith('d:') ? ((sh.columns.find(c => c.id === k.slice(2)) || {}).name || 'Column') : ((sh.labels || {})[k] || BLABEL[k] || k);
const histVal = (sh, k, v) => { if (v == null || v === '') return '<span class="muted">(empty)</span>'; if (k === 'owner') return esc(uname(v)); if (k === 'sheetId') return esc((SH(v) || {}).name || v); if (typeof v === 'number' && (['followUp', 'closed', 'added', 'fuDone'].includes(k) || (/^[xc]:/.test(k) && v > 1e11))) return esc(fDT(v)); if (typeof v === 'number' && (k === 'price' || k === 'budget' || /^[vc]:/.test(k))) return money(v, cur(sh.businessId)); if (Array.isArray(v)) return esc(v.join(', ')); return esc(String(v)).slice(0, 300); };
function histHtml(items, showRow) {
  if (!items.length) return '<div class="empty">No changes recorded yet. Every edit from now on is kept here (who, when, old → new).</div>';
  return `<div class="hist">${items.map(h => { const sh = SH(h.sid) || { columns: [], labels: {} }, r = showRow ? RW(h.rid) : null; return `<div><span class="small muted">${esc(fDT(h.at))}<br>${esc(h.by || '')}</span><span><b>${esc(colName(sh, h.k, h.bid))}</b>${r ? ` · <button class="lnk" data-act="open" data-id="${r.id}">${esc(r.name || '(no name)')}</button>` : ''}<br><del>${histVal(sh, h.k, h.o)}</del> → <ins>${histVal(sh, h.k, h.n)}</ins></span></div>`; }).join('')}</div>`;
}
// ---------- signed-in devices (per login) ----------
function devName(ua) {
  ua = String(ua || ''); if (!ua) return 'Unknown device';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /curl|node|python/i.test(ua) ? 'Script' : 'Browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return br + (os ? ' on ' + os : '');
}
const devIcon = ua => /iPhone|Android.*Mobile|Mobile/.test(String(ua || '')) ? '📱' : /iPad|Tablet/.test(String(ua || '')) ? '📲' : '💻';
function devRows(list, uid, current) {
  if (!list.length) return '<div class="muted small" style="padding:6px 0">Not signed in on any device right now.</div>';
  return list.map(d => `<div class="row" style="justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);padding:7px 0">
    <span><b>${devIcon(d.ua)} ${esc(devName(d.ua))}</b>${d.id === current ? ' <span class="pill ok">This device</span>' : ''}${d.by ? ` <span class="pill warn">opened by ${esc(d.by)}</span>` : ''}<br>
    <span class="small muted">IP ${esc(d.ip || '—')} · signed in ${esc(fDT(d.at))} · last active ${esc(fDT(d.seen))}</span></span>
    ${d.id === current ? '' : `<button class="btn xs danger" data-act="devrm" data-uid="${uid}" data-sid="${esc(d.id)}">Remove</button>`}</div>`).join('');
}
async function loadDevs(uid) {
  const box = document.getElementById('devbox'); if (!box) return;
  try {
    const self = uid === S.me.id, r = self ? await api('GET', '/me/sessions') : await api('GET', `/users/${uid}/sessions`);
    const n = r.sessions.length, h = document.getElementById('devcount'); if (h) h.textContent = n;
    box.innerHTML = devRows(r.sessions, uid, self ? r.current : '');
  } catch (e) { box.innerHTML = `<div class="muted small">${esc(e.message)}</div>`; }
}
// system admin / business admin: every login with how many devices it is signed in on
async function devicesPanel() {
  UI.menu = null;
  const r = await run(() => api('GET', '/devices')); if (!r) return;
  const cur = await api('GET', '/me/sessions').then(x => x.current, () => '');
  UI.devs = r; const q = String(UI.devq || '').toLowerCase();
  const list = r.users.filter(x => !q || [x.name, x.username, x.business, ROLE_N[x.role] || x.role].join(' ').toLowerCase().includes(q));
  modal('Logins & devices', `<p class="hint" style="margin-top:0">${num(r.total)} active device session${r.total === 1 ? '' : 's'} across ${num(r.users.filter(x => x.count).length)} login${r.users.filter(x => x.count).length === 1 ? '' : 's'}. Remove a device to sign it out at once — the person must sign in again on that device.</p>
    <input class="inp" id="devQ" placeholder="Search name, login ID, business…" value="${esc(UI.devq || '')}" style="margin-bottom:8px">
    <div style="max-height:60vh;overflow:auto">${list.map(x => `<details style="border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin-bottom:6px"${x.count && list.length < 6 ? ' open' : ''}>
      <summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>${esc(x.name)}</b> <code>${esc(x.username)}</code> <span class="small muted">${esc(ROLE_N[x.role] || x.role)}${x.business ? ' · ' + esc(x.business) : ''}${x.disabled ? ' · blocked' : ''}</span></span>
        <span class="pill ${x.count > 2 ? 'warn' : x.count ? 'ok' : ''}">${x.count} device${x.count === 1 ? '' : 's'}</span></summary>
      <div style="margin-top:4px">${devRows(x.devices, x.uid, x.uid === S.me.id ? cur : '')}</div>
      <div class="row" style="gap:6px;margin:6px 0 2px"><button class="btn xs" data-act="ucred" data-id="${x.uid}">Login details</button>${x.count && x.uid !== S.me.id ? `<button class="btn xs danger" data-act="devall" data-uid="${x.uid}">Remove all devices</button>` : ''}</div>
    </details>`).join('') || '<div class="empty">No logins match.</div>'}</div>`,
    `<button class="btn" data-act="devices">Refresh</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button>`, { nofocus: true });
  const inp = document.getElementById('devQ'); if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { UI.devq = inp.value; devicesPanel(); } });
}
// ---------- login / credentials panel (Super Admin + business admin) ----------
// main category → business type picker; shows what the template adds
function catPicker(pre, main, sub) {
  const cats = (S && S.bizCats) || [], c = cats.find(x => x.k === main);
  return `<label class="f">Main category<select class="sel" id="${pre}M" data-cp="1" data-pre="${pre}"><option value="">— choose —</option>${cats.map(x => `<option value="${x.k}" ${x.k === main ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>
   <label class="f">Business type<select class="sel" id="${pre}T" ${c ? '' : 'disabled'}>${c ? c.subs.map(x => `<option ${x === sub ? 'selected' : ''}>${esc(x)}</option>`).join('') + `<option value="__other" ${sub && !c.subs.includes(sub) ? 'selected' : ''}>Other…</option>` : '<option>Choose a main category first</option>'}</select></label>
   <div class="full small" id="${pre}P">${c ? catPreview(c) : '<span class="muted">The category adds ready-made master sheet columns, lead sources and a Hot / Warm / Cold lead temperature.</span>'}</div>`;
}
function catPreview(c) {
  const ty = { text: 'Text', number: 'Number', price: '₹', date: 'Date', select: 'Dropdown' };
  if (c.same) return `<div class="muted">Keeps the current default master sheet, reports and layout — nothing extra is added. Lead temperature (Hot / Warm / Cold) and lead sources: ${esc([...((S && S.baseSources) || []), ...c.src].join(', '))}.</div>`;
  return `<div class="muted" style="margin-bottom:4px">Master sheet columns added:</div><div class="row" style="gap:4px;flex-wrap:wrap">${c.cols.map(([n, t]) => `<span class="pill">${esc(n)} <span class="muted">· ${ty[t] || t}</span></span>`).join('')}<span class="pill"><span class="chip2 tmp-hot" style="padding:0 5px">Hot</span><span class="chip2 tmp-warm" style="padding:0 5px">Warm</span><span class="chip2 tmp-cold" style="padding:0 5px">Cold</span> lead temperature</span></div>
   <div class="muted" style="margin:6px 0 4px">Lead sources: ${esc([...((S && S.baseSources) || []).slice(0, 6), ...c.src].join(', '))}…</div>`;
}
const catVal = pre => { const m = v(pre + 'M'); let t = v(pre + 'T'); if (t === '__other') t = (prompt('Business type') || '').trim(); return { main: m, sub: m ? t : '' }; };
document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.cp !== "1") return; const pre = t.dataset.pre, c = catOf(t.value), ts = document.getElementById(pre + 'T'), pv = document.getElementById(pre + 'P');
  if (ts) { ts.disabled = !c; ts.innerHTML = c ? c.subs.map(x => `<option>${esc(x)}</option>`).join('') + '<option value="__other">Other…</option>' : '<option>Choose a main category first</option>'; }
  if (pv) pv.innerHTML = c ? catPreview(c) : ''; });
function credPanel(uid) {
  const u = U(uid); if (!u) return toast('User not found', '', 1);
  const b = B(u.businessId), state = u.disabled ? ['err', 'Blocked'] : u.mustChange ? ['warn', 'Must set a new password'] : ['ok', 'Active'];
  const line = (l, x, copy) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0"><span class="muted small">${l}</span><span class="row" style="gap:6px">${x}${copy ? `<button class="btn xs" data-act="copyv" data-v="${esc(copy)}">Copy</button>` : ''}</span></div>`;
  modal('Login — ' + u.name, `<div class="stack" style="gap:0">
    ${line('Login ID', `<code>${esc(u.username)}</code>`, u.username)}
    ${line('Role', esc(ROLE_N[u.role] || u.role))}${b ? line('Business', esc(b.name) + ` <code>${esc(b.slug)}</code>`) : ''}
    ${b ? line('Login page', `<span class="small">${esc(gateLink(b))}</span>`, gateLink(b)) : ''}
    ${line('Status', `<span class="pill ${state[0]}">${state[1]}</span>`)}
    ${line('Last sign-in', u.lastLogin ? esc(fDT(u.lastLogin)) : 'never')}${line('Password last changed', u.pwAt ? esc(fDT(u.pwAt)) : '—')}
   </div>
   <h3 style="margin:12px 0 4px">Signed-in devices (<span id="devcount">…</span>)</h3><div id="devbox" class="small" style="max-height:220px;overflow:auto"><span class="muted">Loading…</span></div>
   ${(u.logins || []).length ? `<h3 style="margin:12px 0 4px">Recent sign-ins</h3><div class="small" style="max-height:120px;overflow:auto">${u.logins.map(l => `<div class="row" style="justify-content:space-between;padding:3px 0"><span>${esc(fDT(l.at))}</span><span class="muted">${esc(l.ip || '')} · ${esc(String(l.ua || '').replace(/\(.*?\)/g, '').slice(0, 40))}</span></div>`).join('')}</div>` : ''}
   <p class="hint" style="margin-top:12px">Passwords are stored only as secure hashes — nobody (not even RAREVO) can see a password. “Generate temporary password” shows a new one once; the person must change it after signing in.</p>`,
   `${u.id !== S.me.id ? `<button class="btn" data-act="credreset" data-id="${u.id}">${ic('lock')}Generate temporary password</button><button class="btn" data-act="credforce" data-id="${u.id}" ${u.mustChange ? 'disabled' : ''}>Force change on next login</button>` : ''}<button class="btn" data-act="credrevoke" data-id="${u.id}">Sign out everywhere</button>${u.id !== S.me.id ? `<button class="btn ${u.disabled ? '' : 'danger'}" data-act="credblock" data-id="${u.id}" data-v="${u.disabled ? '' : '1'}">${u.disabled ? 'Unblock login' : 'Block login'}</button>` : ''}<span class="sp"></span>${isFull() && u.role !== 'super' && !u.disabled ? `<button class="btn" data-act="viewas" data-id="${u.id}">${ic('eye')}Open as</button>` : ''}<button class="btn pri" data-act="close">Done</button>`, { nofocus: true });
  loadDevs(u.id);
}
function closeDrawer() { const d = $('.drawer'); if (d) d.remove(); UI.drawer = null; }
// ---------- More Options: every advanced tool in one searchable panel ----------
function moreItems() {
  const sc = curScope(), sh = curSheet(), bid = sc ? sc.bid : R.bid, own = bid ? canManage(bid) : isSuper(), wk = bid ? canWork(bid) : isSuper(), g = UI.curScope || '';
  const k = curColKey(), cell = !!UI.anchor, kOk = sh && k && !['color', 'act'].includes(k), ed = !isViewer();
  const it = (label, act, data, on, extra) => ({ label, act, data: data || {}, on: on !== false, ...(extra || {}) });
  return [
    ['Sheet', [it('New sheet', 'newsheet', { id: bid }, wk), it('Duplicate this sheet', 'dupsheet', { id: sh && sh.id }, wk && !!sh), it('Rename / change category', 'editsheet', { id: sh && sh.id }, wk && !!sh), it('Upload Excel / CSV', 'import', { id: bid, v: sh ? sh.id : '' }, wk || pperm('upload')), it('Undo last upload', 'undoimport', { id: sh && sh.id }, wk && !!(sh && sh.undo)), it('Remove junk rows (titles, totals)', 'junk', { id: sh && sh.id }, wk && !!sh), it('Delete sheet', 'delsheet', { id: sh && sh.id }, own && !!sh, { danger: 1 })]],
    ['Rows & columns', [it('Add row', 'addrow', { id: sh && sh.id }, ed && !!sh && pperm('add') && sheetPerm(sh) === 'edit'), it('Insert rows / columns…', 'insmenu', {}, ed && !!sc), it('Add column', 'quickcol', { id: sh && sh.id }, wk && !!sh), it('Columns & headers (rename, hide, order)…', 'cols', { id: sh && sh.id }, wk && !!sh), it('Move selected column left', 'colmove', { v: k, d: -1 }, wk && kOk), it('Move selected column right', 'colmove', { v: k, d: 1 }, wk && kOk), it('Hide selected column', 'hidecol', { id: sh && sh.id, v: k }, wk && kOk && !k.startsWith('d:') && k !== 'name'), it('Freeze up to this column', 'frzto', { v: k }, !!k), it(frzN() ? 'Unfreeze columns' : (UI.frz ? 'Unfreeze' : 'Freeze') + ' name column', frzN() ? 'frzoff' : 'frz', {}), it('Lock / unlock columns…', 'colperm', { id: sh && sh.id, v: k }, own && !!sh)]],
    ['Formatting', [it('Bold', 'fmtb', {}, ed && cell, { kb: 'Ctrl+B' }), it('Italic', 'fmti', {}, ed && cell, { kb: 'Ctrl+I' }), it('Underline', 'fmtu', {}, ed && cell, { kb: 'Ctrl+U' }), it('Align left / centre / right', 'fmta', {}, ed && cell), it('Text colour…', 'fmtc', {}, ed && cell), it('Row fill colour…', 'fmtfill', {}, ed && cell), it('Clear formatting of selected cells', 'fmtclear', {}, ed && cell), it('Clear all formatting (whole sheet)', 'fmtclearall', {}, ed), it('Wrap text ' + (UI.wrap ? '(on)' : '(off)'), 'wrap', {}), it('Row colours by status…', 'stcolors', { id: bid }, own && !!bid), it('Colour labels (Hot, VIP …)…', 'editcolors', { id: bid }, own && !!bid)]],
    ['Dropdowns', [it('Dropdown library…', 'ddlib', { id: bid }, wk && !!bid), it('Use a library dropdown on the selected column…', 'applydd', { id: sh && sh.id, v: k }, wk && kOk && k.startsWith('d:')), it('Edit this column\'s options…', 'cols', { id: sh && sh.id }, wk && !!sh)]],
    ['Data', [it('Sort selected column A → Z', 'sortc', { g, v: k, d: 1 }, !!kOk || (!!sc && !!k)), it('Sort selected column Z → A', 'sortc', { g, v: k, d: -1 }, !!k), it('Sheet order (as uploaded)', 'sortpos', { g }, !!sh), it('Find & replace…', 'findrep', {}, ed && !!sc), it('Find duplicates & merge…', 'gotab', { v: 'syncs' }, own), it('Select all cells', 'selallcells', {}, !!sc)]],
    ['Permissions', [it('Column permissions (who sees / edits each column)…', 'colperm', { id: sh && sh.id, v: k }, own && !!sh), it('Sheet access (who can open this sheet)…', 'access', { id: sh && sh.id }, own && !!sh), it('Master sheet access…', 'maccess', { id: bid }, own && !!bid), it('Team members & roles', 'gotab', { v: 'team' }, own)]],
    ['Automation', [it('Automation rules (assign, status, follow-up)', 'gotab', { v: 'auto' }, own), it('Follow-ups', 'gotab', { v: 'follow-ups' })]],
    ['History', [it('Cell history (selected cell)…', 'cellhist', {}, cell), it('Record history (whole row)…', 'rowhist', {}, cell), it('Column history…', 'colhist', { id: sh && sh.id, v: k }, wk && kOk), it('Sheet history (every cell change)…', 'shhist', { id: sh && sh.id }, wk && !!sh), it('Activity log', 'gotab', { v: 'activity' }, own), it('Deleted rows (restore)…', 'trash', { id: bid }, own && !!bid), it('Deleted columns (restore)…', 'bin', { id: sh && sh.id }, wk && !!sh)]],
    ['Export', [it('Export to Excel (CSV)', 'export', { g }, !!sc && pperm('export')), it('Export selected rows', 'exportsel', { g }, !!sc && pperm('export') && UI.sel.size > 0), it('Print', 'print', {})]],
    ['Tools', [it((UI.fs ? 'Exit full screen' : 'Full screen'), 'fs', {}, true, { kb: 'Esc' }), it('Undo', 'ctxundo', {}, ed, { kb: 'Ctrl+Z' }), it('Redo', 'ctxredo', {}, ed, { kb: 'Ctrl+Y' }), it('Keyboard shortcuts', 'kbd', {}), it('Restore default layout (widths, sort, hidden)', 'resetlayout', { g }, !!sc)]],
  ];
}
/* who else is on this sheet now — avatars at the top (Google-Sheets style) */
const roleL = r => ({ super: 'System admin', owner: 'Business admin', admin: 'Business admin', manager: 'Manager', staff: 'Team member', viewer: 'Viewer' }[r] || r);
function presHtml(sc) {
  const me = S.me, here = (UI.pres || []), at = sc ? (sc.bid + ':' + sc.sid) : '';
  if (at && UI.presAt !== at) { UI.presAt = at; setTimeout(presTick, 300); }
  const same = here.filter(p => p.where === at), other = here.filter(p => p.where !== at);
  const boss = R.bid && canWork(R.bid), many = here.length > 4;
  const av = (p, cls) => `<span class="pav ${cls}">${esc(String(p.name || '?').slice(0, 1).toUpperCase())}</span>`;
  const one = (p, cls) => { const w = presWhere(p), tip = `${p.name} · ${roleL(p.role)}\n${w}${boss ? '\nClick to go there' : ''}`; return boss ? `<button class="pch ${cls}" data-act="presgo" data-id="${esc(p.id)}" title="${esc(tip)}" aria-label="${esc(tip)}">${av(p, cls)}${many ? '' : `<span class="tx"><b>${esc(p.name)}</b><small>${esc(presShort(p))}</small></span>`}</button>` : `<span class="pch flat" title="${esc(tip)}">${av(p, cls)}</span>`; };
  return `<span class="small muted">Active now</span><span title="${esc(me.name)} (you)">${av(me, 'me')}</span>${same.map(p => one(p, 'on')).join('')}${other.map(p => one(p, 'off')).join('')}${here.length ? '' : '<span class="small muted">only you</span>'}`;
}
// where somebody is: sheet, lead and column
const presCol = (r, k) => { const sh = SH(r.sheetId) || { columns: [] }; return ({ name: 'Name', phone: 'Phone', email: 'Email', status: 'Status', priority: 'Priority', owner: 'POC', source: 'Source', followUp: 'Next follow-up', notes: 'Notes', added: 'Date' })[k] || (k && !['rep', 'act', 'sheet', 'edited', 'asg'].includes(k) ? colName(sh, k, r.businessId) : ''); };
const presPlace = p => { const t = String(p.where || '').split(':')[1] || ''; return t === 'master' ? 'Master sheet' : (SH(t) || {}).name || ({ overview: 'Overview', today: 'My day', 'follow-ups': 'Follow-ups', appointments: 'Appointments', clients: 'Clients', commissions: 'Commissions', whatsapp: 'WhatsApp', reports: 'Reports', performance: 'POC performance' })[t] || 'another page'; };
const presWhere = p => { const c = p.cell, r = c && RW(c.rid); if (r) return `${presPlace(p)} · ${r.name || rowPhone(r) || 'a lead'}${presCol(r, c.k) ? ' · ' + presCol(r, c.k) : ''}${c.ed ? ' · typing now' : ''}`; const l = p.last, q = l && RW(l.rid); return presPlace(p) + (q ? ` · last change ${rel(l.at)}: ${q.name || rowPhone(q) || 'a lead'}` : ''); };
const presShort = p => { const r = p.cell && RW(p.cell.rid); return r ? `${p.cell.ed ? 'typing · ' : ''}${presPlace(p)} · ${r.name || rowPhone(r) || 'a lead'}` : presPlace(p); };
// go to the sheet, row and cell where this person is; without a selected cell: to the lead changed last
A.presgo = async el => {
  const id = el.dataset.id; await presTick(); const p = (UI.pres || []).find(x => x.id === id); if (!p) return toast('This person has just left', '', 1);
  const [bid, t] = String(p.where).split(':'), sheetLike = t === 'master' || SH(t), at = p.cell && RW(p.cell.rid) ? p.cell : p.last && RW(p.last.rid) ? p.last : null, r = at && RW(at.rid);
  if (!r) { go(`/b/${bid}/${SH(t) ? 'sheets/' + t : t || 'overview'}`); return toast(p.name + ' is on ' + presPlace(p), 'No row is selected there yet'); }
  const live = at === p.cell, sid = sheetLike && live && (t === 'master' ? inMasterSh(SH(r.sheetId)) : t === r.sheetId) ? t : r.sheetId, sc = { bid, sid, cat: '' }, g = gs(sk(sc)); if (UI.cat) UI.cat[bid] = '';
  if (!gfilter(sc).some(x => x.id === r.id)) { Object.keys(g).forEach(x => { if (['q', 'st', 'pr', 'src', 'sg', 'ow', 'col', 'dr', 'df', 'dt', 'shf', 'vw'].includes(x) || x.startsWith('cf:')) g[x] = ''; else if (x.startsWith('xf:')) delete g[x]; }); g.merge = false; }
  let k = at.k; if (sid !== 'master' && !['status', 'priority', 'owner', 'source', 'followUp'].includes(k)) { const m = ((SH(sid) || {}).master || {}).map || {}, f = Object.keys(m).find(c => m[c] === k); if (f) k = 'd:' + f; }
  jumpTo(sid === 'master' ? `/b/${bid}/master` : `/b/${bid}/sheets/${sid}`, r.id, k); toast(live ? `${p.name} is here${at.ed ? ', typing now' : ''}` : `${p.name} changed this ${rel(at.at)}`, `${sid === 'master' ? 'Master sheet' : (SH(sid) || {}).name} · ${r.name || rowPhone(r) || 'lead'}${presCol(r, k) ? ' · ' + presCol(r, k) : ''}`); setTimeout(presPaint, 700);
};
// the cells other people are in get a coloured frame with the name
const PRC = ['#7C3AED', '#0D9488', '#EA580C', '#DB2777', '#2563EB', '#65A30D'], presHue = id => PRC[[...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % PRC.length];
function presPaint() {
  const want = new Map(); (UI.pres || []).forEach(p => { const c = p.cell; if (!c) return; const tr = document.querySelector(`.gs tr[data-rid="${CSS.escape(c.rid)}"]`); if (!tr) return; const r = RW(c.rid), m = (((SH(r && r.sheetId) || {}).master || {}).map) || {}, ks = [c.k, c.k.startsWith('d:') ? m[c.k.slice(2)] : 'd:' + Object.keys(m).find(x => m[x] === c.k)]; const td = [...tr.cells].find(x => x.dataset.k && ks.includes(x.dataset.k)); if (td) want.set(td, p); });
  $$('.gs td.pcell').forEach(td => { if (!want.has(td)) { td.classList.remove('pcell'); td.querySelectorAll('.pnm').forEach(x => x.remove()); } });
  want.forEach((p, td) => { const n = p.name + (p.cell.ed ? ' · typing' : ''), old = td.querySelector('.pnm'); if (td.classList.contains('editing')) return; td.classList.add('pcell'); td.style.setProperty('--pc', presHue(p.id)); if (old) { if (old.textContent !== n) old.textContent = n; } else td.insertAdjacentHTML('beforeend', `<span class="pnm">${esc(n)}</span>`); });
}
setInterval(() => { if (!document.hidden && ((UI.pres || []).some(p => p.cell) || document.querySelector('.gs td.pcell'))) presPaint(); }, 1000);
const presCell = () => { const a = UI.anchor, rid = a && $('.gs') && UI.vrows && UI.vrows[a.ri], c = a && UI.dcols && UI.dcols[a.ci]; return rid && c ? { rid, k: c.k, ed: !!(UI.editing || $('#teV')) } : null; };
// tell the others soon after moving to another cell, or starting / finishing typing
let presLast = ''; setInterval(() => { if (!S || !S.me || document.hidden) return; const c = presCell(), k = c ? c.rid + c.k + c.ed : ''; if (k !== presLast) { presLast = k; presTick(); } }, 1500);
async function presTick() {
  if (!S || !S.me || document.hidden) return; const sc = UI.scopes && UI.scopes[UI.curScope]; let where = sc ? sc.bid + ':' + sc.sid : (R.bid ? R.bid + ':' + (R.tab || '') : '');
  if (!where) where = 'x:' + (R.page || ''); try { const pc = presCell(), r = await api('GET', '/presence?where=' + encodeURIComponent(where) + (pc ? `&rid=${encodeURIComponent(pc.rid)}&k=${encodeURIComponent(pc.k)}${pc.ed ? '&ed=1' : ''}` : '') + (S.viewingAs ? '&as=1' : '')); UI.pres = r.here || []; presPaint(); const el = $('#presBar'); if (el) el.innerHTML = presHtml(sc);
    // someone changed data since our last load → pull once (only on live pages, and never while you are editing)
    const others = UI.rev != null && r.rev - UI.rev > (UI.myW || 0); UI.myW = 0; if (UI.rev == null) UI.rev = r.rev; else if (others || UI.stale) { UI.rev = r.rev; UI.stale = false; if (UI.fin) Object.keys(UI.fin).forEach(k => { UI.fin[k].at = 0; }); dataSync(); } else UI.rev = r.rev; } catch (e) {}
}
setInterval(presTick, 40000); setInterval(() => { if ((UI.pres || []).length && R.bid && canWork(R.bid)) presTick(); }, 8000);   // admins see others move while somebody is active
 setTimeout(presTick, 1500); window.addEventListener('hashchange', () => setTimeout(presTick, 900)); document.addEventListener('visibilitychange', () => { if (!document.hidden) presTick(); });
/* progress box with % ring, bar and Cancel — used by imports and bulk deletes */
function progOpen(title, sub) { progClose(); UI.prog = { cancel: false, title }; const d = document.createElement('div'); d.id = 'progBox'; d.className = 'progbox';
  d.innerHTML = `<div class="progcard" role="dialog" aria-live="polite"><svg viewBox="0 0 42 42" class="progring"><circle cx="21" cy="21" r="17" class="t"/><circle cx="21" cy="21" r="17" class="v" id="progV" stroke-dasharray="0 107"/></svg><div class="progpc" id="progPc">0%</div>
   <b>${esc(title)}</b><div class="small muted" id="progSub">${esc(sub || 'Starting…')}</div><div class="progbar"><i id="progBar"></i></div><button class="btn sm" id="progCancel">Cancel</button></div>`;
  document.body.appendChild(d); $('#progCancel').onclick = () => { UI.prog.cancel = true; $('#progCancel').disabled = true; $('#progCancel').textContent = 'Cancelling…'; $('#progSub').textContent = 'Stopping after the current step…'; }; }
function progSet(done, total, sub) { const pc = total ? Math.min(100, Math.round(done / total * 100)) : 0, v = $('#progV'), b = $('#progBar'), t = $('#progPc'), sb = $('#progSub'); if (v) v.setAttribute('stroke-dasharray', `${(pc * 1.068).toFixed(1)} 107`); if (b) b.style.width = pc + '%'; if (t) t.textContent = pc + '%'; if (sb && sub) sb.textContent = sub; }
function progClose() { const d = $('#progBox'); if (d) d.remove(); }
const progCancelled = () => !!(UI.prog && UI.prog.cancel);
// who created a sheet: saved on new sheets; for older ones, whoever wrote the first record's history
function sheetBy(sh) { if (sh.createdBy || sh.createdByName) { const u = S.users.find(x => x.id === sh.createdBy); return { id: sh.createdBy, name: u ? u.name : sh.createdByName }; }
  const r = S.rows.find(x => x.sheetId === sh.id && x.log && x.log.length); const l = r && r.log[r.log.length - 1]; if (!l) return null; const u = S.users.find(x => x.name === l.by); return { id: u ? u.id : '', name: l.by }; }
const isActive = id => !!id && ((S.me && S.me.id === id) || (UI.pres || []).some(p => p.id === id));
const RIBBON = [['Sheet', 'sheet'], ['Rows & columns', 'plus'], ['Formatting', 'fill'], ['Dropdowns', 'link'], ['Data', 'chart'], ['Permissions', 'lock'], ['Automation', 'sync'], ['History', 'cal'], ['Export', 'down'], ['Tools', 'gear']];
A.rbn = el => { const name = RIBBON[+el.dataset.v][0], grp = moreItems().find(([g]) => g === name), L = grp ? grp[1] : [];
  popMenu(el, `<div class="mh small muted">${esc(name)}</div>` + (L.map(x => `<button class="mi ${x.danger ? 'danger' : ''}" data-act="mo" data-a="${x.act}" ${Object.entries(x.data).filter(([, v]) => v != null).map(([a, v]) => `data-${a}="${esc(v)}"`).join(' ')} ${x.on && !(roNow() && !roOk(x.act)) ? '' : 'disabled title="' + (roNow() ? 'View only — you cannot change the master sheet' : 'Not available here or not allowed for your role') + '"'}>${esc(x.label)}</button>`).join('') || '<div class="small muted" style="padding:8px 12px">Nothing here</div>')); };
function drawMore() {
  const q = (UI.drawer && UI.drawer.q || '').toLowerCase().trim();
  const body = moreItems().map(([grp, list]) => { const L = list.filter(x => !q || (grp + ' ' + x.label).toLowerCase().includes(q)); if (!L.length) return ''; return `<div class="dg">${esc(grp)}</div>` + L.map(x => `<button class="mi ${x.danger ? 'danger' : ''}" data-act="mo" data-a="${x.act}" ${Object.entries(x.data).filter(([, v]) => v != null).map(([a, v]) => `data-${a}="${esc(v)}"`).join(' ')} ${x.on && !(roNow() && !roOk(x.act)) ? '' : 'disabled title="' + (roNow() ? 'View only — you cannot change the master sheet' : 'Not available here or not allowed for your role') + '"'}>${esc(x.label)}${x.kb ? `<span class="kb">${x.kb}</span>` : ''}</button>`).join(''); }).join('') || '<div class="empty">Nothing matches</div>';
  const d = $('.drawer .db'); if (d) d.innerHTML = body;
}
function openMore() {
  closeDrawer(); UI.drawer = { q: '' };
  const d = document.createElement('div'); d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'More options');
  d.innerHTML = `<header><b>More options</b><button class="btn icon ghost sm" data-act="moclose" aria-label="Close">✕</button></header><div class="ds"><input class="inp" id="moQ" type="search" placeholder="Search options… (e.g. dropdown, history, lock)" autocomplete="off"></div><div class="db"></div>`;
  document.body.append(d); drawMore(); setTimeout(() => { const i = $('#moQ'); if (i) i.focus(); }, 0);
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'moQ' && UI.drawer) { UI.drawer.q = e.target.value; drawMore(); } });
document.addEventListener('mousedown', e => { if (UI.drawer && !e.target.closest('.drawer') && !e.target.closest('[data-act="moreopts"]') && !e.target.closest('#modal') && !e.target.closest('.pop')) closeDrawer(); }, true);
// ---------- dropdown library ----------
const STARTER_DD = () => [
  { name: 'Lead status', options: ['New', 'Contacted', 'Meeting set', 'Converted', 'Rejected'], colors: ['blue', 'gray', 'purple', 'green', 'red'] },
  { name: 'Priority', options: ['Low', 'Medium', 'High', 'Urgent'], colors: ['gray', 'yellow', 'orange', 'red'] },
  { name: 'Lead interests', multi: true, options: ['Website', 'SEO', 'Marketing', 'Social media', 'Automation'], colors: ['blue', 'green', 'orange', 'pink', 'purple'] },
  { name: 'Lead source', options: ['WhatsApp', 'Excel', 'Website', 'Meta', 'Manual'], colors: ['green', 'teal', 'purple', 'blue', 'gray'] },
  { name: 'POC', options: ['Business admin', 'Manager', 'Team member'], colors: ['red', 'blue', 'gray'] },
].map(d => ({ id: nid('dd'), name: d.name, desc: '', multi: !!d.multi, required: false, custom: false, search: true, def: '', options: d.options.map((l, i) => ({ id: nid('o'), label: l, color: d.colors[i] || 'gray', off: false })) }));
function ddLibModal(bid) {
  const b = B(bid), L = b.dropdowns || [], used = id => S.sheets.filter(s => s.businessId === bid).reduce((n, s) => n + s.columns.filter(c => c.dd === id).length, 0);
  UI.ddBid = bid;
  modal('Dropdown library — ' + b.name, `<p class="hint" style="margin-top:0">Create a dropdown once and reuse it on any column of any sheet. Renaming an option updates every cell that uses it.</p>
   <div class="ddlist">${L.map(d => `<div class="dditem"><div class="row" style="gap:3px;flex-wrap:nowrap">${d.options.slice(0, 6).map(o => `<span class="ddsw dd-${o.color}" title="${esc(o.label)}"></span>`).join('')}</div><div class="tx"><b>${esc(d.name)}</b><small>${d.multi ? 'Multi-select' : 'Single select'} · ${d.options.length} options · used in ${used(d.id)} column${used(d.id) === 1 ? '' : 's'}${d.required ? ' · required' : ''}</small></div><button class="btn sm" data-act="ddedit" data-id="${d.id}">Edit</button><button class="btn sm danger" data-act="dddel" data-id="${d.id}" aria-label="Delete">✕</button></div>`).join('') || '<div class="empty">No dropdowns yet.</div>'}</div>`,
   `${!L.length ? `<button class="btn" data-act="ddstarter">Add starter dropdowns</button>` : ''}<span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="ddedit" data-id="">${ic('plus')}New dropdown</button>`);
}
function ddEditor(id) {
  const b = B(UI.ddBid), d0 = (b.dropdowns || []).find(x => x.id === id);
  UI.dd = d0 ? JSON.parse(JSON.stringify(d0)) : { id: nid('dd'), name: '', desc: '', multi: false, required: false, custom: false, search: true, def: '', options: [{ id: nid('o'), label: '', color: 'blue', off: false }] };
  modal(d0 ? 'Edit dropdown' : 'New dropdown', `<div class="form"><label class="f">Name<input class="inp" id="ddN" value="${esc(UI.dd.name)}" placeholder="e.g. Lead interests"></label><label class="f">Selection<select class="sel" id="ddM"><option value="0" ${UI.dd.multi ? '' : 'selected'}>Single select (one option per cell)</option><option value="1" ${UI.dd.multi ? 'selected' : ''}>Multi-select (several per cell)</option></select></label>
    <label class="f full">Description<input class="inp" id="ddD" value="${esc(UI.dd.desc)}" placeholder="Optional — what this list is for"></label></div>
    <div class="row" style="margin:8px 0;gap:14px"><label class="sw small"><input type="checkbox" id="ddR" ${UI.dd.required ? 'checked' : ''}>Required</label><label class="sw small"><input type="checkbox" id="ddC" ${UI.dd.custom ? 'checked' : ''}>Allow custom options</label><label class="sw small"><input type="checkbox" id="ddS" ${UI.dd.search !== false ? 'checked' : ''}>Searchable</label></div>
    <div class="row" style="justify-content:space-between"><b class="small">Options</b><input class="inp sm" id="ddQ" type="search" placeholder="Search options" style="width:160px"></div>
    <div id="ddOpts" style="margin-top:6px"></div><button class="btn sm" data-act="ddadd" style="margin-top:6px">${ic('plus')}Add option</button>
    <p class="hint" style="margin-top:8px">Drag ⠿ to reorder. ◎ sets the default. ⊘ disables an option (kept on old cells, hidden from new choices).</p>`,
    `<button class="btn" data-act="ddlib" data-id="${esc(UI.ddBid)}">Back</button><span class="sp"></span><button class="btn pri" data-act="ddsave">Save dropdown</button>`, { nofocus: true });
  ddDraw(); const n = $('#ddN'); if (n) n.focus();
}
function ddKeep() { if (!UI.dd) return; $$('[data-ddl]').forEach(i => { const o = UI.dd.options[+i.dataset.ddl]; if (o) o.label = i.value; }); $$('[data-ddc]').forEach(i => { const o = UI.dd.options[+i.dataset.ddc]; if (o) o.color = i.value; }); const g = id => $('#' + id); if (g('ddN')) { UI.dd.name = g('ddN').value; UI.dd.desc = g('ddD').value; UI.dd.multi = g('ddM').value === '1'; UI.dd.required = g('ddR').checked; UI.dd.custom = g('ddC').checked; UI.dd.search = g('ddS').checked; } }
function ddDraw() {
  const box = $('#ddOpts'); if (!box) return; const q = (($('#ddQ') || {}).value || '').toLowerCase();
  box.innerHTML = UI.dd.options.map((o, i) => (q && !o.label.toLowerCase().includes(q)) ? '' : `<div class="ddrow ${o.off ? 'off' : ''}" draggable="true" data-ddi="${i}"><span class="grip" title="Drag to reorder">⠿</span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="ddsw dd-${o.color}"></span><input class="inp sm" style="flex:1" data-ddl="${i}" value="${esc(o.label)}" placeholder="Option ${i + 1}"></span><select class="sel sm" data-ddc="${i}">${DDCOLS.map(c => `<option value="${c}" ${o.color === c ? 'selected' : ''}>${cap(c)}</option>`).join('')}</select><button class="btn sm icon ${UI.dd.def === o.id ? 'dark' : ''}" data-act="dddef" data-v="${i}" title="Default option">◎</button><button class="btn sm icon" data-act="ddoff" data-v="${i}" title="${o.off ? 'Restore' : 'Disable'}">${o.off ? '↺' : '⊘'}</button><button class="btn sm icon danger" data-act="ddrm" data-v="${i}" title="Delete option">✕</button></div>`).join('');
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'ddQ') { ddKeep(); ddDraw(); } });
document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.ddc != null) { ddKeep(); ddDraw(); } });
let DDDRAG = null;
document.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('.ddrow'); if (!r) return; DDDRAG = +r.dataset.ddi; r.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'dd'); } catch (x) {} });
document.addEventListener('dragover', e => { if (DDDRAG != null && e.target.closest && e.target.closest('.ddrow')) e.preventDefault(); });
document.addEventListener('drop', e => { const r = e.target.closest && e.target.closest('.ddrow'); if (DDDRAG == null || !r) return; e.preventDefault(); ddKeep(); const to = +r.dataset.ddi, L = UI.dd.options, [x] = L.splice(DDDRAG, 1); L.splice(to, 0, x); DDDRAG = null; ddDraw(); });
document.addEventListener('dragend', () => { DDDRAG = null; $$('.ddrow.drag').forEach(x => x.classList.remove('drag')); });
async function ddPut(bid, list, msg) { const r = await api('PUT', `/businesses/${bid}/dropdowns`, { dropdowns: list }); const b = B(bid); b.dropdowns = r.dropdowns; (r.sheets || []).forEach(putSheet); if (r.renamedCells) await refresh(); toast(msg || 'Dropdown library saved', r.renamedCells ? `${r.renamedCells} cells renamed to match` : r.updatedColumns ? `${r.updatedColumns} columns updated` : ''); return r; }
// apply a library dropdown to a column, optionally depending on another column
function applyDdModal(sid, k) {
  const sh = SH(sid), b = B(sh.businessId), L = b.dropdowns || [], c = sh.columns.find(x => x.id === k.slice(2)); if (!c) return toast('Choose a custom column first', 'Built-in columns like Status have their own lists', 1);
  UI.adk = { sid, k };
  const others = sh.columns.filter(x => x.id !== c.id);
  modal('Dropdown for “' + c.name + '”', `${L.length ? '' : '<div class="alert info">Your library is empty — create a dropdown first.</div>'}<label class="f">Use dropdown<select class="sel" id="adD"><option value="">— None (plain column) —</option>${L.map(d => `<option value="${d.id}" ${c.dd === d.id ? 'selected' : ''}>${esc(d.name)} (${d.multi ? 'multi' : 'single'})</option>`).join('')}</select></label>
   <label class="f" style="margin-top:8px">Also apply to<select class="sel" id="adMore" multiple size="${Math.min(5, Math.max(2, others.length))}">${others.map(x => `<option value="d:${x.id}">${esc(x.name)}</option>`).join('')}</select><span class="hint">Ctrl/Cmd-click to pick several columns.</span></label>
   <label class="sw small" style="margin-top:8px"><input type="checkbox" id="adFill">Fill empty cells with the default option</label>
   <h3 style="margin:14px 0 4px">Conditional (depends on another column)</h3>
   <label class="f">Show options based on<select class="sel" id="adP"><option value="">— Always show all options —</option>${others.map(x => `<option value="${x.id}" ${(c.dep || {}).col === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><div id="adMap" style="margin-top:6px"></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="doapplydd">Apply</button>`, { nofocus: true });
  const draw = () => {
    const pid = v('adP'), ddId = v('adD'), dd = L.find(x => x.id === ddId), box = $('#adMap'); if (!box) return;
    if (!pid || !dd) { box.innerHTML = pid && !dd ? '<p class="hint">Pick a dropdown above first.</p>' : ''; return; }
    const pc = sh.columns.find(x => x.id === pid), pvals = [...new Set([...(pc.options || []), ...S.rows.filter(r => r.sheetId === sh.id).map(r => String((r.data || {})[pid] ?? '')).filter(Boolean)])].slice(0, 40), cur = (c.dep && c.dep.col === pid && c.dep.map) || {};
    box.innerHTML = pvals.length ? `<table class="cpt"><thead><tr><th>When “${esc(pc.name)}” is</th><th>Show these options</th></tr></thead><tbody>${pvals.map(pv => `<tr><td class="cn">${esc(pv)}</td><td>${dd.options.filter(o => !o.off).map(o => `<label class="small" style="margin-right:8px;white-space:nowrap"><input type="checkbox" class="adm" data-p="${esc(pv)}" value="${esc(o.label)}" ${(cur[pv] || []).includes(o.label) ? 'checked' : ''}> ${esc(o.label)}</label>`).join('')}</td></tr>`).join('')}</tbody></table><p class="hint">Rows left empty show all options.</p>` : `<p class="hint">“${esc(pc.name)}” has no values yet.</p>`;
  };
  ['adP', 'adD'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('change', draw); }); draw();
}
// ---------- column permissions ----------
function colPermModal(sid, focusK) {
  const sh = SH(sid), b = B(sh.businessId), cp = JSON.parse(JSON.stringify(sh.colPerm || {}));
  const keys = [...['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'added', 'followUp', 'closed', 'price', 'budget', 'notes'].filter(k => !(sh.hidden || []).includes(k)), ...sh.columns.map(c => 'd:' + c.id)];
  const team = bizUsers(b.id).filter(u => u.role !== 'owner');
  UI.cp = { sid, cp, keys, who: UI.cp && UI.cp.sid === sid ? UI.cp.who : '' };
  const sel = (k, r) => { const v0 = ((cp[k] || {}).role || {})[r] || 'edit'; return `<select data-cpk="${esc(k)}" data-cpr="${r}">${['edit', 'view', 'hide'].map(x => `<option value="${x}" ${v0 === x ? 'selected' : ''}>${x === 'edit' ? 'Edit' : x === 'view' ? 'View only' : 'Hidden'}</option>`).join('')}</select>`; };
  modal('Column permissions — ' + sh.name, `<p class="hint" style="margin-top:0">Business admins always see and edit everything. Hidden columns are removed on the server — they can't be read through the API or exports. Rows still follow sheet access and lead assignment.</p>
   <div style="max-height:46vh;overflow:auto;border:1px solid var(--line);border-radius:var(--r)"><table class="cpt"><thead><tr><th>Column</th><th>Manager</th><th>Team member</th><th>Viewer</th><th title="Only the business admin can edit, move or delete it">Locked</th><th title="Cannot be left empty">Required</th></tr></thead><tbody>
   ${keys.map(k => `<tr ${k === focusK ? 'style="background:#fffbeb"' : ''}><td class="cn">${esc(colName(sh, k))}</td><td>${sel(k, 'manager')}</td><td>${sel(k, 'staff')}</td><td>${sel(k, 'viewer')}</td><td><input type="checkbox" data-cpk="${esc(k)}" data-cpx="lock" ${(cp[k] || {}).lock ? 'checked' : ''}></td><td><input type="checkbox" data-cpk="${esc(k)}" data-cpx="req" ${(cp[k] || {}).req ? 'checked' : ''}></td></tr>`).join('')}</tbody></table></div>
   <h3 style="margin:14px 0 4px">Individual member overrides</h3>
   ${team.length ? `<label class="f"><select class="sel" id="cpWho"><option value="">Choose a member…</option>${team.map(u => `<option value="${u.id}" ${UI.cp.who === u.id ? 'selected' : ''}>${esc(u.name)} · ${esc(ROLE_N[u.role])}</option>`).join('')}</select></label><div id="cpUser"></div>` : '<p class="hint">Add team members first.</p>'}
   ${sheetsOf(b.id).length > 1 ? `<label class="row small" style="gap:6px;margin-top:12px"><input type="checkbox" id="cpAll">Also apply to every other sheet of ${esc(b.name)} (built-in columns, and custom columns with the same name) — so the master sheet shows each person only what you allow</label>` : ''}`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savecolperm">Save permissions</button>`, { nofocus: true });
  const drawU = () => { const who = v('cpWho'), box = $('#cpUser'); UI.cp.who = who; if (!box) return; if (!who) { box.innerHTML = ''; return; }
    box.innerHTML = `<div style="max-height:30vh;overflow:auto;border:1px solid var(--line);border-radius:var(--r);margin-top:6px"><table class="cpt"><thead><tr><th>Column</th><th>${esc(uname(who))}</th></tr></thead><tbody>${keys.map(k => { const v0 = ((cp[k] || {}).user || {})[who] || ''; return `<tr><td class="cn">${esc(colName(sh, k))}</td><td><select data-cpk="${esc(k)}" data-cpu="${who}"><option value="">Same as role</option>${['edit', 'view', 'hide'].map(x => `<option value="${x}" ${v0 === x ? 'selected' : ''}>${x === 'edit' ? 'Edit' : x === 'view' ? 'View only' : 'Hidden'}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table></div>`; };
  const w = $('#cpWho'); if (w) w.addEventListener('change', () => { cpKeep(); drawU(); }); drawU();
}
function cpKeep() {
  const cp = UI.cp.cp;
  $$('[data-cpr]').forEach(s => { const k = s.dataset.cpk; cp[k] = cp[k] || {}; cp[k].role = cp[k].role || {}; cp[k].role[s.dataset.cpr] = s.value; });
  $$('[data-cpx]').forEach(s => { const k = s.dataset.cpk; cp[k] = cp[k] || {}; cp[k][s.dataset.cpx] = s.checked; });
  $$('[data-cpu]').forEach(s => { const k = s.dataset.cpk; cp[k] = cp[k] || {}; cp[k].user = cp[k].user || {}; if (s.value) cp[k].user[s.dataset.cpu] = s.value; else delete cp[k].user[s.dataset.cpu]; });
}
// ---------- find & replace ----------
function findRepModal() {
  const sc = curScope(); if (!sc) return;
  const k = curColKey(), col = UI.cols[k];
  modal('Find & replace', `<div class="form"><label class="f">Find<input class="inp" id="frF"></label><label class="f">Replace with<input class="inp" id="frR"></label>
   <label class="f full">In<select class="sel" id="frK"><option value="">All text columns</option>${UI.dcols.filter(c => ['text', 'long'].includes(cellType(c))).map(c => `<option value="${esc(c.k)}" ${c.k === k ? 'selected' : ''}>${esc(c.l)}</option>`).join('')}</select></label>
   <label class="sw small full"><input type="checkbox" id="frC">Match case</label></div><p class="hint">Works on the rows you can see right now (filters apply). Ctrl+Z undoes it.</p><div id="frOut"></div>`,
   `<button class="btn" data-act="close">Close</button><button class="btn" data-act="frfind">Count matches</button><button class="btn pri" data-act="frdo">Replace all</button>`);
}
function frMatches() {
  const f = v('frF'), k = v('frK'), mc = $('#frC') && $('#frC').checked; if (!f) return [];
  const cols = k ? [UI.cols[k]] : UI.dcols.filter(c => ['text', 'long'].includes(cellType(c)));
  const re = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mc ? 'g' : 'gi'), out = [];
  for (const id of UI.vrows) { const r = RW(id); if (!r || !canEdit(r)) continue; for (const c of cols) { if (!c || !colEditable(r, c.k)) continue; const val = String(rawVal(r, c) ?? ''); if (re.test(val)) { re.lastIndex = 0; out.push({ r, c, val: val.replace(re, v('frR')) }); } re.lastIndex = 0; } }
  return out;
}
// follow-up reminders: one grouped notice instead of a pile of pop-ups
function remind(list) {
  if (!list.length) return;
  const first = list[0], more = list.length - 1;
  const t = list.length === 1 ? `Follow-up ${first.followUp > Date.now() ? rel(first.followUp) : 'now'}: ${first.name || '(no name)'}` : `${list.length} follow-ups in the next 30 minutes`;
  const sub = list.length === 1 ? `${fT(first.followUp)} · ${(B(first.businessId) || {}).name || ''} · ${uname(first.owner)}` : list.slice(0, 3).map(r => `${fT(r.followUp)} ${r.name || ''}`).join(' · ') + (more > 2 ? ` · +${more - 2} more` : '');
  toast(t, sub);
  try { if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: sub, tag: 'rarevo-fu' }); } catch (e) {}
}
Object.assign(A, {
  bizmenu: el => { const b = B(el.dataset.id), o = ownerOf(b.id), st = b.status || 'active', full = isFull(), bp = sperm('businesses');
    popMenu(el, `<div class="mh"><b>${esc(b.name)}</b><br><small class="muted">ID ${esc(b.slug)} · ${esc(STATUS_N[st] || st)}</small></div>` + pi('gosheet', 'Open business', { v: '/b/' + b.id }) + pi('gosheet', 'View details (overview)', { v: '/b/' + b.id + '/overview' }) + (o && full ? pi('viewas', 'Open client view (audited)', { id: o.id }) : '') + '<hr>'
      + (o ? pi('bizcred', 'Login ID &amp; password…', { id: b.id }) : pi('clientlogin', '+ Create business admin login', { id: b.id })) + pi('sharelogin', 'Share login page link…', { id: b.id }) + pi('bizlogo', 'Business logo…', { id: b.id })
      + (bp ? '<hr>' + (st !== 'active' ? pi('bizstatus', st === 'revoked' ? 'Restore access (activate)' : 'Activate', { id: b.id, v: 'active' }) : '') + (st !== 'onboarding' && st !== 'revoked' ? pi('bizstatus', 'Mark as onboarding', { id: b.id, v: 'onboarding' }) : '') + (st !== 'paused' && st !== 'revoked' ? pi('bizstatus', 'Pause (stop auto-sync)', { id: b.id, v: 'paused' }) : '') + (st !== 'revoked' ? pi('bizstatus', 'Revoke access (sign everyone out, block logins)', { id: b.id, v: 'revoked' }, 'danger') : '') : '')
      + '<hr>' + pi('gousers', 'Manage users', { id: b.id }) + pi('gosheet', 'Manage permissions (team &amp; access)', { v: '/b/' + b.id + '/team' }) + pi('gosheet', 'Activity history', { v: '/b/' + b.id + '/activity' }) + pi('gosheet', 'Settings', { v: '/b/' + b.id + '/settings' })
      + (full ? '<hr>' + pi('delbiz', 'Delete business…', { id: b.id }, 'danger') : '')); },
  bizstatus: el => { closePop(); const b = B(el.dataset.id), st = el.dataset.v;
    const go2 = () => run(async () => { putBiz(await api('PUT', '/businesses/' + b.id, { status: st })); UI.statsAt = 0; closeModal(); render(); }, `${b.name}: ${STATUS_N[st]}`);
    if (st === 'revoked' || st === 'paused') { UI.bs = { id: b.id, v: st }; return modal(st === 'revoked' ? 'Revoke access?' : 'Pause business?', `<p style="margin:0">${st === 'revoked' ? `Everyone at <b>${esc(b.name)}</b> is signed out now and cannot sign in until you restore access. Their data is kept.` : `Auto-sync (WhatsApp, Meta, live sheets) stops for <b>${esc(b.name)}</b>. People can still sign in.`}</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn ${st === 'revoked' ? 'pri' : 'dark'}" data-act="dobizstatus">${st === 'revoked' ? 'Revoke access' : 'Pause'}</button>`); }
    go2(); },
  dobizstatus: () => run(async () => { const x = UI.bs; await api('PUT', '/businesses/' + x.id, { status: x.v }); UI.statsAt = 0; closeModal(); await refresh(); }, 'Saved'),
  bizcred: el => { closePop(); const o = ownerOf(el.dataset.id); if (!o) return A.clientlogin(el); credPanel(o.id); },
  ucred: el => { closePop(); credPanel(el.dataset.id); },
  credreset: el => { const u = U(el.dataset.id); UI.cr = u.id; modal('Generate a temporary password?', `<p style="margin:0">${esc(u.name)}'s current password stops working and they are signed out of every device. You'll see the temporary password <b>once</b> — they must change it when they sign in.</p>`, `<button class="btn" data-act="ucred" data-id="${u.id}">Cancel</button><button class="btn pri" data-act="docredreset">Generate</button>`); },
  docredreset: () => run(async () => { const r = await api('POST', `/users/${UI.cr}/credentials`, { action: 'reset' }); const i = S.users.findIndex(x => x.id === r.user.id); if (i >= 0) S.users[i] = r.user; credModal(r.user, r.password); }),
  credforce: el => run(async () => { const r = await api('POST', `/users/${el.dataset.id}/credentials`, { action: 'force' }); const i = S.users.findIndex(x => x.id === r.user.id); if (i >= 0) S.users[i] = r.user; credPanel(r.user.id); }, 'They must set a new password at next sign-in'),
  credrevoke: el => run(async () => { const r = await api('POST', `/users/${el.dataset.id}/credentials`, { action: 'revoke' }); toast(`Signed out of ${r.revoked} session${r.revoked === 1 ? '' : 's'}`); loadDevs(el.dataset.id); }),
  devices: () => devicesPanel(),
  savemopt: () => run(async () => { const M = UI.mopt, name = v('moN').trim(); if (!name) throw new Error('Enter a name');
    const x = await api('POST', `/businesses/${M.bid}/mopt`, { col: M.colId, name, kw: v('moK').trim() }); const b = B(M.bid); b.masterCols = x.masterCols;
    if (M.rid) { const r = RW(M.rid); if (r) { const y = await api('PUT', '/rows/' + r.id, { m: { [M.colId]: name } }); putRow(y.row || y); } }
    closeModal(); render(); toast('Added', name); }),
  mopts: el => mOptsModal(el.dataset.id || R.bid),
  moadd: el => { moKeep(); UI.mo.cols[+el.dataset.v].ops.push({ n: '', k: '', a: true }); moDraw(); const L = $$(`.mon[data-ij^="${el.dataset.v},"]`); if (L.length) L[L.length - 1].focus(); },
  model: el => { moKeep(); const [i, j] = el.dataset.v.split(',').map(Number); UI.mo.cols[i].ops.splice(j, 1); moDraw(); },
  mosel: el => { moKeep(); const c = UI.mo.cols[+el.dataset.v], all = c.ops.every(o => o.x); c.ops.forEach(o => { o.x = !all; }); moDraw(); },
  mounused: el => { moKeep(); const c = UI.mo.cols[+el.dataset.v]; if (!c.id) return; const used = new Set(rowsOf(UI.mo.bid).map(r => String((r.m || {})[c.id] || '').trim()).filter(Boolean)); c.ops.forEach(o => { o.x = !used.has(o.n.trim()); }); moDraw(); },
  modelsel: el => { moKeep(); const c = UI.mo.cols[+el.dataset.v], n = c.ops.filter(o => o.x).length; if (!n) return toast('Tick the ones to delete first'); c.ops = c.ops.filter(o => !o.x); moDraw(); toast(`${n} removed — click Save to keep this`); },
  moaddcol: () => { moKeep(); const n = (prompt('Name of the new dropdown column (for example Service, Brand, Size)') || '').trim(); if (!n) return; UI.mo.cols.push({ name: n, auto: true, ops: [{ n: '', k: '', a: true }], isNew: true }); moDraw(); },
  mosave: () => run(async () => { moKeep(); const M = UI.mo, prev = mcolsOf(M.bid);
    const fix = c => { const ops = c.ops.map(o => ({ n: o.n.trim(), k: o.k.trim() })).filter(o => o.n), kw = {}; ops.forEach(o => { if (o.k || o.a) kw[o.n] = o.k; }); return { options: ops.map(o => o.n), kw, auto: c.auto }; };
    const cols = prev.map(c => { const e = M.cols.find(x => x.id === c.id); return e ? { ...c, type: 'select', ...fix(e) } : c; });
    M.cols.filter(c => c.isNew).forEach(c => { const f = fix(c); if (!f.options.length) throw new Error(`Add at least one option to “${c.name}”`); cols.push({ name: c.name, type: 'select', ...f }); });
    const r = await api('PUT', `/businesses/${M.bid}/master-cols`, { cols }); B(M.bid).masterCols = r.masterCols; closeModal(); render(); toast('Categories & products saved');
    await A.modetect({ dataset: { id: M.bid } }); }),
  modetect: el => run(async () => { const r = await api('POST', `/businesses/${el.dataset.id || R.bid}/autodetect`, {}); (r.rows || []).forEach(putRow); render(); toast(`Auto-detect finished · ${r.updated} row${r.updated === 1 ? '' : 's'} filled in`); }),
  applycat: el => run(async () => { const cv = catVal('bsc'); if (!cv.main) throw new Error('Choose the main category'); const r = await api('PUT', `/businesses/${el.dataset.id}/category`, cv); putBiz(r.business); (r.rows || []).forEach(putRow); render(); if (r.detected) toast(`${r.detected} record${r.detected === 1 ? '' : 's'} given a category / business automatically`); toast(r.added.length ? `Category applied · ${r.added.length} master column${r.added.length === 1 ? '' : 's'} added` : 'Category saved · its columns were already there', r.added.join(', ')); }),
  shassign: el => { closePop(); const sh = SH(el.dataset.id); if (!sh) return; UI.sha = sh.id; const rs = S.rows.filter(r => r.sheetId === sh.id), un = rs.filter(r => !r.owner).length;
    modal('Assign whole sheet — ' + sh.name, `<div class="form">
      <label class="f full">Assign to<select class="sel" id="shaO"><option value="">— choose a person —</option>${assignable(sh.businessId).map(x => `<option value="${x.id}" ${sh.assignTo === x.id ? 'selected' : ''}>${esc(x.name)} · ${esc(ROLE_N[x.role] || x.role)}</option>`).join('')}<option value="round" ${sh.assignTo === 'round' ? 'selected' : ''}>↻ Share out round-robin (business rotation)</option><option value="none">✕ Unassign — remove the POC from these rows</option></select></label>
      <label class="f full">Which rows<select class="sel" id="shaW"><option value="all">All ${num(rs.length)} rows in this sheet</option><option value="unassigned">Only the ${num(un)} unassigned rows</option></select></label>
      <label style="display:flex;align-items:center;gap:8px;grid-column:1/-1;cursor:pointer"><input type="checkbox" id="shaN" style="flex:none" checked> New rows added to this sheet also go to this person</label>${canManage(sh.businessId) ? `<label style="display:flex;align-items:center;gap:8px;grid-column:1/-1;cursor:pointer"><input type="checkbox" id="shaA" style="flex:none" checked> Give this person access to this sheet (team member: can edit · viewer: can view)</label>` : ''}</div>
      <p class="hint">The POC changes in this sheet and in the master sheet; each change is kept in the row's history.${sh.assignTo ? ' Untick the box to stop auto-assigning new rows.' : ''}</p>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="doshassign">Assign</button>`); },
  doshassign: () => run(async () => { const o = v('shaO'), nr = !!(document.getElementById('shaN') || {}).checked; if (!o) throw new Error('Choose a person'); const r = await api('POST', `/sheets/${UI.sha}/assign`, { owner: o, only: v('shaW'), newRows: nr, access: !!(document.getElementById('shaA') || {}).checked }); r.rows.forEach(putRow); const i = S.sheets.findIndex(x => x.id === r.sheet.id); if (i >= 0) S.sheets[i] = r.sheet; closeModal(); render(); toast(o === 'none' ? `${num(r.changed)} row${r.changed === 1 ? '' : 's'} unassigned${r.removed ? ' · sheet access removed' : ''}` : `${num(r.changed)} row${r.changed === 1 ? '' : 's'} assigned to ${o === 'round' ? 'round-robin' : uname(o)}${nr ? ' · new rows will follow' : ''}${r.granted ? ' · sheet access given' : ''}`); }),
  rowsheet: el => { const r = RW(el.dataset.id); if (!r) return; const s0 = SH(r.sheetId); if (!canOpenSheet(s0)) return toast('You do not have access to this sheet', '', 1); jumpTo(`/b/${r.businessId}/sheets/${r.sheetId}`, r.id); },
  gomaster: el => { const r = RW(el.dataset.id); if (!r) return; if (!canMaster(r.businessId)) return toast('You do not have access to the master sheet', '', 1); jumpTo(`/b/${r.businessId}/master`, r.id); },
  devrm: el => run(async () => { await api('POST', `/users/${el.dataset.uid}/sessions/${el.dataset.sid}/revoke`); if (document.getElementById('devbox')) loadDevs(el.dataset.uid); else devicesPanel(); }, 'Device signed out'),
  devall: el => run(async () => { const r = await api('POST', `/users/${el.dataset.uid}/credentials`, { action: 'revoke' }); toast(`Signed out of ${r.revoked} device${r.revoked === 1 ? '' : 's'}`); devicesPanel(); }),
  credblock: el => run(async () => { const u = await api('PUT', '/users/' + el.dataset.id, { disabled: !!el.dataset.v }); const i = S.users.findIndex(x => x.id === u.id); if (i >= 0) S.users[i] = u; credPanel(u.id); render(); }, el.dataset.v ? 'Login blocked and signed out' : 'Login unblocked'),
  delbiz: el => { closePop(); const b = B(el.dataset.id); UI.delb = b.id; modal('Delete ' + b.name + '?', `<div class="alert">This permanently removes the business, all ${num(rowsOf(b.id).length)} records, ${sheetsOf(b.id).length} sheets, forms and spend. Its logins are blocked. Download a backup first if you might need it.</div><label class="f">Type the business name to confirm<input class="inp" id="delbN" placeholder="${esc(b.name)}" autocomplete="off"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dodelbiz">Delete permanently</button>`); },
  dodelbiz: () => run(async () => { await api('DELETE', '/businesses/' + UI.delb, { confirm: v('delbN') }); closeModal(); UI.statsAt = 0; await refresh(); go('/'); }, 'Business deleted'),
  doresetpw: el => { UI.cr = el.dataset.id; A.docredreset(); },
  moreopts: () => { if (UI.drawer) return closeDrawer(); openMore(); },
  moclose: () => closeDrawer(),
  mo: el => { const a = el.dataset.a; closeDrawer(); if (!A[a]) return; if (['fmtc', 'fmtfill', 'fmta', 'insmenu'].includes(a)) { const t = $(`.fbar [data-act="${a}"], .xltool [data-act="${a}"]`); if (t) return A[a](t); } A[a](el); },
  gotab: el => { closePop(); go(`/b/${R.bid}/${el.dataset.v}`); },
  dupsheet: el => run(async () => { const sh = SH(el.dataset.id), rows = S.rows.filter(r => r.sheetId === sh.id).sort((a, b) => (a.pos || 0) - (b.pos || 0));
    const ns = await api('POST', '/sheets', { businessId: sh.businessId, name: sh.name + ' (copy)', category: sh.category, columns: sh.columns.map(c => ({ ...c, id: c.id })) });
    putSheet(await api('PUT', '/sheets/' + ns.id, { labels: sh.labels, hidden: sh.hidden, order: sh.order, widths: sh.widths }));
    for (let i = 0; i < rows.length; i += 5000) { const res = await api('POST', '/rows/bulk', { sheetId: ns.id, dedupe: false, rows: rows.slice(i, i + 5000).map(r => ({ name: r.name, phone: r.phone, email: r.email, source: r.source, status: r.status, priority: r.priority, owner: r.owner, followUp: r.followUp, closed: r.closed, price: r.price, notes: r.notes, color: r.color, data: r.data, fmt: r.fmt })) }); res.rows.forEach(putRow); }
    go(`/b/${sh.businessId}/sheets/${ns.id}`); }, 'Sheet duplicated'),
  findrep: () => findRepModal(),
  frfind: () => { const n = frMatches().length; $('#frOut').innerHTML = `<div class="alert info" style="margin:8px 0 0">${n} cell${n === 1 ? '' : 's'} will change</div>`; },
  frdo: () => { const ch = frMatches(); if (!ch.length) return toast('No matches'); closeModal(); applyChanges(ch, 'replace ' + ch.length + ' cells').then(n => n && toast(`Replaced in ${n} row${n > 1 ? 's' : ''}`, 'Ctrl+Z to undo')); },
  exportsel: el => { const sc = UI.scopes[el.dataset.g], list = gfilter(sc).filter(r => UI.sel.has(r.id)); download(`selected-${list.length}-rows-${ymd(Date.now())}.csv`, rowsCsv(list)); },
  print: () => { closeDrawer(); window.print(); },
  ctxredo: () => { closePop(); undoRedo(true); },
  kbd: () => modal('Keyboard shortcuts', `<table class="t">${[['Move', 'Arrow keys · Tab · Shift+Tab'], ['Select range', 'Shift + arrows · drag · Shift-click'], ['Select all', 'Ctrl+A'], ['Edit cell', 'Enter · F2 · double-click · just type'], ['Save & move down / right', 'Enter / Tab'], ['Cancel edit', 'Esc'], ['Copy / cut / paste', 'Ctrl+C / Ctrl+X / Ctrl+V'], ['Clear', 'Delete / Backspace'], ['Undo / redo', 'Ctrl+Z / Ctrl+Y'], ['Bold / italic / underline', 'Ctrl+B / Ctrl+I / Ctrl+U'], ['Fill down / right', 'Ctrl+D / Ctrl+R'], ['Move column', 'Alt + ← / →'], ['Full screen', 'button · Esc to exit']].map(([a, b]) => `<tr><td>${a}</td><td><code>${b}</code></td></tr>`).join('')}</table>`, `<button class="btn pri" data-act="close">Close</button>`),
  resetlayout: el => { const k = el.dataset.g, g = gs(k); delete g.hc; g.sort = 'added'; g.dir = -1; g.q = ''; g.st = g.pr = g.ow = g.col = g.src = ''; try { localStorage.removeItem('rarevo-colw-' + k); } catch (e) {} UI.frz = false; UI.wrap = false; softRender(); toast('Layout restored'); },
  ddlib: el => { closePop(); ddLibModal(el.dataset.id || R.bid); },
  ddstarter: () => run(async () => { await ddPut(UI.ddBid, STARTER_DD(), 'Starter dropdowns added'); ddLibModal(UI.ddBid); }),
  ddedit: el => ddEditor(el.dataset.id),
  dddel: el => { const b = B(UI.ddBid), d = (b.dropdowns || []).find(x => x.id === el.dataset.id); if (!confirm(`Delete “${d.name}”? Columns that use it keep their current options and values.`)) return; run(async () => { await ddPut(UI.ddBid, b.dropdowns.filter(x => x.id !== d.id), 'Dropdown deleted'); ddLibModal(UI.ddBid); }); },
  ddadd: () => { ddKeep(); UI.dd.options.push({ id: nid('o'), label: '', color: DDCOLS[(UI.dd.options.length + 1) % DDCOLS.length], off: false }); ddDraw(); const L = $$('[data-ddl]'); if (L.length) L[L.length - 1].focus(); },
  ddrm: el => { ddKeep(); const o = UI.dd.options[+el.dataset.v]; if (UI.dd.def === o.id) UI.dd.def = ''; UI.dd.options.splice(+el.dataset.v, 1); ddDraw(); },
  ddoff: el => { ddKeep(); const o = UI.dd.options[+el.dataset.v]; o.off = !o.off; ddDraw(); },
  dddef: el => { ddKeep(); const o = UI.dd.options[+el.dataset.v]; UI.dd.def = UI.dd.def === o.id ? '' : o.id; ddDraw(); },
  ddsave: () => { ddKeep(); const d = UI.dd; d.name = d.name.trim(); d.options = d.options.filter(o => o.label.trim()); if (!d.name) return toast('Give the dropdown a name', '', 1); if (!d.options.length) return toast('Add at least one option', '', 1);
    const low = d.options.map(o => o.label.trim().toLowerCase()); if (new Set(low).size !== low.length) return toast('Two options have the same name', '', 1);
    const b = B(UI.ddBid), list = (b.dropdowns || []).filter(x => x.id !== d.id).concat([d]); const keepOrder = (b.dropdowns || []).map(x => x.id); list.sort((a, c) => (keepOrder.indexOf(a.id) + 1 || 1e9) - (keepOrder.indexOf(c.id) + 1 || 1e9));
    run(async () => { await ddPut(UI.ddBid, list); ddLibModal(UI.ddBid); softRender(); }); },
  applydd: el => { closePop(); const sid = el.dataset.id || (curSheet() || {}).id, k = el.dataset.v || curColKey(); if (!sid || !k) return toast('Select a cell in a custom column first', '', 1); applyDdModal(sid, k); },
  doapplydd: () => { const { sid, k } = UI.adk, ddId = v('adD'), more = [...($('#adMore') || { selectedOptions: [] }).selectedOptions].map(o => o.value), pid = v('adP');
    const map = {}; $$('.adm').forEach(x => { if (x.checked) (map[x.dataset.p] = map[x.dataset.p] || []).push(x.value); });
    run(async () => { const r = await api('POST', `/sheets/${sid}/apply-dropdown`, { keys: [k, ...more], ddId, fillEmpty: $('#adFill') && $('#adFill').checked, dep: pid && ddId ? { col: pid, map } : null }); putSheet(r.sheet); if ($('#adFill') && $('#adFill').checked) await refresh(); closeModal(); softRender(); }, ddId ? 'Dropdown applied' : 'Dropdown removed'); },
  colperm: el => { closePop(); const sid = el.dataset.id || (curSheet() || {}).id; if (!sid) return toast('Open a sheet first', '', 1); colPermModal(sid, el.dataset.v); },
  savecolperm: () => { cpKeep(); const { sid, cp } = UI.cp, all = v('cpAll'); run(async () => { const r = await api('PUT', `/sheets/${sid}/colperm`, { colPerm: cp }); putSheet({ ...r.sheet, myCols: (SH(sid) || {}).myCols });
    if (all) { const src0 = SH(sid), nameOf = k => (src0.columns.find(c => 'd:' + c.id === k) || {}).name; let n = 0;
      for (const o of sheetsOf(src0.businessId).filter(x => x.id !== sid)) { const out = {}; for (const k in (o.colPerm || {})) if (k.startsWith('d:')) out[k] = o.colPerm[k];
        for (const k in cp) { if (!k.startsWith('d:')) { out[k] = cp[k]; continue; } const nm = String(nameOf(k) || '').trim().toLowerCase(), oc = nm && o.columns.find(c => c.name.trim().toLowerCase() === nm); if (oc) out['d:' + oc.id] = cp[k]; }
        const r2 = await api('PUT', `/sheets/${o.id}/colperm`, { colPerm: out }); putSheet({ ...r2.sheet, myCols: o.myCols }); n++; }
      toast('Applied to ' + n + ' more sheet' + (n === 1 ? '' : 's')); }
    closeModal(); softRender(); }, 'Column permissions saved'); },
  cellhist: () => { const td = curTd(); if (!td) return toast('Select a cell first'); const r = RW(td.parentElement.dataset.rid), k = td.dataset.k; api('GET', `/rows/${r.id}/history`).then(x => { const items = x.items.filter(h => h.k === k || (k === 'sheet' && h.k === 'sheetId')); modal(`History — ${(UI.cols[k] || {}).l || k} · ${r.name || '(no name)'}`, `<div style="max-height:60vh;overflow:auto">${histHtml(items)}</div>`, `<button class="btn" data-act="rowhist" data-id="${r.id}">Whole record</button><button class="btn pri" data-act="close">Close</button>`); }).catch(e => toast(e.message, '', 1)); },
  rowhist: el => { const td = el.dataset.id ? null : curTd(), id = el.dataset.id || (td && td.parentElement.dataset.rid), r = RW(id); if (!r) return toast('Select a row first'); closePop(); const e = editInfo(r);
    api('GET', `/rows/${id}/history`).then(x => modal('Record history — ' + (r.name || '(no name)'), `<p class="small" style="margin-top:0">${e.eBy ? `Last update <b>${esc(e.eBy)}</b> · ${esc(fDT(e.eAt))}` : ''}${e.cBy ? `<br><span class="muted">Added by ${esc(e.cBy)} · ${esc(fDT(e.cAt))}</span>` : ''}</p><div style="max-height:60vh;overflow:auto">${histHtml(x.items)}</div>`, `<button class="btn pri" data-act="close">Close</button>`)).catch(e => toast(e.message, '', 1)); },
  colhist: el => { closePop(); const sh = SH(el.dataset.id), k = el.dataset.v; api('GET', `/sheets/${sh.id}/history?k=${encodeURIComponent(k)}`).then(x => modal(`Column history — ${colName(sh, k)}`, `<div style="max-height:60vh;overflow:auto">${histHtml(x.items, true)}</div>`, `<button class="btn pri" data-act="close">Close</button>`)).catch(e => toast(e.message, '', 1)); },
  shhist: el => { closePop(); const sh = SH(el.dataset.id); api('GET', `/sheets/${sh.id}/history`).then(x => modal(`Sheet history — ${sh.name}`, `<p class="hint" style="margin-top:0">The latest ${x.items.length} cell changes (who, when, old → new).</p><div style="max-height:60vh;overflow:auto">${histHtml(x.items, true)}</div>`, `<button class="btn pri" data-act="close">Close</button>`)).catch(e => toast(e.message, '', 1)); },
});

Object.assign(A, {
  sbtoggle: () => { const c = !sbCollapsed(); try { localStorage.setItem('rarevo-sb', c ? '1' : '0'); } catch (e) {} if (window.innerWidth <= 820) { document.body.classList.remove('sb-open'); return; } document.body.classList.toggle('sb-c', c); },
  sbopen: () => document.body.classList.add('sb-open'),
  sbclose: () => document.body.classList.remove('sb-open'),
  settheme: el => { setTheme(el.dataset.v); UI.menu = null; render(); },
  themecycle: () => { const order = ['light', 'dark', 'system'], p = themePref(); setTheme(order[(order.indexOf(p) + 1) % 3]); render(); toast('Theme: ' + cap(themePref())); },
  help: () => { UI.menu = null; modal('Help & shortcuts', `<div class="stack"><div><h3>Getting around</h3><p class="hint">Use the sidebar to move between modules. ${ic('side')} collapses it to icons (your choice is remembered). On a phone, ${ic('menu')} opens it.</p></div>
    <div><h3>Sheets</h3><p class="hint">Click a cell to select it, type to edit, Enter saves. <b>⋯ More</b> holds every sheet tool: dropdown library, column permissions, history, find &amp; replace, export and print.</p></div>
    <div><h3>Keyboard</h3><table class="t">${[['Move', 'Arrow keys · Tab'], ['Edit', 'Enter · F2 · type'], ['Copy / paste', 'Ctrl+C / Ctrl+V'], ['Undo / redo', 'Ctrl+Z / Ctrl+Y'], ['Select all', 'Ctrl+A'], ['Close dialogs', 'Esc']].map(([a, b2]) => `<tr><td>${a}</td><td><code>${b2}</code></td></tr>`).join('')}</table></div>
    <div><h3>Support</h3><p class="hint">Forgot a password or need access? Ask your business admin. Business admins: contact RAREVO MEDIA.</p></div></div>`, `<button class="btn pri" data-act="close">Close</button>`); },
});
Object.assign(A, {
  ftoggle: el => { const k = el.dataset.g; UI.fopen = UI.fopen || {}; UI.fopen[k] = !(el.getAttribute('aria-expanded') === 'true'); softRender(); },
  fclear: el => { const g = gs(el.dataset.g); Object.keys(g).forEach(x => { if (['dr', 'st', 'pr', 'src', 'ow', 'shf', 'col', 'df', 'dt'].includes(x) || x.startsWith('cf:')) g[x] = ''; }); g.q = ''; if (g.vw === 'ids') g.vw = ''; softRender(); toast('Filters cleared'); },
  sortmenu: el => { const k = el.dataset.g, g = gs(k), sc = UI.scopes[k]; popMenu(el, `<div class="mh small muted">Sort by</div>` + (sc ? pi('sortpos', (g.sort === 'pos' ? '✓ ' : '') + 'Sheet order (as uploaded)', { g: k }) : '') + UI.dcols.filter(c => !['color', 'act'].includes(c.k)).map(c => pi('sortc', (g.sort === c.k ? '✓ ' : '') + esc(c.l) + (g.sort === c.k ? (g.dir > 0 ? ' ↑' : ' ↓') : ''), { g: k, v: c.k, d: g.sort === c.k ? -g.dir : 1 })).join('')); },
  viewmenu: el => { const k = el.dataset.g, sc = UI.scopes[k], sh = sc && sc.sid !== 'master' ? SH(sc.sid) : null;
    popMenu(el, `<div class="mh small muted">View</div>` + pi('wrap', (UI.wrap ? '✓ ' : '') + 'Wrap long text') + pi('frz', (UI.frz ? '✓ ' : '') + 'Freeze name column') + (frzN() ? pi('frzoff', 'Unfreeze columns') : '') + pi('fs', (UI.fs ? 'Exit full screen' : 'Full screen') + ' <span class="kb">Esc</span>') + (sh && canWork(sh.businessId) ? '<hr>' + pi('cols', 'Columns: show, hide, rename, order…', { id: sh.id }) : '') + (sh && canManage(sh.businessId) ? pi('colperm', 'Column permissions…', { id: sh.id }) : '') + '<hr>' + pi('resetlayout', 'Restore default layout', { g: k })); },
});
Object.assign(A, {
  fuview: el => { UI.fuView = el.dataset.v; render(); },
  fuf2: el => { UI.fu.show = el.dataset.v; render(); },
});
document.addEventListener('input', e => { const el = e.target; if (!el || !el.dataset || el.dataset.act !== 'fuq') return; UI.fu.q = el.value; clearTimeout(UI.fuqT); UI.fuqT = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('[data-act="fuq"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }, 200); });
Object.assign(A, { auditclr: () => { UI.auditF = { who: '', days: '', kind: '' }; UI.auditQ = ''; render(); } });
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.act === 'auditf') { UI.auditF[el.dataset.v] = el.value; render(); } });
Object.assign(A, { sbset: el => { try { localStorage.setItem('rarevo-sb', el.dataset.v); } catch (e) {} render(); } });
Object.assign(A, { prefs: () => { const tp = themePref(), sc = sbCollapsed(); modal('Settings', `<div class="stack"><div><span class="small muted">Theme</span><div class="seg">${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'monitor', 'System']].map(([k, i, l]) => `<button class="${tp === k ? 'on' : ''}" data-act="prefset" data-k="theme" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div></div>
  <div><span class="small muted">Accent colour</span>${accentPicker()}</div>
  <div><span class="small muted">Sidebar</span><div class="seg"><button class="${!sc ? 'on' : ''}" data-act="prefset" data-k="sb" data-v="0">Expanded</button><button class="${sc ? 'on' : ''}" data-act="prefset" data-k="sb" data-v="1">Icons only</button></div></div>
  <div><span class="small muted">Account</span><div class="row" style="margin-top:6px"><button class="btn sm" data-act="pw">Change password</button><button class="btn sm" data-act="ucred" data-id="${S.me.id}">Sessions</button><button class="btn sm danger" data-act="logout">Sign out</button></div></div></div>`, `<button class="btn pri" data-act="close">Done</button>`); },
  prefset: el => { if (el.dataset.k === 'theme') setTheme(el.dataset.v); else { try { localStorage.setItem('rarevo-sb', el.dataset.v); } catch (e) {} } render(); A.prefs(); } });
Object.assign(A, { setaccent: el => { setAccent(el.dataset.v); const inPrefs = !$('#modal').hidden && /Settings/.test(($('#box header') || {}).textContent || ''); UI.menu = UI.menu === 'user' ? 'user' : null; render(); if (inPrefs) A.prefs(); } });
/* ---------- v7.3 navigation icon set: one outline family (24px grid, rounded caps), matching the reference style ---------- */
Object.assign(ICON, {
  n_overview: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  n_biz: '<path d="M4 20.5V5.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15"/><path d="M14 9.5h4a2 2 0 0 1 2 2v9"/><path d="M2.5 20.5h19M7.5 7.5h3M7.5 11h3M7.5 14.5h3M16.5 13.5h.5M16.5 16.5h.5"/>',
  n_master: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M3.5 9h17M9 9v11.5"/><circle cx="15.5" cy="15" r="2.2"/>',
  n_sheet: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M12 3.5v17M3.5 12h17"/>',
  n_cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m13.5 15.5 1.6 1.6 3-3.2" />',
  n_user: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.3 18.5c1.3-2.2 3.3-3.3 5.7-3.3s4.4 1.1 5.7 3.3"/>',
  n_team: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.8 19.5c.8-3.3 3.2-5 6.2-5s5.4 1.7 6.2 5"/><path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.5 14.8c2 .6 3.3 2.2 3.8 4.7"/>',
  n_chat: '<path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.2-4.2A8.5 8.5 0 1 1 20.5 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
  n_globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
  n_meta: '<path d="M2.5 14.5c0-4.5 2.2-7.5 4.6-7.5 2.8 0 4.4 3.5 4.9 5 .5 1.5 2.1 5 4.9 5 2.4 0 4.6-1.5 4.6-4.5S19.3 7 16.9 7c-2.8 0-4.4 3.5-4.9 5-.5 1.5-2.1 5-4.9 5-2.4 0-4.6-1-4.6-2.5z"/>',
  n_mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  n_link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  n_report: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 16v-3M12 16V8M16 16v-5"/>',
  n_auto: '<path d="M12 2.8 14 4.6l2.7-.3.9 2.6 2.4 1.3-.6 2.6 1.4 2.4-2 1.8.1 2.7-2.6.7-1.3 2.4-2.6-.7-2.4 1.4-1.8-2-2.7.1-.7-2.6-2.4-1.3.7-2.6L2.8 12l2-1.8-.1-2.7 2.6-.7L8.6 4.4l2.6.7z" stroke-linejoin="round"/><path d="m12.8 8-2.8 4.4h4L11.2 16.5"/>',
  n_activity: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M7 13.5h2.2l1.6-4 2.4 6 1.6-3.5H17"/>',
  n_sync: '<path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 13a8 8 0 0 0 14.3 4.3L20 15.5"/><path d="M4 4v4.5h4.5M20 20v-4.5h-4.5"/>',
  n_help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8v.1"/>',
  n_settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  n_side: '<rect x="3" y="4" width="18" height="16" rx="3.5"/><path d="M9 4v16"/><path d="m15 10-2 2 2 2"/>'
});
Object.assign(ICON, {
  n_appt: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15.2" r="2.2"/>',
  n_conv: '<circle cx="12" cy="12" r="9"/><path d="m8.2 12.3 2.6 2.6 5-5.4"/>',
  n_comm: '<rect x="3" y="6" width="18" height="12.5" rx="3"/><circle cx="12" cy="12.25" r="2.6"/><path d="M6.5 9.5v.01M17.5 15v.01"/>',
  n_perf: '<path d="M4 19.5h16"/><path d="M6.5 16v-4M11 16V8M15.5 16v-6"/><path d="m5.5 8.5 4-3.5 3.5 2.5 5-4"/>',
  n_perm: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  n_cfg: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/><path d="M4 12h3M11 12h9"/><circle cx="9" cy="12" r="0"/>',
  rupee: '<path d="M7 4.5h10M7 9h10M9.5 4.5c3.5 0 5.5 1.6 5.5 4.5s-2 4.5-5.5 4.5H7l7.5 7"/>',
});
/* RAREVO logo mark: geometric R on an accent tile — or the uploaded logo */
const LOGO_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 23.5V8.5h6.2a4.6 4.6 0 0 1 .6 9.2l4.4 5.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11" cy="23.5" r="1.5" fill="currentColor"/></svg>';
const brandOf = () => (S && S.brand) || UI.loginBrand || { logo: '', name: 'RAREVO', sub: 'CRM workspace' };
const logoMark = cls => { const br = brandOf(); return br.logo ? `<span class="mk img ${cls || ''}"><img src="${esc(br.logo)}" alt="${esc(br.name)} logo"></span>` : `<span class="mk ${cls || ''}">${LOGO_SVG}</span>`; };
// business avatar: its uploaded logo, else its letter on its colour / your accent
const bav = (b, size) => b && b.logo ? `<span class="avatar ${size || ''} logo"><img src="${esc(b.logo)}" alt=""></span>` : `<span class="avatar ${size || ''}" style="--c:${bcol(b)}${paleCol(bcol(b)) ? ';color:#1f2937' : ''}">${esc(ini((b || {}).name).slice(0, 1))}</span>`;
function paleCol(c) { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; const n = parseInt(m[1], 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 175; }
// shrink an uploaded image to max 160px PNG (keeps the database small); SVG is kept as it is
function readLogo(file) {
  return new Promise((ok, bad) => {
    if (!file) return bad(new Error('Choose an image'));
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return bad(new Error('Use a PNG, JPG, WebP or SVG image'));
    const fr = new FileReader(); fr.onerror = () => bad(new Error('Could not read the file'));
    fr.onload = () => { const url = fr.result; if (file.type === 'image/svg+xml') return url.length > 120000 ? bad(new Error('SVG is too large (max about 90 KB)')) : ok(url);
      const im = new Image(); im.onload = () => { const m = 160, s = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); }; im.onerror = () => bad(new Error('That image could not be opened')); im.src = url; };
    fr.readAsDataURL(file);
  });
}
function brandModal() {
  const br = brandOf(); UI.brandLogo = br.logo;
  modal('CRM logo & name', `<div class="row" style="gap:16px;align-items:center;margin-bottom:12px"><div class="logoprev" id="lgPrev">${logoMark('xl')}</div><div class="stack" style="gap:6px"><label class="btn">${ic('up')}Upload logo<input type="file" id="lgFile" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label><button class="btn ghost sm" data-act="brandreset">Use the RAREVO mark</button><span class="hint">Square PNG/SVG works best. Shown in the sidebar, login page and loading screen.</span></div></div>
   <div class="form"><label class="f">Name<input class="inp" id="brN" value="${esc(br.name)}" maxlength="30"></label><label class="f">Subtitle<input class="inp" id="brS" value="${esc(br.sub)}" maxlength="40"></label></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="brandsave">Save</button>`);
}
function bizLogoModal(bid) {
  const b = B(bid); UI.bizLogo = { id: bid, logo: b.logo || '' };
  modal('Logo — ' + b.name, `<div class="row" style="gap:16px;align-items:center"><div class="logoprev" id="blPrev">${bav(b, 'xl')}</div><div class="stack" style="gap:6px"><label class="btn">${ic('up')}Upload logo<input type="file" id="blFile" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label><button class="btn ghost sm" data-act="bizlogoclear">Use the letter instead</button><span class="hint">Shown on the business card, its sidebar, page headers and its own login page.</span></div></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="bizlogosave">Save logo</button>`);
}
document.addEventListener('change', e => {
  const el = e.target; if (!el || !['lgFile', 'blFile'].includes(el.id)) return;
  readLogo(el.files[0]).then(url => {
    if (el.id === 'lgFile') { UI.brandLogo = url; $('#lgPrev').innerHTML = `<span class="mk img xl"><img src="${esc(url)}" alt=""></span>`; }
    else { UI.bizLogo.logo = url; $('#blPrev').innerHTML = `<span class="avatar xl logo"><img src="${esc(url)}" alt=""></span>`; }
  }).catch(x => toast(x.message, '', 1));
});
Object.assign(A, {
  brand: () => { UI.menu = null; render(); brandModal(); },
  brandreset: () => { UI.brandLogo = ''; $('#lgPrev').innerHTML = `<span class="mk xl">${LOGO_SVG}</span>`; },
  brandsave: () => run(async () => { S.brand = await api('PUT', '/brand', { logo: UI.brandLogo || '', name: v('brN'), sub: v('brS') }); closeModal(); render(); }, 'Logo saved'),
  bizlogo: el => { closePop(); bizLogoModal(el.dataset.id || R.bid); },
  bizlogoclear: () => { UI.bizLogo.logo = ''; const b = B(UI.bizLogo.id); $('#blPrev').innerHTML = bav({ ...b, logo: '' }, 'xl'); },
  bizlogosave: () => run(async () => { putBiz(await api('PUT', `/businesses/${UI.bizLogo.id}/logo`, { logo: UI.bizLogo.logo })); closeModal(); render(); }, 'Business logo saved'),
});

/* =====================================================================================
   v8 — appointments, conversions, commission, POC performance, permissions & access,
   business configuration, saved views. Every figure here comes from the server; the
   browser only shows it (and can never grant itself a permission).
   ===================================================================================== */
const canAsg = bid => canManage(bid) || CAN(bid, 'lead.assign');
const CAN = (bid, k) => !!(((S && S.can) || {})[bid] || {})[k];
const CFGD = { status: ['New', 'Contacted', 'Interested', 'Meeting set', 'Negotiation', 'Won', 'Lost', 'Junk', 'Repeated'], prio: ['Hot', 'Warm', 'Cold'], apptStatus: ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'Rescheduled', 'No show'], apptOutcome: ['Interested', 'Not interested', 'Follow-up required', 'Converted', 'Reschedule required', 'Pending decision'], meetType: ['In person', 'Phone call', 'Video call', 'Site visit'], convType: ['New client'], lostReason: [], fuType: ['General follow-up'], commission: { rate: 10, apptShare: 30, fallback: 'conv', approval: true }, notify: {} };
const CFG = bid => ((S && S.cfg) || {})[bid] || CFGD;
const pct = (pair) => pair && pair[1] ? `${Math.round(pair[0] / pair[1] * 1000) / 10}% <small class="muted">(${pair[0]}/${pair[1]})</small>` : '<span class="muted">—</span>';
const V8L = (arr) => arr || [];
UI.v8rev = 0; UI.rv8 = {}; UI.ap = { q: '', st: '', by: '', w: 'up' }; UI.cm = { q: '', st: '', who: '', cmo: '', by: '', mny: '', sort: 'new' }; UI.pf = {}; UI.fin = {}; UI.perm = { tab: 'emp', who: '' }; UI.calM = {};
let V8I = null;
function v8i() {
  const key = S && [(S.appts || []).length, (S.convs || []).length, (S.comms || []).length, UI.v8rev].join('/');
  if (V8I && V8I.s === S && V8I.k === key) return V8I;
  const ap = new Map(), cv = new Map(), cm = new Map(), cmR = new Map();
  V8L(S.appts).forEach(a => { if (!ap.has(a.rid)) ap.set(a.rid, []); ap.get(a.rid).push(a); });
  ap.forEach(l => l.sort((x, y) => y.at - x.at));
  V8L(S.convs).forEach(c => { if (c.status === 'active') cv.set(c.rid, c); });
  V8L(S.comms).forEach(c => { if (c.status !== 'Reversed') { cm.set(c.convId, c); cmR.set(c.rid, c); } });
  return (V8I = { s: S, k: key, ap, cv, cm, cmR });
}
const v8dirty = () => { UI.v8rev++; };
const putIn = (k, o) => { if (!o) return; S[k] = S[k] || []; const i = S[k].findIndex(x => x.id === o.id); if (i < 0) S[k].push(o); else S[k][i] = o; v8dirty(); };
const apOf = rid => v8i().ap.get(rid) || [];
const lastAp = rid => { const L = apOf(rid); return L.find(a => a.status === 'Completed') || L.find(a => !['Cancelled', 'No show'].includes(a.status)) || L[0] || null; };
const CMST = { 'Draft': '', 'Pending approval': 'warn', 'Approved': 'info', 'Partially paid': 'info', 'Paid': 'ok', 'Rejected': 'err', 'Reversed': 'err' };
const APST = { Scheduled: 'info', Confirmed: 'info', Completed: 'ok', Cancelled: 'err', Rescheduled: 'warn', 'No show': 'err', 'Not started': '' };
const stp = (t, map) => `<span class="pill ${map[t] || ''}">${esc(t || '—')}</span>`;
const people = bid => assignable(bid).filter(u => u.role !== 'viewer');
const ppl = (bid, sel, id, none) => `<select class="sel" id="${id}">${none ? `<option value="">${esc(none)}</option>` : ''}${people(bid).map(u => `<option value="${esc(u.id)}" ${u.id === sel ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>`;
const opts = (L, sel) => L.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
const cur = bid => (B(bid) || {}).currency;
// derived master-sheet columns
const V8K = { apptBy: 'Appointed by', apptAt: 'Appointment', apptSt: 'Appointment status', convBy: 'Converted by', deal: 'Final deal value', comm: 'Commission', commSt: 'Commission status' };
function v8val(r, k, shown) {
  const I = v8i();
  if (k === 'apptBy' || k === 'apptAt' || k === 'apptSt') { const a = lastAp(r.id); if (!a) return ''; return k === 'apptBy' ? (shown ? uname(a.by) : a.by) : k === 'apptAt' ? (shown ? fDT(a.at) : a.at) : a.status; }
  const c = I.cv.get(r.id);
  if (k === 'convBy') return c ? (shown ? uname(c.by) : c.by) : '';
  if (k === 'deal') return c && c.value != null ? (shown ? money(c.value, cur(r.businessId)) : c.value) : '';
  const m = c ? I.cm.get(c.id) : null;
  if (k === 'comm') return m ? (shown ? money(m.total, cur(r.businessId)) + (m.own ? ' (your share)' : '') : m.total) : '';
  if (k === 'commSt') return m ? m.status : '';
  return '';
}
// saved views on the master sheet
const VIEWS = [['', 'All leads'], ['mine', 'My leads'], ['unas', 'Unassigned'], ['give', 'Unassigned, to give out'], ['late', 'New, not called in time'], ['over', 'Overdue follow-ups'], ['appt', 'Appointments'], ['conv', 'Converted'], ['lost', 'Lost'], ['fu', 'Pending follow-ups'], ['cmp', 'Pending commission'], ['cmpaid', 'Paid commission']];
function vwMatch(r, w) {
  if (!w) return true; const I = v8i();
  if (w === 'mine') return r.owner === S.me.id; if (w === 'unas') return !r.owner;
  if (w === 'appt') return I.ap.has(r.id); if (w === 'conv') return I.cv.has(r.id) || r.status === 'Won'; if (w === 'lost') return r.status === 'Lost';
  if (w === 'fu') return !!r.followUp && !r.fuDone;
  if (w === 'ids') return !UI.idv || UI.idv.ids.has(r.id);
  if (w === 'give') return !r.owner && wkWork(r); if (w === 'late') return wkLate(r); if (w === 'over') return !!r.followUp && !r.fuDone && r.followUp < Date.now();
  if (w === 'cmp' || w === 'cmpaid') { const m = I.cmR.get(r.id); return !!m && (w === 'cmpaid' ? m.status === 'Paid' : ['Draft', 'Pending approval', 'Approved', 'Partially paid'].includes(m.status)); }
  if (w.startsWith('cv:')) { const sv = ((B(r.businessId) || {}).views || []).find(x => x.id === w.slice(3)); if (!sv) return true; const f = sv.f || {}; return (!f.st || r.status === f.st) && (!f.ow || (f.ow === '-' ? !r.owner : r.owner === f.ow)) && (!f.src || r.source === f.src) && (!f.vw || vwMatch(r, f.vw)) && (!f.q || [r.name, r.phone, r.email, r.notes].join(' ').toLowerCase().includes(f.q.toLowerCase()) || telHit(f.q, r.phone)); }
  return true;
}
function viewBar(b, sc) {
  const g = gs(sk(sc)), base = scopeRows(sc), mine = (b.views || []).filter(v => v.owner === S.me.id || (v.roles || []).includes(S.me.role) || canManage(b.id));
  const L = [...VIEWS.filter(([k]) => !['cmp', 'cmpaid'].includes(k) || CAN(b.id, 'comm.viewOwn') || CAN(b.id, 'comm.viewAll')).map(([k, l]) => [k, l, base.filter(r => vwMatch(r, k)).length]), ...(g.vw === 'ids' && UI.idv ? [['ids', UI.idv.label, base.filter(r => vwMatch(r, 'ids')).length]] : []), ...mine.map(v => ['cv:' + v.id, v.name, base.filter(r => vwMatch(r, 'cv:' + v.id)).length, v])];
  const cur = L.find(x => x[0] === (g.vw || '')), sv0 = cur && cur[3], mr = base, gk = esc(sk(sc));
  const opt = (k, l, n) => `<option value="${esc(k)}" ${(g.vw || '') === k ? 'selected' : ''}>${esc(l)} (${num(n)})</option>`;
  return `<div class="xlcats vbar vdd"><label class="ddl ${g.vw ? 'on' : ''}"><span>View</span><select class="sel sm" data-act="gf" data-g="${gk}" data-v="vw">${L.filter(x => !x[3]).map(([k, l, n]) => opt(k, l, n)).join('')}${L.some(x => x[3]) ? `<optgroup label="Saved views">${L.filter(x => x[3]).map(([k, l, n]) => opt(k, l, n)).join('')}</optgroup>` : ''}</select></label>
   <label class="ddl ${g.sg ? 'on' : ''}"><span>Source</span><select class="sel sm" data-act="gf" data-g="${gk}" data-v="sg">${SRCG.map(([k, l]) => `<option value="${k}" ${(g.sg || '') === k ? 'selected' : ''}>${k ? l : 'All sources'} (${num(k ? mr.filter(r => srcGroup(r) === k).length : mr.length)})</option>`).join('')}</select></label>
   <label class="ddl ${g.grp ? 'on' : ''}"><span>Group by</span><select class="sel sm" data-act="gf" data-g="${gk}" data-v="grp"><option value="">None</option>${[['status', 'Status'], ['owner', 'POC'], ['source', 'Source'], ['apptBy', 'Appointed by'], ['convBy', 'Converted by'], ['commSt', 'Commission status']].map(([k, l]) => `<option value="${k}" ${g.grp === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   <label class="small row" style="gap:4px"><input type="checkbox" data-act="mergedup" data-g="${gk}" ${g.merge ? 'checked' : ''}>One row per person</label>
   ${g.vw || g.sg || g.grp ? `<button class="btn sm ghost" data-act="vwclear" data-g="${gk}">Clear</button>` : ''}<span class="sp"></span>
   ${sv0 && (sv0.owner === S.me.id || canManage(b.id)) ? `<button class="btn sm" data-act="vwdel" data-id="${b.id}" data-v="${esc(sv0.id)}">Delete this view</button>` : ''}<button class="btn sm" data-act="vwsave" data-id="${b.id}" data-g="${gk}">${ic('plus')}Save view</button></div>${g.grp ? groupSummary(b, gfilter(sc), g.grp) : ''}`;
}
function groupSummary(b, rows, k) {
  const m = new Map(); rows.forEach(r => { const x = ['apptBy', 'convBy', 'commSt'].includes(k) ? v8val(r, k, true) : k === 'owner' ? uname(r.owner) : r[k]; const key = x || '(blank)'; m.set(key, (m.get(key) || 0) + 1); });
  return `<div class="gsum">${[...m.entries()].sort((a, c) => c[1] - a[1]).slice(0, 24).map(([l, n]) => `<span class="pill">${esc(l)} <b>${num(n)}</b></span>`).join('')}</div>`;
}
/* ---------- record detail: deal, appointments, conversion, commission, follow-up history ---------- */
function v8detail(r) {
  const bid = r.businessId, X = UI.rv8[r.id] || { appts: apOf(r.id), convs: V8L(S.convs).filter(c => c.rid === r.id), comms: V8L(S.comms).filter(c => c.rid === r.id), fus: [] };
  const conv = X.convs.find(c => c.status === 'active'), cm = conv ? X.comms.find(c => c.convId === conv.id && c.status !== 'Reversed') : null, cu = cur(bid);
  const canB = CAN(bid, 'fin.editBudget'), seeB = CAN(bid, 'fin.viewBudget') || canManage(bid);
  const appts = X.appts.slice().sort((a, c) => c.at - a.at);
  return `<div class="v8d">
   <div class="v8s"><div class="ch"><h3>${ic('rupee')}Deal</h3></div><dl class="kv"><dt>Client budget</dt><dd>${seeB ? (canB && canEdit(r) ? `<input class="inp sm" type="number" min="0" data-act="v8budget" data-id="${r.id}" value="${r.budget ?? ''}" placeholder="What the client plans to spend" style="max-width:220px">` : (r.budget != null ? money(r.budget, cu) : '—')) : '<span class="muted">Hidden</span>'}</dd>
    <dt>Final deal value</dt><dd>${conv ? (conv.value != null ? `<b>${money(conv.value, cu)}</b>` : '<span class="muted">Hidden</span>') : '<span class="muted">Not converted yet</span>'}</dd></dl><p class="hint">Client budget is the expected spend — it is never counted as revenue. Only the final deal value of a conversion is.</p></div>
   <div class="v8s"><div class="ch"><h3>${ic('n_appt')}Appointments <span class="pill">${appts.length}</span></h3><span class="sp"></span>${CAN(bid, 'appt.create') && canEdit(r) ? `<button class="btn xs" data-act="apnew" data-id="${r.id}">${ic('plus')}Arrange</button>` : ''}</div>
    ${appts.map(a => `<div class="v8i"><div><b>${esc(fDT(a.at))}</b> ${stp(a.status, APST)} ${a.outcome ? `<span class="pill">${esc(a.outcome)}</span>` : ''}<br><small class="muted">Appointed by <b>${esc(uname(a.by))}</b> · ${esc(a.type || '')}${a.location ? ' · ' + esc(a.location) : ''}${a.notes ? ' · ' + esc(a.notes.slice(0, 80)) : ''}</small></div>${CAN(bid, 'appt.edit') ? `<button class="btn xs" data-act="apedit" data-id="${a.id}" data-r="${r.id}">Update</button>` : ''}</div>`).join('') || '<div class="muted small">No appointments yet</div>'}</div>
   <div class="v8s"><div class="ch"><h3>${ic('n_conv')}Conversion</h3><span class="sp"></span>${!conv && CAN(bid, 'conv.create') && canEdit(r) ? `<button class="btn xs pri" data-act="cvnew" data-id="${r.id}">Mark converted</button>` : ''}${conv ? `${CAN(bid, 'conv.changeBy') || CAN(bid, 'fin.editDeal') || CAN(bid, 'appt.changeBy') ? `<button class="btn xs" data-act="cvfix" data-id="${conv.id}" data-r="${r.id}">Correct</button>` : ''}${CAN(bid, 'conv.reverse') ? `<button class="btn xs danger" data-act="cvrev" data-id="${conv.id}" data-r="${r.id}">Reverse</button>` : ''}` : ''}</div>
    ${conv ? `<dl class="kv"><dt>Closure POC</dt><dd><b>${esc(uname(conv.by))}</b></dd><dt>Appointment booker</dt><dd>${conv.apptBy ? esc(uname(conv.apptBy)) : '<span class="muted">None</span>'}</dd><dt>Closed date</dt><dd>${esc(fD(conv.at))}</dd><dt>Type</dt><dd>${esc(conv.type || '')}</dd>
     <dt>Deadline</dt><dd>${conv.deadline ? `<span class="${conv.deadline < Date.now() ? 'odue' : ''}">${esc(fD(conv.deadline))}</span>` : '<span class="muted">—</span>'}</dd>
     <dt>Initial payment</dt><dd>${conv.payInit != null ? money(conv.payInit, cu) + (conv.payInitAt ? ` <span class="muted small">· ${esc(fD(conv.payInitAt))}</span>` : '') : '<span class="muted">—</span>'}</dd>
     <dt>Project</dt><dd>${esc(conv.proj || 'Not started')}</dd>
     <dt>Remaining payment</dt><dd>${conv.paidFull ? '<span class="pill ok">Paid in full</span>' : ''}${!conv.paidFull && conv.payRem != null ? `<b>${money(conv.payRem, cu)}</b>` + (conv.payRemAt ? ` <span class="muted small">· due ${esc(fD(conv.payRemAt))}</span>` : '') : '<span class="muted">—</span>'}</dd></dl>
     ${canEdit(r) ? `<button class="btn xs" data-act="cvplan" data-id="${conv.id}" data-r="${r.id}">Edit payment plan</button>` : ''}
     ${cm ? `<div class="cmbox"><div class="row"><b>Commission</b>${stp(cm.status, CMST)}<span class="sp"></span><b>${money(cm.total, cu)}</b></div>${cm.own ? '<small class="muted">Your share</small>' : `<small class="muted">${cm.rate}% of ${money(cm.value, cu)} · split ${cm.apptShare}/${cm.convShare} · rate fixed on ${esc(fD(cm.snapshot && cm.snapshot.at))}</small>`}
      ${cm.lines.map(l => `<div class="cml"><span>${esc(uname(l.uid))}</span><span class="pill">${l.role === 'both' ? 'Appointment + conversion' : l.role === 'appointment' ? 'Appointment' : 'Conversion'}</span><span class="sp"></span><b>${money(l.amount, cu)}</b></div>`).join('')}
      ${cm.payments ? `<small class="muted">Paid ${money(sum(cm.payments, p => p.amount), cu)} of ${money(cm.total, cu)}</small>` : ''}<div class="row" style="margin-top:6px">${cmActs(cm, bid)}</div></div>` : ''}` : (X.convs.some(c => c.status === 'reversed') ? '<div class="muted small">A previous conversion was reversed.</div>' : '<div class="muted small">Record the conversion when the client says yes — commission is calculated automatically.</div>')}</div>
   ${X.fus.length ? `<div class="v8s"><div class="ch"><h3>${ic('n_cal')}Follow-up history</h3></div>${X.fus.slice().reverse().slice(0, 12).map(f => `<div class="v8i"><div><b>${esc(fDT(f.at))}</b> <span class="pill ${f.status === 'done' ? 'ok' : f.status === 'cancelled' ? 'err' : f.at < Date.now() ? 'warn' : 'info'}">${f.status === 'done' ? 'Completed' : f.status === 'cancelled' ? 'Cancelled' : f.at < Date.now() ? 'Overdue' : 'Pending'}</span> <span class="pill">${esc(f.type)}</span><br><small class="muted">${esc(uname(f.owner))}${f.doneBy ? ' · done by ' + esc(f.doneBy) : ''}${(f.hist || []).filter(h => h.action === 'rescheduled').length ? ' · rescheduled ' + f.hist.filter(h => h.action === 'rescheduled').length + '×' : ''}${f.notes ? ' · ' + esc(f.notes.slice(0, 90)) : ''}</small></div></div>`).join('')}</div>` : ''}
  </div>`;
}
function cmActs(cm, bid) {
  if (cm.own && !CAN(bid, 'comm.viewAll')) return '';
  return `${CAN(bid, 'comm.approve') && ['Draft', 'Pending approval', 'Rejected'].includes(cm.status) ? `<button class="btn xs pri" data-act="cmok" data-id="${cm.id}">Approve</button>` : ''}${CAN(bid, 'comm.approve') && ['Draft', 'Pending approval', 'Approved'].includes(cm.status) && !sum(cm.payments || [], p => p.amount) ? `<button class="btn xs" data-act="cmno" data-id="${cm.id}">Reject</button>` : ''}${CAN(bid, 'comm.pay') && ['Approved', 'Partially paid'].includes(cm.status) ? `<button class="btn xs" data-act="cmpay" data-id="${cm.id}">Record payment</button>` : ''}<button class="btn xs" data-act="cmhist" data-id="${cm.id}">History</button>`;
}
async function v8after(rid, res) {
  if (res) { if (res.conv) putIn('convs', res.conv); if (res.comm) putIn('comms', res.comm); if (res.row) putRow(res.row); if (res.fu) putIn('fus', res.fu); }
  if (rid && !$('#modal').hidden && $('#box') && $('#box').dataset.rid === rid) detail(rid); else render();
}
/* ---------- modals ---------- */
function apModal(rid, aid) {
  const r = RW(rid), a = aid ? V8L(S.appts).find(x => x.id === aid) || ((UI.rv8[rid] || {}).appts || []).find(x => x.id === aid) : null; if (!r) return;
  const bid = r.businessId, C = CFG(bid), chg = CAN(bid, 'appt.changeBy');
  modal((a ? 'Update appointment — ' : 'Arrange appointment — ') + (r.name || ''), `<div class="form">
   <label class="f">Date & time<input class="inp" type="datetime-local" id="apAt" value="${inDT(a ? a.at : q15(Date.now() + DAY))}"></label>
   <label class="f">Meeting type<select class="sel" id="apTy">${opts(C.meetType, a && a.type)}</select></label>
   <label class="f">Status<select class="sel" id="apSt">${opts(C.apptStatus, a ? a.status : 'Scheduled')}</select></label>
   <label class="f">Outcome<select class="sel" id="apOu"><option value="">—</option>${opts(C.apptOutcome, a && a.outcome)}</select></label>
   <label class="f">Appointed by${chg ? ppl(bid, a ? a.by : S.me.id, 'apBy') : `<input class="inp" readonly value="${esc(uname(a ? a.by : S.me.id))}">`}</label>
   <label class="f">Location / link<input class="inp" id="apLo" value="${esc(a ? a.location : '')}" placeholder="Office, address or meeting link"></label>
   <label class="f full">Notes<textarea class="inp" id="apNo" style="min-height:52px">${esc(a ? a.notes : '')}</textarea></label>
   ${a ? '<label class="f full">Reason (needed when you reschedule or change “Appointed by”)<input class="inp" id="apRe" placeholder="e.g. Client asked to move to Friday"></label>' : ''}</div>
   <p class="hint">“Appointed by” is the person who arranged this appointment — they receive the appointment share of the commission.</p>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="apsave" data-id="${rid}" data-a="${aid || ''}">${a ? 'Save changes' : 'Arrange appointment'}</button>`);
  $('#box').dataset.rid = '';
}
function cvPreview(bid) {
  const c = CFG(bid).commission, val = +v('cvVal') || 0, by = v('cvBy'), ab = v('cvAp'), tot = val * c.rate / 100, cu = cur(bid), el = $('#cvPrev'); if (!el) return;
  const pb = +(c.rate * c.apptShare / 100).toFixed(2), pc = +(c.rate - pb).toFixed(2);
  const L = !val ? [] : ab && ab === by ? [[by, 'Closure + booked incentive ' + c.rate + '%', tot]] : ab ? [[ab, 'Booked incentive ' + pb + '%', tot * c.apptShare / 100], [by, 'Closure incentive ' + pc + '%', tot - tot * c.apptShare / 100]] : [[by, c.fallback === 'conv' ? 'Closure incentive ' + c.rate + '% (nobody booked it)' : 'Closure incentive ' + pc + '%', c.fallback === 'conv' ? tot : tot * (100 - c.apptShare) / 100]];
  const p1 = Math.min(val, +v('cvP1') || 0), now1 = p1 * c.rate / 100, mo = $('#cvM') ? +v('cvM') || 0 : 0;
  const plan = val ? `<div class="cmnow"><div class="cml"><span>Earned now — on ${money(p1, cu)} paid</span><span class="sp"></span><b>${money(now1, cu)}</b></div>${val - p1 > 0 ? `<div class="cml"><span class="muted">When the remaining ${money(val - p1, cu)} is paid</span><span class="sp"></span><b class="muted">+${money(tot - now1, cu)}</b></div>` : ''}${mo ? `<div class="cml"><span class="muted">Each monthly payment of ${money(mo, cu)}</span><span class="sp"></span><b class="muted">+${money(mo * c.rate / 100, cu)}</b></div>` : ''}</div>` : '';
  el.innerHTML = val ? `<b>Incentives · ${c.rate}% of the deal = ${money(tot, cu)} in total</b>${plan}<div class="small muted">Closure ${pc}% · Booked ${pb}%</div>${L.map(([u, l, x]) => `<div class="cml"><span>${esc(uname(u))}</span><span class="pill">${esc(l)}</span><span class="sp"></span><b>${money(x, cu)}</b></div>`).join('')}<small class="muted">The server calculates the final figures and keeps a snapshot of the rate.</small>` : '<small class="muted">Enter the deal value to preview the commission.</small>';
}
const cvPlan = () => ({ deadline: v('cvDl') ? pD(v('cvDl')) : null, payInit: v('cvP1') === '' ? null : +v('cvP1'), payInitAt: v('cvP1d') ? pD(v('cvP1d')) : null, payRem: v('cvP2') === '' ? null : +v('cvP2'), payRemAt: v('cvP2d') ? pD(v('cvP2d')) : null, ...($('#cvM') ? { monthly: v('cvM') === '' ? null : +v('cvM'), monthlyFrom: v('cvMd') ? pD(v('cvMd')) : null, monthlyMonths: v('cvMn') ? +v('cvMn') : null } : {}) });
function cvModal(rid, cid) {
  const r = RW(rid); if (!r) return; const bid = r.businessId, C = CFG(bid), X = UI.rv8[rid] || {}, c = cid ? (X.convs || V8L(S.convs)).find(x => x.id === cid) : null, la = lastAp(rid) || (X.appts || [])[0];
  // a new conversion starts from the lead's last one (e.g. after a reversal): deal, people and payments are filled in
  const pv = c || (X.convs || V8L(S.convs)).filter(x => x.rid === rid).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null;
  const apBy = c ? c.apptBy : pv && pv.apptBy ? pv.apptBy : la ? la.by : '';
  modal((c ? 'Correct conversion — ' : 'Mark converted — ') + (r.name || ''), `<div class="form">
   <label class="f">Final deal value (₹) *<input class="inp" type="number" min="0" id="cvVal" value="${pv ? pv.value ?? '' : ''}" ${c && !CAN(bid, 'fin.editDeal') ? 'disabled' : ''} placeholder="Amount the client agreed to pay"></label>
   <label class="f">Closure POC — from our team *${!c || CAN(bid, 'conv.changeBy') ? (CAN(bid, 'conv.changeBy') ? ppl(bid, c ? c.by : (pv && pv.by) || r.owner || S.me.id, 'cvBy') : `<select class="sel" id="cvBy"><option value="${esc(S.me.id)}">${esc(S.me.name)}</option></select>`) : `<select class="sel" id="cvBy" disabled><option value="${esc(c.by)}">${esc(uname(c.by))}</option></select>`}</label>
   <label class="f">Appointment booker — from our team${CAN(bid, 'appt.changeBy') || !c ? ppl(bid, apBy, 'cvAp', 'None — nobody booked it') : `<select class="sel" id="cvAp" disabled><option value="${esc(apBy)}">${esc(uname(apBy) || 'None')}</option></select>`}</label>
   ${c ? '' : `<label class="f">Closed date<input class="inp" type="date" id="cvAt" value="${ymd(Date.now())}"></label><label class="f">Conversion type<select class="sel" id="cvTy">${opts(C.convType)}</select></label>`}
   <div class="f full cvsec">Payment plan</div>
   <label class="f">Deadline (delivery)<input class="inp" type="date" id="cvDl" value="${pv && pv.deadline ? ymd(pv.deadline) : ''}"></label><span></span>
   <label class="f">Initial payment (₹)<input class="inp" type="number" min="0" id="cvP1" value="${pv && pv.payInit != null ? pv.payInit : ''}" placeholder="Advance received"></label>
   <label class="f">Initial payment date<input class="inp" type="date" id="cvP1d" value="${pv && pv.payInitAt ? ymd(pv.payInitAt) : ymd(Date.now())}"></label>
   <label class="f">Remaining payment (₹)<input class="inp" type="number" min="0" id="cvP2" value="${pv && pv.payRem != null ? pv.payRem : ''}" placeholder="Auto: deal − initial"></label>
   <label class="f">Remaining payment date<input class="inp" type="date" id="cvP2d" value="${pv && pv.payRemAt ? ymd(pv.payRemAt) : ''}"></label>
   ${mFields(pv)}
   <label class="f full">Notes<textarea class="inp" id="cvNo" style="min-height:48px">${esc(c ? c.notes : '')}</textarea></label>
   ${c ? '<label class="f full">Reason for the correction *<input class="inp" id="cvRe" placeholder="e.g. Deal value revised after final invoice"></label>' : ''}
   ${r.budget != null ? `<p class="hint full">Client budget on this lead: ${money(r.budget, cur(bid))} — kept separately, not used for commission.</p>` : ''}
   <div class="cmbox full" id="cvPrev"></div></div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvsave" data-id="${rid}" data-c="${cid || ''}">${c ? 'Save correction' : 'Mark converted'}</button>`);
  ['cvVal', 'cvBy', 'cvAp', 'cvP1', 'cvM'].forEach(id => { const e = $('#' + id); if (e) e.addEventListener('input', () => cvPreview(bid)); if (e) e.addEventListener('change', () => cvPreview(bid)); }); cvPreview(bid);
  const rem = () => { const p2 = $('#cvP2'); if (!p2 || p2.dataset.typed) return; const a = +v('cvVal') || 0, b1 = +v('cvP1') || 0; p2.value = a ? Math.max(0, a - b1) : ''; };
  ['cvVal', 'cvP1'].forEach(id => { const e = $('#' + id); if (e) e.addEventListener('input', rem); }); const p2 = $('#cvP2'); if (p2) p2.addEventListener('input', e => { if (e.isTrusted) p2.dataset.typed = p2.value === '' ? '' : '1'; });
}
const findComm = id => V8L(S.comms).find(x => x.id === id) || Object.values(UI.rv8).flatMap(x => x.comms || []).find(x => x.id === id);
function cmHist(id) {
  const cm = findComm(id); if (!cm) return; const cu = cur(cm.bid), r = RW(cm.rid);
  modal('Commission — ' + ((r && r.name) || ''), `<div class="row" style="margin-bottom:8px">${stp(cm.status, CMST)}<span class="sp"></span><b>${money(cm.total, cu)}</b></div>
   ${cm.snapshot ? `<p class="hint">Rate ${cm.snapshot.rate}% · split ${cm.snapshot.apptShare}/${100 - cm.snapshot.apptShare} · ${cm.snapshot.source} setting fixed at ${esc(fDT(cm.snapshot.at))}. Later setting changes do not change this commission.</p>` : ''}
   ${cm.lines.map(l => `<div class="cml"><span>${esc(uname(l.uid))}</span><span class="pill">${esc(l.role)}</span><span class="sp"></span><b>${money(l.amount, cu)}</b></div>`).join('')}
   ${cm.payments ? `<h3 style="margin:12px 0 4px">Payments</h3>${cm.payments.map(p => `<div class="cml"><span>${esc(fD(p.at))}</span><span class="muted small">${esc(p.ref || '')} · by ${esc(p.by)}</span><span class="sp"></span><b>${money(p.amount, cu)}</b></div>`).join('') || '<div class="muted small">No payments yet</div>'}` : ''}
   ${cm.hist ? `<h3 style="margin:12px 0 4px">History</h3><div class="log">${cm.hist.slice().reverse().map(h => `<div>${esc(h.action)}${h.reason ? ' — ' + esc(h.reason) : ''}${h.from != null && typeof h.from !== 'object' ? ' · from ' + esc(h.from) : ''}${h.amount ? ' · ' + money(h.amount, cu) : ''}<br><small class="muted">${esc(fDT(h.at))} · ${esc(h.by)}</small></div>`).join('')}</div>` : ''}`,
    `<span class="sp"></span>${cmActs(cm, cm.bid).replace(/<button class="btn xs" data-act="cmhist"[^>]*>History<\/button>/, '')}<button class="btn" data-act="close">Close</button>`);
}
/* ---------- pages ---------- */
function apptsOf(bid) { return V8L(S.appts).filter(a => a.bid === bid); }
function vAppts(b) {
  const f = UI.ap, now = Date.now(), t = sod(now), q = f.q.toLowerCase().trim(), all = apptsOf(b.id);
  const L = all.filter(a => (!f.st || a.status === f.st) && (!f.by || a.by === f.by) && (f.w === 'all' || (f.w === 'wait' ? apWait(a) : f.w === 'up' ? a.at >= t && !['Cancelled', 'Completed', 'No show'].includes(a.status) : f.w === 'today' ? a.at >= t && a.at < t + DAY : a.at < now)) && (!q || ((RW(a.rid) || {}).name + ' ' + uname(a.by) + ' ' + a.location + ' ' + a.notes).toLowerCase().includes(q))).sort((x, y) => ['past', 'wait'].includes(f.w) ? y.at - x.at : x.at - y.at);
  const k = { today: all.filter(a => a.at >= t && a.at < t + DAY).length, up: all.filter(a => a.at >= t && !['Cancelled', 'Completed', 'No show'].includes(a.status)).length, done: all.filter(a => a.status === 'Completed').length, miss: all.filter(a => ['Cancelled', 'No show'].includes(a.status)).length };
  const view = UI.apView || 'cards';
  return `<div class="kpis"><div class="kpi"><small>Today</small><b>${num(k.today)}</b></div><div class="kpi"><small>Upcoming</small><b>${num(k.up)}</b></div><div class="kpi ok"><small>Completed</small><b>${num(k.done)}</b><span>${all.length ? Math.round(k.done / all.length * 100) + '% of all' : ''}</span></div><div class="kpi ${k.miss ? 'warn' : ''}"><small>Cancelled / no-show</small><b>${num(k.miss)}</b></div></div>
   <div class="ph"><div class="t"><p>Every appointment, who arranged it and how it went. Open a lead to arrange a new one.</p></div><div class="row">
    <div class="seg" role="group"><button class="${view === 'cards' ? 'on' : ''}" data-act="apview" data-v="cards">${ic('n_biz')}Cards</button><button class="${view === 'list' ? 'on' : ''}" data-act="apview" data-v="list">${ic('menu')}List</button><button class="${view === 'cal' ? 'on' : ''}" data-act="apview" data-v="cal">${ic('n_cal')}Calendar</button></div>
    <input class="inp sm search" type="search" placeholder="Search appointments…" data-act="apq" value="${esc(f.q)}" aria-label="Search appointments">
    <select class="sel" data-act="apf" data-v="w">${[['up', 'Upcoming'], ['today', 'Today'], ['wait', 'Waiting for a result'], ['past', 'Past'], ['all', 'All dates']].map(([x, l]) => `<option value="${x}" ${f.w === x ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="sel" data-act="apf" data-v="st"><option value="">Any status</option>${opts(CFG(b.id).apptStatus, f.st)}</select>
    <select class="sel" data-act="apf" data-v="by"><option value="">Anyone</option>${people(b.id).map(u => `<option value="${esc(u.id)}" ${f.by === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div></div>
   ${view === 'cards' ? apCards(L) : view === 'cal' ? calMonth('ap' + b.id, all.map(a => ({ at: a.at, label: ((RW(a.rid) || {}).name || 'Lead') + ' · by ' + uname(a.by) + (a.type ? ' · ' + a.type : ''), id: a.rid, cls: APST[a.status] || '' }))) : `<div class="card tblc"><table class="t tbl"><thead><tr><th>When</th><th>Lead</th><th>Appointed by</th><th>Type</th><th>Status</th><th>Outcome</th><th></th></tr></thead><tbody>
   ${L.slice(0, 500).map(a => { const r = RW(a.rid) || {}; return `<tr><td class="nowrap"><b>${esc(fDT(a.at))}</b><br><small class="muted">${esc(rel(a.at))}</small></td><td><button class="lnk" data-act="open" data-id="${a.rid}">${esc(r.name || '(no name)')}</button><br><small class="muted">${esc(r.phone || '')}</small></td><td>${esc(uname(a.by))}</td><td>${esc(a.type || '')}${a.location ? `<br><small class="muted">${esc(a.location)}</small>` : ''}</td><td>${stp(a.status, APST)}</td><td>${esc(a.outcome || '—')}</td><td class="nowrap">${CAN(b.id, 'appt.edit') ? `<button class="btn xs" data-act="apedit" data-id="${a.id}" data-r="${a.rid}">Update</button> <button class="btn xs danger" data-act="apdel" data-id="${a.id}" title="Delete this appointment">Delete</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">No appointments here</div></td></tr>'}</tbody></table>${L.length > 500 ? `<p class="hint">Showing the first 500 of ${num(L.length)} — narrow the filters.</p>` : ''}</div>`}`;
}
// appointment cards: when, lead, who arranged it, type / link, status and outcome at a glance
const APSV = (d, f) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="${f ? 'currentColor' : 'none'}" stroke="${f ? 'none' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const API_ = {
  phone: APSV('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
  wa: APSV('<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/>', 1),
  mail: APSV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  open: APSV('<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>'),
  edit: APSV('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  del: APSV('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>'),
  video: APSV('<path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="2"/>'),
  dot: APSV('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
const APCOL = ['#a7f3d0', '#bfdbfe', '#c7d2fe', '#bae6fd', '#fbcfe8', '#fed7aa', '#fecaca', '#ddd6fe'];
// join button state: before start a countdown (still clickable), from start time green "Join now", finished red
function apJoin(a) {
  const now = Date.now(), done = ['Completed', 'Cancelled', 'No show'].includes(a.status), past = now > a.at + 30 * 6e4;
  if (past && !a.outcome && !['Cancelled', 'No show'].includes(a.status)) return { cls: 'end fb', txt: 'Meeting ended · Give feedback' };
  if (done || past) return { cls: 'end', txt: a.status === 'Completed' ? 'Completed' + (a.outcome ? ' · ' + a.outcome : '') : done ? a.status : 'Meeting over' };
  if (now >= a.at) return { cls: 'live', txt: 'Join now' };
  const s = Math.floor((a.at - now) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = n => String(n).padStart(2, '0');
  return { cls: 'wait', txt: 'Starts in ' + (d ? d + 'd ' + h + 'h' : h ? h + 'h ' + p(m) + 'm' : p(m) + ':' + p(x)) };
}
if (!window.__apTick) window.__apTick = setInterval(() => { document.querySelectorAll('.apjoin[data-i]').forEach(el => { const a = V8L(S && S.appts).find(z => z.id === el.dataset.i); if (!a) return; const j = apJoin(a); el.className = 'apjoin ' + j.cls; const t = el.querySelector('b'); if (t && t.textContent !== j.txt) t.textContent = j.txt; }); }, 1000);
// feedback after a meeting: appointment status + outcome, and the lead's own columns (status, priority, budget, every master column, follow-up)
function apFbModal(id) {
  const a = V8L(S.appts).find(x => x.id === id); if (!a) return; const r = RW(a.rid) || {}, C = CFG(a.bid);
  const o = (L, v) => L.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const mc = mcolsOf(a.bid).filter(c => c.fx !== 'temp').map(c => { const v = (r.m || {})[c.id] || '';
    return `<label class="f">${esc(c.name)}${c.type === 'select' ? `<select class="sel" data-fbm="${c.id}"><option value="">—</option>${o(c.options || [], v)}</select>` : `<input class="inp" data-fbm="${c.id}" type="${c.type === 'date' ? 'date' : c.type === 'number' || c.type === 'price' ? 'number' : 'text'}" value="${esc(v)}">`}</label>`; }).join('');
  modal('Meeting feedback — ' + (r.name || r.phone || 'lead'), `<p class="hint" style="margin-top:0">${esc(fDT(a.at))} · ${esc(a.type || '')} · appointed by ${esc(uname(a.by))}. Everything here updates the lead in the master sheet too.</p>
   <div class="form">
    <label class="f">Meeting status<select class="sel" id="fbSt">${o(C.apptStatus, ['Scheduled', 'Confirmed', 'Rescheduled', 'Not started'].includes(a.status) ? 'Completed' : a.status)}</select></label>
    <label class="f">Outcome<select class="sel" id="fbOu"><option value="">—</option>${o(C.apptOutcome, a.outcome)}</select></label>
    <label class="f">Lead status (Won / Lost …)<select class="sel" id="fbLs">${o(STATUSES, r.status)}</select></label>
    <label class="f">Priority<select class="sel" id="fbPr">${o(PRIOS, r.priority)}</select></label>
    ${CAN(a.bid, 'fin.editBudget') ? `<label class="f">Client budget<input class="inp" type="number" id="fbBu" value="${r.budget ?? ''}"></label>` : ''}
    <label class="f">Next follow-up<input class="inp" type="datetime-local" id="fbFu" value="${r.followUp ? inDT(r.followUp) : ''}"></label>
    ${mc}
    <label class="f full">Meeting note<textarea class="inp" id="fbNo" rows="3" placeholder="What was discussed, what the client wants, next step">${esc(a.notes || '')}</textarea></label>
   </div>`, `<button class="btn" data-act="close">Later</button><button class="btn pri" data-act="apfbsave" data-id="${a.id}">Save feedback</button>`);
}
Object.assign(A, {
  apfb: el => apFbModal(el.dataset.id),
  apfbsave: el => run(async () => {
    const a = V8L(S.appts).find(x => x.id === el.dataset.id); if (!a) return; const r = RW(a.rid) || {};
    const na = await api('PUT', '/appts/' + a.id, { status: v('fbSt'), outcome: v('fbOu'), notes: v('fbNo') }); putIn('appts', na);
    const patch = { status: v('fbLs'), priority: v('fbPr'), m: {} }; const fu = pDT(v('fbFu')); if (fu !== (r.followUp || null)) patch.followUp = fu;
    if ($('#fbBu') && v('fbBu') !== String(r.budget ?? '')) patch.budget = v('fbBu');
    $$('[data-fbm]').forEach(x => { if (x.value !== String((r.m || {})[x.dataset.fbm] || '')) patch.m[x.dataset.fbm] = x.value; }); if (!Object.keys(patch.m).length) delete patch.m;
    if (v('fbNo') && v('fbNo') !== (a.notes || '')) patch.note = 'Meeting feedback: ' + v('fbNo');
    const nr = await api('PUT', '/rows/' + a.rid, patch); putRow(nr); closeModal(); delete UI.rv8[a.rid];
    if (patch.status === 'Won' && r.status !== 'Won' && CAN(a.bid, 'conv.create')) { render(); return cvModal(a.rid); }   // won -> add the deal value straight away
    render();
  }, 'Feedback saved'),
});
// open the form once when a meeting you arranged / own ended 30 min ago without feedback (Appointments page only)
if (!window.__apFbTick) window.__apFbTick = setInterval(() => { try {
  if (!S || R.tab !== 'appointments' || [...document.querySelectorAll('.modal, .mbg, dialog[open]')].some(e => getComputedStyle(e).display !== 'none')) return; UI.fbAsked = UI.fbAsked || new Set();
  const a = V8L(S.appts).find(x => x.bid === R.bid && !x.outcome && !['Cancelled', 'No show'].includes(x.status) && Date.now() > x.at + 30 * 6e4 && Date.now() < x.at + 12 * 36e5 && (x.by === S.me.id || (RW(x.rid) || {}).owner === S.me.id) && !UI.fbAsked.has(x.id));
  if (a) { UI.fbAsked.add(a.id); apFbModal(a.id); }
} catch (e) {} }, 15000);
function apCards(L) {
  if (!L.length) return '<div class="card empty muted" style="padding:28px;text-align:center">No appointments here. Open a lead to arrange one.</div>';
  const mv = (r, f) => { const b = B(r.businessId) || {}, x = (b.masterCols || []).find(c => c.fx === f); return x ? String((r.m || {})[x.id] || '').trim() : ''; };
  return `<div class="apc">${L.slice(0, 300).map((a, n) => { const r = RW(a.rid) || {}, link = /^https?:\/\//.test(a.location || ''), nm = r.name || r.phone || '(no name)', ph = digits(r.phone || '');
    const cat = mv(r, 'category'), bz = mv(r, 'business'), pr = mv(r, 'product'), req = String(r.notes || '').trim(), j = apJoin(a), col = APCOL[n % APCOL.length];
    const ini = nm.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
    const href = link ? a.location : ph ? 'tel:+' + ph : '';
    return `<div class="apk" style="--apc:${col}">
     <div class="aptop"><span class="apdt">${esc(fD(a.at))} · ${esc(fT(a.at))}</span><span class="pill ${APST[a.status] || ''}">${esc(a.status || '')}</span></div>
     <div class="apav">${esc(ini)}</div>
     <div class="apbody">
      <button class="lnk apn" data-act="open" data-id="${a.rid}">${esc(nm)}</button>
      <div class="apsub">${esc(r.phone || '')}${r.email ? ' · ' + esc(r.email) : ''}</div>
      ${cat || bz || pr ? `<div class="aptg">${cat ? `<span class="tg"><i>Category</i>${esc(cat)}</span>` : ''}${pr ? `<span class="tg"><i>Product</i>${esc(pr)}</span>` : ''}${bz ? `<span class="tg"><i>Business</i>${esc(bz)}</span>` : ''}</div>` : ''}
      <div class="apm"><span>Appointed by</span><b>${esc(uname(a.by))}</b><span>Meeting</span><b>${esc(a.type || '—')}</b><span>POC</span><b>${esc(uname(r.owner) || '—')}</b><span>Outcome</span><b>${esc(a.outcome || 'Pending')}</b>${a.location && !link ? `<span>Place</span><b>${esc(a.location)}</b>` : ''}</div>
      <div class="apnb"><i>Requested for</i><p>${req ? esc(req) : '<span class="muted">Not written yet — add it on the lead</span>'}</p></div>
      <div class="apnb"><i>Meeting note</i><p>${a.notes ? esc(a.notes) : '<span class="muted">No note — click Note to add one</span>'}</p></div>
     </div>
     ${j.cls === 'end fb' ? `<button class="apjoin end fb" data-i="${a.id}" data-act="apfb" data-id="${a.id}"><span class="apji">${API_.edit}</span><b>${esc(j.txt)}</b><small>Won, lost, outcome, next step</small></button>` : href ? `<a class="apjoin ${j.cls}" data-i="${a.id}" href="${esc(href)}" ${link ? 'target="_blank" rel="noopener"' : ''}><span class="apji">${link ? API_.video : API_.phone}</span><b>${esc(j.txt)}</b><small>${link ? esc(a.location.replace(/^https?:\/\//, '').slice(0, 34)) : '+' + esc(ph)}</small></a>` : `<div class="apjoin ${j.cls}" data-i="${a.id}"><span class="apji">${API_.dot}</span><b>${esc(j.txt)}</b><small>No link or number</small></div>`}
     <div class="apic">${ph ? `<a href="tel:+${ph}" title="Call">${API_.phone}</a><a href="https://wa.me/${ph}" target="_blank" rel="noopener" title="WhatsApp" class="wa">${API_.wa}</a>` : ''}${r.email ? `<a href="mailto:${esc(r.email)}" title="Email">${API_.mail}</a>` : ''}<button data-act="open" data-id="${a.rid}" title="Open lead">${API_.open}</button><button data-act="apedit" data-r="${a.rid}" data-id="${a.id}" title="Update / add note">${API_.edit}</button>${canManage(a.bid) ? `<button class="del" data-act="apdel" data-id="${a.id}" title="Delete">${API_.del}</button>` : ''}</div>
    </div>`; }).join('')}</div>`;
}
function calMonth(key, items) {
  const base = UI.calM[key] || sod(Date.now()), d0 = new Date(base); d0.setDate(1); const y = d0.getFullYear(), m = d0.getMonth(), start = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (start.getDay() + 6) % 7, today = sod(Date.now());
  const by = new Map(); items.forEach(x => { const k = sod(x.at); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
  let cells = ''; for (let i = 0; i < lead; i++) cells += '<div class="cd0"></div>';
  for (let dd = 1; dd <= days; dd++) { const t = new Date(y, m, dd).getTime(), L = (by.get(t) || []).sort((a, c) => a.at - c.at); cells += `<div class="cdy ${t === today ? 'today' : ''}"><span class="dn">${dd}</span>${L.slice(0, 3).map(x => `<button class="cev ${x.cls}" data-act="open" data-id="${x.id}" title="${esc(fT(x.at) + ' · ' + x.label)}">${esc(fT(x.at))} ${esc(x.label)}</button>`).join('')}${L.length > 3 ? `<small class="muted">+${L.length - 3} more</small>` : ''}</div>`; }
  return `<div class="card cal"><div class="row" style="margin-bottom:8px"><button class="btn xs" data-act="calm" data-k="${key}" data-v="-1">‹</button><b style="min-width:140px;text-align:center">${start.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}</b><button class="btn xs" data-act="calm" data-k="${key}" data-v="1">›</button><button class="btn xs" data-act="calm" data-k="${key}" data-v="0">Today</button></div><div class="calg">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div class="cwh">${x}</div>`).join('')}${cells}</div></div>`;
}
// Won leads that were never marked converted: no client, deal value or commission yet. Shown on Clients and Commissions.
function wonTodo(b) {
  const done = new Set(V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active').map(c => c.rid));
  const L = (S.rows || []).filter(r => r.businessId === b.id && r.status === 'Won' && !done.has(r.id)).sort((x, y) => (y.closed || y.updated || 0) - (x.closed || x.updated || 0));
  if (!L.length) return '';
  const can = CAN(b.id, 'conv.create');
  return `<div class="rpx"><div class="card p0 rpt c-amber wonx"><div class="ch rph"><h2>${num(L.length)} won lead${L.length === 1 ? '' : 's'} not converted yet</h2><span class="sp"></span><small class="muted">${can ? 'Add the deal value to create the client and commission' : 'Ask a manager to add the deal value'}</small></div>
   <div class="wtl">${L.slice(0, 12).map(r => `<div class="wti"><div class="tx"><button class="lnk" data-act="open" data-id="${r.id}"><b>${esc(r.name || r.phone || '(no name)')}</b></button><small>${esc(r.phone || '')}</small><small>${r.owner ? esc(uname(r.owner)) : 'Unassigned'}</small></div>${can && canEdit(r) ? `<button class="btn xs pri" data-act="cvnew" data-id="${r.id}">Convert</button>` : ''}</div>`).join('')}</div>${L.length > 12 ? `<p class="hint">+${num(L.length - 12)} more — filter the master sheet by Status = Won.</p>` : ''}</div></div>`;
}// one commission with everything the page shows: client money, earned so far, paid to the team, due now
function cmCalc(c) {
  const r = RW(c.rid) || {}, cv = V8L(S.convs).find(x => x.id === c.convId) || {}, off = ['Rejected', 'Reversed'].includes(c.status), val = cv.value || c.value || 0, got = cv.paidFull ? val : Math.min(val, cv.payInit || 0), left = Math.max(0, val - got), total = c.total || 0;
  const paid = c.payments ? sum(c.payments, p => p.amount) : c.status === 'Paid' ? total : 0, earn = val ? total * got / val : 0;
  const due = off ? 0 : Math.max(0, Math.round(val ? earn : total) - paid), at = cv.at || c.createdAt;
  return { c, r, cv, off, val, got, left, total, paid, earn, due, at, mo: mKey(at), by: cv.createdBy || ((c.hist || [])[0] || {}).by || '' };
}
const CMSORT = [['new', 'Newest first'], ['old', 'Oldest first'], ['big', 'Highest commission'], ['due', 'Most due now'], ['name', 'Lead name A–Z']];
// the commissions that match the filters; skip = leave one filter out (for the counts on the status buttons)
function cmList(bid, skip) {
  const f = UI.cm, q = f.q.toLowerCase().trim();
  const L = V8L(S.comms).filter(c => c.bid === bid).map(cmCalc).filter(x => (skip === 'st' || !f.st || x.c.status === f.st) && (!f.who || x.c.lines.some(l => l.uid === f.who)) && (!f.cmo || x.mo === f.cmo) && (!f.by || x.by === f.by)
    && (!f.mny || (f.mny === 'due' ? x.due > 0 : f.mny === 'wait' ? !x.off && x.left > 0 : f.mny === 'full' ? x.val > 0 && x.left === 0 : !x.off && x.paid > 0))
    && (!q || [x.r.name, x.r.phone, x.by, ...x.c.lines.map(l => uname(l.uid))].join(' ').toLowerCase().includes(q) || telHit(q, x.r.phone)));
  const by = { new: (a, c) => c.at - a.at, old: (a, c) => a.at - c.at, big: (a, c) => c.total - a.total, due: (a, c) => c.due - a.due || c.at - a.at, name: (a, c) => String(a.r.name || '').localeCompare(String(c.r.name || '')) };
  return L.sort(by[f.sort] || by.new);
}
const cmOn = () => ['q', 'st', 'who', 'cmo', 'by', 'mny'].filter(k => UI.cm[k]).length;
function vComm(b) {
  const f = UI.cm, cu = b.currency, all = V8L(S.comms).filter(c => c.bid === b.id), viewAll = CAN(b.id, 'comm.viewAll'), M = canManage(b.id), A0 = all.map(cmCalc), L = cmList(b.id), shown = L.slice(0, 500);
  const live = all.filter(c => !['Rejected', 'Reversed'].includes(c.status)), paid = c => sum(c.payments || [], p => p.amount);
  const K = { pend: sum(live.filter(c => ['Draft', 'Pending approval'].includes(c.status)), c => c.total), appr: sum(live.filter(c => ['Approved', 'Partially paid'].includes(c.status)), c => c.total - paid(c)), paid: sum(live, c => c.payments ? paid(c) : c.status === 'Paid' ? c.total : 0), tot: sum(live, c => c.total), due: sum(A0, x => x.due) };
  if (viewAll || CAN(b.id, 'fin.viewDeal')) loadFin(b.id);
  const F = UI.fin[b.id] && UI.fin[b.id].d, kpi = (l, v2, sub, c) => `<div class="kpi c-${c}"><small>${l}</small><b>${v2}</b><span>${sub}</span></div>`;
  const noSt = cmList(b.id, 'st'), stN = k => noSt.filter(x => !k || x.c.status === k).length, chips = ['', ...Object.keys(CMST).filter(k => k === f.st || all.some(c => c.status === k))];
  const sel = (k, opt, lab) => `<label class="cmfl"><small>${lab}</small><select class="sel sm ${f[k] && k !== 'sort' ? 'on' : ''}" data-act="cmf" data-v="${k}">${opt.map(([x, l]) => `<option value="${esc(x)}" ${(f[k] || (k === 'sort' ? 'new' : '')) === x ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const mos = [...new Set(A0.map(x => x.mo))].sort().reverse().map(k => { const [y, m] = k.split('-').map(Number); return [k, new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })]; }), bys = [...new Set(A0.map(x => x.by).filter(Boolean))].sort();
  const T = k => money(Math.round(sum(L.filter(x => !x.off), x => x[k])), cu), n = cmOn();
  const line = x => { const c = x.c, on = UI.cmSel.has(c.id); return `<tr class="${on ? 'sel' : ''}">${M ? `<td class="ck"><input type="checkbox" class="cb" data-act="cmsel" data-id="${esc(c.id)}" ${on ? 'checked' : ''} aria-label="Select ${esc(x.r.name || 'commission')}"></td>` : ''}
     <td data-l="Lead"><button class="lnk" data-act="opm" data-id="${c.rid}" title="Open in the master sheet"><b>${esc(x.r.name || '(no name)')}</b></button>${x.r.phone ? `<small>${esc(x.r.phone)}</small>` : ''}</td>
     <td data-l="Converted" class="nowrap">${esc(fD(x.at))}${x.by ? `<small title="Added ${esc(fDT(x.cv.createdAt || c.createdAt))}">added by ${esc(x.by)}</small>` : ''}</td>
     ${viewAll ? `<td data-l="Deal value" class="r nowrap">${money(c.value, cu)}<small title="Commission rate · share for the appointment / for closing">${c.rate}% · split ${c.apptShare}/${c.convShare}</small></td>` : ''}
     <td data-l="People">${c.lines.map(l => `<div class="cmp">${esc(uname(l.uid))} <span>${l.role === 'both' ? 'appt + conv' : l.role === 'appointment' ? 'appt' : 'conv'} · ${money(l.amount, cu)}</span></div>`).join('')}</td>
     <td data-l="Commission" class="r nowrap"><b>${money(x.total, cu)}</b></td>
     <td data-l="Client paid" class="r nowrap">${x.val ? `${money(x.got, cu)}${x.left > 0 ? `<small class="warn-t">${money(x.left, cu)} left${x.cv.payRemAt ? ' · ' + esc(fD(x.cv.payRemAt)) : ''}</small>` : '<small class="ok-t">fully paid</small>'}` : '<span class="muted">—</span>'}</td>
     <td data-l="Earned now" class="r nowrap" title="${x.left > 0 && x.val && !x.off ? 'The rest is earned when the client pays the remaining amount' : ''}">${x.off ? '<span class="muted">—</span>' : `${money(Math.round(x.earn), cu)}${x.left > 0 && x.val ? `<small>+${money(Math.round(x.total - x.earn), cu)} later</small>` : ''}`}</td>
     <td data-l="Paid to team" class="r nowrap">${c.payments || c.status === 'Paid' ? money(x.paid, cu) : '—'}</td>
     <td data-l="Due now" class="r nowrap">${x.off ? '<span class="muted">—</span>' : x.due > 0 ? `<b class="warn-t">${money(x.due, cu)}</b>` : x.paid >= x.total && x.paid > 0 ? '<span class="ok-t">Paid ✓</span>' : '<span class="muted">nothing yet</span>'}</td>
     <td data-l="Status">${stp(c.status, CMST)}</td><td class="cma"><div class="cmbt">${cmActs(c, b.id)}${M ? `<button class="btn xs danger" data-act="cmdel1" data-id="${esc(c.id)}">Delete</button>` : ''}</div></td></tr>`; };
  // the same facts as a card: who, how much, how far the client's payment is, who gets what, buttons
  const mode = f.view || 'cards', stc = { 'Pending approval': 'amber', Approved: 'purple', 'Partially paid': 'blue', Paid: 'green', Rejected: 'red', Reversed: 'red' };
  const card = x => { const c = x.c, on = UI.cmSel.has(c.id), pc = x.val ? Math.round(x.got / x.val * 100) : 0, nm = x.r.name || '(no name)'; return `<article class="cmcd c-${stc[c.status] || 'grey'} ${on ? 'sel' : ''}">
     <header>${M ? `<input type="checkbox" class="cb" data-act="cmsel" data-id="${esc(c.id)}" ${on ? 'checked' : ''} aria-label="Select ${esc(nm)}">` : ''}<div class="tx"><button class="lnk" data-act="opm" data-id="${c.rid}" title="Open in the master sheet"><b>${esc(nm)}</b></button><small>${esc(x.r.phone || '')}</small></div>${stp(c.status, CMST)}</header>
     <div class="amt"><div><small>Commission</small><b>${money(x.total, cu)}</b></div><div class="r"><small>Due now</small>${x.off ? '<b class="muted">—</b>' : x.due > 0 ? `<b class="warn-t">${money(x.due, cu)}</b>` : x.paid >= x.total && x.paid > 0 ? '<b class="ok-t">Paid ✓</b>' : '<b class="muted">nothing yet</b>'}</div></div>
     ${x.val ? `<div class="cmpb"><div class="row"><span>Client paid <b>${money(x.got, cu)}</b> of ${money(x.val, cu)}</span><span class="sp"></span>${x.left > 0 ? `<span class="warn-t">${money(x.left, cu)} left${x.cv.payRemAt ? ' · ' + esc(fD(x.cv.payRemAt)) : ''}</span>` : '<span class="ok-t">fully paid</span>'}</div><div class="cmbar" role="img" aria-label="${pc}% paid by the client"><i style="width:${pc}%"></i></div></div>` : ''}
     <dl><div><dt>Earned now</dt><dd>${x.off ? '—' : money(Math.round(x.earn), cu)}${!x.off && x.left > 0 && x.val ? ` <small>+${money(Math.round(x.total - x.earn), cu)} later</small>` : ''}</dd></div><div><dt>Paid to team</dt><dd>${money(x.paid, cu)}</dd></div>${viewAll ? `<div><dt>Rate</dt><dd>${c.rate}% <small>split ${c.apptShare}/${c.convShare}</small></dd></div>` : ''}<div><dt>Converted</dt><dd>${esc(fD(x.at))}${x.by ? ` <small>added by ${esc(x.by)}</small>` : ''}</dd></div></dl>
     <div class="ppl">${c.lines.map(l => `<div><span>${esc(uname(l.uid))} <small>${l.role === 'both' ? 'appointment + conversion' : l.role === 'appointment' ? 'appointment' : 'conversion'}</small></span><b>${money(l.amount, cu)}</b></div>`).join('')}</div>
     <footer>${cmActs(c, b.id)}${M ? `<button class="btn xs danger" data-act="cmdel1" data-id="${esc(c.id)}">Delete</button>` : ''}</footer></article>`; };
  const none = `<div class="empty">${all.length ? 'No commission matches these filters. <button class="lnk" data-act="cmclr">Clear filters</button>' : 'No commission yet — it appears here when a lead is marked converted.'}</div>`;
  const cards = `<div class="cmcs">${shown.map(card).join('') || none}</div>${L.length ? `<div class="cmtt"><b>Total${L.some(x => x.off) ? ' <span class="muted">without rejected and reversed</span>' : ''}</b>${[['Commission', 'total'], ['Client paid', 'got'], ['Earned now', 'earn'], ['Paid to team', 'paid'], ['Due now', 'due']].map(([l, k]) => `<span><small>${l}</small> <b>${T(k)}</b></span>`).join('')}${M ? `<span class="sp"></span><button class="btn xs" data-act="cmselall">${shown.length && shown.every(x => UI.cmSel.has(x.c.id)) ? 'Unselect all' : 'Select all'}</button>` : ''}</div>` : ''}`;
  return `<div class="rpx cmx"><div class="kpis rpk">${kpi(viewAll ? 'Total commission' : 'My commission', money(K.tot, cu), `${num(live.length)} conversion${live.length === 1 ? '' : 's'}`, 'blue')}${kpi('Pending approval', money(K.pend, cu), 'waiting for a decision', 'amber')}${kpi('Approved · not yet paid', money(K.appr, cu), 'can be paid to the team', 'purple')}${kpi('Paid', money(K.paid, cu), 'already paid to the team', 'green')}${kpi('Remaining to pay', money(Math.max(0, K.tot - K.paid), cu), `pending + approved · ${money(K.due, cu)} due now`, 'orange')}</div>
   ${wonTodo(b)}
   <div class="card p0 rpt c-blue"><div class="ch rph"><h2>Commissions</h2><span class="small muted">${n ? `${num(L.length)} of ${num(all.length)}` : num(all.length)}</span><span class="sp"></span><div class="seg cmv" role="group" aria-label="Layout">${[['cards', 'Cards'], ['table', 'Table']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}" data-act="cmview" data-v="${k}">${l}</button>`).join('')}</div>${CAN(b.id, 'comm.export') ? `<button class="btn sm" data-act="cmexp" data-id="${b.id}">${ic('down')}Export${n ? ' these' : ''}</button>` : ''}${M ? `<button class="btn sm" data-act="cmtrash" data-id="${b.id}">Deleted commissions</button>` : ''}</div>
    <div class="cmf"><div class="chips">${chips.map(k => `<button class="chip ${f.st === k ? 'on' : ''}" data-act="cmst" data-v="${esc(k)}">${esc(k || 'All')} <span class="n">${num(stN(k))}</span></button>`).join('')}</div>
     <div class="cmfr"><label class="cmfl grow"><small>Search</small><input class="inp sm search" type="search" placeholder="Lead, phone or person…" data-act="cmq" value="${esc(f.q)}"></label>
      ${viewAll ? sel('who', [['', 'Everyone'], ...people(b.id).map(u => [u.id, u.name])], 'Person') : ''}${sel('cmo', [['', 'Any month'], ...mos], 'Converted in')}${sel('mny', [['', 'Any'], ['due', 'Due to the team now'], ['wait', 'Client still has to pay'], ['full', 'Client paid in full'], ['paid', 'Paid to the team']], 'Money')}${bys.length ? sel('by', [['', 'Anyone'], ...bys.map(x => [x, x])], 'Added by') : ''}${sel('sort', CMSORT, 'Sort by')}${n ? '<button class="btn sm" data-act="cmclr">Clear filters</button>' : ''}</div></div>
    ${M && UI.cmSel.size ? `<div class="cmsb"><b>${UI.cmSel.size} selected</b><span class="sp"></span><button class="btn sm" data-act="cmselnone">Clear selection</button><button class="btn sm dangerfill" data-act="cmdel">Delete ${UI.cmSel.size}</button></div>` : ''}
    ${mode === 'cards' ? cards : `<div class="scroll"><table class="t tbl rsp cmt"><thead><tr>${M ? `<th class="ck"><input type="checkbox" class="cb" data-act="cmselall" ${shown.length && shown.every(x => UI.cmSel.has(x.c.id)) ? 'checked' : ''} aria-label="Select all"></th>` : ''}<th>Lead</th><th>Converted</th>${viewAll ? '<th class="r">Deal value</th>' : ''}<th>People</th><th class="r">Commission</th><th class="r" title="Money the client has paid so far, and what is still to come">Client paid</th><th class="r" title="Commission on the money the client has actually paid (rate × paid). The rest is earned when the client pays the remaining amount">Earned now</th><th class="r" title="Commission already paid to the team">Paid to team</th><th class="r" title="Commission earned so far (on money the client has paid) that has not been paid to the team yet">Due now</th><th>Status</th><th></th></tr></thead><tbody>
    ${shown.map(line).join('') || `<tr><td colspan="13"><div class="empty">${all.length ? 'No commission matches these filters. <button class="lnk" data-act="cmclr">Clear filters</button>' : 'No commission yet — it appears here when a lead is marked converted.'}</div></td></tr>`}</tbody>
    ${L.length ? `<tfoot><tr>${M ? '<th></th>' : ''}<th colspan="${viewAll ? 4 : 3}">Total${L.some(x => x.off) ? ' <span class="muted">without rejected and reversed</span>' : ''}</th><th class="r">${T('total')}</th><th class="r">${T('got')}</th><th class="r">${T('earn')}</th><th class="r">${T('paid')}</th><th class="r">${T('due')}</th><th colspan="2"></th></tr></tfoot>` : ''}</table></div>`}
    <p class="cmn">${L.length > 500 ? `The first 500 of ${num(L.length)} are shown — use the filters to see the others. ` : ''}Commission = deal value × <b>${CFG(b.id).commission.rate}%</b>, split ${CFG(b.id).commission.apptShare}% to whoever booked the appointment and ${100 - CFG(b.id).commission.apptShare}% to whoever closed it. Each deal keeps the rate from its conversion day.${M ? ` <button class="lnk" data-act="gotab" data-v="config">Change rate</button>` : ''}</p></div>
   ${cmMonth(b, all, viewAll)}
   ${F ? `<div class="card p0 rpt c-teal"><div class="ch rph"><h2>Financial summary</h2><span class="sp"></span><small class="muted">All time · conversion date basis</small></div><div class="fing">
     ${F.deal != null ? `<div><small>Final deal value (revenue)</small><b>${money(F.deal, cu)}</b><span>${F.conversions} active conversions</span></div>` : ''}
     ${F.budget != null ? `<div><small>Client budget (pipeline — not revenue)</small><b>${money(F.budget, cu)}</b><span>${F.leads} leads, added-date basis</span></div>` : ''}
     ${F.comm ? `<div><small>Appointment commission</small><b>${money(F.comm.appt, cu)}</b></div><div><small>Conversion commission</small><b>${money(F.comm.conv, cu)}</b><span>incl. combined appointment + conversion</span></div><div><small>Outstanding</small><b>${money(F.comm.outstanding, cu)}</b></div><div><small>Rejected / reversed</small><b>${money(F.comm.rejected + F.comm.reversed, cu)}</b></div>` : ''}</div></div>` : ''}</div>`;
}
/* Monthly commission: earned on money actually received in that month (advance in its month, the rest in the month it is received) */
function cmMonth(b, all, viewAll) {
  const cu = b.currency, mk = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const mName = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' }); };
  const B = new Map(), get = (k, uid) => { const id = k + '|' + uid; if (!B.has(id)) B.set(id, { k, uid, leads: 0, conv: 0, recv: 0, earn: 0 }); return B.get(id); };
  if (viewAll) rowsOf(b.id).forEach(r => { const t = leadDate(r); if (r.owner && t && RReport.isLead(r)) get(mk(t), r.owner).leads++; });
  const CV = new Map(V8L(S.convs).filter(c => c.bid === b.id && c.status === 'active').map(c => [c.id, c]));
  all.filter(c => !['Rejected', 'Reversed'].includes(c.status)).forEach(cm => {
    const cv = CV.get(cm.convId); if (!cv) return;
    const val = cv.value || cm.value || 0, init = cv.payInit || 0, rate = (cm.rate != null ? cm.rate : CFG(b.id).commission.rate) / 100;
    const pays = RReport.payments({ ...cv, value: val });
    cm.lines.forEach(l => { const sh = val && rate ? l.amount / (val * rate) : 0; if (cv.at && cv.by === l.uid) get(mk(cv.at), l.uid).conv++; if (sh) pays.forEach(([t, a]) => { const p = get(mk(t), l.uid); p.recv += a * sh; p.earn += a * rate * sh; }); });
  });
  const f = UI.cm, X = [...B.values()].filter(p => (!f.who || p.uid === f.who) && (!f.mo || p.k === f.mo));
  const months = [...new Set([...B.values()].map(p => p.k))].sort().reverse(), T = (L, k) => sum(L, p => p[k]);
  const cell = L => `${viewAll ? `<td class="num">${num(T(L, 'leads'))}</td>` : ''}<td class="num">${num(T(L, 'conv'))}</td><td class="num">${money(Math.round(T(L, 'recv')), cu)}</td><td class="num"><b>${money(Math.round(T(L, 'earn')), cu)}</b></td>`;
  const byMo = !f.mo, groups = byMo ? months.map(k => [mName(k), X.filter(p => p.k === k)]) : [...new Set(X.map(p => p.uid))].map(u => [uname(u), X.filter(p => p.uid === u)]);
  const G = groups.filter(([, L]) => L.length).sort((a, c) => byMo ? 0 : T(c[1], 'earn') - T(a[1], 'earn'));
  return `<div class="card p0 rpt c-purple"><div class="ch rph"><h2>Commission by month</h2><span class="sp"></span>
    <select class="sel sm" data-act="cmf" data-v="mo" aria-label="Month"><option value="">All months</option>${months.map(k => `<option value="${k}" ${f.mo === k ? 'selected' : ''}>${esc(mName(k))}</option>`).join('')}</select>
    ${viewAll ? `<select class="sel sm" data-act="cmf" data-v="who" aria-label="Person"><option value="">Everyone</option>${people(b.id).map(u => `<option value="${esc(u.id)}" ${f.who === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>` : ''}</div>
   <p class="hint" style="margin:0 12px 8px">Commission counts in the month the client's money is received. Half paid now → commission on that half this month; the rest counts in the month it is received.</p>
   <div class="scroll"><table class="t"><thead><tr><th>${byMo ? 'Month' : 'Person'}</th>${viewAll ? '<th class="num">Leads assigned</th>' : ''}<th class="num">Converted</th><th class="num">Received from clients</th><th class="num">Commission earned</th></tr></thead><tbody>
   ${G.length ? G.map(([n, L]) => `<tr><td>${esc(n)}</td>${cell(L)}</tr>`).join('') : `<tr><td colspan="5" class="muted">Nothing yet.</td></tr>`}
   </tbody>${G.length ? `<tfoot><tr><th>Total</th>${cell(X)}</tr></tfoot>` : ''}</table></div></div>`;
}
function loadFin(bid) { const x = UI.fin[bid]; if (x && (x.loading || Date.now() - x.at < 30000)) return; UI.fin[bid] = { ...(x || {}), loading: true, at: Date.now() }; api('GET', '/businesses/' + bid + '/finance').then(d => { UI.fin[bid] = { d, at: Date.now() }; if (['commissions', 'performance'].includes(R.tab)) render(); }).catch(() => { UI.fin[bid] = { at: Date.now() }; }); }
const PFR = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']];
function pfRange(k) { const t = sod(Date.now()), d = new Date(t); if (k === '30') return [t - 29 * DAY, t + DAY]; if (k === '90') return [t - 89 * DAY, t + DAY]; if (k === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), t + DAY]; if (k === 'year') return [new Date(d.getFullYear(), 0, 1).getTime(), t + DAY]; return [0, t + DAY]; }
function vPerf(b) {
  const st = UI.pf[b.id] || (UI.pf[b.id] = { r: '30' }), cu = b.currency;
  if (!st.d || st.k !== st.r) { if (!st.loading) { st.loading = true; const [fr, to] = pfRange(st.r); api('GET', `/businesses/${b.id}/perf?from=${fr}&to=${to}`).then(d => { st.d = d.people; st.k = st.r; st.loading = false; if (R.tab === 'performance') render(); }).catch(e => { st.loading = false; st.err = e.message; render(); }); } }
  const P = (st.d || []).slice().sort((a, c) => (c.converted - a.converted) || (c.appts - a.appts) || (c.assigned - a.assigned)), all = CAN(b.id, 'perf.viewAll');
  const tot = k => sum(P, p => p[k] || 0), money2 = x => x == null ? '<span class="muted">—</span>' : money(x, cu);
  return `<div class="ph"><div class="t"><p>Each person in three roles — <b>assigned</b> (leads they own), <b>appointment</b> (meetings they arranged) and <b>conversion</b> (deals they closed). Rates show the numbers behind them.</p></div><div class="row"><div class="seg" role="group">${PFR.map(([k, l]) => `<button class="${st.r === k ? 'on' : ''}" data-act="pfr" data-id="${b.id}" data-v="${k}">${l}</button>`).join('')}</div>${CAN(b.id, 'reports.export') ? `<button class="btn sm" data-act="pfexp" data-id="${b.id}">${ic('down')}Export</button>` : ''}</div></div>
   ${st.err ? `<div class="alert err">${esc(st.err)}</div>` : ''}
   <div class="kpis"><div class="kpi"><small>Appointments arranged</small><b>${num(tot('appts'))}</b><span>${num(tot('apptDone'))} completed</span></div><div class="kpi ok"><small>Conversions</small><b>${num(tot('converted'))}</b><span>${num(tot('convFromAppts'))} came from appointments</span></div><div class="kpi"><small>Follow-ups done</small><b>${num(tot('fuDone'))}</b><span>of ${num(tot('fuDue'))} due</span></div>${P.some(p => p.commTotal != null) ? `<div class="kpi"><small>Commission earned</small><b>${money(tot('commTotal'), cu)}</b><span>Pending, approved and paid</span></div>` : ''}</div>
   <div class="card tblc"><table class="t tbl perf"><thead><tr><th rowspan="2">Person</th><th colspan="3" class="grp">Assigned</th><th colspan="4" class="grp">Appointments</th><th colspan="3" class="grp">Conversions</th><th colspan="2" class="grp">Follow-ups</th><th colspan="3" class="grp">Commission</th></tr>
    <tr><th class="r">Leads</th><th class="r">Active</th><th class="r">Converted</th><th class="r">Arranged</th><th class="r">Completed</th><th>Attendance</th><th>Appt → conv</th><th class="r">Closed</th><th>Conversion rate</th><th class="r">Deal value</th><th class="r">Done</th><th>Completion</th><th class="r">Appointment</th><th class="r">Conversion</th><th class="r">Total</th></tr></thead><tbody>
    ${P.map(p => `<tr><td><b>${esc(p.name)}</b><br><small class="muted">${esc(ROLE_N[p.role] || p.role)}</small></td><td class="r">${num(p.assigned)}</td><td class="r">${num(p.active)}</td><td class="r">${num(p.convAssigned)}</td><td class="r">${num(p.appts)}</td><td class="r">${num(p.apptDone)}</td><td>${pct(p.attendance)}</td><td>${pct(p.apptToConv)}</td><td class="r"><b>${num(p.converted)}</b></td><td>${pct(p.convRate)}</td><td class="r">${money2(p.dealValue)}</td><td class="r">${num(p.fuDone)}</td><td>${pct(p.fuRate)}</td><td class="r">${money2(p.commAppt)}</td><td class="r">${money2(p.commConv == null ? null : p.commConv + (p.commBoth || 0))}</td><td class="r"><b>${money2(p.commTotal)}</b></td></tr>`).join('') || `<tr><td colspan="16"><div class="empty">${st.loading ? 'Loading…' : 'No activity in this period'}</div></td></tr>`}</tbody></table></div>
   <p class="hint">Date basis: appointments by appointment date · conversions and commission by conversion date · lost by closure date · follow-ups by due date. Conversion rate = converted ÷ (converted + lost). Attendance = completed ÷ (completed + cancelled + no-show). Combined (same person arranged and converted) commission is shown under Conversion.${all ? '' : ' You see only your own figures.'}</p>`;
}
function vPerms(b) {
  const P = b.perms || { role: {}, user: {} }, A2 = S.actions || [], groups = [...new Set(A2.map(a => a.group))], tab = UI.perm.tab, mem = S.users.filter(u => u.businessId === b.id && ['manager', 'staff', 'viewer'].includes(u.role));
  UI.permDraft = UI.permDraft && UI.permDraft.bid === b.id ? UI.permDraft : { bid: b.id, P: JSON.parse(JSON.stringify(P)) };
  const D = UI.permDraft.P; D.role = D.role || {}; D.user = D.user || {};
  const rv = (role, a) => { const x = (D.role[role] || {})[a.key]; return x === true || x === false ? x : role === 'staff' && staffDef(b, a.key) != null ? staffDef(b, a.key) : a.def[role]; }, isW = k => !/^(fin\.view|comm\.view|reports\.view|perf\.view|lead\.export|reports\.export|comm\.export)/.test(k);
  const roles = `<table class="t tbl pm"><thead><tr><th>Action</th><th>Manager</th><th>Team member</th><th>Viewer</th></tr></thead><tbody>${groups.map(g => `<tr class="gr"><td colspan="4">${esc(g)}</td></tr>${A2.filter(a => a.group === g).map(a => `<tr><td>${esc(a.label)}</td>${['manager', 'staff', 'viewer'].map(role => `<td><label class="sw"><input type="checkbox" data-act="pmrole" data-r="${role}" data-v="${a.key}" ${rv(role, a) ? 'checked' : ''} ${role === 'viewer' && isW(a.key) ? 'disabled title="Viewers are read-only"' : ''}></label></td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table>`;
  const who = UI.perm.who || (mem[0] || {}).id, wu = U(who);
  const users = wu ? `<div class="row" style="margin-bottom:8px"><label class="f" style="min-width:260px">Person<select class="sel" data-act="pmwho">${mem.map(u => `<option value="${esc(u.id)}" ${u.id === who ? 'selected' : ''}>${esc(u.name)} · ${esc(ROLE_N[u.role])}</option>`).join('')}</select></label><span class="hint">Choose <b>Role default</b> to follow the ${esc(ROLE_N[wu.role])} setting, or override it for this person only.</span></div>
   <table class="t tbl pm"><thead><tr><th>Action</th><th>Role default</th><th>This person</th></tr></thead><tbody>${groups.map(g => `<tr class="gr"><td colspan="3">${esc(g)}</td></tr>${A2.filter(a => a.group === g).map(a => { const o = (D.user[who] || {})[a.key], dis = wu.role === 'viewer' && isW(a.key); return `<tr><td>${esc(a.label)}</td><td>${rv(wu.role, a) ? '<span class="pill ok">Allowed</span>' : '<span class="pill">Off</span>'}</td><td><select class="sel sm" data-act="pmuser" data-u="${esc(who)}" data-v="${a.key}" ${dis ? 'disabled' : ''}><option value="">Role default</option><option value="1" ${o === true ? 'selected' : ''}>Allow</option><option value="0" ${o === false ? 'selected' : ''}>Deny</option></select></td></tr>`; }).join('')}`).join('')}</tbody></table>` : '<div class="empty">Add team members first.</div>';
  const shs = sheetsOf(b.id);
  const fields = `<p class="hint" style="margin-bottom:8px">Choose per sheet who can see or edit each column (hidden columns never leave the server). Finance fields follow the Finance permissions above: without “View client budget” / “View final deal value” those values are removed before data is sent.</p><div class="list">${shs.map(s => `<div class="li"><span class="ni">${ic('n_sheet')}</span><div class="tx"><b>${esc(s.name)}</b><small>${esc(s.category)} · ${Object.keys(s.colPerm || {}).length} column rules</small></div><button class="btn xs" data-act="colperm" data-id="${s.id}">Column access</button><button class="btn xs" data-act="access" data-id="${s.id}">Sheet access</button></div>`).join('')}</div>`;
  return `<div class="ph"><div class="t"><p>Decide exactly what each role and each person can do. Everything is checked again on the server — hiding a button here is never the only protection.</p></div><div class="row"><div class="seg" role="group">${[['emp', 'Employee access'], ['roles', 'Roles'], ['users', 'People'], ['fields', 'Sheets & fields']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="pmtab" data-v="${k}">${l}</button>`).join('')}</div>${!['fields', 'emp'].includes(tab) ? `<button class="btn" data-act="pmreset" data-id="${b.id}">Discard</button><button class="btn pri" data-act="pmsave" data-id="${b.id}">Save permissions</button>` : ''}</div></div>
   <div class="alert info" style="margin-bottom:10px">Business admins always have full access to their business${(b.ownerCan || {}).approve === false ? ', except commission approval (turned off by RAREVO)' : ''}. Viewers can never be given actions that change data.</div>
   ${canManage(b.id) ? `<div class="card" style="margin-bottom:12px">${optSee(b)}${optSheets(b)}${optUpd(b)}</div>` : ''}
   ${tab === 'emp' ? vEmp(b) : `<div class="card tblc">${tab === 'roles' ? roles : tab === 'users' ? users : fields}</div>`}`;
}
const LISTN = { status: 'Lead status', prio: 'Priority', apptStatus: 'Appointment status', apptOutcome: 'Appointment outcome', meetType: 'Meeting type', convType: 'Conversion type', lostReason: 'Lost reason', fuType: 'Follow-up type' };
function vCfg(b) {
  if (!canManage(b.id)) { const C = CFG(b.id); return `<div class="ph"><div class="t"><p>Add, rename or reorder the Status and Priority options for this business. One option per line.</p></div><div class="row"><button class="btn pri" data-act="cfgsave" data-id="${b.id}">Save options</button></div></div>
   <div class="card stack"><div class="cfl">${[['status', 'Lead status'], ['prio', 'Priority']].map(([k, l]) => `<label class="f">${l}<textarea class="inp" data-cl="${k}" rows="9">${esc((C[k] || []).join('\n'))}</textarea></label>`).join('')}</div></div>`; }
  const C = CFG(b.id), c = C.commission, sup = isSuper(), oc = b.ownerCan || {}, canComm = sup || oc.commission === true;
  return `<div class="ph"><div class="t"><p>${sup ? 'As RAREVO admin you also decide what the business admin may change.' : 'Changes apply to new records; existing commission keeps its snapshot.'}</p></div><div class="row"><button class="btn" data-act="cfgreset" data-id="${b.id}">Reset to defaults</button><button class="btn pri" data-act="cfgsave" data-id="${b.id}">Save configuration</button></div></div>
   <div class="g2"><div class="stack"><div class="card stack"><div class="ch"><h2>${ic('rupee')}Commission</h2><span class="sp"></span><span class="pill">${C.commSource === 'business' ? 'Business setting' : C.commSource === 'global' ? 'RAREVO default' : 'Default'}</span></div>
     ${canComm ? '' : '<div class="alert info" style="margin:0">Commission settings for this business are managed by RAREVO.</div>'}
     <div class="form"><label class="f">Commission rate (% of final deal value)<input class="inp" type="number" min="0" max="100" step="0.5" id="cfRate" value="${c.rate}" ${canComm ? '' : 'disabled'}></label>
      <label class="f">Appointment POC share (%)<input class="inp" type="number" min="0" max="100" step="1" id="cfAp" value="${c.apptShare}" ${canComm ? '' : 'disabled'} data-act="cfap"></label>
      <label class="f">Conversion POC share (%)<input class="inp" id="cfCv" value="${100 - c.apptShare}" readonly title="Always 100 − appointment share"></label>
      <label class="f">No appointment POC<select class="sel" id="cfFb" ${canComm ? '' : 'disabled'}><option value="conv" ${c.fallback === 'conv' ? 'selected' : ''}>Conversion POC gets 100%</option><option value="keep" ${c.fallback === 'keep' ? 'selected' : ''}>Pay only the conversion share</option></select></label>
      <label class="sw full"><input type="checkbox" id="cfApr" ${c.approval ? 'checked' : ''} ${canComm ? '' : 'disabled'}>New commission needs approval before it can be paid</label></div>
     <p class="hint">Example: deal ₹1,00,000 at ${c.rate}% = ${money(100000 * c.rate / 100, b.currency)} → appointment ${money(1000 * c.rate * c.apptShare / 100, b.currency)} · conversion ${money(1000 * c.rate * (100 - c.apptShare) / 100, b.currency)}. If the same person arranged and converted, they get one combined payment. Changing these settings never changes commission already calculated.</p></div>
    ${sup ? `<div class="card stack"><h2>${ic('lock')}What the business admin may change</h2><label class="sw"><input type="checkbox" id="ocComm" ${oc.commission === true ? 'checked' : ''}>Change commission settings</label><label class="sw"><input type="checkbox" id="ocApr" ${oc.approve !== false ? 'checked' : ''}>Approve commission and record payments</label></div>` : ''}
    <div class="card stack"><h2>${ic('bell')}Notifications</h2>${[['fu', 'Follow-up reminders'], ['appt', 'Appointment reminders'], ['overdue', 'Overdue follow-up alerts'], ['conv', 'New conversion'], ['commApproval', 'Commission waiting for approval'], ['payment', 'Commission payment recorded']].map(([k, l]) => `<label class="sw"><input type="checkbox" data-nt="${k}" ${C.notify[k] !== false ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
   <div class="card stack"><h2>${ic('menu')}Lists</h2><p class="hint">One option per line. Used in appointments, conversions and follow-ups.</p><div class="cfl">${Object.entries(LISTN).map(([k, l]) => `<label class="f">${l}<textarea class="inp" data-cl="${k}" rows="6">${esc((C[k] || []).join('\n'))}</textarea></label>`).join('')}</div></div></div>`;
}
/* ---------- follow-ups calendar view ---------- */
function vFuCal(bid) { return calMonth('fu' + bid, S.rows.filter(r => r.businessId === bid && r.followUp && !r.fuDone && (canEdit(r) || isViewer())).map(r => ({ at: r.followUp, label: r.name || 'Lead', id: r.id, cls: r.followUp < Date.now() ? 'err' : 'info' }))); }
/* ---------- actions ---------- */
Object.assign(A, {
  apnew: el => apModal(el.dataset.id), apedit: el => apModal(el.dataset.r, el.dataset.id),
  apsave: el => run(async () => {
    const rid = el.dataset.id, aid = el.dataset.a, at = pDT(v('apAt')); if (!at) throw new Error('Choose the date and time');
    const body = { at, type: v('apTy'), status: v('apSt'), outcome: v('apOu'), location: v('apLo'), notes: v('apNo') }; if ($('#apBy')) body.by = v('apBy'); if (aid) body.reason = v('apRe');
    const a = aid ? await api('PUT', '/appts/' + aid, body) : await api('POST', '/appts', { rid, ...body });
    putIn('appts', a); closeModal(); delete UI.rv8[rid]; detail(rid); toast(aid ? 'Appointment updated' : 'Appointment arranged', 'Appointed by ' + uname(a.by));
  }),
  apdel: el => { const a = V8L(S.appts).find(x => x.id === el.dataset.id); if (!a) return; confirmBox('Delete appointment', `Delete the appointment with ${(RW(a.rid) || {}).name || 'this lead'} on ${fDT(a.at)}? This cannot be undone.`, 'apdel2', { id: a.id }); },
  apdel2: el => run(async () => { const id = el.dataset.id, a = V8L(S.appts).find(x => x.id === id); await api('DELETE', '/appts/' + id); S.appts = V8L(S.appts).filter(x => x.id !== id); if (a) delete UI.rv8[a.rid]; closeModal(); render(); toast('Appointment deleted'); }),
  cvnew: el => cvModal(el.dataset.id), cvfix: el => cvModal(el.dataset.r, el.dataset.id),
  cvsave: el => run(async () => {
    const rid = el.dataset.id, cid = el.dataset.c, val = +v('cvVal');
    let res;
    if (cid) { const body = { reason: v('cvRe'), notes: v('cvNo') }; if (!$('#cvVal').disabled) body.value = val; if (!$('#cvBy').disabled) body.by = v('cvBy'); if (!$('#cvAp').disabled) body.apptBy = v('cvAp'); res = await api('PUT', '/convs/' + cid, { ...body, ...cvPlan() }); }
    else { if (!(val > 0)) throw new Error('Enter the final deal value'); res = await api('POST', '/convs', { rid, value: val, by: v('cvBy'), apptBy: v('cvAp'), at: (v('cvAt') && v('cvAt') !== ymd(Date.now()) ? pD(v('cvAt')) : Date.now()), type: v('cvTy'), notes: v('cvNo'), ...cvPlan() }); }
    if (res.conv) putIn('convs', res.conv); if (res.comm) putIn('comms', res.comm); if (res.row) putRow(res.row);
    closeModal(); delete UI.rv8[rid]; UI.fin = {}; UI.pf = {}; if (R.page === 'biz' && ['clients', 'commissions'].includes(R.tab)) render(); else detail(rid); toast(cid ? 'Conversion corrected' : 'Converted 🎉', res.comm ? 'Commission ' + money(res.comm.total, cur((RW(rid) || {}).businessId)) + ' · ' + res.comm.status : '');
  }),
  cvplan: el => { const r = RW(el.dataset.r), c = ((UI.rv8[el.dataset.r] || {}).convs || V8L(S.convs)).find(x => x.id === el.dataset.id); if (!c) return;
    modal('Payment plan — ' + (r.name || ''), `<div class="form"><label class="f">Deadline (delivery)<input class="inp" type="date" id="cvDl" value="${c.deadline ? ymd(c.deadline) : ''}"></label><label class="f">Project status<select class="sel" id="cvPj">${PROJ.map(x => `<option ${(c.proj || 'Not started') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
     <label class="f">Completed on (when Delivered)<input class="inp" type="datetime-local" id="cvDone" value="${c.doneAt ? inDT(c.doneAt) : ''}"></label>
     <label class="f">Client budget (₹)<input class="inp" type="number" min="0" id="cvBud" value="${r && r.budget != null ? r.budget : ''}" placeholder="What the client planned to spend"></label>
     <label class="f">Initial payment (₹)<input class="inp" type="number" min="0" id="cvP1" value="${c.payInit ?? ''}"></label><label class="f">Initial payment date<input class="inp" type="date" id="cvP1d" value="${c.payInitAt ? ymd(c.payInitAt) : ''}"></label>
     <label class="f">Remaining payment (₹)<input class="inp" type="number" min="0" id="cvP2" value="${c.payRem ?? ''}" placeholder="Auto: deal − initial"></label><label class="f">Remaining payment date<input class="inp" type="date" id="cvP2d" value="${c.payRemAt ? ymd(c.payRemAt) : ''}"></label>${mFields(c)}</div>`,
     `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvplango" data-id="${c.id}" data-r="${el.dataset.r}">Save</button>`);
    const p1 = $('#cvP1'), p2 = $('#cvP2'), fill = () => { if (!p2 || p2.dataset.typed || !c.value) return; p2.value = p1.value === '' ? '' : Math.max(0, c.value - (+p1.value || 0)); };
    if (p2) p2.addEventListener('input', e => { if (e.isTrusted) p2.dataset.typed = p2.value === '' ? '' : '1'; }); if (p1) { p1.addEventListener('input', fill); if (p2 && p2.value === '') fill(); } },
  cvplango: el => run(async () => { const res = await api('PUT', '/convs/' + el.dataset.id + '/plan', { ...cvPlan(), ...($('#cvPj') ? { proj: v('cvPj'), doneAt: v('cvDone') ? pDT(v('cvDone')) : null } : {}) }); putIn('convs', res.conv); const rr = RW(el.dataset.r), bv = $('#cvBud') ? (v('cvBud') === '' ? null : +v('cvBud')) : undefined; if (rr && bv !== undefined && bv !== (rr.budget ?? null)) { try { putRow(await api('PUT', '/rows/' + rr.id, { budget: bv })); } catch (e) { toast(e.message, '', 1); } } closeModal(); delete UI.rv8[el.dataset.r]; if (R.tab === 'clients') render(); else detail(el.dataset.r); }, 'Payment plan saved'),
  cvrev: el => modal('Reverse conversion', `<p class="hint">The lead goes back to open and its commission is marked Reversed (kept in history). Paid amounts are not deleted.</p><label class="f">Reason *<input class="inp" id="rvRe" placeholder="e.g. Client cancelled the order"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="cvrevgo" data-id="${el.dataset.id}" data-r="${el.dataset.r}">Reverse</button>`),
  cvrevgo: el => run(async () => { const res = await api('POST', '/convs/' + el.dataset.id + '/reverse', { reason: v('rvRe') }); putIn('convs', res.conv); V8L(S.comms).forEach(c => { if (c.convId === el.dataset.id) c.status = 'Reversed'; }); v8dirty(); closeModal(); delete UI.rv8[el.dataset.r]; UI.fin = {}; UI.pf = {}; detail(el.dataset.r); toast('Conversion reversed'); }),
  cmok: el => run(async () => { const c = await api('POST', '/comms/' + el.dataset.id + '/approve'); putIn('comms', c); UI.rv8 = {}; UI.fin = {}; closeModal(); render(); }, 'Commission approved'),
  cmno: el => modal('Reject commission', `<label class="f">Reason *<input class="inp" id="rjRe" placeholder="Why is this commission rejected?"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="cmnogo" data-id="${el.dataset.id}">Reject</button>`),
  cmnogo: el => run(async () => { const c = await api('POST', '/comms/' + el.dataset.id + '/reject', { reason: v('rjRe') }); putIn('comms', c); UI.rv8 = {}; UI.fin = {}; closeModal(); render(); }, 'Commission rejected'),
  cmpay: el => { const cm = findComm(el.dataset.id); if (!cm) return; const due = cm.total - sum(cm.payments || [], p => p.amount); modal('Record commission payment', `<div class="form"><label class="f">Amount *<input class="inp" type="number" min="0" id="pyAmt" value="${Math.round(due * 100) / 100}"></label><label class="f">Paid on<input class="inp" type="date" id="pyAt" value="${ymd(Date.now())}"></label><label class="f full">Reference (UPI / bank / cheque)<input class="inp" id="pyRef"></label></div><p class="hint">Still due: ${money(due, cur(cm.bid))}. Partial payments are allowed.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cmpaygo" data-id="${cm.id}">Record payment</button>`); },
  cmpaygo: el => run(async () => { const c = await api('POST', '/comms/' + el.dataset.id + '/pay', { amount: +v('pyAmt'), at: pD(v('pyAt')) || Date.now(), ref: v('pyRef') }); putIn('comms', c); UI.rv8 = {}; UI.fin = {}; UI.pf = {}; closeModal(); render(); toast('Payment recorded', c.status); }),
  cmhist: el => cmHist(el.dataset.id),
  cmexp: el => { const b = B(el.dataset.id), L = cmList(b.id).map(x => x.c); download(`commission-${b.slug || b.id}-${ymd(Date.now())}.csv`, toCsv(['Lead', 'Conversion date', 'Final deal value', 'Rate %', 'Appointment share %', 'Conversion share %', 'Person', 'Role', 'Amount', 'Total commission', 'Paid', 'Status'], L.flatMap(c => { const cv = V8L(S.convs).find(x => x.id === c.convId) || {}; return c.lines.map(l => [(RW(c.rid) || {}).name || '', fD(cv.at || c.createdAt), c.value ?? '', c.rate, c.apptShare ?? '', c.convShare ?? '', uname(l.uid), l.role, l.amount, c.total, sum(c.payments || [], p => p.amount), c.status]); }))); },
  apview: el => { UI.apView = el.dataset.v; render(); }, apf: () => {}, cmf: () => {},
  calm: el => { const k = el.dataset.k, d = new Date(UI.calM[k] || Date.now()); if (+el.dataset.v === 0) UI.calM[k] = Date.now(); else { d.setDate(1); d.setMonth(d.getMonth() + +el.dataset.v); UI.calM[k] = d.getTime(); } render(); },
  pfr: el => { UI.pf[el.dataset.id] = { r: el.dataset.v }; render(); },
  pfexp: el => { const st = UI.pf[el.dataset.id] || {}, L = st.d || []; download(`poc-performance-${ymd(Date.now())}.csv`, toCsv(['Person', 'Role', 'Assigned leads', 'Active', 'Converted (assigned)', 'Appointments arranged', 'Completed', 'Attendance n', 'Attendance d', 'Conversions closed', 'Conversion rate n', 'Conversion rate d', 'Deal value', 'Follow-ups done', 'Follow-ups due', 'Appointment commission', 'Conversion commission', 'Combined commission', 'Total commission'], L.map(p => [p.name, p.role, p.assigned, p.active, p.convAssigned, p.appts, p.apptDone, (p.attendance || [])[0] ?? '', (p.attendance || [])[1] ?? '', p.converted, (p.convRate || [])[0] ?? '', (p.convRate || [])[1] ?? '', p.dealValue ?? '', p.fuDone, p.fuDue, p.commAppt ?? '', p.commConv ?? '', p.commBoth ?? '', p.commTotal ?? '']))); },
  pmtab: el => { UI.perm.tab = el.dataset.v; render(); },
  pmreset: () => { UI.permDraft = null; render(); },
  pmsave: el => run(async () => { const r = await api('PUT', '/businesses/' + el.dataset.id + '/perms', UI.permDraft.P); putBiz(r.business); UI.permDraft = null; S = await api('GET', '/bootstrap'); render(); }, 'Permissions saved'),
  cfgsave: el => run(async () => {
    const b = B(el.dataset.id), body = canManage(el.dataset.id) ? { notify: {} } : {}; $$('[data-cl]').forEach(t => { body[t.dataset.cl] = t.value.split('\n').map(x => x.trim()).filter(Boolean); }); $$('[data-nt]').forEach(t => { body.notify[t.dataset.nt] = t.checked; });
    if ($('#cfRate') && !$('#cfRate').disabled) body.commission = { rate: +v('cfRate'), apptShare: +v('cfAp'), fallback: v('cfFb'), approval: v('cfApr') };
    if ($('#ocComm')) body.ownerCan = { commission: v('ocComm'), approve: v('ocApr') };
    const r = await api('PUT', '/businesses/' + b.id + '/cfg', body); S.cfg[b.id] = r.cfg; putBiz(r.business); render();
  }, 'Configuration saved'),
  cfgreset: el => confirmBox('Reset configuration?', 'Lists, commission and notifications go back to the RAREVO defaults. Existing commission is not changed.', 'cfgresetgo', { id: el.dataset.id }),
  cfgresetgo: el => run(async () => { const r = await api('PUT', '/businesses/' + el.dataset.id + '/cfg', { reset: true }); S.cfg[el.dataset.id] = r.cfg; putBiz(r.business); closeModal(); render(); }, 'Reset to defaults'),
  vw: el => { const g = gs(el.dataset.g); g.vw = el.dataset.v; softRender(); },
  vwsave: el => { const g = gs(el.dataset.g); modal('Save this view', `<label class="f">View name<input class="inp" id="vwN" placeholder="e.g. Hot leads this week"></label><p class="hint">Saves the current quick view, status, POC, source and search.</p>${canWork(el.dataset.id) ? `<div class="row" style="margin-top:6px"><span class="small muted">Share with</span>${[['manager', 'Managers'], ['staff', 'Team members'], ['viewer', 'Viewers']].map(([k, l]) => `<label class="sw small"><input type="checkbox" class="vwr" value="${k}">${l}</label>`).join('')}</div>` : ''}`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="vwsavego" data-id="${el.dataset.id}" data-g="${esc(el.dataset.g)}">Save view</button>`); void g; },
  vwsavego: el => run(async () => { const b = B(el.dataset.id), g = gs(el.dataset.g), n = v('vwN').trim(); if (!n) throw new Error('Give the view a name'); const mine = (b.views || []).filter(x => x.owner === S.me.id); const nv = { id: 'vw' + Date.now().toString(36), name: n, f: { vw: g.vw && !g.vw.startsWith('cv:') ? g.vw : '', st: g.st || '', ow: g.ow || '', src: g.src || '', q: g.q || '' }, roles: $$('.vwr').filter(x => x.checked).map(x => x.value) }; const r = await api('PUT', '/businesses/' + b.id + '/views', { views: [...mine, nv] }); b.views = r.views; g.vw = 'cv:' + nv.id; closeModal(); render(); }, 'View saved'),
  vwdel: el => run(async () => { const b = B(el.dataset.id), mine = (b.views || []).filter(x => x.owner === S.me.id && x.id !== el.dataset.v); const r = await api('PUT', '/businesses/' + b.id + '/views', { views: mine }); b.views = r.views; render(); }, 'View deleted'),
});
document.addEventListener('input', e => { const d = e.target.dataset; if (!d) return; if (d.act === 'apq' || d.act === 'cmq') { (d.act === 'apq' ? UI.ap : UI.cm).q = e.target.value; const pos = e.target.selectionStart; render(); const n = $(`[data-act="${d.act}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } } if (d.act === 'cfap') { const c = $('#cfCv'); if (c) c.value = 100 - (+e.target.value || 0); } });
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset; if (!d) return;
  if (d.act === 'apf') { UI.ap[d.v] = el.value; render(); } else if (d.act === 'cmf') { UI.cm[d.v] = el.value; render(); }
  else if (d.act === 'pmuser') { const D = UI.permDraft.P; D.user[d.u] = D.user[d.u] || {}; if (el.value === '') delete D.user[d.u][d.v]; else D.user[d.u][d.v] = el.value === '1'; }
  else if (d.act === 'pmrole') { const D = UI.permDraft.P; D.role[d.r] = D.role[d.r] || {}; D.role[d.r][d.v] = el.checked; }
  else if (d.act === 'pmwho') { UI.perm.who = el.value; render(); }
  else if (d.act === 'v8budget') run(async () => { const r = await api('PUT', '/rows/' + d.id, { budget: el.value === '' ? null : +el.value }); putRow(r); }, 'Client budget saved');
});

/* ---------- v8.1 Employee access: one screen per person — row actions, sheets, and every column (hidden / view / edit) ---------- */
const EA_LVL = [['hide', 'Hidden'], ['view', 'View'], ['edit', 'Edit']];
function eaLoad(b, uid) {
  const t = U(uid), P = b.perms || {}, o = { bid: b.id, uid, perms: { ...((P.user || {})[uid] || {}) }, master: mLevel(b, uid), sheets: {}, cols: {}, open: (UI.ea && UI.ea.open) || {} };
  sheetsOf(b.id).forEach(s => { const a = s.access || {}; o.sheets[s.id] = (a.edit || []).includes(uid) ? 'edit' : (a.view || []).includes(uid) ? 'view' : 'none'; o.cols[s.id] = {}; Object.entries(s.colPerm || {}).forEach(([k, cp]) => { if (cp.user && cp.user[uid]) o.cols[s.id][k] = cp.user[uid]; }); });
  void t; return o;
}
function eaRoleDef(b, role, a) { const x = (((b.perms || {}).role || {})[role] || {})[a.key]; return x === true || x === false ? x : role === 'staff' && staffDef(b, a.key) != null ? staffDef(b, a.key) : a.def[role]; }
function eaCols(s) { const hid = new Set(s.hidden || []); return [...['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'followUp', 'closed', 'price', 'budget', 'notes'].filter(k => !hid.has(k)).map(k => [k, (s.labels && s.labels[k]) || BLABEL[k]]), ...s.columns.map(c => ['d:' + c.id, c.name])]; }
function eaColDef(s, k, role) { const cp = (s.colPerm || {})[k] || {}; let l = (cp.role || {})[role] || 'edit'; if (cp.lock && l === 'edit') l = 'view'; return l; }
function vEmp(b) {
  const mem = S.users.filter(u => u.businessId === b.id && ['manager', 'staff', 'viewer'].includes(u.role));
  if (!mem.length) return '<div class="card"><div class="empty">Add team members first (People → Team & access).</div></div>';
  const uid = (UI.ea && UI.ea.bid === b.id && mem.some(m => m.id === UI.ea.uid)) ? UI.ea.uid : (UI.perm.who && mem.some(m => m.id === UI.perm.who) ? UI.perm.who : mem[0].id);
  if (!UI.ea || UI.ea.bid !== b.id || UI.ea.uid !== uid) UI.ea = eaLoad(b, uid);
  const E = UI.ea, t = U(uid), ro = t.role === 'viewer', A2 = S.actions || [], groups = [...new Set(A2.map(a => a.group))], isW = k => !/^(fin\.view|comm\.view|reports\.view|perf\.view|lead\.export|reports\.export|comm\.export)/.test(k);
  const eff = a => { const o = E.perms[a.key]; return ro && isW(a.key) ? false : o === true || o === false ? o : eaRoleDef(b, t.role, a); };
  const acts = groups.map(g => `<div class="eag"><div class="eagt">${esc(g)}</div>${A2.filter(a => a.group === g).map(a => { const o = E.perms[a.key], dis = ro && isW(a.key); return `<label class="ear ${o === true || o === false ? 'ovr' : ''}"><span class="sw"><input type="checkbox" data-act="eaact" data-v="${a.key}" ${eff(a) ? 'checked' : ''} ${dis ? 'disabled' : ''}></span><span class="eal">${esc(a.label)}</span>${o === true || o === false ? `<button class="lnk small" data-act="eadef" data-v="${a.key}" title="Go back to the ${esc(ROLE_N[t.role])} default">custom · reset</button>` : `<small class="muted">${dis ? 'read-only' : 'role default'}</small>`}</label>`; }).join('')}</div>`).join('');
  const sheets = sheetsOf(b.id).map(s => {
    const lvl = E.sheets[s.id], open = E.open[s.id], cols = eaCols(s), own = S.rows.some(r => r.sheetId === s.id && r.owner === uid);
    return `<div class="eas"><div class="eash"><button class="lnk" data-act="eaopen" data-id="${s.id}">${ic(open ? 'down' : 'n_sheet')}<b>${esc(s.name)}</b> <small class="muted">${esc(s.category)} · ${cols.length} columns</small></button><span class="sp"></span>
      ${t.role === 'manager' ? '<small class="muted">Managers open every sheet · set columns below</small>' : `<div class="seg sm" role="group" aria-label="Sheet access">${[['none', 'No access'], ['view', 'View'], ['edit', 'Edit']].map(([k, l]) => `<button class="${lvl === k ? 'on' : ''}" data-act="easheet" data-id="${s.id}" data-v="${k}" ${ro && k === 'edit' ? 'disabled' : ''}>${l}</button>`).join('')}</div>`}</div>
      ${lvl === 'none' && own ? '<p class="hint" style="margin:4px 0 0">No sheet access, but they still see the leads assigned to them in this sheet.</p>' : ''}
      ${open ? `<div class="eacols"><div class="row small" style="margin:6px 0"><span class="muted">Set all columns:</span>${EA_LVL.map(([k, l]) => `<button class="btn xs" data-act="eaall" data-id="${s.id}" data-v="${k}" ${ro && k === 'edit' ? 'disabled' : ''}>${l}</button>`).join('')}<button class="btn xs" data-act="eaall" data-id="${s.id}" data-v="">Role default</button></div>
       <table class="t tbl eact"><thead><tr><th>Column</th>${EA_LVL.map(([, l]) => `<th>${l}</th>`).join('')}<th></th></tr></thead><tbody>${cols.map(([k, l]) => { const cur = E.cols[s.id][k], d = eaColDef(s, k, t.role), v2 = cur || d, eff2 = ro && v2 === 'edit' ? 'view' : v2; return `<tr><td>${esc(l)}${['price', 'budget'].includes(k) ? ' <small class="muted">(also needs Finance permission)</small>' : ''}</td>${EA_LVL.map(([x]) => `<td><input type="radio" name="ea-${s.id}-${esc(k)}" data-act="eacol" data-id="${s.id}" data-k="${esc(k)}" value="${x}" ${eff2 === x ? 'checked' : ''} ${(ro && x === 'edit') || (k === 'name' && x === 'hide') ? 'disabled' : ''} aria-label="${esc(l)} ${x}"></td>`).join('')}<td>${cur ? `<button class="lnk small" data-act="eacoldef" data-id="${s.id}" data-k="${esc(k)}">custom · reset</button>` : '<small class="muted">default</small>'}</td></tr>`; }).join('')}</tbody></table></div>` : ''}</div>`;
  }).join('');
  // who opens the master sheet: everybody at a glance; press a name to change it
  const ML = { none: ['No access', 'err'], view: ['View', 'info'], edit: ['Edit', 'ok'] }, ownB = b.staffAll !== true, adm = S.users.filter(u => u.businessId === b.id && u.role === 'owner' && !u.disabled);
  const mWhat = u => u.role === 'manager' ? 'all leads' : mLevel(b, u.id) === 'none' ? 'the menu is hidden' : u.role === 'staff' && ownB ? 'only their own leads' : 'all leads';
  const who = `<div class="card eam"><div class="ch"><h2>${ic('n_sheet')}Who can open the master sheet</h2><span class="sp"></span><small class="muted">Press a name to change it</small></div><div class="eaml">${adm.map(u => `<div class="eamp"><span class="tx"><b>${esc(u.name)}</b><small>Business admin · all leads</small></span><span class="pill ok">Always</span></div>`).join('')}${mem.map(u => { const l = mLevel(b, u.id); return `<button class="eamp ${u.id === uid ? 'on' : ''}" data-act="eapick" data-id="${esc(u.id)}" aria-pressed="${u.id === uid}"><span class="tx"><b>${esc(u.name)}</b><small>${esc(ROLE_N[u.role])} · ${mWhat(u)}</small></span><span class="pill ${ML[l][1]}">${u.role === 'manager' ? 'Always' : ML[l][0]}</span></button>`; }).join('')}</div></div>`;
  const mrow = `<div class="eas eamr"><div class="eash"><span class="eamt">${ic('n_sheet')}<b>Master sheet</b> <small class="muted">every sheet together${t.role === 'staff' && ownB ? ' · only their own leads' : ''}</small></span><span class="sp"></span>${t.role === 'manager' ? '<small class="muted">Managers always open the master sheet</small>' : `<div class="seg sm" role="group" aria-label="Master sheet access">${[['none', 'No access'], ['view', 'View'], ['edit', 'Edit']].map(([k, l]) => `<button class="${E.master === k ? 'on' : ''}" aria-pressed="${E.master === k}" data-act="eamaster" data-v="${k}" ${ro && k === 'edit' ? 'disabled' : ''}>${l}</button>`).join('')}</div>`}</div>
    ${t.role === 'manager' ? '' : `<p class="hint" style="margin:4px 0 0">${E.master === 'none' ? (t.role === 'staff' && ownB && b.staffSheets === false ? `<b class="warn-t">${esc(t.name)} then has no sheet at all</b>, because “Assigned leads in sheets” is set to Master sheet only. Follow-ups and My day still show their leads.` : 'The master sheet disappears from their menu. They still see their own leads in the sheets.') : E.master === 'view' ? 'They can open and read it. Changes are made in the sheets they may edit.' : t.role === 'staff' && ownB ? 'They can open it and update their own leads there.' : 'They can open it and change every row.'}</p>`}</div>`;
  return `${who}<div class="card stack"><div class="row eawho"><label class="f" style="min-width:280px;margin:0">Employee<select class="sel" data-act="eawho">${mem.map(u => `<option value="${esc(u.id)}" ${u.id === uid ? 'selected' : ''}>${esc(u.name)} · ${esc(ROLE_N[u.role])}</option>`).join('')}</select></label><span class="hint" style="flex:1">Choose what <b>${esc(t.name)}</b> can do with rows, which sheets they open, and which columns they can see or edit. Changes are checked on the server.</span>${(() => { const pk = o => JSON.stringify([o.perms, o.sheets, o.cols, o.master]), dirty = pk(E) !== pk(eaLoad(b, uid)); /* strong colour only when something changed */ return `${dirty ? '<span class="small" style="color:#dc2626;font-weight:600;align-self:center">● Unsaved changes</span>' : ''}<button class="btn" data-act="eareset" ${dirty ? '' : 'disabled'}>Discard</button><button class="btn ${dirty ? 'pri' : ''}" data-act="easave" data-id="${b.id}" ${dirty ? '' : 'disabled title="Nothing changed yet"'}>Save access for ${esc(t.name.split(' ')[0])}</button>`; })()}</div>
   ${t.role === 'staff' ? (() => { const has = k => { const a = A2.find(x => x.key === k); return a ? eff(a) : false; }, lv = has('lead.clear') && has('lead.who') ? 2 : has('lead.who') ? 1 : has('lead.clear') ? -1 : 0; return `<div class="row eafl"><div style="flex:1;min-width:240px"><b>${esc(t.name)} can change on their leads</b><div class="hint">${UPD_TX[lv] || 'Set with the two switches below.'} Leads you give them open for them by themselves. Only the admin deletes leads.</div></div><div class="seg" role="group" aria-label="What they can change">${UPD_L.map((l, k) => `<button class="${lv === k ? 'on' : ''}" aria-pressed="${lv === k}" data-act="eafull" data-v="${k}">${l}</button>`).join('')}</div></div>`; })() : ''}
   ${ro ? '<div class="alert info" style="margin:0">Viewer accounts are read-only: they can be given view access, never add, edit or delete.</div>' : ''}</div>
   <div class="ea2"><div class="card"><div class="ch"><h2>${ic('n_perm')}What they can do</h2></div><div class="eaacts">${acts}</div></div>
   <div class="card"><div class="ch"><h2>${ic('n_sheet')}Sheets &amp; columns</h2><span class="sp"></span><small class="muted">Open a sheet to set each column</small></div>${mrow}${sheets || '<div class="empty">No sheets yet</div>'}</div></div>`;
}
Object.assign(A, {
  eadef: el => { delete UI.ea.perms[el.dataset.v]; render(); },
  eaopen: el => { UI.ea.open[el.dataset.id] = !UI.ea.open[el.dataset.id]; render(); },
  eafull: el => { const P = UI.ea.perms, v2 = +el.dataset.v; P['lead.who'] = v2 > 0; P['lead.clear'] = v2 > 1; if (v2 && P['lead.edit'] === false) delete P['lead.edit']; render(); },
  eamaster: el => { UI.ea.master = el.dataset.v; render(); },
  eapick: el => { UI.perm.who = el.dataset.id; const b = B(R.bid); if (b) UI.ea = eaLoad(b, el.dataset.id); render(); },
  easheet: el => { UI.ea.sheets[el.dataset.id] = el.dataset.v; render(); },
  eaall: el => { const s = SH(el.dataset.id); eaCols(s).forEach(([k]) => { if (!el.dataset.v) delete UI.ea.cols[s.id][k]; else UI.ea.cols[s.id][k] = k === 'name' && el.dataset.v === 'hide' ? 'view' : el.dataset.v; }); render(); },
  eacoldef: el => { delete UI.ea.cols[el.dataset.id][el.dataset.k]; render(); },
  eareset: () => { UI.ea = null; render(); },
  easave: el => run(async () => {
    const E = UI.ea, b = B(el.dataset.id), cols = {}; Object.entries(E.cols).forEach(([sid, m]) => { cols[sid] = {}; eaCols(SH(sid)).forEach(([k]) => { cols[sid][k] = m[k] || ''; }); });
    const r = await api('PUT', `/businesses/${b.id}/employee-access`, { uid: E.uid, perms: E.perms, sheets: E.sheets, cols, master: E.master });
    putBiz(r.business); r.sheets.forEach(s => { const i = S.sheets.findIndex(x => x.id === s.id); if (i >= 0) S.sheets[i] = { ...S.sheets[i], ...s }; }); UI.ea = null; UI.permDraft = null; render(); toast('Access saved for ' + uname(E.uid));
  }),
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset; if (!d || !UI.ea) return;
  if (d.act === 'eawho') { UI.ea = null; UI.perm.who = el.value; UI.ea = null; const b = B(R.bid); if (b) UI.ea = eaLoad(b, el.value); render(); }
  else if (d.act === 'eaact') { UI.ea.perms[d.v] = el.checked; render(); }
  else if (d.act === 'eacol') { UI.ea.cols[d.id][d.k] = el.value; render(); }
});

/* ---------- v8.2 · move columns on the master sheet (and personal order), apply colour labels to selected rows ---------- */
function colOrderMine(sc, keys) { try { localStorage.setItem('rarevo-colord-' + sk(sc), JSON.stringify({ t: Date.now(), k: keys.filter(k => k !== 'color' && k !== 'act') })); } catch (e) {} }
function colOrderGet(sc, srvAt) { let po = null; try { po = JSON.parse(localStorage.getItem('rarevo-colord-' + sk(sc)) || 'null'); } catch (e) {} if (!po) return null; const t = Array.isArray(po) ? 0 : +po.t || 0, k = Array.isArray(po) ? po : po.k; if (!Array.isArray(k) || !k.length) return null; if (srvAt && t < srvAt) return null; return k; }
function bulkColors(bid) {
  const lab = labelsOf(bid), sel = UI.bkCol && (UI.bkCol === '-' || colorsOf(bid).includes(UI.bkCol)) ? UI.bkCol : '';
  return `<span class="bkcol"><span class="small">Colour</span>${colorsOf(bid).map(c => `<button class="bksw ${sel === c ? 'on' : ''}" data-act="bkcol" data-v="${c}" title="${esc(lab[c] || LABELS[c] || c)}" aria-pressed="${sel === c}"><i class="cd" style="--c:var(--c-${c})"></i><span>${esc(lab[c] || LABELS[c] || c)}</span></button>`).join('')}<button class="bksw ${sel === '-' ? 'on' : ''}" data-act="bkcol" data-v="-" title="No colour">✕<span>None</span></button>${canManage(bid) ? `<button class="bksw add" data-act="addcolor" data-id="${bid}" title="Add a colour and name">${ic('plus')}<span>New</span></button>` : ''}<button class="btn pri" data-act="bkcolgo" ${sel ? '' : 'disabled'}>Apply colour</button></span>`;
}
Object.assign(A, {
  bkcol: el => { UI.bkCol = UI.bkCol === el.dataset.v ? '' : el.dataset.v; const bb = $('.bulk'); if (bb) { const sc = UI.scopes[UI.curScope]; bb.outerHTML = bulkBar(sc); } else render(); },
  bkcolgo: () => run(async () => {
    const color = UI.bkCol === '-' ? '' : UI.bkCol, ids = [...UI.sel].filter(id => { const r = RW(id); return r && canEdit(r); }); if (!ids.length) throw new Error('You cannot edit the selected rows');
    let n = 0; for (let i = 0; i < ids.length; i += 2000) { const res = await api('POST', '/rows/cells', { changes: ids.slice(i, i + 2000).map(id => ({ id, patch: { color } })) }); res.rows.forEach(r => { const o = RW(r.id); putRow(o ? { ...o, color: r.color } : r); }); n += res.rows.length; }
    UI.bkCol = ''; softRender(); toast(`Colour ${color ? '“' + (labelsOf(RW(ids[0]).businessId)[color] || color) + '” applied' : 'removed'} — ${n} row${n === 1 ? '' : 's'}`);
  }),
});

/* RAREVO CRM v9 — Source sheets: uploaded Excel / CSV worksheets and connected Google Sheets kept as a staging table,
   connected by column NAME to the fixed master sheet columns (drag, click or pick), previewed, validated, imported, synced and rolled back.
   New / removed / renamed columns are detected on every sync or new upload. */
UI.src = { bid: '', list: null, imports: [], fields: [], loading: false, step: 'list', cur: null, q: '', off: 0, pv: null, mode: 'append', dec: {}, resv: {}, only: null, res: null, arm: '' };
const canSources = bid => canWork(bid) || (['staff', 'manager'].includes(S.me.role) && S.me.businessId === bid && CAN(bid, 'lead.import'));
const SRC_T = { excel: 'Excel', csv: 'CSV', gsheet: 'Google Sheets' };
const SRC_ST = { connected: 'ok', paused: 'warn', disconnected: 'err' };
const SRC_STN = { connected: 'Connected', paused: 'Paused', disconnected: 'Disconnected' };
const MAPST = { 'Mapped': 'ok', 'Needs attention': 'warn', 'Not mapped': '' };
const ACTL = { add: ['ok', 'New'], update: ['info', 'Update'], skip: ['', 'Skip'], link: ['info', 'Link only'], review: ['warn', 'Review'], error: ['err', 'Error'] };
const srcAlertsOf = bid => (S.srcAlerts || []).filter(a => !bid || a.bid === bid);
const connState = s => s.confirmed ? ['ok', 'Confirmed'] : pendN(s) || s.wasConfirmed ? ['warn', 'Needs check'] : !Object.keys(s.map || {}).length && !Object.keys(s.extra || {}).length ? ['', 'Not started'] : ['info', `In progress · ${s.cols - (s.undecided || []).length} of ${s.cols}`];
const pendN = s => s && s.pending ? s.pending.added.length + s.pending.removed.length + s.pending.renames.length : 0;
async function srcLoad(bid, force) {
  const X = UI.src; if (X.loading || (!force && X.bid === bid && X.list)) return;
  X.loading = true; X.bid = bid;
  try { const r = await api('GET', `/businesses/${bid}/sources`); X.list = r.sources; X.imports = r.imports; X.fields = r.fields; } catch (e) { toast(e.message, '', 1); X.list = []; }
  X.loading = false; if (R.tab === 'sources') render();
}
async function srcOpen(id, step) {
  const X = UI.src; if (!X.fields.length && X.bid) await srcLoad(X.bid, true);
  const r = await api('GET', `/sources/${id}?q=${encodeURIComponent(X.q || '')}&off=${X.off || 0}&lim=200`);
  if (!X.cur || X.cur.id !== id) { X.arm = ''; X.pv = null; X.dec = {}; X.resv = {}; X.only = null; }
  X.cur = r; if (step) X.step = step; if (X.list) { const i = X.list.findIndex(s => s.id === id); if (i >= 0) X.list[i] = { ...X.list[i], ...r }; }
  render();
}
async function srcRefreshAlerts() { try { const b = await api('GET', '/bootstrap'); S.srcAlerts = b.srcAlerts || []; } catch (e) {} }
function vSources(b) {
  const X = UI.src;
  if (X.bid !== b.id) { X.list = null; X.step = 'list'; X.cur = null; X.key = null; X.keyLoaded = false; }
  if (!X.list) { srcLoad(b.id); return `<div class="card"><p class="muted">Loading source sheets…</p></div>`; }
  if (X.step === 'shmap' && UI.shm && SH(UI.shm.sid)) return shMapView(b);
  if (X.step !== 'list' && X.cur) {
    const f = { over: srcOverView, view: srcTableView, map: srcMapView, preview: srcPreviewView, done: srcDoneView, hist: srcHistView }[X.step] || srcOverView;
    return f(b);
  }
  const m = canManage(b.id);
  const rows = X.list.map(s => `<tr class="srcrow" data-id="${s.id}">
     <td><button class="lnk" data-act="srcview" data-id="${s.id}"><b>${esc(s.name)}</b></button><div class="small muted">${esc(s.ws || '')}</div>${pendN(s) ? `<span class="pill warn" style="margin-top:3px">${pendN(s)} column change${pendN(s) > 1 ? 's' : ''}</span>` : ''}</td><td>${esc(SRC_T[s.type] || s.type)}</td>
     <td class="r">${s.total.toLocaleString('en-IN')}${s.truncated ? ' <span class="pill warn" title="Only the first 20,000 rows are kept">cut</span>' : ''}</td><td class="r">${s.cols}</td>
     <td class="nowrap">${fDT(s.created)}<div class="small muted">${esc(s.by || '')}</div></td>
     <td><span class="pill ${SRC_ST[s.status] || ''}">${esc(SRC_STN[s.status] || s.status)}</span></td>
     <td class="nowrap">${s.type === 'gsheet' ? (s.lastSync ? rel(s.lastSync) : '—') : '—'}</td>
     <td><span class="pill ${connState(s)[0]}">${esc(connState(s)[1])}</span>${s.confirmed ? `<div class="small muted">${esc(s.confirmed.by)} · ${fD(s.confirmed.at)}</div>` : ''}${s.queue ? `<div class="small warntxt">${s.queue} rows waiting</div>` : ''}</td>
     <td>${s.lastImport ? `<span class="small">${s.lastImport.added} added · ${s.lastImport.updated} updated${s.lastImport.failed ? ` · <span class="errtxt">${s.lastImport.failed} failed</span>` : ''}</span><div class="small muted">${rel(s.lastImport.at)}</div>` : '<span class="muted small">Not imported</span>'}</td>
     <td class="nowrap"><button class="btn xs pri" data-act="srcmap" data-id="${s.id}">Connect columns</button>${s.type === 'gsheet' && m ? `<button class="btn xs" data-act="srcsync" data-id="${s.id}">Sync now</button>${srcEvery(s)}` : ''}<button class="btn xs" data-act="srcmore" data-id="${s.id}" aria-label="More actions">⋯</button></td></tr>`).join('');
  const tx = X.imports.slice(0, 15).map(t => txRow(b, t)).join('');
  const staged = X.list.filter(x => x.type !== 'gsheet'); X.listAll = X.list;
  const rowsSt = staged.map(s => `<tr class="srcrow" data-id="${s.id}"><td><button class="lnk" data-act="srcview" data-id="${s.id}"><b>${esc(s.name)}</b></button><div class="small muted">${esc(s.ws || '')}</div></td><td class="r">${s.total}</td><td>${fDT(s.created)}</td><td><span class="pill ${connState(s)[0]}">${esc(connState(s)[1])}</span></td><td>${s.lastImport ? `${s.lastImport.added} added` : '<span class="muted small">Not imported</span>'}</td><td class="nowrap"><button class="btn xs pri" data-act="srctosheet" data-id="${s.id}">Make sheet tab</button><button class="btn xs" data-act="srcview" data-id="${s.id}">Open</button><button class="btn xs" data-act="srcmore" data-id="${s.id}" aria-label="More actions">⋯</button></td></tr>`).join('');
  return shList(b) +
    (staged.length ? `<div class="card tblc" style="margin-bottom:12px"><div class="row" style="padding:10px 12px"><b>Older staged uploads</b><span class="small muted">From before v10. Turn them into sheet tabs, then connect them like any other sheet.</span><span class="sp"></span><button class="btn sm pri" data-act="srctosheetall" data-id="${b.id}">Make all into sheet tabs</button></div><table class="tbl"><thead><tr><th>Upload</th><th class="r">Rows</th><th>Added</th><th>Columns</th><th>Last import</th><th></th></tr></thead><tbody>${rowsSt}</tbody></table></div>` : '') +
    (tx ? `<div class="card tblc"><div class="row" style="padding:10px 12px"><b>Import history</b><span class="small muted">Each import can be rolled back (newest first, per source).</span></div><table class="tbl"><thead><tr><th>When</th><th>Source</th><th>Into sheet</th><th>By</th><th>Mode</th><th>Result</th><th></th></tr></thead><tbody>${tx}</tbody></table></div>` : '');
}
function txRow(b, t) {
  return `<tr><td class="nowrap">${fDT(t.at)}</td><td>${esc(t.srcName)}</td><td>${esc((SH(t.sheetId) || {}).name || '—')}</td><td>${esc(t.by)}</td><td>${esc(t.mode)}</td><td class="small">${t.counts.added} added · ${t.counts.updated} updated · ${t.counts.linked || 0} linked · ${t.counts.skipped} skipped · ${t.counts.failed} failed</td>
     <td>${t.rolledBack ? `<span class="pill">Rolled back ${rel(t.rolledBack.at)}</span>` : canWork(b.id) ? `<button class="btn xs danger" data-act="srcrollback" data-id="${t.id}">Roll back</button>` : ''}</td></tr>`;
}
function srcHead(b, s, sub) {
  const X = UI.src, n = pendN(s);
  return `<div class="card" style="margin-bottom:10px"><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn sm" data-act="srcback">← All source sheets</button><div style="min-width:0"><b>${esc(s.name)}</b> <span class="small muted">${s.ws && s.name.replace(/\.[^.]+$/, '') !== s.ws ? esc(s.ws) + ' · ' : ''}${esc(SRC_T[s.type])} · ${s.total.toLocaleString('en-IN')} rows · ${s.cols} columns</span></div>
   <span class="pill ${SRC_ST[s.status] || ''}">${esc(SRC_STN[s.status] || s.status)}</span><span class="pill ${connState(s)[0]}">${esc(connState(s)[1])}</span>${s.queue ? `<span class="pill warn">${s.queue} rows waiting</span>` : ''}${n ? `<span class="pill warn">${n} column change${n > 1 ? 's' : ''}</span>` : ''}<span class="sp"></span></div>
   <div class="srctabs" role="tablist">${[['over', '1 · Overview'], ['view', '2 · Source table'], ['map', '3 · Connect columns'], ['preview', '4 · Preview & import'], ['hist', 'History']].map(([k, l]) => `<button role="tab" class="srctab ${X.step === k || (k === 'preview' && X.step === 'done') ? 'on' : ''}" data-act="srcstep" data-v="${k}" aria-selected="${X.step === k}">${l}</button>`).join('')}</div>
   ${sub ? `<div class="small muted" style="margin-top:8px">${sub}</div>` : ''}</div>`;
}
// banner for new / removed / renamed columns, with one-click decisions
function srcBanner(b, s) {
  const P = s.pending || {}, m = canManage(b.id); if (!pendN(s)) return '';
  const fieldOpt = m ? `<option value="field">Add as a new CRM field</option>` : '';
  return `<div class="card srcban" style="margin-bottom:10px"><div class="row" style="gap:8px;margin-bottom:6px"><b class="row" style="gap:6px">${ic('bell')}Columns changed in this sheet</b><span class="small muted">${P.at ? 'found ' + rel(P.at) : ''} · connected columns keep importing; only these wait for you</span></div>
   ${(P.renames || []).map(x => `<div class="row srcbr" style="gap:8px"><span class="pill info">Renamed?</span><span><b>${esc(x.from)}</b> → <b>${esc(x.to)}</b> <span class="small muted">(${x.score}% same values${x.target ? ', was connected to ' + esc(fieldLabel(s, x.target)) : ''})</span></span><span class="sp"></span><button class="btn xs pri" data-act="srcren" data-v="1" data-from="${esc(x.from)}" data-to="${esc(x.to)}">Yes, keep the connection</button><button class="btn xs" data-act="srcren" data-v="0" data-from="${esc(x.from)}" data-to="${esc(x.to)}">No, it's a different column</button></div>`).join('')}
   ${(P.added || []).map(h => `<div class="row srcbr" style="gap:8px"><span class="pill warn">New</span><b>${esc(h)}</b><span class="small muted">e.g. ${esc(sampleOf(s, h)) || '—'}</span><span class="sp"></span><input class="inp sm srcpick" list="srcT" data-h="${esc(h)}" placeholder="Connect to a master column…" autocomplete="off" style="max-width:220px"><select class="sel sm" data-act="srcextra" data-h="${esc(h)}"><option value="">or…</option><option value="keep">Keep in source table only</option><option value="ignore">Ignore for import</option>${fieldOpt}</select></div>`).join('')}
   ${(P.removed || []).length ? `<div class="row srcbr" style="gap:8px"><span class="pill">Removed</span><span>${P.removed.map(h => `<b>${esc(h)}</b>${(s.lost || {})[h] ? ` <span class="small muted">(was → ${esc(fieldLabel(s, s.lost[h]))})</span>` : ''}`).join(', ')}</span><span class="small muted">CRM values already imported are kept.</span><span class="sp"></span><button class="btn xs" data-act="srcokrem">OK</button></div>` : ''}</div>`;
}
const sampleOf = (s, h) => { const i = s.heads.indexOf(h); const r = (s.page || []).find(r => r.v[i]); return r ? r.v[i] : ''; };
function srcOverView(b) {
  const X = UI.src, s = X.cur, m = canManage(b.id), st = s.state || {}, li = s.lastImport;
  const kv = (k, val) => `<div class="kv"><span class="small muted">${k}</span><b>${val}</b></div>`;
  const next = !s.confirmed ? ['map', (s.undecided || []).length ? 'Connect the columns' : 'Confirm the connections', (s.undecided || []).length ? `${s.undecided.length} of ${s.cols} columns still need a decision. Connect each one by hand, then confirm.` : 'Every column is decided. Check them once more and click Confirm connections.'] : s.queue ? ['preview', `Import ${s.queue} waiting rows`, 'New or changed rows from the sheet are waiting to go into the master sheet.'] : !li ? ['preview', 'Preview and import', 'Your columns are connected. Check the rows and import them.'] : ['preview', 'Import again / update', 'Import new rows or update leads from this sheet.'];
  return srcHead(b, s) + srcBanner(b, s) + `
  <div class="card" style="margin-bottom:10px"><div class="kvg">${kv('Type', esc(SRC_T[s.type]))}${kv('Worksheet', esc(s.ws || '—'))}${kv('Rows', s.total.toLocaleString('en-IN'))}${kv('Columns', s.cols)}${kv('Added', fDT(s.created) + ' · ' + esc(s.by || ''))}${kv('Goes into sheet', esc((SH(s.sheetId) || {}).name || 'Not chosen'))}
   ${kv('Connection', `<span class="pill ${SRC_ST[s.status] || ''}">${esc(SRC_STN[s.status])}</span>`)}${s.type === 'gsheet' ? kv('Last sync', s.lastSync ? rel(s.lastSync) : '—') + kv('Auto-import', s.auto ? 'Every 30 min · ' + esc(s.autoMode) : 'Off') : ''}${kv('Columns', `${Object.values(s.map || {}).filter(x => x && x !== 'skip').length} connected · ${(s.undecided || []).length} undecided`)}${kv('Connections', s.confirmed ? `Confirmed by ${esc(s.confirmed.by)} · ${fDT(s.confirmed.at)}` : `<span class="warntxt">Not confirmed</span>`)}${s.type === 'gsheet' ? kv('Instant updates (Apps Script)', s.pushAt ? 'Last push ' + rel(s.pushAt) : 'Not set up') : ''}${s.gone ? kv('Deleted in sheet', `${s.gone} lead${s.gone > 1 ? 's' : ''} kept in the CRM`) : ''}${kv('Last import', li ? `${li.added} added · ${li.updated} updated · ${li.failed} failed` : 'Not yet')}</div>
   ${s.syncMsg ? `<div class="small muted" style="margin-top:8px">${esc(s.syncMsg)}</div>` : ''}</div>
  <div class="card srcnext" style="margin-bottom:10px"><div class="row" style="gap:10px;flex-wrap:wrap"><div><span class="small muted">Next step</span><div><b>${next[1]}</b></div><div class="small muted">${next[2]}</div></div><span class="sp"></span><button class="btn pri" data-act="srcstep" data-v="${next[0]}">${next[1]} →</button></div></div>
  <div class="card"><b class="small">Actions</b><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
   <button class="btn sm" data-act="srcstep" data-v="view">${ic('sheet')}View source table</button><button class="btn sm" data-act="srcstep" data-v="map">${ic('link')}Connect columns</button><button class="btn sm" data-act="srcstep" data-v="preview">Preview &amp; import</button>
   ${s.type === 'gsheet' ? (m ? `<button class="btn sm" data-act="srcsync" data-id="${s.id}">${ic('up')}Sync now</button>${srcEvery(s)}<button class="btn sm" data-act="srcset" data-id="${s.id}">${ic('gear')}Sync settings</button>${s.status === 'connected' ? `<button class="btn sm" data-act="srcstatus" data-id="${s.id}" data-v="paused">Pause sync</button>` : `<button class="btn sm" data-act="srcstatus" data-id="${s.id}" data-v="connected">${s.status === 'paused' ? 'Resume sync' : 'Reconnect'}</button>`}${s.status !== 'disconnected' ? `<button class="btn sm" data-act="srcstatus" data-id="${s.id}" data-v="disconnected">Disconnect</button>` : ''}` : '')
     : `<button class="btn sm" data-act="srcver" data-id="${s.id}">${ic('up')}Upload new version</button>`}
   <button class="btn sm" data-act="srcstep" data-v="hist">History</button><button class="btn sm" data-act="srcrename" data-id="${s.id}">Rename</button>${m ? `<button class="btn sm danger" data-act="srcdel" data-id="${s.id}">Remove</button>` : ''}</div>
   ${st.issues && st.issues.length ? `<div style="margin-top:10px">${st.issues.map(x => `<div class="small ${x.kind === 'type' ? 'warntxt' : 'errtxt'}">${x.kind === 'type' ? '⚠' : '✕'} ${esc(x.msg)}</div>`).join('')}</div>` : ''}</div>`;
}
function srcTableView(b) {
  const X = UI.src, s = X.cur;
  return srcHead(b, s) + `<div class="card" style="margin-bottom:10px"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" style="max-width:280px" placeholder="Search this source…" data-act="srcq" value="${esc(X.q)}"><span class="small muted">${s.match.toLocaleString('en-IN')} matching · showing ${s.page.length ? (X.off + 1) + '–' + (X.off + s.page.length) : 0}</span><span class="sp"></span>
    <button class="btn sm" data-act="srcpage" data-v="-1" ${X.off ? '' : 'disabled'}>‹ Prev</button><button class="btn sm" data-act="srcpage" data-v="1" ${X.off + 200 < s.match ? '' : 'disabled'}>Next ›</button><button class="btn sm pri" data-act="srcstep" data-v="map">CONNECT TO MASTER SHEET →</button></div></div>
   <div class="card tblc" style="max-height:62vh;overflow:auto"><table class="tbl srct"><thead><tr><th class="r">#</th>${s.heads.map(h => `<th title="${esc(h)}">${esc(h)}${s.map[h] && s.map[h] !== 'skip' ? `<div class="small okc">→ ${esc(fieldLabel(s, s.map[h]))}</div>` : s.map[h] === 'skip' ? '<div class="small muted">ignored</div>' : '<div class="small muted">not connected</div>'}</th>`).join('')}</tr></thead>
   <tbody>${s.page.map(r => `<tr><td class="r muted">${r.i + 2}</td>${r.v.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>${!s.page.length ? '<div class="empty small">No rows match.</div>' : ''}</div>`;
}
function srcTargets(s) {
  const sh = SH(s.sheetId), f = UI.src.fields.map(x => ({ k: x.k, l: (sh && sh.labels && sh.labels[x.k]) || x.l, t: x.t, hide: !!(sh && sh.myCols && sh.myCols.hide.includes(x.k)) }));
  const c = mcolsOf(sh ? sh.businessId : UI.src.bid).map(x => ({ k: 'm:' + x.id, l: x.name, t: x.type || 'text', custom: true, hide: false }));
  return f.concat(c).filter(x => !x.hide);
}
function fieldLabel(s, k) { const t = srcTargets(s).find(x => x.k === k); return t ? t.l : k === 'skip' ? 'Ignored' : k; }
const TYPN = { text: 'Text', phone: 'Phone', email: 'Email', status: 'Status list', priority: 'Priority list', user: 'Team member', date: 'Date', number: 'Number', color: 'Colour label', id: 'Match only', select: 'Dropdown', check: 'Checkbox', multi: 'Multi-select' };
// the connect board: your columns on the left, fixed master columns on the right, a line for every connection
function srcMapView(b) {
  const X = UI.src, s = X.cur, st = s.state || {}, T = srcTargets(s), m = canManage(b.id);
  const byT = {}; s.heads.forEach(h => { const t = s.map[h]; if (t && t !== 'skip') (byT[t] = byT[t] || []).push(h); });
  const lstat = h => { const t = s.map[h]; return !t ? ((s.extra || {})[h] === 'field' ? ['info', 'New field'] : (s.extra || {})[h] === 'ignore' ? ['', 'Ignored'] : (s.extra || {})[h] === 'keep' ? ['', 'Source only'] : ['warn', 'Decide']) : t === 'skip' ? ['', 'Ignored'] : (st.dupTargets || []).includes(t) ? ['err', 'Duplicate'] : (st.badHeads || []).includes(h) ? ['warn', 'Check values'] : ['ok', 'Connected']; };
  const isNew = h => ((s.pending || {}).added || []).includes(h);
  const left = s.heads.map((h, i) => { const t = s.map[h] || '', ls = lstat(h), ex = (s.extra || {})[h] || '';
    return `<div class="cbl ${X.arm === h ? 'arm' : ''} ${isNew(h) ? 'isnew' : ''} ${!t && !ex ? 'undec' : ''}" data-h="${esc(h)}" draggable="true" title="Drag onto a master column, or click it and then click a master column">
      <div class="row" style="gap:6px"><span class="grip" aria-hidden="true">⋮⋮</span><b class="cbn">${esc(h)}</b>${s.idCol === i ? '<span class="pill info">ID</span>' : ''}${isNew(h) ? '<span class="pill warn">New</span>' : ''}${(s.copied || []).includes(h) ? '<span class="pill info" title="Copied from another tab — check it">Copied</span>' : ''}<span class="sp"></span><span class="pill ${ls[0]}">${ls[1]}</span></div>
      <div class="small muted cbs">${esc(sampleOf(s, h)) || '—'}</div>
      <div class="row" style="gap:6px;margin-top:4px"><input class="inp sm srcpick" list="srcT" data-h="${esc(h)}" value="${esc(t ? (t === 'skip' ? 'Ignore — do not import' : fieldLabel(s, t)) : '')}" placeholder="Type to search master columns…" autocomplete="off">
      ${t ? `<button class="btn xs" data-act="srcclear" data-h="${esc(h)}" aria-label="Disconnect ${esc(h)}">✕</button>` : `<select class="sel sm" data-act="srcextra" data-h="${esc(h)}" aria-label="If not connected">${ex ? '' : '<option value="" selected>Or choose…</option>'}<option value="keep" ${ex === 'keep' ? 'selected' : ''}>Keep in source only</option><option value="ignore" ${ex === 'ignore' ? 'selected' : ''}>Ignore</option>${m ? `<option value="field" ${ex === 'field' ? 'selected' : ''}>New CRM field</option>` : ''}</select>`}</div></div>`; }).join('');
  const lost = Object.entries(s.lost || {}).map(([h, t]) => `<div class="cbl lost"><b class="cbn">${esc(h)}</b><div class="small muted">Removed from the sheet · was → ${esc(fieldLabel(s, t))}</div></div>`).join('');
  const right = T.filter(x => x.k !== 'crmId' || byT.crmId).concat(T.filter(x => x.k === 'crmId' && !byT.crmId)).map(x => { const hs = byT[x.k] || [], dup = (st.dupTargets || []).includes(x.k);
    const gets = hs.length ? hs.map(h => esc(h)).join(' + ') : x.k === 'status' ? 'CRM default: New' : x.k === 'priority' ? 'CRM default: Medium' : x.k === 'owner' ? 'Round-robin / unassigned' : x.k === 'added' ? 'Import time' : x.k === 'source' ? (s.type === 'gsheet' ? 'Google Sheet' : 'Excel / Sheets') : x.k === 'crmId' ? 'Optional — match only' : 'Blank';
    return `<div class="cbr ${hs.length ? 'has' : ''} ${dup ? 'dup' : ''} ${X.arm ? 'armable' : ''}" data-k="${esc(x.k)}" tabindex="0" role="button" aria-label="Master column ${esc(x.l)}">
      <div class="row" style="gap:6px"><b>${esc(x.l)}</b><span class="small muted">${TYPN[x.t] || ''}</span><span class="sp"></span>${hs.length ? (dup ? '<span class="pill err">2 columns</span>' : '<span class="okc">✓</span>') : ''}</div>
      <div class="small ${hs.length ? '' : 'muted'}">${hs.length ? '← ' : ''}${gets}</div></div>`; }).join('');
  const shs = sheetsOf(b.id).filter(x => x.source !== 'whatsapp' && sheetPermOf(S.me, x) === 'edit');
  const nConn = Object.values(s.map || {}).filter(x => x && x !== 'skip').length;
  return srcHead(b, s, 'Drag a column from your sheet onto a master column — or click one, then the other — or type in its box. Columns are matched by name, never by position, and the master columns never change.') + srcBanner(b, s) + `
  <datalist id="srcT"><option value="Ignore — do not import">${T.map(x => `<option value="${esc(x.l)}">`).join('')}</datalist>
  <div class="card" style="margin-bottom:10px"><div class="row" style="flex-wrap:wrap;gap:12px">
    <label class="small">Goes into sheet <select class="sel sm" data-act="srcsheet">${!s.sheetId ? '<option value="">Choose…</option>' : ''}${shs.map(x => `<option value="${x.id}" ${x.id === s.sheetId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <label class="small">Record ID column <select class="sel sm" data-act="srcidcol"><option value="-1">None — match by phone / email</option>${s.heads.map((h, i) => `<option value="${i}" ${s.idCol === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>
    ${['name', 'notes'].filter(t => (byT[t] || []).length > 1).map(t => `<label class="small row" style="gap:4px"><input type="checkbox" data-act="srcmerge" data-v="${t}" ${(s.merge || []).includes(t) ? 'checked' : ''}>Merge ${byT[t].map(esc).join(' + ')} into ${esc(fieldLabel(s, t))}</label>`).join('')}
    <span class="sp"></span>${(() => { const o = (X.list || []).filter(x => x.id !== s.id && (x.confirmed || Object.keys(x.map || {}).length)); return o.length ? `<select class="sel sm" data-act="srccopy" aria-label="Copy connections from another tab"><option value="">Copy connections from…</option>${o.map(x => `<option value="${x.id}">${esc(x.name)}${x.ws ? ' · ' + esc(x.ws) : ''}${x.confirmed ? ' ✓' : ''}</option>`).join('')}</select>` : ''; })()}<button class="btn sm" data-act="srcclearall">Clear all</button></div>
    ${(st.issues || []).length ? `<div style="margin-top:8px">${st.issues.map(x => `<div class="small ${x.kind === 'type' ? 'warntxt' : 'errtxt'}">${x.kind === 'type' ? '⚠' : '✕'} ${esc(x.msg)}</div>`).join('')}</div>` : ''}</div>
  <div class="card cbwrap"><div class="row" style="gap:8px;margin-bottom:8px"><span class="pill ok">${nConn} connected</span><span class="pill">${s.heads.length - nConn} not connected</span>${(st.dupTargets || []).length ? `<span class="pill err">${st.dupTargets.length} duplicate</span>` : ''}${X.arm ? `<span class="pill info">Now click a master column for “${esc(X.arm)}” · Esc to cancel</span>` : ''}<span class="sp"></span><span class="small muted">Lines: <span class="okc">connected</span> · <span class="warntxt">check values</span> · <span class="errtxt">duplicate</span></span></div>
   <div class="cb" id="cb"><div class="cbcol"><div class="cbh">Your sheet columns (${s.heads.length})</div>${left}${lost}</div><div class="cbmid"></div><div class="cbcol"><div class="cbh">Master sheet columns</div>${right}${canManage(b.id) ? `<button class="btn sm cbadd" data-act="mcadd" data-id="${b.id}">＋ Add a master column${X.arm ? ' and connect it' : ''}</button>` : ''}</div><svg class="cbsvg" aria-hidden="true"></svg></div></div>
  <div class="card srcconf ${s.confirmed ? 'ok' : ''}" style="margin-top:10px"><div class="row" style="gap:10px;flex-wrap:wrap">${s.confirmed
    ? `<span class="pill ok">✓ Confirmed</span><span class="small">by <b>${esc(s.confirmed.by)}</b> · ${fDT(s.confirmed.at)}. Any change to a connection needs confirming again.</span><span class="sp"></span><button class="btn sm" data-act="srcunconfirm">Edit again</button><button class="btn sm pri" data-act="srcstep" data-v="preview">Preview &amp; update master sheet →</button>`
    : `<div><b>Confirm connections</b><div class="small muted">${(s.undecided || []).length ? `${s.undecided.length} column${s.undecided.length > 1 ? 's' : ''} still need a decision: ${s.undecided.slice(0, 6).map(esc).join(', ')}${s.undecided.length > 6 ? '…' : ''}` : (st.issues || []).some(x => x.kind !== 'type') ? 'Fix the red messages above first.' : 'Every column is decided. Check the lines once more, then confirm.'}</div></div><span class="sp"></span>${canWork(b.id) ? `<button class="btn pri" data-act="srcconfirm">✓ Confirm connections</button>` : '<span class="small muted">An admin or manager confirms</span>'}`}</div></div>`;
}
// draw the connection lines after the board is on screen
function srcLines() {
  const cb = $('#cb'), svg = cb && cb.querySelector('.cbsvg'), s = UI.src.cur; if (!cb || !svg || !s) return;
  const st = s.state || {}, box = cb.getBoundingClientRect(); svg.setAttribute('width', box.width); svg.setAttribute('height', box.height);
  let out = '';
  for (const h of s.heads) { const t = s.map[h]; if (!t || t === 'skip') continue;
    const l = cb.querySelector(`.cbl[data-h="${CSS.escape(h)}"]`), r = cb.querySelector(`.cbr[data-k="${CSS.escape(t)}"]`); if (!l || !r) continue;
    const a = l.getBoundingClientRect(), c = r.getBoundingClientRect(), x1 = a.right - box.left, y1 = a.top + 18 - box.top, x2 = c.left - box.left, y2 = c.top + c.height / 2 - box.top, mx = (x1 + x2) / 2;
    const col = (st.dupTargets || []).includes(t) ? 'var(--err,#dc2626)' : (st.badHeads || []).includes(h) ? 'var(--warn,#d97706)' : 'var(--ok,#16a34a)';
    out += `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" stroke="${col}" stroke-width="2" fill="none"/><circle cx="${x1}" cy="${y1}" r="3.5" fill="${col}"/><circle cx="${x2}" cy="${y2}" r="3.5" fill="${col}"/>`; }
  svg.innerHTML = out;
}
async function srcConnect(h, k) {
  if (UI.src.step === 'shmap') return shConnect(h, k);
  const s = UI.src.cur, m = { ...s.map };
  if (k && k !== 'skip') { const other = Object.keys(m).find(x => x !== h && m[x] === k); if (other && !['name', 'notes'].includes(k)) { delete m[other]; toast(`${other} was disconnected`, `${fieldLabel(s, k)} can take only one column`); } }
  if (!k) delete m[h]; else m[h] = k; UI.src.arm = ''; await srcPut({ map: m });
}
function srcPreviewView(b) {
  const X = UI.src, s = X.cur, pv = X.pv;
  if (!s.confirmed) return srcHead(b, s) + `<div class="card"><b>🔒 Confirm this tab's column connections first</b><p class="small muted">Nothing goes into the master sheet until every column of this tab is connected by hand and confirmed.</p><button class="btn sm pri" data-act="srcstep" data-v="map">Go to Connect columns</button></div>`;
  if (!pv) { srcPreview(); return srcHead(b, s) + '<div class="card"><p class="muted">Building the preview…</p></div>'; }
  if (pv.err) return srcHead(b, s) + `<div class="card"><p class="errtxt">${esc(pv.err)}</p><button class="btn sm pri" data-act="srcstep" data-v="map">Fix the column connections</button></div>`;
  const c = pv.counts, modes = [['append', 'Add new only', 'Add new rows; anything already in the CRM is skipped'], ['update', 'Update + add', 'Update records matched by record ID or phone, and add new ones'], ['skip', 'Add new, link existing', 'Add new rows; existing ones are linked to this sheet without changing them'], ['review', 'Review matches first', 'Phone matches wait for your decision']];
  const sel = X.only;
  const act = r => { const a = ACTL[r.act] || ['', r.act];
    let extra = '';
    if (r.act === 'review') extra = `<select class="sel xs" data-act="srcdec" data-i="${r.i}"><option value="">Decide…</option><option value="new" ${X.dec[r.i] === 'new' ? 'selected' : ''}>Add as new</option><option value="skip" ${X.dec[r.i] === 'skip' ? 'selected' : ''}>Skip</option>${(r.cands || []).map(cd => `<option value="merge:${cd.id}" ${X.dec[r.i] === 'merge:' + cd.id ? 'selected' : ''}>Merge into ${esc(cd.name)} (${esc(cd.sheet || '')})</option>`).join('')}</select>`;
    const conf = (r.conflicts || []).map(cf => `<div class="small warntxt">${esc(cf.label)}: CRM “${esc(cf.crm)}” vs sheet “${esc(cf.src)}” <select class="sel xs" data-act="srcres" data-k="${r.i}:${cf.f}"><option value="">Keep CRM</option><option value="source" ${X.resv[r.i + ':' + cf.f] === 'source' ? 'selected' : ''}>Use sheet value</option></select></div>`).join('');
    const msg = r.errs.concat(r.warns).map(m => `<div class="small ${r.errs.includes(m) ? 'errtxt' : 'muted'}">${esc(m)}</div>`).join('');
    return `<td class="srcact"><span class="pill ${a[0]}">${a[1]}</span>${r.by ? `<div class="small muted">by ${esc(r.by)}</div>` : ''}${r.why ? `<div class="small muted">${esc(r.why)}</div>` : ''}${extra}${conf}${msg}</td>`; };
  const nImp = c.add + c.update + (c.link || 0);
  return srcHead(b, s, `Into <b>${esc((SH(s.sheetId) || {}).name || '')}</b>. Values are shown in the master sheet's own column order. Nothing is written until you confirm.`) + `
  <div class="card" style="margin-bottom:10px"><div class="row" style="flex-wrap:wrap;gap:6px"><span class="small muted">How to import:</span>${modes.map(([k, l, d]) => `<button class="chip ${X.mode === k ? 'on' : ''}" data-act="srcmode" data-v="${k}" title="${esc(d)}">${l}</button>`).join('')}</div>
   <div class="small muted" style="margin-top:4px">${esc((modes.find(x => x[0] === X.mode) || [])[2] || '')}</div>
   <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px"><span class="pill ok">${c.add} new</span><span class="pill info">${c.update} update</span>${c.link ? `<span class="pill info">${c.link} link</span>` : ''}<span class="pill">${c.skip} skip</span>${c.review ? `<span class="pill warn">${c.review} need review</span>` : ''}${c.error ? `<span class="pill err">${c.error} errors</span>` : ''}${c.conflicts ? `<span class="pill warn">${c.conflicts} conflicts (CRM value kept unless you choose)</span>` : ''}${c.warnings ? `<span class="small muted">${c.warnings} rows with warnings</span>` : ''}
   <span class="sp"></span>${pv.errors.length ? `<button class="btn sm" data-act="srcerrcsv">${ic('down')}Error report</button>` : ''}<button class="btn sm" data-act="srcstep" data-v="map">← Columns</button>
   ${sel && sel.size ? `<button class="btn sm pri" data-act="srcimport" data-v="sel">Import ${sel.size} selected</button>` : ''}<button class="btn sm pri" data-act="srcimport" data-v="all" ${nImp ? '' : 'disabled'} title="${nImp ? '' : 'Nothing new to import'}">Import ${nImp} row${nImp === 1 ? '' : 's'}</button></div></div>
  <div class="card tblc" style="max-height:60vh;overflow:auto"><table class="tbl"><thead><tr><th><input type="checkbox" data-act="srcselall" aria-label="Select all importable rows"></th><th class="r">Row</th><th>Action</th>${pv.cols.map(c2 => `<th>${esc(c2.l)}</th>`).join('')}</tr></thead>
   <tbody>${pv.rows.map(r => `<tr><td>${['add', 'update', 'link'].includes(r.act) ? `<input type="checkbox" data-act="srcsel" data-i="${r.i}" ${sel && sel.has(r.i) ? 'checked' : ''} aria-label="Select row ${r.i + 2}">` : ''}</td><td class="r muted">${r.i + 2}</td>${act(r)}${pv.cols.map(c2 => `<td>${esc(r.vals[c2.k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
   ${pv.total > pv.rows.length ? `<div class="small muted" style="padding:8px 12px">Showing ${pv.rows.length} of ${pv.total} rows. Import includes every valid row.</div>` : ''}</div>`;
}
function srcDoneView(b) {
  const X = UI.src, s = X.cur, r = X.res || {}, c = (r.tx || {}).counts || {};
  return srcHead(b, s) + `<div class="card"><h2 style="margin-top:0">Import finished</h2><div class="row" style="gap:8px;flex-wrap:wrap"><span class="pill ok">${c.added || 0} added</span><span class="pill info">${c.updated || 0} updated</span><span class="pill">${c.linked || 0} linked</span><span class="pill">${c.skipped || 0} skipped</span><span class="pill ${c.failed ? 'err' : ''}">${c.failed || 0} failed</span></div>
   ${(r.fails || []).length ? `<div class="tblc" style="max-height:40vh;overflow:auto;margin:10px 0"><table class="tbl"><thead><tr><th class="r">Row</th><th>Reason</th></tr></thead><tbody>${r.fails.slice(0, 300).map(f => `<tr><td class="r">${f.row}</td><td class="small">${esc(f.msg)}</td></tr>`).join('')}</tbody></table></div><button class="btn sm" data-act="srcfailcsv">${ic('down')}Download failed rows</button>` : ''}
   <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm pri" data-go="/b/${b.id}/sheets/${s.sheetId}">Open the sheet</button><button class="btn sm" data-go="/b/${b.id}/master">Open master sheet</button><button class="btn sm danger" data-act="srcrollback" data-id="${(r.tx || {}).id}">Roll back this import</button><button class="btn sm" data-act="srcback">Back to source sheets</button></div>
   <p class="hint">The column connections were saved: the next upload with the same headings connects itself.</p></div>`;
}
function srcHistView(b) {
  const X = UI.src, s = X.cur, tx = X.imports.filter(t => t.srcId === s.id);
  return srcHead(b, s) + `<div class="card tblc" style="margin-bottom:10px"><div class="row" style="padding:10px 12px"><b>Imports from this sheet</b></div>${tx.length ? `<table class="tbl"><thead><tr><th>When</th><th>Source</th><th>Into sheet</th><th>By</th><th>Mode</th><th>Result</th><th></th></tr></thead><tbody>${tx.map(t => txRow(b, t)).join('')}</tbody></table>` : '<div class="empty small">No imports yet.</div>'}</div>
   <div class="card tblc"><div class="row" style="padding:10px 12px"><b>Activity</b><span class="small muted">uploads, syncs, column changes, imports, roll backs</span></div><table class="tbl"><thead><tr><th>When</th><th>By</th><th>What</th><th>Details</th></tr></thead><tbody>${(s.hist || []).map(h => `<tr><td class="nowrap">${fDT(h.at)}</td><td>${esc(h.by)}</td><td>${esc(h.kind)}</td><td class="small">${esc(h.msg)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No history yet</td></tr>'}</tbody></table>
   ${(s.fails || []).length ? `<div style="padding:10px 12px"><b class="small">Failed rows of the last import / sync</b><div class="small">${s.fails.slice(0, 50).map(f => `Row ${f.row}: ${esc(f.msg)}`).join('<br>')}</div></div>` : ''}</div>`;
}
async function srcPreview() {
  const X = UI.src, s = X.cur; if (!s) return;
  try { X.pv = await api('POST', `/sources/${s.id}/preview`, { mode: X.mode, decisions: X.dec, resolve: X.resv, limit: 300 }); }
  catch (e) { X.pv = { err: e.message }; }
  if (R.tab === 'sources') render();
}
async function srcPut(patch) {
  const X = UI.src, s = X.cur;
  try { const r = await api('PUT', `/sources/${s.id}`, patch); Object.assign(s, r.source, { state: r.state, page: s.page, match: s.match }); X.pv = null; if (patch.map || patch.extra) srcRefreshAlerts(); render(); }
  catch (e) { toast(e.message, '', 1); render(); }
}
function fileWorksheets(f, box, multi) {
  box.innerHTML = '<p class="small muted">Reading worksheets…</p>';
  return readFile(f).then(books => { box.innerHTML = books.length ? `<b class="small">Worksheets found</b>${books.map((bk, i) => `<label class="row small" style="gap:6px;margin-top:4px"><input type="${multi ? 'checkbox' : 'radio'}" name="srcwsr" class="srcws" data-i="${i}" ${multi || i === 0 ? 'checked' : ''}>${esc(bk.name)} <span class="muted">· ${bk.rows.length} rows · ${bk.headers.length} columns</span></label>`).join('')}` : '<p class="errtxt small">No data found in this file.</p>'; return books; })
    .catch(er => { box.innerHTML = `<p class="errtxt small">${esc(er.message)}</p>`; return null; });
}
function srcUploadModal(bid) {
  UI.srcUp = { bid, books: null, file: '' };
  const cnt = id => S.rows.reduce((n, r) => n + (r.sheetId === id ? 1 : 0), 0);
  const shs = sheetsOf(bid).filter(x => x.source !== 'whatsapp' && sheetPermOf(S.me, x) === 'edit').sort((a, c) => cnt(c.id) - cnt(a.id));
  modal('Upload Excel / CSV', `<p class="hint" style="margin-top:0">The file is kept as its own source sheet with the original column names. Nothing is added to the master sheet until you connect the columns and confirm.</p>
    <label class="f full">File (.xlsx, .xls, .csv)<input class="inp" type="file" id="srcF" accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt"></label>
    <label class="f full">Goes into sheet<select class="sel" id="srcSh">${shs.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><div id="srcWs"></div>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="srcupgo">Create source sheet</button>`, { nofocus: true });
  $('#srcF').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; UI.srcUp.file = f.name; UI.srcUp.type = /\.(csv|tsv|txt)$/i.test(f.name) ? 'csv' : 'excel'; fileWorksheets(f, $('#srcWs'), true).then(bk => { UI.srcUp.books = bk; }); });
}
A.srcupload = el => srcUploadModal(el.dataset.id);
A.srcupgo = async () => {
  const U = UI.srcUp; if (!U || !U.books) return toast('Choose a file first', '', 1);
  const pick = $$('.srcws').filter(x => x.checked).map(x => U.books[+x.dataset.i]); if (!pick.length) return toast('Choose at least one worksheet', '', 1);
  const sheetId = v('srcSh'); let last = null;
  const ok = await run(async () => { for (const bk of pick) { const r = await api('POST', `/businesses/${U.bid}/sources`, { type: U.type, name: U.file, ws: bk.name, heads: bk.headers, rows: bk.rows.map(r => Array.from(r, x => x ?? '')), sheetId }); last = r.source; } return true; }, pick.length > 1 ? pick.length + ' source sheets created' : 'Source sheet created');
  if (!ok) return;
  closeModal(); UI.src.list = null; await srcLoad(U.bid, true); if (last) { UI.src.q = ''; UI.src.off = 0; await srcOpen(last.id, pick.length === 1 ? 'view' : 'list'); if (pick.length > 1) { UI.src.step = 'list'; render(); } }
};
A.srcver = el => { const s = UI.src.cur && UI.src.cur.id === el.dataset.id ? UI.src.cur : (UI.src.list || []).find(x => x.id === el.dataset.id); if (!s) return; closePop(); UI.srcV = { id: s.id, books: null };
  modal('Upload new version — ' + s.name, `<p class="hint" style="margin-top:0">Replaces the rows of this source sheet and keeps its column connections. New, removed and renamed columns are found and shown to you. Nothing is imported until you preview and confirm.</p>
   <label class="f full">File<input class="inp" type="file" id="srcVF" accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt"></label><div id="srcVWs"></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="srcvergo">Upload new version</button>`, { nofocus: true });
  $('#srcVF').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; fileWorksheets(f, $('#srcVWs'), false).then(bk => { UI.srcV.books = bk; const want = (s.ws || '').toLowerCase(), i = (bk || []).findIndex(x => x.name.toLowerCase() === want); if (i > 0) { const r = $$('.srcws')[i]; if (r) r.checked = true; } }); }); };
A.srcvergo = async () => { const V = UI.srcV; if (!V || !V.books) return toast('Choose a file first', '', 1); const x = $$('.srcws').find(e => e.checked); const bk = V.books[x ? +x.dataset.i : 0];
  const r = await run(() => api('POST', `/sources/${V.id}/version`, { heads: bk.headers, rows: bk.rows.map(r => Array.from(r, y => y ?? '')) }), 'New version uploaded');
  if (!r) return; closeModal(); const ch = r.changes; if (ch.added.length || ch.removed.length || ch.renames.length) toast('Columns changed', 'Check the banner on the Connect columns tab');
  await srcRefreshAlerts(); await srcLoad(UI.src.bid, true); await srcOpen(V.id, (ch.added.length || ch.removed.length || ch.renames.length) ? 'map' : 'over'); };
A.srcgs = el => { const bid = el.dataset.id, shs = sheetsOf(bid).filter(x => x.source !== 'whatsapp' && sheetPermOf(S.me, x) === 'edit');
  modal('Connect a Google Sheet', `<ol class="hint" style="margin-top:0;padding-left:18px"><li>In Google Sheets click <b>Share → General access → Anyone with the link → Viewer</b>.</li><li>Copy the link (Share → Copy link, or the address bar).</li><li>Paste it below — every tab of the file is connected, each as its own sheet tab.</li></ol>
   <label class="f full">Google Sheets link<input class="inp" id="gsU" placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0"></label>
   <label class="f full">Where should the rows go?<select class="sel" id="gsS"><option value="">＋ A new sheet tab (recommended)</option>${shs.length ? `<optgroup label="Add into an existing tab">${shs.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</optgroup>` : ''}</select></label>
   <label id="gsAllL" style="display:flex;align-items:center;gap:8px;grid-column:1/-1;cursor:pointer;margin:4px 0 8px"><input type="checkbox" id="gsAll" style="flex:none" checked> Connect <b>every tab</b> of this Google Sheet (each tab becomes its own sheet tab and keeps updating)</label>
   <div id="gsNew"><label class="f">Tab name in the CRM (optional)<input class="inp" id="gsN" placeholder="Leave empty — uses the Google Sheet and tab name"></label></div><label class="f">Auto-update<select class="sel" id="gsE">${SRC_EVERY.map(([m2, l]) => `<option value="${m2}" ${m2 === 10 ? 'selected' : ''}>${m2 ? 'Every ' + l : l}</option>`).join('')}</select><small class="muted">New rows are added and changed rows updated on this timer. Change it any time on Connect to master.</small></label>
   <p class="hint" id="gsHint">A new tab is created with the same columns as the Google tab. It goes into the master sheet only after you connect it (Connect to master).</p>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="srcgsgo" data-id="${bid}">Read the sheet</button>`);
  $('#gsS').addEventListener('change', e => { const ex = !!e.target.value; $('#gsNew').hidden = ex; $('#gsAllL').hidden = ex; $('#gsHint').textContent = ex ? `The Google rows are added into “${(SH(e.target.value) || {}).name}”. Google columns that tab doesn't have yet are added to it. Later changes in Google keep updating those rows.` : 'A new tab is created with the same columns as the Google tab. It goes into the master sheet only after you connect it (Connect to master).'; }); };
A.srcgsgo = el => { const bid = el.dataset.id; if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(v('gsU').trim())) return toast('Paste a Google Sheets link', 'It starts with https://docs.google.com/spreadsheets/', 1);
  const all = !v('gsS') && !!($('#gsAll') || {}).checked;
  run(async () => { const into = v('gsS'), r = await api('POST', `/businesses/${bid}/sources`, { type: 'gsheet', url: v('gsU').trim(), name: into ? (SH(into) || {}).name || 'Google Sheet' : (all ? '' : v('gsN').trim()), ws: '', every: +v('gsE'), into: into || undefined, allTabs: all || undefined }); closeModal(); await refresh(); UI.src.list = null; await srcLoad(bid, true);
    if (all) { const f = (r.failed || []); toast(`${num(r.tabs || 1)} tab${(r.tabs || 1) === 1 ? '' : 's'} connected from this Google Sheet`, f.length ? `Not connected: ${f.map(x => x.tab + ' (' + x.error + ')').join(', ')}` : 'Each tab is its own sheet tab and keeps updating. Connect them to the master sheet when ready.', f.length ? 1 : 0); return; }
    if (r.source.tab) go(`/b/${bid}/sheets/${r.source.tab}`); }, all ? null : 'Google Sheet linked — it is now a sheet tab. Connect it to the master sheet when ready.'); };
A.srcreload = el => { UI.src.list = null; srcLoad(el.dataset.id, true); };
const srcGoto = step => el => { closePop(); run(() => { UI.src.q = ''; UI.src.off = 0; return srcOpen(el.dataset.id, step); }); };
A.srcview = srcGoto('over'); A.srcmap = srcGoto('map'); A.srctable = srcGoto('view'); A.srchist = srcGoto('hist');
A.srcalert = el => { UI.menu = null; const a = (S.srcAlerts || []).find(x => x.id === el.dataset.id); if (!a) return; UI.src.bid = a.bid; UI.src.list = null; go(`/b/${a.bid}/sources`); srcLoad(a.bid, true).then(() => srcOpen(a.id, 'map')); };
A.srcback = () => { const X = UI.src; X.step = 'list'; X.cur = null; X.pv = null; X.dec = {}; X.resv = {}; X.only = null; X.arm = ''; srcLoad(X.bid, true); render(); };
A.srcstep = el => { const X = UI.src, k = el.dataset.v; if (k === 'preview') { X.pv = null; X.dec = {}; X.resv = {}; X.only = null; } X.arm = ''; X.step = k; render(); };
A.srcpage = el => { const X = UI.src; X.off = Math.max(0, X.off + (+el.dataset.v) * 200); run(() => srcOpen(X.cur.id)); };
A.srcclear = el => srcConnect(el.dataset.h, '');
A.srcclearall = () => confirmBox('Clear all connections?', 'Every column of this sheet will be disconnected. You can auto-connect again afterwards.', 'srcclearallgo');
A.srcclearallgo = () => { closeModal(); srcPut({ map: {} }); };
A.srcauto = () => srcPut({ suggest: true });
A.srcconfirm = () => run(async () => { const r = await api('POST', `/sources/${UI.src.cur.id}/confirm`); Object.assign(UI.src.cur, r.source, { state: r.state }); await srcRefreshAlerts(); await srcLoad(UI.src.bid, true); render(); }, 'Connections confirmed');
A.srcunconfirm = () => run(async () => { const r = await api('POST', `/sources/${UI.src.cur.id}/unconfirm`); Object.assign(UI.src.cur, r.source, { state: r.state }); render(); });
A.srcmode = el => { UI.src.mode = el.dataset.v; UI.src.pv = null; render(); };
A.srcren = el => { const x = { from: el.dataset.from, to: el.dataset.to }; run(async () => { const r = await api('POST', `/sources/${UI.src.cur.id}/renames`, el.dataset.v === '1' ? { accept: [x] } : { reject: [x] }); Object.assign(UI.src.cur, r.source, { state: r.state }); await srcRefreshAlerts(); render(); }, el.dataset.v === '1' ? 'Connection kept' : 'Marked as a different column'); };
A.srcokrem = () => srcPut({ dismissRemoved: true }).then(srcRefreshAlerts).then(render);
A.srcsync = el => { closePop(); run(async () => { const r = await api('POST', `/sources/${el.dataset.id}/sync`, {}); await refresh(); await srcRefreshAlerts(); UI.src.list = null; await srcLoad(UI.src.bid, true); if (UI.src.cur && UI.src.cur.id === el.dataset.id) await srcOpen(el.dataset.id); toast('Synced', r.source.syncMsg); }); };
A.srcrename = el => { const s = UI.src.cur; modal('Rename source sheet', `<label class="f full">Name<input class="inp" id="srcRn" value="${esc(s.name)}"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="srcrenamego">Save</button>`); };
A.srcrenamego = () => { const n = v('srcRn').trim(); if (!n) return toast('Enter a name', '', 1); closeModal(); srcPut({ name: n }); };
A.srcimport = el => { const X = UI.src, s = X.cur, c = X.pv.counts, only = el.dataset.v === 'sel' && X.only ? [...X.only] : null;
  const n = only ? only.length + ' selected rows' : `${c.add} new${c.update ? ` and ${c.update} updated` : ''}${c.link ? ` and ${c.link} linked` : ''} rows`;
  confirmBox('Import into the master sheet?', `${n} will be written to “${(SH(s.sheetId) || {}).name}”.${c.error ? ` ${c.error} rows with errors are left out.` : ''}${c.review ? ` ${c.review} rows waiting for review are left out.` : ''} You can roll this import back afterwards.`, 'srcimportgo', { v: only ? 'sel' : 'all' }); };
A.srcimportgo = el => run(async () => { const X = UI.src, s = X.cur; const only = el.dataset.v === 'sel' && X.only ? [...X.only] : undefined;
  X.res = await api('POST', `/sources/${s.id}/import`, { mode: X.mode, decisions: X.dec, resolve: X.resv, only, confirm: true });
  closeModal(); X.step = 'done'; X.pv = null; X.only = null; await refresh(); await srcLoad(X.bid, true); }, 'Import finished');
A.srcrollback = el => confirmBox('Roll back this import?', 'Rows added by this import are removed and records it updated go back to their previous values. Later edits to those rows are lost.', 'srcrollbackgo', { id: el.dataset.id });
A.srcrollbackgo = el => run(async () => { const r = await api('POST', `/imports/${el.dataset.id}/rollback`); closeModal(); await refresh(); const keep = UI.src.cur && UI.src.cur.id; UI.src.list = null; await srcLoad(UI.src.bid, true); if (keep && UI.src.step !== 'list') await srcOpen(keep, 'hist'); toast('Rolled back', `${r.removed} removed · ${r.restored} restored`); });
A.srcerrcsv = () => { const X = UI.src; download(`errors-${X.cur.name}.csv`, 'Row,Action,Problem\n' + X.pv.errors.map(e => [e.row, e.act, e.msg].map(csvq).join(',')).join('\n')); };
A.srcfailcsv = () => { const X = UI.src; download(`failed-${X.cur.name}.csv`, 'Row,Reason\n' + (X.res.fails || []).map(e => [e.row, e.msg].map(csvq).join(',')).join('\n')); };
A.srcmore = el => { const s = (UI.src.list || []).find(x => x.id === el.dataset.id), m = canManage(UI.src.bid); if (!s) return;
  const pi2 = (act, label, extra) => `<button class="mi" data-act="${act}" data-id="${s.id}" ${extra || ''}>${label}</button>`;
  popMenu(el, pi2('srcview', 'Open overview') + pi2('srctable', 'View source table') + pi2('srcmap', 'Connect columns') + pi2('srchist', 'History') + (s.type !== 'gsheet' ? pi2('srcver', 'Upload new version') : '') +
    (m && s.type === 'gsheet' ? pi2('srcset', 'Sync settings') + (s.status === 'paused' ? pi2('srcstatus', 'Resume sync', 'data-v="connected"') : s.status === 'connected' ? pi2('srcstatus', 'Pause sync', 'data-v="paused"') : pi2('srcstatus', 'Reconnect', 'data-v="connected"')) + (s.status !== 'disconnected' ? pi2('srcstatus', 'Disconnect (keep table)', 'data-v="disconnected"') : '') : '') +
    (m ? pi2('srcdel', '<span class="errtxt">Remove source sheet</span>') : '')); };
// how often a Google Sheet link is read again: new rows are added, changed rows updated, and connected master rows follow
const SRC_EVERY = [[5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min'], [60, '1 hour'], [180, '3 hours'], [360, '6 hours'], [1440, 'Once a day'], [0, 'Off (only Sync now)']];
function srcEvery(s) {
  if (!s || s.type !== 'gsheet') return '';
  const cur = s.every == null ? '' : String(s.every), nx = s.nextSync && s.status === 'connected' ? (s.nextSync <= Date.now() ? 'next check within a minute' : 'next check ' + rel(s.nextSync)) : s.status !== 'connected' ? 'sync is ' + s.status : '';
  return `<label class="srcev" title="Auto-update: read this Google Sheet again on a timer. New rows are added, changed rows are updated, and rows connected to the master sheet update there too.${nx ? ' — ' + nx : ''}"><span>Auto-update</span><select class="sel xs" data-act="srcevery" data-id="${esc(s.id)}" aria-label="Auto-update every">${cur === '' ? '<option value="" selected>Default</option>' : ''}${SRC_EVERY.map(([m2, l]) => `<option value="${m2}" ${cur === String(m2) ? 'selected' : ''}>${m2 ? 'Every ' + l : l}</option>`).join('')}</select></label>`;
}
A.srcevery = () => {};
document.addEventListener('change', e => { const d = (e.target && e.target.dataset) || {}; if (d.act !== 'srcevery' || e.target.value === '') return; const ev = +e.target.value;
  run(async () => { await api('PUT', '/sources/' + d.id, { every: ev }); UI.src.list = null; if (UI.src.bid) await srcLoad(UI.src.bid, true); render(); }, ev ? 'Auto-update every ' + SRC_EVERY.find(x => x[0] === ev)[1] : 'Auto-update off'); });
A.srcstatus = el => { closePop(); run(async () => { await api('PUT', `/sources/${el.dataset.id}`, { status: el.dataset.v }); UI.src.list = null; await srcLoad(UI.src.bid, true); if (UI.src.cur && UI.src.cur.id === el.dataset.id) await srcOpen(el.dataset.id); }, el.dataset.v === 'paused' ? 'Sync paused' : el.dataset.v === 'disconnected' ? 'Disconnected' : 'Sync on'); };
A.srcdel = el => { closePop(); confirmBox('Remove this source sheet?', 'The source table and its column connections are removed. CRM records already imported stay in the master sheet; only their link to this source is removed.', 'srcdelgo', { id: el.dataset.id }); };
A.srcdelgo = el => run(async () => { await api('DELETE', `/sources/${el.dataset.id}`); closeModal(); await srcRefreshAlerts(); UI.src.step = 'list'; UI.src.cur = null; UI.src.list = null; await srcLoad(UI.src.bid, true); }, 'Source sheet removed');
A.srcset = el => { closePop(); const s = (UI.src.list || []).find(x => x.id === el.dataset.id) || UI.src.cur; if (!s) return;
  modal('Sync settings — ' + s.name, `<label class="f full">Google Sheets link<input class="inp" id="ssU" value="${esc(s.url)}" placeholder="Paste the full link again to change it"></label>
   <label class="row small" style="gap:6px"><input type="checkbox" id="ssA" ${s.auto ? 'checked' : ''}>Import automatically every 30 minutes with the saved column connections</label>
   <label class="f">When it imports<select class="sel" id="ssM">${[['update', 'Update matching + add new'], ['append', 'Only add new records'], ['skip', 'Add new, link existing (no changes)']].map(([k, l]) => `<option value="${k}" ${s.autoMode === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   <p class="hint">Direction: Google Sheet → CRM only. Conflicts (the same field changed in both places) are never overwritten automatically. Rows deleted in Google Sheets are reported; the CRM records are kept. New columns wait for you; connected columns keep importing.</p>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="srcsetgo" data-id="${s.id}">Save</button>`); };
A.srcsetgo = el => run(async () => { const s = (UI.src.list || []).find(x => x.id === el.dataset.id) || UI.src.cur, patch = { auto: v('ssA'), autoMode: v('ssM') }; if (v('ssU') && v('ssU') !== s.url) patch.url = v('ssU'); await api('PUT', `/sources/${s.id}`, patch); closeModal(); UI.src.list = null; await srcLoad(UI.src.bid, true); if (UI.src.cur) await srcOpen(s.id); }, 'Sync settings saved');

// connect board: click a column, then a master column; or drag and drop
document.addEventListener('click', e => {
  if (!UI.src.cur || UI.src.step !== 'map' || e.target.closest('input,select,button,a')) return;
  const l = e.target.closest('.cbl:not(.lost)'), r = e.target.closest('.cbr');
  if (l) { UI.src.arm = UI.src.arm === l.dataset.h ? '' : l.dataset.h; render(); return; }
  if (r && UI.src.arm) { srcConnect(UI.src.arm, r.dataset.k); return; }
  if (r) { const hs = UI.src.cur.heads.filter(h => UI.src.cur.map[h] === r.dataset.k); toast(hs.length ? `${fieldLabel(UI.src.cur, r.dataset.k)} ← ${hs.join(' + ')}` : 'Click one of your columns first, then this master column'); }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.src.arm) { UI.src.arm = ''; render(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cbr') && UI.src.arm) { e.preventDefault(); srcConnect(UI.src.arm, e.target.dataset.k); } });
document.addEventListener('dragstart', e => { const l = e.target.closest && e.target.closest('.cbl'); if (!l || l.classList.contains('lost')) return; e.dataTransfer.setData('text/plain', l.dataset.h); e.dataTransfer.effectAllowed = 'link'; UI.src.drag = l.dataset.h; document.body.classList.add('cbdrag'); });
document.addEventListener('dragend', () => { UI.src.drag = ''; document.body.classList.remove('cbdrag'); $$('.cbr.over').forEach(x => x.classList.remove('over')); });
document.addEventListener('dragover', e => { const r = e.target.closest && e.target.closest('.cbr'); if (r && UI.src.drag) { e.preventDefault(); $$('.cbr.over').forEach(x => x !== r && x.classList.remove('over')); r.classList.add('over'); } });
document.addEventListener('drop', e => { const r = e.target.closest && e.target.closest('.cbr'); if (r && UI.src.drag) { e.preventDefault(); const h = UI.src.drag; UI.src.drag = ''; srcConnect(h, r.dataset.k); } });
window.addEventListener('resize', () => { if (UI.src.step === 'map') srcLines(); });
document.addEventListener('scroll', e => { if (UI.src.step === 'map' && e.target && e.target.closest && e.target.closest('#cb, main')) srcLines(); }, true);

document.addEventListener('change', e => {
  const el = e.target; if (!el || !UI.src.cur) return; const d = el.dataset || {}, X = UI.src, s = X.cur;
  if (el.classList.contains('srcpick')) { const val = el.value.trim(), h = d.h;
    if (!val) return srcConnect(h, ''); if (/^ignore/i.test(val)) return srcConnect(h, 'skip');
    const t = srcTargets(s).find(x => x.l.toLowerCase() === val.toLowerCase()); if (!t) { toast('Pick a master column from the list', val, 1); el.value = s.map[h] ? fieldLabel(s, s.map[h]) : ''; return; }
    return srcConnect(h, t.k); }
  if (d.act === 'srcextra') { if (!el.value) return; srcPut({ extra: { ...(s.extra || {}), [d.h]: el.value } }); return; }
  if (d.act === 'srcsheet') { srcPut({ sheetId: el.value }); return; }
  if (d.act === 'srccopy') { if (el.value) srcPut({ copyFrom: el.value }).then(() => toast('Copied where headings are identical', 'Check the columns marked “Copied”, then confirm')); return; }
  if (d.act === 'srcidcol') { srcPut({ idCol: +el.value }); return; }
  if (d.act === 'srcmerge') { const mg = new Set(s.merge || []); el.checked ? mg.add(d.v) : mg.delete(d.v); srcPut({ merge: [...mg] }); return; }
  if (d.act === 'srcdec') { if (el.value) X.dec[d.i] = el.value; else delete X.dec[d.i]; X.pv = null; srcPreview(); return; }
  if (d.act === 'srcres') { if (el.value) X.resv[d.k] = el.value; else delete X.resv[d.k]; X.pv = null; srcPreview(); return; }
  if (d.act === 'srcsel') { X.only = X.only || new Set(); el.checked ? X.only.add(+d.i) : X.only.delete(+d.i); render(); return; }
  if (d.act === 'srcselall') { X.only = new Set(el.checked ? X.pv.rows.filter(r => ['add', 'update', 'link'].includes(r.act)).map(r => r.i) : []); render(); return; }
}, true);
document.addEventListener('input', e => { const el = e.target; if (!el || !el.dataset || el.dataset.act !== 'srcq') return; const X = UI.src; X.q = el.value; X.off = 0; clearTimeout(X.qT);
  X.qT = setTimeout(async () => { await srcOpen(X.cur.id); const n = $('[data-act="srcq"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); });

// Google Sheets extension card + Apps Script generator
function extCard(b) {
  const X = UI.src, K = X.key || {}, local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
  if (!X.keyLoaded) { X.keyLoaded = true; api('GET', `/businesses/${b.id}/pushkey`).then(r => { X.key = r; const eb = $('#extBox'); if (eb) eb.innerHTML = extCard(b); else render(); }).catch(() => {}); }
  return `<div class="card" style="margin-bottom:12px"><div class="row" style="gap:8px;flex-wrap:wrap"><div><b>Google Sheets extension (instant updates)</b><div class="small muted">Paste one script into your Google Sheet. Every edit, new row, pasted row or form response is sent to the CRM within seconds. Each Google tab becomes its own sheet tab here.</div></div><span class="sp"></span>
   ${K.key ? `<span class="small muted">${K.last ? 'Last update received ' + rel(K.last) : 'No updates received yet'}</span><button class="btn sm pri" data-act="extcopy" data-id="${b.id}">Copy Apps Script</button><button class="btn sm" data-act="extrenew" data-id="${b.id}">New key</button>` : `<button class="btn sm pri" data-act="extkey" data-id="${b.id}">Set up the extension</button>`}</div>
   ${K.key ? `<ol class="small extsteps"><li>In Google Sheets open <b>Extensions → Apps Script</b>, delete what is there, paste the script and click <b>Save</b>.</li><li>Reload the Google Sheet. A <b>RAREVO CRM</b> menu appears → click <b>Turn on auto-sync</b> and allow access (first time only).</li><li>Each Google tab appears above as its own <b>sheet tab</b> (Google Sheets category) with its original columns. Click <b>Connect to master</b>, connect its columns and confirm. Until then its rows stay in that sheet tab only.</li><li>From then on every change goes into the master sheet automatically. The script adds a hidden <b>CRM ID</b> column so rows never duplicate — don't delete it.</li></ol>
   ${local ? `<p class="small warntxt">You are on ${esc(location.host)}. Google can't reach a local address — open the CRM on its public https address (crm.rarevoindia.com) and copy the script from there.</p>` : ''}` : ''}</div>`;
}
function appsScript(url) {
  return `/** RAREVO CRM — Google Sheets extension
 * 1. Extensions → Apps Script → paste this → Save.  2. Reload the sheet → menu "RAREVO CRM" → "Turn on auto-sync".
 * Row 1 of each tab must hold the column headings. A hidden "CRM ID" column is added to each tab: do not delete or edit it. */
var CRM_PUSH_URL = '${url}';
var ID_HEADER = 'CRM ID', LOG_TAB = 'CRM sync log', SKIP_TABS = [LOG_TAB];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('RAREVO CRM')
    .addItem('Turn on auto-sync', 'crmInstall').addItem('Send all tabs now', 'crmSendAll').addItem('Send this tab now', 'crmSendActive')
    .addItem('Connection status', 'crmStatus').addSeparator().addItem('Turn off auto-sync', 'crmUninstall').addToUi();
}
function crmInstall() {
  crmRemoveTriggers_(); var ss = SpreadsheetApp.getActive();
  ScriptApp.newTrigger('crmOnEdit').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('crmOnChange').forSpreadsheet(ss).onChange().create();
  ScriptApp.newTrigger('crmOnForm').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('crmRetry').timeBased().everyMinutes(5).create();
  var r = crmSendAll(true);
  SpreadsheetApp.getUi().alert('RAREVO CRM auto-sync is on.\\n\\n' + r + '\\n\\nOpen the CRM → Source sheets to connect and confirm the columns of each tab.');
}
function crmUninstall() { crmRemoveTriggers_(); SpreadsheetApp.getUi().alert('Auto-sync is off. Nothing more is sent to the CRM.'); }
function crmRemoveTriggers_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (/^crm/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); }); }
function crmTabs_() { return SpreadsheetApp.getActive().getSheets().filter(function (sh) { return SKIP_TABS.indexOf(sh.getName()) < 0 && sh.getLastRow() >= 1 && sh.getLastColumn() >= 1; }); }

// make sure the tab has the hidden CRM ID column and every filled row has an id
function crmPrepare_(sh) {
  var lastCol = sh.getLastColumn(), heads = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0], idCol = heads.indexOf(ID_HEADER) + 1;
  if (!idCol) { idCol = lastCol + 1; sh.getRange(1, idCol).setValue(ID_HEADER); try { sh.hideColumns(idCol); } catch (e) {} heads.push(ID_HEADER); }
  var n = sh.getLastRow() - 1;
  if (n > 0) {
    var data = sh.getRange(2, 1, n, heads.length).getDisplayValues(), ids = sh.getRange(2, idCol, n, 1).getValues(), changed = false, seen = {};
    for (var i = 0; i < n; i++) {
      var filled = data[i].some(function (x, j) { return j !== idCol - 1 && String(x).trim() !== ''; }), id = String(ids[i][0] || '');
      if (filled && (!id || seen[id])) { ids[i][0] = Utilities.getUuid().slice(0, 13); changed = true; }   // new row, or a copied row with a duplicated id
      if (ids[i][0]) seen[ids[i][0]] = 1;
    }
    if (changed) sh.getRange(2, idCol, n, 1).setValues(ids);
  }
  return { heads: heads, idCol: idCol };
}
function crmTabPayload_(sh, fromRow, toRow) {
  var p = crmPrepare_(sh), full = !fromRow, last = sh.getLastRow(), rows = [];
  if (full) { fromRow = 2; toRow = last; }
  fromRow = Math.max(2, fromRow); toRow = Math.min(last, toRow);
  if (toRow >= fromRow) rows = sh.getRange(fromRow, 1, toRow - fromRow + 1, p.heads.length).getDisplayValues().filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  return { gid: String(sh.getSheetId()), name: sh.getName(), heads: p.heads, rows: rows, full: full };
}
function crmPost_(tabs) {
  var ss = SpreadsheetApp.getActive();
  var res = UrlFetchApp.fetch(CRM_PUSH_URL, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ ssId: ss.getId(), ssName: ss.getName(), url: ss.getUrl(), tabs: tabs }) });
  var code = res.getResponseCode(), body = {}; try { body = JSON.parse(res.getContentText()); } catch (e) {}
  if (code !== 200) throw new Error((body && body.error) || ('CRM answered ' + code));
  return body;
}
function crmSend_(tabs, why) {
  var lock = LockService.getDocumentLock(); if (!lock.tryLock(20000)) { crmQueue_(tabs.map(function (t) { return t.gid; })); return 'busy — queued'; }
  try {
    var out = crmPost_(tabs), again = (out.tabs || []).filter(function (t) { return t.needFull; }).map(function (t) { return t.gid; });
    if (again.length) out = crmPost_(crmTabs_().filter(function (sh) { return again.indexOf(String(sh.getSheetId())) >= 0; }).map(function (sh) { return crmTabPayload_(sh); }));
    var msg = (out.tabs || []).map(function (t) { return (t.added || 0) + ' added, ' + (t.updated || 0) + ' updated' + (t.waiting ? ', ' + t.waiting + ' waiting for confirmed columns' : '') + (t.paused ? ' (paused in CRM)' : ''); }).join(' | ');
    crmLog_(why, 'OK', msg); return msg;
  } catch (e) { crmQueue_(tabs.map(function (t) { return t.gid; })); crmLog_(why, 'FAILED — will retry', e.message); return 'Failed: ' + e.message; }
  finally { lock.releaseLock(); }
}
function crmSendAll(quiet) { var r = crmSend_(crmTabs_().map(function (sh) { return crmTabPayload_(sh); }), 'send all'); if (quiet !== true) SpreadsheetApp.getActive().toast(r, 'RAREVO CRM'); return r; }
function crmSendActive() { var sh = SpreadsheetApp.getActiveSheet(); if (SKIP_TABS.indexOf(sh.getName()) >= 0) return; SpreadsheetApp.getActive().toast(crmSend_([crmTabPayload_(sh)], 'send ' + sh.getName()), 'RAREVO CRM'); }
function crmOnEdit(e) {
  var sh = e.range.getSheet(); if (SKIP_TABS.indexOf(sh.getName()) >= 0) return;
  var r1 = e.range.getRow(), r2 = r1 + e.range.getNumRows() - 1;
  if (r1 === 1) crmSend_([crmTabPayload_(sh)], 'headings edited in ' + sh.getName());       // heading change → whole tab
  else crmSend_([crmTabPayload_(sh, r1, r2)], 'edit ' + sh.getName() + ' rows ' + r1 + '-' + r2);
}
function crmOnChange(e) {   // rows / columns inserted or removed, sorting, etc. → whole tab
  if (e && ['INSERT_ROW', 'REMOVE_ROW', 'INSERT_COLUMN', 'REMOVE_COLUMN', 'OTHER', 'INSERT_GRID', 'REMOVE_GRID'].indexOf(e.changeType) < 0) return;
  var sh = SpreadsheetApp.getActiveSheet(); if (SKIP_TABS.indexOf(sh.getName()) >= 0) return;
  crmSend_([crmTabPayload_(sh)], (e ? e.changeType : 'change') + ' in ' + sh.getName());
}
function crmOnForm(e) { var sh = e.range.getSheet(); crmSend_([crmTabPayload_(sh, e.range.getRow(), e.range.getRow())], 'form response in ' + sh.getName()); }
function crmQueue_(gids) { var p = PropertiesService.getDocumentProperties(), q = JSON.parse(p.getProperty('crmQueue') || '[]'); gids.forEach(function (g) { if (q.indexOf(g) < 0) q.push(g); }); p.setProperty('crmQueue', JSON.stringify(q)); }
function crmRetry() {
  var p = PropertiesService.getDocumentProperties(), q = JSON.parse(p.getProperty('crmQueue') || '[]'); if (!q.length) return;
  p.deleteProperty('crmQueue');
  crmSend_(crmTabs_().filter(function (sh) { return q.indexOf(String(sh.getSheetId())) >= 0; }).map(function (sh) { return crmTabPayload_(sh); }), 'retry');
}
function crmStatus() {
  var q = JSON.parse(PropertiesService.getDocumentProperties().getProperty('crmQueue') || '[]'), on = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'crmOnEdit'; });
  SpreadsheetApp.getUi().alert('Auto-sync: ' + (on ? 'ON' : 'OFF') + '\\nTabs waiting to retry: ' + q.length + '\\nSee the "' + LOG_TAB + '" tab for the last sends.');
}
function crmLog_(what, result, msg) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(LOG_TAB);
  if (!sh) { sh = ss.insertSheet(LOG_TAB); sh.appendRow(['Time', 'What', 'Result', 'Details']); sh.hideSheet(); }
  sh.appendRow([new Date(), what, result, String(msg || '').slice(0, 500)]);
  if (sh.getLastRow() > 300) sh.deleteRows(2, sh.getLastRow() - 300);
}
`;
}
A.extkey = el => run(async () => { UI.src.key = await api('POST', `/businesses/${el.dataset.id}/pushkey`, {}); const eb = $('#extBox'); if (eb) eb.innerHTML = extCard(B(el.dataset.id)); else render(); }, 'Extension key created');
A.extrenew = el => confirmBox('Make a new key?', 'The script already pasted in your Google Sheets stops working until you paste the new script.', 'extrenewgo', { id: el.dataset.id });
A.extrenewgo = el => run(async () => { UI.src.key = await api('POST', `/businesses/${el.dataset.id}/pushkey`, { renew: true }); closeModal(); render(); }, 'New key created — copy the script again');
A.extcopy = () => { const k = UI.src.key; if (!k || !k.key) return; copyText(appsScript(location.origin + '/api/push/' + k.key), 'Apps Script copied — paste it in Google Sheets → Extensions → Apps Script'); };

// follow-up cards: live countdown, date and time, multi-select with bulk actions (undoable)
UI.fuSel = UI.fuSel || new Set();
const fuLeft = t => { const d = t - Date.now(), a = Math.abs(d), dd = Math.floor(a / DAY), h = Math.floor(a % DAY / HR), m = Math.floor(a % HR / MIN), sec = Math.floor(a % MIN / 1000);
  const txt = dd ? `${dd}d ${h}h ${m}m` : h ? `${h}h ${m}m ${String(sec).padStart(2, '0')}s` : `${m}m ${String(sec).padStart(2, '0')}s`; return d < 0 ? 'Overdue ' + txt : 'In ' + txt; };
function fuBoard(groups, bid, now) {
  const mode = UI.fu.mode || 'cards', all = groups.flatMap(([, g]) => g), sel = UI.fuSel; [...sel].forEach(id => { if (!all.some(r => r.id === id)) sel.delete(id); });
  const canDelAny = all.some(r => canDelRow(r)), done = UI.fu.show === 'done';
  const bar = `<div class="fubar card"><label class="row small" style="gap:6px"><input type="checkbox" data-act="fuselall" ${all.length && sel.size === all.length ? 'checked' : ''} aria-label="Select all follow-ups">${sel.size ? `<b>${sel.size} selected</b>` : 'Select all'}</label>
    ${sel.size ? `<span class="sp0"></span>${done ? '' : `<button class="btn xs pri" data-act="fubulk" data-v="done">✓ Mark done</button><button class="btn xs" data-act="fubulk" data-v="snz:60">+1 hour</button><button class="btn xs" data-act="fubulk" data-v="snz:1440">+1 day</button><button class="btn xs" data-act="fubulk" data-v="resched">Reschedule…</button>`}<button class="btn xs pri" data-act="fuedit">✎ Edit selected…</button>${bid && !CAN(bid, 'fu.delete') ? '' : '<button class="btn xs" data-act="fubulk" data-v="clear">Remove follow-up</button>'}${canDelAny ? `<button class="btn xs danger" data-act="fubulk" data-v="del">Delete leads</button>` : ''}<button class="btn xs ghost" data-act="fuselnone">Clear selection</button>` : ''}
    <span class="sp"></span><button class="btn xs icon" data-act="ctxundo" title="Undo (Ctrl+Z)" aria-label="Undo">↶</button><button class="btn xs icon" data-act="ctxredo" title="Redo (Ctrl+Y)" aria-label="Redo">↷</button><div class="seg" role="group" aria-label="Layout"><button class="${mode === 'rows' ? 'on' : ''}" data-act="fumode" data-v="rows">Records</button><button class="${mode === 'cards' ? 'on' : ''}" data-act="fumode" data-v="cards">Cards</button></div></div>`;
  if (!all.length) return bar + '<div class="card"><div class="empty">No follow-ups scheduled</div></div>';
  const ini = r => esc(String(r.name || r.phone || '?').replace(/^[~\s]+/, '').slice(0, 1).toUpperCase() || '?');
  const tile = t => { const d = new Date(t); return `<span class="fdt"><small>${esc(d.toLocaleDateString(undefined, { month: 'short' }))}</small><b>${d.getDate()}</b></span>`; };
  const ring = r => { if (r.fuDone) return '<span class="fring done"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" class="rt"/><circle cx="18" cy="18" r="15.9" class="rv" stroke-dasharray="100 0"/></svg><i>✓</i></span>';
    const left = r.followUp - now, over = left < 0, pc = over ? 100 : Math.max(4, Math.min(100, 100 - left / DAY * 100));
    return `<span class="fring ${over ? 'over' : left < 30 * MIN ? 'soon' : ''}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" class="rt"/><circle cx="18" cy="18" r="15.9" class="rv" stroke-dasharray="${pc.toFixed(1)} ${(100 - pc).toFixed(1)}"/></svg><i>${over ? '!' : ''}</i></span>`; };
  const card = r => { const over = r.followUp < now && !r.fuDone, soon = !over && r.followUp < now + 30 * MIN, d = new Date(r.followUp);
    return `<div class="fc2 ${over ? 'over' : soon ? 'soon' : ''} ${sel.has(r.id) ? 'picked' : ''} ${r.fuDone ? 'done' : ''}">
      <div class="fc2h"><span class="fav">${ini(r)}</span><div class="fc2n"><button class="lnk" data-act="open" data-id="${r.id}">${esc(r.name || '(no name)')}</button><small>${r.phone ? `<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>` : 'No phone'}${bid ? '' : ' · ' + esc((B(r.businessId) || {}).name || '')}</small></div><input type="checkbox" class="fck2" data-act="fusel" data-id="${r.id}" ${sel.has(r.id) ? 'checked' : ''} aria-label="Select ${esc(r.name || 'lead')}"></div>
      <div class="fc2due">${ring(r)}<div class="fc2t"><b>${esc(fT(r.followUp))}</b><small>${esc(d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }))}</small></div>${r.fuDone ? '<span class="fpill ok">Done</span>' : `<span class="fpill futimer" data-due="${r.followUp}">${esc(fuLeft(r.followUp))}</span>`}</div>
      <div class="fchips"><span class="fpill st">${esc(r.status || 'New')}</span><span class="fpill pr-${esc(String(r.priority || 'Warm').toLowerCase())}">${esc(r.priority || 'Warm')}</span><span class="fpill">${esc(uname(r.owner))}</span></div>
      ${r.notes ? `<div class="fc2note">${esc(r.notes.slice(0, 140))}</div>` : ''}<div class="fc2sh">${esc((SH(r.sheetId) || {}).name || '')}</div>
      ${r.fuDone ? `<div class="fc2a"><button class="btn xs" data-act="open" data-id="${r.id}" style="grid-column:1/-1">Open record</button></div>` : `<div class="fc2a"><button class="btn xs pri" data-act="done" data-id="${r.id}">✓ Done</button><button class="btn xs" data-act="snooze" data-id="${r.id}" data-v="30">+30 min</button><button class="btn xs" data-act="snooze" data-id="${r.id}" data-v="1440">+1 day</button><button class="btn xs" data-act="meet" data-id="${r.id}">Meeting</button><button class="btn xs" data-act="open" data-id="${r.id}">Open</button></div>`}</div>`; };
  const ownOpts = bid => assignable(bid).filter(u => u.role !== 'viewer');
  const opt = (list, cur) => list.map(x => `<option value="${esc(x[0])}" ${String(x[0]) === String(cur ?? '') ? 'selected' : ''}>${esc(x[1])}</option>`).join('');
  const row = r => { const ed = canEdit(r), over = r.followUp < now && !r.fuDone, asg = canAsg(r.businessId);
    return `<div class="fr2 ${over ? 'over' : r.followUp < now + 30 * MIN && !r.fuDone ? 'soon' : ''} ${sel.has(r.id) ? 'picked' : ''}" data-rid="${r.id}">
     <input type="checkbox" class="fck2" data-act="fusel" data-id="${r.id}" ${sel.has(r.id) ? 'checked' : ''} aria-label="Select ${esc(r.name || 'lead')}">
     <div class="fr2w">${tile(r.followUp)}<div class="fwhen"><b>${esc(fT(r.followUp))}</b>${r.fuDone ? '<span class="fpill ok">Done</span>' : `<span class="fpill futimer" data-due="${r.followUp}">${esc(fuLeft(r.followUp))}</span>`}</div></div>
     <div class="fr2l"><span class="fav">${ini(r)}</span><div class="fc2n"><button class="lnk" data-act="open" data-id="${r.id}">${esc(r.name || '(no name)')}</button><small>${r.phone ? `<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>` : 'No phone'} · ${esc((SH(r.sheetId) || {}).name || '')}${bid ? '' : ' · ' + esc((B(r.businessId) || {}).name || '')}</small></div></div>
     <div class="fr2f">${ed ? `<select class="fsel" data-act="fuset" data-id="${r.id}" data-k="status" aria-label="Status">${opt(STATUSES.map(x => [x, x]), r.status)}</select><select class="fsel pr-${esc(String(r.priority || 'Warm').toLowerCase())}" data-act="fuset" data-id="${r.id}" data-k="priority" aria-label="Priority">${opt(PRIOS.map(x => [x, x]), r.priority)}</select>` : `<span class="fpill st">${esc(r.status)}</span><span class="fpill">${esc(r.priority)}</span>`}${ed && asg ? `<select class="fsel" data-act="fuset" data-id="${r.id}" data-k="owner" aria-label="POC"><option value="">Unassigned</option>${opt(ownOpts(r.businessId).map(u => [u.id, u.name]), r.owner)}</select>` : `<span class="fpill">${esc(uname(r.owner))}</span>`}</div>
     <div class="fr2n">${ed ? `<input class="fnote" data-act="fuset" data-id="${r.id}" data-k="notes" value="${esc(r.notes || '')}" placeholder="Add a note…" aria-label="Notes">` : esc((r.notes || '').slice(0, 80))}</div>
     <div class="fr2a">${r.fuDone || !ed ? '' : `<button class="btn xs pri" data-act="done" data-id="${r.id}" title="Mark done">✓ Done</button><button class="btn xs" data-act="snooze" data-id="${r.id}" data-v="1440" title="Move 1 day">+1 day</button><label class="btn xs fmv" title="Move to a date and time">Move<input type="datetime-local" data-act="fuset" data-id="${r.id}" data-k="followUp" value="${esc(dtl(r.followUp))}" aria-label="Move follow-up to"></label>`}<button class="btn xs" data-act="open" data-id="${r.id}">Open</button></div></div>`; };
  if (mode !== 'cards') return bar + `<div class="fr2list">${groups.map(([l, g]) => `<div class="fgrp2"><label><input type="checkbox" data-act="fuselgrp2" data-v="${esc(g.map(r => r.id).join(','))}" ${g.every(r => sel.has(r.id)) ? 'checked' : ''} aria-label="Select all ${esc(l)}"><b>${esc(l)}</b><span class="fpill">${g.length}</span></label></div>${g.map(row).join('')}`).join('')}</div>`;
  return bar + groups.map(([l, g]) => `<div class="fgrp2"><label><input type="checkbox" data-act="fuselgrp2" data-v="${esc(g.map(r => r.id).join(','))}" ${g.every(r => sel.has(r.id)) ? 'checked' : ''} aria-label="Select all ${esc(l)}"><b>${esc(l)}</b><span class="fpill">${g.length}</span></label></div><div class="fucards2">${g.map(card).join('')}</div>`).join('');
}
const canDelRow = r => canManage(r.businessId);   // only the business admin deletes records
setInterval(() => { const els = document.querySelectorAll('.futimer[data-due]'); els.forEach(e => { const t = +e.dataset.due; e.textContent = fuLeft(t); e.classList.toggle('over', t < Date.now()); }); }, 1000);
document.addEventListener('change', e => { const d = e.target && e.target.dataset; if (d && ['fusel', 'fuselall', 'cmsel', 'cmselall'].includes(d.act)) A[d.act](e.target); });
const dtl = t => { if (!t) return ''; const d = new Date(t), p2 = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
document.addEventListener('change', e => { const el = e.target, d = el && el.dataset; if (!d) return;
  if (d.act === 'fuselgrp2') { d.v.split(',').forEach(id => el.checked ? UI.fuSel.add(id) : UI.fuSel.delete(id)); render(); return; }
  if (d.act !== 'fuset') return; const r = S.rows.find(x => x.id === d.id); if (!r) return; let val = el.value;
  if (d.k === 'followUp') { val = pDT(val); if (!val) return toast('Choose a date and time', '', 1); }
  if (String(r[d.k] ?? '') === String(val ?? '')) return;
  // a change on a selected record applies to every selected record (multi-edit)
  const ids = UI.fuSel.has(r.id) && UI.fuSel.size > 1 ? [...UI.fuSel] : [r.id];
  run(async () => { const res = await batchU({ ids, action: 'update', patch: { [d.k]: val } }, `${d.k === 'followUp' ? 'reschedule' : 'change ' + d.k} on ${ids.length} follow-up${ids.length > 1 ? 's' : ''}`); (res.rows || []).forEach(putRow); render(); }, ids.length > 1 ? `Changed ${ids.length} records` : 'Saved');
});
document.addEventListener('keydown', e => { if (!S || !R || R.tab !== 'follow-ups' || !(e.ctrlKey || e.metaKey) || typing() || $('.gs')) return; const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); undoRedo(false); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); undoRedo(true); } });
A.fuedit = () => { const n = UI.fuSel.size; if (!n) return; const any = S.rows.find(x => UI.fuSel.has(x.id)) || {}, bid = any.businessId;
  const keep = '<option value="">— leave as is —</option>';
  modal(`Edit ${n} selected record${n > 1 ? 's' : ''}`, `<p class="hint" style="margin-top:0">Only the fields you change are written. You can undo with Ctrl+Z.</p><div class="form">
   <label class="f">Status<select class="sel" id="feS">${keep}${STATUSES.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
   <label class="f">Priority<select class="sel" id="feP">${keep}${PRIOS.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
   ${bid && canAsg(bid) ? `<label class="f">POC<select class="sel" id="feO">${keep}<option value="-">Unassigned</option>${assignable(bid).filter(u => u.role !== 'viewer').map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select></label>` : ''}
   <label class="f">Next follow-up<input class="inp" type="datetime-local" id="feF"></label>
   <label class="f full">Notes<select class="sel" id="feNm"><option value="">— leave as is —</option><option value="add">Add to the end of the notes</option><option value="set">Replace the notes</option></select><input class="inp" id="feN" placeholder="Note text" style="margin-top:6px"></label>
   <label class="f full row" style="gap:6px"><input type="checkbox" id="feD">Also mark these follow-ups done</label></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="fueditgo">Apply to ${n} record${n > 1 ? 's' : ''}</button>`); };
A.fueditgo = () => { const ids = [...UI.fuSel], patch = {};
  if (v('feS')) patch.status = v('feS'); if (v('feP')) patch.priority = v('feP'); if ($('#feO') && v('feO')) patch.owner = v('feO') === '-' ? '' : v('feO');
  if (v('feF')) patch.followUp = pDT(v('feF')); if (v('feD')) patch.fuDone = true;
  const nm = v('feNm'), nt = v('feN').trim();
  if (!Object.keys(patch).length && !(nm && nt)) return toast('Change at least one field', '', 1);
  closeModal();
  run(async () => {
    if (Object.keys(patch).length) { const r = await batchU({ ids, action: 'update', patch }, `edit ${ids.length} records`); (r.rows || []).forEach(putRow); }
    if (nm && nt) { const changes = ids.map(id => { const r = S.rows.find(x => x.id === id); return r && { id, patch: { notes: nm === 'add' && r.notes ? r.notes + '\n' + nt : nt } }; }).filter(Boolean);
      const before = changes.map(c => ({ id: c.id, patch: { notes: (S.rows.find(x => x.id === c.id) || {}).notes || '' } }));
      const r = await api('POST', '/rows/cells', { changes }); r.rows.forEach(putRow); undoPush({ label: `notes on ${ids.length} records`, before, after: changes }); }
    UI.fuSel.clear(); render(); }, `Updated ${ids.length} record${ids.length > 1 ? 's' : ''}`); };
A.fusel = el => { el.checked ? UI.fuSel.add(el.dataset.id) : UI.fuSel.delete(el.dataset.id); render(); };
A.fuselall = el => { if (!el.checked) UI.fuSel.clear(); else $$('[data-act="fusel"]').forEach(x => UI.fuSel.add(x.dataset.id)); render(); };
A.fuselgrp = el => { el.dataset.v.split(',').forEach(id => UI.fuSel.add(id)); render(); };
A.fuselnone = () => { UI.fuSel.clear(); render(); };
A.fumode = el => { UI.fu.mode = el.dataset.v; render(); };
A.fubulk = el => { const ids = [...UI.fuSel], k = el.dataset.v, n = ids.length; if (!n) return;
  const go = (body, label, msg) => run(async () => { const r = await batchU({ ids, ...body }, label); (r.rows || []).forEach(putRow); if (body.action === 'delete') S.rows = S.rows.filter(x => !ids.includes(x.id)); UI.fuSel.clear(); render(); }, msg);
  if (k === 'done') return go({ action: 'update', patch: { fuDone: true } }, `mark ${n} follow-ups done`, `${n} follow-up${n > 1 ? 's' : ''} done`);
  if (k.startsWith('snz:')) { const mins = +k.slice(4); return run(async () => { for (const id of ids) { const r = S.rows.find(x => x.id === id); if (!r) continue; const nf = Math.max(Date.now(), r.followUp || Date.now()) + mins * MIN; const res = await batchU({ ids: [id], action: 'update', patch: { followUp: nf } }, 'snooze follow-up'); (res.rows || []).forEach(putRow); } UI.fuSel.clear(); render(); }, `${n} follow-up${n > 1 ? 's' : ''} moved`); }
  if (k === 'clear') return confirmBox('Remove these follow-ups?', `${n} lead${n > 1 ? 's' : ''} will no longer have a follow-up date. The leads stay. You can undo this (Ctrl+Z).`, 'fubulkgo', { v: 'clear' });
  if (k === 'del') return confirmBox('Delete these leads?', `${n} lead${n > 1 ? 's' : ''} will be moved to Deleted rows (you can restore them any time, or Ctrl+Z now).`, 'fubulkgo', { v: 'del' });
  if (k === 'resched') modal('Reschedule ' + n + ' follow-up' + (n > 1 ? 's' : ''), `<label class="f full">New date and time<input class="inp" type="datetime-local" id="fuRs"></label>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="fubulkgo" data-v="resched">Save</button>`); };
A.fubulkgo = el => { const ids = [...UI.fuSel], k = el.dataset.v, n = ids.length;
  if (k === 'resched') { const t = pDT(v('fuRs')); if (!t) return toast('Choose a date and time', '', 1); closeModal(); return run(async () => { const r = await batchU({ ids, action: 'update', patch: { followUp: t } }, `reschedule ${n} follow-ups`); (r.rows || []).forEach(putRow); UI.fuSel.clear(); render(); }, `${n} rescheduled to ${fDT(t)}`); }
  closeModal(); run(async () => { const body = k === 'del' ? { action: 'delete' } : { action: 'update', patch: { followUp: null } }; const r = await batchU({ ids, ...body }, k === 'del' ? `delete ${n} leads` : `remove ${n} follow-ups`); (r.rows || []).forEach(putRow); if (k === 'del') S.rows = S.rows.filter(x => !ids.includes(x.id)); UI.fuSel.clear(); render(); }, k === 'del' ? `${n} deleted` : `${n} follow-up${n > 1 ? 's' : ''} removed`); };

// reports, overview and other dashboards follow every change: re-draw after edits here, and pull other people's changes every minute
const LIVE_TABS = ['overview', 'reports', 'performance', 'commissions', 'follow-ups', 'appointments'];
let liveT = null;
function liveRedraw() { if (R && R.page === 'biz' && LIVE_TABS.includes(R.tab)) { clearTimeout(liveT); liveT = setTimeout(() => { if (UI.fin) Object.keys(UI.fin).forEach(k => { UI.fin[k].at = 0; }); if (!UI.editing && $('#modal').hidden && !typing()) render(); }, 250); } }
const typing = () => { const a = document.activeElement; return !!a && ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && !a.closest('.top'); };
// (no more full reload every minute — the presence check above says when something changed)
window.addEventListener('focus', () => { if (S) presTick(); });


// ---------- "who can see this column" quick options (column ▾ / right-click on a header) ----------
const CV_ROLES = [['manager', 'Managers'], ['staff', 'Team members'], ['viewer', 'Viewers']];
// which sheet + key a column means: one sheet, or every sheet of the business from the master sheet
function cvTargets(sc, k) {
  const shs = sc.sid === 'master' ? sheetsOf(sc.bid) : [SH(sc.sid)].filter(Boolean), FK = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'followUp', 'closed', 'price', 'notes', 'added', 'budget'];
  return shs.map(sh => { if (FK.includes(k)) return [sh, k]; let name = '';
    if (k.startsWith('d:')) { const c = sh.columns.find(x => 'd:' + x.id === k); if (c) return [sh, k]; const any = S.sheets.map(x => x.columns.find(c2 => 'd:' + c2.id === k)).find(Boolean); name = any ? any.name : ''; }
    else if (k.startsWith('x:')) name = k.slice(2);
    const c = name && sh.columns.find(x => x.name.trim().toLowerCase() === name.trim().toLowerCase()); return c ? [sh, 'd:' + c.id] : null; }).filter(Boolean);
}
function cvMenu(sc, k) {
  const t = cvTargets(sc, k); if (!t.length) return '';
  const lvl = r => { const set = new Set(t.map(([sh, kk]) => (((sh.colPerm || {})[kk] || {}).role || {})[r] || 'edit')); return set.size === 1 ? [...set][0] : 'mixed'; };
  const nUser = new Set(t.flatMap(([sh, kk]) => Object.keys(((sh.colPerm || {})[kk] || {}).user || {}))).size;
  const L = { edit: 'can edit', view: 'view only', hide: 'hidden', mixed: 'mixed' };
  return '<hr><div class="mh small muted">Who can see this column' + (sc.sid === 'master' ? ' (all sheets)' : '') + '</div>' +
    CV_ROLES.map(([r, l]) => { const cur = lvl(r), next = cur === 'hide' ? 'edit' : 'hide'; return pi('cvset', `${cur === 'hide' ? '👁 Show to' : '🚫 Hide from'} ${l} <span class="kb">${L[cur]}</span>`, { r, l: next, v: k, g: sc.bid + '|' + sc.sid }); }).join('') +
    (CV_ROLES.filter(([r]) => lvl(r) === 'edit').length ? pi('cvset', '✎ Make view-only for everyone except admins', { r: '*', l: 'view', v: k, g: sc.bid + '|' + sc.sid }) : '') +
    pi('cvonly', '👤 Visible only to chosen members…', { v: k, g: sc.bid + '|' + sc.sid }) + pi('cvmember', '👤 Hide or show for one member…', { v: k, g: sc.bid + '|' + sc.sid }) + (nUser ? `<div class="mh small muted">${nUser} member override${nUser > 1 ? 's' : ''} set</div>` : '');
}
async function cvSave(bid, sid, k, mut, msg) {
  const sc = { bid, sid }, t = cvTargets(sc, k); if (!t.length) return;
  await run(async () => { for (const [sh, kk] of t) { const cp = JSON.parse(JSON.stringify(sh.colPerm || {})); cp[kk] = cp[kk] || {}; mut(cp[kk]); const r = await api('PUT', `/sheets/${sh.id}/colperm`, { colPerm: cp }); putSheet({ ...r.sheet, myCols: sh.myCols }); } softRender(); }, msg);
}
A.cvset = el => { closePop(); const [bid, sid] = el.dataset.g.split('|'), r = el.dataset.r, l = el.dataset.l;
  cvSave(bid, sid, el.dataset.v, e => { e.role = e.role || {}; (r === '*' ? CV_ROLES.map(x => x[0]) : [r]).forEach(x => { if (l === 'edit') delete e.role[x]; else e.role[x] = l; }); }, r === '*' ? 'View-only for everyone except admins' : `${(CV_ROLES.find(x => x[0] === r) || [])[1]}: ${l === 'hide' ? 'hidden' : 'can see'}`); };
A.cvonly = el => { closePop(); const [bid, sid] = el.dataset.g.split('|'), k = el.dataset.v, team = bizUsers(bid).filter(u => u.role !== 'owner' && u.role !== 'super');
  modal('Visible only to chosen members', `<p class="hint" style="margin-top:0">Everyone else (managers, team members, viewers) will not see this column at all — it is removed on the server. Business admins always see it.</p>
   ${team.length ? team.map(u => `<label class="row small" style="gap:8px;padding:4px 0"><input type="checkbox" class="cvu" value="${u.id}"><b>${esc(u.name)}</b><span class="muted">${esc(ROLE_N[u.role])}</span><span class="sp"></span><select class="sel sm cvl" data-u="${u.id}"><option value="edit">Can edit</option><option value="view">View only</option></select></label>`).join('') : '<p class="hint">Add team members first.</p>'}`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvonlygo" data-v="${esc(k)}" data-g="${esc(el.dataset.g)}">Save</button>`, { nofocus: true }); };
A.cvonlygo = el => { const [bid, sid] = el.dataset.g.split('|'), pick = $$('.cvu').filter(x => x.checked).map(x => [x.value, ($(`.cvl[data-u="${x.value}"]`) || {}).value || 'view']);
  if (!pick.length) return toast('Tick at least one member', '', 1); closeModal();
  cvSave(bid, sid, el.dataset.v, e => { e.role = { manager: 'hide', staff: 'hide', viewer: 'hide' }; e.user = {}; pick.forEach(([u, l]) => { e.user[u] = l; }); }, `Only ${pick.length} member${pick.length > 1 ? 's' : ''} can see this column`); };
A.cvmember = el => { closePop(); const [bid, sid] = el.dataset.g.split('|'), k = el.dataset.v, team = bizUsers(bid).filter(u => u.role !== 'owner' && u.role !== 'super'), t = cvTargets({ bid, sid }, k);
  const cur = id => { const s0 = new Set(t.map(([sh, kk]) => ((((sh.colPerm || {})[kk] || {}).user || {})[id]) || '')); return s0.size === 1 ? [...s0][0] : ''; };
  modal('Hide or show for one member', `<p class="hint" style="margin-top:0">A member setting beats the role setting. “Same as role” removes the member setting.</p>
   ${team.map(u => `<label class="row small" style="gap:8px;padding:4px 0"><b>${esc(u.name)}</b><span class="muted">${esc(ROLE_N[u.role])}</span><span class="sp"></span><select class="sel sm cvm" data-u="${u.id}">${[['', 'Same as role'], ['edit', 'Can edit'], ['view', 'View only'], ['hide', 'Hidden']].map(([x, l]) => `<option value="${x}" ${cur(u.id) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('') || '<p class="hint">Add team members first.</p>'}`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvmembergo" data-v="${esc(k)}" data-g="${esc(el.dataset.g)}">Save</button>`, { nofocus: true }); };
A.cvmembergo = el => { const [bid, sid] = el.dataset.g.split('|'), m = $$('.cvm').map(x => [x.dataset.u, x.value]); closeModal();
  cvSave(bid, sid, el.dataset.v, e => { e.user = e.user || {}; m.forEach(([u, l]) => { if (l) e.user[u] = l; else delete e.user[u]; }); if (!Object.keys(e.user).length) delete e.user; }, 'Member settings saved'); };

// ---------- right-click on sheet tabs opens the tab menu; left-click opens the sheet ----------
document.addEventListener('contextmenu', e => {
  const tb = e.target.closest && e.target.closest('.tbs .tb'); if (!tb) return; e.preventDefault();
  const tm = tb.querySelector('[data-act="tabmenu"]'); if (tm) return A.tabmenu(tm);
  const id = (tb.dataset.go || '').split('/').pop(), sh = SH(id); if (!sh) return;
  const p = sheetPerm(sh); popMenu(tb, pi('gosheet', 'Open sheet', { v: tb.dataset.go }) + (p === 'view' && !isViewer() ? pi('reqaccess', 'Request edit access', { id: sh.businessId, v: id, l: 'edit' }) : '') + (p === 'none' ? pi('reqaccess', 'Request access', { id: sh.businessId, v: id, l: 'view' }) : '') + `<div class="mh small muted">${p === 'edit' ? 'You can edit this sheet' : p === 'view' ? 'View only' : 'No access'}</div>`);
});


// ---------- v10: one page for every sheet → connect to the master sheet ----------
const SH_FROM = sh => sh.source === 'gsheet' ? `Google Sheet${(() => { const so = (UI.src.list || []).find(x => x.id === sh.gsrc); return so ? ' · ' + so.name + (so.ws ? ' · ' + so.ws : '') : ''; })()}` : sh.source === 'import' ? `Imported file${sh.file ? ' · ' + sh.file : ''}${sh.ws ? ' · ' + sh.ws : ''}` : sh.source === 'whatsapp' ? 'WhatsApp' : sh.live && sh.live.url ? 'Live Google Sheet' : sh.ms && sh.ms.item ? 'Excel (OneDrive)' : (b => b && b.web && b.web.sheetId === sh.id)(B(sh.businessId)) ? 'Website & forms' : 'Made in the CRM';
function shState(sh) { const m = sh.master; if (!m) return ['ok', 'In master sheet']; if (m.on === false) return ['warn', 'Not connected']; return ['ok', m.conf ? `Connected · ${m.conf.by}` : 'Connected']; }
function shList(b) {
  const shs = sheetsOf(b.id), wk = canWork(b.id), on = shs.filter(inMasterSh).length;
  const info = {}; S.rows.forEach(r => { const x = info[r.sheetId] || (info[r.sheetId] = { n: 0, last: 0, gone: 0 }); x.n++; if (r.updated > x.last) x.last = r.updated; if (r.src && r.src.gone) x.gone++; });
  const I = id => info[id] || { n: 0, last: 0, gone: 0 }, wait = shs.filter(x => !inMasterSh(x));
  const gsrcOf = sh => (UI.src.list || []).find(x => x.id === sh.gsrc);
  const mg = canManage(b.id), SEL = UI.shSel = UI.shSel || new Set(); [...SEL].forEach(id => { if (!SH(id)) SEL.delete(id); });
  const rows = shs.map(sh => { const st = shState(sh), so = gsrcOf(sh), x = I(sh.id);
    return `<tr class="${inMasterSh(sh) ? '' : 'shwait'} ${SEL.has(sh.id) ? 'picked' : ''}">${mg ? `<td class="cbx"><input type="checkbox" class="fck2" data-act="shpick" data-id="${sh.id}" ${SEL.has(sh.id) ? 'checked' : ''} aria-label="Select ${esc(sh.name)}"></td>` : ''}<td><button class="lnk" data-go="/b/${b.id}/sheets/${sh.id}"><b>${esc(sh.name)}</b></button><div class="small muted">${esc(sh.category || '')}${sh.created ? ' · ' + esc(fDT(sh.created)) : ''}</div>${(() => { const by = sheetBy(sh); return by ? `<div class="small shby"><span class="pav sm ${isActive(by.id) ? 'on' : ''}">${esc(String(by.name || '?').slice(0, 1).toUpperCase())}</span>${sh.source === 'import' ? 'Imported' : sh.gsrc ? 'Connected' : 'Added'} by <b>${esc(by.name)}</b>${isActive(by.id) ? ' <span class="pill ok">active now</span>' : ''}</div>` : ''; })()}</td>
     <td class="small">${esc(SH_FROM(sh))}${so ? `<div class="muted">${so.status === 'connected' ? (so.pushAt ? 'live · last update ' + rel(so.pushAt) : so.lastSync ? 'synced ' + rel(so.lastSync) : 'linked') : esc(so.status)}</div>` : ''}</td>
     <td class="r">${x.n.toLocaleString('en-IN')}${x.gone ? `<div class="small muted">${x.gone} deleted at source</div>` : ''}</td><td class="small nowrap">${x.last ? rel(x.last) : '—'}</td>
     <td><span class="pill ${st[0]}">${esc(st[1])}</span>${sh.master && sh.master.conf && sh.master.on !== false ? `<div class="small muted">${fD(sh.master.conf.at)}</div>` : ''}</td>
     <td class="nowrap">${wk ? `<button class="btn xs ${inMasterSh(sh) ? '' : 'pri'}" data-act="shconnect" data-id="${sh.id}">${inMasterSh(sh) ? (sh.master && sh.master.raw ? 'Edit connections' : 'View') : 'Connect to master'}</button>` : ''}<button class="btn xs" data-go="/b/${b.id}/sheets/${sh.id}">Open</button>${mg ? `<button class="btn xs" data-act="editsheet" data-id="${sh.id}" title="Rename / change category">Edit</button><button class="btn xs danger" data-act="delsheet" data-id="${sh.id}">Delete</button>` : ''}${so && canManage(b.id) ? `<button class="btn xs" data-act="srcsync" data-id="${so.id}" title="Read the Google Sheet now">↻ Sync</button>${srcEvery(so)}` : ''}${wk && inMasterSh(sh) && sh.master ? `<button class="btn xs" data-act="shoff" data-id="${sh.id}">Disconnect</button>` : ''}</td></tr>`; }).join('');
  return `${wait.length && wk ? `<div class="card shwaitcard" style="margin-bottom:12px"><div class="row" style="gap:8px;flex-wrap:wrap"><b>Connect these to the master sheet</b><span class="small muted">${wait.reduce((n, x) => n + I(x.id).n, 0).toLocaleString('en-IN')} records waiting</span><span class="sp"></span>${canManage(b.id) ? `<button class="btn sm" data-act="shpickwait">☑ Select all ${wait.length} waiting</button>` : ''}</div>
     <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${wait.map(x => `<button class="btn sm" data-act="shconnect" data-id="${x.id}">${esc(x.name)} <span class="muted">${I(x.id).n}</span> →</button>`).join('')}</div></div>` : ''}
   <div class="row shtop" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><b>${shs.length} sheet${shs.length === 1 ? '' : 's'}</b><div class="pres" id="presBar">${presHtml(null)}</div><span class="pill ok">${on} in master</span>${shs.length - on ? `<span class="pill warn">${shs.length - on} not connected</span>` : ''}<span class="sp"></span>
    ${canSources(b.id) ? `<button class="btn sm pri" data-act="import" data-id="${b.id}">${ic('up')}Import Excel / CSV</button>` : ''}${canManage(b.id) ? `<button class="btn sm" data-act="srcgs" data-id="${b.id}">${ic('link')}Google Sheet</button><button class="btn sm" data-act="extopen" data-id="${b.id}">Extension</button>${canManage(b.id) && shs.length ? `<button class="btn sm" data-act="shpickallb">☑ Select all ${shs.length}</button>` : ''}${shs.some(x => /\(\d+\)/.test(x.name)) ? `<button class="btn sm" data-act="shpickdup" title="Select sheets whose names end in (2), (3)… — copies from importing the same file again">Select duplicates</button>` : ''}` : ''}</div>
   <div class="card tblc" style="margin-bottom:12px">${mg && SEL.size ? `<div class="shbulk"><b>${SEL.size} sheet${SEL.size > 1 ? 's' : ''} selected</b><span class="small muted">${[...SEL].reduce((n, id) => n + I(id).n, 0).toLocaleString('en-IN')} records</span><span class="sp"></span>${SEL.size === 1 ? `<button class="btn sm" data-act="editsheet" data-id="${[...SEL][0]}">Rename / edit</button>` : ''}${wk ? `<button class="btn sm" data-act="shconnect" data-id="${[...SEL][0]}">Connect first selected</button>` : ''}<button class="btn sm danger" data-act="shbulkdel">Delete ${SEL.size} sheet${SEL.size > 1 ? 's' : ''}</button><button class="btn sm ghost" data-act="shpicknone">Clear</button></div>` : ''}
   <table class="tbl shtbl"><thead><tr>${mg ? `<th class="cbx"><input type="checkbox" class="fck2" data-act="shpickall" ${shs.length && shs.every(x => SEL.has(x.id)) ? 'checked' : ''} aria-label="Select all sheets"></th>` : ''}<th>Sheet</th><th>From</th><th class="r">Records</th><th>Last change</th><th>Master sheet</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="muted">No sheets yet</td></tr>'}</tbody></table>
   </div>`;
}
// import a file: each worksheet becomes its own sheet tab, not yet in the master sheet
function impSheetModal(bid, sid) {
  UI.impS = { bid, books: null, file: '' };
  modal('Import Excel / CSV', `<p class="hint" style="margin-top:0">Each worksheet becomes its <b>own sheet tab</b> with its original column names. It is <b>not</b> added to the master sheet until you connect its columns (Connect to master).</p>
   <label class="f full">File (.xlsx, .xls, .csv)<input class="inp" type="file" id="isF" accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt"></label>
   <label class="f full">Category<input class="inp" id="isC" placeholder="Imported" value="Imported"></label><div id="isWs"></div><div id="isWarn"></div>
   <p class="hint">Other ways: ${sid && SH(sid) ? `<button class="lnk" data-act="impclassic" data-id="${bid}" data-v="${sid}">add the rows into “${esc(SH(sid).name)}”</button> · ` : ''}<button class="lnk" data-act="srcupload" data-id="${bid}">staged upload with preview</button></p>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="impsheetgo">Import as new sheet${''}</button>`, { nofocus: true });
  $('#isF').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; UI.impS.file = f.name; UI.impS.books = null; UI.impS.again = false; UI.impS.keys = {}; UI.impS.reading = true; const w = $('#isWarn'); if (w) w.innerHTML = ''; const btn = $('[data-act="impsheetgo"]'); if (btn) { btn.disabled = true; btn.textContent = 'Reading file…'; }
    fileWorksheets(f, $('#isWs'), true).then(bk => { UI.impS.books = bk; }).finally(() => { UI.impS.reading = false; if (btn) { btn.disabled = false; btn.textContent = 'Import as new sheet'; } }); });
}
A.impclassic = el => { closeModal(); openImport(el.dataset.id, el.dataset.v); };
A.impsheetagain = () => { if (UI.impS) { UI.impS.again = true; A.impsheetgo(); } };
A.impsheetgo = async () => { const I = UI.impS; if (!I || !I.books) return toast(I && I.reading ? 'Still reading the file — one moment' : 'Choose a file first', '', 1);
  if (I.busy) return; // a second click while importing does nothing
  const pick = $$('.srcws').filter(x => x.checked).map(x => I.books[+x.dataset.i]); if (!pick.length) return toast('Choose at least one worksheet', '', 1);
  const base = I.file.replace(/\.[^.]+$/, ''), cat = v('isC') || 'Imported'; let first = null, n = 0, dup = 0; const made = [];
  const nameOf = bk => pick.length > 1 || (bk.name && bk.name !== base) ? `${base} – ${bk.name}` : base;
  const already = pick.filter(bk => sheetsOf(I.bid).some(x => x.name === nameOf(bk) || x.name.startsWith(nameOf(bk) + ' (')));
  if (already.length && !I.again) { const w = $('#isWarn'); if (w) w.innerHTML = `<div class="banner warn">⚠ ${already.length === pick.length ? 'This file is' : already.length + ' of these worksheets are'} <b>already imported</b> (${esc(already.map(nameOf).slice(0, 3).join(', '))}${already.length > 3 ? '…' : ''}).</div><button class="btn sm" data-act="impsheetagain" style="margin-top:6px">Import another copy anyway</button>`; return; }
  I.busy = true; const CH = 2000, total = pick.reduce((t, bk) => t + bk.rows.length, 0) || 1; let sent = 0; closeModal(); progOpen('Importing ' + I.file, `0 of ${total.toLocaleString('en-IN')} rows`);
  const key0 = I.keyBase = I.keyBase || ('imp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
  try {
    for (const [wi, bk] of pick.entries()) { if (progCancelled()) break;
      const rows = bk.rows.map(r => Array.from(r, x => x ?? '')), head = rows.slice(0, CH);
      const r = await api('POST', `/businesses/${I.bid}/import-sheet`, { key: key0 + ':' + wi, name: nameOf(bk), file: I.file, ws: bk.name, category: cat, heads: bk.headers, rows: head });
      putSheet(r.sheet); (r.rows || []).forEach(putRow); n += r.added || 0; if (r.dup) dup++; else made.push(r.sheet.id); if (!first) first = r.sheet; sent += head.length;
      progSet(sent, total, `${sent.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')} rows · sheet ${wi + 1} of ${pick.length}`);
      for (let i = CH; i < rows.length && !r.dup; i += CH) { if (progCancelled()) break;
        const a = await api('POST', `/sheets/${r.sheet.id}/append-raw`, { key: key0 + ':' + wi + ':' + i, rows: rows.slice(i, i + CH) }); (a.rows || []).forEach(putRow); n += a.added || 0; sent += Math.min(CH, rows.length - i);
        progSet(sent, total, `${sent.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')} rows · sheet ${wi + 1} of ${pick.length}`); } }
  } catch (e) { progClose(); I.busy = false; return toast(e.message || 'Import failed', 'Nothing was lost — rows already imported stay; you can delete the sheet and try again', 1); }
  I.busy = false;
  if (progCancelled()) { progSet(100, 100, 'Undoing the part already imported…');
    if (made.length) { try { const d = await api('POST', `/businesses/${I.bid}/sheets/delete`, { ids: made }); const g = new Set(d.deleted); S.sheets = S.sheets.filter(x => !g.has(x.id)); S.rows = S.rows.filter(x => !g.has(x.sheetId)); } catch (e) {} }
    progClose(); render(); return toast('Import cancelled', 'Nothing was added'); }
  progSet(total, total, 'Done'); setTimeout(progClose, 400);
  toast(`Imported ${n.toLocaleString('en-IN')} rows into ${pick.length - dup} new sheet${pick.length - dup === 1 ? '' : 's'}`, dup ? `${dup} already imported a moment ago — not added again` : 'Next: connect the columns to the master sheet'); go(`/b/${I.bid}/sheets/${first.id}`); };
A.shpick = el => { const S2 = UI.shSel; el.checked ? S2.add(el.dataset.id) : S2.delete(el.dataset.id); render(); };
A.shpickall = el => { const b = R.bid; sheetsOf(b).forEach(x => el.checked ? UI.shSel.add(x.id) : UI.shSel.delete(x.id)); render(); };
A.shpickallb = () => { UI.shSel = new Set(sheetsOf(R.bid).map(x => x.id)); render(); toast(`${UI.shSel.size} sheets selected`, 'Press Delete in the green bar to remove them all'); };
A.shpickwait = () => { UI.shSel = new Set(sheetsOf(R.bid).filter(x => !inMasterSh(x)).map(x => x.id)); render(); toast(`${UI.shSel.size} sheets selected`, 'Press Delete in the green bar to remove them all'); };
A.shpicknone = () => { UI.shSel.clear(); render(); };
A.shpickdup = () => { UI.shSel = new Set(sheetsOf(R.bid).filter(x => /\(\d+\)/.test(x.name)).map(x => x.id)); render(); toast(`${UI.shSel.size} copies selected`, 'Check the list, then press Delete'); };
A.shbulkdel = () => { [...UI.shSel].forEach(id => { if (!SH(id)) UI.shSel.delete(id); }); const ids = [...UI.shSel], n = S.rows.filter(r => ids.includes(r.sheetId)).length;
  confirmBox(`Delete ${ids.length} sheet${ids.length > 1 ? 's' : ''}?`, `They are removed for everyone — from the sheet tabs, the master sheet, reports and follow-ups. Their ${n.toLocaleString('en-IN')} records go to Deleted rows (Master sheet tab ▾) for 30 days.`, 'shbulkdelgo'); };
A.shbulkdelgo = async () => { const bid = R.bid, ids = [...UI.shSel].filter(id => SH(id)); let done = 0, miss = 0; closeModal(); progOpen(`Deleting ${ids.length} sheets`, `0 of ${ids.length}`);
  try { for (let i = 0; i < ids.length; i += 5) { if (progCancelled()) break; const part = ids.slice(i, i + 5);
      const r = await api('POST', `/businesses/${bid}/sheets/delete`, { ids: part }); const gone = new Set([...r.deleted, ...r.missing]);
      S.sheets = S.sheets.filter(x => !gone.has(x.id)); S.rows = S.rows.filter(x => !gone.has(x.sheetId)); gone.forEach(id => UI.shSel.delete(id)); done += r.deleted.length; miss += r.missing.length;
      progSet(i + part.length, ids.length, `${i + part.length} of ${ids.length} sheets`); } }
  catch (e) { toast(e.message || 'Delete failed', 'Sheets already deleted stay deleted; press Delete again for the rest', 1); }
  const stopped = progCancelled(); progClose(); render(); toast(`${done} sheet${done === 1 ? '' : 's'} deleted`, stopped ? `Stopped — ${UI.shSel.size} still selected` : miss ? `${miss} were already gone` : ''); };
A.shconnect = el => { closePop(); const sh = SH(el.dataset.id); if (!sh) return; UI.shm = { sid: sh.id, map: { ...((sh.master && sh.master.map) || {}) }, arm: '' }; UI.src.step = 'shmap'; UI.src.bid = sh.businessId; if (R.tab === 'sources' && R.bid === sh.businessId) render(); else go(`/b/${sh.businessId}/sources`); };
A.shoff = el => confirmBox('Disconnect from the master sheet?', 'The sheet and its records stay as they are, but they no longer show in the master sheet, reports or follow-ups. You can connect it again any time.', 'shoffgo', { id: el.dataset.id });
A.shoffgo = el => run(async () => { const r = await api('PUT', `/sheets/${el.dataset.id}/master`, { on: false }); putSheet(r.sheet); closeModal(); render(); }, 'Disconnected from the master sheet');
A.shback = () => { UI.src.step = 'list'; UI.shm = null; render(); };
A.shclear = el => shConnect(el.dataset.h, '');
A.shconfirm = () => { const M = UI.shm, sh = SH(M.sid); run(async () => { const r = await api('PUT', `/sheets/${sh.id}/master`, { map: M.map, confirm: true }); putSheet(r.sheet); (r.rows || []).forEach(putRow); UI.src.step = 'list'; UI.shm = null; render();
  if (r.report) toast(`“${sh.name}” is in the master sheet`, `${r.report.rows} records updated${r.report.problems ? ` · ${r.report.problems} values could not be read (left as they were)` : ''}`); else toast(`“${sh.name}” is in the master sheet`); }); };
function shConnect(cid, k) { const M = UI.shm; if (!M) return; if (k) { const other = Object.keys(M.map).find(x => x !== cid && M.map[x] === k); if (other) { delete M.map[other]; toast('Moved', `${fieldLabelSh(k)} now takes this column`); } M.map[cid] = k; } else delete M.map[cid]; M.arm = ''; M.dirty = true; render(); }
const mcolsOf = bid => ((B(bid) || {}).masterCols || []);
const MF_UI = bid => [...(UI.src.fields && UI.src.fields.length ? UI.src.fields : [['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'], ['source', 'Source'], ['status', 'Status'], ['priority', 'Priority'], ['owner', 'POC'], ['added', 'Date added'], ['followUp', 'Next follow-up'], ['closed', 'Closing date'], ['price', 'Final deal value'], ['budget', 'Client budget'], ['notes', 'Notes'], ['color', 'Colour label']].map(([k, l]) => ({ k, l }))).filter(x => x.k !== 'crmId'), ...mcolsOf(bid || UI.src.bid).map(x => ({ k: 'm:' + x.id, l: x.name, custom: true, mc: x }))];
const MRULE_ = () => ({ name: 'Text · used to match duplicates', phone: 'Phone · digits only, matches duplicates', email: 'Email · matches duplicates', source: 'Dropdown · lead source', status: 'Dropdown · ' + STATUSES.join(', '), priority: 'Dropdown · ' + PRIOS.join(', '), owner: 'Team member (POC)', added: 'Date & time', followUp: 'Date & time · reminder', closed: 'Date', price: 'Price ₹ · Indian commas', budget: 'Price ₹ · Indian commas', notes: 'Long text', color: 'Colour label' });
const mcRule = x => x.mc ? ({ text: 'Text', number: 'Number', price: 'Price ₹ · Indian commas', date: 'Date' }[x.mc.type] || (x.mc.type === 'select' ? 'Dropdown · ' + (x.mc.options || []).join(', ') : 'Text')) + (x.mc.fx ? ' · fixed' : '') : MRULE_()[x.k] || '';
const fieldLabelSh = k => (MF_UI().find(x => x.k === k) || {}).l || k;
function shMapView(b) {
  if (!UI.src.fields.length) srcLoad(b.id, true);
  const M = UI.shm, sh = SH(M.sid), rows = S.rows.filter(r => r.sheetId === sh.id), m = sh.master || {}, T = MF_UI(sh.businessId);
  const head = `<div class="card" style="margin-bottom:10px"><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="shback">← All sheets</button><div><b>${esc(sh.name)}</b> <span class="small muted">${esc(SH_FROM(sh))} · ${rows.length} records · ${sh.columns.length} columns</span></div><span class="pill ${shState(sh)[0]}">${esc(shState(sh)[1])}</span><span class="sp"></span><button class="btn sm" data-go="/b/${b.id}/sheets/${sh.id}">Open sheet</button></div>
</div>`;
  if (!m.raw) return head + `<div class="card"><b>This sheet already uses the master columns</b> (Name, Phone, Email, Status…), so there is nothing to connect.<p class="small muted">${inMasterSh(sh) ? 'Its records are in the master sheet.' : 'Its records are waiting — confirm to add them to the master sheet.'}</p>
    <div class="row" style="gap:8px">${inMasterSh(sh) && sh.master ? `<button class="btn sm" data-act="shoff" data-id="${sh.id}">Disconnect</button>` : ''}${!inMasterSh(sh) ? `<button class="btn pri" data-act="shconfirm">✓ Confirm — add to master sheet</button>` : ''}</div></div>`;
  const byT = {}; Object.entries(M.map).forEach(([c, t]) => { (byT[t] = byT[t] || []).push(c); });
  const samp = c => rows.map(r => (r.data || {})[c.id]).filter(Boolean).slice(0, 3);
  const left = sh.columns.map(c => { const t = M.map[c.id] || '';
    return `<div class="cbl ${M.arm === c.id ? 'arm' : ''}" data-h="${c.id}" draggable="true" title="Drag onto a master column, or click it and then a master column">
      <div class="row" style="gap:6px"><span class="grip" aria-hidden="true">⋮⋮</span><b class="cbn">${esc(c.name)}</b><span class="sp"></span><span class="pill ${t ? 'ok' : ''}">${t ? 'Connected' : 'Sheet only'}</span></div>
      <div class="small muted cbs">${samp(c).map(esc).join(' · ') || '—'}</div>
      <div class="row" style="gap:6px;margin-top:4px"><select class="sel sm shpick" data-h="${c.id}" aria-label="Master column for ${esc(c.name)}"><option value="">— Keep in this sheet only —</option>${T.map(x => `<option value="${x.k}" ${t === x.k ? 'selected' : ''}>${esc(x.l)}</option>`).join('')}</select>${t ? `<button class="btn xs" data-act="shclear" data-h="${c.id}" aria-label="Disconnect">✕</button>` : ''}</div></div>`; }).join('');
  const right = T.map(x => { const cs = byT[x.k] || [];
    const gets = cs.length ? cs.map(id => esc((sh.columns.find(c => c.id === id) || {}).name || '')).join(' + ') : x.k === 'status' ? 'CRM default: New' : x.k === 'priority' ? 'CRM default: Medium' : x.k === 'owner' ? 'Unassigned' : x.k === 'added' ? 'Import time' : x.k === 'source' ? 'Excel / Sheets' : 'Blank';
    return `<div class="cbr ${cs.length ? 'has' : ''} ${M.arm ? 'armable' : ''}" data-k="${x.k}" tabindex="0" role="button"><div class="row" style="gap:6px"><b>${esc(x.l)}</b><span class="sp"></span>${x.custom && canManage(b.id) ? `<button class="btn xs ghost" data-act="mcmanage" data-id="${b.id}" title="Edit name, type and dropdown options">✎ Edit</button>` : ''}${cs.length ? '<span class="okc">✓</span>' : ''}</div><div class="small ${cs.length ? '' : 'muted'}">${cs.length ? '← ' : ''}${gets}</div>${mcRule(x) ? `<div class="small muted" style="margin-top:2px" title="${esc(mcRule(x))}">Rule: ${esc(mcRule(x).length > 70 ? mcRule(x).slice(0, 70) + '…' : mcRule(x))}</div>` : ''}</div>`; }).join('');
  const hasKey = byT.name || byT.phone || byT.email, n = Object.keys(M.map).length;
  return head + `<div class="card cbwrap"><div class="row" style="gap:8px;margin-bottom:8px"><span class="pill ok">${n} connected</span><span class="pill">${sh.columns.length - n} sheet only</span>${M.arm ? '<span class="pill info">Now click a master column · Esc to cancel</span>' : ''}</div>
   <div class="cb" id="cb"><div class="cbcol"><div class="cbh">This sheet's columns (${sh.columns.length})</div>${left}</div><div class="cbmid"></div><div class="cbcol cbsticky"><div class="cbh">Master sheet columns</div>${right}${canManage(b.id) ? `<button class="btn sm cbadd" data-act="mcadd" data-id="${b.id}">＋ Add a master column${M.arm ? ' and connect it' : ''}</button>` : ''}</div><svg class="cbsvg" aria-hidden="true"></svg></div></div>
   <div class="card srcconf ${m.on && m.conf && !M.dirty ? 'ok' : ''}" style="margin-top:10px"><div class="row" style="gap:10px;flex-wrap:wrap"><div><b>${m.on && m.conf ? 'Connected' : 'Confirm connections'}</b><div class="small muted">${m.on && m.conf ? `by ${esc(m.conf.by)} · ${fDT(m.conf.at)}. ${M.dirty ? '<b class="warntxt">You changed connections — confirm to re-apply them to every record.</b>' : 'Change any connection and confirm again to re-apply.'}` : hasKey ? `Confirm to fill the master columns of all ${rows.length} records and show them in the master sheet.` : 'Connect at least one of Name, Phone or Email.'}</div></div><span class="sp"></span>
    ${m.on && m.conf ? `<button class="btn sm" data-act="shoff" data-id="${sh.id}">Disconnect</button>` : ''}<button class="btn pri" data-act="shconfirm" ${hasKey ? '' : 'disabled'}>✓ ${m.on && m.conf ? 'Save & re-apply' : 'Confirm & add to master sheet'}</button></div></div>`;
}
function shLines() {
  const cb = $('#cb'), svg = cb && cb.querySelector('.cbsvg'), M = UI.shm; if (!cb || !svg || !M) return;
  const box = cb.getBoundingClientRect(); svg.setAttribute('width', box.width); svg.setAttribute('height', box.height); let out = '';
  const rc = cb.querySelector('.cbsticky'), rb = rc ? rc.getBoundingClientRect() : null;   // the master column list stays on screen and scrolls by itself: keep line ends inside it
  for (const [c, t] of Object.entries(M.map)) { const l = cb.querySelector(`.cbl[data-h="${CSS.escape(c)}"]`), r = cb.querySelector(`.cbr[data-k="${CSS.escape(t)}"]`); if (!l || !r) continue;
    const a = l.getBoundingClientRect(), d = r.getBoundingClientRect(), x1 = a.right - box.left, y1 = a.top + 18 - box.top, x2 = d.left - box.left, mx = (x1 + x2) / 2; let y2 = d.top + d.height / 2 - box.top; if (rb) y2 = Math.max(rb.top + 6 - box.top, Math.min(rb.bottom - 6 - box.top, y2));
    out += `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" stroke="#16a34a" stroke-width="2" fill="none"/><circle cx="${x1}" cy="${y1}" r="3.5" fill="#16a34a"/><circle cx="${x2}" cy="${y2}" r="3.5" fill="#16a34a"/>`; }
  svg.innerHTML = out;
}
document.addEventListener('click', e => {
  if (UI.src.step !== 'shmap' || !UI.shm || e.target.closest('input,select,button,a')) return;
  const l = e.target.closest('.cbl'), r = e.target.closest('.cbr');
  if (l) { UI.shm.arm = UI.shm.arm === l.dataset.h ? '' : l.dataset.h; render(); return; }
  if (r && UI.shm.arm) shConnect(UI.shm.arm, r.dataset.k);
}, true);
document.addEventListener('change', e => { const el = e.target; if (el && el.classList && el.classList.contains('shpick')) shConnect(el.dataset.h, el.value); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.shm && UI.shm.arm) { UI.shm.arm = ''; render(); } });
window.addEventListener('resize', () => { if (UI.src.step === 'shmap') shLines(); });
let shRaf = 0; document.addEventListener('scroll', () => { if (UI.src.step !== 'shmap' || shRaf) return; shRaf = requestAnimationFrame(() => { shRaf = 0; shLines(); }); }, true);   // lines follow while the page or the master list scrolls


// ---------- master columns (extra columns of the master sheet, added once, connectable from every sheet) ----------
A.mcadd = el => { closePop(); const bid = el.dataset.id;
  modal('Add a master column', `<p class="hint" style="margin-top:0">A master column is added once to the master sheet. Every sheet can then connect one of its columns to it.</p><div class="form"><label class="f full">Column name<input class="inp" id="mcN" placeholder="Business name"></label><label class="f">Type<select class="sel" id="mcT"><option value="text">Text</option><option value="number">Number</option><option value="price">Price (₹ 1,00,000)</option><option value="date">Date</option><option value="select">Dropdown / Status</option></select></label><label class="f full mcO" style="display:none">Dropdown options <span class="muted">(comma separated)</span><input class="inp" id="mcO" placeholder="New, Called, Visited, Booked"></label></div>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="mcaddgo" data-id="${bid}">Add column</button>`); };
A.mcaddgo = el => { const bid = el.dataset.id, name = v('mcN').trim(); if (!name) return toast('Enter a column name', '', 1);
  run(async () => { const prev = mcolsOf(bid), r = await api('PUT', `/businesses/${bid}/master-cols`, { cols: [...prev, { name, type: v('mcT'), options: v('mcT') === 'select' ? v('mcO') : undefined }] }); const b = B(bid); b.masterCols = r.masterCols; closeModal();
    const nc = r.masterCols.find(x => !prev.some(y => y.id === x.id));
    if (nc && UI.src.step === 'shmap' && UI.shm && UI.shm.arm) shConnect(UI.shm.arm, 'm:' + nc.id); else if (nc && UI.src.step === 'map' && UI.src.arm) await srcConnect(UI.src.arm, 'm:' + nc.id); else render(); }, `Master column “${name}” added`); };
A.mcmanage = el => { closePop(); const bid = el.dataset.id; UI.mcEdit = mcolsOf(bid).map(x => ({ ...x }));
  const draw = () => `${UI.mcEdit.map((c, i) => `<div class="row" style="gap:6px;margin-bottom:6px"><input class="inp mcn" data-i="${i}" value="${esc(c.name)}"><select class="sel sm mct" data-i="${i}">${[['text', 'Text'], ['number', 'Number'], ['price', 'Price ₹'], ['date', 'Date'], ['select', 'Dropdown']].map(([t, l]) => `<option value="${t}" ${c.type === t ? 'selected' : ''}>${l}</option>`).join('')}</select><input class="inp sm mco" data-i="${i}" style="${c.type === 'select' ? '' : 'display:none;'}flex:1" value="${esc((c.options || []).join(', '))}" placeholder="Options, comma separated">${c.fx ? '<span class="pill ok" title="Fixed column — rename or move it, it cannot be deleted">Fixed</span>' : `<button class="btn xs danger" data-act="mcdel" data-i="${i}" aria-label="Delete">✕</button>`}</div>`).join('') || '<p class="hint">No master columns yet.</p>'}`;
  modal('Master columns', `<p class="hint" style="margin-top:0">The fixed columns (Name, Phone, Email, Status…) are always there. These are your own extra master columns. Deleting one removes it from every sheet's connections.</p><div id="mcList">${draw()}</div><button class="btn sm" data-act="mcnew">＋ Add</button>`,
   `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="mcsave" data-id="${bid}">Save</button>`); UI.mcDraw = draw; };
const mcKeep = () => { $$('.mcn').forEach(x => { UI.mcEdit[+x.dataset.i].name = x.value; }); $$('.mct').forEach(x => { UI.mcEdit[+x.dataset.i].type = x.value; }); $$('.mco').forEach(x => { UI.mcEdit[+x.dataset.i].options = x.value.split(',').map(y => y.trim()).filter(Boolean); }); };
document.addEventListener('change', e => { const t = e.target; if (t.id === 'mcT') { const o = $('.mcO'); if (o) o.style.display = t.value === 'select' ? '' : 'none'; } if (t.classList && t.classList.contains('mct')) { const o = $(`.mco[data-i="${t.dataset.i}"]`); if (o) o.style.display = t.value === 'select' ? '' : 'none'; } });
A.mcnew = () => { mcKeep(); UI.mcEdit.push({ name: '', type: 'text' }); $('#mcList').innerHTML = UI.mcDraw(); };
A.mcdel = el => { mcKeep(); if (UI.mcEdit[+el.dataset.i].fx) return toast('Fixed columns cannot be deleted', '', 1); UI.mcEdit.splice(+el.dataset.i, 1); $('#mcList').innerHTML = UI.mcDraw(); };
A.mcsave = el => { mcKeep(); const bid = el.dataset.id; run(async () => { const r = await api('PUT', `/businesses/${bid}/master-cols`, { cols: UI.mcEdit.filter(x => x.name.trim()) }); B(bid).masterCols = r.masterCols; closeModal(); render(); }, 'Master columns saved'); };


A.extopen = el => { const b = B(el.dataset.id); UI.src.keyLoaded = false; modal('Google Sheets extension', `<div id="extBox">${extCard(b)}</div>`, `<button class="btn" data-act="close">Close</button>`, { wide: true }); };


A.srctosheet = el => confirmBox('Make this a sheet tab?', 'It becomes its own sheet tab with its original columns, not connected to the master sheet. The staged copy is removed. Records you already imported from it stay where they are.', 'srctosheetgo', { id: el.dataset.id });
A.srctosheetgo = el => run(async () => { closeModal(); const r = await api('POST', `/sources/${el.dataset.id}/to-sheet`); putSheet(r.sheet); r.rows.forEach(putRow); UI.src.list = null; await srcLoad(UI.src.bid, true); render(); }, 'Sheet tab created — connect it when ready');
A.srctosheetall = el => confirmBox('Make all into sheet tabs?', 'Each older staged upload becomes its own sheet tab with its original columns, not connected to the master sheet. The staged copies are removed. Records already imported stay where they are.', 'srctosheetallgo', { id: el.dataset.id });
A.srctosheetallgo = () => run(async () => { closeModal(); const list = (UI.src.list || []).filter(x => x.type !== 'gsheet'); for (const x of list) { const r = await api('POST', `/sources/${x.id}/to-sheet`); putSheet(r.sheet); r.rows.forEach(putRow); } UI.src.list = null; await srcLoad(UI.src.bid, true); render(); }, 'Sheet tabs created');


// ---------- row selection by row numbers + side panel (every option applies straight away) ----------
const rowRange = (a, b) => { const lo = Math.max(0, Math.min(a, b)), hi = Math.max(a, b); return (UI.vrows || []).slice(lo, hi + 1); };
function paintRowSel() { $$('.gs tbody tr[data-rid]').forEach(tr => tr.classList.toggle('chk', UI.sel.has(tr.dataset.rid))); const c = $('.selp .spn'); if (c) c.textContent = UI.sel.size; }
A.selallrows = el => { const sc = UI.scopes[el.dataset.g]; const ids = gfilter(sc).map(r => r.id); const all = ids.length && ids.every(i => UI.sel.has(i)); UI.sel.clear(); if (!all) ids.forEach(i => UI.sel.add(i)); softRender(); };
const selRows = () => S.rows.filter(r => UI.sel.has(r.id));
function selPanel(sc) {
  const rows = selRows(), n = rows.length, bids = new Set(rows.map(r => r.businessId)), bid = bids.size === 1 ? [...bids][0] : '';
  const ed = rows.some(r => canEdit(r)), asg = bid && canAsg(bid), mv = bid && (canWork(bid) || CAN(bid, 'lead.bulk')), del = bid ? canManage(bid) : isSuper();
  const one = (k) => { const v = new Set(rows.map(r => r[k] || '')); return v.size === 1 ? [...v][0] : null; };
  const st = one('status'), pr = one('priority'), ow = one('owner'), col = one('color'), sh = one('sheetId');
  const total = gfilter(sc).length;
  const chip = (act, v, label, on, extra) => `<button class="spc ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}" ${extra || ''}>${label}</button>`;
  return `<aside class="selp" aria-label="Selected rows">
   <div class="sph"><b><span class="spn">${n}</span> row${n === 1 ? '' : 's'} selected</b><span class="sp"></span><button class="btn xs ghost icon" data-act="spclear" aria-label="Clear selection" title="Clear (Esc)">✕</button></div>
   ${n < total ? `<button class="lnk small spall" data-act="spall" data-g="${esc(sk(sc))}">Select all ${total.toLocaleString('en-IN')} rows</button>` : ''}
   ${ed ? `<div class="sps"><div class="spl">Status</div><div class="spg">${STATUSES.map(x => chip('spset', x, esc(x), st === x, 'data-k="status"')).join('')}</div></div>
   <div class="sps"><div class="spl">Priority</div><div class="spg">${PRIOS.map(x => chip('spset', x, esc(x), pr === x, 'data-k="priority"')).join('')}</div></div>` : ''}
   ${ed && asg ? `<div class="sps"><div class="spl">Assign to</div><select class="sel sm spsel" data-k="owner" aria-label="Assign to"><option value="" ${ow === null ? 'selected' : ''} disabled>${ow === null ? 'Mixed — choose…' : 'Choose…'}</option><option value="-" ${ow === '' ? 'selected' : ''}>Unassigned</option>${assignable(bid).filter(u => u.role !== 'viewer').map(u => `<option value="${u.id}" ${ow === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>` : ''}
   ${ed && (CAN(bid, 'fu.edit') || canWork(bid)) ? `<div class="sps"><div class="spl">Follow-up</div><div class="spg">${chip('spfu', 'h1', 'In 1 hour')}${chip('spfu', 'tm', 'Tomorrow 10am')}${chip('spfu', 'd3', 'In 3 days')}${chip('spfu', 'w1', 'Next week')}${CAN(bid, 'fu.delete') ? chip('spfu', 'x', 'Remove') : ''}</div><input class="inp sm spdt" type="datetime-local" aria-label="Pick a date and time"></div>` : ''}
   ${ed && bid ? `<div class="sps"><div class="spl">Colour</div><div class="spg">${colorsOf(bid).map(c => `<button class="spc spcol ${col === c ? 'on' : ''}" data-act="spcolor" data-v="${c}" title="${esc(labelsOf(bid)[c] || LABELS[c] || c)}"><i class="cd" style="--c:var(--c-${c})"></i>${esc(labelsOf(bid)[c] || LABELS[c] || c)}</button>`).join('')}${chip('spcolor', '', '✕ None', col === '')}</div></div>` : ''}
   ${mv ? `<div class="sps"><div class="spl">Move to sheet</div><select class="sel sm spsel" data-k="sheetId" aria-label="Move to sheet"><option value="" selected disabled>${sh ? 'Choose a sheet…' : 'Choose…'}</option>${sheetsOf(bid).filter(x => x.id !== sh).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div>` : ''}
   ${ed && sc.sid !== 'master' ? `<div class="sps"><div class="spl">Rows</div><div class="spg">${chip('spins', 'up', 'Insert row above')}${chip('spins', 'down', 'Insert row below')}${chip('spclr', '', 'Clear contents')}</div><div class="small muted" style="margin-top:6px">Drag a selected row number to move the rows.</div></div>` : ''}
   <div class="spf">${chip('spcopy', '', 'Copy')}${pperm('export') ? chip('spexport', '', 'Export') : ''}${del ? `<button class="spc danger" data-act="spdel">Delete ${n}</button>` : ''}</div>
   <div class="small muted spt">Changes apply straight away · Ctrl+Z to undo</div></aside>`;
}
const fuAt = k => { const n = Date.now(), d = new Date(); if (k === 'h1') return n + 3600e3; if (k === 'd3') return n + 3 * 864e5; if (k === 'w1') return n + 7 * 864e5; d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d.getTime(); };
async function spApply(patch, label) { const ids = selRows().filter(r => canEdit(r)).map(r => r.id); if (!ids.length) return toast('You can only view these rows', '', 1);
  await run(async () => { const r = await batchU({ ids, action: 'update', patch }, label + ` on ${ids.length} row${ids.length > 1 ? 's' : ''}`); (r.rows || []).forEach(putRow); if (r.denied) toast(`${r.denied} change${r.denied > 1 ? 's were' : ' was'} not allowed`); softRender(); }, `${label} · ${ids.length} row${ids.length > 1 ? 's' : ''}`); }
A.spset = el => spApply({ [el.dataset.k]: el.dataset.v }, el.dataset.k === 'status' ? 'Status ' + el.dataset.v : 'Priority ' + el.dataset.v);
A.spfu = el => spApply({ followUp: el.dataset.v === 'x' ? null : fuAt(el.dataset.v) }, el.dataset.v === 'x' ? 'Follow-up removed' : 'Follow-up ' + fDT(fuAt(el.dataset.v)));
A.spcolor = el => spApply({ color: el.dataset.v }, el.dataset.v ? 'Colour ' + (LABELS[el.dataset.v] || el.dataset.v) : 'Colour removed');
A.spclear = () => { UI.sel.clear(); UI.selAnchor = null; softRender(); };
A.spall = el => { const sc = UI.scopes[el.dataset.g]; gfilter(sc).forEach(r => UI.sel.add(r.id)); softRender(); };
A.spcopy = () => { const cols = (UI.dcols || []).filter(c => c.k !== 'act' && c.k !== 'color'), rows = (UI.vrows || []).filter(id => UI.sel.has(id)).map(id => S.rows.find(r => r.id === id)).filter(Boolean);
  copyText([cols.map(c => c.l).join('\t'), ...rows.map(r => cols.map(c => String(shownVal(r, c) ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n'), `Copied ${rows.length} rows — paste into Excel or Google Sheets`); };
A.spexport = () => download(`records-${ymd(Date.now())}.csv`, rowsCsv(selRows()));
A.delblank = el => { const ids = S.rows.filter(r => r.sheetId === el.dataset.id && isBlankRow(r)).map(r => r.id); if (!ids.length) return toast('No empty rows'); UI.blankIds = ids; confirmBox(`Delete ${ids.length} empty row${ids.length > 1 ? 's' : ''}?`, 'Only rows with nothing typed in them. They move to Deleted rows, and Ctrl+Z brings them back.', 'delblankgo'); };
A.delblankgo = () => run(async () => { closeModal(); const ids = UI.blankIds || []; await batchU({ ids, action: 'delete' }, `delete ${ids.length} empty rows`); S.rows = S.rows.filter(r => !ids.includes(r.id)); ids.forEach(id => UI.sel.delete(id)); softRender(); }, 'Empty rows deleted');
A.spdel = () => { const n = UI.sel.size; confirmBox(`Delete ${n} row${n > 1 ? 's' : ''}?`, 'They move to Deleted rows (you can restore them any time). You can also undo with Ctrl+Z.', 'spdelgo'); };
A.spdelgo = () => run(async () => { closeModal(); const ids = [...UI.sel]; await batchU({ ids, action: 'delete' }, `delete ${ids.length} rows`); S.rows = S.rows.filter(r => !ids.includes(r.id)); UI.sel.clear(); softRender(); }, 'Deleted');
document.addEventListener('change', e => { const el = e.target; if (!el || !el.classList) return;
  if (el.classList.contains('spsel') && el.value) { const k = el.dataset.k; if (k === 'owner') spApply({ owner: el.value === '-' ? '' : el.value }, el.value === '-' ? 'Unassigned' : 'Assigned to ' + uname(el.value)); else spApply({ sheetId: el.value }, 'Moved to ' + ((SH(el.value) || {}).name || 'sheet')); }
  if (el.classList.contains('spdt') && el.value) { const t = pDT(el.value); if (t) spApply({ followUp: t }, 'Follow-up ' + fDT(t)); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.sel && UI.sel.size && !UI.editing && $('#modal').hidden && !UI.popEl && $('.selp')) { UI.sel.clear(); softRender(); } });
// Ctrl+Z / Ctrl+Y also work when rows (not a cell) are selected or a panel button has focus
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || !$('.gs') || UI.editing || !$('#modal').hidden) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return; if (UI.anchor && curTd()) return; const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); undoRedo(false); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); undoRedo(true); } });
// right-click on selected rows (or on a row number): the same actions in a pop-up
function selMenu(x, y) {
  const rows = selRows(), n = rows.length, bid = (rows[0] || {}).businessId, ed = rows.some(r => canEdit(r)), asg = bid && canAsg(bid), del = bid ? canManage(bid) : isSuper();
  const sub = (title, items) => `<div class="mh small muted">${title}</div><div class="pmrow">${items}</div>`;
  const b = (act, v, label, k) => `<button class="mi pmc" data-act="${act}" data-v="${esc(v)}" ${k ? `data-k="${k}"` : ''}>${label}</button>`;
  UI.popAnchor = { getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y }) };
  popMenu(UI.popAnchor, `<div class="mh"><b>${n} row${n > 1 ? 's' : ''} selected</b></div>` + pi('spcopy', 'Copy rows  <span class="kb">Ctrl+C</span>') + (pperm('export') ? pi('spexport', 'Export to CSV') : '') +
    (ed ? sub('Status', STATUSES.map(s2 => b('spset', s2, esc(s2), 'status')).join('')) + sub('Priority', PRIOS.map(s2 => b('spset', s2, esc(s2), 'priority')).join('')) +
      sub('Follow-up', b('spfu', 'h1', 'In 1 hour') + b('spfu', 'tm', 'Tomorrow 10am') + b('spfu', 'd3', 'In 3 days') + (CAN(bid, 'fu.delete') ? b('spfu', 'x', 'Remove') : '')) +
      (bid ? sub('Colour', colorsOf(bid).map(c => `<button class="mi pmc" data-act="spcolor" data-v="${c}"><i class="cd" style="--c:var(--c-${c})"></i>${esc(labelsOf(bid)[c] || LABELS[c] || c)}</button>`).join('') + b('spcolor', '', '✕ None')) : '') +
      (asg ? sub('Assign to', assignable(bid).filter(u => u.role !== 'viewer').slice(0, 12).map(u => b('spown', u.id, esc(u.name))).join('') + b('spown', '-', 'Unassigned')) : '') : '<div class="mh small muted">View only</div>') +
    (ed && UI.scopes[UI.curScope] && UI.scopes[UI.curScope].sid !== 'master' ? '<hr>' + pi('spins', 'Insert row above', { v: 'up' }) + pi('spins', 'Insert row below', { v: 'down' }) + pi('spclr', 'Clear contents (keep rows)') : '') +
    (n === 1 ? '<hr>' + pi('open', 'Open record', { id: rows[0].id }) : '') + (del ? '<hr>' + pi('spdel', `🗑 Delete ${n} row${n > 1 ? 's' : ''}`, {}, 'danger') : ''));
}
A.spown = el => { closePop(); spApply({ owner: el.dataset.v === '-' ? '' : el.dataset.v }, el.dataset.v === '-' ? 'Unassigned' : 'Assigned to ' + uname(el.dataset.v)); };
document.addEventListener('contextmenu', e => {
  const tr = e.target.closest && e.target.closest('.gs tbody tr[data-rid]'); if (!tr) return;
  const onNum = !!e.target.closest('td.rn'); if (!onNum && !UI.sel.has(tr.dataset.rid)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!UI.sel.has(tr.dataset.rid)) { UI.sel.clear(); UI.sel.add(tr.dataset.rid); UI.selAnchor = UI.vrows.indexOf(tr.dataset.rid); softRender(); }
  setTimeout(() => selMenu(e.clientX, e.clientY), 0);
}, true);


// move the selected rows to another place in the sheet (row numbers stay 1, 2, 3…; the records move)
async function moveRows(ids, target) {
  const sc = UI.scopes[UI.curScope], g = gs(UI.curScope);
  if (!sc) return;
  if (g.sort !== 'pos' || g.dir < 0) { g.sort = 'pos'; g.dir = 1; softRender(); return toast('Switched to Sheet order so rows can be moved — drag the rows again'); }
  const order = UI.vrows.slice(), moving = order.filter(id => ids.includes(id)); if (!moving.length) return;
  if (moving.some(id => !canEdit(RW(id)))) return toast('You can only view some of these rows', '', 1);
  const tgtId = order[target], down = target > order.indexOf(moving[0]); const rest = order.filter(id => !ids.includes(id));
  let at = tgtId && !ids.includes(tgtId) ? rest.indexOf(tgtId) + (down ? 1 : 0) : Math.min(target, rest.length);
  const P = id => (RW(id) || {}).pos, lo = at > 0 ? P(rest[at - 1]) : null, hi = at < rest.length ? P(rest[at]) : null;
  const a = lo == null ? (hi == null ? 0 : hi - moving.length - 1) : lo, b = hi == null ? a + moving.length + 1 : hi;
  const after = moving.map((id, i) => ({ id, patch: { pos: a + (b - a) * (i + 1) / (moving.length + 1) } })), before = moving.map(id => ({ id, patch: { pos: P(id) } }));
  try { const res = await api('POST', '/rows/cells', { changes: after }); res.rows.forEach(putRow); undoPush({ label: `move ${moving.length} row${moving.length > 1 ? 's' : ''}`, before, after }); softRender(); toast(`Moved ${moving.length} row${moving.length > 1 ? 's' : ''}`); }
  catch (e) { toast(e.message, '', 1); }
}
A.addcn = el => { let n = el.dataset.v === 'custom' ? Math.round(+v('addcN')) : +el.dataset.v; if (!n || n < 1) return toast('Type how many columns to add', '', 1); n = Math.min(n, 50); const sh = SH(el.dataset.id); if (!sh) return;
  const used = new Set([...(UI.dcols || []).map(c => c.l), ...sh.columns.map(c => c.name)].map(x => String(x || '').toLowerCase())); let i = (UI.dcols || []).filter(c => c.letter).length; const add = [];
  while (add.length < n) { const nm = colLetter(i++); if (!used.has(nm.toLowerCase())) { used.add(nm.toLowerCase()); add.push({ name: nm, type: 'text', options: [] }); } }
  run(async () => { const before = sh.columns.map(c => ({ ...c })); const ns = await api('PUT', '/sheets/' + sh.id, { columns: [...sh.columns, ...add] }); putSheet(ns); const ids = ns.columns.slice(-n).map(c => c.id);
   undoPush({ label: 'add ' + n + ' column' + (n > 1 ? 's' : ''), fn: { undo: async () => putSheet(await api('PUT', '/sheets/' + sh.id, { columns: SH(sh.id).columns.filter(c => !ids.includes(c.id)) })), redo: async () => putSheet(await api('PUT', '/sheets/' + sh.id, { columns: [...SH(sh.id).columns, ...add] })) } });
   render(); setTimeout(() => { const w = $('.sheetwrap'); if (w) w.scrollLeft = w.scrollWidth; }, 50); }, n + ' column' + (n > 1 ? 's' : '') + ' added'); };
A.vwclear = el => { const g = gs(el.dataset.g); g.vw = ''; g.sg = ''; g.grp = ''; UI.rng = null; softRender(); };
A.addn = el => { let n = el.dataset.v === 'custom' ? Math.round(+v('addnN')) : +el.dataset.v; if (!n || n < 1) return toast('Type how many rows to add', '', 1); n = Math.min(n, 1000); const sid = el.dataset.id === 'master' ? v('addnS') : el.dataset.id; if (!sid) return toast('Choose the sheet tab the new rows go into', '', 1);
  run(async () => { const g = gs(UI.curScope); if (g.sort !== 'pos') { g.sort = 'pos'; g.dir = 1; } const res = await bulkU({ sheetId: sid, rows: Array.from({ length: n }, () => ({ source: 'Manual' })), dedupe: false, blank: true }, `add ${n} rows`); res.rows.forEach(putRow); if (el.dataset.id === 'master') { UI.keepBlank = UI.keepBlank || new Set(); res.rows.forEach(x => UI.keepBlank.add(x.id)); } softRender();
    const w = $('.sheetwrap'); if (w) w.scrollTop = w.scrollHeight; }, `Added ${n} empty row${n > 1 ? 's' : ''} at the end`); };
// insert empty rows above / below the selection; clear contents but keep the rows
A.spins = el => { closePop(); const sc = UI.scopes[UI.curScope]; if (!sc || sc.sid === 'master') return toast('Insert rows inside a sheet tab');
  const g = gs(UI.curScope); if (g.sort !== 'pos') { g.sort = 'pos'; g.dir = 1; softRender(); }
  const idx = UI.vrows.map((id, i) => UI.sel.has(id) ? i : -1).filter(i => i >= 0), up = el.dataset.v === 'up', ri = up ? Math.min(...idx) : Math.max(...idx), ids = UI.vrows, P = i => (RW(ids[i]) || {}).pos;
  const lo = up ? (ri > 0 ? P(ri - 1) : null) : P(ri), hi = up ? P(ri) : (ri + 1 < ids.length ? P(ri + 1) : null), pos = lo == null ? hi - 1 : hi == null ? lo + 1 : (lo + hi) / 2;
  run(async () => { let r = await addU({ sheetId: sc.sid, source: 'Manual' }); r = (await api('POST', '/rows/cells', { changes: [{ id: r.id, patch: { pos } }] })).rows[0] || r; putRow(r); softRender(); }, up ? 'Row inserted above' : 'Row inserted below'); };
A.spclr = () => { closePop(); const rows = selRows().filter(r => canEdit(r)); const cols = (UI.dcols || []).filter(c => !['act', 'color', 'added', 'status', 'priority', 'owner', 'source', 'sheet', 'business', 'category', 'wa', 'waAt', 'rep'].includes(c.k) && !V8K[c.k]);
  const ch = []; rows.forEach(r => cols.forEach(c => ch.push({ r, c, val: '' }))); applyChanges(ch, `clear ${rows.length} rows`).then(n => toast(`Cleared ${rows.length} row${rows.length > 1 ? 's' : ''} (rows kept)`)); };

// dropdown options of a column: a master dropdown column, or a sheet column of type dropdown / multi-select
function ddOptsOf(sc, c) {
  if (!c) return null;
  if (c.mcol && c.mcol.type === 'select' && c.mcol.fx !== 'temp') return { kind: 'm', opts: c.mcol.options || [] };
  if (c.k && c.k.startsWith('d:') && sc.sid !== 'master') { const sh = SH(sc.sid), col = sh && sh.columns.find(x => x.id === c.k.slice(2)); if (col && ['select', 'multi'].includes(col.type)) return { kind: 'd', opts: col.options || [], multi: col.type === 'multi' }; }
  return null;
}
// Delete dropdown options: tick options (select all / unused / search), remove them from the dropdown and empty them in the rows
A.ddoptdel = el => { closePop(); const g = el.dataset.g, k = el.dataset.v, sc = UI.scopes[g], c = UI.cols[k], D = ddOptsOf(sc, c); if (!D) return;
  const G = gs(g), keep = { ...G }; Object.keys(keep).forEach(x => { if (x.startsWith('xf:')) delete keep[x]; }); UI.grid[g] = keep; let base; try { base = gfilter(sc); } finally { UI.grid[g] = G; }
  const cnt = new Map(); base.forEach(r => { const v = String(rawVal(r, c) ?? '').trim(); if (!v) return; (D.multi ? v.split(',').map(x => x.trim()) : [v]).forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1)); });
  const all = [...new Set([...D.opts, ...cnt.keys()])];
  UI.dod = { g, k, ids: base.map(r => r.id), all, multi: D.multi, kind: D.kind, sid: sc.sid, bid: sc.bid };
  modal(`Delete options of “${c.l}”`, `<input class="inp" id="dodQ" placeholder="Search options…" autocomplete="off" style="margin-bottom:8px">
    <div class="row" style="gap:6px;margin-bottom:6px"><button class="btn xs" data-act="dodsel" data-v="all">Select all</button><button class="btn xs" data-act="dodsel" data-v="none">Select none</button><button class="btn xs" data-act="dodsel" data-v="unused">Select unused</button><span class="sp"></span><span class="small muted" id="dodN">0 selected</span></div>
    <div class="xfl" style="max-height:46vh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px">${all.map(o => `<label class="xfi" data-t="${esc(o.toLowerCase())}"><input type="checkbox" class="dodc" value="${esc(o)}"><span class="xn">${esc(o)}</span><span>${cnt.get(o) || 0}</span></label>`).join('') || '<div class="muted small" style="padding:8px">No options</div>'}</div>
    <label class="sw small" style="margin-top:10px"><input type="checkbox" id="dodE" checked>Also empty these values in the rows (the rows stay)</label>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="dodgo">Delete selected</button>`); };
const dodCount = () => { const n = $$('.dodc').filter(x => x.checked).length, el = $('#dodN'); if (el) el.textContent = n + ' selected'; };
A.dodsel = el => { const m = el.dataset.v; $$('.dodc').forEach(x => { if (x.closest('.xfi').hidden) return; x.checked = m === 'all' ? true : m === 'none' ? false : x.closest('.xfi').lastElementChild.textContent === '0'; }); dodCount(); };
document.addEventListener('input', e => { if (e.target.id !== 'dodQ') return; const q = e.target.value.trim().toLowerCase(); $$('.dodc').forEach(x => { const l = x.closest('.xfi'); l.hidden = q && !l.dataset.t.includes(q); }); });
document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('dodc')) dodCount(); });
A.dodgo = () => { const P = UI.dod, del = $$('.dodc').filter(x => x.checked).map(x => x.value), emp = v('dodE'); if (!del.length) return toast('Tick the options to delete first', '', 1);
  const used = del.reduce((m, o) => m + (+(($$('.dodc').find(x => x.value === o) || {}).closest?.('.xfi')?.lastElementChild?.textContent) || 0), 0);
  P.del = del; P.emp = emp; closeModal();
  confirmBox(`⚠ Delete ${del.length} option${del.length > 1 ? 's' : ''}?`, `${del.slice(0, 8).map(x => '“' + x + '”').join(', ')}${del.length > 8 ? ` and ${del.length - 8} more` : ''} will be removed from the “${(UI.cols[P.k] || {}).l}” dropdown.${emp && used ? ` ${used} cell${used === 1 ? '' : 's'} using them will be emptied (the rows stay; Ctrl+Z puts the cells back).` : used ? ` ${used} cell${used === 1 ? '' : 's'} keep their text.` : ''} Removed options do not come back with Ctrl+Z.`, 'dodgo2', {}); };
A.dodgo2 = () => run(async () => { closeModal(); const P = UI.dod, c = UI.cols[P.k], del = P.del || [], emp = P.emp; if (!del.length) return;
  const DS = new Set(del);
  // 1. remove from the dropdown first (so auto-detect cannot fill them back in)
  if (P.kind === 'm') { if (!canManage(P.bid)) throw new Error('Only the business admin can change master dropdowns'); const cols = mcolsOf(P.bid).map(x => x.id !== c.mcol.id ? x : { ...x, options: (x.options || []).filter(o => !DS.has(o)), kw: Object.fromEntries(Object.entries(x.kw || {}).filter(([o]) => !DS.has(o))) }); const r = await api('PUT', `/businesses/${P.bid}/master-cols`, { cols }); B(P.bid).masterCols = r.masterCols; }
  else { const sh = SH(P.sid), cid = P.k.slice(2); putSheet(await api('PUT', '/sheets/' + sh.id, { columns: sh.columns.map(x => x.id === cid ? { ...x, options: (x.options || []).filter(o => !DS.has(o)) } : x) })); }
  // 2. empty them in the rows
  let n = 0; if (emp) { const ch = []; P.ids.map(RW).filter(r => r && canEdit(r)).forEach(r => { const v0 = String(rawVal(r, c) ?? '').trim(); if (!v0) return;
      if (P.multi) { const parts = v0.split(',').map(x => x.trim()).filter(Boolean), left = parts.filter(x => !DS.has(x)); if (left.length !== parts.length) ch.push({ r, c, val: left.join(', ') }); } else if (DS.has(v0)) ch.push({ r, c, val: '' }); });
    if (ch.length) n = await applyChanges(ch, 'delete options of ' + (c.l || c.k)); }
  softRender(); toast(`${del.length} option${del.length > 1 ? 's' : ''} deleted`, emp ? `${n} row${n === 1 ? '' : 's'} emptied` : 'Rows kept their values'); });
A.colfilt = el => { if (el.closest && el.closest('.pop') && UI.cmAnchor) el = { dataset: el.dataset, getBoundingClientRect: () => UI.cmAnchor.getBoundingClientRect() }; const k = el.dataset.v, g = el.dataset.g, sc = UI.scopes[g], c = UI.cols[k]; if (!sc || !c) return A.colmenu(el);
  UI.xfEl = el; const G = gs(g), cur = G['xf:' + k];
  const others = { ...G }; delete others['xf:' + k]; UI.grid[g] = others; let base; try { base = gfilter(sc); } finally { UI.grid[g] = G; }
  const cnt = new Map(); base.forEach(r => xfVals(r, c).forEach(v => cnt.set(v, (cnt.get(v) || 0) + 1)));
  xfOptions(sc, c).forEach(o => { if (!cnt.has(o)) cnt.set(o, 0); });
  const vals = [...cnt.keys()].sort((a, b) => (a === '(Blanks)') - (b === '(Blanks)') || String(a).localeCompare(String(b), undefined, { numeric: true }));
  const on = v => !cur || cur.includes(v), shown = gfilter(sc).length;
  const opts = xfOptions(sc, c), editable = !['rep', 'added', 'sheet', 'category', 'business', 'wa', 'waAt', 'act', 'color'].includes(k) && !V8K[k] && !isViewer();
  const setter = editable ? `<div class="xfset"><div class="small muted">Set all <b>${shown}</b> shown row${shown === 1 ? '' : 's'} to</div><div class="row" style="gap:6px">${opts.length ? `<select class="sel sm" id="xfV">${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>` : `<input class="inp sm" id="xfV" placeholder="Type a value">`}<button class="btn sm" data-act="xfset" data-keep="1" data-g="${esc(g)}" data-v="${esc(k)}">Set</button></div></div>` : '';
  popMenu(el, `<div class="xf"><div class="xfh"><button class="mi" data-act="sortc" data-g="${esc(g)}" data-v="${esc(k)}" data-d="1">Sort A → Z</button><button class="mi" data-act="sortc" data-g="${esc(g)}" data-v="${esc(k)}" data-d="-1">Sort Z → A</button><button class="mi" data-act="frzto" data-v="${esc(k)}">Freeze up to this column</button>${frzN() ? '<button class="mi" data-act="frzoff">Unfreeze columns</button>' : ''}</div>
    <div class="xfb"><div class="mh small muted">Filter ${esc(c.l || '')}</div><input class="inp sm" id="xfQ" placeholder="Search values…" autocomplete="off">
    <label class="xfi xfall"><input type="checkbox" id="xfAll" ${!cur ? 'checked' : ''}><b>Select all</b><span>${base.length}</span></label>
    <div class="xfl">${vals.map(v => `<label class="xfi" data-t="${esc(String(v).toLowerCase())}"><input type="checkbox" class="xfc" value="${esc(v)}" ${on(v) ? 'checked' : ''}><span class="xn">${esc(v)}</span><span>${cnt.get(v)}</span></label>`).join('') || '<div class="small muted" style="padding:6px">No values</div>'}</div>
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm pri" data-act="xfapply" data-keep="1" data-g="${esc(g)}" data-v="${esc(k)}">Apply</button>${cur ? `<button class="btn sm" data-act="xfclear" data-g="${esc(g)}" data-v="${esc(k)}">Clear filter</button>` : ''}${editable ? `<span class="sp"></span><button class="btn sm danger" data-act="xfdel" data-keep="1" data-g="${esc(g)}" data-v="${esc(k)}" title="Empty these values in every row${c.mcol && c.mcol.type === 'select' ? ' and remove them from the dropdown' : ''}">Delete ticked</button>` : ''}</div>
    ${editable ? `<div class="small muted" style="margin-top:4px">To delete values: untick <b>Select all</b>, tick the ones to remove, then <b>Delete ticked</b>.</div>` : ''}</div>
    ${setter}<div class="xfh">${ddOptsOf(sc, c) && sc.bid && canWork(sc.bid) && !isViewer() ? `<button class="mi danger" data-act="ddoptdel" data-g="${esc(g)}" data-v="${esc(k)}">🗑 Delete dropdown options…</button>` : ''}<button class="mi" data-act="xfmore" data-keep="1">More column options…</button></div></div>`);
  setTimeout(() => { const q = $('#xfQ'); if (q) q.focus(); }, 0); };
A.xfapply = el => { const g = gs(el.dataset.g), k = el.dataset.v, all = $$('.pop .xfc'), on = all.filter(x => x.checked).map(x => x.value); closePop();
  if (on.length === all.length && !$('#xfQ')?.value) delete g['xf:' + k]; else g['xf:' + k] = on; UI.rng = null; UI.sel.clear(); softRender(); toast(g['xf:' + k] ? `Filter on — ${gfilter(UI.scopes[el.dataset.g]).length} rows shown` : 'Filter cleared'); };
// delete ticked values: empty them in every row of this sheet view, and drop them from a master dropdown's options
A.xfdel = el => { const g = el.dataset.g, k = el.dataset.v, sc = UI.scopes[g], c = UI.cols[k]; if (!sc || !c) return;
  const all = $$('.pop .xfc'), tick = all.filter(x => x.checked).map(x => x.value).filter(v => v !== '(Blanks)');
  if (!tick.length) return toast('Tick the values to delete first', '', 1);
  if (tick.length === all.filter(x => x.value !== '(Blanks)').length && all.length > 3) return toast('Every value is ticked', 'Untick “Select all” first, then tick only the ones to delete', 1);
  const G = gs(g), others = { ...G }; delete others['xf:' + k]; UI.grid[g] = others; let base; try { base = gfilter(sc); } finally { UI.grid[g] = G; }
  const T = new Set(tick), rows = base.filter(r => canEdit(r) && xfVals(r, c).some(v => T.has(v)));
  closePop(); UI.xfDel = { ids: rows.map(r => r.id), vals: tick, bid: sc.bid, k };
  confirmBox(`Delete ${tick.length} value${tick.length > 1 ? 's' : ''}?`, `${tick.slice(0, 6).map(x => '“' + x + '”').join(', ')}${tick.length > 6 ? ` and ${tick.length - 6} more` : ''} will be emptied in ${rows.length} row${rows.length === 1 ? '' : 's'} of “${c.l}”${c.mcol && c.mcol.type === 'select' ? ' and removed from the dropdown' : ''}. The rows themselves stay. Ctrl+Z undoes the cells.`, 'xfdelgo', { g, v: k }); };
A.xfdelgo = el => run(async () => { closeModal(); const P = UI.xfDel, c = UI.cols[el.dataset.v]; if (!P || !c) return;
  const mc = c.mcol && c.mcol.type === 'select' && mcolsOf(P.bid).find(x => x.id === c.mcol.id);
  if (mc && canManage(P.bid)) { const D = new Set(P.vals), cols = mcolsOf(P.bid).map(x => x.id !== mc.id ? x : { ...x, options: (x.options || []).filter(o => !D.has(o)), kw: Object.fromEntries(Object.entries(x.kw || {}).filter(([o]) => !D.has(o))) }); const r = await api('PUT', `/businesses/${P.bid}/master-cols`, { cols }); B(P.bid).masterCols = r.masterCols; }
  const n = P.ids.length ? await applyChanges(P.ids.map(id => ({ r: RW(id), c, val: '' })), 'delete values of ' + (c.l || c.k)) : 0;
  softRender(); toast(`${P.vals.length} value${P.vals.length > 1 ? 's' : ''} deleted`, `${n} row${n === 1 ? '' : 's'} emptied`); });
A.xfclear = el => { delete gs(el.dataset.g)['xf:' + el.dataset.v]; UI.rng = null; softRender(); toast('Filter cleared'); };
A.xfmore = () => { closePop(); if (UI.xfEl && (!UI.xfEl.nodeType || document.body.contains(UI.xfEl))) A.colmenu(UI.xfEl); };
A.xfset = el => { const g = el.dataset.g, k = el.dataset.v, sc = UI.scopes[g], c = UI.cols[k], inp = $('#xfV'), val0 = inp ? inp.value : ''; closePop(); if (!sc || !c) return;
  const rows = gfilter(sc).filter(r => canEdit(r)); if (!rows.length) return toast('No rows you can edit here', '', 1);
  let val = val0; if (k === 'owner') { const u2 = assignable(sc.bid).find(x => x.name === val0); val = u2 ? u2.id : ''; }
  const d = c.def; if (d && d.type === 'yesno') val = val0;
  confirmBox(`Set ${rows.length} row${rows.length > 1 ? 's' : ''}?`, `${c.l} → “${val0 || '(empty)'}” for every row shown by your filter. Ctrl+Z undoes it.`, 'xfsetgo', { g, v: k }); UI.xfPend = { ids: rows.map(r => r.id), val }; };
A.xfsetgo = el => run(async () => { closeModal(); const P = UI.xfPend, c = UI.cols[el.dataset.v]; if (!P || !c) return; const n = await applyChanges(P.ids.map(id => ({ r: RW(id), c, val: P.val })), 'set ' + (c.l || c.k) + ' for ' + P.ids.length + ' rows'); softRender(); toast(`${n} rows updated`); });
document.addEventListener('input', e => { if (e.target.id !== 'xfQ') return; const q = e.target.value.trim().toLowerCase(); $$('.pop .xfl .xfi').forEach(l => { l.hidden = q && !l.dataset.t.includes(q); }); });
document.addEventListener('change', e => { if (e.target.id === 'xfAll') { $$('.pop .xfl .xfi:not([hidden]) .xfc').forEach(x => { x.checked = e.target.checked; }); } else if (e.target.classList && e.target.classList.contains('xfc')) { const a = $$('.pop .xfc'); const all = $('#xfAll'); if (all) all.checked = a.every(x => x.checked); } });
A.clproj = () => {};
A.clmode = el => { UI.cl2.mode = el.dataset.v; render(); };
A.mdclear = mdClear;
A.ownpick = el => { const f = UI.ownRes, r = (UI.ownOpt || {})[el.dataset.v] || null; UI.ownRes = null; closeModal(); if (f) f(r); };
A.stcolors = el => { closePop(); stColModal(el.dataset.id); };
A.stcol = el => stColSave(el.dataset.id, el.dataset.s, el.dataset.v);
A.stcolreset = el => run(async () => { const bid = el.dataset.id, o = {}; Object.keys((B(bid) || {}).stColors || {}).forEach(k => { o[k] = null; }); putBiz(await api('PUT', '/businesses/' + bid, { stColors: o, repColor: true })); const m = $('#stcM'); if (m) m.innerHTML = stColBox(B(bid)); (onSheetTab() ? softRender : render)(); }, 'Standard colours');
document.addEventListener('change', e => { const d = e.target.dataset; if (d && d.stown) stColSave(d.id, d.stown, e.target.value); });
A.tequick = el => { $('#teV').value = inDT(+el.dataset.v); };
A.tesave = async () => { const E = UI.tE, i = $('#teV'); if (!E || !i) return; const r = RW(E.rid), c = UI.cols[E.k]; let val = i.value; if (!r || !c) return closeModal(); const t = cellType(c), old = rawVal(r, c); if (t === 'number') val = val.replace(/[^\d.-]/g, ''); closeModal(); const same = t === 'datetime' ? inDT(old) === val : t === 'date' && c.k === 'closed' ? inD(old) === val : String(old ?? '') === val; if (same) return; if (await saveCell(r, c, val)) toast('Saved'); };
/* commissions: select, delete, restore, delete forever */
UI.cmSel = new Set();
const cmShown = () => $$('[data-act="cmsel"]').map(x => x.dataset.id);
A.cmsel = el => { const id = el.dataset.id; if (UI.cmSel.has(id)) UI.cmSel.delete(id); else UI.cmSel.add(id); render(); };
A.cmselall = () => { const ids = cmShown(); if (ids.every(i => UI.cmSel.has(i))) UI.cmSel.clear(); else ids.forEach(i => UI.cmSel.add(i)); render(); };
try { UI.cm.view = localStorage.getItem('rarevo-cmview') || 'cards'; } catch (e) {}
A.cmview = el => { UI.cm.view = el.dataset.v; try { localStorage.setItem('rarevo-cmview', el.dataset.v); } catch (e) {} render(); };
A.cmst = el => { UI.cm.st = el.dataset.v; render(); };
A.cmclr = () => { Object.assign(UI.cm, { q: '', st: '', who: '', cmo: '', by: '', mny: '' }); render(); };
A.cmselnone = () => { UI.cmSel.clear(); render(); };
A.cmdel1 = el => cmAsk([el.dataset.id]);
A.cmdel = () => { const on = new Set(cmShown()), ids = [...UI.cmSel].filter(i => on.has(i)); if (!ids.length) { UI.cmSel.clear(); return render(); } cmAsk(ids); };
function cmAsk(ids) {
  const L = ids.map(findComm).filter(Boolean); if (!L.length) return; UI.cmDel = L.map(c => c.id); const cu = cur(L[0].bid), paid = L.filter(c => sum(c.payments || [], p => p.amount) > 0);
  modal(`Delete ${L.length === 1 ? 'this commission' : L.length + ' commissions'}?`, `<div class="stack" style="gap:6px">${L.slice(0, 8).map(c => `<div class="cml"><b>${esc((RW(c.rid) || {}).name || '(no name)')}</b> ${stp(c.status, CMST)}<span class="sp"></span><b>${money(c.total, cu)}</b></div>`).join('')}${L.length > 8 ? `<small class="muted">+${L.length - 8} more</small>` : ''}</div>
   ${paid.length ? `<div class="alert" style="margin-top:10px"><b>${paid.length} of them already ${paid.length === 1 ? 'has' : 'have'} money paid to the team.</b> That payment also leaves the totals.</div>` : ''}
   <p class="hint">It leaves this page and the totals for everyone. The lead, the client and the client's payments are not touched. You can bring it back from “Deleted commissions”.</p>`,
    `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="cmdelgo">Delete</button>`, { nofocus: true, nodraft: true });
}
const cmAfter = () => { UI.cmSel.clear(); UI.fin = {}; UI.rv8 = {}; UI.pf = {}; };
A.cmdelgo = () => run(async () => { const res = await api('POST', '/comms/delete', { ids: UI.cmDel || [] }), g = new Set(res.deleted || []); S.comms = V8L(S.comms).filter(c => !g.has(c.id)); cmAfter(); closeModal(); render(); }, 'Moved to Deleted commissions');
async function cmTrashModal(bid) {
  let L = []; try { L = (await api('GET', `/businesses/${bid}/commtrash`)).items; } catch (e) { return toast(e.message, '', 1); } const cu = cur(bid);
  modal('Deleted commissions', `<p class="hint" style="margin-top:0">They stay here until you restore them or delete them forever.</p><div style="max-height:52vh;overflow:auto"><table class="t"><thead><tr><th><input type="checkbox" id="trAll" aria-label="Select all"></th><th>Lead</th><th>Status</th><th class="r">Commission</th><th>Deleted</th></tr></thead><tbody>${L.map(t => `<tr><td><input type="checkbox" class="trc" value="${esc(t.id)}" aria-label="Select"></td><td><b>${esc(t.name || '(no name)')}</b></td><td>${stp(t.comm.status, CMST)}</td><td class="r">${money(t.comm.total, cu)}</td><td class="small">${esc(fDT(t.at))}<br><span class="muted">by ${esc(t.by || '')}</span></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">No deleted commissions</div></td></tr>'}</tbody></table></div>`,
    `${L.length ? `<button class="btn danger" data-act="cmpurge" data-id="${bid}">Delete forever</button>` : ''}<span class="sp"></span><button class="btn" data-act="close">Close</button>${L.length ? `<button class="btn pri" data-act="cmrestore" data-id="${bid}">Restore selected</button>` : ''}`, { wide: true, nofocus: true, nodraft: true });
  const all = $('#trAll'); if (all) all.addEventListener('change', () => $$('.trc').forEach(x => { x.checked = all.checked; }));
}
A.cmtrash = el => cmTrashModal(el.dataset.id);
A.cmrestore = el => { const ids = trPicked(); if (!ids.length) return toast('Tick the commissions first', '', 1); run(async () => { const r = await api('POST', '/commtrash/restore', { ids }); r.comms.forEach(c => putIn('comms', c)); cmAfter(); render(); cmTrashModal(el.dataset.id); }, 'Restored'); };
A.cmpurge = el => { const ids = trPicked(); if (!ids.length) return toast('Tick the commissions first', '', 1); if (!confirm(`Delete ${ids.length} commission${ids.length > 1 ? 's' : ''} forever? This cannot be undone.`)) return; run(async () => { await api('POST', '/commtrash/purge', { ids }); cmTrashModal(el.dataset.id); }, 'Deleted forever'); };
/* backup files on the server: name, kind, date, size, what is inside; select and delete */
const fSize = b => b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB';
const BKS = [['new', 'Newest first'], ['old', 'Oldest first'], ['big', 'Largest first'], ['name', 'Name A–Z']];
async function bkModal(X) {
  if (!X) try { X = await api('GET', '/backup/files'); } catch (e) { return toast(e.message, '', 1); }
  const G = UI.bk = { X, q: '', kind: '', sort: 'new', sel: new Set(), open: {} };
  const k = (l, v2, sub, c) => `<div class="kpi c-${c}"><small>${l}</small><b>${v2}</b><span>${sub}</span></div>`;
  modal('Backup files', `<div class="rpx"><div class="kpis rpk bkk">${k('Backup files', num(X.files.length), 'on your server', 'blue')}${k('Used by backups', fSize(X.total), 'all files together', 'purple')}${k('Live CRM data', fSize(X.live), 'never deleted here', 'teal')}${X.disk ? k('Free space', fSize(X.disk.free), 'of ' + fSize(X.disk.total), 'green') : ''}</div></div>
   <div class="mdf"><label class="cmfl grow"><small>Search</small><input class="inp sm search" id="bkQ" type="search" placeholder="File name or date, like 2026-12-24…"></label><label class="cmfl"><small>Sort by</small><select class="sel sm" id="bkS">${BKS.map(([v2, l]) => `<option value="${v2}">${l}</option>`).join('')}</select></label></div>
   <div id="bkL"></div><p class="hint">Deleting a backup file does not change your CRM. The newest 3 are always kept. Daily backups are removed by themselves after 14 days, and those made before an update after 7 days.</p>`,
    `<button class="btn danger" data-act="bkdel">Delete selected</button><span class="small muted" id="bkSum"></span><span class="sp"></span><button class="btn" data-act="close">Close</button>`, { wide: true, xl: true, nofocus: true, nodraft: true });
  $('#bkQ').addEventListener('input', e => { G.q = e.target.value; bkDraw(); }); $('#bkS').addEventListener('change', e => { G.sort = e.target.value; bkDraw(); }); bkDraw();
}
function bkDraw() {
  const G = UI.bk, box = $('#bkL'); if (!box) return; const q = G.q.trim().toLowerCase(), hit = f => !q || (f.name + ' ' + fDT(f.at)).toLowerCase().includes(q), all = G.X.files.filter(hit), kinds = [...new Set(G.X.files.map(f => f.kind))];
  const L = all.filter(f => !G.kind || f.kind === G.kind).sort({ new: (a, c) => c.at - a.at, old: (a, c) => a.at - c.at, big: (a, c) => c.size - a.size, name: (a, c) => a.name.localeCompare(c.name) }[G.sort]), free = L.filter(f => !f.keep);
  box.innerHTML = `<div class="chips" style="margin-bottom:10px">${['', ...kinds].map(k => `<button class="chip ${G.kind === k ? 'on' : ''}" data-act="bkkind" data-v="${esc(k)}">${esc(k || 'All')} <span class="n">${num(all.filter(f => !k || f.kind === k).length)}</span></button>`).join('')}</div>
   <div class="mdl"><table class="t rsp"><thead><tr><th class="ck"><input type="checkbox" id="bkAll" aria-label="Select all shown" ${free.length && free.every(f => G.sel.has(f.id)) ? 'checked' : ''}></th><th>File</th><th>Type</th><th>Date</th><th class="num">Size</th><th></th></tr></thead><tbody>${L.map(f => `<tr class="${G.sel.has(f.id) ? 'sel' : ''}"><td class="ck">${f.keep ? '' : `<input type="checkbox" class="bkc" value="${esc(f.id)}" ${G.sel.has(f.id) ? 'checked' : ''} aria-label="Select ${esc(f.name)}">`}</td><td data-l="File" class="brk"><b>${esc(f.name)}</b></td><td data-l="Type" class="nowrap"><span class="pill">${esc(f.kind)}</span>${f.keep ? ' <span class="pill ok" title="The newest 3 backups cannot be deleted">Always kept</span>' : ''}</td><td data-l="Date" class="nowrap">${esc(fDT(f.at))}<small>${esc(rel(f.at))}</small></td><td data-l="Size" class="num nowrap">${fSize(f.size)}</td><td class="cma"><button class="btn xs" data-act="bkinfo" data-id="${esc(f.id)}">${G.open[f.id] ? 'Hide' : 'Details'}</button></td></tr>${G.open[f.id] ? `<tr class="bkd"><td></td><td colspan="5">${bkInside(G.open[f.id])}</td></tr>` : ''}`).join('') || '<tr><td colspan="6"><div class="empty">No file matches</div></td></tr>'}</tbody></table></div>`;
  const cnt = () => { const P = G.X.files.filter(f => G.sel.has(f.id)), e = $('#bkSum'); if (e) e.textContent = P.length ? `${num(P.length)} selected · ${fSize(sum(P, f => f.size))}` : ''; }; cnt();
  $$('#bkL .bkc').forEach(x => x.addEventListener('change', () => { if (x.checked) G.sel.add(x.value); else G.sel.delete(x.value); bkDraw(); }));
  $('#bkAll').addEventListener('change', e => { free.forEach(f => { if (e.target.checked) G.sel.add(f.id); else G.sel.delete(f.id); }); bkDraw(); });
}
const bkInside = d => d.other ? 'This file is not a full CRM backup.' : `<div class="bki">${[['Rows', d.rows], ['Deleted rows', d.trash], ['Converted clients', d.convs], ['Commissions', d.comms], ['Appointments', d.appts], ['Logins', d.users], ['Businesses', d.businesses]].map(([l, n]) => `<span><small>${l}</small><b>${num(n)}</b></span>`).join('')}</div><div class="bks">${d.sheets.map(x => `<span class="pill">${esc(x.name)}: <b>${num(x.rows)}</b></span>`).join(' ')}</div>`;
A.bkkind = el => { UI.bk.kind = el.dataset.v; bkDraw(); };
A.bkfiles = () => { UI.menu = null; bkModal(); };
A.bkinfo = el => { const G = UI.bk, id = el.dataset.id, y = () => ($('.mdl') || {}).scrollTop || 0, draw = () => { const t = y(); bkDraw(); $('.mdl').scrollTop = t; }; if (G.open[id]) { delete G.open[id]; return draw(); } el.disabled = true; el.textContent = 'Opening…'; run(async () => { try { G.open[id] = await api('GET', '/backup/files/info?f=' + encodeURIComponent(id)); } finally { draw(); } }); };
A.bkdel = () => { const files = [...UI.bk.sel]; if (!files.length) return toast('Tick the files first', '', 1); if (!confirm(`Delete ${files.length} backup file${files.length > 1 ? 's' : ''} forever? This cannot be undone. Your CRM data is not changed.`)) return; run(async () => { const X = await api('POST', '/backup/files/delete', { files }); bkModal(X); }, 'Backup files deleted'); };
// cards that open a page work with the keyboard too
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.kpi[role=link][data-go]')) { e.preventDefault(); go(e.target.dataset.go); } });
A.bizopt = el => run(async () => { const on = el.dataset.v === '1', k = el.dataset.k, id = el.dataset.id; putBiz(k === 'waAuto' ? await api('PUT', `/businesses/${id}/wa-auto`, { on }) : await api('PUT', '/businesses/' + id, k === 'own' ? { staffAll: !on } : k === 'upd' ? { staffFull: [false, 'edit', true][+el.dataset.v] } : { [k]: on })); render(); }, 'Saved');
A.signoutteam = el => modal('Sign out the team?', '<p style="margin:0">Everyone in this business is signed out on every device, except you. Nothing is deleted. They sign in again with their login ID and password.</p>', `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="signoutgo" data-id="${el.dataset.id}">Sign out the team</button>`);
A.signoutgo = el => run(async () => { const r = await api('POST', `/businesses/${el.dataset.id}/signout`, {}); closeModal(); toast(`${r.people} ${r.people === 1 ? 'person' : 'people'} signed out`); });
A.mddraft = () => { if (!UI.mKeep) return; UI.mKeep(); mdTag('draft'); toast('Draft saved', 'It comes back when you open this form again'); };
// open a lead in the master sheet (its row is scrolled to and highlighted); without master access, the record opens as before
// all rows with this phone number, together in the master sheet (or in this sheet for people without the master)
A.reprows = el => { const r = RW(el.dataset.id); if (!r) return; if (!$('#modal').hidden) closeModal(); openIds(r.businessId, 'Same number ' + digits(r.phone), [r, ...sameNo(r)].map(x => x.id)); };
A.opm = el => { const r = RW(el.dataset.id); if (r && canMaster(r.businessId)) jumpTo(`/b/${r.businessId}/master`, r.id); else A.open(el); };
A.watoday = el => { const g = gs(el.dataset.g); g.dr = g.dr === 'today' ? '' : 'today'; render(); };
A.clmpaid = el => run(async () => { const c = V8L(S.convs).find(x => x.id === el.dataset.id); if (!c) return; const k = el.dataset.k, mp = [...new Set([...(c.monthlyPaid || []), k])], at = { ...(c.monthlyPaidAt || {}), [k]: Date.now() }; const res = await api('PUT', '/convs/' + c.id + '/plan', { monthlyPaid: mp, monthlyPaidAt: at }); putIn('convs', res.conv); UI.fin = {}; render(); }, 'Monthly payment received');
A.clpaid = el => run(async () => { const res = await api('PUT', '/convs/' + el.dataset.id + '/plan', { paidFull: true }); putIn('convs', res.conv); render(); }, 'Payment received — marked paid in full');
document.addEventListener('change', e => { const d = e.target.dataset || {}; if (d.act === 'clproj') run(async () => { const res = await api('PUT', '/convs/' + d.id + '/plan', { proj: e.target.value }); putIn('convs', res.conv); render(); }, 'Project: ' + e.target.value); if (d.act === 'clf') { UI.cl2.f = e.target.value; render(); } if (d.act === 'clf2') { UI.cl2[d.v] = e.target.value; render(); } });
A.clf2 = () => {}; A.clmaster = el => { const r = RW(el.dataset.id); if (r) jumpTo(`/b/${r.businessId}/master`, r.id); }; A.clclear = () => { UI.cl2 = { q: '', f: '' }; render(); };
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.act === 'clq') { UI.cl2.q = e.target.value; clearTimeout(UI.clT); UI.clT = setTimeout(() => { render(); const i = document.querySelector('[data-act="clq"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
function vServer() {
  const X = UI.sys, card = sysCard(false); if (!X) return `<div class="ph"><div class="t"><h1>Server & usage</h1></div></div><div class="empty">Loading…</div>`;
  const kb = b => b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
  const rg = UI.sysR || 'today', RLA = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']], RL = Object.fromEntries(RLA), lab = RL[rg] || rg, T = X.tot || { n: 0, in: 0, out: 0 }, C = X.containers;
  const days = (X.days || []).slice(rg === 'today' || rg === 'yesterday' ? -14 : -Math.max(7, +rg || 7)), mx = Math.max(1, ...days.map(d => d.n));
  return `<div class="ph"><div class="t"><h1 class="row">${ic('n_report')} Server & usage</h1><p>How busy the server is, who uses it, and how much traffic each business makes.</p></div>
    <div class="seg" role="group" aria-label="Period">${RLA.map(([k, l]) => `<button class="${String(rg) === k ? 'on' : ''}" data-act="sysrange" data-v="${k}">${l}</button>`).join('')}</div></div>
   ${card}
   ${setupHtml(X.setup)}
   <div class="kpis">${[['Requests · ' + lab, num(T.n), X.daysIn > 1 ? `about ${num(Math.round(T.n / X.daysIn))} a day` : ''], ['Traffic · ' + lab, kb(T.out + T.in), `${kb(T.out)} sent · ${kb(T.in)} received`], ['Businesses using it', num((X.per || []).filter(b => !['system', 'public'].includes(b.id)).length), lab.toLowerCase()], ['People active', num((X.users || []).length), lab.toLowerCase()]].map(([l, v2, s2]) => `<div class="kpi"><small>${l}</small><b>${v2}</b><span>${s2}</span></div>`).join('')}</div>
   <div class="card" style="margin-bottom:12px"><div class="ch"><h2>Requests per day</h2><span class="small muted">hover a bar for the numbers</span></div><div class="sysbars tall">${days.map(d => `<i style="height:${Math.max(2, d.n / mx * 100)}%" title="${esc(d.d)}: ${num(d.n)} requests · ${kb(d.in + d.out)}"></i>`).join('') || '<span class="small muted">No data yet</span>'}</div><div class="axis"><span>${esc(days[0] ? days[0].d : '')}</span><span>${esc(days.length ? days[days.length - 1].d : '')}</span></div></div>
   <div class="card p0" style="margin-bottom:12px"><div class="ch" style="padding:12px 14px 4px"><h2>Usage by business · ${esc(lab)}</h2></div><div class="scroll"><table class="t"><thead><tr><th>Business</th><th class="num">Records</th><th class="num">Requests</th><th class="num">Sent</th><th class="num">Received</th><th class="num">Total traffic</th><th style="width:24%">Share of requests</th></tr></thead><tbody>
    ${(X.per || []).map(b => `<tr><td><b>${esc(b.name)}</b></td><td class="num">${num(b.rows)}</td><td class="num">${num(b.n)}</td><td class="num">${kb(b.out)}</td><td class="num">${kb(b.in)}</td><td class="num"><b>${kb(b.in + b.out)}</b></td><td><div class="clbar"><i style="width:${T.n ? Math.round(b.n / T.n * 100) : 0}%"></i></div><span class="small muted">${T.n ? Math.round(b.n / T.n * 100) : 0}%</span></td></tr>`).join('') || '<tr><td colspan="7" class="muted small">No requests in this period</td></tr>'}</tbody></table></div></div>
   <div class="g2"><div class="card p0"><div class="ch" style="padding:12px 14px 4px"><h2>Most active people · ${esc(lab)}</h2></div><table class="t"><thead><tr><th>Person</th><th>Business</th><th class="num">Requests</th><th class="num">Data</th></tr></thead><tbody>${(X.users || []).map(u => `<tr><td><b>${esc(u.name)}</b><div class="small muted">${esc(roleL(u.role))}</div></td><td class="small">${esc(u.biz || '—')}</td><td class="num">${num(u.n)}</td><td class="num">${kb(u.out)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted small">Nobody in this period</td></tr>'}</tbody></table></div>
    <div class="card p0"><div class="ch" style="padding:12px 14px 4px"><h2>Most requested actions · ${esc(lab)}</h2></div><table class="t"><tbody>${(X.top || []).map(([k, n]) => `<tr><td><code class="small">${esc(k)}</code></td><td class="num">${num(n)}</td></tr>`).join('') || '<tr><td class="muted small">None</td></tr>'}</tbody></table></div></div>
   <div class="card p0" style="margin-top:12px"><div class="ch" style="padding:12px 14px 4px"><h2>Containers on the VPS (right now)</h2>${C ? `<span class="small muted">updated ${esc(rel(C.at))}</span>` : ''}</div>
    ${C && C.list.length ? `<div class="scroll"><table class="t"><thead><tr><th>Container</th><th class="num">CPU</th><th>Memory</th><th class="num">Memory %</th><th>Network in / out</th><th>Disk read / write</th></tr></thead><tbody>${C.list.map(c => `<tr><td><b>${esc(c.Name || c.Container || '')}</b></td><td class="num">${esc(c.CPUPerc || '')}</td><td class="small">${esc(c.MemUsage || '')}</td><td class="num">${esc(c.MemPerc || '')}</td><td class="small">${esc(c.NetIO || '')}</td><td class="small">${esc(c.BlockIO || '')}</td></tr>`).join('')}</tbody></table></div>` : `<div class="small muted" style="padding:6px 14px 14px">${X.host === 'vps' ? 'No container data yet. Run the setup script again — it adds a 1-minute job that records <code>docker stats</code> for every container.' : 'Shown when the CRM runs on your VPS.'}</div>`}</div>`;
}
// "Your setup": the server, each app (version, GitHub, last update, auto-update), web addresses with HTTPS, backups, scheduled jobs.
// Written on the VPS by deploy/server-info.py every few minutes; no passwords or keys are ever included.
function setupHtml(G) {
  const kb = b => b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round((b || 0) / 1024) + ' KB';
  const when = t => t ? rel(Date.parse(t)) : '—', up = sec => { if (sec == null) return '—'; const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600); return d ? `${d}d ${h}h` : `${h}h ${Math.floor(sec % 3600 / 60)}m`; };
  const repo = r => { const m = /(?:github\.com|github-[\w-]+)[:/](.+?)(\.git)?$/.exec(r || ''); return m ? `<a href="https://github.com/${esc(m[1])}" target="_blank" rel="noopener">${esc(m[1])}</a>` : esc(r || '—'); };
  const head = `<div class="ch"><h2>Your setup</h2>${G ? `<span class="small muted">checked ${esc(rel(G.at))}</span>` : ''}</div>`;
  if (!G) return `<div class="card setup" style="margin-bottom:12px">${head}<p class="small muted" style="margin:0">Server details appear here within about 5 minutes of the next automatic check on the VPS (it runs <code>deploy/server-info.py</code> from the auto-update). Nothing to do if auto-update is on.</p></div>`;
  const H = G.host || {}, apps = G.apps || [], doms = G.domains || [], B = G.backups || {}, J = G.jobs || [];
  const daysLeft = t => t ? Math.floor((Date.parse(t) - Date.now()) / 86400000) : null;
  const domRows = doms.map(d => { const ok = d.status >= 200 && d.status < 400, dl = daysLeft(d.certExpires);
    return `<tr><td><a href="https://${esc(d.host)}" target="_blank" rel="noopener"><b>${esc(d.host)}</b></a></td><td>${ok ? `<span class="pill ok">Online · ${d.status}</span>` : `<span class="pill bad">${d.status ? 'Error ' + d.status : 'Not reachable'}</span>`}</td><td class="num">${d.ms != null ? num(d.ms) + ' ms' : '—'}</td><td>${d.certExpires ? `${esc(new Date(d.certExpires).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))} <span class="small ${dl < 15 ? 'bad' : 'muted'}">(${dl} days left)</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('');
  const appRows = apps.map(a => `<tr><td><b>${esc(a.name)}</b><div class="small muted"><code>${esc(a.dir)}</code></div></td><td>${a.version ? esc(a.version) : '<span class="muted">—</span>'}</td><td>${repo(a.remote)}${a.branch ? `<div class="small muted">branch ${esc(a.branch)}</div>` : ''}</td>
     <td>${a.commit ? `<code class="small">${esc(a.commit)}</code> ${esc(a.commitMessage || '')}<div class="small muted">${esc(when(a.commitDate))}</div>` : '<span class="muted">—</span>'}</td>
     <td>${a.autoUpdate ? '<span class="pill ok">On · every 2 min</span>' : '<span class="pill">Off</span>'}${(a.localChanges || []).length ? `<div class="small muted" title="${esc(a.localChanges.join('\n'))}">${a.localChanges.length} file(s) changed on the server</div>` : ''}</td></tr>
     ${(a.updateLog || []).length ? `<tr class="sub"><td colspan="5"><details><summary class="small">Update log · last ${a.updateLog.length} lines</summary><pre class="setuplog">${esc(a.updateLog.join('\n'))}</pre></details></td></tr>` : ''}`).join('');
  const ssh = `ssh -o ServerAliveInterval=30 -p ${H.sshPort || 22} root@${H.ip || 'SERVER-IP'}`;
  return `<div class="card setup" style="margin-bottom:12px">${head}
    <div class="setupgrid">
      <div><span class="k">Server</span><b>${esc(H.ip || '—')}</b><span class="small muted">${esc(H.hostname || '')}</span></div>
      <div><span class="k">SSH port</span><b>${esc(H.sshPort || '—')}</b><span class="small muted">user root</span></div>
      <div><span class="k">System</span><b>${esc(H.os || '—')}</b><span class="small muted">${esc(H.cpus ? H.cpus + ' cores · ' : '')}${esc(H.timezone || '')}</span></div>
      <div><span class="k">Running for</span><b>${up(H.uptime)}</b><span class="small muted">since last restart</span></div>
      <div><span class="k">Docker</span><b>${esc(H.docker || '—')}</b><span class="small muted">all apps run in containers</span></div>
    </div>
    <div class="small" style="margin:10px 0 4px">Log in from your PC (PowerShell): <code class="setupcmd">${esc(ssh)}</code> <button class="btn xs" data-act="copytxt" data-v="${esc(ssh)}">Copy</button></div>
    <h3 class="setuph">Apps on this server</h3>
    <div class="scroll"><table class="t"><thead><tr><th>App</th><th>Version</th><th>GitHub</th><th>Last update</th><th>Auto-update</th></tr></thead><tbody>${appRows || '<tr><td colspan="5" class="muted">No apps found</td></tr>'}</tbody></table></div>
    <h3 class="setuph">Web addresses</h3>
    <div class="scroll"><table class="t"><thead><tr><th>Address</th><th>Status</th><th class="num">Response</th><th>HTTPS certificate</th></tr></thead><tbody>${domRows || '<tr><td colspan="4" class="muted">No web addresses found</td></tr>'}</tbody></table></div>
    ${waHtml(G.whatsapp)}
    ${storageHtml(G.storage, kb)}
    ${contHtml(G.containers)}
    <div class="g2" style="margin-top:12px">
      <div><h3 class="setuph" style="margin-top:0">Backups</h3><div class="small">${B.daily ? '<span class="pill ok">Daily backup on</span>' : '<span class="pill bad">Daily backup off</span>'} · kept 14 days</div>
        <div class="small" style="margin-top:6px">${B.latest ? `Latest: <b>${esc(B.latest)}</b> · ${kb(B.latestBytes)} · ${esc(when(B.latestAt))}` : 'No backups yet'}</div>
        <div class="small muted">${num(B.count || 0)} files · ${kb(B.totalBytes)} in <code>${esc(B.dir || '')}</code> (on this same server — keep a copy elsewhere too)</div><button class="btn sm" style="margin-top:8px" data-act="bkfiles">Show files · select · delete</button></div>
      <div><h3 class="setuph" style="margin-top:0">Scheduled jobs</h3>${J.length ? `<ul class="small setupjobs">${J.map(j => `<li><code>${esc(j.file.split('/').pop())}</code> <span class="muted">${esc(j.line)}</span></li>`).join('')}</ul>` : '<div class="small muted">None found</div>'}</div>
    </div>
    <details class="small" style="margin-top:10px"><summary><b>Useful commands</b> (run on the server after logging in)</summary><pre class="setuplog">${esc([
      '# Update by hand (normally automatic)',
      'cd /opt/rarevo-crm && bash deploy/update.sh',
      'cd /opt/rarevo-whatsapp && git pull && docker compose up -d --build forgecrm-backend forgecrm-frontend',
      '', '# See what is running', 'docker ps',
      '', '# Logs', 'docker logs --tail 50 rarevo-crm', 'docker logs --tail 50 rarevo-whatsapp-forgecrm-backend-1',
      'cat /opt/rarevo-crm/backups/auto-update.log', 'cat /opt/wa-auto-update.log',
      '', '# Never run: docker compose ... --remove-orphans  (it removes Caddy = both sites go offline)'].join('\n'))}</pre></details>
  </div>`;
}
// WhatsApp platform activity (messages received / sent / failed per day, per business today, automations, broadcasts)
function waHtml(W) {
  if (!W) return `<h3 class="setuph">WhatsApp activity</h3><div class="small muted">Not available yet (the WhatsApp database container was not found or is starting).</div>`;
  const days = (W.days || []).slice(-7), today = days.find(d => d.d === new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)) || { in: 0, out: 0, failed: 0, read: 0, contacts: 0 };
  const mx = Math.max(1, ...days.map(d => d.in + d.out)), pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const obj = o => Object.entries(o || {}), sum = o => obj(o).reduce((t, [, n]) => t + n, 0);
  const dd = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
  return `<h3 class="setuph">WhatsApp activity</h3>
    <div class="setupgrid">
      <div><span class="k">Received today</span><b>${num(today.in)}</b><span class="small muted">${num(today.contacts)} customers</span></div>
      <div><span class="k">Sent today</span><b>${num(today.out)}</b><span class="small muted">${pct(today.read, today.out)} read</span></div>
      <div><span class="k">Failed to send today</span><b class="${today.failed ? 'bad' : ''}">${num(today.failed)}</b><span class="small muted">${pct(today.failed, today.out)} of sent</span></div>
      <div><span class="k">Automation runs today</span><b>${num(sum(W.automationsToday))}</b><span class="small muted">${obj(W.automationsToday).map(([k, n]) => `${esc(k)} ${num(n)}`).join(' · ') || 'none'}</span></div>
      <div><span class="k">Broadcast messages today</span><b>${num(sum(W.broadcastsToday))}</b><span class="small muted">${obj(W.broadcastsToday).map(([k, n]) => `${esc(k)} ${num(n)}`).join(' · ') || 'none'}</span></div>
      <div><span class="k">All time</span><b>${num(W.messagesTotal)}</b><span class="small muted">messages · ${num(W.contacts)} customers</span></div>
    </div>
    ${days.length ? `<div class="wadays">${days.map(d => `<div class="wad" title="${esc(dd(d.d))}: ${num(d.in)} received, ${num(d.out)} sent, ${num(d.failed)} failed"><div class="wab"><i class="in" style="height:${d.in / mx * 100}%"></i><i class="out" style="height:${d.out / mx * 100}%"></i></div><span>${esc(dd(d.d))}</span><small>${num(d.in)} / ${num(d.out)}</small></div>`).join('')}</div>
      <div class="small muted" style="margin-top:4px"><i class="lg in"></i> received <i class="lg out"></i> sent · last 7 days, India time</div>` : ''}
    ${(W.businesses || []).length ? `<div class="scroll" style="margin-top:8px"><table class="t"><thead><tr><th>Business · today</th><th class="num">Received</th><th class="num">Sent</th><th class="num">Failed</th><th class="num">Daily limit</th></tr></thead><tbody>${W.businesses.map(b => `<tr><td><b>${esc(b.name)}</b></td><td class="num">${num(b.in)}</td><td class="num">${num(b.out)}</td><td class="num ${b.failed ? 'bad' : ''}">${num(b.failed)}</td><td class="num">${b.limit ? num(b.limit) + (b.out >= b.limit * 0.8 ? ' <span class="small bad">near limit</span>' : '') : '<span class="muted">none</span>'}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
// Storage: disk, each app's folders, WhatsApp volumes (database, media), Docker images / build cache
function storageHtml(S, kb) {
  if (!S) return '';
  const D = S.disk || {}, used = (D.total || 0) - (D.free || 0), pc = D.total ? Math.round(used / D.total * 100) : 0;
  const rows = [...(S.folders || []).map(f => [f.name, f.path, f.bytes]), ...(S.volumes || []).map(v => [v.name.replace(/^rarevo-whatsapp_/, 'WhatsApp · '), 'Docker volume', v.bytes])].filter(r => r[2] != null).sort((a, b) => b[2] - a[2]);
  const mx = Math.max(1, ...rows.map(r => r[2]));
  return `<h3 class="setuph">Storage <span class="small muted" style="font-weight:400">· sizes counted ${esc(rel(Date.parse(S.checkedAt)))}</span></h3>
    <div class="small" style="margin-bottom:6px"><b>Disk:</b> ${kb(used)} used of ${kb(D.total)} (${pc}%) · ${kb(D.free)} free</div>
    <div class="sysbar"><i style="width:${pc}%"></i></div>
    <div class="scroll" style="margin-top:8px"><table class="t"><thead><tr><th>What</th><th>Where</th><th class="num">Size</th><th style="width:30%"></th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="small muted"><code>${esc(r[1])}</code></td><td class="num">${kb(r[2])}</td><td><div class="sysbar sm"><i style="width:${Math.max(1, r[2] / mx * 100)}%"></i></div></td></tr>`).join('')}
      ${(S.docker || []).map(d => `<tr><td><b>Docker ${esc(String(d.type || '').toLowerCase())}</b></td><td class="small muted">${esc(d.count)} total · ${esc(d.active)} in use</td><td class="num">${esc(d.size)}</td><td class="small muted">${esc(d.reclaimable)} can be freed</td></tr>`).join('')}</tbody></table></div>`;
}
// Every container on the VPS (running and stopped)
function contHtml(L) {
  if (!L) return '';
  const run = L.filter(c => c.state === 'running').length, bad = L.filter(c => c.state !== 'running' || /unhealthy|restarting/i.test(c.status || ''));
  return `<h3 class="setuph">Containers · ${run} running${L.length - run ? `, ${L.length - run} stopped` : ''}</h3>
    <div class="scroll"><table class="t"><thead><tr><th>Container</th><th>Status</th><th>Image</th><th>Ports</th><th>Created</th></tr></thead><tbody>${L.map(c => {
      const ok = c.state === 'running' && !/unhealthy|restarting/i.test(c.status || '');
      return `<tr><td><b>${esc(c.name)}</b></td><td>${ok ? `<span class="pill ok">${esc(c.status)}</span>` : `<span class="pill bad">${esc(c.status || c.state)}</span>`}</td><td class="small"><code>${esc(c.image)}</code></td><td class="small">${(c.ports || []).map(esc).join(', ') || '<span class="muted">—</span>'}</td><td class="small muted">${esc(c.created || '')}</td></tr>`; }).join('')}</tbody></table></div>
    ${bad.length ? `<div class="small bad" style="margin-top:4px">${bad.length} container(s) not running normally — check <code>docker ps -a</code> and its logs.</div>` : ''}`;
}
A.copytxt = el => { const v = el.dataset.v; Promise.resolve().then(() => navigator.clipboard.writeText(v)).then(() => toast('Copied'), () => toast('Select the command and copy it', 'Your browser blocked automatic copying')); };
A.sysrange = el => { UI.sysR = el.dataset.v; render(); };
A.sysrefresh = () => { UI.sysAt = 0; render(); };
/* ---------------- daily work: "My day" for team members, "Team today" + day records for admins ---------------- */
const IST_DAY = t => new Date(t + 330 * 60000).toISOString().slice(0, 10);
const hhmm = t => t ? new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '—';
const wkBar = (n, of) => { const p = of ? Math.min(100, Math.round(n / of * 100)) : 0, c = p >= 100 ? '#059669' : p >= 60 ? '#d97706' : '#dc2626'; return `<div class="clbar" title="${num(n)} of ${num(of)}"><i style="width:${p}%;background:${c}"></i></div>`; };
// a lead nobody has worked on yet (same rule as the server)
const wkUntouched = r => !r.touch && (!r.status || r.status === 'New') && !RCore.hasComment(r, SH(r.sheetId));
// appointment time is over and nobody wrote how it went
const apWait = a => a.at < Date.now() && !['Completed', 'Cancelled', 'No show'].includes(a.status);
const wkAsg = r => (r.asg && r.asg.at) || r.added || 0;
const wkWork = r => !['Won', 'Lost', 'Junk', 'Repeated'].includes(r.status) && !isBlankRow(r);
const wkLate = r => !!r.owner && wkUntouched(r) && Date.now() - wkAsg(r) > (((B(r.businessId) || {}).work || {}).newH || 1) * HR;
// the leads behind an alert, of everybody or of one person
const wkList = (bid, kind, who) => rowsOf(bid).filter(r => (kind === 'give' ? !r.owner && wkWork(r) : kind === 'late' ? wkLate(r) : r.followUp && !r.fuDone && r.followUp < Date.now()) && (!who || r.owner === who));
function wkLoad(b, d) {
  const k = b.id + '|' + d, C = UI.wkc = UI.wkc || {}, c = C[k];
  if ((!c || (!c.loading && c.data && c.data.today && Date.now() - c.at > 60000)) && !(c && c.loading)) {
    C[k] = { ...(c || {}), loading: true };
    api('GET', `/businesses/${b.id}/work?date=${d}`).then(r => { C[k] = { data: r, at: Date.now() }; if (R.tab === 'today') render(); }).catch(e => { C[k] = { err: e.message, at: Date.now() }; if (R.tab === 'today') render(); });
  }
  return c || {};
}
// a count that opens exactly its leads: in the master sheet, or in the sheet where they are for people without the master sheet
UI.idk = {};
const idA = (bid, label, ids) => { ids = [...new Set(ids || [])]; if (!ids.length) return ''; const k = bid + '|' + label; UI.idk[k] = { bid, label, ids }; return ` data-act="idgo" data-k="${esc(k)}" title="See these leads in the sheet"`; };
const idN = (bid, label, ids, n) => { const a = n ? idA(bid, label, ids) : ''; return a ? `<button class="wkn cnt"${a}>${num(n)}</button>` : num(n); };
const idKpi = (c, h, n, sub, a) => `<div class="kpi c-${c}${a ? ' go' : ''}"${a ? a + ' role="link" tabindex="0"' : ''}><small>${h}</small><b>${n}</b>${sub || a ? `<span>${sub || ''}${a ? `${sub ? ' · ' : ''}<u>open in sheet</u>` : ''}</span>` : ''}</div>`;
function openIds(bid, label, ids) {
  const set = new Set(ids), rows = ids.map(RW).filter(Boolean); if (!rows.length) return toast('These leads are not in your list any more', '', 1);
  const m = canMaster(bid) && rows.some(r => inMasterSh(SH(r.sheetId))), n = {}; rows.forEach(r => { n[r.sheetId] = (n[r.sheetId] || 0) + 1; });
  const sid = m ? 'master' : Object.keys(n).sort((a, c) => n[c] - n[a])[0], g = gs(sk({ bid, sid, cat: '' })); if (UI.cat) UI.cat[bid] = '';
  Object.keys(g).forEach(x => { if (['q', 'st', 'pr', 'src', 'sg', 'ow', 'col', 'dr', 'df', 'dt', 'shf'].includes(x) || x.startsWith('cf:')) g[x] = ''; else if (x.startsWith('xf:')) delete g[x]; }); g.merge = false; g.vw = 'ids'; UI.idv = { ids: set, label };
  go(m ? `/b/${bid}/master` : `/b/${bid}/sheets/${sid}`); toast(label, `${num(rows.length)} lead${rows.length === 1 ? '' : 's'} · press Clear to see all rows`);
}
A.idgo = el => { const x = UI.idk[el.dataset.k]; if (x) openIds(x.bid, x.label, x.ids); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.kpi[role=link][data-act=idgo]')) { e.preventDefault(); A.idgo(e.target); } });
function vToday(b) {
  const td = IST_DAY(Date.now()), d = (UI.wk || {})[b.id] || td, c = wkLoad(b, d);
  if (c.err) return `<div class="alert err">${esc(c.err)}</div>`;
  if (!c.data) return '<div class="empty">Loading…</div>';
  return c.data.all ? wkAdmin(b, c.data, d, td) : wkMine(b, c.data);
}
function wkItem(r, tag, cls) {
  const ph = String(r.phone || '').replace(/\D/g, ''), full = ph.length === 10 ? '91' + ph : ph;
  return `<div class="li"><div class="tx"><b>${esc(r.name || r.phone || 'Lead')}</b><small>${esc(r.phone || '')}${r.source ? ' · ' + esc(r.source) : ''}${r.status ? ' · ' + esc(r.status) : ''}</small></div><span class="pill ${cls || ''}">${esc(tag)}</span>
   ${ph ? `<a class="btn xs" href="tel:+${full}" title="Call ${esc(r.phone)}">📞 Call</a><a class="btn xs" href="https://wa.me/${full}" target="_blank" rel="noopener" title="WhatsApp">💬</a>` : ''}<button class="btn xs" data-act="open" data-id="${esc(r.id)}">Open</button></div>`;
}
// team member: own work for today, most urgent first
function wkMine(b, D) {
  const me = D.people[0] || {}, now = Date.now(), cfg = D.cfg, t = sod(now), mine = rowsOf(b.id).filter(r => r.owner === S.me.id);
  const over = mine.filter(r => r.followUp && !r.fuDone && r.followUp < now).sort((a, c) => a.followUp - c.followUp);
  const fresh = mine.filter(wkUntouched).sort((a, c) => wkAsg(a) - wkAsg(c)), late = fresh.filter(r => now - wkAsg(r) > cfg.newH * HR);
  const due = mine.filter(r => r.followUp && !r.fuDone && r.followUp >= now && r.followUp < t + DAY).sort((a, c) => a.followUp - c.followUp);
  const hrs = h => h + ' hour' + (h == 1 ? '' : 's');
  const list = [...over.map(r => wkItem(r, 'Overdue · ' + rel(r.followUp), 'err')), ...fresh.map(r => wkItem(r, 'New · ' + rel(wkAsg(r)), late.includes(r) ? 'err' : 'info')), ...due.map(r => wkItem(r, 'Today ' + hhmm(r.followUp), 'warn'))];
  return `<div class="rpx wk"><div class="ph"><div class="t"><h2>My day</h2><p>Your work for today, most urgent first. Every update you make on a lead counts here.</p></div></div>
   <div class="kpis rpk six">${idKpi('blue', 'New leads to call', num(fresh.length), `${num(late.length)} waiting over ${hrs(cfg.newH)}`, idA(b.id, 'New leads to call', fresh.map(r => r.id)))}${idKpi('red', 'Overdue follow-ups', num(over.length), '', idA(b.id, 'Overdue follow-ups', over.map(r => r.id)))}${idKpi('amber', 'Follow-ups later today', num(due.length), '', idA(b.id, 'Follow-ups later today', due.map(r => r.id)))}${idKpi('green', 'Leads worked today', num(me.worked), `${num(me.upd)} updates · started ${hhmm(me.first)}`, idA(b.id, 'Leads worked today', (me.ids || {}).worked))}${idKpi('teal', 'Follow-ups done today', num(me.fuDone), '', idA(b.id, 'Follow-ups done today', (me.ids || {}).fuDone))}${idKpi('purple', 'Won / lost today', `${num(me.won)} / ${num(me.lost)}`, '', idA(b.id, 'Won and lost today', [...((me.ids || {}).won || []), ...((me.ids || {}).lost || [])]))}</div>
   <div class="card" style="margin-bottom:12px"><div class="ch"><h2>Today's target</h2></div><div class="stack" style="gap:8px">
    <div><div class="row small"><span>Leads worked</span><span class="sp"></span><b>${num(me.worked)} / ${num(cfg.targetAll)}</b></div>${wkBar(me.worked, cfg.targetAll)}</div>
    ${cfg.fuTarget ? `<div><div class="row small"><span>Follow-ups done</span><span class="sp"></span><b>${num(me.fuDone)} / ${num(cfg.fuTarget)}</b></div>${wkBar(me.fuDone, cfg.fuTarget)}</div>` : ''}</div></div>
   ${late.length ? `<div class="alert err">${num(late.length)} new lead${late.length > 1 ? 's have' : ' has'} been waiting more than ${hrs(cfg.newH)}. Call ${late.length > 1 ? 'them' : 'it'} first.</div>` : ''}
   ${over.length ? `<div class="alert warn">${num(over.length)} follow-up${over.length > 1 ? 's are' : ' is'} overdue.</div>` : ''}
   <div class="card"><div class="ch"><h2>Work list</h2><span class="sp"></span><span class="small muted">overdue → new leads → later today</span></div><div class="list">${list.join('') || '<div class="empty">All done for now 🎉</div>'}</div></div></div>`;
}
// business admin / manager: whole team for one day, alerts, day records
function wkAdmin(b, D, d, td) {
  const P = D.people, cfg = D.cfg, now = Date.now(), tot = k => sum(P, p => p[k] || 0), pt = k => sum(P, p => (p.pend || {})[k] || 0);
  const hr = new Date().getHours(), work = hr >= 10 && hr < 19, idle = D.today && work ? P.filter(p => p.role !== 'owner' && (!p.last || now - p.last > cfg.idleH * HR)) : [];
  const hrs = h => h + ' hour' + (h == 1 ? '' : 's');
  const ids = new Set(P.map(p => p.id)), L = k => wkList(b.id, k).filter(r => k === 'give' || ids.has(r.owner)), nLate = L('late'), nOver = L('over'), nGive = L('give'), nAp = apptsOf(b.id).filter(apWait), can = CAN(b.id, 'lead.assign');
  const chips = (l, k) => P.map(p => [p, l.filter(r => r.owner === p.id).length]).filter(x => x[1]).sort((a, c) => c[1] - a[1]).map(([p, n]) => `<button class="wkc" data-act="wksee" data-id="${b.id}" data-v="${k}" data-u="${p.id}" title="See ${esc(p.name)}'s leads">${esc(p.name)} <b>${num(n)}</b></button>`).join('');
  const row = (c, n, h, sub, btns) => `<div class="wkal c-${c}"><b class="n">${num(n)}</b><div class="tx"><b>${h}</b><div class="wkcs">${sub}</div></div><div class="bt">${btns}</div></div>`;
  const al = D.today ? [
    nLate.length ? row('red', nLate.length, `new lead${nLate.length > 1 ? 's' : ''} not called for over ${hrs(cfg.newH)}`, chips(nLate, 'late'), `<button class="btn sm pri" data-act="wksee" data-id="${b.id}" data-v="late">See the leads</button>${can ? `<button class="btn sm" data-act="wkgive" data-id="${b.id}" data-v="late">Give to others</button>` : ''}`) : '',
    nOver.length ? row('orange', nOver.length, `overdue follow-up${nOver.length > 1 ? 's' : ''}`, chips(nOver, 'over'), `<button class="btn sm pri" data-act="wksee" data-id="${b.id}" data-v="over">See the follow-ups</button><button class="btn sm" data-act="wkmove" data-id="${b.id}">Set a new time</button>`) : '',
    nAp.length ? row('teal', nAp.length, `appointment${nAp.length > 1 ? 's' : ''} over, no result written`, '<span>Write if the client came, cancelled or did not show up.</span>', `<button class="btn sm pri" data-act="wkap" data-id="${b.id}">See the appointments</button>`) : '',
    nGive.length ? row('amber', nGive.length, `lead${nGive.length > 1 ? 's' : ''} not given to anyone`, '<span>Nobody is working on them. Junk and repeated ones are not counted.</span>', `${can ? `<button class="btn sm pri" data-act="wkgive" data-id="${b.id}" data-v="give">Share out to the team</button>` : ''}<button class="btn sm" data-act="wksee" data-id="${b.id}" data-v="give">See the leads</button>`) : '',
    idle.length ? row('purple', idle.length, `without activity for over ${hrs(cfg.idleH)}`, idle.map(p => `<button class="wkc" data-act="wkremind" data-id="${b.id}" data-u="${p.id}" title="Send ${esc(p.name)} a reminder">${esc(p.name)} <small>${p.last ? 'last ' + hhmm(p.last) : 'nothing today'}</small></button>`).join(''), '<span class="small muted">Click a name to remind them</span>') : ''].join('') : '';
  const alBox = !D.today ? '' : al ? `<div class="card p0 rpt c-red" style="margin-bottom:12px"><div class="ch rph"><h2>Needs attention now</h2></div>${al}</div>` : '<div class="alert ok" style="margin-bottom:12px"><b>All clear.</b> Every new lead was called in time, no follow-up is overdue, every past appointment has a result and every lead has a person.</div>';
  const st = p => !D.today ? '' : p.last && now - p.last <= cfg.idleH * HR ? '<span class="pill ok">Active</span>' : p.last ? '<span class="pill">Idle</span>' : '<span class="pill">Not started</span>';
  const pc = (p, k, bad) => { const v = (p.pend || {})[k], go = { late: 'late', overdue: 'over' }[k]; return v == null ? '<span class="muted">—</span>' : v && go && D.today ? `<button class="wkn" data-act="wksee" data-id="${b.id}" data-v="${go}" data-u="${p.id}">${num(v)}</button>` : v ? `<b style="color:${bad ? 'var(--red,#dc2626)' : 'inherit'}">${num(v)}</b>` : '0'; };
  const day = D.today ? 'today' : d, all = (k, l) => idA(b.id, `${l} · ${day}`, P.flatMap(p => (p.ids || {})[k] || [])), one = (p, k, l) => idN(b.id, `${p.name} · ${l} · ${day}`, (p.ids || {})[k], p[k]);
  const team = rowsOf(b.id).filter(r => ids.has(r.owner)), pend = { untouched: team.filter(wkUntouched), over: nOver };
  const fr = p => D.today ? idN(b.id, `${p.name} · new to call`, pend.untouched.filter(r => r.owner === p.id).map(r => r.id), (p.pend || {}).untouched || 0) : pc(p, 'untouched');
  const prev = new Date(Date.parse(d + 'T12:00:00Z') - DAY).toISOString().slice(0, 10), next = new Date(Date.parse(d + 'T12:00:00Z') + DAY).toISOString().slice(0, 10);
  const nice = new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `<div class="rpx wk"><div class="ph"><div class="t"><h2>${D.today ? 'Team today' : 'Day record'} · ${esc(nice)}</h2><p>${D.today ? 'Live: what each person has done today and what is still pending. Updates every minute.' : D.snap ? 'Saved record of this day. Pending numbers were saved when the day closed and never change.' : 'Work done on this day. Pending numbers were not saved for this day.'}</p></div>
   <div class="row"><button class="btn sm" data-act="wkday" data-id="${b.id}" data-v="${prev}" aria-label="Previous day">◀</button><input class="inp sm" type="date" max="${td}" value="${d}" data-wkdate="${b.id}" aria-label="Day"><button class="btn sm" data-act="wkday" data-id="${b.id}" data-v="${next}" ${d >= td ? 'disabled' : ''} aria-label="Next day">▶</button>${d !== td ? `<button class="btn sm" data-act="wkday" data-id="${b.id}" data-v="${td}">Today</button>` : ''}
    <button class="btn sm" data-act="wkcsv" data-id="${b.id}">${ic('down')}Excel (CSV)</button>${canManage(b.id) ? `<button class="btn sm" data-act="wkcfg" data-id="${b.id}">${ic('gear')}Targets &amp; alerts</button>` : ''}</div></div>
   <div class="kpis rpk six">${idKpi('blue', 'Leads assigned', num(tot('assigned')), 'on this day', all('assigned', 'Leads assigned'))}${idKpi('teal', 'Leads worked', num(tot('worked')), `${num(tot('upd'))} updates`, all('worked', 'Leads worked'))}${idKpi('purple', 'New leads contacted', num(tot('contacted')), '', all('contacted', 'New leads contacted'))}${idKpi('amber', 'Follow-ups done', num(tot('fuDone')), '', all('fuDone', 'Follow-ups done'))}${idKpi('green', 'Won', num(tot('won')), `${num(tot('lost'))} lost`, all('won', 'Won'))}${idKpi('orange', 'Pending', num(pt('untouched') + pt('overdue')), `${num(pt('untouched'))} new to call · ${num(pt('overdue'))} overdue`, D.today ? idA(b.id, 'Pending', [...pend.untouched, ...pend.over].map(r => r.id)) : '')}</div>
   ${alBox}
   <div class="card p0 rpt c-blue"><div class="ch rph"><h2>Each person</h2></div><div class="scroll"><table class="t tbl"><thead><tr><th>Member</th>${D.today ? '<th>Status</th>' : ''}<th class="num">Assigned</th><th class="num">Worked</th><th class="num">Updates</th><th class="num">Contacted</th><th class="num">Follow-ups done</th><th class="num">Won</th><th class="num">Lost</th><th>First / last</th><th class="num">New to call</th><th class="num">Waiting too long</th><th class="num">Overdue</th><th style="min-width:110px">Target (${num(cfg.targetAll)})</th></tr></thead><tbody>
    ${P.map(p => `<tr><td><b>${esc(p.name)}</b><br><small class="muted">${esc(ROLE_N[p.role] || p.role)}</small></td>${D.today ? `<td class="nowrap">${st(p)}${(p.pend || {}).untouched || (p.pend || {}).overdue || !p.last ? ` <button class="btn xs" data-act="wkremind" data-id="${b.id}" data-u="${p.id}" title="Send ${esc(p.name)} a reminder">Remind</button>` : ''}</td>` : ''}<td class="num">${one(p, 'assigned', 'assigned')}</td><td class="num"><b>${one(p, 'worked', 'worked')}</b></td><td class="num">${num(p.upd)}</td><td class="num">${one(p, 'contacted', 'contacted')}</td><td class="num">${one(p, 'fuDone', 'follow-ups done')}</td><td class="num">${one(p, 'won', 'won')}</td><td class="num">${one(p, 'lost', 'lost')}</td><td class="small">${hhmm(p.first)} – ${hhmm(p.last)}</td><td class="num">${fr(p)}</td><td class="num">${pc(p, 'late', 1)}</td><td class="num">${pc(p, 'overdue', 1)}</td><td>${wkBar(p.worked, cfg.targetAll)}<small class="muted">${cfg.targetAll ? Math.round(p.worked / cfg.targetAll * 100) : 0}%</small></td></tr>`).join('') || `<tr><td colspan="15" class="muted">No team members yet. Add them in Team &amp; access.</td></tr>`}
   </tbody></table></div></div>
   <p class="hint" style="margin-top:10px">Worked = different leads the person changed that day (status, notes, follow-up, any field). Contacted = new leads they worked on for the first time. Waiting too long = new leads not touched within ${hrs(cfg.newH)} of being assigned. Idle = no update for ${hrs(cfg.idleH)} between 10 am and 7 pm.</p></div>`;
}
// solve an alert: open exactly those leads, share them out, set a new time, remind a person
const wkPeople = bid => assignable(bid).filter(u => ['manager', 'staff', 'owner'].includes(u.role));
const wkDone = (rows, msg, sub) => { rows.forEach(putRow); UI.wkc = {}; closeModal(); render(); toast(msg, sub || ''); };
const wkFrom = (bid, kind) => { const L = wkList(bid, kind); return `<label class="f full">Whose leads<select class="sel" id="wkFr"><option value="">Everybody (${num(L.length)})</option>${wkPeople(bid).map(u => [u, L.filter(r => r.owner === u.id).length]).filter(x => x[1]).map(([u, n]) => `<option value="${u.id}">${esc(u.name)} (${num(n)})</option>`).join('')}</select></label>`; };
function wkGiveInfo() {
  const el = $('#wkGi'); if (!el) return; const { bid, kind } = UI.wkg, fr = $('#wkFr') ? v('wkFr') : '', all = wkList(bid, kind, fr).length, ppl = $$('.wkp').filter(x => x.checked && x.value !== fr), n = Math.min(all, Math.max(0, +v('wkNm') || 0));
  $$('.wkp').forEach(x => { x.disabled = x.value === fr && !!fr; }); el.textContent = !ppl.length ? 'Choose at least one person.' : `${num(n)} lead${n === 1 ? '' : 's'} to ${ppl.length} ${ppl.length === 1 ? 'person' : 'people'}, about ${num(Math.ceil(n / ppl.length))} each.`;
  const go2 = $('[data-act="wkgivego"]'); if (go2) { go2.disabled = !ppl.length || !n; go2.textContent = `Give out ${num(n)} lead${n === 1 ? '' : 's'}`; }
}
document.addEventListener('input', e => { if (e.target.id === 'wkFr') { const n = $('#wkNm'); if (n) { n.value = wkList(UI.wkg.bid, UI.wkg.kind, v('wkFr')).length; n.max = n.value; } } if (e.target.closest && e.target.closest('.wkg')) wkGiveInfo(); });
Object.assign(A, {
  wksee: el => { const bid = el.dataset.id, k = el.dataset.v, u = el.dataset.u || ''; if (k === 'over') { UI.fuView = 'list'; UI.fu = { ...UI.fu, biz: bid, ow: u, q: '' }; return go(`/b/${bid}/follow-ups`); }
    const g = gs(sk({ bid, sid: 'master', cat: '' })); UI.cat[bid] = ''; Object.keys(g).forEach(x => { if (['q', 'st', 'pr', 'src', 'sg', 'col', 'dr', 'shf', 'grp'].includes(x) || /^(cf|xf):/.test(x)) g[x] = Array.isArray(g[x]) ? undefined : ''; if (g[x] === undefined) delete g[x]; }); g.vw = k; g.ow = u; go(`/b/${bid}/master`); },
  wkap: el => { UI.ap = { ...UI.ap, w: 'wait', st: '', by: '', q: '' }; UI.apView = 'cards'; go(`/b/${el.dataset.id}/appointments`); },
  wkgive: el => { const bid = el.dataset.id, kind = el.dataset.v, n = wkList(bid, kind).length; UI.wkg = { bid, kind };
    modal(kind === 'give' ? 'Share out leads to the team' : 'Give waiting leads to others', `<div class="wkg"><p class="hint" style="margin-top:0">${kind === 'give' ? 'Leads nobody works on yet are shared out evenly, newest first.' : 'New leads that were not called in time go to the people you choose, shared out evenly.'} Each person sees their new leads at once.</p><div class="form">${kind === 'late' ? wkFrom(bid, kind) : ''}<label class="f full">How many leads<input class="inp" type="number" min="1" max="${n}" id="wkNm" value="${n}"></label></div>
     <b class="small">To</b><div class="wkpl">${wkPeople(bid).map(u => `<label class="sw"><input type="checkbox" class="wkp" value="${u.id}" ${u.role === 'staff' ? 'checked' : ''}>${esc(u.name)} <small class="muted">${esc(ROLE_N[u.role])}</small></label>`).join('') || '<span class="muted">Add team members first (Team &amp; access).</span>'}</div><p class="small" id="wkGi" style="margin:10px 0 0"></p></div>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wkgivego">Give out</button>`, { nofocus: true, nodraft: true }); wkGiveInfo(); },
  wkgivego: el => run(async () => { const { bid, kind } = UI.wkg, fr = $('#wkFr') ? v('wkFr') : '', to = $$('.wkp').filter(x => x.checked && x.value !== fr).map(x => x.value), L = wkList(bid, kind, fr).sort((a, c) => (c.added || 0) - (a.added || 0)).slice(0, Math.max(0, +v('wkNm') || 0)); if (!to.length || !L.length) throw new Error('Choose at least one person and one lead');
    el.disabled = true; const got = []; try { for (let i = 0; i < to.length; i++) { const ids = L.filter((r, k) => k % to.length === i).map(r => r.id); if (ids.length) got.push(...(await api('POST', '/rows/batch', { ids, action: 'assign', patch: { owner: to[i] } })).rows); } } finally { got.forEach(putRow); el.disabled = false; }
    wkDone(got, `${num(got.length)} leads given out`, `to ${to.map(uname).join(', ')}`); }),
  wkmove: el => { const bid = el.dataset.id, t = new Date(sod(Date.now()) + DAY + 10 * HR); UI.wkg = { bid, kind: 'over' }; modal('Set a new time for overdue follow-ups', `<div class="form">${wkFrom(bid, 'over')}<label class="f full">New date and time<input class="inp" type="datetime-local" id="wkAt" value="${inDT(t.getTime())}"></label></div><p class="hint">All chosen overdue follow-ups move to this time. The people keep their leads.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wkmovego">Set new time</button>`, { nofocus: true, nodraft: true }); },
  wkmovego: el => run(async () => { const { bid } = UI.wkg, at = pDT(v('wkAt')), L = wkList(bid, 'over', v('wkFr')); if (!at || at < Date.now()) throw new Error('Choose a time in the future'); if (!L.length) throw new Error('No overdue follow-ups here'); const r = await api('POST', '/rows/batch', { ids: L.map(x => x.id), action: 'update', patch: { followUp: at } }); wkDone(r.rows, `${num(r.rows.length)} follow-ups moved`, fDT(at)); }),
  wkremind: el => { const b = B(el.dataset.id), u = U(el.dataset.u), nw = rowsOf(b.id).filter(r => r.owner === u.id && wkUntouched(r)).length, ov = wkList(b.id, 'over', u.id).length, d = String(u.phone || '').replace(/\D/g, ''), ph = d.length === 10 ? '91' + d : d, what = [nw ? `${nw} new lead${nw > 1 ? 's' : ''} to call` : '', ov ? `${ov} overdue follow-up${ov > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
    const msg = `Hi ${u.name}, ${what ? 'you have ' + what + ' in the CRM. Please start with these.' : 'please update your leads in the CRM today.'}\n${gateLink(b)}`;
    modal('Remind ' + u.name, `<label class="f full">Message<textarea class="inp" id="wkMs" style="min-height:120px">${esc(msg)}</textarea></label>${ph ? `<p class="hint">Opens WhatsApp with ${esc(u.phone)}. You press send there.</p>` : `<p class="hint">${esc(u.name)} has no phone number saved. Copy the message, or add the number in Team &amp; access.</p>`}`, `<button class="btn" data-act="close">Cancel</button><button class="btn ${ph ? '' : 'pri'}" data-act="wkmscopy">Copy message</button>${ph ? `<button class="btn pri" data-act="wkmswa" data-v="${ph}">${ic('wa')}Open in WhatsApp</button>` : ''}`, { nofocus: true, nodraft: true }); },
  wkmscopy: () => copyText(v('wkMs'), 'Message copied'),
  wkmswa: el => { window.open(`https://wa.me/${el.dataset.v}?text=${encodeURIComponent(v('wkMs'))}`, '_blank', 'noopener'); closeModal(); },
  wkday: el => { (UI.wk = UI.wk || {})[el.dataset.id] = el.dataset.v; render(); },
  wkcsv: el => { const b = B(el.dataset.id), d = (UI.wk || {})[b.id] || IST_DAY(Date.now()), D = (((UI.wkc || {})[b.id + '|' + d]) || {}).data; if (!D) return;
    const q = x => '"' + String(x ?? '').replace(/"/g, '""') + '"', P = D.people.map(p => [p.name, ROLE_N[p.role] || p.role, p.assigned, p.worked, p.upd, p.contacted, p.fuDone, p.won, p.lost, hhmm(p.first), hhmm(p.last), (p.pend || {}).untouched ?? '', (p.pend || {}).late ?? '', (p.pend || {}).overdue ?? '']);
    const csv = [['Date', d], [], ['Member', 'Role', 'Assigned', 'Leads worked', 'Updates', 'New contacted', 'Follow-ups done', 'Won', 'Lost', 'First activity', 'Last activity', 'New to call', 'Waiting too long', 'Overdue follow-ups'], ...P].map(r => r.map(q).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `${b.name} - day record ${d}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); },
  wkcfg: el => { const b = B(el.dataset.id), c = Object.assign({ newH: 1, idleH: 2, targetAll: 30, fuTarget: 0 }, b.work || {});
    modal('Targets & alerts', `<div class="form"><label class="f">Daily target: leads worked per person<input class="inp" type="number" min="0" id="wkT" value="${c.targetAll}"></label>
      <label class="f">Daily target: follow-ups done per person (0 = none)<input class="inp" type="number" min="0" id="wkF" value="${c.fuTarget}"></label>
      <label class="f">Alert when a new lead is not touched within (hours)<input class="inp" type="number" min="0.25" step="0.25" id="wkN" value="${c.newH}"></label>
      <label class="f">Mark a person idle after no update for (hours)<input class="inp" type="number" min="0.5" step="0.5" id="wkI" value="${c.idleH}"></label></div>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wksave" data-id="${b.id}">Save</button>`); },
  wksave: el => run(async () => { putBiz(await api('PUT', '/businesses/' + el.dataset.id, { work: { targetAll: v('wkT'), fuTarget: v('wkF'), newH: v('wkN'), idleH: v('wkI') } })); UI.wkc = {}; closeModal(); render(); }, 'Targets & alerts saved')
});
document.addEventListener('change', e => { const el = e.target; if (!el || !el.dataset || !el.dataset.wkdate || !el.value) return; (UI.wk = UI.wk || {})[el.dataset.wkdate] = el.value; render(); });
window.__crm = { get S() { return S; }, get UI() { return UI; }, open: id => detail(id), render: () => render() };
boot();
})();
