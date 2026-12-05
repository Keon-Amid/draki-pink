<p align="center"><img src="assets/images/scout-icon.png" width="128" alt="Scout logo: a pink dog"></p>

# Scout

**A guide dog in your pocket.** Say what you're looking for, and your phone walks you to it.

Scout is an iPhone app for people who are blind or have low vision. Finding one specific thing without sight (your
water bottle on a cluttered table, the door of a room you've never been in, an empty chair) means sweeping with your
hands or asking someone. Most apps *describe* what the camera sees. Scout *takes you there*.

Built in one evening at the Draki Pink Hackathon (San Francisco, December 4, 2026) by Keon Amid and Edan Barrios.

## How it feels

1. Open the app. Scout speaks first: "What do you want to find?"
2. Hold anywhere on the screen and say it: "find my water bottle". The whole screen is the button, so there is
   nothing to hunt for.
3. Hold the phone at chest height and turn slowly. Scout looks through the camera and talks you there like a person
   walking beside you: "It's on your left. Turn left." "Straight ahead, just a few more steps." "You're there. Reach out now."
4. You also feel it: two taps for left, three for right, one for straight ahead, and a warning buzz when something
   is right in front of you ("Careful, chair right in front of you").
5. Tap the screen at any time to hear where it is again.

Pink is the signal, not the paint: the closer you get, the more the screen floods with #FFBAFF, so a sighted friend
(or a judge) can see "warmer, warmer" from across the room.

## How it works

```
 voice ──► /api/transcribe ──► OpenAI speech to text ──► "water bottle"
                                                              │
 camera frame (about twice a second, several looks in flight) ▼
 phone ──► /api/look ──► TrustedRouter ──► OpenAI vision ──► found? where in the frame? how near? anything in the way?
   ▲                                                          │
   │   LiDAR (iPhone Pro): real distance to that spot         ▼
   └──── voice + vibration ◄── steering rules (plain code, unit tested: one odd frame never flips the cue)
```

- **Any object, no setup.** There is no list of categories and nothing to teach it first. A vision model looks at each
  frame for the thing you named.
- **It steers instead of describing.** The model only answers coarse questions (left, center or right; far or near),
  which is what vision models are reliable at. Plain, tested code turns those answers into one calm instruction.
- **Real distance on iPhone Pro.** A small native module (`modules/scout-depth`, Swift + ARKit) reads the LiDAR depth
  at the spot where the model found the object, from the same moment the photo was taken.
- **A human voice.** Scout's lines are spoken by a text-to-speech voice told to sound like a calm guide, saved on the
  phone so the common cues play instantly. A cue never waits for it: if a line isn't ready, the phone's own voice
  says it, because late guidance is worse than a robotic word.
- **Built for use without sight.** Scout speaks first, every step is spoken, the whole screen is one button, and it
  works with VoiceOver (a two-finger double tap starts and stops).

## Sponsor tools and the jobs they do

| Tool | Its job in Scout |
|---|---|
| **OpenAI** | The eyes (finds the object in each camera frame), the ears (speech to text) and the voice (text to speech) |
| **TrustedRouter by NYTE** | Every look goes through it, to the fastest model first with a fallback if one fails |
| **Boat** | Scout's memory: a small server on a Boat computer that remembers what the phone saw, so "where did I leave my keys?" has an answer. The code is here (`boat/`, `/api/memory`) and tested on a laptop; it was not yet running on Boat when we submitted |

## Honest limits

- Scout is a one-evening prototype. **It is not a replacement for a cane, a guide dog or a sighted guide**, and it
  should not be trusted with stairs or streets.
- Each look takes a couple of seconds, so the guidance is "slow and sure". Warnings about things in the way come
  from the same looks and are just as late.
- It has been tried by two people in one room. Far or small objects, dim rooms and clutter are where it struggles.
- The memory on Boat is built but was not switched on at submission time.

## Run it

```bash
npm install
npx expo start        # opens in Expo Go (no LiDAR there: it uses the normal camera)
```

The server routes in `src/app/api` need `TRUSTEDROUTER_API_KEY` and `OPENAI_API_KEY` in the environment. LiDAR needs
a development or TestFlight build (`eas build`), because Expo Go can't load custom native code.

```bash
node --test --experimental-strip-types src/lib/*.test.ts src/engine/*.test.ts   # steering, speech and parsing rules
```

## Where things live

| Path | What it is |
|---|---|
| `src/app/` | The screens: Home (hold to ask) and Guiding (camera, cue, arrival) |
| `src/lib/` | The guiding loop, steering rules, when to speak, vibration and voice |
| `src/engine/` | The prompt for one look and the parsing of the model's answer |
| `src/app/api/` | The server: `look`, `transcribe`, `speak`, `memory` |
| `modules/scout-depth/` | The LiDAR camera module (Swift, ARKit) |
| `boat/` | Scout's memory server for a Boat computer |
| `SPEC.md`, `CONTRACT.md` | What we set out to build, and the interfaces between the two of us |
