// Drawing only: the base look plus this folder, which Tailwind's own content list skips.
import base from '../../tailwind.config';
import path from 'node:path';
export default { ...base, content: [...base.content, path.join(import.meta.dirname, '**/*.tsx').replace(/\\/g, '/')] };
