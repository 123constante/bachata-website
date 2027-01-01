// Drawing only: what this made-up DJ is still missing. A save answers "complete".
import type { ProfileField } from '../../src/lib/profileCompletion';

export * from '../../src/hooks/useProfileCompletion';

let missing: ProfileField[] = [];
export const setMissing = (m: ProfileField[]) => { missing = m; };
const refetch = async () => ({ status: 'complete' as const, missing: [], profileId: 'p' });
export const useProfileCompletion = () => ({ status: missing.length ? 'incomplete' as const : 'complete' as const, missing, profileId: 'p', refetch });
