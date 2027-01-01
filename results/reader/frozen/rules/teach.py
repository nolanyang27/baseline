"""The math teacher: finds results in real summaries, then proves which printed counts belong to them."""
import re, math, itertools
from text import *
OR,RR,HR,IRR=0,1,2,3
TYPE={'or':OR,'aor':OR,'ors':OR,'aors':OR,'rr':RR,'arr':RR,'rrs':RR,'pr':RR,'apr':RR,'hr':HR,'ahr':HR,'hrs':HR,'ahrs':HR,'shr':HR,'irr':IRR,'irrs':IRR,'airr':IRR}
NOT={'difference','differences','mean','means','md','smd','wmd','median','beta','β','coefficient','coefficients','sensitivity','specificity','auc','correlation','efficacy','effectiveness','reduction','increase','rd','ard','nnt','auroc','kappa','icc','slope','score','estimate'}
CIW={'ci','cis','confidence','interval','intervals','credible','cri','95','99','90','%','(','[',')',']',',',';',':','=','-','of','from','was','is','range','c','i','.','to','bayesian','per','cent','l','the','hdi','limits','and'}
SEP={'-','to',',',';','and','/'}
def typed(tk,i,lo):
    """the last name of a measure before token i, not before lo. Returns (type or 'not' or None, place)"""
    for j in range(i-1,lo-1,-1):
        t=tk[j].t
        if t in('ratio','ratios') and j:
            p=tk[j-1].t
            if p in('odds',): return OR,j
            if p in('risk','prevalence','risks'): return RR,j
            if p in('hazard','hazards','subhazard'): return HR,j
            if p in('rate','density'): return IRR,j
            return 'not',j
        if t in('risk','risks') and j and tk[j-1].t=='relative': return RR,j
        if t=='or':
            # the word "or", unless it is printed in capitals next to a number or bracket
            if tk[j].up and j+1<len(tk) and (tk[j+1].num is not None or tk[j+1].t in '=:([,);' or tk[j+1].t in('of','for','was')): return OR,j
            continue
        if t in TYPE and tk[j].up: return TYPE[t],j
        if t in NOT: return 'not',j
    return None,-1
def anchors(tk,text):
    for k in tk: k_up=text[k.s:k.e]; k.up=sum(c.isupper() for c in k_up)>=2
    sn=sentences(tk); out=[]; last=None; amb=set()
    n=len(tk); i=0
    while i<n:
        k=tk[i]
        if k.num is None or k.num<=0 or k.num>1000 or (k.dec==0 and k.num>100): i+=1; continue
        # ratio, then a few words of CI, then low, separator, high
        j=i+1; c=0; seen=''
        if j<n and tk[j].t=='%': i+=1; continue
        ok=False
        while j<n-2 and c<16:
            a=tk[j]
            if a.num is not None and not (a.num in(90,95,99) and a.dec==0 and j+1<n and tk[j+1].t in('%','ci','per','confidence','-')):
                b=tk[j+2]
                if tk[j+1].t in SEP and b.num is not None and a.num>0 and a.num<=k.num<=b.num and a.num<b.num and (a.dec or b.dec): ok=True
                break
            if a.num is None and a.t not in CIW: break
            if a.t in('ci','cis','interval','intervals','cri','(','['): seen+=a.t[0]
            j+=1; c+=1
        if ok and seen and not(j+3<n and tk[j+3].t=='%'):
            s0=i
            while s0>0 and sn[s0-1]==sn[i]: s0-=1
            ty,_=typed(tk,i,s0)
            if ty is None and last is not None and last[1]>=sn[i]-1 and k.dec: ty=last[0]
            # an interval whose middle is far from the ratio is no ratio interval
            mid=math.sqrt(a.num*b.num)
            if ty is None: amb.update((i,))
            elif ty!='not' and abs(math.log(mid/k.num))<0.35:
                conf=95
                for q in range(i+1,j):
                    if tk[q].num in(90,99): conf=int(tk[q].num)
                out.append(dict(i=i,lo=j,hi=j+2,type=ty,conf=conf)); last=(ty,sn[i])
            i=j+3; continue
        i+=1
    return out,sn,amb
def arms(tk,sn):
    """every (events, size, percent) in the text that agrees with itself"""
    n=len(tk); nums=[i for i in range(n) if tk[i].num is not None and not tk[i].glue==1]
    pct={i for i in nums if i+1<n and (tk[i+1].t=='%' or (tk[i+1].t=='per' and i+2<n and tk[i+2].t=='cent')) and tk[i].num<=100}
    ints=[i for i in nums if i not in pct and tk[i].dec==0 and tk[i].num>=1]
    sizes=[i for i in ints if tk[i].num>=8 and not(i+1<n and tk[i+1].t in('months','month','weeks','week','days','day','years','year','mg','hours','h','minutes','min','g','kg','ml','-'))]
    out=[]
    def fits(e,N,p): 
        v=tk[e].num/tk[N].num*100; return abs(v-tk[p].num)<=0.5*10**-tk[p].dec+1e-6
    for x,e in enumerate(ints):
        near=[p for p in pct if abs(p-e)<=7 and sn[p]==sn[e]]
        got=False
        for N in ints:
            if tk[N].num<tk[e].num or tk[N].num<8 or not(0<N-e<=6) : continue
            mid=[t.t for t in tk[e+1:N]]
            slash=mid==['/'] ; of=('of' in mid and not any(t.num is not None for t in tk[e+1:N]))
            if slash or of:
                ps=[p for p in near if fits(e,N,p)]
                if slash and not ps and tk[e].num<=12 and tk[N].num<=31: continue
                out.append((e,N,min(ps,key=lambda p:abs(p-e)) if ps else None)); got=True
        if got: continue
        for p in sorted(near,key=lambda p:abs(p-e))[:2]:
            lo,hi=min(e,p),max(e,p)
            if any(tk[q].num is not None for q in range(lo+1,hi)) : continue
            for N in sizes:
                if N!=e and tk[N].num>=tk[e].num and fits(e,N,p): out.append((e,N,p))
    return out,pct,sizes
def model(ty,e1,n1,e0,n0):
    """ratio and standard error (log scale) that these counts give"""
    if min(e1,e0,n1-e1+.5,n0-e0+.5)<=0: return None
    p1,p0=e1/n1,e0/n0
    if ty==OR:
        if e1>=n1 or e0>=n0: return None
        return p1/(1-p1)/(p0/(1-p0)),math.sqrt(1/e1+1/(n1-e1)+1/e0+1/(n0-e0))
    if ty==RR: return p1/p0,math.sqrt(max(1/e1-1/n1+1/e0-1/n0,1e-12))
    if p1>=1 or p0>=1: return None
    if ty==HR: return math.log(1-p1)/math.log(1-p0),math.sqrt(1/e1+1/e0)
    return p1/p0,math.sqrt(1/e1+1/e0)
def prove(tk,sn,a,A,pct,sizes,vals=None):
    """the arm pairs that give back the printed ratio and interval. tier 1 exact, tier 2 close and nearby"""
    r,lo,hi=vals or (tk[a['i']].num,tk[a['lo']].num,tk[a['hi']].num); d=max(tk[a['i']].dec,1)
    z={95:3.92,90:3.29,99:5.152}[a['conf']]
    u=0.5*10**-d; lr=math.log(r); se=math.log(hi/lo)/z
    ur=u/r; uw=(u/lo+u/hi)/z if lo>u else 9
    if uw/se>0.3: return []
    best=[]
    sa=sn[a['i']]
    def test(e1,n1,e0,n0,x,y,slackp=0):
        m=model(a['type'],e1,n1,e0,n0)
        if not m: return
        dr=abs(math.log(m[0])-lr); dw=abs(m[1]-se)/se
        hz=a['type'] in(HR,IRR)
        far=max(abs(sn[q]-sa) for q in(x[0],y[0],x[2],y[2]) if q is not None)
        if dr<=ur*1.05+slackp+(0.02 if hz else 0.002) and dw<=uw/se+(0.05 if hz else 0.03): best.append((1,dr/(.02+ur)+dw/(.03+uw/se)+.3*far,x,y))
        elif far<=1 and dr<=0.15 and dw<=0.15 and (lr*math.log(m[0])>0 or abs(lr)<.05): best.append((2,10+dr/.05+dw/.05+far,x,y))
    for x in A:
        if abs(sn[x[0]]-sa)>3: continue
        for y in A:
            if x[0]==y[0] or x[1]==y[1] and False: continue
            if abs(sn[x[0]]-sn[y[0]])>1: continue
            test(tk[x[0]].num,tk[x[1]].num,tk[y[0]].num,tk[y[1]].num,x,y)
    if not [b for b in best if b[0]==1]:
        P=[p for p in pct if sn[p]==sa and p not in(a['i'],)]
        if 2<=len(P)<=8 and len(sizes)<=14:
            for p in P:
                for q in P:
                    if p==q or tk[p].num<=0 or tk[q].num<=0 or abs(p-q)>25: continue
                    sl=.5*10**-tk[p].dec/tk[p].num+.5*10**-tk[q].dec/tk[q].num
                    m=model(a['type'],tk[p].num,100,tk[q].num,100)
                    if not m or abs(math.log(m[0])-lr)>ur+sl*(1.5 if a['type']==OR else 1)+.02 or sl>.12: continue
                    for N in sizes:
                        for M in sizes:
                            n1,n0=tk[N].num,tk[M].num
                            if N==M or not .4<n1/n0<2.5: continue
                            if abs(N-M)>40: continue
                            test(tk[p].num*n1/100,n1,tk[q].num*n0/100,n0,(None,N,p),(None,M,q),sl*1.5)
    best=[b for b in best if b[0]==min(x[0] for x in best)]
    return sorted(best,key=lambda b:b[1])
def val(tk,x): return tuple(None if q is None else tk[q].num for q in x)
def settle(tk,best):
    """one answer, or None when two different ones fit about as well"""
    if not best: return None
    b=best[0]; k=(val(tk,b[2])[:2],val(tk,b[3])[:2])
    for o in best[1:]:
        k2=(val(tk,o[2])[:2],val(tk,o[3])[:2])
        if k2!=k and o[1]<b[1]+1.0: return None
    return b
