/**
 * startOrganiserGate (dancer first, then organiser): a signed-in person with no finished dancer profile
 * is sent to the live Finish screen BEFORE the who step, and comes back to /start-organiser. Kept in
 * memory only (nothing is typed before the gate, owner decision): it marks the who step "Step 2 of 2".
 * Keyed by user id and cleared on sign-out, so a second person on the same tab never sees "Step 2 of 2".
 */
let sentToFinishFor: string | null = null;

export const markSentToFinish = (userId: string | null | undefined): void => {
  if (userId) sentToFinishFor = userId;
};
export const wasSentToFinish = (userId: string | null | undefined): boolean => Boolean(userId) && sentToFinishFor === userId;
/** Sign-out (and tests). */
export const resetStartOrganiserGate = (): void => { sentToFinishFor = null; };
