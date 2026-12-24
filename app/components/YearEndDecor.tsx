/**
 * Drawings for the 연말 theme: a snowy village above the month, little touches on
 * special days, and a lantern by today's schedule. Plain SVG, so they look the same
 * on every device (emoji differ from phone to phone).
 */
import css from "./YearEndDecor.module.css";

function Pine({ className, lights = true }: { className?: string; lights?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 60 92" aria-hidden>
      <rect x="27" y="78" width="6" height="12" rx="1" fill="#6b4630" />
      <path d="M30 3 L47 32 H39 L53 55 H44 L58 80 H2 L16 55 H7 L21 32 H13 Z" fill="#2f6b4f" />
      <path d="M30 3 L40 20 Q35 17 30 21 Q25 17 20 20 Z" fill="#fff" />
      <path d="M21 32 Q30 38 39 32 L43 39 Q30 44 17 39 Z" fill="#fff" opacity="0.92" />
      <path d="M16 55 Q30 62 44 55 L48 62 Q30 68 12 62 Z" fill="#fff" opacity="0.92" />
      <path d="M2 80 Q30 86 58 80 L58 82 Q30 90 2 82 Z" fill="#fff" />
      {lights && (
        <g fill="#ffd27a">
          <circle cx="24" cy="28" r="1.6" />
          <circle cx="35" cy="47" r="1.6" />
          <circle cx="22" cy="50" r="1.6" />
          <circle cx="40" cy="70" r="1.6" />
          <circle cx="18" cy="73" r="1.6" />
          <circle cx="30" cy="66" r="1.6" />
        </g>
      )}
    </svg>
  );
}

function House({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 92" aria-hidden>
      <rect x="82" y="12" width="11" height="22" fill="#7a4a33" />
      <path d="M80 12 Q87 6 95 12 Z" fill="#fff" />
      <rect x="18" y="40" width="84" height="48" rx="2" fill="#9a6544" />
      <path d="M18 54 H102 M18 68 H102" stroke="#86553a" strokeWidth="1.5" />
      <path d="M6 46 L60 10 L114 46 Z" fill="#6b3f2a" />
      <path d="M4 46 L60 7 L116 46 Q104 41 96 47 Q84 39 72 46 Q60 39 50 47 Q38 39 26 46 Q16 41 4 48 Z" fill="#fff" />
      <rect x="28" y="56" width="22" height="18" rx="2" fill="#ffcf6b" />
      <path d="M39 56 V74 M28 65 H50" stroke="#9a6544" strokeWidth="2" />
      <rect x="70" y="56" width="22" height="18" rx="2" fill="#ffcf6b" />
      <path d="M81 56 V74 M70 65 H92" stroke="#9a6544" strokeWidth="2" />
      <rect x="53" y="62" width="14" height="26" rx="2" fill="#5a3522" />
      <path d="M12 88 Q60 82 108 88 L108 92 H12 Z" fill="#fff" />
    </svg>
  );
}

function Snowman({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 54 72" aria-hidden>
      <path d="M10 40 L2 32 M44 40 L52 31" stroke="#6b4630" strokeWidth="2" strokeLinecap="round" />
      <circle cx="27" cy="53" r="16" fill="#fff" stroke="#e8dfe6" />
      <circle cx="27" cy="27" r="11" fill="#fff" stroke="#e8dfe6" />
      <rect x="18" y="10" width="18" height="5" rx="2" fill="#d13a3a" />
      <path d="M20 11 Q27 -2 34 11 Z" fill="#d13a3a" />
      <circle cx="27" cy="2.5" r="2.5" fill="#fff" />
      <path d="M17 35 Q27 40 37 35 L37 39 Q27 44 17 39 Z" fill="#d13a3a" />
      <rect x="32" y="37" width="5" height="11" rx="2" fill="#d13a3a" />
      <circle cx="23" cy="25" r="1.4" fill="#3a2622" />
      <circle cx="31" cy="25" r="1.4" fill="#3a2622" />
      <path d="M27 28 L33 30 L27 30.5 Z" fill="#f08a3c" />
      <circle cx="27" cy="49" r="1.5" fill="#3a2622" />
      <circle cx="27" cy="56" r="1.5" fill="#3a2622" />
    </svg>
  );
}

/** Rolling snow along the bottom of a box. */
export function Drift({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden>
      <path d="M0 22 Q50 6 110 18 T230 14 T340 20 T400 12 V40 H0 Z" fill="#fff" />
    </svg>
  );
}

/** The village above the month: sky, falling snow, pines, a house and a snowman on the hill. */
export function Scene() {
  return (
    <div className={css.scene} aria-hidden>
      <span className={css.snow} />
      <Pine className={`${css.pine} ${css.pineL1}`} />
      <Pine className={`${css.pine} ${css.pineL2}`} lights={false} />
      <Pine className={`${css.pine} ${css.pineR1}`} lights={false} />
      <Pine className={`${css.pine} ${css.pineR2}`} />
      <House className={css.house} />
      <Snowman className={css.snowman} />
      <svg className={css.hills} viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden>
        <path d="M0 30 Q60 12 130 26 T260 22 T400 18 V60 H0 Z" fill="#fbf4f1" opacity="0.7" />
        <path d="M0 40 Q80 22 170 36 T330 32 T400 30 V60 H0 Z" fill="#fbf4f1" />
      </svg>
    </div>
  );
}

/** A red bow tied on top of a card. */
function Bow() {
  return (
    <svg className={css.bow} viewBox="0 0 64 30" aria-hidden>
      <path d="M2 12 H62" stroke="#c8102e" strokeWidth="2.5" />
      <path d="M32 12 Q16 -4 12 8 Q10 18 32 12 Z" fill="none" stroke="#c8102e" strokeWidth="3" />
      <path d="M32 12 Q48 -4 52 8 Q54 18 32 12 Z" fill="none" stroke="#c8102e" strokeWidth="3" />
      <path d="M31 13 L22 28 M33 13 L42 28" stroke="#c8102e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="12" r="3.5" fill="#c8102e" />
    </svg>
  );
}

/** Touches on special days in the month: a bow and a tree at Christmas, snow on New Year's Day. */
export function DayDecor({ date }: { date: string }) {
  const md = date.slice(5);
  if (md === "12-25") {
    return (
      <>
        <Bow />
        <Pine className={css.dayTree} />
      </>
    );
  }
  if (md === "01-01") return <Drift className={css.dayDrift} />;
  return null;
}

/** By today's schedule: a pine sprig with berries, a glowing lantern and a gift, on snow. */
export function PanelDecor() {
  return (
    <span className={css.panel} aria-hidden>
      <Drift className={css.panelDrift} />
      <svg className={css.panelArt} viewBox="0 0 150 80" aria-hidden>
        {/* sprig and berries */}
        <path d="M4 70 L58 58" stroke="#2f6b4f" strokeWidth="2" />
        {[12, 22, 32, 42, 50].map((x, i) => (
          <path
            key={x}
            d={`M${x} ${68 - i * 2.4} l-6 -7 M${x} ${68 - i * 2.4} l-3 8`}
            stroke="#3f8a64"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
        <circle cx="56" cy="54" r="3.2" fill="#d13a3a" />
        <circle cx="61" cy="58" r="3.2" fill="#d13a3a" />
        <circle cx="54" cy="61" r="3" fill="#b8282e" />
        {/* lantern */}
        <circle cx="92" cy="7" r="5" fill="none" stroke="#4a3328" strokeWidth="2.5" />
        <path d="M80 18 H104 L100 12 H84 Z" fill="#4a3328" />
        <rect x="83" y="18" width="18" height="40" rx="2" fill="#ffd98a" />
        <rect x="83" y="18" width="18" height="40" rx="2" fill="none" stroke="#4a3328" strokeWidth="3" />
        <path d="M92 18 V58" stroke="#4a3328" strokeWidth="1.5" opacity="0.5" />
        <path d="M92 32 Q87 40 92 46 Q97 40 92 32 Z" fill="#ff9a3c" />
        <path d="M78 58 H106 V64 H78 Z" fill="#4a3328" />
        {/* gift */}
        <rect x="108" y="44" width="34" height="26" rx="2" fill="#e8584f" />
        <rect x="106" y="38" width="38" height="9" rx="2" fill="#f06b62" />
        <rect x="122" y="38" width="6" height="32" fill="#c8102e" />
        <path d="M125 38 Q112 26 116 36 Z M125 38 Q138 26 134 36 Z" fill="none" stroke="#c8102e" strokeWidth="2.5" />
      </svg>
    </span>
  );
}
