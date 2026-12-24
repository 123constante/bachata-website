// Prototype only: made-up event counts, no network.
export const useSearchResults = () => ({
  data: { events: Array.from({ length: 16 }, (_, i) => ({ id: String(i), name: `Example night ${i + 1}`, poster_url: null, city_slug: 'london-gb', event_type: 'party', start_time: '2027-01-09T21:00:00' })), event_count: 16 },
  isLoading: false,
  isError: false,
  refetch: () => {},
});
