#!/usr/bin/env bash
# Puts Scout's memory (boat/memory_server.py) on a Boat computer and prints how to point the server at it.
# Needs BOAT_API_KEY (a boat_... key) in the environment or in .env.local. Never commit the key.
# Usage: scripts/boat-deploy.sh   (the address, with its key, goes into .env.local as BOAT_MEMORY_URL)
set -euo pipefail
cd "$(dirname "$0")/.."
API=https://boat.dev/api/v1
if [ -z "${BOAT_API_KEY:-}" ] && [ -f .env.local ]; then
  BOAT_API_KEY=$(grep -E '^BOAT_API_KEY=' .env.local | tail -1 | cut -d= -f2- || true)
fi
[ -n "${BOAT_API_KEY:-}" ] || { echo "No BOAT_API_KEY. Add BOAT_API_KEY=boat_... to .env.local"; exit 1; }
call() { curl -sS -X "$1" "$API$2" -H "Authorization: Bearer $BOAT_API_KEY" -H "Content-Type: application/json" ${3:+-d "$3"}; }

echo "1/4 creating a Boat sandbox with the memory server on it..."
# ttl 2 hours: the trial's maximum. A paid plan can raise it (PATCH /sandboxes/{id} {"ttlSeconds": null}).
BODY=$(jq -n --rawfile code boat/memory_server.py \
  '{type:"small", name:"scout-memory", ttlSeconds:7200, files:[{path:"/home/user/memory_server.py", content:$code, encoding:"utf8"}]}')
CREATED=$(call POST /sandboxes "$BODY")
ID=$(echo "$CREATED" | jq -r '.sandbox.id // empty')
[ -n "$ID" ] || { echo "create failed: $(echo "$CREATED" | jq -r '.message // .' | head -c 300)"; exit 1; }
echo "    sandbox $ID"

echo "2/4 starting the server (keeps running after this script ends)..."
# The sandbox gets a public address, so the server only answers calls that carry this key. Our own server adds it:
# it's part of BOAT_MEMORY_URL. (Boat's private ?_token= addresses redirect and set a cookie, which a server can't follow.)
MEMORY_KEY=$(openssl rand -hex 16)
STARTED=$(call POST "/sandboxes/$ID/commands" "$(jq -n --arg k "$MEMORY_KEY" '{command:"python3 /home/user/memory_server.py 8000", detached:true, env:{SCOUT_MEMORY_KEY:$k}}')")
echo "$STARTED" | jq -e '.success // .ok' >/dev/null || { echo "start failed: $STARTED"; exit 1; }

echo "3/4 getting its address..."
HOSTED=$(call POST "/sandboxes/$ID/host" '{"port":8000,"public":true}')
BASE=$(echo "$HOSTED" | jq -r '.url // empty')
[ -n "$BASE" ] || { echo "host failed: $(echo "$HOSTED" | head -c 300)"; exit 1; }
BASE=${BASE%/}
URL="$BASE/?k=$MEMORY_KEY"

echo "4/4 checking it answers, saves and recalls..."
for i in 1 2 3 4 5 6; do
  HEALTH=$(curl -sS -m 10 "$BASE/health" || true)
  echo "$HEALTH" | jq -e '.ok' >/dev/null 2>&1 && break
  sleep 3
done
echo "$HEALTH" | jq -e '.ok' >/dev/null 2>&1 || { echo "the server did not answer; sandbox $ID is still there"; exit 1; }
curl -sS -m 10 -X POST "$BASE/seen?k=$MEMORY_KEY" -d '{"device":"selftest","target":"keys","label":"deploy self-test"}' | jq -e '.ok' >/dev/null \
  || { echo "saving failed; sandbox $ID is still there"; exit 1; }
curl -sS -m 10 "$BASE/where?k=$MEMORY_KEY&device=selftest&q=keys" | jq -e '.found' >/dev/null \
  || { echo "recall failed; sandbox $ID is still there"; exit 1; }
echo "    saved and recalled a test sighting"

touch .env.local
grep -vE '^(BOAT_MEMORY_URL|EXPO_PUBLIC_MEMORY_URL|BOAT_SANDBOX_ID)=' .env.local > .env.local.tmp || true
{ cat .env.local.tmp; echo "BOAT_MEMORY_URL=$URL"; echo "BOAT_SANDBOX_ID=$ID"; } > .env.local
rm -f .env.local.tmp
echo
echo "Done. Scout's memory is live on Boat (sandbox $ID)."
echo "BOAT_MEMORY_URL is in .env.local (the local server uses it after a restart)."
echo "To turn it on for the real app: give that URL to whoever deploys the server (Edan). They set BOAT_MEMORY_URL"
echo "in the server's environment and redeploy."
echo "No new app build is needed: the app already asks /api/memory."
