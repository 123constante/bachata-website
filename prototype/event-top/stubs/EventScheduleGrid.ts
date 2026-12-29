// Drawing only: the programme reads answer with the made-up case.
export * from '@/modules/event-page/sections/EventScheduleGrid';
import { current } from '../data';

const done = <T>(data: T) => ({ data, isPending: false, isLoading: false, isError: false, isFetching: false, error: null, refetch: async () => {} });
export const useOccurrenceProgram = () => done(current.programme);
export const useProgramItems = () => done(current.programme);
export const useProgramSections = () => done([]);
