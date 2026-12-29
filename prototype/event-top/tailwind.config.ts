// The app's Tailwind, told to also read the drawn views here.
import base from '../../tailwind.config';

export default { ...base, content: ['./src/**/*.{ts,tsx}', './prototype/event-top/**/*.{ts,tsx}'] };
