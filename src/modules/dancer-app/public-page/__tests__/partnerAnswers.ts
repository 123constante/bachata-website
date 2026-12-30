// The public mapper yields no partner answers (owner decision 2026-12-30). These suites still cover the
// card's renderer, so they lay the row's answers onto the view model here.
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';

export const withPartnerAnswers = (view: DancerPublicViewModel, row: unknown): DancerPublicViewModel => {
  const d = ((row as { dancing_role_details?: Record<string, unknown> | null }).dancing_role_details ?? {}) as Partial<{
    looking_for_partner: boolean; partner_search_role: string; partner_search_level: string[]; partner_years_min: number;
    partner_years_max: number; partner_practice_goals: string[]; partner_details: string;
  }>;
  return {
    ...view,
    lookingForPartner: Boolean(d.looking_for_partner),
    partnerSearchRole: d.partner_search_role ?? null,
    partnerSearchLevel: d.partner_search_level ?? [],
    partnerYearsMin: d.partner_years_min ?? null,
    partnerYearsMax: d.partner_years_max ?? null,
    partnerPracticeGoals: d.partner_practice_goals ?? [],
    partnerDetailsText: d.partner_details ?? '',
  };
};
