// DRAWING COPY of the "Courses starting soon" block in src/pages/Classes.tsx: the two plain lines replace "Starts ... classes".
import { Link } from 'react-router-dom';
import RowLines from './RowLines';
import { isNew } from '../shared/labels';

export default function StartingSoon({ list }: { list: { id: string; name: string; start: string; classes: number; where: string | null }[] }) {
  return (
    <section className="px-4 mb-6">
      <h2 className="text-2xl font-bold mb-3">Courses starting soon</h2>
      <ul className="flex flex-col gap-2">
        {list.map((c) => (
          <li key={c.id}>
            <Link to={`/event/${c.id}`} className="block min-h-[44px] rounded-lg border border-white/10 bg-white/[0.04] p-3">
              <span className="block font-semibold text-foreground">{c.name}</span>
              <RowLines id={c.id} />
              <span className="block text-xs text-muted-foreground">
                {isNew() ? c.where : <>Starts {new Date(`${c.start}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} &middot; {c.classes} classes{c.where ? ` \u00b7 ${c.where}` : ''}</>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
