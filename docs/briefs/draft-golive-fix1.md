diff --git a/src/modules/organiser/p3/v2/NightBody.tsx b/src/modules/organiser/p3/v2/NightBody.tsx
index ea1a1b000..f88d9aa00 100644
--- a/src/modules/organiser/p3/v2/NightBody.tsx
+++ b/src/modules/organiser/p3/v2/NightBody.tsx
@@ -67,6 +67,7 @@ const oneOffDraftRows = (tree: PTree, prog: Programme | undefined): DraftSession
 /** The class cards a view of a draft draws, in its order: the every tab, a one-off, or one night. */
 export const draftRows = (ws: EventWorkspace, view: 'every' | 'oneOff' | 'night', prog: Programme | undefined): DraftSession[] =>
   view === 'every' ? shownRows(seriesRows(seriesTree(ws))) : view === 'oneOff' ? oneOffDraftRows(seriesTree(ws), prog) : prog ? shownRows(draftsOf(prog)) : [];
+const DATE_ONLY = 'Open and save this class';
 /** The cards that stop go live, by index: no start time (on the date or on the event), an end equal to the start, or a class the event itself does not have. */
 export function badClassesOf(rows: readonly DraftSession[], tree: PTree, classMissing: boolean): BadClass[] {
   return rows.flatMap((r, index): BadClass[] => {
@@ -74,7 +75,7 @@ export function badClassesOf(rows: readonly DraftSession[], tree: PTree, classMi
     const it = itemOfRow(tree, r);
     if (!r.start || (it && !it.start)) return [{ index, noStart: true }];
     if (r.start === r.end || (it && it.start === it.end)) return [{ index, noStart: false }];
-    return classMissing && addedIdOf(r) && !it ? [{ index, noStart: false, words: 'Open and save this class' }] : [];
+    return classMissing && addedIdOf(r) && !it ? [{ index, noStart: false, words: DATE_ONLY }] : [];
   });
 }
 
@@ -220,12 +221,14 @@ export function NightBody({ ws, date, busy, onSave, onBack, onOpenTickets, onCha
   const leftVenue = useLeftWords('where');
   /** What a missing venue or class on a draft must be saved to: the event, never this one date. */
   const venueToEvent = draft && (oneOff || !!leftVenue);
+  // The check found no class on the event: either the red add button, or a card that is on this date only.
+  const classMissing = !!noClass || left.places.some((p) => p.words === DATE_ONLY);
   const rowToEvent = (r: DraftSession | null): boolean => {
     if (!draft) return false;
-    if (!r) return oneOff || !!noClass;
+    if (!r) return oneOff || classMissing;
     if (oneOff) return true;
     const it = itemOfRow(usualTree, r);
-    return !!it && (!it.start || it.start === it.end);
+    return it ? !it.start || it.start === it.end : classMissing && !!addedIdOf(r);
   };
   const eventMode = oneOff ? 'oneOff' as const : 'usual' as const;
   const eventLabel = savedLabel(eventMode, long);
@@ -284,7 +287,8 @@ export function NightBody({ ws, date, busy, onSave, onBack, onOpenTickets, onCha
   };
   const onRemove = async (row: DraftSession) => {
     if (!row.original) { setEditing(null); return; }
-    const item = oneDraft ? itemOfRow(usualTree, row) : null;
+    // A class the check refuses is on the event: taking it off one date would leave it there.
+    const item = oneDraft || rowToEvent(row) ? itemOfRow(usualTree, row) : null;
     if (item) { if (await saveToEvent(removeSession(usualTree, item.key))) setEditing(null); return; }
     if (await save(original.map((r) => (r.key === row.key ? { ...r, removed: true } : r)))) setEditing(null);
   };
@@ -443,7 +447,7 @@ export function NightBody({ ws, date, busy, onSave, onBack, onOpenTickets, onCha
       {editing && (
         <SessionSheetV2 row={editing.row} count={flags.organiserMatchEventPage ? running : rows.length} ctx={rowToEvent(editing.row) ? 'usual' : 'night'} dayLabel={flags.organiserMatchEventPage ? shortDay(date.occurrence_date) : long}
           invite={{ occurrenceId: date.id, eventName: s.name ?? 'the event', dateLabel: long, canForwardItem: flags.organiserTeachersForward && !oneOff && laterNights(ws.dates, date, today).length > 0 }}
-          notRunning={flags.organiserMatchEventPage && !oneDraft && editing.row?.original && !blocked ? { running: !editing.row.removed, dateLabel: shortDay(date.occurrence_date), onToggle: (r) => void toggleRunning(r) } : undefined}
+          notRunning={flags.organiserMatchEventPage && !oneDraft && editing.row?.original && !rowToEvent(editing.row) && !blocked ? { running: !editing.row.removed, dateLabel: shortDay(date.occurrence_date), onToggle: (r) => void toggleRunning(r) } : undefined}
           rooms={flags.organiserMatchEventPage && editing.row?.original && roomList.length ? { options: roomList.map((x) => x.name), value: roomOf(editing.row), onChange: () => undefined, fixedWhy: SES.roomKept } : undefined}
           onDone={(r) => void onDone(r)} onRemove={(r) => void onRemove(r)} onClose={() => { setProblem(null); setEditing(null); }} />
       )}
diff --git a/src/modules/organiser/p3/v2/__tests__/draftPutLive.test.tsx b/src/modules/organiser/p3/v2/__tests__/draftPutLive.test.tsx
index 983d4ee0c..74ca06e4e 100644
--- a/src/modules/organiser/p3/v2/__tests__/draftPutLive.test.tsx
+++ b/src/modules/organiser/p3/v2/__tests__/draftPutLive.test.tsx
@@ -129,6 +129,23 @@ describe('what a draft is missing is saved to the event the check reads', () =>
     expect(kinds()).toEqual(['series.set_program']);
     expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ added_session_id: 'a1', removed: true })]);
   });
+  it('weekly night: a class on the date only is saved to the event, then leaves the date', async () => {
+    h.prog = { sessions: [{ added_session_id: 'a1', type: 'class', title: 'Date class', start_time: '19:00:00', end_time: '20:00:00', level_keys: [] }] };
+    set('session'); show({ dates: ['2026-12-25'], items: false });
+    fireEvent.click(await screen.findByTestId('nn-block-0'));
+    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
+    await waitFor(() => expect(h.saveDate).toHaveBeenCalledTimes(1));
+    expect(kinds()).toEqual(['series.set_program']);
+    expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ added_session_id: 'a1', removed: true })]);
+  });
+  it('weekly night: Remove on a class with no start time takes it off the event, not one date', async () => {
+    set('session'); show({ start: null });
+    await waitFor(() => expect(red()).toEqual(['class:0']));
+    fireEvent.click(screen.getByTestId('nn-block-0'));
+    fireEvent.click(screen.getByRole('button', { name: /remove/i }));
+    await waitFor(() => expect(kinds()).toEqual(['series.set_program']));
+    expect(h.saveDate).not.toHaveBeenCalled();
+  });
   it.each([['one_off', ['2026-12-31']], ['recurring', ['2026-12-25']]])('%s: the venue goes to the event', async (format, dates) => {
     set('venue'); show({ format, dates });
     fireEvent.click(screen.getByTestId('nb-chip-venue'));
