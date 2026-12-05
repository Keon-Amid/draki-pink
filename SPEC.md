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

- **OpenAI:** vision (finds the object in each frame) and speech (hears the request, speaks the cues).
- **NYTE TrustedRouter:** every model call. Sends each frame to the fastest model with a fallback, and the app shows
  the measured seconds per look. Open question: camera frames of your home are private, and the sealed (`e2e`) route
  would make that a real privacy story, if it's fast enough.
- **Context.dev:** "look it up": the product, medicine or menu the camera just read.
- **Runware:** maybe, a fast open vision model for cheap frames; to check.
- **Boat:** not a natural fit. Possible use: run the eval harness (many test photos across many models) on Boat
  computers.

## Demo (3 minutes, draft; the final demo is keon's and edan's call)

1. The problem in one line.
2. Blindfold a judge. "Find the water bottle." The phone walks them across the room; the screen shows the camera,
   the box and the seconds per look for the room.
3. They pick it up; "read the label"; it reads it.
4. Close: any object with no teaching (vs Seeing AI and Lookout), the measured accuracy and speed from our eval, and
   that it's all on the phone you already own.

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
- On-device tracking between looks (smoother steering, but a custom native module) or cloud only.
- Which objects to demo with, and in which room.
