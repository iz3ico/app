import pathlib
r=pathlib.Path(__file__).parent
js='\n'.join(p.read_text() for p in sorted((r/'src').glob('*.js')))
out=(r/'src/shell.html').read_text().replace('/*__JS__*/',js)
d=r/'dist' if (r/'dist').is_dir() else r
(d/'index.html').write_text(out)
print(len(out),'bytes')
