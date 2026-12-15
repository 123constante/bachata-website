/** Organisers sheet, event page look (flag organiserMatchEventPage). Words for ev-b3 O1 only. */
export const ORG = {
  title: 'Organisers',
  close: 'Close',
  back: 'Back',
  done: 'Done',
  mine: 'Your organiser page',
  mineTitle: 'Your organiser page stays on',
  mineWhy: 'It is how you run this event. To hand the event over, ask the team.',
  allOnTitle: 'All your organiser pages are on',
  allOnWhy: 'Every live organiser page you run is already linked. To add another organiser page, ask the Bachata Calendar team.',
  ask: 'Ask the team',
  askTitle: 'Ask the team',
  askWhy: 'This sends a message to the Bachata Calendar team.',
  askButton: 'WhatsApp the team',
  askMessage: (eventName: string) => `Hi! Please help with the organisers on my event: ${eventName}`,
  comesOff: (names: string[]) => `${names.join(', ')} comes off when you tap Done. Only the team can add them back.`,
  fallback: 'this event',
} as const;
