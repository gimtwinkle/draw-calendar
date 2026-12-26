import { L } from "../lib/lang";
import css from "./InstallShots.module.css";

/** Small drawings of what the iPhone and iPad show on the way to the home screen. What to press is colored. */
export const SHARE = "M12 14.5v-11M8.5 6.5L12 3l3.5 3.5M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16";

const Frame = ({ children }: { children: React.ReactNode }) => (
  <svg className={css.shot} viewBox="0 0 120 72" aria-hidden>
    {children}
  </svg>
);
const Share = ({ x, y, size = 16 }: { x: number; y: number; size?: number }) => (
  <path className={css.hitLine} d={SHARE} transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} />
);
const Hit = ({ x, y, r = 12 }: { x: number; y: number; r?: number }) => <circle className={css.hit} cx={x} cy={y} r={r} />;

/** Safari 26 on iPhone: the bar at the bottom, ⋯ at its right end */
export const MoreButton = () => (
  <Frame>
    <path className={css.line} d="M14 14h60M14 24h40" />
    <circle className={css.bar} cx="16" cy="54" r="10" />
    <path className={css.mark} d="M18 50l-4 4 4 4" />
    <rect className={css.bar} x="31" y="44" width="56" height="20" rx="10" />
    <path className={css.line} d="M44 54h30" />
    <Hit x={104} y={54} />
    <path className={css.hitDots} d="M99 54h.01M104 54h.01M109 54h.01" />
  </Frame>
);

/** ...and what ⋯ opens */
export const ShareRow = () => (
  <Frame>
    <rect className={css.bar} x="22" y="6" width="84" height="60" rx="12" />
    <rect className={css.hit} x="27" y="11" width="74" height="20" rx="8" />
    <Share x={39} y={21} size={13} />
    <text className={css.hitText} x="50" y="24.5">{L("공유", "Share")}</text>
    <path className={css.line} d="M34 43h50M34 55h38" />
  </Frame>
);

/** Safari before 26 on iPhone: 공유 in the middle of the bottom bar */
export const BottomShare = () => (
  <Frame>
    <path className={css.line} d="M14 12h60M14 22h40" />
    <path className={css.bar} d="M0 40h120v32H0z" />
    <path className={css.mark} d="M15 51l-5 5 5 5M34 51l5 5-5 5M84 51h9v10h-9zM104 51h8v10h-8z" />
    <Hit x={61} y={56} />
    <Share x={61} y={55.5} />
  </Frame>
);

/** iPad, and Chrome on iPhone: at the right end of the bar at the top */
export const TopShare = () => (
  <Frame>
    <path className={css.bar} d="M0 0h120v32H0z" />
    <rect className={css.field} x="12" y="7" width="74" height="18" rx="9" />
    <path className={css.line} d="M24 16h40" />
    <Hit x={104} y={16} />
    <Share x={104} y={15.5} />
    <path className={css.line} d="M14 46h60M14 57h40" />
  </Frame>
);

/** the share list */
export const AddRow = () => (
  <Frame>
    <rect className={css.bar} x="8" y="6" width="104" height="70" rx="12" />
    <path className={css.line} d="M20 18h44" />
    <rect className={css.hit} x="13" y="28" width="94" height="22" rx="8" />
    <text className={css.hitText} x="21" y="42.5" textLength={L(undefined, 64)} lengthAdjust="spacingAndGlyphs">{L("홈 화면에 추가", "Add to Home Screen")}</text>
    <path className={css.hitLine} d="M90 34h10v10H90zM95 36.5v5M92.5 39h5" />
    <path className={css.line} d="M20 61h52" />
  </Frame>
);

/** the last window */
export const AddButton = () => (
  <Frame>
    <rect className={css.bar} x="8" y="6" width="104" height="70" rx="12" />
    <rect className={css.hit} x="76" y="11" width="31" height="17" rx="8.5" />
    <text className={css.hitText} x="91.5" y="23" textAnchor="middle">{L("추가", "Add")}</text>
    <image href="/icon-192.png" x="16" y="34" width="20" height="20" />
    <text className={css.text} x="43" y="47.5">whatev</text>
    <path className={css.line} d="M18 65h36" />
    <rect className={css.on} x="84" y="60" width="19" height="11" rx="5.5" />
    <circle cx="97.5" cy="65.5" r="4" fill="#fff" />
  </Frame>
);
