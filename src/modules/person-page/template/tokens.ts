// Person page template tokens (ARC docs/person-page/ARC.md, "Tokens"). The ONLY file that holds a hex.
// Sizes are explicit px: the phone html font-size is ~13.5px, so rem would render small.
export const tokens = {
  ground: '#EEF1F5',
  card: { bg: '#FFFFFF', border: '#D5DBE3', radius: 10 },
  rowLine: '#E5E9EE',
  ink: '#111827',
  muted: '#4B5563',
  sub: '#374151',
  accent: '#0A6B57',
  accentHover: '#084F41',
  onAccent: '#FFFFFF',
  onAccentSmall: '#D3F0E7',
  chip: { bg: '#E1F3EE', ink: '#0A4F41', radius: 999, size: 12, weight: 600 },
  flagChip: { border: '#6B7280', radius: 4, size: 10.5, weight: 700 },
  label: { size: 10.5, tracking: '0.06em', weight: 600, transform: 'uppercase' },
  fonts: { body: 'Inter, sans-serif', heading: "'Space Grotesk', sans-serif" },
  photo: 104,
  photoRing: 3,
  tap: 44,
  tabGap: 6,
  maxWidth: 480,
} as const;

export type Tokens = typeof tokens;
