/** Words for the new video sheet (flag organiserMatchEventPage). Kept out of v2/copy.ts on purpose. */
export const VID = {
  title: 'Video',
  close: 'Close',
  upload: '\u2B06 Upload from my phone',
  uploading: 'Uploading\u2026',
  add: 'Add',
  linkLabel: 'Video link',
  why: 'YouTube or Vimeo link, or a short clip up to 50 MB.',
  social: 'Instagram and TikTok links do not play here. Upload the video instead.',
  badLink: 'Paste a YouTube or Vimeo link.',
  wrongType: 'Choose a video file.',
  tooBig: (mb: string) => `That video is ${mb} MB. The limit is 50 MB. Please choose a shorter or smaller video.`,
  failed: 'The video did not upload. Try again, or paste a link.',
  different: 'Upload a different one',
  remove: 'Remove video',
  every: 'Same every week.',
  /** Helper line only: short form of the date words ("Fri 11 Dec"). */
  night: (dateWords: string) => `This changes ${dateWords.replace(/([A-Za-z]{3})[A-Za-z]*/g, '$1')} only.`,
  full: 'The gallery is full. Remove a picture first.',
  onEvery: 'Video is on every date.',
} as const;
