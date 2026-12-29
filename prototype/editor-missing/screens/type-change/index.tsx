// MOCKUP ONLY. The REAL admin editor page; the Type row is placed into its real "Admin only" card.
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Route, Routes, useParams } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { EditorV2 } from '@/modules/organiser/p3/v2/EditorV2';
import { RepeatSheetV2 } from '@/modules/organiser/p3/v2/RepeatSheetV2';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { londonTodayKey } from '@/lib/londonDate';
import '../admin-editor/answers';
import { TypeRow, TypeSheets, type EventType, type TypeStep } from './TypeChange';
import { TYPES, seriesIdOf, type Case } from './data';

function useAdminCard(): Element | null {
  const [card, setCard] = useState<Element | null>(null);
  useEffect(() => {
    const find = () => setCard(document.querySelector('[data-testid="admin-only"] .card'));
    find();
    const o = new MutationObserver(find);
    o.observe(document.body, { childList: true, subtree: true });
    return () => o.disconnect();
  }, []);
  return card;
}

function Type({ c, ws }: { c: Case; ws: EventWorkspace }) {
  const today = londonTodayKey();
  const [step, setStep] = useState<TypeStep>(c.step);
  const [type, setType] = useState<EventType>(c.festival ? 'festival' : c.oneOff ? 'oneoff' : 'repeats');
  const card = useAdminCard();
  useEffect(() => { card?.scrollIntoView({ block: 'center' }); }, [card]);
  const live = ws.dates.filter((d) => d.lifecycle_status !== 'cancelled');
  const coming = live.filter((d) => d.occurrence_date >= today).map((d) => ({ id: d.id, date: d.occurrence_date, booked: (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0) }));
  if (ws.dates.length > 0 && live.length === 0) return null;
  const close = () => setStep({ kind: 'closed' });
  return (
    <div className="ev2">
      {card && createPortal(<TypeRow type={type} onOpen={() => setStep({ kind: 'choose' })} />, card)}
      <TypeSheets type={type} coming={coming} dateCount={ws.dates.length} today={today} step={step} onStep={setStep}
        onSave={(to) => { setType(to); close(); }} />
      {step.kind === 'repeat' && (
        <RepeatSheetV2 ws={ws} day={6} endedOn={null} startDate={c.dates[0].date} today={today}
          onSave={(async () => { setType('repeats'); close(); return true; }) as never} onClose={close} />
      )}
    </div>
  );
}

function Scene({ c }: { c: Case }) {
  const { seriesId } = useParams<{ seriesId: string }>();
  const ws = useEventWorkspace(seriesId);
  if (!ws.data) return <p style={{ padding: 24 }}>Loading the event&hellip;</p>;
  return (
    <>
      <EditorV2 ws={ws.data} />
      <Type c={c} ws={ws.data} />
    </>
  );
}

export const cases = TYPES.map((c) => ({ id: c.id, label: c.label }));

export function entry(caseId: string): string {
  return `/account/p3/events/${seriesIdOf(caseId)}?tab=every`;
}

export function render(caseId: string): ReactNode {
  const c = TYPES.find((x) => x.id === caseId);
  if (!c) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  return (
    <SiteFrame>
      <Routes>
        <Route path="/account/p3" element={<R4Shell />}>
          <Route path="events/:seriesId" element={<Scene c={c} />} />
        </Route>
        <Route path="*" element={<p style={{ padding: 24 }}>Left the drawing.</p>} />
      </Routes>
    </SiteFrame>
  );
}

export default { cases, render, entry };
