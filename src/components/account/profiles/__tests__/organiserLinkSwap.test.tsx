import { describe, expect, it } from 'vitest';
import { ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { ORGANISER_AREA_PATH } from '@/modules/dancer-app/screens/options/optionsModel';

// D3 link swap: the five organiser links share ONE target, the area home.
// Flag-off env (the test default) means that target is the old /account/o.
describe('organiser link target', () => {
  it('flag-off: the area home and the Options row are /account/o', () => {
    expect(ORGANISER_AREA_HOME_PATH).toBe('/account/o');
    expect(ORGANISER_AREA_PATH).toBe(ORGANISER_AREA_HOME_PATH);
  });
});
