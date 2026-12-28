// MOCKUP ONLY. Admin's own unfinished drafts for other organisers, above the organiser search.
import { Link } from 'react-router-dom';

export interface Draft { seriesId: string; name: string; organiser: string; when: string; to: string }

export function AdminDrafts({ drafts }: { drafts: readonly Draft[] }) {
  if (!drafts.length) return null;
  return (
    <section className="rounded-lg border p-3 text-sm space-y-1" data-testid="admin-drafts">
      <h2 className="font-semibold">Unfinished drafts</h2>
      <ul className="divide-y">
        {drafts.map((d) => (
          <li key={d.seriesId}>
            <Link to={d.to} className="flex min-h-[48px] flex-col justify-center py-1">
              <span className="font-medium">{d.name}</span>
              <span className="text-muted-foreground">For {d.organiser} {'\u00b7'} {d.when}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
