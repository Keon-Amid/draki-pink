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
