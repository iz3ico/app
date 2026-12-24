import glob, pathlib
here = pathlib.Path(__file__).resolve().parent
shell = (here / 'src' / 'shell.html').read_text(encoding='utf-8')
js = '\n'.join(pathlib.Path(f).read_text(encoding='utf-8') for f in sorted(glob.glob(str(here / 'src' / '[0-9]*.js'))))
(here / 'index.html').write_text(shell.replace('/*__JS__*/', js), encoding='utf-8')
