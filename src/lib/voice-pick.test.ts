import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickVoice, type VoiceInfo } from './voice-pick.ts';

const v = (identifier: string, name: string, language = 'en-US', quality = 'Default'): VoiceInfo => ({ identifier, name, language, quality });

test('premium beats enhanced beats compact; preferred names first', () => {
  const voices = [
    v('com.apple.voice.compact.en-US.Samantha', 'Samantha'),
    v('com.apple.voice.enhanced.en-US.Ava', 'Ava (Enhanced)', 'en-US', 'Enhanced'),
    v('com.apple.voice.premium.en-US.Nathan', 'Nathan (Premium)', 'en-US', 'Enhanced'),
    v('com.apple.voice.premium.en-US.Zoe', 'Zoe (Premium)', 'en-US', 'Enhanced'),
  ];
  assert.equal(pickVoice(voices), 'com.apple.voice.premium.en-US.Zoe');
});

test('enhanced by quality alone counts; other English used only when no good en-US voice', () => {
  assert.equal(pickVoice([v('x.Evan', 'Evan', 'en-US', 'Enhanced'), v('com.apple.voice.premium.en-GB.Jamie', 'Jamie', 'en-GB')]), 'x.Evan');
  assert.equal(pickVoice([v('compact.Samantha', 'Samantha'), v('com.apple.voice.premium.en-GB.Jamie', 'Jamie', 'en-GB')]), 'com.apple.voice.premium.en-GB.Jamie');
});

test('only compact or non-English voices: keep the system default', () => {
  assert.equal(pickVoice([v('compact.Samantha', 'Samantha'), v('com.apple.voice.premium.fr-FR.Thomas', 'Thomas', 'fr-FR')]), undefined);
  assert.equal(pickVoice([]), undefined);
});
