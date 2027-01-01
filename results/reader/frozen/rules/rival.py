"""The rival: the best reader I could build from plain rules, with the same arithmetic. No network."""
import json,sys,itertools,math
from teach import *; from build import pairs,sizelike; from synth import name
SUBG={'subgroup','subgroups','subset','matched','matching','protocol','stratum','strata','sensitivity','younger','older','without','tertile','quartile','quintile'}
REGR={'associated','association','predictor','predictors','predicted','predict','independent','independently','factor','factors','multivariable','multivariate','increase','increment'}
SUBG|={'compliance','adherence','stratum','strata','those','extension'}
PEOPLE={'patients','patient','participants','children','women','men','people','individuals','adults','infants','those','subjects','persons'}
THINGS={'clinics','clinic','practices','clusters','cluster','schools','villages','households','wards','centers','centres','sites','hospitals','countries','units','facilities','cases','events','deaths','episodes','studies','trials','rcts'}
def person(tk,i):
    """the same plain checks the reader has: not places, events or 'per 1000'"""
    for j in range(i+1,min(i+4,len(tk))):
        if tk[j].num is not None or not tk[j].t[0].isalpha(): break
        if tk[j].t in THINGS: return False
        if tk[j].t in PEOPLE or tk[j].t in('of','in','with','were','to','and','had'): break
    return not(i and tk[i-1].t in('/','per') and tk[i].num in(100,1000,10000,100000))
def part(tk,sn,i):
    for j in range(i-1,max(1,i-22),-1):
        if sn[j]!=sn[i]: break
        if tk[j].t in PEOPLE and (tk[j+1].num is not None or tk[j+1].t in('with','without','aged','who','whose','over','under','older','younger')) and (tk[j-1].t in('in','among','for','the') or tk[j-2].t in('in','among','for')): return True
    return False
def everyone(tk,a,b):
    d=abs(a-b); return d>=8 and d!=min(a,b) and d>=.2*max(a,b) and any(k.num==d for k in tk)
TYPES=['odds','risk','hazard','rate']
def words(tk,ix): return {tk[i].t for i in ix if tk[i].num is None and len(tk[i].t)>2}
def narrow(ty,k,n1,n0):
    if ty==RR: return False
    u=.5*10**-max(k[3],1); se=math.log((k[2]+u)/max(k[1]-u,1e-6))/3.92
    return se*se<.9*(4 if ty==OR else 1)*(1/n1+1/n0)
def prep(text):
    tk=tokenize(text); an,sn,_=anchors(tk,text); A,pc,s=arms(tk,sn); out=[]
    G=[g for g in pairs(tk) if person(tk,g[0]) and person(tk,g[1]) and not everyone(tk,tk[g[0]].num,tk[g[1]].num)]; NM={g:(name(tk,(g[0],g[0],None)),name(tk,(g[1],g[1],None))) for g in G}
    for a in an:
        if a['conf']!=95: continue
        i=a['i']; b=settle(tk,prove(tk,sn,a,A,pc,s)); S=[j for j in range(len(tk)) if sn[j]==sn[i]]; w=words(tk,[j for j in S if j<=a['hi']+12])
        near=sorted([(x,y) for x in A for y in A if sn[x[0]]==sn[y[0]] and x[0]<y[0] and x[1]<y[0] and 0<=sn[i]-sn[x[0]]<=1 and not(x[1]!=y[1] and tk[x[1]].num==tk[y[1]].num==tk[x[0]].num+tk[y[0]].num)],key=lambda q:(sn[i]-sn[q[0][0]],abs(i-q[1][0])))
        c=[]
        for g in G:
            if sn[g[0]]>sn[i]: continue
            A_,B_=NM[g]; turn=None
            if A_ and B_:
                wa,wb=words(tk,A_),words(tk,B_); wa,wb=wa-wb,wb-wa; st=[j for j in S if j<=a['hi']+14]
                pa=[j for j in st if tk[j].t in wa]; pb=[j for j in st if tk[j].t in wb]
                if pa or pb: turn=0 if (pa and (not pb or pa[0]<pb[0])) else 1
            c.append((tk[g[0]].num,tk[g[1]].num,turn,sn[i]-sn[g[0]],g[0]))
        out.append(dict(a=a,at=tk[i].s,r=tk[i].t,lo=tk[a['lo']].t,hi=tk[a['hi']].t,k=(tk[i].num,tk[a['lo']].num,tk[a['hi']].num,tk[i].dec),type=a['type'],sub=bool(w&SUBG) or part(tk,sn,i),reg=bool(w&REGR),
          proof=b and (b[0],val(tk,b[2])[1],val(tk,b[3])[1]),near=[(tk[x[1]].num,tk[y[1]].num) for x,y in near[:1]],c=c))
    return out
def read(P,o):
    res=[]
    for r in P:
        n=None
        if r['proof'] and r['proof'][0]<=o['tier']: n=r['proof'][1:]
        elif o['near'] and r['near']: n=r['near'][0]
        elif not(o['sub'] and r['sub']) and not(o['reg'] and r['reg']) and o['pair']!='no':
            c=[x for x in r['c'] if not(o['narrow'] and narrow(r['type'],r['k'],x[0],x[1]))]
            u={x[:2] for x in c}
            if c and (o['pair']=='last' or len(u)==1):
                x=c[-1]; 
                if x[2] is not None or o['order']: n=(x[1],x[0]) if x[2] else x[:2]
        res.append(dict(ratio=r['r'],low=r['lo'],high=r['hi'],type=TYPES[r['type']],nt=n and n[0],nc=n and n[1],spans={'ratio':[r['at'],0]},fits=None))
    return res
GRID=[dict(tier=t,near=a,sub=s,reg=g,pair=p,order=q,narrow=w) for t in(1,2) for a in(0,1) for s in(0,1) for g in(0,1) for p in('no','one','last') for q in(0,1) for w in(0,1)]
if __name__=='__main__':
    D=[]; [D.extend(json.load(open(f))) for f in sys.argv[2:]]
    P=[prep(d['text']) for d in D]
    json.dump(dict(pick=16,grid=GRID,found=[[read(p,o) for p in P] for o in GRID]),open(sys.argv[1],'w'))
