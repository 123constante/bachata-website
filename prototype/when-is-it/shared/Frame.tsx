// MOCKUP ONLY. The real site header and footer around every drawn screen. Wrap each screen in this.
// Check GlobalLayout's real props in src/components/layout/GlobalLayout before adding any.
import type { ReactNode } from 'react';
import GlobalLayout from '@/components/layout/GlobalLayout';

export function SiteFrame({ children }: { children: ReactNode }) {
  return <GlobalLayout>{children}</GlobalLayout>;
}
