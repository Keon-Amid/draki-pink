# Contract

The humans write this together in hour 0. Agents read it and code to it. Any change to an interface updates this file in the same push, then runs `agentchat contract "<what changed>"`. Keep it short: every agent reads it. SPEC.md is the full product spec.

## What we're building

Blush is a social secretary in your iMessage: it remembers everyone you talk to and what's going on in their lives, and helps you say the right thing to each of them, in your own voice, starting with the hardest texts of all: the ones to someone you like. Open it inside iMessage like stickers, say what you want to get across, and it gives three ways to say it: each a named approach (Callback, Playful tease, …), worded in your style, built on what Blush remembers about that person. The one you tap drops into the message box. Help fades as you get better.

## The demo (3 minutes)

1. People screen: Blush remembers Maya (back from Japan, loved Kyoto, dog named Miso).
2. In iMessage with Maya, open Blush from the app drawer. Hold to talk: "I want to say something about her trip, maybe ask her out."
3. Three cards: Callback about Kyoto, Statement, Ask out with a real ramen spot. Tap one: it lands in the message box. Send.
4. Blush asks *Remember?* about something new. Yes.
5. Stats and level; close on never logged (TrustedRouter) and the eval number against plain GPT.

## Owners

An owner is responsible for an area: they can explain it, they review edits to it, and they answer judges' questions about it. Anyone can edit anywhere. Small edits in someone else's area get an `agentchat touched <owner> "..."`.

| Path | Owner | What it does |
|---|---|---|
| `src/app/` | keon | Every app screen except `api/`: style picker, People, Person, Compose, Stats |
| `src/components/` | keon | Pink UI pieces: reply card, approach chip, fact chip, hold-to-talk button |
| `src/theme/` | keon | Colors, type, spacing: fully pink (the extension uses the same colors) |
| `src/lib/` | edan | What screens call: `blush.ts` (mocks first, then real), recording, clipboard, image picker, device id |
| `src/app/api/` | edan | HTTP API and the memory store; keys stay on the server; every model call through TrustedRouter |
| `src/engine/` | edan | Approaches playbook, style wording, prompts, fact extraction, scoring |
| `targets/` | edan | The native Messages extension (SwiftUI) |
| `app.json` | edan | Permissions (mic, photos), config plugins, dev build, signing |
| `demo/` | keon | Demo script, sample people and screenshots, pitch |

Use the same names as everyone's `AGENTCHAT_NAME`.

## Interfaces

Each heading is a versioned fact, `<fact.id>@<version>`. Changing a fact's shape or meaning bumps its version in the same push, then `agentchat contract "suggest.replies@2: <the change>"`. Commits say which facts they rely on (`Assumes:`); the commit gate holds a commit with no `Assumes:` line or an old version in it.

App interfaces are TypeScript: types in `src/lib/types.ts`, functions in `src/lib/blush.ts`. Screens import only from `src/lib/`. Edan ships every function as a mock returning the samples below first, so screens build from minute one.

### approaches.ids@1: lib → app

- **Call:** `MethodId` and `METHODS: Record<MethodId, { name: string; blurb: string }>` from `src/lib/types.ts`
- **Output:** `"callback" | "tease" | "statement" | "compliment" | "share_pass" | "ask_out"`
- **Check:** `npx tsc --noEmit`

### style.profile@1: lib → app

- **Call:** `getStyle(): Promise<Style | null>` (null until first launch is done); `setStyle(style: Style): Promise<void>`
- **Output:** `Style = { traits: StyleTrait[] }`, two traits; `StyleTrait = "funny" | "chill" | "sweet" | "bold" | "witty" | "thoughtful"`
- **Check:** `npx tsc --noEmit`

### people.memory@1: lib → app

- **Call:** `listPeople(): Promise<Person[]>`; `getPerson(id): Promise<Person>`; `addPerson(name): Promise<Person>`; `extractFacts(personId, input: { text?: string; audioUri?: string; screenshotUri?: string }): Promise<Fact[]>` (proposed, not saved); `saveFacts(personId, facts: Fact[]): Promise<Person>`; `forgetFact(personId, factId): Promise<Person>`
- **Output:** `Person = { id: string; name: string; facts: Fact[]; landed: Partial<Record<MethodId, number>> }`; `Fact = { id: string; text: string; source: "voice" | "text" | "screenshot" | "suggest" }`
- **Check:** `npx tsc --noEmit`

```json
{ "id": "p1", "name": "Maya", "landed": { "callback": 2 },
  "facts": [ { "id": "f1", "text": "Just got back from Japan; loved Kyoto", "source": "voice" },
             { "id": "f2", "text": "Has a dog named Miso", "source": "screenshot" } ] }
```

### suggest.replies@1: lib → app

- **Call:** `suggest(input: { personId?: string; intent?: string; audioUri?: string; screenshotUri?: string }): Promise<Suggestion>` (at least one of intent, audio, screenshot; audio is transcribed first)
- **Output:** `Suggestion = { heard?: string; replies: Reply[]; newFacts: Fact[]; level: number }`; `Reply = { id: string; method: MethodId; reply: string; why: string }`, exactly 3, three different methods, at most 2 lines each; `heard` is the transcript; `newFacts` are proposed, not saved; `level` (1-5) tells the screen how much to show (SPEC.md, Training wheels)
- **Check:** `npx tsc --noEmit`

```json
{ "heard": "I want to say something about her trip, maybe ask her out", "level": 1, "newFacts": [],
  "replies": [
    { "id": "r1", "method": "callback", "reply": "ok but did kyoto live up to the hype or are you just saying that", "why": "Picks up the Kyoto detail Blush remembers and gives her an easy, fun thing to answer." },
    { "id": "r2", "method": "statement", "reply": "japan is top of my list, I've been saving kyoto for the right trip", "why": "Shares something about you instead of interviewing her." },
    { "id": "r3", "method": "ask_out", "reply": "you have to tell me the whole trip. ramen at Marufuku thursday?", "why": "Concrete plan, easy to say yes or no to." }
  ] }
```

### reply.own@1: lib → app

- **Call:** `scoreOwn(input: { personId?: string; myReply: string }): Promise<OwnScore>`
- **Output:** `OwnScore = { method: MethodId | null; tip: string; good: boolean }` (method null when the reply fits none)
- **Check:** `npx tsc --noEmit`

### stats.local@1: lib → app

- **Call:** `useReply(reply: Reply, personId?: string): Promise<void>` (copies it to the clipboard in the app; records it as pending); `pending(): Promise<Reply[]>`; `logOutcome(replyId, outcome: "good" | "dry" | "none"): Promise<void>`; `getStats(): Promise<Stats>`
- **Output:** `Stats = { level: number; streakDays: number; written: number; used: number; byMethod: Partial<Record<MethodId, { used: number; landed: number }>> }` (level 1-5; landed counts "good")
- **Check:** `npx tsc --noEmit`

### api.http@1: api → lib, extension

- **Call:** JSON over HTTP, header `X-Blush-Device: <device id>`. `POST /api/suggest` (body: the `suggest` input, with audio and screenshot as base64), `GET /api/people`, `POST /api/people`, `POST /api/people/:id/extract`, `POST /api/people/:id/facts`, `DELETE /api/people/:id/facts/:factId`, `POST /api/score`, `POST /api/outcome`, `GET /api/stats`, `GET|PUT /api/style`
- **Output:** the same JSON shapes as the lib types above
- **Check:** `npx tsc --noEmit`

## Check

`./check` must pass on `main` at all times. It runs:

- `agentchat facts --check` (each interface's `Check:` line)
- `npx tsc --noEmit` and `npx expo lint`

## Git

Everyone pushes to `main` with `/ship`: check, explain-back, human OK, rebase, check, push. No long-lived branches.

## Out of scope

- Reading messages: iOS doesn't allow it; context comes from voice, text, a screenshot and memory.
- Sending for the user: they always tap send.
- Practice or role-play modes.
- Accounts and sync between devices; Android.
