import type { ReactNode } from 'react';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { KeptForward } from '@/modules/organiser/p3/onboarding/gate';
import { isV2Format } from '@/modules/organiser/p3/v2/editorModel';
import { EditorV2 } from './EditorV2';

/**
 * Editor v2 gate (flag organiserEditorV2, mounted only while it is on): weekly, one-off, course and festival
 * events get the editor; every other one (a festival's own series) gets `fallback`, today's screen. `editor` replaces EditorV2 for the v2 formats (the /edit route passes the redirect to the event page).
 */
export function R4EditorGate({ fallback, editor }: { fallback: ReactNode; editor?: ReactNode }) {
  return (
    <WorkspaceGate>
      {(ws) => ((isV2Format(ws.series.format) || ws.series.format === 'course' || ws.series.format === 'festival') && !ws.series.festival_id ? <>
        {/* keptVenuePick (P536): back from the checklist with a kept Details / Prices edit, on to that screen */}
        <KeptForward key={`kept-${ws.series.id}`} seriesId={ws.series.id} />
        {editor ?? <EditorV2 key={ws.series.id} ws={ws} />}
      </> : <>{fallback}</>)}
    </WorkspaceGate>
  );
}
