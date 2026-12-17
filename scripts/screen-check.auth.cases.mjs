// Screen-check cases: the poster sign-in / sign-up screens of /auth (flags.dancerSignupPoster). Signed out,
// all network stubbed. Same export shape as screen-check.cases.mjs; how-to: docs/screen-check.md.

const EMAIL = 'ana@screen-check.example';
const STEP_KEY = 'auth_code_step_v1';
const step = (ageMs = 5000, wrong = 0) => ({ [STEP_KEY]: JSON.stringify({ email: EMAIL, mode: 'signin', at: Date.now() - ageMs, wrong }) });
const refused = () => ({ status: 400, body: { code: 'otp_expired', msg: 'Token has expired or is invalid' } });
const answer = (status, body) => () => ({ status, body });
const LATER = { eval: 'Date.now = ((n) => () => n() + 2 * 3600 * 1000)(Date.now)' }; // the code is now older than its hour
const SEND = [{ goto: '/auth' }, { waitText: 'Enter your email' }, { fill: ['Email', EMAIL] }];
const GO = { go: '.ap-go' };
const base = { signedOut: true, anchors: GO };

export default {
  env: { VITE_ENABLE_GIG_POSTER: 'true', VITE_ENABLE_DANCER_ONBOARDING_V3: 'true', VITE_ENABLE_DANCER_SIGNUP_POSTER: 'true' },
  cases: [
    { ...base, key: 'Email-first', steps: [{ goto: '/auth' }], reach: 'Enter your email', rpc: {} },
    { ...base, key: 'Code', steps: [{ goto: '/auth' }, { waitText: 'Check your email' }, { wait: 61000 }], reach: 'Click the link in the email, or enter the 8-digit code from it.', rpc: {}, sessionStorage: step() },
    {
      ...base, key: 'Wrong-code', steps: [{ goto: '/auth' }, { waitText: 'Check your email' }, { fill: ['8-digit code', '12345678'] }],
      reach: 'Type the 8-digit code we sent.', rpc: { 'auth-verify': refused }, sessionStorage: step(),
    },
    {
      ...base, key: 'Code-expired', steps: [{ goto: '/auth' }, { waitText: 'Check your email' }, LATER, { fill: ['8-digit code', '12345678'] }],
      reach: 'This code has run out. Codes last a few minutes.', rpc: { 'auth-verify': refused }, sessionStorage: step(),
    },
    {
      ...base, key: 'Too-many-sends', steps: [...SEND, { clickRole: ['button', 'Send my code'] }],
      reach: 'Too many emails just now. Wait a few minutes, then try again.', rpc: { 'auth-otp': answer(429, { code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }) },
    },
    {
      ...base, key: 'Sending', steps: [...SEND, { clickRole: ['button', 'Send my code'] }],
      reach: 'Still sending\u2026', rpc: { 'auth-otp': () => new Promise((r) => setTimeout(() => r({ body: {} }), 20000)) },
    },
    {
      ...base, key: 'Invite-only', steps: [...SEND, { clickRole: ['button', 'Send my code'] }],
      reach: 'Sign-up is by invite for this email.', rpc: { 'auth-otp': answer(403, { msg: 'Sign-up is limited to approved organisers.' }) },
    },
    // Spec: the bio step's link error. That screen lives in PosterSteps.tsx (not a file of this brief); needs a signed-in onboarding walk.
    {
      key: 'Bad-link', anchors: GO, steps: [{ goto: '/app/welcome' }], reach: 'That link does not look right. Paste the full address, starting with https://', rpc: {},
    },
    { ...base, key: 'Signed-out', steps: [{ goto: '/app/welcome' }], reach: 'Your saved answers are safe.', rpc: {} },
  ],
  exceptions: [
    // The resend button counts down while the page is open; the mockup froze it at 30s. Only the number moves.
    { case: 'Wrong-code', element: 'Resend code', property: '*', reason: 'live countdown (30s in the mockup, a moving number in the browser)' },
    // The first wrong code says "2 tries left" (MAX_WRONG_CODES = 3); the mockup line is fake data. Matches the spec's and the built line.
    { case: 'Wrong-code', element: 'That code is not right.', property: '*', reason: 'live limit is 3 tries, mockup text is fake data' },
  ],
};
