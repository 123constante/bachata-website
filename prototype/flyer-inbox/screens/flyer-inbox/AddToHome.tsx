// One step for an Android phone: put the inbox on the home screen.
export default function AddToHome() {
  return (
    <div className="p3-stack">
      <h1 className="p3-name">Add the inbox to your home screen</h1>
      <div className="p3-card">
        <strong>On your Android phone, in Chrome</strong>
        <p>Tap the three dots at the top right, then tap &ldquo;Add to Home screen&rdquo;.</p>
      </div>
      <p className="p3-note">After that, &ldquo;Flyer inbox&rdquo; shows up when you share a picture.</p>
      <a className="p3-btn p3-btn-link" href="#inbox">Back to the inbox</a>
    </div>
  );
}
