// Client wrapper for the "Set up my profile" server function
// setup_my_dancer_profile_v1 (admin migration 20270327120000).
import type { QueryClient } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { invalidateMyPersonaCaches } from '@/lib/myPersona';
import type { ProfileField } from '@/lib/profileCompletion';

export type SetupOutcome = 'ready' | 'restore' | 'create' | 'contact' | 'self_delete';

export type SetupProfileAnswer = {
  outcome: SetupOutcome;
  missing: ProfileField[];
  done: boolean;
  profileId: string | null;
};

const OUTCOMES: readonly SetupOutcome[] = ['ready', 'restore', 'create', 'contact', 'self_delete'];

// Server names -> the app's ProfileField names. Unknown values are dropped.
const MISSING_MAP: Record<string, ProfileField> = {
  first_name: 'first_name',
  city: 'based_city_id',
  role: 'dance_role',
  photo: 'avatar_url',
};

const WRITE_OUTCOMES: readonly SetupOutcome[] = ['ready', 'restore', 'create'];

function parseAnswer(data: unknown): SetupProfileAnswer {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('setup_my_dancer_profile_v1: unexpected answer');
  }
  const raw = data as Record<string, unknown>;
  const outcome = OUTCOMES.find((o) => o === raw.outcome);
  if (!outcome) throw new Error('setup_my_dancer_profile_v1: unknown outcome');
  const missing: ProfileField[] = [];
  if (Array.isArray(raw.missing)) {
    for (const m of raw.missing) {
      const field = typeof m === 'string' && Object.hasOwn(MISSING_MAP, m) ? MISSING_MAP[m] : undefined;
      if (field && !missing.includes(field)) missing.push(field);
    }
  }
  return {
    outcome,
    missing,
    done: raw.done === true,
    profileId: typeof raw.profile_id === 'string' ? raw.profile_id : null,
  };
}

async function call(dryRun: boolean): Promise<SetupProfileAnswer> {
  const { data, error } = await rpcLoose('setup_my_dancer_profile_v1', { p_dry_run: dryRun });
  if (error) throw new Error(error.message);
  return parseAnswer(data);
}

/** Read-only: what would setting up the profile do? Writes nothing. */
export const checkSetupProfile = (): Promise<SetupProfileAnswer> => call(true);

/** Writes (restore or create). Refreshes the persona caches afterwards. */
export async function runSetupProfile(queryClient: QueryClient): Promise<SetupProfileAnswer> {
  const answer = await call(false);
  if (WRITE_OUTCOMES.includes(answer.outcome)) {
    try {
      await invalidateMyPersonaCaches(queryClient);
    } catch {
      // The write succeeded; a failed cache refresh must not look like a failure.
    }
  }
  return answer;
}
