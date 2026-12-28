// Drawing only: a phone keyboard, so every name screen is judged the way it is used (keyboard up).
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const key = { height: 42, borderRadius: 5, background: '#6b6b6f', color: '#fff', fontSize: 20, display: 'grid', placeItems: 'center', flex: 1 } as const;

export const KEYBOARD_HEIGHT = 300;

export const Keyboard = () => (
  <div aria-hidden="true" data-testid="fake-keyboard" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: KEYBOARD_HEIGHT, zIndex: 9000, background: '#2b2b2e', padding: '8px 3px 0', boxSizing: 'border-box', fontFamily: 'system-ui, sans-serif', userSelect: 'none', pointerEvents: 'none' }}>
    {ROWS.map((row, r) => (
      <div key={row} style={{ display: 'flex', gap: 6, padding: `0 ${r === 1 ? 20 : 0}px`, marginBottom: 12 }}>
        {r === 2 && <span style={{ ...key, flex: 1.5, background: '#47474b', fontSize: 16 }}>&#8679;</span>}
        {[...row].map((c) => <span key={c} style={key}>{c}</span>)}
        {r === 2 && <span style={{ ...key, flex: 1.5, background: '#47474b', fontSize: 16 }}>&#9003;</span>}
      </div>
    ))}
    <div style={{ display: 'flex', gap: 6 }}>
      <span style={{ ...key, flex: 2.4, background: '#47474b', fontSize: 15 }}>123</span>
      <span style={{ ...key, flex: 5, fontSize: 15 }}>space</span>
      <span style={{ ...key, flex: 2.4, background: '#0a84ff', fontSize: 15 }}>next</span>
    </div>
  </div>
);
