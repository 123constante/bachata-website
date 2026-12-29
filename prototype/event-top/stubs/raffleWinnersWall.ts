// Drawing only: made-up recent winners.
export * from '@/lib/raffleWinnersWall';
import { current } from '../data';

export const useWinnersStrip = () => ({ data: current.strip });
