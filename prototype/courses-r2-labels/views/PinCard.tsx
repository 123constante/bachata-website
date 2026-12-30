// The map pin card: the live popup markup (popupHtml copy), laid on the page so it can be seen.
export default function PinCards({ html }: { html: string[] }) {
  return (
    <div className="home-map hm-polish hm-look" style={{ padding: '12px 0', background: '#1b1f22', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      {html.map((h, i) => (
        <div key={i} className="leaflet-popup rmap-pop" style={{ position: 'static', margin: 0 }}>
          <div className="leaflet-popup-content-wrapper">
            <div className="leaflet-popup-content" dangerouslySetInnerHTML={{ __html: h }} />
          </div>
        </div>
      ))}
    </div>
  );
}
