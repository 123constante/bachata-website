// MOCKUP ONLY. The real site header, bottom nav and footer (AppChrome) around every drawn screen, with the
// real GlobalLayout inside. Screens never draw their own header or footer. Wrap each screen in this.
import type { ReactNode } from 'react';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';

export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <AppChrome>
      <GlobalLayout>{children}</GlobalLayout>
    </AppChrome>
  );
}
