// Every send that can create an account names a way in, and names the right one. Read from the parsed source,
// so a comment cannot satisfy it. Behaviour of each sender: signupDoor.test.tsx.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { SIGNUP_DOORS } from '@/lib/signupDoor';

const ROOT = join(__dirname, '../..');
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '__tests__') return [];
  if (e.isDirectory()) return files(join(dir, e.name));
  return /\.tsx?$/.test(e.name) && !/\.(test|spec)\./.test(e.name) ? [join(dir, e.name)] : [];
});

const parse = (name: string, text: string) => ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const walk = (node: ts.Node, visit: (n: ts.Node) => void) => { visit(node); node.forEachChild((c) => walk(c, visit)); };

const printer = ts.createPrinter({ removeComments: true });
const code = (n: ts.Node) => printer.printNode(ts.EmitHint.Unspecified, n, n.getSourceFile());

/** Each `signInWithOtp` call that may create an account, and whether its own text (or the `options` it names) has the helper. */
function sends(source: ts.SourceFile): boolean[] {
  const found: boolean[] = [];
  walk(source, (node) => {
    if (!ts.isCallExpression(node) || !/\.signInWithOtp$/.test(node.expression.getText())) return;
    let text = code(node.arguments[0]);
    if (/[{,]\s*options\s*[,}]/.test(text)) {
      walk(source, (d) => { if (ts.isVariableDeclaration(d) && d.name.getText() === 'options') text += code(d); });
    }
    if (!/shouldCreateUser:\s*false/.test(text)) found.push(text.includes('signupDoorData('));
  });
  return found;
}

/** The door each screen names: `surface=` / `door=` on an element, or `surface:` in the hook's options. */
function named(source: ts.SourceFile): string[] {
  const found: string[] = [];
  const isDoor = (v: string) => (SIGNUP_DOORS as readonly string[]).includes(v);
  walk(source, (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const props = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a.initializer]));
      const creates = props.has('createUser') && props.get('createUser')?.getText() !== '{false}';
      const door = props.get('door') ?? props.get('surface');
      if (door && ts.isStringLiteral(door)) { if (isDoor(door.text)) found.push(door.text); }
      else if (creates && /^(EmailCodeProof|CodeStep)$/.test(node.tagName.getText()) && !door) found.push('NO DOOR');
    }
    if (ts.isPropertyAssignment(node) && /^(surface|door)$/.test(node.name.getText()) && ts.isStringLiteral(node.initializer)
      && isDoor(node.initializer.text)) found.push(node.initializer.text);
  });
  return found;
}

const sources = files(ROOT).map((f) => [f.slice(ROOT.length + 1), parse(f, readFileSync(f, 'utf8'))] as const);

describe('account-creating sends', () => {
  it('are exactly these, each with a door', () => {
    const got = Object.fromEntries(sources.map(([f, s]) => [f, sends(s)]).filter(([, found]) => found.length));
    expect(got).toEqual({
      'hooks/useEmailCodeSignIn.ts': [true],
      'modules/admin-organisers/join/joinApi.ts': [true],
      'modules/organiser/shared/components/EmailCodeProof.tsx': [true],
      'modules/tickets/TicketPickerB1.tsx': [true, true],
    });
  });

  it('each screen names its own door', () => {
    const got = Object.fromEntries(sources.map(([f, s]) => [f, named(s).sort()]).filter(([, found]) => found.length));
    expect(got).toEqual({
      'components/auth/SignInPopup.tsx': ['popup_fest', 'popup_going', 'popup_level', 'popup_meet', 'popup_partner', 'popup_who'],
      'modules/ambassador/link/AmbassadorLinkPage.tsx': ['ambassador_link'],
      'modules/class-join/ClassJoinPage.tsx': ['class_invite'],
      'modules/class-join/TeacherClaimPage.tsx': ['teacher_claim'],
      'modules/organiser/claim-link/ClaimLinkPage.tsx': ['organiser_claim', 'organiser_claim'],
      // /add-course has no name in the agreed list: its new accounts carry no label.
      'modules/organiser/course/CoursePage.tsx': ['NO DOOR'],
      'modules/organiser/doors/ClaimDoor.tsx': ['organiser_claim'],
      'modules/organiser/doors/screens.tsx': ['organiser_setup'],
      'modules/organiser/p3/door/join/DoorJoinPage.tsx': ['door_invite'],
      'modules/organiser/self-signup/SelfSignupPage.tsx': ['organiser_setup', 'organiser_setup'],
      'modules/teacher-claim/ClaimAnyonePage.tsx': ['claim_anyone'],
      'modules/teacher-claim/TeacherLinkClaimPage.tsx': ['teacher_link_claim'],
      'modules/teacher-way-in/TeachPage.tsx': ['teach'],
      'modules/ticket-link/TicketLinkPage.tsx': ['ticket_link'],
      'modules/tickets/MyTicketsPage.tsx': ['my_tickets'],
      'pages/Auth.tsx': ['auth_page', 'auth_page'],
    });
  });

  it('the sign-in popups name theirs', () => {
    const popup = readFileSync(join(ROOT, 'components/auth/SignInPopup.tsx'), 'utf8');
    expect([...popup.matchAll(/surface: '(\w+)'/g)].map((x) => x[1])).toEqual(['popup_going', 'popup_fest', 'popup_level', 'popup_meet', 'popup_partner', 'popup_who']);
  });

  it.each([
    ['no door', 'supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });'],
    ['a door only in a comment', 'supabase.auth.signInWithOtp({ email, options: { /* ...signupDoorData(door) */ } });'],
    ['options built elsewhere', 'const options = { shouldCreateUser: true }; supabase.auth.signInWithOtp({ email, options });'],
  ])('a new send with %s is caught', (_n, code) => { expect(sends(parse('x.tsx', code))).toEqual([false]); });

  it('a new code box that creates with no door is caught', () => {
    expect(named(parse('x.tsx', 'const a = <EmailCodeProof email={e} createUser onProven={f} />;'))).toEqual(['NO DOOR']);
  });
});
