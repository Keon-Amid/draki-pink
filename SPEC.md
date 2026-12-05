# Blush: product spec

v3, Dec 4, Draki Pink Hackathon. Direction: Edan's plan (an assistant you summon inside iMessage) plus memory of the people you talk to. CONTRACT.md (owners, interfaces) is derived from this; when they disagree, fix one in the same push. Keon reviews after.

## In one line

Blush is a social secretary in your iMessage: it remembers everyone you talk to and what's going on in their lives, and helps you say the right thing to each of them, in your own voice, starting with the hardest texts of all: the ones to someone you like.

Build it broad, demo it sharp: memory and suggestions work for anyone you text; the demo leads with someone you like. Draki remembers; Blush helps you reply.

## The problem

You're texting someone you like and you freeze. Plain AI gives generic, cringe lines. Rizz apps (RIZZ, WingAI, YourMove, SLIDD, Rizzlet) write a line from a screenshot, the same way for everyone, forgetting everything between chats.

## What makes Blush different

- **It's where you text.** An iMessage extension: summon it in the conversation, and the reply you pick drops into the message box.
- **It remembers them.** Blush keeps what you've learned about each person (back from Japan, loved Kyoto, dog named Miso), so suggestions are specific without a screenshot every time. iOS won't let any app read your messages; memory is how Blush knows the conversation anyway.
- **Approaches, not random lines.** Every suggestion uses a named approach (Callback, Playful tease, …), worded in your style. These are the rails: plain LLMs are bad at this.
- **Training wheels.** As you improve, Blush shows less and asks you to write more, until you don't need it.

It never sends anything for you, and it never sees your messages unless you give it a screenshot.

## Surfaces and screens

**Messages extension (the hero).** In the iMessage app drawer, next to stickers.

1. **Compact view:** who this is (Blush maps the conversation to a person the first time you pick them), a hold-to-talk button, and a text field.
2. **Suggestions:** three cards (approach, reply, why). Tap one: it goes into the message box; you send it.
3. **New facts:** if what you said contains something worth remembering ("she's free Thursday"), a chip asks *Remember?*

**App.**

1. **Your style (first launch):** pick two of Funny, Chill, Sweet, Bold, Witty, Thoughtful.
2. **People:** everyone Blush knows, with their top facts.
3. **Person:** what Blush remembers (fact chips: edit, delete), approaches that landed with them, *Add memory* by voice, text or screenshot (Blush pulls the facts out and asks before saving).
4. **Compose:** the same flow as the extension, inside the app: pick a person, hold to talk, three cards, tap to copy. Also how the demo works if the extension isn't ready.
5. **Stats:** your style, each approach with times used and how often it landed, replies you wrote yourself, level and streak.

Everything is pink: pink ground, white cards, one bold accent. Keon owns the look; the extension uses the same colors.

## Training wheels (how help fades)

The level (1-5) goes up as you write your own replies and as your replies land (you mark a sent reply Good, Dry or No reply).

| Level | What Blush shows |
|---|---|
| 1 | Three full replies with why |
| 2 | Three full replies; why hidden until tapped |
| 3 | Three approaches with only the first few words |
| 4 | Approach names only; you write, Blush scores |
| 5 | You write first; Blush only scores |

## The approaches (the rails)

Every suggestion uses exactly one approach, worded in the user's style, using what Blush remembers about the person.

| id | Name | What it is | Use when | Avoid |
|---|---|---|---|---|
| `callback` | Callback | Pick up a specific thing they said or a remembered fact | Blush knows any detail | Repeating it back flatly |
| `tease` | Playful tease | Light ribbing about a choice they made | Rapport exists, the mood is light | Looks, body, anything they can't change |
| `statement` | Statement | Share an opinion or take instead of asking | You've asked two questions in a row | Bragging |
| `compliment` | Specific compliment | Praise a choice, taste or story | They shared something they're proud of | Appearance-only, generic "you're cute" |
| `share_pass` | Share and pass | Say something about you, hand the turn back | The chat is one-sided | Monologues |
| `ask_out` | Ask out | Concrete plan: place, time, easy to decline | Two or three good exchanges | Vague "we should hang sometime" |

Rules for every suggestion:

- Carry the user's intent; never turn it into something else.
- Match the other person's length and energy; at most two lines; at most one question.
- No pickup lines, no negging, no pressure, no manipulation tactics.
- Specific beats clever: use remembered facts and real details (Context.dev can supply live ones: a band's tour, a real venue for `ask_out`).
- Three suggestions, three different approaches: chosen by what fits the moment, then by what has landed with this person.

## How it's built

- **App:** Expo SDK 58, Expo Router, TypeScript. Screens import only from `src/lib/`.
- **Messages extension:** a small native SwiftUI target added through a config plugin (check that `@bacons/apple-targets`, or another plugin, supports an iMessage extension in SDK 58). It calls the same HTTP API as the app. If it isn't working by the build-order checkpoint, the demo uses in-app Compose.
- **Server:** Expo API routes in `src/app/api/` (the project already has `web.output: "server"`), deployed so the phone and the extension can reach them. Keys live there, never on the phone.
- **Memory:** stored by the server, keyed by a random device id, so the app and the extension share it with no App Group plumbing. It holds only the facts the user approved, never chat text.
- **Models:** every chat and vision call through NYTE TrustedRouter (OpenAI-compatible, keeps no prompt logs). Speech to text through OpenAI audio (check whether TrustedRouter carries audio). Context.dev for live details.
- **Phone:** Edan's Apple developer account; dev build on his iPhone.

## Sponsors

| Sponsor | Use |
|---|---|
| OpenAI | Suggestions, fact extraction, scoring (via TrustedRouter); voice transcription; screenshot reading |
| NYTE TrustedRouter | Every model call: your conversations are never logged |
| Context.dev | Live specifics for callbacks and `ask_out` venues |
| LingCode | The native Swift Messages extension, if it speeds that up |
| Boat | Eval: plain GPT vs Blush approaches, judged blind, for a pitch number |
| Runware | Pink art and the app icon, if time |

## Roles

- **Keon:** everything the user sees in the app: style picker, People, Person, Compose, Stats, components, the pink theme, the demo script and pitch. Sends Edan the colors for the extension.
- **Edan:** everything underneath: `src/lib`, the API and memory store, the approaches engine, scoring and style, model and sponsor wiring, the Messages extension, permissions, the dev build on his phone.

## Build order

1. SPEC.md and CONTRACT.md pushed; Edan ships `src/lib` mocks returning the CONTRACT.md samples. Keon builds every screen on mocks.
2. Suggestions, real: intent + person facts → three approaches in the user's style.
3. Memory, real: add facts by text and voice; extraction asks before saving.
4. Checkpoint: the Messages extension on Edan's phone, or decide to demo in-app Compose.
5. Screenshot input; outcomes, stats, training-wheels levels.
6. Context.dev specifics; the Boat eval number.
7. Demo rehearsal on the phone.

## Demo (3 minutes)

1. The People screen: Blush remembers Maya (back from Japan, loved Kyoto, has a dog named Miso).
2. In iMessage with Maya, open Blush from the app drawer. Hold to talk: "I want to say something about her trip, maybe ask her out."
3. Three cards: a Callback about Kyoto, a Statement, an Ask out naming a real ramen spot, each in a funny, chill voice. Tap one: it lands in the message box. Send.
4. Blush heard something new and asks *Remember?* Yes.
5. Stats: approaches that landed with Maya; level 3, so next time Blush shows only the first words. Close: never logged (TrustedRouter), the eval number against plain GPT.

## Out of scope today

Reading messages (iOS doesn't allow it); sending for the user; practice or role-play modes; accounts and sync between devices; Android.

## Open questions

- The real submission deadline after the delay.
- Which config plugin builds the iMessage extension in SDK 58.
- Whether TrustedRouter proxies OpenAI audio, or audio goes to OpenAI directly.
- Where the API is deployed for the demo (EAS Hosting, or the laptop on the same Wi-Fi).
