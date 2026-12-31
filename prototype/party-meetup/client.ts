// Mockup only: the one query cache, shared so a new situation can drop what the last one read.
import { QueryClient } from '@tanstack/react-query';
export const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } });
export const forgetWeek = () => { client.removeQueries({ queryKey: ['party-week'] }); client.removeQueries({ queryKey: ['party-unread'] }); };
