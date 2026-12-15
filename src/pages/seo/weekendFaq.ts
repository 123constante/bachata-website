// One Q&A array: feeds the visible text AND the FAQPage JSON-LD, so they can never differ.
export const WEEKEND_FAQS: readonly { q: string; a: string }[] = [
  {
    q: 'What days does this page cover?',
    a: 'This page covers the weekend. Use the day bar to jump between the days it lists.',
  },
  {
    q: 'Are the times start times?',
    a: 'Each event shows the time listed for it, in 24-hour format. Tap an event for its details.',
  },
  {
    q: 'Where do I find Monday to Thursday?',
    a: 'Use the links at the bottom of this page: Monday, Tuesday, Wednesday and Thursday each have their own link.',
  },
  {
    q: 'Do I need a partner or experience?',
    a: 'This page lists classes, socials and parties. Tap an event for its details: the event page says who it is for.',
  },
];

/**
 * The list a page shows. With no day bar on screen (whole weekend empty) the
 * first answer must not point at it, so only that answer is shortened.
 */
export function weekendFaqs(hasDayBar: boolean): readonly { q: string; a: string }[] {
  if (hasDayBar) return WEEKEND_FAQS;
  return WEEKEND_FAQS.map((f, i) => (i === 0 ? { ...f, a: 'This page covers the weekend.' } : f));
}

export function buildWeekendFaqJsonLd(faqs: readonly { q: string; a: string }[] = WEEKEND_FAQS) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
