// The drawing's own screen files are not under src/, so Tailwind must be told to read them.
import base from '../../tailwind.config';

export default { ...base, content: ['./src/**/*.{ts,tsx}', './prototype/tonight-onebox/**/*.tsx'] };
