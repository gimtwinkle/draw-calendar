import type { PeriodColor } from "./period";
import { L } from "./lang";

/**
 * Shift work marks: one per day, stamped right on the month page (no need to open the day).
 * Which marks there are is up to the people using the schedule: they name and color them.
 */
export interface ShiftType {
  /** what a marked day stores; never changes, so renaming a label renames it on every day */
  kind: string;
  label: string;
  color: PeriodColor;
  /** taken off the list, but days marked with it still show it */
  hidden?: boolean;
}

export const DEFAULT_SHIFTS: ShiftType[] = [
  {
    kind: "day",
    get label() {
      return L("주간", "Day");
    },
    color: "yellow",
  },
  {
    kind: "night",
    get label() {
      return L("야간", "Night");
    },
    color: "purple",
  },
  {
    kind: "off",
    get label() {
      return L("비번", "Off");
    },
    color: "gray",
  },
];

/** was one of the marks at first: only for days that already have it */
const REST: ShiftType = {
  kind: "rest",
  get label() {
    return L("휴무", "Rest");
  },
  color: "mint",
};

export const MAX_SHIFT_TYPES = 12;
export const MAX_SHIFT_LABEL = 8;

/** day (YYYY-MM-DD) → its mark */
export type Shifts = Record<string, string>;

/** The marked days, and the marks there are. */
export interface ShiftBook {
  /** mine: the ones I stamp */
  marks: Shifts;
  /** my id, in a schedule on the server */
  me?: string;
  /** the other members' */
  others: Record<string, Shifts>;
  types: ShiftType[];
}

export const NO_SHIFTS: ShiftBook = { marks: {}, others: {}, types: DEFAULT_SHIFTS };

const kindsUsed = (b: Pick<ShiftBook, "marks" | "others">) =>
  new Set([b.marks, ...Object.values(b.others)].flatMap((m) => Object.values(m)));

/** `saved`: the marks people have set up, if they ever did. */
export function shiftBook(b: Omit<ShiftBook, "types">, saved: ShiftType[] | null | undefined): ShiftBook {
  if (saved?.length) return { ...b, types: saved };
  return { ...b, types: kindsUsed(b).has("rest") ? [...DEFAULT_SHIFTS, REST] : DEFAULT_SHIFTS };
}

/** A mark on a day, ready to show. `short`: as many letters as it takes to tell it from the others. */
export interface ShownShift {
  label: string;
  short: string;
  bg: string;
  /** whose it is (none on this device's own schedule) */
  userId?: string;
}

function shown(types: ShiftType[], kind: string | undefined, userId?: string): ShownShift[] {
  const t = types.find((x) => x.kind === kind);
  if (!t) return [];
  const letters = Array.from(t.label);
  const others = types.filter((x) => x !== t && !x.hidden).map((x) => x.label);
  let n = 1;
  while (n < Math.min(3, letters.length) && others.some((o) => o.startsWith(letters.slice(0, n).join("")))) n++;
  return [{ label: t.label, short: letters.slice(0, n).join(""), bg: shiftBg(t), userId }];
}

/** The marks on a day: one member's (`who`), or everyone's with mine first. */
export function shiftsOn(book: ShiftBook, day: string, who: string | null = null): ShownShift[] {
  return [
    ...(!who || who === book.me ? shown(book.types, book.marks[day], book.me) : []),
    ...Object.entries(book.others).flatMap(([id, marks]) =>
      !who || who === id ? shown(book.types, marks[day], id) : [],
    ),
  ];
}

export const shiftBg = (t: ShiftType) => `var(--tag-${t.color})`;

/** The list after editing: marks taken off it stay (hidden) as long as a day has them. */
export function keepUsed(edited: ShiftType[], book: ShiftBook): ShiftType[] {
  const used = kindsUsed(book);
  const gone = book.types.filter((t) => used.has(t.kind) && !edited.some((e) => e.kind === t.kind));
  return [...edited, ...gone.map((t) => ({ ...t, hidden: true }))];
}
