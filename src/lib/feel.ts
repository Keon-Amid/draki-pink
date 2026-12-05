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
/** Camera photo size, smallest first that the phone offers (the model only needs ~512 px). */
export const PICTURE_SIZES = ['640x480', 'vga640x480', 'Low', 'Medium', '1280x720'];
