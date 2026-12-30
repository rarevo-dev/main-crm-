#!/bin/bash
# Full test run on throw-away data:  bash tests/run.sh
# Needs Node 22+. UI test needs Playwright + Chrome (set PLAYWRIGHT=/path/to/playwright CHROME=/path/to/chrome if not installed normally).
set -e
cd "$(dirname "$0")/.."
rm -rf test-data && mkdir -p test-data
node tests/seed.js test-data/api 2000 > /dev/null
DATA_DIR=test-data/api PORT=4111 SYNC_MINUTES=0 node server/server.js > test-data/api.log 2>&1 & S1=$!
sleep 1; node tests/api.test.js http://localhost:4111 || { kill $S1; exit 1; }; kill $S1
node tests/seed.js test-data/v8 300 > /dev/null
DATA_DIR=test-data/v8 PORT=4112 SYNC_MINUTES=0 node server/server.js > test-data/v8.log 2>&1 & S3=$!
sleep 1; node tests/v8.test.js http://localhost:4112 || { kill $S3; exit 1; }; kill $S3
node tests/sources.test.js
node tests/gsheet-delete.test.js
node tests/push.test.js
node tests/perms.test.js
node tests/switches.test.js
node tests/server.test.js
node tests/sheetaccess.test.js
node tests/gsauto.test.js
node tests/master.test.js
node tests/waad.test.js
node tests/ownleads.test.js
node tests/report.test.js
node tests/history.test.js
node tests/keep.test.js
node tests/repeat.test.js
node tests/masteraccess.test.js
node tests/presence.test.js
node tests/sync.test.js
if node -e "require(process.env.PLAYWRIGHT || 'playwright')" 2>/dev/null; then
  node tests/seed.js test-data/ui 3000 > /dev/null
  DATA_DIR=test-data/ui PORT=4110 SYNC_MINUTES=0 node server/server.js > test-data/ui.log 2>&1 & S2=$!
  sleep 1; BASE=http://localhost:4110 DATA=test-data/ui node tests/ui.test.js || { kill $S2; exit 1; }; kill $S2
  node tests/seed.js test-data/ui2 300 > /dev/null
  DATA_DIR=test-data/ui2 PORT=4113 SYNC_MINUTES=0 node server/server.js > test-data/ui2.log 2>&1 & S4=$!
  sleep 1; BASE=http://localhost:4113 DATA=test-data/ui2 node tests/sources.ui.test.js || { kill $S4; exit 1; }; kill $S4
  node tests/seed.js test-data/ui3 300 > /dev/null
  DATA_DIR=test-data/ui3 PORT=4115 SYNC_MINUTES=0 node server/server.js > test-data/ui3.log 2>&1 & S6=$!
  sleep 1; BASE=http://localhost:4115 DATA=test-data/ui3 node tests/master.ui.test.js || { kill $S6; exit 1; }; kill $S6
  node tests/seed.js test-data/ui4 300 > /dev/null
  DATA_DIR=test-data/ui4 PORT=4116 SYNC_MINUTES=0 node server/server.js > test-data/ui4.log 2>&1 & S7=$!
  sleep 1; BASE=http://localhost:4116 DATA=test-data/ui4 node tests/select.ui.test.js || { kill $S7; exit 1; }; kill $S7
  node tests/seed.js test-data/ui5 60 > /dev/null
  DATA_DIR=test-data/ui5 PORT=4118 SYNC_MINUTES=0 node server/server.js > test-data/ui5.log 2>&1 & S8=$!
  sleep 1; BASE=http://localhost:4118 DATA=test-data/ui5 node tests/switches.ui.test.js || { kill $S8; exit 1; }; kill $S8
  node tests/seed.js test-data/ui6 60 > /dev/null
  DATA_DIR=test-data/ui6 PORT=4119 SYNC_MINUTES=0 node server/server.js > test-data/ui6.log 2>&1 & S9=$!
  sleep 1; BASE=http://localhost:4119 DATA=test-data/ui6 node tests/copy.ui.test.js || { kill $S9; exit 1; }; kill $S9
  node tests/seed.js test-data/ui7 60 > /dev/null
  DATA_DIR=test-data/ui7 PORT=4120 SYNC_MINUTES=0 node server/server.js > test-data/ui7.log 2>&1 & S10=$!
  sleep 1; BASE=http://localhost:4120 DATA=test-data/ui7 node tests/landing.ui.test.js || { kill $S10; exit 1; }; kill $S10
  if [ -n "$CRAWL" ]; then node tests/seed.js test-data/crawl 300 > /dev/null
    DATA_DIR=test-data/crawl PORT=4114 SYNC_MINUTES=0 node server/server.js > test-data/crawl.log 2>&1 & S5=$!
    sleep 1; BASE=http://localhost:4114 node tests/buttons.crawl.js || { kill $S5; exit 1; }; kill $S5; fi
else echo "(skipping UI test: Playwright not installed)"; fi
rm -rf test-data
