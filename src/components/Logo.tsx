import { PHASES, type PhaseId } from "../lib/time";

export const PHASE_COLOR: Record<PhaseId, string> = { asubuhi: "#FFC233", mchana: "#F58220", jioni: "#D8412F", usiku: "#5FA8D3" };
const O_X = [159, 474, 650, 759];

/** The b is a fork whose tines are Dar's towers, the d is a knife, the o's are plates. */
const FORK = "M0 14H4.7V54.3A1.7 1.7 0 0 0 8.1 54.3V0H12.8V54.3A1.7 1.7 0 0 0 16.2 54.3V24H20.9V54.3A1.7 1.7 0 0 0 24.3 54.3V7H29V160H0Z";

/**
 * The logotype keeps time: its four o's are morning, midday, sunset and night,
 * and the plate for the current hour in Dar is served.
 */
export function Wordmark({ phase, className }: { phase?: PhaseId; className?: string }) {
  return (
    <svg viewBox="0 0 1065 222" className={className} aria-hidden="true">
      {PHASES.map((p, i) => (
        <g key={p} stroke={PHASE_COLOR[p]} fill="none" strokeWidth="29">
          <circle cx={O_X[i]} cy="110" r="35.5" />
          {phase === p && <circle cx={O_X[i]} cy="110" r="10" fill={PHASE_COLOR[p]} stroke="none" />}
        </g>
      ))}
      <g fill="none" stroke="currentColor" strokeWidth="29">
        <circle cx="50" cy="110" r="35.5" />
        <path d="M232.500 160V60M232.500 104A29.500 29.500 0 0 1 291.500 104V160" />
        <circle cx="365" cy="110" r="35.5" />
        <path d="M400.500 60V170A35.500 35.500 0 0 1 337 191" />
        <path d="M599 14.500H595A33 33 0 0 0 562 47.500V160" />
        <circle cx="868" cy="110" r="35.5" />
        <path d="M1041.500 133.600A35.500 35.500 0 1 1 1050.500 110" />
      </g>
      <g fill="currentColor">
        <path d={FORK} />
        <path d="M533 60H599V85H533Z" />
        <path d="M889 160V34C889 14 901 0 918 0V160Z" />
        <path d="M927 60H956V160H927Z" />
        <path d="M987 100H1065V121H987Z" />
      </g>
      <circle cx="941.5" cy="27" r="19" fill="#F58220" />
    </svg>
  );
}

/** App icon: the b on its own. */
export function Mark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
      <rect width="200" height="200" fill="#0B1B33" />
      <g transform="translate(48 20)">
        <circle cx="54" cy="110" r="35.5" fill="none" stroke="#F58220" strokeWidth="29" />
        <circle cx="54" cy="110" r="10" fill="#FFC233" />
        <path d="M0 14H6V55A2.250 2.250 0 0 0 10.500 55V0H16.500V55A2.250 2.250 0 0 0 21 55V20H29V160H0Z" fill="#FBFFFE" />
      </g>
    </svg>
  );
}
