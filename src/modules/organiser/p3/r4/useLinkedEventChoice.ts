import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { rowsOf } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { useEventChoice, type EventChoice } from './EventChoice';
import { EVENT_PARAM } from './eventChoiceModel';

/** The event choice for a screen a link can open: when the link names an event of a page that is not
 *  the selected one, that page and its events are used. The selection is never written. */
export function useLinkedEventChoice(): EventChoice {
  const c = useEventChoice();
  const home = useP3Home();
  const [params] = useSearchParams();
  const urlId = params.get(EVENT_PARAM);
  return useMemo(() => {
    if (!urlId || !home.data || c.rows.some((r) => r.id === urlId)) return c;
    for (const page of home.data.organisers) {
      const rows = rowsOf(home.data, page.id);
      const event = rows.find((r) => r.id === urlId);
      if (event) return { ...c, noPage: false, page, rows, eventId: urlId, event };
    }
    return c;
  }, [c, home.data, urlId]);
}
