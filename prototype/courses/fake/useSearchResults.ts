// MOCKUP ONLY: made-up search answer.
import { search } from '../data';
export * from '../../../src/hooks/useSearchResults';
export const useSearchResults = () => ({ data: search, isLoading: false, error: null });
