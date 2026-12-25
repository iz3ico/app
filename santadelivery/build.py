import pathlib
d=pathlib.Path(__file__).parent; s=d/'src'
h=(s/'head.html').read_text()
js=''.join((s/f).read_text() for f in ['core.js','city.js','actors.js','game.js','main.js'])
(d/'index.html').write_text(h+js+'</script>\n</body>\n</html>\n')
print('ok', (d/'index.html').stat().st_size)
