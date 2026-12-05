// Which installed voice Scout speaks with. Pure (no expo imports) so it's unit tested (voice-pick.test.ts).
// iOS ships a robotic "compact" voice by default; Premium and Enhanced voices (downloaded in Settings > Accessibility >
// Spoken Content) sound far better and run on the phone, so they add no latency.

/** The fields of expo-speech's Voice that the choice needs. */
export type VoiceInfo = { identifier: string; name: string; quality: string; language: string };

/** Preferred names, best first, within the same tier. */
const NAMES = ['Ava', 'Zoe', 'Evan', 'Nathan', 'Joelle', 'Noelle', 'Samantha', 'Allison', 'Susan', 'Tom', 'Jamie', 'Serena', 'Daniel', 'Kate', 'Karen', 'Lee'];

const tier = (v: VoiceInfo): number => {
  const id = v.identifier.toLowerCase();
  if (id.includes('premium')) return 2;
  if (id.includes('enhanced') || v.quality === 'Enhanced') return 1;
  return 0;
};

const nameRank = (v: VoiceInfo): number => {
  const i = NAMES.findIndex((n) => v.name.toLowerCase().startsWith(n.toLowerCase()));
  return i === -1 ? NAMES.length : i;
};

/** The identifier of the best English voice above the default quality, or undefined to keep the system default. */
export function pickVoice(voices: VoiceInfo[]): string | undefined {
  const lang = (v: VoiceInfo) => v.language.replace('_', '-').toLowerCase();
  const us = voices.filter((v) => lang(v) === 'en-us');
  const pool = us.some((v) => tier(v) > 0) ? us : voices.filter((v) => lang(v).startsWith('en'));
  const best = pool
    // Only known-good voices: some Enhanced voices are novelty or character voices (Eddy, Grandma, Rocko...).
    .filter((v) => tier(v) > 0 && nameRank(v) < NAMES.length)
    .sort((a, b) => tier(b) - tier(a) || nameRank(a) - nameRank(b))[0];
  return best?.identifier;
}
