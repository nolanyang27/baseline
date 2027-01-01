"""Turns summaries and paragraphs into training examples. Every size label is proven by the math or follows from a deletion."""
import pickle,json,gzip,glob,re,sys,random
from multiprocessing import Pool
from collections import Counter
from teach import *
UNIT={'months','month','weeks','week','days','day','years','year','mg','hours','h','hour','minutes','min','g','kg','ml','-','mm','cm','μg','mcg','iu','th','yr','y','°','±','centers','centres','sites','hospitals','countries','ng','mmol','kcal','mmhg','items','item','point','points'}
def sizelike(tk,i):
    k=tk[i]; n=len(tk)
    return k.num is not None and k.dec==0 and k.num>=8 and k.glue!=1 and not(1985<=k.num<=2030 and k.glue==0) and not(i+1<n and (tk[i+1].t in UNIT or tk[i+1].t=='%')) and not(i and tk[i-1].t in('±','-','<','>','≥','≤','aged','age','week','month','day'))
def pairs(tk):
    """two sizes written as (n = a) ... (n = b), or as a and b next to words such as group, assigned, placebo"""
    n=len(tk); I=[i for i in range(n) if sizelike(tk,i)]; out=[]
    N=[i for i in I if i>1 and tk[i-1].t=='=' and tk[i-2].t=='n']
    for a,b in zip(N,N[1:]):
        if b-a<=40: out.append((a,b))
    if not out:
        W={'group','groups','arm','arms','assigned','randomized','randomised','allocated','placebo','control','controls','received','receive'}
        for a,b in zip(I,I[1:]):
            if b-a<=22 and a not in N and {t.t for t in tk[max(0,a-14):b+12]}&W and .33<tk[a].num/tk[b].num<3 and tk[a].num>=12 and tk[b].num>=12: out.append((a,b))
    return out
def same(a,b,t=0.0): return abs(a-b)<=t*max(a,b)
def example(text,src,pid,tk=None):
    tk=tokenize(text)
    if not 25<=len(tk)<=900: return None
    an,sn,amb=anchors(tk,text)
    if not an: return None
    A,pc,s=arms(tk,sn); G=pairs(tk); rows=[]; sl=[i for i in range(len(tk)) if sizelike(tk,i)]
    gset={i for g in G for i in g}
    for a in an:
        b=settle(tk,prove(tk,sn,a,A,pc,s)); r=dict(a); r['lab']=None
        if b:
            x,y=b[2],b[3]; far=max(abs(sn[q]-sn[a['i']]) for q in(x[0],y[0],x[2],y[2]) if q is not None); po=x[0] is None
            ok=(b[0]==1 and not po and far<=1) or (b[0]==1 and po and far==0 and x[1] in gset and y[1] in gset) or (b[0]==2 and far==0 and not po)
            if b[0]==1 and not po and far==1 and b[1]>1.2: ok=False
            if ok: r['lab']=(x,y); r['w']=1.0 if b[0]==1 else 0.6; r['po']=po
        if r['lab'] is None and (not any(0<q-p<=40 for p in sl for q in sl) or (tk[a['i']-1].t!='=' and any(t.t=='per' for t in tk[a['hi']+1:a['hi']+5]))): r['none']=True
        rows.append(r)
    return dict(t=[k.t for k in tk],v=[k.num for k in tk],d=[k.dec for k in tk],g=[k.glue for k in tk],u=[k.up for k in tk],sn=sn,amb=sorted(amb),rows=rows,G=G,src=src,pid=pid)
def job(x):
    kind,fn=x; out=[]; words=Counter()
    if kind=='abs': items=[(d['text'],d['pmid'] or d['id']) for d in fn]
    elif kind=='pass': items=[(p,d['pmid']) for l in gzip.open(fn,'rt') for d in [json.loads(l)] for p in d['ps']]
    else: 
        from mine_ft import passages
        items=[]
        for f in fn:
            t=open(f,errors='replace').read(); pm=re.search(r'^PMID: (\d+)',t,re.M); items+=[(p,pm and pm.group(1)) for p in passages(t)]
    rnd=random.Random(1)
    for t,p in items:
        if p in BAD: continue
        e=example(t,kind,p)
        if e is None: continue
        words.update(k for k,v in zip(e['t'],e['v']) if v is None)
        useful=any(r['lab'] for r in e['rows'])
        if kind=='abs' or useful or rnd.random()<.25: out.append(e)
    return out,words
BAD={d['pmid'] for d in json.load(open('dev_raw.json'))}
if __name__=='__main__':
    docs=pickle.load(open('docs.pkl','rb')); ft=sorted(glob.glob('ft/*.txt'))
    J=[('abs',docs[i:i+2500]) for i in range(0,len(docs),2500)]+[('ft',ft[i:i+500]) for i in range(0,len(ft),500)]
    if len(sys.argv)>1: J=J[::int(sys.argv[1])]
    with Pool(4) as P: R=P.map(job,J,chunksize=1)
    E=[e for o,_ in R for e in o]; W=Counter()
    for _,w in R: W.update(w)
    lab=sum(1 for e in E for r in e['rows'] if r['lab']); non=sum(1 for e in E for r in e['rows'] if r.get('none'))
    print(len(E),'examples',sum(len(e['rows']) for e in E),'results',lab,'proven',non,'none',len(W),'words')
    pickle.dump((E,W),open('ex.pkl','wb'),protocol=4)
