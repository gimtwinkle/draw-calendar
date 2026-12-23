/** SVG filter that makes colored-pencil strokes grainy. Put one inside each ink <svg>. */
export const PENCIL_FILTER = "url(#pencil-grain)";

export default function PencilGrain() {
  return (
    <defs>
      <filter id="pencil-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" result="grain" />
        <feComposite in="SourceGraphic" in2="grain" operator="in" />
      </filter>
    </defs>
  );
}
