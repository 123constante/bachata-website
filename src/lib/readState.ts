import type { UseQueryResult } from '@tanstack/react-query';

/**
 * What a read knows, so a failed read is never shown as "you have none". Pure, no UI.
 * Rules: "empty" is only ever worked out from `ready.data`; the read function throws on an error,
 * so null or [] means the server confirmed there is none; a switch over `kind` ends in a `never` check.
 */
export type ReadState<T> =
  /** Not asked (a disabled query). Not empty. */
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'failed'; offline: boolean; retry: () => void }
  /** `stale`: the last refresh failed or is waiting for signal. The data is the last good answer. */
  | { kind: 'ready'; data: T; stale: boolean; retry: () => void };

type ReadQuery<T> = Pick<UseQueryResult<T>, 'data' | 'isError' | 'isPending' | 'fetchStatus' | 'refetch'>;

/** The order matters: data first, so a failed refresh never removes good data. */
export function readStateOf<T>(query: ReadQuery<T>): ReadState<T> {
  const { data, isError, isPending, fetchStatus, refetch } = query;
  const paused = fetchStatus === 'paused';
  const retry = () => { void refetch(); };
  if (data !== undefined) return { kind: 'ready', data, stale: isError || paused, retry };
  if (isError) return { kind: 'failed', offline: paused, retry };
  if (isPending && paused) return { kind: 'failed', offline: true, retry };
  if (isPending && fetchStatus !== 'fetching') return { kind: 'idle' };
  return { kind: 'loading' };
}
