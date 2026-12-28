// Prototype only. The real home page around made-up events; nothing is sent anywhere.
import './stub';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GlobalHeader } from '@/components/GlobalHeader';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import Index from '@/pages/Index';
import './colour.css';
import './soft.css';

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <TooltipProvider>
      <MemoryRouter initialEntries={['/city/london-gb']}>
        <AuthProvider>
          <CityProvider>
            <SearchProvider>
              <Routes>
                <Route path="/city/:citySlug" element={<><GlobalHeader /><div style={{ height: 60 }} /><Index /></>} />
                <Route path="*" element={<p style={{ padding: 24 }}>This opens another page on the real site.</p>} />
              </Routes>
            </SearchProvider>
          </CityProvider>
        </AuthProvider>
      </MemoryRouter>
    </TooltipProvider>
  </QueryClientProvider>,
);
