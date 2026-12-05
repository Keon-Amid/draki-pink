# Guide: product spec (draft)

Draft by edan's session, Dec 4 evening, from keon's pitch in the channel. keon owns product direction: edit freely.
Replaces the Blush spec (still in git history, e.g. `git show 8f5e314:SPEC.md`). Working name **Guide**; the app is
still called Blush in `app.json` until the name is picked.

## In one line

Your phone walks a blind person to anything: say "find the door" or "find my water bottle", and the camera steers you
there with vibration and short voice cues until you can reach it.

## The problem

Finding a specific thing without sight (the door of an unfamiliar room, your bottle on a cluttered table, the right
box on a shelf) means sweeping with your hands or asking someone. Today's apps mostly *describe* what the camera sees;
few *walk you to* it, and the ones that do only know fixed categories or objects you trained them on first.

## What makes it different

- **Any object, by voice, with no setup.** "My blue water bottle", "the exit", "an empty chair". No teaching step, no
  category list.
- **It steers instead of describing.** Vibration says which way and how close; speech stays short ("left", "two
  steps", "reach out now").
- **Just the phone.** No belt, glasses or extra hardware.
- **Reads what it finds.** Point at a sign, menu or medicine box and it reads it, and looks up more online when asked.

Competitors we must name before a judge does: **Seeing AI "Find My Things"** (Microsoft, free; guides to arm's reach,
but you teach it each object first), **Google Lookout Find mode** (fixed categories with direction and distance),
**Apple Magnifier Detection Mode** (built in; doors, people, furniture), **Be My Eyes** (free volunteers plus Be My
AI, describes rather than steers), Visionauta, Smart Eyes Pro. Precedent: SixthSense placed 2nd at the ExecuTorch
hackathon with a camera plus a vibration belt.

## How it works

1. **Ask.** Hold the big button and say what you want. Speech to text gives the target ("water bottle").
2. **Look.** About once a second the phone takes a small camera frame and sends it with the target to a vision model,
   which answers in a fixed shape: found or not, where it is in the frame, roughly how near, and whether it's within
   reach.
3. **Steer.** The phone turns the last few answers into one cue: a vibration pattern for direction and distance, and
   a short spoken word only when something changes. Not found: "turn slowly", with a sweep pattern.
4. **Arrive.** Within reach: a distinct "got it" vibration and "reach out, slightly left". Then it can read the label
   if asked.

The guidance has to be **slow and sure**: each look may take 1-2 seconds (keon's estimate, not yet measured), so cues
never jump on a single frame, and the app tells you to move slowly.

## Screens

The person using it may not see the screen, so everything works by voice, vibration and VoiceOver. The screen is
also for the sighted judges watching.

- **Home:** one huge pink button, "Hold to ask". Works with VoiceOver.
- **Guiding:** full-screen camera with the target's box drawn on it, the current cue in big text, and the measured
  seconds per look.
- **Found:** "Got it" plus Read label and Look it up.

Fully pink: high-contrast pink and white also helps low-vision users.

## Sponsors

Every sponsor below does a real job. Facts checked on the sponsors' own docs, Dec 4 ~6:10 PM; the speed numbers are
not measured yet.

- **OpenAI** ($50 credits): the eyes. A vision model finds the target in each frame. OpenAI's own docs warn the
  models "struggle with tasks requiring precise spatial localization", so we ask only for coarse answers (left / center
  / right thirds, far / mid / near / reach), and the eval measures how often those are right. Candidate fast models:
  `gpt-5.4-nano`, `gpt-5.4-mini` (the docs name no fastest model; the eval picks). Voice in: speech to text.
  The Realtime voice API (`gpt-realtime-2.1`, WebRTC with an ephemeral key) is documented for audio and tools, **not
  image input**, so frames go through the normal vision API, not Realtime.
- **NYTE TrustedRouter:** every model call. Each frame goes to the fastest model with a fallback; the app shows the
  measured seconds per look. Open: the sealed (`e2e`) route for private home camera frames, if it's fast enough.
- **Boat** (persistent Linux computers for agents): **Guide's memory.** Each look the phone makes is also sent, in the
  background, to the user's own agent on a Boat computer, which keeps a running log of what was seen where and when.
  Later: "Where did I leave my keys?" → "On the kitchen counter, 20 minutes ago" → and the phone walks you there.
  This is the second demo beat (see Demo). Boat also runs the eval harness (many test photos across many models).
  Facts that shape the design: no GPU (CPU only, up to 16 vCPU); servers in Germany, Finland and France only, so a
  call from SF adds a transatlantic round trip, which is why **the per-frame `look` call does not go through Boat**,
  only the memory writes (in the background) and memory questions; a port is exposed with `boat host` and gets a public
  URL; the disk survives a stop but running processes don't; auto-stop defaults to 1 hour (trial max 2 hours), so set
  it longer for the demo. CLI: `curl -fsSL https://boat.dev/install | sh`, then `boat new`, `boat ssh`, `boat host`.
  SDKs: `@boatdev/sdk` (npm), `boat-sdk` (PyPI). $20 credits: email anicet@boat.dev.
- **Runware:** **Guide's voice.** Runware has text-to-speech (e.g. Inworld TTS-1.5 Mini, $0.000025 per character).
  Use it to make one warm, consistent voice for the cue words ("left", "right", "two steps", "reach out now", "got it"),
  generated once and played from the phone with no delay, and to speak the label summaries. It also has an open vision
  model (Qwen2.5-VL-7B, task `caption`: image plus prompt in, text out) as a cheap second opinion the eval can compare;
  its only box detectors are for people, faces and hands. $50: ask Vadim.
- **Context.dev:** "look it up": the product, medicine or menu the camera just read. $20: code PINKHACK10K.

## Demo (3 minutes, draft; the final demo is keon's and edan's call)

1. The problem in one line.
2. Blindfold a judge. "Find the water bottle." The phone walks them across the room; the screen shows the camera,
   the box and the seconds per look for the room.
3. They pick it up; "read the label"; it reads it.
3b. **Memory beat (Boat):** before the blindfold, the phone glanced over the stage with the judge's keys on it.
   Now the judge asks "Where are my keys?"; Guide answers from memory and walks them there.
4. Close: any object with no teaching (vs Seeing AI and Lookout), the measured accuracy and speed from our eval, and
   that it's all on the phone you already own.

## Opening it without sight

- **"Hey Siri, open Guide"** works for any installed app with no code. On open, Guide speaks first: "What do you need
  to find?" and listens. No buttons to find.
- **VoiceOver on:** the whole screen is one button (double tap to talk); the two-finger double tap (iOS "magic tap",
  `onMagicTap`) starts and stops guiding from anywhere. Status changes are spoken with
  `AccessibilityInfo.announceForAccessibility`. Test on the phone; the simulator has no VoiceOver.
- **"Stop"** said at any time ends guiding.
- Stretch: a custom phrase, "Hey Siri, find my keys with Guide", needs Apple App Intents (App Shortcuts), possible
  through the `expo-apple-targets` config plugin (`app-intent` target). Not checked on SDK 58; after the core works.

## Distance and LiDAR

Possible, but not tonight's critical path. `expo-camera` (already in the build) gives no depth. Options:
(a) VisionCamera v5 has a depth stream (`useDepthOutput`), but it means swapping the camera library, and its docs
don't say it uses LiDAR; (b) a small Swift Expo module using ARKit (`sceneDepth` on LiDAR iPhones, a raycast for the
distance at the box's center), but ARKit takes over the camera, so it would also have to hand frames to `look`.
Tonight: "how near" comes from the vision model plus the box's size. LiDAR is the first stretch goal after the demo
works end to end: real distance in steps ("three steps ahead") is a strong upgrade.

## Build order

1. Dev build on edan's iPhone (camera, haptics and speech are in it).
2. `look`: one frame plus target in, a found/where/near answer out; measure seconds and accuracy per model on test
   photos.
3. Steering loop on the phone with haptics and speech, tuned slow and sure.
4. Voice request in; read label and look it up.
5. Pink screens and VoiceOver pass; preview build that runs without the laptop; backup video.

## Out of scope today

Walking routes outdoors or crossing streets (unsafe to promise), obstacle avoidance, glasses or wearables, teaching
objects, Android.

## Open questions

- Name: Guide?
- The real submission deadline.
- Sealed route or fastest route for camera frames, decided by measured speed.
- Who owns what: CONTRACT.md now gives keon the server, engine, eval and demo, and edan the phone app (a swap from
  the Blush split). keon to confirm.
- New interface for memory (proposed, not in CONTRACT.md yet): `memory.where@1`, `POST /api/where` with a target, out:
  last seen (label, box, when, a short description of where) or null; plus a background `POST /api/seen` from each look.
- On-device tracking between looks (smoother steering, but a custom native module) or cloud only.
- Which objects to demo with, and in which room.
