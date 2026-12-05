# Blush ideation: research and routes (Dec 4, for Keon)

Keon is picking how Blush stays clearly different from Draki and the apps below. Edan is on TestFlight and getting the Expo app running. SPEC.md and CONTRACT.md stand until this settles; change them together when it does.

## What the research found

1. **Apple is the biggest competitor.** iOS 27 Smart Reply in Messages drafts replies personalized to your writing style, on-device, free. Reviewers: only two suggestions, no per-person tone, often still not your voice. (9to5mac.com 2026-11-20, terachat.co, itechify.com)
2. **"Methods with a why" exists in coaching apps.** Konvo: 30 named methods in skill families, per-reply coaching, AI persona drills. Knack: three replies with a reason each, "how does my reply read". Kari, Hellora, Sohbet, SaySimons: practice and scoring. Alfi (YC): group chat with memory and nudges.
3. **The pain is anxiety more than words.** 43% of Gen Z worry how their texts are read, 65% reread sent texts, 86% delay replies on purpose (EXTRA Gum poll, 2,000 UK adults); 95% of 18-21s feel stressed when left on read (SellCell, 600 US). People screenshot chats to friends to interpret them. ("73% abandon drafts, 40 minutes per important text" traces to a texting-app's own study: use loosely.)
4. **Why people reject AI texting: others can tell.** 13,000+ reviews of rizz apps: generic, cringe, too polished; the tells are too long, too agreeable, a question ending every reply.
5. **iOS limits.** No app, keyboard or iMessage extension can read the conversation; an iMessage extension can only insert text into the message box.
6. **Name.** "Blush AI" is an existing AI dating-sim app on Google Play.
7. **Draki overlap.** Draki remembers people and conversations (in person, work and networking, the past). Memory of people as Blush's headline makes it read as a clone.

## Routes

- **A. The OG, aimed at Apple's gaps.** Summon in iMessage, say your intent by voice, approaches that fit your personality, stats, training wheels. "Apple guesses your reply; Blush says what you mean."
- **B. Send check.** You write it; Blush shows how it will land before you send (too eager, third question in a row, 40 words to their 4). A mirror, not a ghostwriter: every word stays yours, so nobody can tell.
- **C. Group-chat vote.** Two drafts go to two or three friends, who vote anonymously in one tap. Demo: the judges vote live on your text.
- **D. The text after you met.** You met someone in person (Draki recorded it); Blush writes the first follow-up text. Complements the host instead of cloning it. Draki's MCP access at the event is unverified.
- **E. Left on read.** "They took 3 hours, should I double-text?" A calm read of the thread and a timing nudge. Widest pain, thin as a whole product.
- **F. Per-person voice.** You text your crush, your mom and your friends differently; Blush learns your voice per person from your own sent texts.

**Edan's session's take:** A as the shell, plus B (send check), plus C as the demo moment; memory of people stays in the background. Keon decides.

## What stays fixed whatever the route

Fully pink; Expo app plus an optional iMessage extension; every model call through NYTE TrustedRouter (no prompt logs; it also does speech-to-text, WAV or MP3 only); never sends for the user; no manipulation tactics.

---

# Round 2 (Dec 4, ~6 PM): after the judge said "I can just ask ChatGPT"

Edan's pick from keon's four: **1 (Snap it, it's handled)**, built so Boat and NYTE are the moat, not decoration.
Judging is a live demo on one phone.

## The precedent: the Boat Hackathon, SF, Nov 14-21

Same sponsors as today (Boat, NYTE, Context.dev); Boat's founder (Anicet) and NYTE's founder (Joseph Perla) judged.
Projects: boathackathon.com/api/projects.

- **NYTE's $1,000 "most private project" prize: Red Tape Rescue.** Upload a confusing government notice (demo: a
  fictional $1,800 CalFresh claim) and get a plan with sources and a draft response. It won on the depth of the
  privacy chain: OCR stays in the browser; AI only through NYTE's confidential route pinned to one sealed provider
  (Tinfoil); it verifies the hardware attestation and signed receipts on every AI call and stops if a check fails (no
  fallback); Context.dev gets only generic public queries. **It never acts: "Nothing is submitted automatically."** Web
  app, fictional data.
- Shared 2nd place: Event Agent (merges Luma/Meetup/Eventbrite events) and The Shipping Wizard (coding-agent fleet).
  1st place: not readable from outside the site.
- Also there: **Bloom** (private AI copilot for gynecology visits), **SS Shakedown** (agents each take a Boat desktop
  and play your game while you watch every screen live), Privateer ("agent computers you can trust in a fight").

Don't recreate Red Tape Rescue: the same judges saw it three weeks ago. Take its pattern and do what it didn't.

## The play: Snap it, it's handled

1. **Phone, pink.** Snap a letter, ticket, bill or form; the text is read on the phone.
2. **Red Tape Rescue's privacy depth, made visible:** NYTE confidential route only, attestation checked on every call,
   fail closed, and a **privacy receipt on screen for each step** (read on your phone, sealed AI with hardware
   verified, nothing stored).
3. **It finishes the job:** a Boat computer fills in the real website while you **watch it live on the phone**, and
   stops before Submit for your tap. That's the step Red Tape Rescue skipped, and Boat's showpiece.
4. **Moat:** your logins and personal facts live in your own Boat computer, and every AI step runs only on hardware
   that proves it can't read them. Screens are easy to copy; the verified sealed chain is not.

Checked: TrustedRouter's `trustedrouter/e2e` pool takes images; Boat gives an embeddable 60 fps live Chrome view; SF's
online parking protest form needs no login (citation number + plate). Needs a real document for the demo (a real SF
ticket fails at the citation lookup otherwise).

## Competitors we checked (all exist, none combine sealed + acts)

| Space | Apps |
|---|---|
| Parking tickets | Pardonn (photo to appeal letter), Fixed (SF), Winit (NYC) |
| Calls for you | Pine ($99.90/mo), Google Call for Me (refuses health/financial info), Voyp, GetHuman |
| Private AI chat | Maple (E2E enclaves), Lumo, Confer |
| Found money | PayMe, Sparrow, Chimo, Cashpert, ClaimWise |
| Data broker removal | Incogni, Optery, DeleteMe, Cloaked |
| Doctor-visit recorders | Kin, Xaia, AlignCare, Patiently |
| Old Blush idea | ReadHim (decodes his texts from screenshots) won Shipaton 2025's launch prize |

Dropped in round 2: Erase Me (crowded), Breakup Button (nobody needs it), Shop As Nobody (extensions exist; stores
mostly price by location, not person), Call for me as the core (crowded).

## Questions for keon

1. Yes to "Snap it" with the privacy chain and live Boat filing?
2. Which first document type for the demo, and does anyone have a real one tonight?
3. The real submission deadline?

---

# Round 3 (Dec 4, ~6:15 PM): Guide

keon proposed **Guide** (the phone walks a blind person to anything); **edan said yes**. Draft spec: `SPEC.md`.

Notes for keon from edan's session:
- **Name the competitors before a judge does:** Seeing AI "Find My Things" (free; guides to arm's reach, but you teach
  each object first), Google Lookout Find mode (fixed categories with direction and distance), Apple Magnifier
  Detection Mode (built in: doors, people, furniture), Be My Eyes (describes, doesn't steer). Our edge: any object by
  voice with no teaching, plus reading and looking up what it finds.
- **Latency plan:** cues never react to a single frame; measure seconds per look per model on test photos first
  (numbers from a run file), then decide the sealed `e2e` route vs the fastest route. On-device tracking between looks
  is the upgrade if cloud-only feels jumpy.
- **Pink:** have the line ready: high-contrast pink and white helps low-vision users.
- **Native modules:** expo-camera, expo-haptics and expo-speech are in (e29b8b6), so the first dev build has them.
