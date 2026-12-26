// MOCKUP ONLY: the drawn Classes page with made-up courses.
import View from '../views/Classes';
import { startingSoon, todayKey } from '../data';
export default function Classes() {
  return <View serverTodayKey={todayKey} startingSoon={startingSoon} />;
}
