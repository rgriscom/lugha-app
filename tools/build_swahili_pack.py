"""Build the Swahili demo pack (app/packs/swa) from open sources.
  dictionary  Wiktionary via kaikki.org   CC BY-SA 4.0
  word audio  Wikimedia Commons           licence recorded per file
  stories     Storybooks Tanzania         CC BY
Run: python3 tools/build_swahili_pack.py     (downloads are cached in tools/.cache)
  --cached   build at once from what is already downloaded
"""
import collections, json, os, re, shutil, sys, time, urllib.parse, urllib.request
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from storybooks import parse
CACHE=HERE+'/.cache'; FINAL=HERE+'/../app/packs/swa'; OUT=FINAL+('.tmpc' if '--cached' in sys.argv else '.tmp'); CACHED='--cached' in sys.argv; UA={'User-Agent':'language-app-poc/0.1 (offline demo build)'}
STORIES="0087 0008 0327 0302 0156 0001 0296 0004 0141 0110".split()
LESSONS=[
 ('salamu','Salamu','Greetings','0087',"hujambo sijambo habari nzuri karibu asante kwaheri shikamoo marahaba tafadhali"),
 ('familia','Familia','Family','0087',"mama baba bibi babu kaka dada mtoto mjomba shangazi rafiki"),
 ('namba','Namba','Numbers','0327',"moja mbili tatu nne tano sita saba nane tisa kumi"),
 ('wanyama','Wanyama','Animals','0327',"tembo twiga simba nyati ndege samaki chura mbuzi mbwa kuku"),
 ('mwili','Mwili','The body','0141',"kichwa jicho sikio pua mdomo mkono mguu tumbo jino kidole"),
 ('sokoni','Sokoni','At the market','0296',"ndizi mkate sukari sabuni pesa tunda maji chai nyama chumvi"),
 ('nyumbani','Nyumbani','At home','0001',"nyumba mlango kitanda kiti meza dirisha sahani kikombe kisu taa"),
 ('vitendo','Vitendo','Actions','0008',"imba soma kimbia lala pika cheza andika ogelea sikiliza fanya"),
]
SOUNDS=dict(p.split('=') for p in "a=asali b=baba ch=chura d=dada dh=dhahabu e=embe f=fisi g=gari gh=ghali h=habari i=imba j=jino k=kuku l=lala m=mama n=nanasi ng'=ng'ombe ny=nyoka o=ona p=paka r=rafiki s=samaki sh=shule t=tembo th=thelathini u=uso v=vaa w=wimbo y=yai z=zawadi".split())
TOPICS=[('wanyama','Wanyama','Animals','Mammals Birds Fish Insects Reptiles Animals Amphibians'),('mwili','Mwili','Body','Anatomy|Body parts|Face'),
 ('watu','Watu na familia','People and family','Family|Male family members|Female family members|Marriage'),('chakula','Chakula','Food','Foods|Fruits|Vegetables|Meals|Beverages|Spices'),
 ('nyumba','Nyumba na vyombo','House and tools','Furniture|Containers|Tools|Rooms|Home|Kitchenware'),('mazingira','Mazingira','Land and weather','Weather|Water|Landforms|Trees|Plants|Nature|Bodies of water'),
 ('muda','Muda na namba','Time and numbers','Time|Days of the week|Months|Cardinal numbers|Seasons|Times of day'),('rangi','Rangi na hisia','Colours and feelings','Colors|Emotions')]
TOPICS=[(a,b,c,set(d.split('|') if '|' in d else d.split())) for a,b,c,d in TOPICS]
# Hand-checked corrections to the automatic word->entry links. '' = leave unlinked.
FIX=dict(p.split('=') for p in """wana=wa_na una=wa_na hana=wa_na kichane= kichanja= ikawa=kuwa kilichopita=pita ililia=lia inaitwa=itwa hakujibu=jibu
kutokana=tokana kumwacha=acha alijifunza=jifunza alivyojifunza=jifunza anajinyoosha=nyoosha walikuwa=kuwa wanaenda=enda wakaenda=enda kwenda=enda
hawakupata=pata kinjia=njia kumpa=pa wakampa=pa kumrudishia=rudisha akamuuliza=uliza kupikia=pika likiwa=kuwa wawe=kuwa waweze=weza kuni=kuni
mwanangu=mwana mwanaye=mwana kuzila=la alikula=la wanakuja=ja linakuja=ja anaunguruma=nguruma poo= tom= wangari= nobel= wake=ake kujisikia=sikia akabeuwa=
anajitwisha=twisha achungulie=chungulia mahitaji=hitaji chenga= hababaiki=babaika atakapopatwa=pata alipatwa=pata akapatwa=pata zao=ao kwao=ao yao=ao kifupi=fupi hukimbia=kimbia alikula=la penati=penalti mkubwa=kubwa tenga= kuendeleza=""".split())
FIX={k:v.replace('_',' ') for k,v in FIX.items()}

def get(url,path):
    if os.path.exists(path) and os.path.getsize(path): return
    os.makedirs(os.path.dirname(path),exist_ok=True)
    for t in range(7):
        try:
            d=urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=60).read(); open(path+'.part','wb').write(d); os.replace(path+'.part',path); return
        except Exception as e:
            if getattr(e,'code',0)==404: raise
            time.sleep(max(2**t,int((getattr(e,'headers',None) or {}).get('Retry-After') or 0)))
    raise RuntimeError('download failed '+url)

norm=lambda s:s.lower().replace('’',"'").replace('‘',"'")
E=collections.defaultdict(list); forms=collections.defaultdict(list)
for l in open(CACHE+'/sw.jsonl'):
    d=json.loads(l); w=d['word']
    if d['pos'] in('prefix','suffix','infix','name','character','symbol'): continue
    for f in d.get('forms',[]):
        if not {'table-tags','inflection-template'}&set(f.get('tags',[])): forms[norm(f['form']).strip('-')].append((w,d['pos']))
    E[norm(w).strip('-')].append(d)
GLOSS={'mdogo':['small, little (form of -dogo)','younger brother or sister'],'kuwa':['to be','that (joins two clauses)'],'kwaheri':['goodbye'],'nzuri':['good, nice (form of -zuri)'],'chochote':['any, anything'],'naye':['and he/she; with him/her'],'nao':['and them; with them']}   # hand-written where Wiktionary only cross-refers
AGREE={}
SW={}
for l in open(HERE+'/glosses_sw.txt'):
    if l.strip() and l[0]!='#':
        k,v=l.strip().split('|'); SW[k]=[x.strip() for x in v.split(';')]
TAG={'n':'noun','v':'verb','a':'adj','d':'adv','i':'intj'}
def sw_senses(w,default):
    return [[TAG[m[1]],m[2]] if (m:=re.match(r'([nvadi]):(.+)',x)) else ['' if any(re.match('[nvadi]:',y) for y in SW[w]) else default,x] for x in SW[w]]
def senses(d):
    if d['word'] in GLOSS: return GLOSS[d['word']]
    o=[]
    for s in d['senses']:
        g=(s.get('glosses') or [''])[-1]
        if m:=re.search(r'inflected (?:form|form and adverbial form) of -?([\w-]+)(?:: (.*))?$',g):
            # "mrefu = m-class form of -refu": remember the base word instead of showing grammar codes
            if m[1]=='a': o.insert(0,'of (linking word)') if 'of (linking word)' not in o else None
            elif m[2]: o.append(m[2])
            else: AGREE.setdefault(norm(d['word']),norm(m[1]))
            continue
        if '[[Appendix' in g: continue
        if re.search(r'\b(form|plural) of ',g) and ': ' in g and 'obsolete' not in s.get('tags',[]): o.append(g.split(': ',1)[1]); continue
        if {'form-of','alt-of','obsolete','vulgar','derogatory','offensive','slang'}&set(s.get('tags',[])): continue
        g=(s.get('glosses') or [''])[-1]
        if re.search(r'\bsex|copulat|menstruat|private parts|philander|bathroom',g): continue
        if g and not re.match(r'(inflection|plural|[\w\s-]*\bform) of',g): o.append(g)
    return o
LEM={w:ds for w,ds in ((w,[d for d in ds if senses(d)]) for w,ds in E.items()) if ds}
VERBS={w for w,ds in LEM.items() if any(d['pos']=='verb' for d in ds)}
PRE=re.compile(r"(?:ha|si|hu)?(?:ni|u|w|a|tu|m|mw|wa|ki|vi|i|li|ya|zi|ku|pa)?(?:na|me|li|ta|ka|ki|nge|ku|ja|si)?(?:po|o|ye|yo|cho|lo|vyo|zo)?(?:ku|kw)?(?:ni|ku|m|mw|wa|ki|vi|i|li|ya|zi|tu|ji)?")
def link(w):
    if w in FIX: return FIX[w] if FIX[w] in LEM else None
    if w in LEM: return w
    if AGREE.get(w) in LEM: return AGREE[w]
    for lem,pos in forms.get(w,[]):
        if norm(lem) in LEM: return norm(lem)
    if w.endswith('ni') and w[:-2] in LEM: return w[:-2]          # locative -ni
    for i in range(1,len(w)-1):
        if PRE.fullmatch(w[:i]):
            for c in (w[i:],w[i:-1]+'a'):
                if len(c)>2 and c in VERBS: return c
POS=dict(noun='noun',verb='verb',adj='adj',adv='adv',num='num',intj='intj')
def audio_of(ds):
    for d in ds:
        for s in d.get('sounds',[]):
            if s.get('mp3_url'): return s['audio'],s['mp3_url']
def topics(ds):
    c={x['orig'][3:] for d in ds for s in d['senses'] for x in s.get('categories',[]) if x.get('orig','').startswith('sw:')}
    return [t[0] for t in TOPICS if c&t[3]]

if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
used=collections.OrderedDict(); review=collections.OrderedDict(); stories=[]; total=0
for sid in STORIES:
    s=parse(f'{CACHE}/stories/{sid}.html'); m=s['meta']; pages=[]
    for p in s['pages']:
        sw=p['sw'] or s['sw']; toks=[]
        for t in re.findall(r"\w+(?:['’]\w+)*|[^\w]+",sw):
            if re.match(r'[^\W\d]',t):
                e=link(norm(t)); total+=1; review[norm(t)]=e
                if e:
                    k=norm(t); verb=k!=e and any(d['pos']=='verb' for d in LEM[e]) and not any(p!='verb' for l,p in forms.get(k,[]) if norm(l)==e)
                    used.setdefault(e,1); toks.append([t,e,'verb'] if verb else [t,e]); continue
            toks.append([t])
        base=f'stories/{sid}/{p["n"]}'
        for k,x in(('img','jpg'),('audio','mp3')):
            get(p[k],f'{CACHE}/media/{base}.{x}'); os.makedirs(f'{OUT}/stories/{sid}',exist_ok=True); shutil.copy(f'{CACHE}/media/{base}.{x}',f'{OUT}/{base}.{x}')
        pages.append(dict(t=toks,tr={'en':p['en'] or s['en']},img=base+'.jpg',audio=base+'.mp3'))
    size=sum(os.path.getsize(f'{OUT}/stories/{sid}/{f}') for f in os.listdir(f'{OUT}/stories/{sid}'))
    stories.append(dict(id=sid,title=s['sw'],tr={'en':s['en']},level=int(m['level'][-1]),bytes=size,pages=pages,
      credit=dict(author=m['written by'],art=m['illustrated by'],translator=m['translated by'],reader=m['read by'],license=m['license'],source=m['src'])))
for w in SOUNDS.values(): used.setdefault(w,1)
for l in LESSONS:
    for w in l[4].split(): used.setdefault(w,1)
SKIP=set('kuma baka hanjamu tako titi dodo mboo uume uke'.split())   # not for a demo that children may use
extra=collections.Counter()
for w,ds in LEM.items():                      # top up topics with entries that have a recording
    if ' ' in w or len(w)>11 or w in SKIP: continue
    for t in topics(ds):
        if w not in used and audio_of(ds) and extra[t]<14: extra[t]+=1; used[w]=1
missing=[w for w in used if w not in LEM]
if missing: print('NOT IN DICTIONARY:',missing)
aud={w:audio_of(LEM[w]) for w in used if w in LEM}
aud={w:a for w,a in aud.items() if a}
cf=CACHE+'/commons.json'; info=json.load(open(cf)) if os.path.exists(cf) else {}
need=[a[0] for a in aud.values() if a[0] not in info]
for i in range(0,len(need),50):
    q=urllib.parse.urlencode(dict(action='query',format='json',prop='imageinfo',iiprop='extmetadata',iiextmetadatafilter='Artist|LicenseShortName',titles='|'.join('File:'+n for n in need[i:i+50])))
    tmp=f'{CACHE}/api-{abs(hash(q))}.json'; get('https://commons.wikimedia.org/w/api.php?'+q,tmp); r=json.load(open(tmp)); os.remove(tmp)
    for p in r['query']['pages'].values():
        x=p.get('imageinfo',[{}])[0].get('extmetadata',{}); info[p['title'][5:].replace(' ','_')]=info[p['title'][5:]]=[re.sub('<[^>]+>','',x.get(k,{}).get('value','')).strip() for k in('Artist','LicenseShortName')]
    json.dump(info,open(cf,'w')); time.sleep(1)
if not CACHED:                                # Wikimedia allows anonymous clients ~1 file per 10 s; lesson words come first.
    first=[w for l in LESSONS for w in l[4].split()]+list(SOUNDS.values())   # Safe to stop any time and finish with --cached.
    for w in dict.fromkeys(first+list(used)):
        if w in aud:
            c=f'{CACHE}/media/words/'+re.sub(r'[^A-Za-z0-9.-]','_',aud[w][0])+'.mp3'
            if not os.path.exists(c):
                try: get(aud[w][1],c)
                except Exception as x: print('no audio',w,x)
                time.sleep(10)
entries=[]; credits=collections.Counter(); ab=0; os.makedirs(OUT+'/words')
for n,(w,_) in enumerate(sorted(used.items())):
    if w not in LEM: continue
    ds=LEM[w]; g=[]
    for d in ds:
        for x in senses(d)[:4]:
            if x not in [y[1] for y in g]: g.append(['' if w in GLOSS else POS.get(d['pos'],''),x])
    e=dict(id=w,hw=ds[0]['word'],g={'en':g[:6]})
    if w in SW: e['g']['sw']=sw_senses(w,g[0][0])
    else: print('NO SWAHILI DEFINITION:',w)
    pl=next((f['form'] for d in ds for f in d.get('forms',[]) if 'plural' in f.get('tags',[]) and 'class' in ' '.join(f['tags'])),None)
    if pl and pl!=w: e['pl']=pl
    if t:=topics(ds): e['topics']=t
    if w in aud:
        name,url=aud[w]; fn=re.sub(r'[^a-z0-9]+','-',w)+f'-{n}.mp3'
        c=f'{CACHE}/media/words/'+re.sub(r'[^A-Za-z0-9.-]','_',name)+'.mp3'
        if os.path.exists(c):
            shutil.copy(c,f'{OUT}/words/{fn}'); e['audio']='words/'+fn; ab+=os.path.getsize(c); credits[tuple(info.get(name) or ['?','?'])]+=1
    entries.append(e)
have={e['id'] for e in entries}
pack=dict(id='swa',name='Kiswahili',glossLangs=['sw','en'],theme={'ink':'#0d3b4f','sound':'#ffb81c'},
  topics=[dict(id=a,title={'sw':b,'en':c}) for a,b,c,_ in TOPICS],entries=entries,audioBytes=ab,stories=stories,
  sounds=[[k,v] for k,v in SOUNDS.items() if v in have],
  lessons=[dict(id=a,title={'sw':b,'en':c},story=s,words=[w for w in ws.split() if w in have]) for a,b,c,s,ws in LESSONS],
  credits=[dict(who=k[0],license=k[1],files=v) for k,v in credits.most_common()])
json.dump(pack,open(OUT+'/pack.json','w'),ensure_ascii=False,separators=(',',':'))
with open(HERE+'/links_to_review.tsv','w') as f:
    f.write('word\tlinked_entry\tgloss\n'); G={e['id']:e['g']['en'][0][1] for e in entries}
    for w,e in review.items(): f.write(f'{w}\t{e or ""}\t{G.get(e,"")}\n')
un=[w for w,e in review.items() if not e]
shutil.rmtree(FINAL,ignore_errors=True); os.replace(OUT,FINAL); OUT=FINAL
print(len(entries),'entries',sum('audio' in e for e in entries),'audio',ab//1024,'KB | pack.json',os.path.getsize(OUT+'/pack.json')//1024,'KB | stories',sum(s['bytes'] for s in stories)//1024,'KB')
print('word types',len(review),'unlinked',un); print(pack['credits'][:12]); print('lessons without audio:',[w for l in pack['lessons'] for w in l['words'] if w not in aud],[v for v in SOUNDS.values() if v not in aud])
