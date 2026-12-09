#!/usr/bin/env python3
"""Build the hosted preview of BYG SMART from the repo site.

  python3 sites/bygsmart/preview/build.py <out_dir> <lib_base> <font_mode>
    lib_base   'https://cdn.jsdelivr.net/npm' for publishing, or a local path prefix for testing
    font_mode  'google' (Google Fonts) or 'local' (keep the woff2 files, for offline tests)

Changes against the repo site: labelled as a design preview (title, badge,
noindex), no canonical/Open Graph/JSON-LD identity of the live site, and the
libraries load from npm via jsDelivr instead of vendored copies.
"""
import os, re, shutil, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # sites/bygsmart
out, base, font_mode = sys.argv[1], sys.argv[2].rstrip('/'), sys.argv[3]
shutil.rmtree(out, ignore_errors=True)
skip_dirs = {'.shots', 'spare', 'vendor', 'preview'} | ({'fonts'} if font_mode == 'google' else set())
for root, dirs, files in os.walk(SRC):
    dirs[:] = [d for d in dirs if d not in skip_dirs]
    for f in files:
        if f in ('.gitignore', 'README.md'):
            continue
        rel = os.path.relpath(os.path.join(root, f), SRC)
        os.makedirs(os.path.join(out, os.path.dirname(rel)), exist_ok=True)
        shutil.copy2(os.path.join(root, f), os.path.join(out, rel))

p = os.path.join(out, 'index.html'); s = open(p).read()
def sub(old, new, count=1):
    global s
    assert old in s, old[:80]
    s = s.replace(old, new, count)

sub('<title>Byggestyring til håndværkere og gratis beregnere | BYG SMART</title>',
    '<title>BYG SMART forside: designforslag</title>\n'
    '<meta name="claude:search" content="A design preview of a scroll-animated homepage for a Danish construction-management app. '
    'Scrolling plays a film: a 3D house is planned, dug, poured and built, a room is scanned in AR on a phone, then AI chat, a quote, '
    'a punch list, a dusk reveal, trades, numbers, prices and a call to action. Blueprint blues, white and night navy, built with the '
    'OMNIWARE website design engine.">\n<meta name="robots" content="noindex, nofollow">')
s = re.sub(r'<link rel="canonical"[^>]*>\n', '', s)
s = re.sub(r'<meta property="og:[^>]*>\n', '', s)
s = re.sub(r'<script type="application/ld\+json">.*?</script>\n', '', s, flags=re.S)
if font_mode == 'google':
    s = re.sub(r'<link rel="preload" href="assets/fonts/[^>]*>\n', '', s)
    sub('<link rel="stylesheet" href="omniware/omniware.css">',
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..800&family=JetBrains+Mono:wght@500;600;700&display=swap">\n'
        '<link rel="stylesheet" href="omniware/omniware.css">')
sub('<script type="importmap">{"imports":{"three":"./omniware/vendor/three.module.min.js","three/addons/":"./omniware/vendor/addons/"}}</script>',
    '<script type="importmap">{"imports":{"three":"%s/three@0.187.0/build/three.module.js"}}</script>' % base)
sub('<script src="omniware/vendor/gsap.min.js"></script>', '<script src="%s/gsap@3.15.1/dist/gsap.min.js"></script>' % base)
sub('<script src="omniware/vendor/ScrollTrigger.min.js"></script>', '<script src="%s/gsap@3.15.1/dist/ScrollTrigger.min.js"></script>' % base)
sub('<script src="omniware/vendor/lenis.min.js"></script>', '<script src="%s/lenis@1.3.30/dist/lenis.min.js"></script>' % base)
badge = ('<div class="preview-badge" aria-label="Designforslag, ikke den live side">Designforslag · ikke den live side</div>\n'
         '<style>.preview-badge{position:fixed;left:14px;bottom:14px;z-index:95;pointer-events:none;'
         'font:500 11px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.02em;color:#fff;background:rgba(9,18,38,.74);'
         'padding:7px 11px;border-radius:99px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);white-space:nowrap}'
         '@media(max-width:760px){.preview-badge{left:50%;translate:-50% 0;bottom:3px;font-size:9px;padding:4px 8px}}</style>\n')
sub('<body class="is-loading">', '<body class="is-loading">\n' + badge)
assert 'omniware/vendor' not in s
open(p, 'w').write(s)

if font_mode == 'google':
    c = os.path.join(out, 'css/site.css'); css = open(c).read()
    css2 = re.sub(r'@font-face \{[^}]*\}\n', '', css)
    assert css2.count('@font-face') == 0 and css2 != css
    open(c, 'w').write(css2)
print('built', out)
