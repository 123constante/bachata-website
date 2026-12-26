// The /bachata-counter page as the server writes it (node, no window), and its places in the site.
import { readFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import BachataCounterPage, { SEO_INPUT } from '@/modules/bachata-counter/BachataCounterPage';
import { COPY, SONG_LIST } from '@/modules/bachata-counter/content';
import { buildBreadcrumbs } from '@/lib/breadcrumbs/buildBreadcrumbs';
import { contentSecurityPolicy } from '../app/csp';
import { APP_PATHS } from '../app/lib/eventRootForward';
import { seoInputToMeta } from '../app/seoMeta';

const read = (path: string) => readFileSync(path, 'utf8');

describe('/bachata-counter', () => {
  it('server HTML has the h1, the how-to text, every song and the classes button', () => {
    expect(typeof window).toBe('undefined');
    const html = renderToString(<MemoryRouter><BachataCounterPage /></MemoryRouter>).replace(/&amp;/g, '&');
    expect(html.match(/<h1[^>]*>([^<]*)/)?.[1]).toBe('Bachata counter');
    for (const line of [COPY.lead, COPY.soundTip, ...COPY.how]) expect(html).toContain(line);
    for (const song of SONG_LIST) {
      expect(html).toContain(song.name);
      expect(html).toContain(song.by);
    }
    expect(html).toContain('href="/classes"');
    expect(html).toContain('Press play');
    expect(html).not.toContain('<form');
  });

  it('head: its own title and address, indexable, with a preview image', () => {
    const meta = seoInputToMeta(SEO_INPUT);
    expect(meta).toContainEqual({ title: 'Bachata Counter: learn to count bachata | Bachata Calendar' });
    expect(meta).toContainEqual({ tagName: 'link', rel: 'canonical', href: 'https://www.bachatacalendar.co.uk/bachata-counter' });
    expect(meta.some((tag) => tag.property === 'og:image' && tag.content)).toBe(true);
    expect(JSON.stringify(meta)).not.toContain('noindex');
  });

  it('is a page the site knows: route, forward list, sitemap, llms.txt, own crumb', () => {
    expect(read('app/routes.ts')).toContain('route("bachata-counter", "routes/bachata-counter.tsx")');
    expect(APP_PATHS.has('bachata-counter')).toBe(true);
    expect(read('app/routes/sitemap.tsx')).toContain('"/bachata-counter"');
    expect(read('public/llms.txt')).toContain('/bachata-counter)');
    expect(buildBreadcrumbs('bachataCounter').map((crumb) => crumb.label)).toEqual(['Bachata counter']);
  });

  it('the page may fetch its songs from the media host', () => {
    const connect = contentSecurityPolicy('n').split('; ').find((d) => d.startsWith('connect-src'));
    expect(connect?.split(' ')).toContain('https://media.bachatacalendar.co.uk');
  });

  it('the learn page and the classes page link to it', () => {
    for (const file of ['src/pages/seo/LearnBachataLondon.tsx', 'src/components/seo/classes/ClassesTwoDoors.tsx']) {
      expect(read(file)).toContain('to="/bachata-counter"');
    }
  });
});
