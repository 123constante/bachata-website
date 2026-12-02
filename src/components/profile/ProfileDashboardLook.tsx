import { useNavigate } from 'react-router-dom';

export type ProfileDashboardLookProps = {
  title: string;
  line: string;
  primary: { label: string; to: string };
  links: Array<{ label: string; to: string }>;
};

// Teacher and DJ dashboards, new look (rule: .claude/rules/dashboard-look.md).
// Light only, explicit px sizes (phones set html font-size to ~13.5px). Look only: no reads, no saves.
export const ProfileDashboardLook = ({ title, line, primary, links }: ProfileDashboardLookProps) => {
  const navigate = useNavigate();
  return (
    <div
      style={{ background: '#ffffff', color: '#1a1a1a', fontFamily: 'Outfit, sans-serif', minHeight: '100vh', padding: '85px 16px 96px' }}
    >
      <div style={{ maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ border: '1px solid #e4dbd2', borderRadius: 12, padding: 20, background: '#ffffff' }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: '34px', margin: 0 }}>{title}</h1>
          <p style={{ fontSize: 16, lineHeight: '22px', margin: '8px 0 0', color: '#5b5249' }}>{line}</p>
        </div>
        <button
          type='button'
          onClick={() => navigate(primary.to)}
          style={{ width: '100%', height: 52, borderRadius: 12, border: 'none', background: '#f0703a', color: '#1a1a1a', fontSize: 17, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
        >
          {primary.label}
        </button>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
          {links.map((l) => (
            <li key={l.label} style={{ borderTop: '1px solid #e4dbd2' }}>
              <a
                href={l.to}
                onClick={(e) => { e.preventDefault(); navigate(l.to); }}
                style={{ display: 'flex', alignItems: 'center', minHeight: 44, fontSize: 16, color: '#1a1a1a', textDecoration: 'underline' }}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
