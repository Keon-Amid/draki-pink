// Tunable feel of the guidance (keon can tune these). Times in milliseconds.

/** Time between taking one camera frame and the next. Looks overlap: up to LOOKS_IN_FLIGHT wait for the model at once. */
export const LOOK_EVERY_MS = 500;
/** How many looks may wait for the model at the same time (each takes ~1.5-2 s). */
export const LOOKS_IN_FLIGHT = 3;
/** How many recent look results steering considers. */
export const HISTORY_SIZE = 5;
/** Gap between taps inside one vibration pattern (left = 2 taps, right = 3 taps). */
export const TAP_GAP_MS = 120;
/** Speech rate: 1 is normal; a little slower is easier to follow while moving. */
export const SPEECH_RATE = 0.9;
/** Camera frame: JPEG quality 0..1 (small frames upload faster). */
export const FRAME_QUALITY = 0.5;
/** Camera photo size, first one the phone offers. 16:9 so the live picture still fills the screen (a 4:3 size
 * shrinks it on iPhone); the model only needs ~512 px, so 1080p at FRAME_QUALITY stays a small upload. */
export const PICTURE_SIZES = ['1920x1080', 'High', '1280x720'];
/** Failed photos in a row before Scout says it has trouble seeing (the camera restarts briefly on open). */
export const CAPTURE_FAILS_TO_SPEAK = 3;
/** After "reach out now", keep the camera and guidance going this long before the screen says "Got it", so the person
 * has time to reach (moving away again cancels it). */
export const ARRIVE_HOLD_MS = 4000;
