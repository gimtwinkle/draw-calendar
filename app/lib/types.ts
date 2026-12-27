export type ColorKey = "red" | "blue" | "green" | "orange" | "purple" | "pink";

/**
 * Text styles come in two groups, one choice each (so two at most):
 * 글씨 (thin | bold) and 꾸미기 (color-* | highlight | pencil | sticker).
 * "normal", "redBold" and "sub" are older styles, still shown for text written with them.
 */
export type StyleKey =
  | "thin"
  | "bold"
  | `color-${ColorKey}`
  | "highlight"
  | "pencil"
  | "sticker"
  | "normal"
  | "redBold"
  | "sub";

/** A piece of a line written in one style. */
export interface Run {
  text: string;
  styles: StyleKey[];
  sticker?: string;
}

export interface Entry {
  id: string;
  /** Plain text of the whole line (for time parsing and keywords). */
  text: string;
  /** Styled pieces of the line. Older entries only have line-wide styles. */
  runs?: Run[];
  /** @deprecated line-wide style from before runs existed */
  styles?: StyleKey[];
  /** @deprecated line-wide sticker from before runs existed */
  sticker?: string;
  createdAt: number;
  /** Who wrote the line. Missing = written on this device before authors existed. */
  authorId?: string;
  /** the writer's display name when they wrote it */
  authorName?: string;
  /** who struck the line through; on someone else's line that means a correction follows */
  struckBy?: string;
  /** Strikethrough. Anyone may toggle it, even on someone else's line. */
  struck?: boolean;
}

/** [x, y, pressure] in page units: the page is always 1000 units wide. */
export type InkPoint = [number, number, number];

export interface Stroke {
  id: string;
  points: InkPoint[];
  color: string;
  size: number;
  highlighter?: boolean;
  /** colored pencil (grainy, see-through) */
  pencil?: boolean;
  /** A sticker stamped with the pen (drawn as this emoji at the first point). */
  sticker?: string;
  /** who drew it (as the server says; not kept on this device) */
  authorId?: string;
  /** true when drawn with a real stylus (pressure is meaningful) */
  pen?: boolean;
}

export interface DayDoc {
  entries: Entry[];
  strokes: Stroke[];
  updatedAt: number;
}

export const emptyDay = (): DayDoc => ({ entries: [], strokes: [], updatedAt: 0 });

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
