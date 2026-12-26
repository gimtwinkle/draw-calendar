import { useIsShared } from "../lib/account";
import { authorColor } from "../lib/me";
import type { ShownShift } from "../lib/shift";
import css from "./MonthView.module.css";

/** The shift marks on a day. With everyone's together, each is underlined in its member's color. */
export default function ShiftMarks({
  marks,
  everyone,
  className,
  each,
  short = false,
}: {
  marks: ShownShift[];
  everyone: boolean;
  className: string;
  each: string;
  /** phones: a letter or two */
  short?: boolean;
}) {
  const shared = useIsShared();
  if (!marks.length) return null;
  return (
    <span className={className}>
      {marks.map((m) => (
        <span
          key={m.userId ?? ""}
          className={each}
          style={{
            background: m.bg,
            boxShadow: shared && everyone && m.userId ? `inset 0 -2px ${authorColor(m.userId)}` : undefined,
          }}
        >
          {short ? (
            <>
              <span className={css.phoneOnly}>{m.short}</span>
              <span className={css.wideOnly}>{m.label}</span>
            </>
          ) : (
            m.label
          )}
        </span>
      ))}
    </span>
  );
}
