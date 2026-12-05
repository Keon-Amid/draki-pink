// Scout's palette. Event rule: "#FFBAFF must be the primary color of your app", so #FFBAFF is the whole screen.
// Every other color is the same magenta-pink hue. No black, no gray: text is Ink.
// Contrast (checked): Ink on #FFBAFF 11.5, Plum on #FFBAFF 6.4, #FFBAFF on Ink 11.5. Never white text on #FFBAFF.

export const pink = {
  main: '#FFBAFF', // the required pink: screen background
  mist: '#FFF2FF', // cards, raised surfaces
  petal: '#FFDDFF', // chips, inputs
  orchid: '#F07CEB', // highlights, pressed fills (shapes only, never text)
  fuchsia: '#C81FBF', // big accents only (24px and up)
  plum: '#7A0F74', // secondary text, hard shadows
  ink: '#2D0A2B', // main text, primary buttons
} as const;

/** Signature sticker look: solid offset shadow, no blur. */
export const hardShadow = {
  shadowColor: pink.plum,
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 1,
  shadowRadius: 0,
} as const;
