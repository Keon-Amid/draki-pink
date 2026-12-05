// Shapes shared by the app (edan) and the server (keon). See CONTRACT.md "Interfaces".
// Changing a shape bumps its version in CONTRACT.md in the same push.

// ---- look.result@2: POST /api/look ----

export type LookRequest = {
  /** JPEG, base64 without a data: prefix, long side at most 768 px. */
  image: string;
  /** What the person asked for, e.g. "water bottle". */
  target: string;
};

/** Where the object is, as fractions of the frame (0..1), origin top-left. */
export type Box = { x: number; y: number; w: number; h: number };

export type Nearness = "far" | "mid" | "near" | "reach";

/** Something within about two steps the person could walk into or trip on (not the target). */
export type Obstacle = { what: string; side: "left" | "center" | "right" };

export type LookResult = {
  found: boolean;
  /** null when not found. */
  box: Box | null;
  /** null when not found. "reach" means within arm's reach. */
  near: Nearness | null;
  /** 0..1 */
  confidence: number;
  /** What the model saw, e.g. "blue water bottle on the table". */
  label: string;
  /** Model id that answered, e.g. "trustedrouter/e2e". */
  model: string;
  /** Server-measured time for this look, in milliseconds. */
  ms: number;
  /** look.result@2: in the way within about two steps, or null. Optional, so older servers still fit. */
  obstacle?: Obstacle | null;
};

// ---- ask.target@1: POST /api/transcribe ----

export type AskRequest = {
  /** WAV, base64. */
  audio: string;
};

export type AskResult = {
  /** Everything they said. */
  text: string;
  /** The thing to find, e.g. "the door". Empty when it isn't a find request. */
  target: string;
};

// ---- read.label@1: POST /api/read ----

export type ReadRequest = {
  /** JPEG, base64 without a data: prefix. */
  image: string;
  /** Also look it up online (Context.dev). */
  lookup: boolean;
};

export type ReadResult = {
  /** The text on the label or sign. */
  text: string;
  /** One or two sentences to speak. */
  summary: string;
  lookup: { title: string; url: string; snippet: string } | null;
};

/** Every /api route answers errors as HTTP 4xx/5xx with this body. */
export type ApiError = { error: string };
