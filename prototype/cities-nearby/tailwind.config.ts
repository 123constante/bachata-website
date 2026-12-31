// Drawing only: the site's own settings, also reading this folder, as they will once the screen moves into src/.
import base from '../../tailwind.config';

export default { ...base, content: ['./src/**/*.{ts,tsx}', './prototype/cities-nearby/*.tsx'] };
