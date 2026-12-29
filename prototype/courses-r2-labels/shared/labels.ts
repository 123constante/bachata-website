// The two plain lines. In the app these come from the server, one label for every list.
// null = "Today" view: rows look exactly as they do now.
export type RowLabel = { one: string; two?: string };
import { LABELS } from './data';

let showNew = true;
export const setShowNew = (v: boolean) => { showNew = v; };
export const isNew = () => showNew;
export const rowLabel = (id: string): RowLabel | null => (showNew ? LABELS[id] ?? null : null);
