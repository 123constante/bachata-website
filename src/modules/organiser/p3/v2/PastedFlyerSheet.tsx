import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { londonTodayKey } from '@/lib/londonDate';
import { uploadEventPicture } from '@/modules/organiser/events/media';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { FLYER_ACCEPT } from '@/modules/organiser/shared/flyerModel';
import { upsertCommand } from '@/modules/organiser/shared/seriesCommands';
import { dateDetailQueryKey, fetchDateDetail } from '@/modules/organiser/shared/selfServeApi';
import { upcomingOf, type WriteStep } from './editorModel';
import type { OnSave } from './WhenSheet';
import { V2 } from './copy';
import { SAVED_TEXT } from './saveNow';
import { FlyerFromAdmin, type FromAdminStatus } from './FlyerFromAdmin';
import { useAllComing } from './useWhenDates';
import { holdPasted, PASTED_PARAM, usePastedFlyer } from './pastedFlyer';

function usePicture(file: File | null): string {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

/** The drawn sheet plus the file picker behind "Choose picture". */
function Sheet({ file, lost, choose, current, night, status, onUse, onClose }: ReturnType<typeof usePastedFlyer> & { current: boolean; night?: string; status: FromAdminStatus; onUse: () => void; onClose: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const picture = usePicture(file);
  if (!file && !lost) return null;
  return (
    <>
      <FlyerFromAdmin picture={picture} current={current} night={night} status={file ? status : 'lost'} onUse={onUse} onClose={onClose} onPick={() => picker.current?.click()} />
      <input ref={picker} type="file" accept={FLYER_ACCEPT} hidden data-testid="pasted-file" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );
}

/**
 * ?pasted=1 on an existing event: the flyer sheet. With &night=<date id> on a repeating event or course it is for that night only,
 * and a night that is not a coming, not cancelled date (or not loaded yet) shows no sheet and saves nothing. Mounted only for someone who may edit the event; saves with the editor's own save.
 */
export function PastedFlyer({ ws, saveNow }: { ws: EventWorkspace; saveNow: OnSave }) {
  const [params, setParams] = useSearchParams();
  const on = params.get(PASTED_PARAM) === '1';
  // read once: moving to another night while the picture is on its way must not change what it is for
  const [nightId] = useState(() => params.get('night'));
  const oneNight = nightId !== null && ws.series.format !== 'one_off' && ws.series.format !== 'festival';
  const all = useAllComing(ws, londonTodayKey()).ws;
  const night = oneNight ? upcomingOf(all?.dates ?? [], londonTodayKey()).find((d) => d.id === nightId && d.lifecycle_status !== 'cancelled') : undefined;
  const got = usePastedFlyer(on);
  const uid = useAuth().user?.id;
  const { isAdmin } = useIsAdmin();
  const qc = useQueryClient();
  const [status, setStatus] = useState<FromAdminStatus>('ready');
  // the night the save was sent for: cancelled meanwhile, the sheet stays and says it is not saved
  const [sentFor, setSentFor] = useState(night);
  const sending = useRef(false);
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  // the upload takes a while and the event may be read again meanwhile: save against the newest version
  const wsNow = useRef({ ws, night });
  useEffect(() => { wsNow.current = { ws, night }; });
  const close = () => {
    if (sending.current) return;
    setParams((p) => { const n = new URLSearchParams(p); n.delete(PASTED_PARAM); return n; }, { replace: true, preventScrollReset: true });
  };
  const use = async () => {
    if (!got.file || sending.current) return;
    sending.current = true;
    setStatus('saving');
    setSentFor(night);
    try {
      if (uploaded.current?.file !== got.file) uploaded.current = { file: got.file, url: await uploadEventPicture(ws.series.id, got.file) };
      const url = uploaded.current.url;
      const { ws: { series: s, dates }, night: one } = wsNow.current;
      if (oneNight && !one) throw new Error('night_gone'); // cancelled meanwhile: never the whole event instead
      const steps: WriteStep[] = [];
      const before: Parameters<OnSave>[1] = [];
      // One night: that date only. A one-off keeps its flyer on its date and on the event, as the night page saves it.
      const date = one ?? (s.format === 'one_off' ? dates.find((d) => d.lifecycle_status !== 'cancelled') : undefined);
      if (date) {
        const d = await qc.fetchQuery({ queryKey: dateDetailQueryKey(date.id, uid), queryFn: () => fetchDateDetail(date.id, isAdmin ? 'admin' : 'organiser') });
        steps.push({ part: V2.flyer, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: { cover_image_url: url } }, order: 1, ...(one ? {} : { together: true }) });
        before.push({ cover_image_url: d.coverImageOverride });
      }
      if (!one) {
        steps.push({ part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url }), order: date ? 2 : 1, ...(date ? { together: true } : {}) });
        before.push({ name: s.name ?? '', default_cover_image_url: s.default_cover_image_url ?? null });
      }
      const r = await saveNow(steps, before, SAVED_TEXT);
      sending.current = false;
      if (r.ok) { setStatus('ready'); close(); } else setStatus('failed');
    } catch { setStatus('failed'); } finally { sending.current = false; }
  };
  const shown = night ?? (status === 'ready' ? undefined : sentFor);
  if (!on || (oneNight && !shown)) return null;
  const current = !!ws.series.default_cover_image_url || !!shown?.override_keys.includes('cover_image_url');
  return <Sheet {...got} current={current} night={shown?.occurrence_date} status={status} onUse={() => void use()} onClose={close} />;
}

/** ?pasted=1 on the create address: the picture waits for the form. Only a picture that did not arrive shows a sheet. */
export function PastedForCreate() {
  const [params] = useSearchParams();
  // the questions before the form drop the param from the address, so it is read once
  const [on, setOn] = useState(() => params.get(PASTED_PARAM) === '1');
  const got = usePastedFlyer(on);
  const { file } = got;
  useEffect(() => { if (file) holdPasted(file); }, [file]);
  useEffect(() => () => holdPasted(null), []);
  if (!on || file) return null;
  return <Sheet {...got} current={false} status="lost" onUse={() => undefined} onClose={() => setOn(false)} />;
}
