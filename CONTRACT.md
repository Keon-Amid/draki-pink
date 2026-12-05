# Contract

The humans write this together in hour 0. Agents read it and code to it. Any change to an interface updates this file in the same push, then runs `agentchat contract "<what changed>"`. Keep it short: every agent reads it.

## What we're building

Blush is a pink coach for people who freeze when they talk to someone they like. Practice a date out loud with a realistic AI persona and get a debrief on what you did well, or get three replies for a real chat, each built on a named method (Callback, Playful tease, …) with one line on why it works. Unlike the rizz apps, Blush teaches the methods and fades its help as you improve: a flight simulator for asking someone out, not a ghostwriter.

## The demo (3 minutes)

1. Open Blush (all pink). Pick a scenario: "Ask her out." Meet Maya (face, interests, a mood).
2. Practice date: hold to talk, Maya answers out loud. She isn't a pushover.
3. Debrief: "You used Callback twice; you asked five questions in a row, share something instead." Training-wheels level goes up.
4. Real chat: tap the mic, "she just got back from Japan, I want to say something about it." Three method-tagged replies; tap one to copy.
5. Stats, and the close: every model call goes through TrustedRouter, which keeps no prompt logs. "Practice with Blush, remember it with Draki."

## Owners

An owner is responsible for an area: they can explain it, they review edits to it, and they answer judges' questions about it. Anyone can edit anywhere. Small edits in someone else's area get an `agentchat touched <owner> "..."`.

| Path | Owner | What it does |
|---|---|---|
| `src/app/` | keon | Every screen except `api/`: home, scenarios, practice, debrief, replies, stats |
| `src/components/` | keon | Pink UI pieces: reply card, chat bubble, hold-to-talk button, persona card |
| `src/theme/` | keon | Colors, type, spacing: fully pink |
| `src/lib/` | edan | What screens call: `blush.ts` (mocks first, then real), recording, playback, clipboard, image picker, local stats |
| `src/app/api/` | edan | Server routes; keys stay on the server, every model call through TrustedRouter |
| `src/engine/` | edan | Methods playbook, scenarios and personas, prompts, scoring |
| `app.json` | edan | Permissions (mic, photos), dev build, signing, getting it on the phone |
| `demo/` | keon | Demo script, sample chats and screenshots, pitch |

Use the same names as everyone's `AGENTCHAT_NAME`.

## Interfaces

Each heading is a versioned fact, `<fact.id>@<version>`. Changing a fact's shape or meaning bumps its version in the same push, then `agentchat contract "suggest.replies@2: <the change>"`. Commits say which facts they rely on (`Assumes:`). The commit gate holds a commit with no `Assumes:` line or an old version in it.

All of them are TypeScript in `src/lib/`: types in `src/lib/types.ts`, functions in `src/lib/blush.ts`. Screens import only from `src/lib/`, never from `src/engine/` or `api/`. Edan ships every function as a mock returning the samples below first, so screens build from minute one.

### methods.ids@1: lib → app

- **Call:** `MethodId` and `METHODS: Record<MethodId, { name: string; blurb: string }>` from `src/lib/types.ts`
- **Output:** `"callback" | "tease" | "statement" | "compliment" | "share_pass" | "ask_out"`
- **Check:** `npx tsc --noEmit`

### suggest.replies@1: lib → app

- **Call:** `suggest(input: { intent?: string; context?: string; screenshotUri?: string; audioUri?: string }): Promise<Reply[]>` (at least one field; audio is transcribed first)
- **Output:** `Reply = { method: MethodId; reply: string; why: string }`, exactly 3, each a different method, at most 2 lines each
- **Check:** `npx tsc --noEmit`

```json
[
  { "method": "callback", "reply": "wait you went to japan and didn't bring me back a single onigiri??", "why": "Picks up the detail she gave you and turns it into a playful bit." },
  { "method": "statement", "reply": "Japan is top of my list, I've been saving Kyoto for the right trip", "why": "Shares something about you instead of interviewing her." },
  { "method": "ask_out", "reply": "ok you have to tell me the whole trip. ramen thursday?", "why": "Concrete plan, easy to say yes or no to." }
]
```

### practice.session@1: lib → app

- **Call:** `scenarios(): Scenario[]`; `startPractice(scenarioId): Promise<Session>`; `practiceTurn(sessionId, { text?: string; audioUri?: string }): Promise<Turn>`; `debrief(sessionId): Promise<Debrief>`
- **Output:**
  - `Scenario = { id: string; title: string; blurb: string; level: 1 | 2 | 3 }`
  - `Persona = { name: string; age: number; avatarUrl: string; interests: string[]; mood: string }`
  - `Session = { id: string; persona: Persona; opener: Turn }`
  - `Turn = { you?: string; them: string; themAudioUri?: string; ended?: boolean }` (`you` is what Blush heard; `ended` when the persona closes the chat)
  - `Debrief = { score: number; methods: { method: MethodId; count: number }[]; good: string; tryNext: string; level: number }` (score 0-100, level is the new training-wheels level 1-5)
- **Check:** `npx tsc --noEmit`

```json
{ "score": 72, "methods": [{ "method": "callback", "count": 2 }, { "method": "statement", "count": 1 }],
  "good": "Your Japan callback landed; she opened up after it.", "tryNext": "You asked five questions in a row. Share something about yourself instead.", "level": 2 }
```

### stats.local@1: lib → app

- **Call:** `getStats(): Promise<Stats>`; `copyReply(reply: Reply): Promise<void>` (copies to the clipboard and records the method used)
- **Output:** `Stats = { practices: number; level: number; streakDays: number; methodCounts: Partial<Record<MethodId, number>>; repliesCopied: number }`
- **Check:** `npx tsc --noEmit`

## Check

`./check` must pass on `main` at all times. It runs:

- `agentchat facts --check` (each interface's `Check:` line)
- `npx tsc --noEmit` and `npx expo lint`

## Git

Everyone pushes to `main` with `/ship`: check, explain-back, human OK, rebase, check, push. No long-lived branches.

## Out of scope

- An iMessage extension or keyboard: iOS doesn't let either read the conversation, so input is voice, text or a screenshot.
- Live (WebRTC) voice: practice is hold-to-talk; switch only if there's time.
- Accounts and sync: stats live on the device.
- Auto-sending anything: the user always copies and sends.
