/** Shift work marks: one per day, stamped right on the month page (no need to open the day). */
export type ShiftKind = "day" | "night" | "off" | "rest";

export const SHIFTS: { kind: ShiftKind; label: string; short: string; color: string }[] = [
  { kind: "day", label: "주간", short: "주", color: "var(--tag-yellow)" },
  { kind: "night", label: "야간", short: "야", color: "var(--tag-purple)" },
  { kind: "off", label: "비번", short: "비", color: "var(--tag-gray)" },
  { kind: "rest", label: "휴무", short: "휴", color: "var(--tag-mint)" },
];

export const shiftOf = (k: ShiftKind | undefined) => SHIFTS.find((s) => s.kind === k);
export const isShift = (k: unknown): k is ShiftKind => SHIFTS.some((s) => s.kind === k);

/** day (YYYY-MM-DD) → its mark */
export type Shifts = Record<string, ShiftKind>;
