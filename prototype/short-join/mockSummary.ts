// Drawing only: the "You're in" card reads what was answered in this visit.
import { answers } from './stub';

export const useMyDancerSummary = () => ({ data: { firstName: answers.first_name, cityName: answers.city_name, danceRole: answers.dance_role, avatarUrl: answers.avatar_url } });
