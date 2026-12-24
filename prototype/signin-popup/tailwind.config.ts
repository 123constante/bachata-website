// Prototype only: the site's Tailwind settings, plus this folder, so the new box's own classes are made too.
import path from 'path';
import base from '../../tailwind.config';

export default { ...base, content: [path.resolve(__dirname, '../../src/**/*.{ts,tsx}'), path.join(__dirname, '*.tsx')] };
