#!/usr/bin/env python3
"""Writes /opt/rarevo-crm/data/server-info.json for the CRM's "Server & usage" page.

Runs on the VPS (started by deploy/auto-update.sh every 2 minutes, at most once
every 5 minutes). Collects the setup in one place: the server, each app on it
(folder, GitHub repo, version, last update, auto-update log), the web addresses
with their HTTPS status and certificate expiry, backups and scheduled jobs.

It never reads passwords, keys or .env files, and strips any login from
repository URLs. Standard library only.
"""
import glob, json, os, re, socket, ssl, subprocess, time, urllib.request

OUT = '/opt/rarevo-crm/data/server-info.json'
MIN_AGE = 300  # seconds between runs
STORAGE_CACHE = '/opt/rarevo-crm/data/.storage-cache.json'
STORAGE_AGE = 1800  # folder sizes are slow to count: refresh every 30 minutes
FOLDERS = [('CRM data', '/opt/rarevo-crm/data'), ('CRM backups', '/opt/rarevo-crm/backups'),
           ('CRM app files', '/opt/rarevo-crm'), ('WhatsApp app files', '/opt/rarevo-whatsapp')]
WA_SQL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wa-activity.sql')

APPS = [
    {'key': 'crm', 'name': 'RAREVO CRM', 'dir': '/opt/rarevo-crm', 'log': '/opt/rarevo-crm/backups/auto-update.log', 'cron': '/etc/cron.d/rarevo-crm-autoupdate'},
    {'key': 'wa', 'name': 'Rarevo WhatsApp platform', 'dir': '/opt/rarevo-whatsapp', 'log': '/opt/wa-auto-update.log', 'cron': '/etc/cron.d/wa-auto-update'},
]
CADDYFILES = ['/opt/rarevo-whatsapp/Caddyfile']


def sh(cmd, cwd=None, timeout=15, strip=True):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
        return (r.stdout.strip() if strip else r.stdout) if r.returncode == 0 else ''
    except Exception:
        return ''


def read(path, default=''):
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            return f.read()
    except Exception:
        return default


def tail(path, n=8):
    lines = [l.rstrip() for l in read(path).splitlines() if l.strip()]
    return lines[-n:]


def clean_remote(url):
    # never show a token / password that may be embedded in an https remote
    return re.sub(r'(https?://)[^/@]+@', r'\1', url or '')


def host_info():
    osr = dict(re.findall(r'^(\w+)="?([^"\n]*)"?$', read('/etc/os-release'), re.M))
    ports = re.findall(r'^\s*Port\s+(\d+)', '\n'.join(read(p) for p in ['/etc/ssh/sshd_config'] + glob.glob('/etc/ssh/sshd_config.d/*.conf')), re.M)
    ips = sh(['hostname', '-I']).split()
    try:
        up = float(read('/proc/uptime').split()[0])
    except Exception:
        up = None
    return {
        'hostname': socket.gethostname(),
        'os': osr.get('PRETTY_NAME', ''),
        'kernel': os.uname().release,
        'ip': next((i for i in ips if ':' not in i and not i.startswith(('10.', '172.', '192.168.'))), ips[0] if ips else ''),
        'sshPort': ports[-1] if ports else '22',
        'timezone': read('/etc/timezone').strip() or sh(['date', '+%Z']),
        'uptime': up,
        'docker': sh(['docker', 'version', '--format', '{{.Server.Version}}']),
        'cpus': os.cpu_count(),
    }


def app_info(a):
    d = a['dir']
    info = {'key': a['key'], 'name': a['name'], 'dir': d, 'exists': os.path.isdir(d)}
    if not info['exists']:
        return info
    if os.path.isdir(os.path.join(d, '.git')):
        log = sh(['git', 'log', '-1', '--format=%h%x1f%s%x1f%cI'], cwd=d).split('\x1f')
        info.update({
            'branch': sh(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], cwd=d),
            'commit': log[0] if len(log) > 0 else '',
            'commitMessage': log[1] if len(log) > 1 else '',
            'commitDate': log[2] if len(log) > 2 else '',
            'remote': clean_remote(sh(['git', 'remote', 'get-url', 'origin'], cwd=d)),
            'localChanges': [l[3:] for l in sh(['git', 'status', '--porcelain'], cwd=d, strip=False).splitlines() if l.strip()][:20],
        })
    try:
        info['version'] = json.loads(read(os.path.join(d, 'package.json'), '{}')).get('version', '')
    except Exception:
        info['version'] = ''
    info['autoUpdate'] = os.path.exists(a['cron'])
    info['updateLog'] = tail(a['log'], 8)
    return info


def domains():
    names = []
    for cf in CADDYFILES:
        for m in re.finditer(r'^([a-z0-9][a-z0-9.,\s:-]*?)\s*\{\s*$', read(cf), re.M):
            for h in re.split(r'[\s,]+', m.group(1)):
                h = re.sub(r'^https?://', '', h).split(':')[0]
                if '.' in h and h not in names:
                    names.append(h)
    out = []
    for h in names:
        d = {'host': h}
        t0 = time.time()
        try:
            req = urllib.request.Request('https://' + h + '/', method='HEAD', headers={'User-Agent': 'rarevo-server-info'})
            with urllib.request.urlopen(req, timeout=8) as r:
                d['status'] = r.status
        except urllib.error.HTTPError as e:
            d['status'] = e.code
        except Exception as e:
            d['status'] = 0
            d['error'] = type(e).__name__
        d['ms'] = int((time.time() - t0) * 1000)
        try:
            ctx = ssl.create_default_context()
            with socket.create_connection((h, 443), timeout=8) as s, ctx.wrap_socket(s, server_hostname=h) as t:
                exp = t.getpeercert().get('notAfter')
                d['certExpires'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(ssl.cert_time_to_seconds(exp))) if exp else None
        except Exception:
            d['certExpires'] = None
        out.append(d)
    return out


def backups():
    files = sorted(glob.glob('/opt/rarevo-crm/backups/*.json*') + glob.glob('/opt/rarevo-crm/backups/*.gz'), key=os.path.getmtime)
    total = sum(os.path.getsize(f) for f in files)
    last = files[-1] if files else None
    return {
        'dir': '/opt/rarevo-crm/backups',
        'count': len(files),
        'totalBytes': total,
        'latest': os.path.basename(last) if last else None,
        'latestAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(os.path.getmtime(last))) if last else None,
        'latestBytes': os.path.getsize(last) if last else 0,
        'daily': os.path.exists('/etc/cron.daily/rarevo-crm-backup'),
    }


def du(path):
    out = sh(['nice', '-n', '19', 'du', '-sb', path], timeout=120)
    try:
        return int(out.split()[0])
    except Exception:
        return None


def storage():
    try:
        if time.time() - os.path.getmtime(STORAGE_CACHE) < STORAGE_AGE:
            return json.loads(read(STORAGE_CACHE, 'null'))
    except OSError:
        pass
    st = os.statvfs('/')
    data = {'checkedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'disk': {'total': st.f_blocks * st.f_frsize, 'free': st.f_bavail * st.f_frsize},
            'folders': [{'name': n, 'path': p, 'bytes': du(p)} for n, p in FOLDERS if os.path.isdir(p)],
            'docker': [], 'volumes': []}
    for line in sh(['docker', 'system', 'df', '--format', '{{json .}}']).splitlines():
        try:
            j = json.loads(line)
            data['docker'].append({'type': j.get('Type'), 'count': j.get('TotalCount'), 'active': j.get('Active'), 'size': j.get('Size'), 'reclaimable': j.get('Reclaimable')})
        except Exception:
            pass
    for v in sh(['docker', 'volume', 'ls', '-q']).splitlines():
        if 'rarevo' not in v:
            continue
        mp = sh(['docker', 'volume', 'inspect', '-f', '{{.Mountpoint}}', v])
        data['volumes'].append({'name': v, 'bytes': du(mp) if mp else None})
    data['volumes'].sort(key=lambda x: -(x['bytes'] or 0))
    try:
        with open(STORAGE_CACHE + '.tmp', 'w') as f:
            json.dump(data, f)
        os.replace(STORAGE_CACHE + '.tmp', STORAGE_CACHE)
    except Exception:
        pass
    return data


def containers():
    out = []
    for line in sh(['docker', 'ps', '-a', '--format', '{{json .}}']).splitlines():
        try:
            j = json.loads(line)
        except Exception:
            continue
        ports = re.findall(r'(?:[\d.:\[\]]+:)?(\d+)->(\d+)/tcp', j.get('Ports', ''))
        out.append({'name': j.get('Names'), 'image': j.get('Image'), 'state': j.get('State'), 'status': j.get('Status'),
                    'created': j.get('RunningFor'), 'ports': sorted({f'{a}->{b}' for a, b in ports})})
    out.sort(key=lambda c: (c['state'] != 'running', c['name'] or ''))
    return out


def wa_activity(conts):
    db = next((c['name'] for c in conts if 'forgecrm-db' in (c['name'] or '') and c['state'] == 'running'), None)
    if not db or not os.path.exists(WA_SQL):
        return None
    out = sh(['docker', 'exec', '-i', db, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-c', read(WA_SQL)], timeout=60)
    try:
        return json.loads(out) if out else None
    except Exception:
        return None


def jobs():
    out = []
    for f in sorted(glob.glob('/etc/cron.d/*rarevo*') + glob.glob('/etc/cron.d/wa-*')):
        line = next((l for l in read(f).splitlines() if l.strip() and not l.startswith('#')), '')
        out.append({'file': f, 'line': line[:200]})
    if os.path.exists('/etc/cron.daily/rarevo-crm-backup'):
        out.append({'file': '/etc/cron.daily/rarevo-crm-backup', 'line': 'daily: copy the CRM data (kept 14 days)'})
    return out


def main():
    try:
        if time.time() - os.path.getmtime(OUT) < MIN_AGE:
            return
    except OSError:
        pass
    conts = containers()
    data = {'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'host': host_info(),
            'apps': [app_info(a) for a in APPS], 'domains': domains(), 'backups': backups(), 'jobs': jobs(),
            'storage': storage(), 'containers': conts, 'whatsapp': wa_activity(conts)}
    tmp = OUT + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1)
    os.chmod(tmp, 0o644)
    try:
        os.chown(tmp, 1000, 1000)
    except Exception:
        pass
    os.replace(tmp, OUT)


if __name__ == '__main__':
    main()
