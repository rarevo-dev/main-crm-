#!/usr/bin/env bash
# Runs every 2 minutes (cron). If GitHub has new commits, pull them and rebuild only the CRM container.
# Data (data/), passwords (.env) and other projects are never touched.
cd /opt/rarevo-crm || exit 0
exec 9>/tmp/rarevo-crm-update.lock; flock -n 9 || exit 0           # never two updates at once
git fetch -q origin 2>/dev/null || exit 0
BR=$(git rev-parse --abbrev-ref HEAD); [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$BR")" ] && exit 0
echo "$(date '+%F %T') new version found — updating" >> /opt/rarevo-crm/backups/auto-update.log
cp data/db.json "backups/db-before-update-$(date +%F-%H%M).json" 2>/dev/null
git reset -q --hard "origin/$BR" && mkdir -p data backups && chown -R 1000:1000 data && chown 1000:1000 backups && docker compose -p rarevo-crm up -d --build >> /opt/rarevo-crm/backups/auto-update.log 2>&1
PORT=$(grep '^CRM_PORT=' .env | cut -d= -f2); sleep 5; echo "$(date '+%F %T') now running: $(curl -s localhost:${PORT:-4000}/api/health)" >> /opt/rarevo-crm/backups/auto-update.log
find backups -name 'db-before-update-*' -mtime +7 -delete
