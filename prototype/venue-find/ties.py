"""Read only. (a) where two marker rules sit in the built css; (b) equal-weight ties between week.css and other prototype css."""
import re, sys, glob

ROOT = 'C:/dev/fast-venue-mock/prototype/venue-find/'

def strip(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)

def split_top(s, sep=','):
    out, depth, cur = [], 0, ''
    for ch in s:
        if ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        if ch == sep and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    out.append(cur)
    return [x.strip() for x in out if x.strip()]

def rules(css):
    css = strip(css)
    # flatten: innermost selector{decls} blocks only
    for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
        sel = m.group(1).strip()
        if sel.startswith('@') or re.match(r'^(from|to|\d+%)', sel):
            continue
        props = {}
        for d in m.group(2).split(';'):
            if ':' in d:
                k, v = d.split(':', 1)
                props[k.strip()] = v.strip()
        for one in split_top(sel):
            yield one, props

def spec(sel):
    a = b = c = 0
    # pseudo functions
    def fn(m):
        nonlocal a, b, c
        name, inner = m.group(1), m.group(2)
        if name == 'where':
            return ''
        best = (0, 0, 0)
        for part in split_top(inner):
            s = spec(part)
            if s > best: best = s
        a += best[0]; b += best[1]; c += best[2]
        return ''
    prev = None
    while prev != sel:
        prev = sel
        sel = re.sub(r':(is|not|where|has)\(((?:[^()]|\([^()]*\))*)\)', fn, sel)
    a += len(re.findall(r'#[\w-]+', sel))
    b += len(re.findall(r'\.[\w-]+', sel)) + len(re.findall(r'\[[^\]]*\]', sel)) + len(re.findall(r'(?<!:):[\w-]+', sel))
    sel2 = re.sub(r'\[[^\]]*\]|[.#:][\w-]+|::[\w-]+', ' ', sel)
    c += len(re.findall(r'(?<![\w-])[a-zA-Z][\w-]*', sel2)) + len(re.findall(r'::[\w-]+', sel))
    return (a, b, c)

def subject_classes(sel):
    depth, last = 0, 0
    for i, ch in enumerate(sel):
        if ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        elif depth == 0 and ch in ' >+~':
            last = i + 1
    return set(re.findall(r'\.([\w-]+)', sel[last:]))

def fam(p):
    if p.startswith('--'): return p
    return p.split('-')[0]

import os
# usage: python ties.py  (no arguments). Prints each rule that now sits AFTER week.css in the built css and has the same
# weight as a week.css rule on the same class. Known and fine with week.css late: 10 lines (tix-look sheet, door).
# More than 10 = a copy pulled week.css earlier in the bundle (see LIVE-venue-picker.md, DO NOT REPEAT).
if len(sys.argv) < 2:
    sys.argv += [ROOT + 'dist/assets/style-*.css', ROOT + 'onelook.css', ROOT + 'pills.css', ROOT + 'look.css', 'C:/dev/fast-venue-mock/src']
built = open(glob.glob(sys.argv[1])[0], encoding='utf-8').read()
WEEK_END = built.find('.wk.wk-events .nb-root .nb-chip .wk-problem')

def mini(sel):
    return re.sub(r'\s*([>+~,])\s*', r'\1', re.sub(r'\s+', ' ', sel)).strip()

week = list(rules(open(ROOT + 'week.css', encoding='utf-8').read()))
others = {}
for name in sys.argv[2:]:
    files = [name]
    if os.path.isdir(name):
        files = [os.path.join(d, f).replace('\\', '/') for d, _, fs in os.walk(name) for f in fs if f.endswith('.css')]
    for f in files:
        if f.endswith('/week.css'): continue
        others[f] = list(rules(open(f, encoding='utf-8').read()))

seen, before = set(), 0
for wsel, wprops in week:
    ws, wc = spec(wsel), subject_classes(wsel)
    for name, rs in others.items():
        for osel, oprops in rs:
            if spec(osel) != ws: continue
            if not (wc & subject_classes(osel)): continue
            clash = sorted({fam(p) for p in wprops} & {fam(p) for p in oprops})
            if not clash: continue
            key = (wsel, osel)
            if key in seen: continue
            seen.add(key)
            off = built.find(mini(osel))
            if off < WEEK_END:
                before += 1
                continue
            print('AFTER-WEEK', ws, '|', wsel, '|', name.split('/')[-1], '|', osel[:110], '|', ','.join(clash))
print('ties:', len(seen), 'of which the other rule sits before week.css (week wins, or not in bundle):', before, '| files read:', len(others), '| week end offset', WEEK_END)
