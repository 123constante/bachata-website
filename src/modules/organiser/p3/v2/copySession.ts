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
  roomKept: 'A room cannot be changed for one date. This date keeps its room.',
  loseEdits: 'Your changes to this one will be lost. Tap again to mark it not running anyway.',
  skippedWhy: 'Not running on this date: bring it back to edit',
} as const;
