// Drawing only: no public board.
export * from '@/hooks/useRaffleBoard';

export const useRaffleBoard = () => ({ data: undefined, isPending: false, isError: false });
