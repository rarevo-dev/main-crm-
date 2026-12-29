// Backup files on the server: list, look inside, delete. Only files that match these names can ever be read or deleted;
// the live database (db.json) never matches, and the newest KEEP backups cannot be deleted.
const fs = require('fs'), path = require('path');
const KEEP = 3;
const IN_BACKUPS = /^(?!\.)[\w.-]+\.json$/, IN_DATA = /^(db\.(before|backup)[\w.-]*|removed-[\w.-]*)\.json$/;
const kindOf = f => /^db-\d{4}-\d\d-\d\d\.json$/.test(f) ? 'Daily backup' : /^db-before-update/.test(f) ? 'Before an update' : /^manual/.test(f) ? 'Saved by hand' : /^removed-/.test(f) ? 'Removed data' : 'Older copy';
module.exports = ({ dir, dataDir }) => {
  const err = (status, m) => Object.assign(new Error(m), { status });
  const places = [['backups', dir, IN_BACKUPS], ['data', dataDir, IN_DATA]];
  async function list() {
    const files = [];
    for (const [where, d, re] of places) {
      let L = []; try { L = await fs.promises.readdir(d); } catch (e) { continue; }
      for (const f of L) { if (!re.test(f)) continue; try { const st = await fs.promises.lstat(path.join(d, f)); if (st.isFile()) files.push({ id: where + '/' + f, name: f, where, kind: kindOf(f), size: st.size, at: Math.round(st.mtimeMs) }); } catch (e) {} }
    }
    files.sort((a, b) => b.at - a.at);
    files.filter(f => f.where === 'backups').slice(0, KEEP).forEach(f => { f.keep = true; });
    let disk = null, live = 0; try { const s = fs.statfsSync(dataDir); disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize }; } catch (e) {} try { live = fs.statSync(path.join(dataDir, 'db.json')).size; } catch (e) {}
    return { files, total: files.reduce((n, f) => n + f.size, 0), disk, live };
  }
  const find = async id => { const f = (await list()).files.find(x => x.id === id); if (!f) throw err(404, 'This file is no longer there'); return { ...f, path: path.join(f.where === 'data' ? dataDir : dir, f.name) }; };
  async function info(id) {
    const f = await find(id); let d; try { d = JSON.parse(await fs.promises.readFile(f.path, 'utf8')); } catch (e) { throw err(400, 'This file cannot be read as a CRM backup'); }
    if (!d || !Array.isArray(d.rows)) return { name: f.name, other: true };
    const n = k => (Array.isArray(d[k]) ? d[k].length : 0), by = {}; d.rows.forEach(r => { by[r.sheetId] = (by[r.sheetId] || 0) + 1; });
    return { name: f.name, rows: n('rows'), users: n('users'), businesses: n('businesses'), trash: n('trash'), convs: n('convs'), comms: n('comms'), appts: n('appts'), hist: n('hist'), sheets: (d.sheets || []).map(s => ({ name: String(s.name || ''), rows: by[s.id] || 0 })) };
  }
  async function del(ids) {
    const all = (await list()).files, L = [...new Set(ids)].map(id => all.find(f => f.id === id)).filter(Boolean); if (!L.length) throw err(404, 'These files are no longer there');
    if (L.some(f => f.keep)) throw err(400, `The newest ${KEEP} backups are always kept`);
    const deleted = []; for (const f of L) { try { await fs.promises.unlink(path.join(f.where === 'data' ? dataDir : dir, f.name)); deleted.push(f.name); } catch (e) { if (!deleted.length) throw err(500, 'The server did not allow deleting ' + f.name); } }
    return { deleted, ...(await list()) };
  }
  return { list, info, del };
};
