# RAREVO CRM

Multi-business lead CRM for RAREVO clients: Excel-style sheets, a master sheet with fixed columns,
Connect-to-master mapping, follow-ups, appointments, clients & payments, commissions, reports,
POC performance, Rarevo WhatsApp and Meta connections, and a Server & usage page for system admins.

Runs on **Node 18+** (no npm packages) or **Docker**. Hosted on the **HostItSmart VPS** next to the
Rarevo WhatsApp platform.

## Install on the VPS (first time)
```
ssh -p 7576 root@103.135.230.70
git clone https://github.com/rarevo-dev/main-crm-.git /opt/rarevo-crm
bash /opt/rarevo-crm/deploy/hostitsmart-setup.sh mycrm.rarevoindia.com you@email.com
```
DNS first: **A record `mycrm` → `103.135.230.70`** (DNS only).
The script installs Docker if missing, starts the CRM on a free local port (never touches other
containers), adds an nginx site + HTTPS when port 80 is free or already nginx, sets a daily data
backup (14 days) and a 1-minute container-usage job. It prints the first admin password.

## Update
Upload changes to GitHub, then on the VPS: `bash /opt/rarevo-crm/deploy/update.sh`
(keeps data in `/opt/rarevo-crm/data`, restarts only the CRM container, prints the version).

## Settings (`/opt/rarevo-crm/.env`, see `.env.example`)
| Name | Meaning |
|---|---|
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_EMAIL` | first system admin (only used when the data is empty) |
| `CRM_PORT` | local port the CRM listens on (chosen by the setup script) |
| `COOKIE_SECURE=1` | cookies only over HTTPS |
| `TRUST_PROXY=1` | real visitor IP from nginx |
| `SYNC_MINUTES` | WhatsApp / Meta / Google Sheet auto-sync interval |
| `LOGIN_BUSINESS_LIST=off` | hide the business list on the login page |

## Container
Runs as a non-root user, restarts by itself, has a health check (`docker ps` shows *healthy*) and keeps logs small (3 × 10 MB). Logs: `docker logs -f rarevo-crm`.

## Data & backups
- All data: `/opt/rarevo-crm/data/db.json` · daily copies: `/opt/rarevo-crm/backups/`
- In the CRM: Settings → Backup → Download / Restore (system admin).

## Run locally
`node server/server.js` → http://localhost:4000 (login `admin` / `admin123` on an empty data folder)

## Tests
`bash tests/run.sh` (API, permissions, sources, master, push and browser tests; browser tests need Playwright).

## Files
```
public/            the app (index.html, js/app.js, js/core.js, css/app.css)
server/server.js   Node server (stores data in DATA_DIR/db.json)
deploy/            hostitsmart-setup.sh, update.sh
Dockerfile, docker-compose.yml
wordpress/         website lead-capture plugin
tests/             automated tests
```
