// Prototype only: stands in for the real map, which needs tiles from the internet.
export default function MapStub(_: { lat: number; lng: number; busy?: boolean; onMove: (lat: number, lng: number) => void }) {
  return <div className="d-map">Map. Drag the pin if it&rsquo;s in the wrong spot.</div>;
}
