import re, pathlib, html.parser, sys
from urllib.parse import urlparse

ROOT = pathlib.Path('projects/hibil202-github-io')
problems = []

class Check(html.parser.HTMLParser):
    VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errs = []
        self.ids = []
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if 'id' in d: self.ids.append(d['id'])
        if tag not in self.VOID:
            self.stack.append((tag, self.getpos()))
    def handle_endtag(self, tag):
        if tag in self.VOID: return
        if not self.stack:
            self.errs.append('extra </%s> at %s' % (tag, self.getpos())); return
        if self.stack[-1][0] != tag:
            self.errs.append('mismatch </%s> while open <%s> at %s' % (tag, self.stack[-1][0], self.getpos()))
            # pop until match
            for i in range(len(self.stack)-1, -1, -1):
                if self.stack[i][0] == tag:
                    del self.stack[i:]
                    return
        else:
            self.stack.pop()

pages = sorted(ROOT.glob('rireki/**/*.html')) + sorted(ROOT.glob('furusato/**/*.html'))
for p in pages:
    s = p.read_text(encoding='utf-8')
    app = p.relative_to(ROOT).parts[0]
    rel = '/'.join(p.relative_to(ROOT).parts)
    # parse
    c = Check(); c.feed(s); c.close()
    for e in c.errs[:5]:
        problems.append('%s: HTML %s' % (rel, e))
    for t in [t for t, _ in c.stack]:
        problems.append('%s: unclosed <%s>' % (rel, t))
    dup = {i for i in c.ids if c.ids.count(i) > 1}
    if dup:
        problems.append('%s: duplicate id %s' % (rel, dup))
    # theme wiring
    if s.count('id="theme-toggle"') != 1: problems.append('%s: theme-toggle count %d' % (rel, s.count('id="theme-toggle"')))
    if s.count("jp-theme") < 1: problems.append('%s: no theme init' % rel)
    if not __import__('re').search(r'js/theme\.js\?v=\d', s): problems.append('%s: no theme.js' % rel)
    if not __import__('re').search(r'style\.css\?v=\d', s): problems.append('%s: style version' % rel)
    if re.search(r'prefers-color-scheme', s): problems.append('%s: leftover prefers-color-scheme' % rel)
    if s.count('name="theme-color"') != 1: problems.append('%s: theme-color count %d' % (rel, s.count('name="theme-color"')))
    # analytics / adsense
    if 'G-KHGJPR4GH3' not in s: problems.append('%s: GA4 missing' % rel)
    if 'ca-pub-6357760379773666' not in s: problems.append('%s: adsense missing' % rel)
    # old palette
    for old in ['#2c4a7c', '#c1542a', '#f4f5f8', '#0d1015', '#faf7f2', '#100e0c']:
        if old in s: problems.append('%s: old color %s' % (rel, old))
    # links
    for href in re.findall(r'href="([^"]+)"', s):
        u = urlparse(href)
        if u.scheme or href.startswith('#') or href.startswith('mailto:') or href.startswith('//'):
            continue
        target = (p.parent / href.split('#')[0].split('?')[0]).resolve()
        if href in ('', './'):
            target = p.parent if p.name == 'index.html' else p.parent
        if str(target).endswith('/') or target.is_dir():
            target = target / 'index.html'
        if not target.exists():
            problems.append('%s: broken link %s' % (rel, href))
    # script/style assets referenced exist
    for src in re.findall(r'src="((?:\.\./)?(?:js/)?[^":]+)"', s):
        if src.startswith('http'): continue
        t = (p.parent / src.split('?')[0]).resolve()
        if not t.exists(): problems.append('%s: missing asset %s' % (rel, src))

# CSS checks
for css in ['rireki/style.css', 'furusato/style.css']:
    s = (ROOT / css).read_text(encoding='utf-8')
    if 'prefers-color-scheme' in s: problems.append(css + ': prefers-color-scheme remains')
    if 'html[data-theme="dark"]' not in s: problems.append(css + ': no dark theme block')
    if 'color-scheme:light' not in s: problems.append(css + ': no color-scheme light')
    # brace balance
    if s.count('{') != s.count('}'): problems.append(css + ': brace mismatch %d/%d' % (s.count('{'), s.count('}')))

print('pages checked:', len(pages))
if problems:
    print('\n'.join(problems))
else:
    print('no problems found')
