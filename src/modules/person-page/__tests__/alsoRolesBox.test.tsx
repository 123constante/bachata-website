/**
 * Review F4: the role pages pass the row's padding INTO AlsoRoles (never wrap it in a box of their
 * own), so a row that renders nothing leaves no empty padded box on the page.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';


describe('AlsoRoles box', () => {
  it.each(['src/pages/DJProfile.tsx', 'src/pages/TeacherProfile.tsx', 'src/pages/DancerProfile.tsx'])(
    '%s does not wrap AlsoRoles in a box of its own',
    (file) => {
      const src = readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(src).toContain('<AlsoRoles');
      expect(src).not.toMatch(/<div[^>]*>\s*<AlsoRoles[^>]*\/>\s*<\/div>/);
    },
  );
});
