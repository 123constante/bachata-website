// Prototype only. Made-up data; nothing is sent anywhere.
export * from '../photo-nudge/fake';
import { state } from '../photo-nudge/fake';

/** Stands in for the stop page's one call. */
export const rpcLoose = async () => (state.mode === 'offline' ? { data: null, error: new Error('made-up') } : { data: { ok: true }, error: null });
/** Stands in for the buyer's first-name read: not a buyer. */
export const useBuyerFirstName = () => null;
