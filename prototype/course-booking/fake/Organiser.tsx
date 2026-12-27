// MOCKUP ONLY: the real edit screen on a made-up course; its Price box opens the drawn full-page screen.
import { useEffect, useState } from 'react';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { EventShell } from '@/modules/organiser/p3/v2/EventShell';
import { V2Toast, type V2ToastState } from '@/modules/organiser/p3/v2/V2Toast';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { EveryBody } from '../views/EveryBody';
import { CoursePricePage, priceBoxWords } from '../views/CoursePricePage';
import { classDatesOf, flipLink, keepDraft, saveValues, useDrawing, workspaceOf } from '../data';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Organiser() {
  const s = useDrawing();
  const [open, setOpen] = useState(s.kind !== 'org');
  const [toast, setToast] = useState<V2ToastState | null>(null);
  useEffect(() => { setOpen(s.kind !== 'org'); }, [s.kind]);
  const ws = workspaceOf(s) as unknown as EventWorkspace;
  return (
    <GlobalLayout>
      <div className="ev2 ev2-page v2-page ev2-look evs-page">
        <EventShell ws={ws} weekly every coming={[]} day="Tuesday" picked={undefined} onPick={() => {}} sheetLink={null} />
        <EveryBody ws={ws} day="Tuesday" coursePrice={priceBoxWords(s.values, s.link)} onOpenTickets={() => setOpen(true)} saveNow={async () => ({ ok: true, error: null })} />
      </div>
      {open && (
        <CoursePricePage
          key={s.kind}
          value={s.draft}
          saved={s.values}
          classDates={classDatesOf(s.done)}
          nextClass={s.done + 1}
          link={s.link}
          dropIn={s.dropIn}
          locked={s.locked}
          onDraft={keepDraft}
          onSave={async (v) => {
            await wait(500);
            if (s.kind === 'orgfail') return { ok: false, error: 'Not saved. Check your connection and try again. What you typed is still here.' };
            saveValues(v);
            setToast({ seq: Date.now(), text: 'Saved. Your page shows it now.' });
            return { ok: true, error: null };
          }}
          onLink={flipLink}
          onClose={() => setOpen(false)}
        />
      )}
      <V2Toast toast={toast} onDone={() => setToast(null)} />
    </GlobalLayout>
  );
}
