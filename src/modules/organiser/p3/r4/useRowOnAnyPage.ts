import { rowsOf, type P3Row } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import { useEventChoice } from './EventChoice';

/** One event's row and the page it belongs to. A link can open an event of a page that is not the
 *  selected one: the selected page is read first, then every page. The selection is never written.
 *  waiting: not found yet and home is still loading, so nothing may be said about the event. */
export function useRowOnAnyPage(id: string): { row: P3Row | null; page: HomeOrganiser | null; waiting: boolean } {
  const c = useEventChoice();
  const home = useP3Home();
  let row = c.rows.find((r) => r.id === id) ?? null;
  let page = c.page;
  for (const o of row ? [] : home.data?.organisers ?? []) {
    row = rowsOf(home.data!, o.id).find((r) => r.id === id) ?? null;
    if (row) { page = o; break; }
  }
  return { row, page, waiting: !row && home.isPending };
}
