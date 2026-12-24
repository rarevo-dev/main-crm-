// Server start and bad requests: a malformed address must not stop the server; an unreadable database must never be replaced. node tests/server.test.js
const { spawn } = require('child_process'), fs = require('fs'), net = require('net'), os = require('os'), path = require('path');
const PORT = 4117, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-')), file = path.join(dir, 'db.json');
const start = () => spawn(process.execPath, [path.join(__dirname, '..', 'server/server.js')], { env: { ...process.env, DATA_DIR: dir, PORT, SYNC_MINUTES: '0', WA_SYNC_SECONDS: '0' }, stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const health = () => fetch(`http://localhost:${PORT}/api/health`).then(r => r.ok).catch(() => false);
const up = async () => { for (let i = 0; i < 50; i++) { if (await health()) return true; await wait(200); } return false; };
const raw = p => new Promise(r => { let o = ''; const s = net.connect(PORT, 'localhost', () => s.write(`GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); s.on('data', d => { o += d; }); s.on('close', () => r(o)); s.on('error', () => r('')); });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
(async () => {
  let s = start(); ok(await up(), 'a new install (no database yet) starts');
  for (const p of ['//', '//?x', '/%', '/api/%']) { const r = await raw(p); ok(/^HTTP\/1\.1 \d{3}/.test(r) && await health(), 'server answers and stays up after ' + p); }
  s.kill(); await wait(500);
  const bad = '{"rows":[{"id":"1"'; fs.writeFileSync(file, bad); s = start();
  const code = await new Promise(r => { s.on('exit', r); setTimeout(() => r('still running'), 8000); });
  ok(code === 1, 'does not start on an unreadable database: ' + code); ok(fs.readFileSync(file, 'utf8') === bad, 'the unreadable database is left as it was'); s.kill();
  fs.rmSync(dir, { recursive: true, force: true }); console.log(`server: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
