import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { isNetworkFailure } from '@/modules/organiser/shared/selfServeErrors';
import { newIdempotencyKey } from '@/modules/organiser/shared/seriesCommands';
import type { PeopleRole } from '@/modules/organiser/shared/programmeModel';
import type { PickerRow } from '@/modules/organiser/dates/peoplePicker';
import type { AddState, PeoplePickerScreenProps } from './PeoplePickerScreen';

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };
type Answer = { status: 'added'; profile_id: string; name: string } | { status: 'same_name'; matches: { profile_id: string; name: string }[] };

/** The id a name is sent with IS the new person's id, so a retry (also after the picker was closed) never makes a second person. */
const requestIds = new Map<string, string>();

/** Admin adds a teacher or DJ by name. The picker props that turn the add row on; {} for everyone else, whose picker stays as it is. */
export function useAddPerson(role: PeopleRole, onAdded: (row: PickerRow) => void): Pick<PeoplePickerScreenProps, 'onAdd' | 'onAddAnyway' | 'addState' | 'addName' | 'sameNames'> {
  const { isAdmin } = useIsAdmin();
  const qc = useQueryClient();
  const [now, setNow] = useState<{ state: AddState; name: string; same: PickerRow[] }>({ state: 'idle', name: '', same: [] });
  const going = useRef(false);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  if (!isAdmin || (role !== 'teaching' && role !== 'djing')) return {};

  const send = async (name: string, confirm: boolean) => {
    if (going.current) return;
    going.current = true;
    const key = `${role}|${name}`;
    const id = requestIds.get(key) ?? newIdempotencyKey();
    requestIds.set(key, id);
    setNow((n) => ({ state: 'saving', name, same: n.name === name ? n.same : [] }));
    try {
      const { data, error } = await (supabase as unknown as UntypedRpc).rpc('admin_add_named_person_v1', { p_role: role, p_name: name, p_request_id: id, p_confirm_same_name: confirm });
      if (error) throw error;
      const a = data as Answer | null;
      if (a?.status === 'same_name') {
        setNow({ state: 'idle', name, same: a.matches.map((m) => ({ id: m.profile_id, name: m.name, sublabel: '', avatarUrl: null })) });
      } else if (a?.status === 'added') {
        requestIds.delete(key);
        void qc.invalidateQueries({ queryKey: ['organiser-people-picker'] });
        void qc.invalidateQueries({ queryKey: ['organiser-people-browse'] });
        setNow({ state: 'idle', name: '', same: [] });
        // Back was tapped meanwhile: the person is on the site and found by the search, but nothing joins the line-up unasked.
        if (open.current) onAdded({ id: a.profile_id, name: a.name, sublabel: '', avatarUrl: null });
      } else throw new Error('unexpected answer');
    } catch (e) {
      const offline = isNetworkFailure(e) || (typeof navigator !== 'undefined' && navigator.onLine === false);
      setNow((n) => ({ ...n, state: offline ? 'offline' : 'failed' }));
    } finally { going.current = false; }
  };
  return { onAdd: (name) => void send(name, false), onAddAnyway: (name) => void send(name, true), addState: now.state, addName: now.name, sameNames: now.same };
}
