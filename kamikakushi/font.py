import re,base64,io
from fontTools.ttLib import TTFont
from fontTools import subset
need=set(map(ord,open('out/chars.txt',encoding='utf8').read()))
css=open('font/x/package/400.css').read();out=[];got=set()
for b in re.findall(r'@font-face\s*{(.*?)}',css,re.S):
    f=re.search(r'files/([^)"\']+\.woff2)',b).group(1);ur=re.search(r'unicode-range:\s*([^;]+)',b).group(1);rs=set()
    for p in ur.split(','):
        p=p.strip()[2:]
        a,_,c=p.partition('-');a2=int(a.replace('?','0'),16);c2=int(c,16) if c else int(a.replace('?','F'),16);rs|={x for x in need if a2<=x<=c2}
    rs-=got
    if not rs: continue
    t=TTFont('font/x/package/files/'+f);rs&=set(t.getBestCmap())
    if not rs: continue
    o=subset.Options();o.flavor='woff2';o.layout_features=['kern'];s=subset.Subsetter(o);s.populate(unicodes=rs);s.subset(t);t.flavor='woff2';q=io.BytesIO();t.save(q);got|=rs
    out.append("@font-face{font-family:YS;src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}"%(base64.b64encode(q.getvalue()).decode(),','.join('U+%X'%x for x in sorted(rs))))
open('out/font.css','w').write(''.join(out));print('font',sum(map(len,out)),'missing',''.join(map(chr,sorted(need-got)))[:80])
