// MOCKUP ONLY: the real edit screen on a made-up course; its Price line opens the new sheet.
import { useState } from 'react';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { EveryBody } from '@/modules/organiser/p3/v2/EveryBody';
import { EventShell } from '@/modules/organiser/p3/v2/EventShell';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { CoursePriceSheet } from '../views/CoursePriceSheet';
import { kind, workspace } from '../data';

export default function Organiser() {
  const [open, setOpen] = useState(kind === 'admin');
  const sheet = open && (
    <CoursePriceSheet
      value={{ course: '64', oneClass: '10', late: 'upto', upTo: 3 }}
      classCount={8}
      link={workspace.series.default_ticket_url}
      onSave={async () => kind === 'orgfail' ? { ok: false, error: 'Not saved. Check your connection and try again. What you typed is still here.' } : { ok: true, error: null }}
      onLink={() => {}}
      onClose={() => setOpen(false)}
    />
  );
  return (
    <GlobalLayout>
      <div className="ev2 ev2-page v2-page ev2-look evs-page">
        <EventShell ws={workspace as unknown as EventWorkspace} weekly every coming={[]} day="Tuesday" picked={undefined} onPick={() => {}} sheetLink={null} />
        <EveryBody ws={workspace as unknown as EventWorkspace} day="Tuesday" onOpenTickets={() => setOpen(true)} saveNow={async () => ({ ok: true, error: null })} />
      </div>
      {sheet}
    </GlobalLayout>
  );
}
