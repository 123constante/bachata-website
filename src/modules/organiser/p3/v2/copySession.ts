/** Words for the session sheet's new look (flag organiserMatchEventPage). Kept out of copy.ts on purpose. */
export const SES = {
  close: 'Close',
  name: 'Name',
  addIt: 'Add it',
  publish: 'Publish change',
  changesOnly: (day: string) => `This changes ${day} only.`,
  notRunning: (day: string) => `Not running on ${day}`,
  runningAgain: (day: string) => `Running again on ${day}`,
  room: 'Room',
  removeThis: 'Remove this one',
  needOne: 'An event needs at least one class or party.',
} as const;
