/** Decorative SVGs for the Eid al-Fitr theme. All are aria-hidden. */

type P = { className?: string };

export function Lantern({ className = "" }: P) {
  return (
    <svg viewBox="0 0 48 120" className={className} aria-hidden>
      <path d="M24 0v22" stroke="#c98a12" strokeWidth="2" />
      <path d="M17 26h14l3-6H14z" fill="#e0a21a" />
      <path d="M14 26h20l5 14v36l-5 12H14L9 76V40z" fill="#f6b21b" stroke="#c98a12" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 30c-9 6-11 24-11 42 0 6 4 10 11 14 7-4 11-8 11-14 0-18-2-36-11-42z" fill="#fff0b8" opacity=".85" />
      <path d="M24 30v56M13 56h22" stroke="#c98a12" strokeWidth="1.5" />
      <path d="M13 88h22l-3 8H16z" fill="#e0a21a" />
      <circle cx="24" cy="100" r="3" fill="#c98a12" />
      <path d="M24 103v14" stroke="#c98a12" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Star4({ className = "" }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor" />
    </svg>
  );
}

export function Crescent({ className = "" }: P) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path d="M32 4a20 20 0 1 0 12 32A17 17 0 0 1 32 4z" fill="currentColor" />
    </svg>
  );
}

/** Outlined heart that follows section titles. */
export function HeartOutline({ className = "" }: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5c0 6.1-8 11-8 11z" />
    </svg>
  );
}

export function HeartFilled({ className = "" }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5c0 6.1-8 11-8 11z" fill="currentColor" />
    </svg>
  );
}

export function Leaves({ className = "" }: P) {
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden>
      <path d="M10 140C6 100 18 60 52 38c4 38-8 72-42 102z" fill="#5f8f26" />
      <path d="M44 140c-4-34 6-62 36-80 6 32-6 62-36 80z" fill="#7aa836" />
      <path d="M84 140c-2-24 6-42 26-54 2 22-6 42-26 54z" fill="#98c04a" />
      <path d="M10 140C14 110 26 84 52 38" stroke="#3f6a14" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function Mosque({ className = "" }: P) {
  return (
    <svg viewBox="0 0 220 150" className={className} aria-hidden>
      <g fill="currentColor">
        <path d="M110 18c-22 14-34 34-34 56h68c0-22-12-42-34-56z" />
        <rect x="108" y="6" width="4" height="14" />
        <rect x="60" y="74" width="100" height="62" />
        <rect x="26" y="52" width="14" height="84" /><path d="M26 52l7-26 7 26z" />
        <rect x="180" y="52" width="14" height="84" /><path d="M180 52l7-26 7 26z" />
        <path d="M44 100c0-14 12-22 22-22v58H44zM176 100c0-14-12-22-22-22v58h22z" />
      </g>
      <g fill="#fff4c8">
        <path d="M96 136v-26a14 14 0 0 1 28 0v26z" />
        <path d="M68 136v-18a8 8 0 0 1 16 0v18zM136 136v-18a8 8 0 0 1 16 0v18z" />
      </g>
    </svg>
  );
}

export function Hanger({ className = "" }: P) {
  return (
    <svg viewBox="0 0 48 32" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M24 12a5 5 0 1 0-5-5" />
      <path d="M24 12v4L4 28h40L24 16" />
    </svg>
  );
}
