/* RAREVO CRM server — Node 18+, no npm packages needed.  Start:  node server/server.js */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createCore } = require('../public/js/core.js');
const integrations = require('./integrations.js');

const ROOT = path.join(__dirname, '..');
// tiny .env loader
try { for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); } } catch {}

const PORT = +process.env.PORT || 4000;
const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SYNC_MIN = +process.env.SYNC_MINUTES || 30;
const PUBLIC = path.join(ROOT, 'public');
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- storage ---------- */
let db = {};
// only a missing file means a new install. A file that is there but cannot be read must never be replaced by an empty database.
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); if (!db || typeof db !== 'object' || Array.isArray(db)) throw new Error('not a CRM database'); }
catch (e) {
  if (e.code !== 'ENOENT') { console.error(`[data] ${DB_FILE} could not be read (${e.message}). The CRM did not start and the file was not changed. Put a good copy from the backups folder in its place, then start again.`); process.exit(1); }
  db = {};
}
// v8 upgrade: keep an untouched copy of the database before the one-time migration runs
if (db && Array.isArray(db.rows) && (db.ver || 0) < 8) { try { const bk = path.join(DATA_DIR, `db.backup-before-v8-${Date.now()}.json`); fs.copyFileSync(DB_FILE, bk); console.log('[v8] database backed up to', bk); } catch (e) { console.warn('[v8] backup failed:', e.message); } }
let timer = null;
// write to a temporary file first, so a stop halfway through never leaves a half-written database
function writeDb() { const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DB_FILE); }
function save() { clearTimeout(timer); timer = setTimeout(writeDb, 150); }

/* ---------- auth ---------- */
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(String(pw), salt, 64).toString('hex');
const check = (pw, stored) => {
  try {
    if (!stored) return false;
    if (String(stored).startsWith('pbkdf2$')) { const [, salt, h] = stored.split('$'); const x = crypto.pbkdf2Sync(String(pw), salt, 100000, 32, 'sha256').toString('hex'); return x.length === h.length && crypto.timingSafeEqual(Buffer.from(x), Buffer.from(h)); } // passwords from older backups (pbkdf2) still sign in
    const [salt, h] = stored.split(':'); if (!salt || !h) return false;
    const x = crypto.scryptSync(String(pw), salt, 64); return crypto.timingSafeEqual(x, Buffer.from(h, 'hex'));
  } catch { return false; }
};
const os = require('os');
let lastCpu = os.cpus().map(c => c.times), cpuPct = 0;
setInterval(() => { const now = os.cpus().map(c => c.times); let idle = 0, tot = 0; now.forEach((t, i) => { const p = lastCpu[i] || t; const d = k => t[k] - p[k]; const all = d('user') + d('nice') + d('sys') + d('idle') + d('irq'); idle += d('idle'); tot += all; }); cpuPct = tot ? Math.round((1 - idle / tot) * 100) : 0; lastCpu = now; }, 5000).unref();
function sysInfo() {
  let disk = null; try { const st = fs.statfsSync(DATA_DIR); disk = { total: st.blocks * st.bsize, free: st.bavail * st.bsize }; } catch (e) {}
  let dbSize = 0; try { dbSize = fs.statSync(DB_FILE).size; } catch (e) {}
  return { cpu: cpuPct, cores: os.cpus().length, load: os.loadavg(), mem: { total: os.totalmem(), free: os.freemem() }, app: process.memoryUsage().rss, disk, dbSize, uptime: os.uptime(), appUptime: process.uptime(), node: process.version, osName: os.type() + ' ' + os.release() };
}
// containers on the VPS: the setup script writes `docker stats` into data/containers.json every minute (the CRM never touches Docker itself)
function containers() { try { const f = path.join(DATA_DIR, 'containers.json'), st = fs.statSync(f); const list = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); return { at: st.mtimeMs, list }; } catch (e) { return null; } }
// the version of the page files (?v=… in index.html): open pages compare it with their own and update themselves
const BUILD = (() => { try { return (/js\/app\.js\?v=([\w.-]+)/.exec(fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8')) || [])[1] || ''; } catch (e) { return ''; } })();
const backups = require('./backups.js')({ dir: process.env.BACKUP_DIR || path.join(DATA_DIR, '..', 'backups'), dataDir: DATA_DIR });
const core = createCore(db, { host: 'vps', syncMin: SYNC_MIN, sysInfo, containers, backups,
  save, integrations, hash, check, ms: { id: process.env.MS_CLIENT_ID || '', secret: process.env.MS_CLIENT_SECRET || '' },
  randBytes: n => crypto.randomBytes(n), newSid: () => crypto.randomBytes(32).toString('hex'),
  sidKey: raw => crypto.createHash('sha256').update(String(raw)).digest('hex'),   // session tokens are stored hashed
  listGates: process.env.LOGIN_BUSINESS_LIST !== 'off'
});
db.sessions = db.sessions || {};
if (!db.users.length) {
  const email = (process.env.ADMIN_EMAIL || 'admin@rarevo.local').toLowerCase();
  db.users.push({ id: 'u_admin', name: process.env.ADMIN_NAME || 'Admin', username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(), email, role: 'super', businessId: '', password: hash(process.env.ADMIN_PASSWORD || 'admin123'), createdAt: Date.now() });
  save();
  console.log(`Created first system admin: login ID "${process.env.ADMIN_USERNAME || 'admin'}" or ${email} (password from ADMIN_PASSWORD, default admin123 — change it after signing in)`);
}
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(p => p[0]).map(([k, ...v]) => { try { return [k, decodeURIComponent(v.join('='))]; } catch { return [k, '']; } }));
const SECURE = process.env.COOKIE_SECURE === '1';
const ipOf = req => String(process.env.TRUST_PROXY === '1' ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '') : (req.socket.remoteAddress || '')).split(',')[0].trim();

/* ---------- simple rate limit for public endpoints ---------- */
const hits = new Map();
function limit(req) { const ip = ipOf(req) || 'x', t = Math.floor(Date.now() / 60000), k = ip + ':' + t; const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (hits.size > 5000) hits.clear(); return n <= 120; }
/* ---------- http helpers ---------- */
const MIME = { '.zip': 'application/zip', '.php': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
const zlib = require('zlib');
const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' };
function send(res, status, body, headers) {
  const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, SEC_HEADERS, headers || {});
  let buf = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  // gzip big JSON (bootstrap with thousands of rows) — usually 8-10x smaller over the network
  const ae = (res.req && res.req.headers['accept-encoding']) || '';
  if (/gzip/.test(ae) && buf.length > 2048 && /json|javascript|css|html/.test(h['Content-Type'])) { buf = zlib.gzipSync(buf, { level: 5 }); h['Content-Encoding'] = 'gzip'; h['Vary'] = 'Accept-Encoding'; }
  res.writeHead(status, h);
  res.end(buf);
}
function readBody(req) {
  return new Promise((ok, bad) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 40 * 1024 * 1024) { bad(new Error('Upload too large (max 40 MB)')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const s = Buffer.concat(chunks).toString('utf8'); if (!s) return ok({});
      try { return ok(JSON.parse(s)); } catch {}
      if (/application\/x-www-form-urlencoded/.test(req.headers['content-type'] || '') || s.includes('=')) { const o = {}; for (const [k, v] of new URLSearchParams(s)) o[k] = k in o ? [].concat(o[k], v) : v; return ok(o); }
      bad(new Error('Invalid request body'));
    });
    req.on('error', bad);
  });
}
function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, b2) => e2 ? send(res, 404, 'Not found') : send(res, 200, b2, { 'Content-Type': MIME['.html'] }));
    send(res, 200, buf, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  });
}
const pubUser = u => ({ id: u.id, name: u.name, username: u.username || '', email: u.email || '', role: u.role, businessId: u.businessId || '', createdAt: u.createdAt });

/* ---------- routes ---------- */
async function api(req, res, p) {
  const method = req.method;
  if (p !== '/health') { const inB = +req.headers['content-length'] || 0; let outB = 0; const w = res.write.bind(res), e = res.end.bind(res);
    res.write = (c, ...a) => { if (c) outB += c.length || 0; return w(c, ...a); }; res.end = (c, ...a) => { if (c && typeof c !== 'function') outB += c.length || 0; return e(c, ...a); };
    res.on('finish', () => { try { const me = req.__me; core.countReq(method, p, { uid: me && me.id, bid: me && me.businessId, inB, outB }); } catch (x) {} }); }
  if (p === '/health') return send(res, 200, { ok: true, mode: 'server', app: 'rarevo-crm', build: BUILD, version: require('../package.json').version.replace(/\.0$/, '') });
  const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? await readBody(req) : {};
  if (method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }); return res.end(); }
  // ---- public intake (no login): website plugin, embed.js, public forms ----
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  let m;
  if ((m = p.match(/^\/collect\/([\w-]+)(?:\/bulk)?$/)) || (m = p.match(/^\/forms\/([\w-]+)\/(public|submit)$/))) {
    if (method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
    if (!limit(req)) return send(res, 429, { error: 'Too many requests, try again in a minute' }, CORS);
    try {
      if (p.startsWith('/collect/')) {
        if (body._hp) return send(res, 200, { ok: true }, CORS);
        let payload = body;
        if (!body.items && !body.fields) { const f = { ...body }; delete f._page; delete f._form; delete f._title; payload = { fields: f, page: body._page || req.headers.referer || '', form: body._form || '' }; }
        if (Array.isArray(payload.items)) payload.items.forEach(it => { if (!it.page) it.page = req.headers.referer || ''; });
        else if (!payload.page) payload.page = req.headers.referer || '';
        return send(res, 200, core.collect(m[1], payload), CORS);
      }
      if (m[2] === 'public' && method === 'GET') return send(res, 200, core.publicForm(m[1]), CORS);
      if (m[2] === 'submit' && method === 'POST') { if (body._hp) return send(res, 200, { ok: true }, CORS); return send(res, 200, core.publicSubmit(m[1], body.values || {}, { page: body.page || req.headers.referer || '' }), CORS); }
    } catch (e) { return send(res, e.status || 400, { error: e.message }, CORS); }
  }
  if (p === '/ms/callback' && method === 'GET') {
    const q = new URL(req.url, 'http://x').searchParams;
    try { if (q.get('error')) throw new Error(q.get('error_description') || q.get('error')); const r = await core.msCallback(q.get('code') || '', q.get('state') || ''); res.writeHead(302, { Location: r.redirect }); return res.end(); }
    catch (e) { return send(res, 400, '<h2>Could not connect Excel</h2><p>' + String(e.message).replace(/[<>&]/g, '') + '</p><a href="/">Back</a>', { 'Content-Type': 'text/html; charset=utf-8' }); }
  }
  { const pm = p.match(/^\/push\/([\w-]+)$/);
    if (pm && method === 'POST') { if (!limit(req)) return send(res, 429, { error: 'Too many requests, try again in a minute' }, CORS); try { return send(res, 200, core.pushHook(pm[1], body), CORS); } catch (e) { return send(res, e.status || 400, { error: e.message }, CORS); } } }
  { const lm = p.match(/^\/live\/([\w-]+)$/);
    if (lm) { try { return send(res, 200, await core.liveHook(lm[1], body), CORS); } catch (e) { return send(res, e.status || 400, { error: e.message }, CORS); } } }
  if (p.startsWith('/gate/') && method === 'GET') {
    const b = db.businesses.find(x => x.slug === decodeURIComponent(p.slice(6)));
    return b ? send(res, 200, { name: b.name, color: b.color, industry: b.industry, slug: b.slug, logo: b.logo || '', brand: { logo: (db.brand || {}).logo || '', name: (db.brand || {}).name || 'RAREVO' } }) : send(res, 404, { error: 'Unknown business link' });
  }

  const sid = cookies(req).sid || '';
  const a = await core.auth({ method, path: p, body, sid, ip: ipOf(req), ua: req.headers['user-agent'] || '', secure: SECURE, origin: req.headers.origin || '', host: req.headers.host || '' });
  if (a.status) return send(res, a.status, a.body, a.cookie ? { 'Set-Cookie': a.cookie } : null);
  const me = a.me;
  req.__me = me; const out = await core.handle(method, p + (new URL(req.url, 'http://x').search || ''), body, me);
  if (p === '/bootstrap' && out.status === 200 && a.viewingAs) out.body.viewingAs = a.viewingAs;
  send(res, out.status, out.body);
}

http.createServer(async (req, res) => {
  let p; try { p = new URL(req.url, 'http://x').pathname; } catch { return send(res, 400, { error: 'Bad address' }); }   // e.g. "//"
  try {
    if (p.startsWith('/api/')) return await api(req, res, p.slice(4));
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
    { const lg = p.match(/^\/(?:login|client)\/([\w-]+)\/?$/); if (lg) { res.writeHead(302, { Location: '/#/login/' + lg[1] }); return res.end(); } }
    serveStatic(req, res);
  } catch (e) {
    send(res, 400, { error: e.message });
  }
}).listen(PORT, () => console.log(`RAREVO CRM running on http://localhost:${PORT}`));

/* ---------- background sync (WhatsApp contacts + last 7 days of Meta spend) ---------- */
const system = { id: 'system', name: 'Auto-sync', role: 'super', businessId: '' };
async function autosync() {
  for (const b of db.businesses) {
    if (b.status === 'paused') continue;
    if (b.rarevo && b.rarevo.key) await core.handle('POST', `/businesses/${b.id}/rarevo/sync`, {}, system).catch(() => {});
    if (b.meta && b.meta.token) {
      const d = t => new Date(t).toISOString().slice(0, 10);
      await core.handle('POST', `/businesses/${b.id}/meta/sync-spend`, { since: d(Date.now() - 6 * 864e5), until: d(Date.now()) }, system).catch(() => {});
    }
  }
  for (const sh of db.sheets) if (sh.live && sh.live.url && sh.live.on !== false) await core.handle('POST', `/sheets/${sh.id}/live/sync`, {}, system).catch(() => {});

  for (const sh of db.sheets) if (sh.ms && sh.ms.item && sh.ms.auto !== false) await core.handle('POST', `/sheets/${sh.id}/ms/sync`, {}, system).catch(() => {});
}
if (SYNC_MIN > 0) setInterval(autosync, SYNC_MIN * 60000);
// WhatsApp chats come in close to live: every WA_SYNC_SECONDS (default 60), separate from the slower Meta / sheet syncs
const WA_SEC = process.env.WA_SYNC_SECONDS != null ? +process.env.WA_SYNC_SECONDS : 60; let waBusy = false;
if (WA_SEC > 0) setInterval(async () => { if (waBusy) return; waBusy = true; try { for (const b of db.businesses) if (b.status !== 'paused' && b.rarevo && b.rarevo.key) await core.handle('POST', `/businesses/${b.id}/rarevo/sync`, {}, system).catch(() => {}); } finally { waBusy = false; } }, Math.max(20, WA_SEC) * 1000);
// Google Sheet links: each link has its own interval (Connect to master → Auto-update every …). Checked once a minute.
let gsBusy = false;
async function gsheetTick() {
  if (gsBusy) return; gsBusy = true;
  try { for (const so of (db.sources || [])) { if (so.type !== 'gsheet' || !so.url || so.status !== 'connected') continue; const ev = so.every == null ? SYNC_MIN : so.every; if (!(ev > 0) || Date.now() - (so.lastSync || 0) < ev * 60000 - 20000) continue;
    const b = db.businesses.find(x => x.id === so.bid); if (!b || b.status === 'paused') continue; await core.handle('POST', `/sources/${so.id}/sync`, {}, system).catch(() => {}); } } finally { gsBusy = false; }
}
if (SYNC_MIN > 0) setInterval(gsheetTick, 60000);
process.on('SIGINT', () => { clearTimeout(timer); writeDb(); process.exit(0); });
process.on('SIGTERM', () => { clearTimeout(timer); writeDb(); process.exit(0); });
