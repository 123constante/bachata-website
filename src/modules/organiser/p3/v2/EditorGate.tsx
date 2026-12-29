import { Suspense, useState, type ReactNode } from 'react';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { KeptForward } from '@/modules/organiser/p3/onboarding/gate';
import { hasEditor } from '@/modules/organiser/p3/v2/editorModel';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { firstDayOf } from '../festival/festivalModel';
import { EditorV2 } from './EditorV2';

const FestivalAdminPage = lazyWithRetry(() => import('../festival/FestivalAdminPage').then((m) => ({ default: m.FestivalAdminPage })));
const CourseOpen = lazyWithRetry(() => import('../new/course/CourseJourney').then((m) => ({ default: m.CourseOpen })));

/** A course that is still a draft carries on in its own screens, and stays there for the result after Publish. */
function Editor({ ws }: { ws: EventWorkspace }) {
  const [making] = useState(ws.series.format === 'course' && ws.series.lifecycle_status === 'draft');
  const editor = <EditorV2 ws={ws} />;
  return making ? <Suspense fallback={null}><CourseOpen ws={ws} other={editor} /></Suspense> : editor;
}

/**
 * Editor v2 gate (flag organiserEditorV2, mounted only while it is on): weekly, one-off, course and festival
 * events get the editor; every other one (a festival's own series) gets `fallback`, today's screen. `editor` replaces EditorV2 for the v2 formats (the /edit route passes the redirect to the event page).
 * An admin on a festival gets the festival page instead; everyone else keeps the editor.
 */
export function R4EditorGate({ fallback, editor }: { fallback: ReactNode; editor?: ReactNode }) {
  const { isAdmin } = useIsAdmin();
  return (
    <WorkspaceGate>
      {(ws) => (hasEditor(ws.series) ? <>
        {/* keptVenuePick (P536): back from the checklist with a kept Details / Prices edit, on to that screen */}
        <KeptForward key={`kept-${ws.series.id}`} seriesId={ws.series.id} />
        {editor ?? (isAdmin && ws.series.format === 'festival' && firstDayOf(ws)
          ? <Suspense fallback={null}><FestivalAdminPage key={ws.series.id} ws={ws} /></Suspense>
          : <Editor key={ws.series.id} ws={ws} />)}
      </> : <>{fallback}</>)}
    </WorkspaceGate>
  );
}
