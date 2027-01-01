// The City row of Edit details: the city picked, as a pill with "Change city" beside it, or the search to pick one.
import { useState } from 'react';
import { CityPicker } from '@/components/ui/city-picker';

/** savedName = the name of `value` while it is the saved city; null = not known, so the search says it. */
export function CityRow({ value, savedName, onChange }: { value: string; savedName: string | null; onChange: (id: string) => void }) {
  const [changing, setChanging] = useState(false);
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const name = picked?.id === value ? picked.name : savedName;
  if (value && name && !changing) {
    return (
      <div>
        <p className="te-lab" style={{ marginBottom: 6 }}>City</p>
        <div className="th-chips">
          <span className="th-chip te-said" data-testid="city-picked">{name}</span>
          <button type="button" className="th-chip" onClick={() => setChanging(true)}>Change city</button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <p className="te-label">Choose your city</p>
      <CityPicker
        anyCity value={value || undefined} aria-label="Your city" placeholder="Start typing your city" className="th-input"
        onChange={(id, city) => { setPicked(city ? { id, name: city.name } : null); setChanging(false); onChange(id); }}
      />
      <p className="te-small" style={{ marginTop: 6 }}>Type your city, then pick it from the list.</p>
    </div>
  );
}
