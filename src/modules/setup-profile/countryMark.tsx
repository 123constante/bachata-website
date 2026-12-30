import { useQuery } from '@tanstack/react-query';
import { FlagIcon } from '@/components/ui/nationality-picker';
import { loadCountries, type Country } from '@/constants/countries';
import type { Choice } from './MoreQuestions';

/** The flag beside a country in the nationality list, the same as the teacher journey's. */
export function useCountryMark(enabled: boolean) {
  const all = useQuery({
    queryKey: ['country-marks'],
    enabled,
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
    queryFn: async () => Object.fromEntries((await loadCountries()).map((c) => [c.code, c])) as Record<string, Country>,
  });
  return (o: Choice) => {
    const c = all.data?.[o.id];
    return c ? <span aria-hidden="true" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, marginRight: 10 }}><FlagIcon country={c} style={{ width: 28, height: 19, borderRadius: 3, fontSize: 20 }} /></span> : null;
  };
}
