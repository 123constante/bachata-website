// Drawing only: true on a computer (1024 wide and up).
import { useSyncExternalStore } from 'react';

const query = '(min-width: 1024px)';
export const useDesktop = () =>
  useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', onChange);
      return () => m.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
