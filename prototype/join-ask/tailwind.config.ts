// MOCKUP ONLY: the app's own Tailwind setup, plus the classes used only in this folder.
import base from '../../tailwind.config';

export default { ...base, content: [...(base.content as string[]), './prototype/join-ask/**/*.{ts,tsx}'] };
