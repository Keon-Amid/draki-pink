// Tunable feel of the guidance (keon can tune these). Times in milliseconds.

/** Time between the start of one look and the next. */
export const LOOK_EVERY_MS = 1000;
/** How many recent look results steering considers. */
export const HISTORY_SIZE = 5;
/** Gap between taps inside one vibration pattern (left = 2 taps, right = 3 taps). */
export const TAP_GAP_MS = 120;
/** Speech rate: 1 is normal; a little slower is easier to follow while moving. */
export const SPEECH_RATE = 0.9;
/** Camera frame: JPEG quality 0..1 (small frames upload faster). */
export const FRAME_QUALITY = 0.3;
