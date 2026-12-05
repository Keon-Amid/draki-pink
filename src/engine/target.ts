// What to find, from what the person said (ask.target@1). Plain rules, no model call: it must be instant.

const STOP = /^(stop|cancel|never ?mind|quit|end|done)\b/;

// "find my keys", "help me find the door", "where's my phone", "take me to the exit", "look for a chair"
const ASK =
  /\b(?:find|locate|look for|search for|where did i (?:leave|put|last see)|where(?:'s| is| are)|wheres|take me to|walk me to|guide me to|get me to|show me)\s+(.+)$/;

const LEAD = /^(?:me\s+)?(?:my|the|a|an|some|our|your)\s+/;
const TAIL = /\s+(?:please|for me|now|again|here)$/;

/** The thing to find, e.g. "water bottle"; "" for "stop" or when nothing was asked. */
export function parseTarget(text: string): string {
  const said = text
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey guide|guide|ok|okay|um|uh|so|can you|could you|please)\s+/g, '');
  if (!said || STOP.test(said)) return '';

  const m = ASK.exec(said);
  // No find verb: a short answer like "water bottle" is the target itself.
  let thing = m ? m[1] : said.split(' ').length <= 4 ? said : '';
  for (let prev = ''; prev !== thing; ) {
    prev = thing;
    thing = thing.replace(LEAD, '').replace(TAIL, '').trim();
  }
  return thing;
}
