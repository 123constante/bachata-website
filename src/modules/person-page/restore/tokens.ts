/**
 * Dancer-restore tokens, copied from docs/design/dancer-restore/SPEC.md (390x844 computed styles).
 * Deliberately NOT template/tokens.ts: that file differs and must not be edited or reused here.
 */
export const rt = {
  ink: '#F1F4FA',           // rgb(241, 244, 250)
  accentText: '#FFB84D',    // rgb(255, 184, 77): Back / Share, headings
  accent: '#FFA600',        // rgb(255, 166, 0)
  onAccent: '#0B1426',      // rgb(11, 20, 38)
  mute: '#9DAAC4',          // rgb(157, 170, 196): small helper text
  soft: '#BAC4D8',          // rgb(186, 196, 216)
  status: '#8F9BB5',        // rgb(143, 155, 181): "Link copied" line
  rule: 'rgba(255, 255, 255, 0.08)',
  copyBox: { bg: 'rgba(255, 255, 255, 0.05)', border: 'rgba(255, 255, 255, 0.14)', radius: 12, padX: 12, padY: 10, marginX: 12, marginBottom: 4, gap: 4 },
  rowHeight: 44,            // div.row1 and button.act height
  actGap: 4,
  fonts: { body: '"Inter Variable", Inter, system-ui, sans-serif', heading: '"Space Grotesk", "Inter Variable", Inter, system-ui, sans-serif' },
  size: { act: 13, status: 12, copyLabel: 13, copyUrl: 15, copyHint: 12 },
} as const;
