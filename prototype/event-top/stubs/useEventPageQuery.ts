// Drawing only: the page's one read answers with the made-up case.
export * from '@/modules/event-page/useEventPageQuery';
import { current } from '../data';

export const useEventPageQuery = () => ({ data: current.snapshot, isPending: false, isLoading: false, isError: false, error: null, refetch: async () => {} });
