#!/usr/bin/env python3
"""src/ の部品を shell.html に結合して index.html をつくる（SEAL LIFE と同じ方式）"""
import glob, pathlib
here = pathlib.Path(__file__).resolve().parent
shell = (here / 'src' / 'shell.html').read_text(encoding='utf-8')
js = '\n'.join(pathlib.Path(f).read_text(encoding='utf-8') for f in sorted(glob.glob(str(here / 'src' / '[0-9]*.js'))))
def face(spots):
    dots = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#bcc3d4"/>' for x, y, r in spots)
    return ('<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#fbf9f8" stroke="#5d85d2" stroke-width="4"/>' + dots +
            '<g fill="#17151a"><ellipse cx="22" cy="31" rx="3.6" ry="4.4"/><ellipse cx="42" cy="31" rx="3.6" ry="4.4"/><ellipse cx="32" cy="38" rx="3.6" ry="2.4"/></g>'
            '<path d="M32 40q-3 4-6 2M32 40q3 4 6 2M16 39l-9-1M16 43l-8 3M48 39l9-1M48 43l8 3" stroke="#6b6670" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>')
shell = shell.replace('<!--AV-->', face([])).replace('<!--AV2-->', face([(24, 14, 4), (38, 11, 3), (45, 20, 3.4), (18, 22, 2.6)]))
(here / 'index.html').write_text(shell.replace('/*__JS__*/', js), encoding='utf-8')
print('index.html built', (here / 'index.html').stat().st_size)
