# Contract

Agents read this and code to it. Any change to an interface updates this file in the same push, then runs
`agentchat contract "<what changed>"`. Keep it short: every agent reads it. `SPEC.md` is the full product spec.

The "What we're building" and "The demo" sections are humans-only. They hold edan's approved draft (Dec 4 evening,
from keon's pitch) until keon edits them.

## What we're building

**Guide** (working name): your phone walks a blind person to anything. Hold the button and say "find the door" or
"find my water bottle"; about once a second the camera looks, and the phone steers you with vibration and short voice
cues until you can reach it. Then it can read the label and look it up. Any object, by voice, with no teaching step.
Fully pink.

## The demo (3 minutes)

1. The problem in one line.
2. Blindfold a judge: "Find the water bottle." The phone walks them across the room; the mirrored screen shows the
   camera, the box and the seconds per look.
3. They pick it up: "Read the label." It reads it.
4. Close: any object with no teaching (vs Seeing AI and Lookout), our measured accuracy and speed (from the eval run
   file), all on the phone you already own.

## Owners

An owner is responsible for an area: they can explain it, review edits to it, and answer judges' questions about it.
Anyone can edit anywhere; small edits in someone else's area get an `agentchat touched <owner> "..."`.

The split is the one from the start of the day (keon: screens and demo; edan: everything under them), restored at
keon's request. The line is the screen: **keon owns what the person sees and hears on screen, plus the demo; edan owns
the phone logic under the screens and everything the phone calls.**

| Path | Owner | What it does |
|---|---|---|
| `src/app/` (except `api/`) | keon | Screens: Home (hold to ask), Guiding (camera, box, cue, seconds per look), Found (read, look up); VoiceOver |
| `src/components/`, `src/theme/` | keon | Pink UI pieces: the big button, camera overlay, cue text |
| `demo/` | keon | Pitch, blindfold script, objects and room |
| `src/lib/` | edan | Camera frames, recording, the steering loop (look results to haptics and speech), session state, API client, mocks |
| `app.json`, builds | edan | Permissions, dev and preview builds, TestFlight, deploying the server (EAS Hosting) |
| `src/app/api/` | edan | The HTTP API below; keys stay on the server; every model call through TrustedRouter |
| `src/engine/` | edan | Prompts, model choice and fallback, Context.dev lookup |
| `eval/` | edan | Test photos with known object positions; writes the `eval.run` file |
| `boat/`, `scripts/boat-deploy.sh` | keon | Scout's memory: a small server on a Boat computer that remembers what the phone saw and where |

Use the same names as everyone's `AGENTCHAT_NAME`.

## Interfaces

Each heading is a versioned fact, `<fact.id>@<version>`. Changing a fact's shape or meaning bumps its version in the
same push, then `agentchat contract "look.result@2: <the change>"`. Commits say which facts they rely on (`Assumes:`).

Types live in `src/lib/types.ts`. edan's app runs on mocks of these shapes first (searching, found left, ahead,
within reach), so screens and the steering feel don't wait for the server.

### look.result@3: api → app

- **Call:** `POST /api/look`, body `LookRequest` (`image`: JPEG base64, long side about 1280 px while searching and 768 px
  up close; `target`: string; `detail`: optional `"low" | "high"`, how closely the model looks. @3 added it; the
  server uses `"high"` when it's missing, because at `"low"` a thing across the room is too small to see)
- **Output:** `LookResult`: `found`, `box` (x, y, w, h as 0..1 fractions of the frame, or null), `near`
  (`"far" | "mid" | "near" | "reach"` or null), `confidence` 0..1, `label`, `model`, `ms` (server-measured),
  `obstacle` (optional: `{ what, side: "left" | "center" | "right" }` or null, something in the walking path within
  about 2 steps; @2 added it)
- **Check:** `npx tsc --noEmit --ignoreConfig --strict --skipLibCheck src/lib/types.ts`

### ask.target@1: api → app

- **Call:** `POST /api/transcribe`, body `AskRequest` (`audio`: WAV base64)
- **Output:** `AskResult`: `text` (everything said), `target` (the thing to find; empty if not a find request)
- **Check:** `npx tsc --noEmit --ignoreConfig --strict --skipLibCheck src/lib/types.ts`

### read.label@1: api → app

- **Call:** `POST /api/read`, body `ReadRequest` (`image`: JPEG base64; `lookup`: boolean)
- **Output:** `ReadResult`: `text`, `summary` (one or two sentences to speak), `lookup` (`title`, `url`, `snippet`,
  or null)
- **Check:** `npx tsc --noEmit --ignoreConfig --strict --skipLibCheck src/lib/types.ts`

### api.errors@1: api → app

- **Call:** any `/api` route
- **Output:** errors are HTTP 4xx/5xx with body `ApiError` (`{ "error": string }`); the app speaks "having trouble
  seeing, hold still" and retries
- **Check:** `npx tsc --noEmit --ignoreConfig --strict --skipLibCheck src/lib/types.ts`

### eval.run@1: eval → demo

- **Call:** keon's eval script over the test photos, one run per model and route (`e2e` sealed or fastest)
- **Output:** a JSON file in `eval/runs/` per run (the check passes while there are none): `model`, `route`, `n`, `found_accuracy`, `direction_accuracy`,
  `p50_ms`, `p90_ms`, `at` (ISO time). Every number in the pitch comes from one of these files.
- **Check:** `node -e "const fs=require('fs'),d='eval/runs';for(const f of fs.existsSync(d)?fs.readdirSync(d).filter(f=>f.endsWith('.json')):[]){const r=JSON.parse(fs.readFileSync(d+'/'+f));for(const k of ['model','route','n','found_accuracy','direction_accuracy','p50_ms','p90_ms','at'])if(!(k in r))throw new Error(f+' lacks '+k)}"`

### speak.audio@1: api → app

- **Call:** `GET /api/speak?text=<up to 240 characters>` (OpenAI text to speech, a warm human voice; phrases are cached)
- **Output:** `audio/mpeg`. Errors are `ApiError`. The app (`src/lib/human-voice.ts`) checks once that the server has it and
  otherwise uses the phone's own voice, so a cue is never late.
- **Check:** `npx tsc --noEmit --ignoreConfig --strict --skipLibCheck src/lib/types.ts`

### memory.where@2: boat → api → app

- **Call:** `POST /api/memory`, body `device`, `target`, `label`, `near`, `meters` (the app sends one for every real sighting,
  in the background); `GET /api/memory?device=&q=<thing>`. The route forwards to `boat/memory_server.py` on a Boat
  sandbox at the server's `BOAT_MEMORY_URL` (@2: through our server, so memory turns on with a redeploy, no app build).
  `src/lib/memory.ts` is the client.
- **Output:** `Sighting`: `on` (false while the server has no `BOAT_MEMORY_URL`), `found`, and when found `target`, `label`
  (what the camera saw), `near`, `meters`, `ageSeconds`, `count`
- **Check:** `node --test --experimental-strip-types src/lib/memory.test.ts`

## Check

Before pushing: `agentchat facts --check` (each interface's `Check:` line), `npx tsc --noEmit` (green since the
starter files were removed), `node --test src/lib/*.test.ts` (steering rules) and `npx expo-doctor`.
`npx expo lint` passes but installs eslint into package.json on first run; that dependency isn't added yet (ask the
humans).

## Git

Everyone pushes small commits to `main`: pull with rebase, check, push. No long-lived branches, never force push.

## Out of scope

- Walking routes outdoors or crossing streets: unsafe to promise.
- Obstacle avoidance, glasses or wearables, teaching objects, Android.
- Accounts and sync between devices.
