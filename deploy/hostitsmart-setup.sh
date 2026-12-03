#!/usr/bin/env bash
# RAREVO CRM — install on a HostItSmart VPS NEXT TO other projects (e.g. the Rarevo WhatsApp platform).
# It never stops, changes or removes other containers or websites.
# Run as root:   bash deploy/hostitsmart-setup.sh crm.yourdomain.com you@email.com
set -euo pipefail
DOMAIN="${1:?Usage: bash deploy/hostitsmart-setup.sh <domain> <email>}"; EMAIL="${2:?email for the SSL certificate}"
APP=/opt/rarevo-crm
busy() { ss -tlnH "sport = :$1" | grep -q .; }
who80() { ss -tlnpH 'sport = :80' | sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | head -1; }

echo "== 1. Basic tools (Docker is installed only if missing)"
apt-get update -y && apt-get install -y git curl ca-certificates
command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh

echo "== 2. Code"
if [ ! -d "$APP/.git" ] && [ ! -f "$APP/package.json" ]; then git clone https://github.com/rarevo-dev/rarevo-crm.git "$APP"; elif [ -d "$APP/.git" ]; then git -C "$APP" pull; fi
cd "$APP"; mkdir -p data backups; chown -R 1000:1000 data   # the CRM container runs as user 1000 (not root)

echo "== 3. Pick a free port for the CRM (only reachable from this server)"
PORT=4000; while busy $PORT; do PORT=$((PORT+1)); done
echo "   CRM will use 127.0.0.1:$PORT"
if [ ! -f .env ]; then
  PW=$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-16)
  printf 'PORT=4000\nCRM_PORT=%s\nADMIN_USERNAME=admin\nADMIN_PASSWORD=%s\nADMIN_EMAIL=%s\nCOOKIE_SECURE=1\nTRUST_PROXY=1\nSYNC_MINUTES=15\n' "$PORT" "$PW" "$EMAIL" > .env
  echo ">> First admin password: $PW   (saved in $APP/.env)"
else grep -q '^CRM_PORT=' .env && PORT=$(grep '^CRM_PORT=' .env | cut -d= -f2) || echo "CRM_PORT=$PORT" >> .env; fi

echo "== 4. Start the CRM container (other containers are not touched)"
docker compose -p rarevo-crm up -d --build

echo "== 5. Web address + HTTPS"
P80=$(who80 || true)
if [ -z "$P80" ] || [ "$P80" = "nginx" ]; then
  command -v nginx >/dev/null || apt-get install -y nginx
  apt-get install -y certbot python3-certbot-nginx
  cat > /etc/nginx/sites-available/rarevo-crm <<NGX
server {
  listen 80; server_name $DOMAIN;
  client_max_body_size 50m;
  location / { proxy_pass http://127.0.0.1:$PORT; proxy_set_header Host \$host; proxy_set_header X-Forwarded-For \$remote_addr; proxy_set_header X-Forwarded-Proto \$scheme; proxy_read_timeout 120s; }
}
NGX
  ln -sf /etc/nginx/sites-available/rarevo-crm /etc/nginx/sites-enabled/rarevo-crm
  nginx -t && systemctl reload nginx
  certbot --nginx -d "$DOMAIN" -m "$EMAIL" --agree-tos -n --redirect || echo "!! HTTPS not set yet — point $DOMAIN to this server, then run:  certbot --nginx -d $DOMAIN"
else
  echo "!! Port 80 is already used by '$P80' (probably the WhatsApp platform's own web server)."
  echo "   The CRM is running on 127.0.0.1:$PORT. Add this to that web server so $DOMAIN reaches the CRM:"
  echo "     nginx:  server { server_name $DOMAIN; location / { proxy_pass http://host.docker.internal:$PORT; } }"
  echo "     caddy:  $DOMAIN { reverse_proxy host.docker.internal:$PORT }"
  echo "   (or send this output to Claude for the exact lines)"
fi

echo "== 6. Firewall: only adds rules if a firewall is already on (never turns it on, so nothing else gets blocked)"
if command -v ufw >/dev/null && ufw status | grep -q 'Status: active'; then ufw allow 80/tcp; ufw allow 443/tcp; fi

echo "== 7. Daily data backup (14 days) + container usage for the CRM's Server page"
cat > /etc/cron.daily/rarevo-crm-backup <<CRON
#!/bin/sh
mkdir -p $APP/backups && cp $APP/data/db.json $APP/backups/db-\$(date +%F).json && find $APP/backups -name 'db-*.json' -mtime +14 -delete
CRON
chmod +x /etc/cron.daily/rarevo-crm-backup
echo "* * * * * root docker stats --no-stream --format '{{json .}}' > $APP/data/containers.json.tmp 2>/dev/null && mv $APP/data/containers.json.tmp $APP/data/containers.json" > /etc/cron.d/rarevo-crm-containers

echo; docker ps --format '   {{.Names}}  →  {{.Status}}'
echo "Done. CRM: https://$DOMAIN   (test on the server: curl -s localhost:$PORT/api/health)"
