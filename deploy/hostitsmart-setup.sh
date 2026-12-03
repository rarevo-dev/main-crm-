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
if [ ! -d "$APP/.git" ] && [ ! -f "$APP/package.json" ]; then git clone git@github.com:rarevo-dev/main-crm-.git "$APP"; elif [ -d "$APP/.git" ]; then git -C "$APP" pull; fi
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
CADDY=$(docker ps --filter publish=80 --format '{{.Names}} {{.Image}}' | awk '$2 ~ /caddy/ {print $1; exit}')
if [ -n "$CADDY" ]; then
  # The WhatsApp platform's Caddy owns 80/443 → put the CRM on Caddy's Docker network and add one site block.
  NET=$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$CADDY" | awk '{print $1}')
  CF=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/etc/caddy/Caddyfile"}}{{.Source}}{{end}}{{end}}' "$CADDY")
  echo "   Found Caddy container '$CADDY' on network '$NET' (Caddyfile: ${CF:-not found})"
  cat > docker-compose.override.yml <<YML
services:
  crm:
    networks: [default, edge]
networks:
  edge:
    external: true
    name: $NET
YML
  docker compose -p rarevo-crm up -d
  if [ -n "$CF" ] && [ -f "$CF" ]; then
    if grep -q "^$DOMAIN" "$CF"; then echo "   $DOMAIN is already in the Caddyfile"; else
      BK="$CF.bak-$(date +%F-%H%M%S)"; cp "$CF" "$BK"
      printf '\n%s {\n\tencode gzip\n\treverse_proxy rarevo-crm:4000\n}\n' "$DOMAIN" >> "$CF"
      if docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
        docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile && echo "   Caddy reloaded — HTTPS for $DOMAIN is created automatically"
      else cp "$BK" "$CF"; echo "!! Caddy did not accept the change — Caddyfile restored, WhatsApp untouched. Send this output to Claude."; fi
    fi
  else echo "!! Caddyfile not found — add this to the WhatsApp Caddyfile and reload Caddy:  $DOMAIN { reverse_proxy rarevo-crm:4000 }"; fi
elif [ -z "$P80" ] || [ "$P80" = "nginx" ]; then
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
  echo "!! Port 80 is used by '$P80'. The CRM runs on 127.0.0.1:$PORT — send this output to Claude for the exact lines."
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

echo "== 8. Auto-update from GitHub every 2 minutes"
echo "*/2 * * * * root bash $APP/deploy/auto-update.sh" > /etc/cron.d/rarevo-crm-autoupdate

echo; docker ps --format '   {{.Names}}  →  {{.Status}}'
echo "Done. CRM: https://$DOMAIN   (test on the server: curl -s localhost:$PORT/api/health)"
