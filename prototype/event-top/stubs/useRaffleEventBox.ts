// Drawing only: the raffle on this date, and whether the joined number is unreachable.
export * from '@/hooks/useRaffleEventBox';
import { current } from '../data';

export const useRaffleEventBox = () => current.raffle;
export const useRaffleUnreachable = () => current.unreachable === true;
