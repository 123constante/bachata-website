// Person page template tokens (ARC docs/person-page/ARC.md, "Tokens"). The ONLY file that holds a hex.
// Colours = owner set "4 Midnight" (2026-12-01).
// Sizes are explicit px: the phone html font-size is ~13.5px, so rem would render small.
export const tokens = {
  ground: '#0B1426',
  card: { bg: '#13203A', border: '#22314F', radius: 10 },
  rowLine: '#1D2B47',
  ink: '#F1F4FA',
  muted: '#8F9BB5',
  sub: '#BAC4D8',
  accent: '#FFA600',
  onAccent: '#0B1426',
  accentText: '#FFB84D',
  cardHead: { bg: '#1A2846', ink: '#FFB84D', line: '#22314F', small: '#BAC4D8' },
  chip: { bg: '#22314F', ink: '#FFD08A', radius: 999, size: 12, weight: 600 },
  flagChip: { border: '#BAC4D8', radius: 4, size: 10.5, weight: 700 },
  label: { size: 10.5, tracking: '0.06em', weight: 600, transform: 'uppercase' },
  fonts: { body: 'Inter, sans-serif', heading: "'Space Grotesk', sans-serif" },
  photo: 104,
  photoRing: 3,
  tap: 44,
  tabGap: 6,
  maxWidth: 480,
} as const;

export type Tokens = typeof tokens;
