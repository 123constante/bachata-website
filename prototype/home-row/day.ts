// The picked day lives in the address (?day=YYYY-MM-DD). A bad or past value means All.
import { useSearchParams } from 'react-router-dom';

export function usePickedDay(): [string | null, (day: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('day');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const day = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && raw >= today ? raw : null;
  return [day, (d) => setParams(d ? { day: d } : {}, { replace: true })];
}
