#!/usr/bin/env bash
# Puts Scout's memory (boat/memory_server.py) on a Boat computer and prints how to point the server at it.
# Needs BOAT_API_KEY (a boat_... key) in the environment or in .env.local. Never commit the key.
# Usage: scripts/boat-deploy.sh            (private URL with a token, kept in .env.local)
#        PUBLIC=1 scripts/boat-deploy.sh   (public URL, if the token URL gives trouble)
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
[ -n "$ID" ] || { echo "create failed: $CREATED"; exit 1; }
echo "    sandbox $ID"

echo "2/4 starting the server (keeps running after this script ends)..."
STARTED=$(call POST "/sandboxes/$ID/commands" '{"command":"python3 /home/user/memory_server.py 8000","detached":true}')
echo "$STARTED" | jq -e '.success // .ok' >/dev/null || { echo "start failed: $STARTED"; exit 1; }

echo "3/4 getting its URL..."
PUBLIC_JSON=$([ "${PUBLIC:-0}" = 1 ] && echo true || echo false)
HOSTED=$(call POST "/sandboxes/$ID/host" "{\"port\":8000,\"public\":$PUBLIC_JSON}")
URL=$(echo "$HOSTED" | jq -r '.url // empty')
[ -n "$URL" ] || { echo "host failed: $HOSTED"; exit 1; }

echo "4/4 checking it answers..."
SEP=$([[ "$URL" == *\?* ]] && echo '&' || echo '?')
BASE=${URL%%\?*}; QUERY=$([[ "$URL" == *\?* ]] && echo "?${URL#*\?}" || echo "")
for i in 1 2 3 4 5 6; do
  HEALTH=$(curl -sS -m 10 "${BASE%/}/health$QUERY" || true)
  echo "$HEALTH" | jq -e '.ok' >/dev/null 2>&1 && break
  sleep 3
done
echo "    health: $HEALTH"
echo "$HEALTH" | jq -e '.ok' >/dev/null 2>&1 || { echo "the server did not answer; sandbox $ID is still there"; exit 1; }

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
