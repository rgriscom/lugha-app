import re,html,glob,json,collections
def cl(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s))).strip()
def parse(f):
    t=open(f).read();h=re.search(r'<h1>(.*?)</h1>',t,re.S).group(1)
    g=lambda c:cl(re.search(r'class="%s">(.*?)</span>'%c,h,re.S).group(1))
    c=t[t.index('id="colophon"'):]
    m={k.lower():cl(v) for k,v in re.findall(r'colophon-heading">([^<:]+):</span>(.*?)</h5>',c,re.S)}
    m['license']=re.search(r'rel="license" href="([^"]+)"',c).group(1);sm=re.search(r'href="([^"]*africanstorybook[^"]*)"',c);m['src']=sm and sm.group(1)
    P=[]
    for b in re.split(r'id="text(?=\d\d")',t[:t.index('id="colophon"')])[1:]:
        n=b[:2];x=re.findall(r'-txt (l1|l2)">(.*?)</div>',b,re.S)
        im=re.search(r'img-responsive" src="([^"]+)"',b);au=re.search(r'<audio id="audio\d+"[^>]*src="([^"]+)"',b)
        d={k:cl(v) for k,v in x};P.append(dict(n=n,sw=d.get('l1'),en=d.get('l2'),img=im and im.group(1),audio=au and au.group(1)))
    return dict(id=f[-9:-5],sw=g('l1'),en=g('l2'),meta=m,pages=P)
