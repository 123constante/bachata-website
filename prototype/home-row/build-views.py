import re
def load(p): return open('../../src/'+p, encoding='utf-8').read()
def sub(s, a, b, n=1):
    assert a in s, a
    return s.replace(a, b, n)

# 1. The row: All, Pick date, Near me, Festivals (a real link).
s = load('modules/home-polish/PosterRow.tsx')
s = sub(s, "import { useEffect, useState, type CSSProperties } from 'react';", "import { useEffect, useState, type CSSProperties } from 'react';\nimport { Link } from 'react-router-dom';")
s = sub(s, "from './chips';", "from '@/modules/home-polish/chips';")
s = sub(s, "from './HomeChipRow';", "from '@/modules/home-polish/HomeChipRow';")
s = sub(s, "loading ? (slow ? 'Still looking…' : 'Finding you…') : 'Near me'", "loading ? 'Finding…' : 'Near me'")
s = sub(s, "export type PosterSel = 'all' | 'near' | PosterWhen | ChipCat;", "export type PosterSel = 'all' | 'near' | 'date' | PosterWhen | ChipCat;")
a = s.index("/** The words in the row, in order."); b = s.index("export function PosterRow(")
s = s[:a] + s[b:]
s = sub(s, "  onSelect,\n}: {", "  onSelect,\n  dayLabel,\n}: {\n  dayLabel?: string | null;")
s = sub(s, "  const oneRow = flags.homeOneRow;\n  const words = posterWords(oneRow, nearLabel);", "  const words: { id: PosterSel; label: string }[] = [\n    { id: 'all', label: 'All' },\n    { id: 'date', label: dayLabel ?? 'Pick date' },\n    { id: 'near', label: nearLabel },\n  ];")
s = sub(s, "className={oneRow ? 'hm-poster-row is-six' : 'hm-poster-row'}", 'className="hm-poster-row"')
# Tapping the date word always opens the date sheet, also when a day is already picked.
s = sub(s, "const next = nextPosterSel(sel, w.id);", "const next = w.id === 'date' ? 'date' : nextPosterSel(sel, w.id);")
s = sub(s, "        ))}\n      </div>", '        ))}\n        <Link to="/festivals" className="hm-poster-word">Festivals</Link>\n      </div>')
s = sub(s, "import { flags } from '@/lib/featureFlags';\n", "")
# Near me: the cancel hint shows at once.
s = sub(s, ": loading && slow", ": loading")
open('views/PosterRow.tsx','w',encoding='utf-8').write(s)

# 2. The list: picked day, no far section, counts named, no dead end.
s = load('modules/home-map/cards/AllEventsList.tsx')
for a, b in [("'../useMapList'", "'@/modules/home-map/useMapList'"), ("'../mapTypes'", "'@/modules/home-map/mapTypes'"),
             ("'./cards'", "'@/modules/home-map/cards/cards'"), ("'./controls'", "'@/modules/home-map/cards/controls'"),
             ("'@/modules/home-polish/PosterRow'", "'./PosterRow'")]:
    s = sub(s, a, b)
s = re.sub(r"from '\.\./([\w/]+)'", r"from '@/modules/home-map/\1'", s)
s = sub(s, "import { flags } from '@/lib/featureFlags';", "import { flags } from '@/lib/featureFlags';\nimport { DateSheet, dayWord } from './DateSheet';\nimport { useSearchParams } from 'react-router-dom';\nimport { usePickedDay } from '../day';")
a = s.index('/** "Festivals further afield"'); b = s.index('/** Discreet prompt to share location')
s = s[:a] + s[b:]
a = s.index('      {/* AFTER the sentinel deliberately'); 
m = re.compile(r"[ \t]*<FurtherAfield [^\n]*/>\n").search(s, a)
s = s[:a] + s[m.end():]
s = sub(s, "  const citySlug = state.citySlug ?? null;", "  const citySlug = state.citySlug ?? null;\n  const [day, setDay] = usePickedDay();\n  const [sheet, setSheet] = useState(false);")
s = sub(s, "    const parts = partitionRemote(state.listEvents, citySlug);\n", "    const split = partitionRemote(state.listEvents, citySlug);\n    // A picked day shows that day's out-of-town festivals in the list itself.\n    const parts = day || state.q ? { local: [...split.local, ...split.remote], remote: [] } : { local: split.local, remote: [] as typeof split.remote };\n")
s = sub(s, "  }, [state.listEvents, citySlug, polish, cats]);", "  }, [state.listEvents, citySlug, polish, cats, day, state.q]);")
s = sub(s, "const posterSel: PosterSel = when ?? (nearest ? 'near' : (([...cats][0] as ChipCat | undefined) ?? 'all'));", "const posterSel: PosterSel = day ? 'date' : nearest ? 'near' : 'all';")
s = sub(s, "  const onPosterSelect = (next: PosterSel) => {\n", "  const onPosterSelect = (next: PosterSel) => {\n    if (next === 'date') {\n      setSheet(true);\n      return;\n    }\n    if (next === 'all') setDay(null);\n")
s = sub(s, "    if (next === 'near') {\n", "    if (next === 'near') {\n      setDay(null);\n")
s = sub(s, "<PosterRow geo={state.geo} sel={posterSel} onSelect={onPosterSelect} />", """<>
      <PosterRow geo={state.geo} sel={posterSel} onSelect={onPosterSelect} dayLabel={day ? dayWord(day) : null} />
      {sheet && (
        <DateSheet
          days={state.allDays}
          today={today}
          picked={day}
          onClose={() => setSheet(false)}
          onPick={(d) => {
            setNearest(false);
            setDay(d);
            setSheet(false);
          }}
        />
      )}
    </>""")
s = sub(s, "        {state.q && showSearchEmpty ? 'No events match your search.' : 'Nothing on right now.'}\n", """        {state.q && showSearchEmpty ? 'No events match your search.' : 'Nothing on right now.'}
        {day && (
          <button type="button" onClick={() => setDay(null)} className={cn('inline-flex min-h-[44px] items-center px-2 font-bold text-primary underline', focusRing)}>
            Search all dates
          </button>
        )}
""")
s = sub(s, "  if (groups.length === 0 && remote.length === 0) {\n    if (cityNote) return cityNote;\n    return (\n      <EmptyState>", "  if (groups.length === 0 && remote.length === 0) {\n    if (cityNote) return cityNote;\n    return (\n      <div className=\"space-y-3\">\n      {chipRow}\n      <EmptyState>")
i = s.index("Search all dates"); j = s.index("</EmptyState>", i)
s = s[:j] + "</EmptyState>\n      </div>" + s[j+len("</EmptyState>"):]
s = sub(s, "count={g.items.length}", "count={g.items.filter((i) => !i.e.is_cancelled).length}")
s = sub(s, "          {count}\n", "          {count} {count === 1 ? 'event' : 'events'}\n") if "          {count}\n" in s else re.sub(r"\{count\}(?=\s*</span>)", "{count} {count === 1 ? 'event' : 'events'}", s)
assert "'event' : 'events'" in s
# Today and Tomorrow headers: short date, so the big word and the count never cut it.
s = sub(s, 'text-[hsl(var(--hm-look-dim))]">{label}</span>', "text-[hsl(var(--hm-look-dim))]\">{isToday || isTomorrow ? label.replace(/^(\\w{3})\\w*(,? \\d+ \\w{3})\\w*/, '$1$2') : label}</span>")
s = sub(s, 'hm-look-day shrink-0 text-[26px]', 'hm-look-day shrink-0 text-[min(26px,7vw)]')
open('views/AllEventsList.tsx','w',encoding='utf-8').write(s)

# 3. Menu: two new links.
s = load('modules/home-polish/menuModel.ts')
s = sub(s, "    { id: 'dancers',", "    { id: 'parties', label: 'London parties', emoji: '\\u{1F57A}', href: '/parties', bob: '1.5s' },\n    { id: 'classes', label: 'London classes', emoji: '\\u{1F4DA}', href: '/classes', bob: '1.7s' },\n    { id: 'dancers',")
s = re.sub(r"from '\./", "from '@/modules/home-polish/", s)
open('views/menuModel.ts','w',encoding='utf-8').write(s)

# 4. Map card: a picked day is named in the chip (not "today"); cancelled nights not counted.
s = load('modules/home-map/HomeMapCard.tsx')
s = re.sub(r"from '\./([\w/]+)'", r"from '@/modules/home-map/\1'", s)
s = sub(s, "import { flags } from '@/lib/featureFlags';", "import { flags } from '@/lib/featureFlags';\nimport { dayWord } from './DateSheet';\nimport { usePickedDay } from '../day';")
# Picked day: count only events still on, in this city; their venues only.
s = sub(s, "  const drawn = useMemo(() => drawnVenueCount(state.pins, visible), [state.pins, visible]);", "  const [day] = usePickedDay();\n  const live = partitionRemote(state.listEvents, citySlug).local.filter((e) => !e.is_cancelled);\n  const onDay = live.length;\n  const allDrawn = useMemo(() => drawnVenueCount(state.pins, visible), [state.pins, visible]);\n  const drawn = day ? new Set(live.map((e) => e.venue_name)).size : allDrawn;")
s = sub(s, "import { flags }", "import { partitionRemote } from '@/modules/home-map/mapListDerivations';\nimport { flags }")
s = sub(s, "{state.stats.tonight > 0 ?", "{day ? `${onDay} on ${dayWord(day)} in ${cityName}` : state.stats.tonight > 0 ?")
s = sub(s, "`${drawn} venues`}", "`${drawn} ${drawn === 1 ? 'venue' : 'venues'}`}")
open('views/HomeMapCard.tsx','w',encoding='utf-8').write(s)
