"""Catch escapes that render as literal text, and unbalanced markup."""
import re, sys
h = open('/home/claude/assay/index.html').read()
spans = [(m.start(), m.end()) for m in re.finditer(r'<script>.*?</script>', h, re.S)]
in_script = lambda i: any(a <= i < b for a, b in spans)
bad = [(h[:m.start()].count('\n')+1, m.group())
       for m in re.finditer(r'\\u[0-9a-fA-F]{4}', h) if not in_script(m.start())]
css = h[h.index('<style>'):h.index('</style>')]
cssbad = [l.strip() for l in css.split('\n') if re.search(r'content\s*:[^;}]*\\u', l)]
ok = True
if bad:
    print('  FAIL  %d escape(s) left in markup: %s' % (len(bad), bad[:4])); ok = False
if cssbad:
    print('  FAIL  CSS content: uses a JS-style escape: %s' % cssbad); ok = False
for tag in ['div', 'section', 'button', 'span', 'p', 'label']:
    o = len(re.findall(r'<%s[\s>]' % tag, h)); c = len(re.findall(r'</%s>' % tag, h))
    if o != c:
        print('  FAIL  <%s> %d open, %d close' % (tag, o, c)); ok = False
print('  ok    markup clean' if ok else '')
sys.exit(0 if ok else 1)
