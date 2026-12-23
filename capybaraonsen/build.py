import glob, pathlib
d = pathlib.Path(__file__).resolve().parent
js = '\n'.join(f.read_text(encoding='utf-8') for f in sorted((d / 'src').glob('*.js')))
(d / 'index.html').write_text((d / 'src' / 'shell.html').read_text(encoding='utf-8').replace('/*__JS__*/', js), encoding='utf-8')
