// APPROXIMATION (faked) of the branded share picture that app/lib/ogCardRender.ts draws on the server, 1200x630 scaled down.
export default function SharePicture({ pill, title, meta, line }: { pill: string; title: string; meta: string; line: string | null }) {
  return (
    <div style={{ width: '100%', aspectRatio: '1200 / 630', background: 'linear-gradient(135deg,#141416,#2a1d0c)', borderRadius: 8, padding: '6% 7%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, color: '#fff' }}>
      <span style={{ alignSelf: 'flex-start', background: '#FFA600', color: '#000', borderRadius: 999, fontSize: 11, fontWeight: 800, padding: '3px 10px', letterSpacing: '0.08em' }}>{pill}</span>
      <span style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{title}</span>
      {line ? <span data-rowlines="" style={{ fontSize: 15, fontWeight: 800, color: '#FFA600' }}>{line}</span> : null}
      <span style={{ fontSize: 12, color: '#bdbdbd' }}>{meta}</span>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#FFA600' }}>Bachata Calendar</span>
    </div>
  );
}
