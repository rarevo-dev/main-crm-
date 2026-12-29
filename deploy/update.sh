#!/usr/bin/env bash
# Pull the newest CRM code and restart only the CRM container — data and other projects are kept.
set -e; cd /opt/rarevo-crm && git pull && mkdir -p data backups && chown -R 1000:1000 data && chown 1000:1000 backups && docker compose -p rarevo-crm up -d --build && sleep 3
PORT=$(grep '^CRM_PORT=' .env | cut -d= -f2); curl -s "localhost:${PORT:-4000}/api/health"; echo
