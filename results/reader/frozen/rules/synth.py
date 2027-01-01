"""Made-up versions of real summaries whose answers are known exactly.
Takes a result proven by the math, moves its group sizes into a sentence about how people were put in groups,
and leaves the result itself without them. Some are turned into subgroup results, whose sizes aren't printed."""
import random
from text import Tok
from build import sizelike
from teach import *
STOP={'and','vs','versus',',',';','(',')','[',']','.','compared','had','died','developed','than','respectively','but','while','whereas','or','was','were','at','during','experienced','achieved','/','-',':','='}
PRE={'in','receiving','with','on','for','after','of','to','under','treated','given','using','from','among'}
PEOPLE=['patients','participants','women','adults','children','people','individuals','infants','men']
def name(tk,arm):
    idx=[i for i in arm if i is not None]; lo,hi=min(idx),max(idx); n=len(tk)
    j=hi+1
    while j<n and tk[j].t in('%',')',']') : j+=1
    k=j; got=[]
    while k<min(n,j+3) and (tk[k].t in PEOPLE or tk[k].t in('who','were','assigned','allocated','randomized','randomised','received')): k+=1
    if k<n and (tk[k].t in PRE or tk[k-1].t=='received'):
        if tk[k].t in PRE: k+=1
        while k<n and len(got)<7 and tk[k].num is None and (tk[k].t not in STOP or (tk[k].t=='-' and got)): got.append(k); k+=1
        got=trim(tk,got)
        if got: return got
    j=lo-1
    while j>=0 and tk[j].t in(',',':','(','[','='): j-=1
    got=[]
    while j>=0 and len(got)<6 and tk[j].num is None and (tk[j].t not in STOP or (tk[j].t=='-' and got)) and tk[j].t not in PRE: got.insert(0,j); j-=1
    if j>=0 and tk[j].t in(';','(',',','and','vs','versus','['): return trim(tk,got)
    return None
def trim(tk,g):
    while g and (tk[g[0]].t in('with','having','the','those','a','an') or tk[g[0]].t in PEOPLE): g=g[1:]
    while g and tk[g[-1]].t in('group','groups','arm','arms','-','the','in','of','patients','participants','cohort'): g=g[:-1]
    return g if g and any(len(tk[i].t)>1 for i in g) else None
BANK=[]
def W(s): return [Tok(t,0,0) for t in s.split()]
def num(v,g=0): return Tok(str(int(v)),0,0,float(int(v)),0,g)
T_=['{T} {X} were randomly assigned to {A} ( n = {a} ) or {B} ( n = {b} ) .','{T} {X} were randomized : {a} to {A} and {b} to {B} .','{a} {X} were assigned to {A} and {b} to {B} .','a total of {T} {X} were enrolled , {a} in the {A} group and {b} in the {B} group .',
 '{T} {X} ( {A} , n = {a} ; {B} , n = {b} ) were included .','of {T} {X} , {a} received {A} and {b} received {B} .','{X} were randomized to the {A} ( {a} {X} ) or {B} group ( {b} {X} ) .','in total , {T} {X} were randomised ( {A} : n = {a} ; {B} : n = {b} ) .',
 '{T} {X} underwent randomization ; {a} were assigned to the {A} arm and {b} to the {B} arm .','we enrolled {T} {X} ( {a} {A} , {b} {B} ) .','the analysis included {a} {X} in the {A} group and {b} in the {B} group .','{X} received {A} ( n = {a} ) or {B} ( n = {b} ) for num months .',
 'among {T} randomized {X} ( {a} randomized to {A} , {b} to {B} ) , baseline characteristics were balanced .','{T} {X} were randomly assigned , with {a} {X} allocated to {A} and {b} {X} to {B} .','the intention - to - treat population comprised {T} {X} ( {a} in the {A} group , {b} in the {B} group ) .','the study randomized {T} {X} in a num : num ratio to {A} ( {A} group , n = {a} ) or {B} ( {B} group , n = {b} ) .',
 '{T} {X} were analyzed , of whom {a} had {A} and {b} had {B} .','data from {T} {X} were available ( {A} = {a} ; {B} = {b} ) .']
T3=['{T} {X} were randomly assigned to {A} ( n = {a} ) , {B} ( n = {b} ) or {C} ( n = {c} ) .','{a} {X} were assigned to {A} , {b} to {B} and {c} to {C} .','{T} {X} ( {A} , n = {a} ; {B} , n = {b} ; {C} , n = {c} ) were included .','of {T} {X} , {a} received {A} , {b} received {B} , and {c} received {C} .','a total of {T} {X} were enrolled : {a} in the {A} group , {b} in the {B} group , and {c} in the {C} group .','{X} were randomized to {A} ( {a} {X} ) , {B} ( {b} {X} ) , or {C} ( {c} {X} ) .']
SUB=['{X} with the biomarker had better outcomes than those without it , with','in {X} who entered the extension phase ,','compared with those in the lowest quartile , {X} in the highest quartile had','age , smoking and previous treatment were independent risk factors , with','in the combined treatment groups ,','among those with more severe disease at baseline ,','among {X} with diabetes ,','in the subgroup of {X} aged num years or older ,','after propensity score matching ,','in the per - protocol analysis ,','in {X} with previous disease ,','among {X} who completed treatment ,','in the subset with severe disease ,','in the biomarker - positive population ,','among {X} without hypertension ,','in the prespecified subgroup analysis ,','in the multivariable analysis , {A} was not associated with the outcome , but older age was','each num - year increase in age was associated with the outcome , with','baseline severity was the strongest predictor :']
MID=['median follow - up was num months .','mean age was num years and num % were women .','baseline characteristics were similar .','follow - up was complete for num % of {X} .']
def fill(t,A,B,a,b,X,rng,tot=None,C=(),c=0):
    out=[]; where={}
    for w in t.split():
        if w=='{A}': out+=[Tok(k.t,0,0,k.num,k.dec,k.glue) for k in A]
        elif w=='{B}': out+=[Tok(k.t,0,0,k.num,k.dec,k.glue) for k in B]
        elif w=='{a}': where.setdefault('a',[]).append(len(out)); out.append(num(a))
        elif w=='{b}': where.setdefault('b',[]).append(len(out)); out.append(num(b))
        elif w=='{C}': out+=[Tok(k.t,0,0,k.num,k.dec,k.glue) for k in C]
        elif w=='{c}': where.setdefault('c',[]).append(len(out)); out.append(num(c))
        elif w=='{T}': out.append(num(tot if tot else a+b+c))
        elif w=='{X}': out.append(Tok(X,0,0))
        elif w=='num': out.append(num(rng.choice([1,2,3,6,12,18,24,40,57,65])))
        else: out.append(Tok(w,0,0))
    return out,where
def make(tk,sn,r,rng,sub=False):
    """returns tokens, sentence numbers, place of the ratio, targets"""
    x,y=r['lab']
    if r.get('po') or x[0] is None or y[0] is None or sn[x[0]]!=sn[r['i']] or sn[y[0]]!=sn[r['i']]: return None
    A,B=name(tk,x),name(tk,y)
    swap=False
    if not A or not B or [tk[i].t for i in A]==[tk[i].t for i in B] or len(A)>6 or len(B)>6 or rng.random()<.15:
        # no clear names beside the counts: borrow two that another paper compared
        if not BANK: return None
        a_,b_=rng.choice(BANK)
        if rng.random()<.3: a_,b_=b_,a_
        ta,tb=W(a_),W(b_); A=B=[]; swap=True
    else:
        ta,tb=[tk[i] for i in A],[tk[i] for i in B]
        if len(BANK)<4000 and not any(k.num is not None for k in ta+tb): BANK.append((' '.join(k.t for k in ta),' '.join(k.t for k in tb)))
    spans=[]
    for q,g in((x,A),(y,B)):
        S=[i for i in q if i is not None and abs(i-q[0])<=8]; a,b=min(S),max(S)
        if b-a>14: return None
        if b+1<len(tk) and tk[b+1].t=='%': b+=1
        if a>0 and b+1<len(tk) and tk[a-1].t in '([' and tk[b+1].t in ')]': a-=1;b+=1
        spans.append((a,b,q))
    s0=min(i for i in range(len(tk)) if sn[i]==sn[r['i']]); cut=set(); keep=rng.random()<.45
    ends=[i for s in spans for i in(s[0],s[1])]+A+B
    whole=(swap or rng.random()<.35) and max(ends)<r['i'] and max(ends)-min(ends)<45
    if swap and not whole: return None
    three=not sub and len(BANK)>50 and rng.random()<.35
    rep=None; X=rng.choice(PEOPLE)
    if whole:
        a,b=min(ends),max(ends); cut=set(range(a,b+1)); rep=(a,fill(rng.choice(['was {W} with {A} than with {B}','were {W} in the {A} group than in the {B} group','differed between {A} and {B}','{W} for {A} versus {B}','with {A} compared with {B}',*([] if three else ['{W} in the {A} group']),'favored {A} over {B}']).replace('{W}','lower' if tk[r['i']].num<1 else 'higher'),ta,tb,0,0,X,rng)[0])
    else:
        for a,b,q in spans:
            d=set(range(a,b+1))
            if keep and q[2] is not None: d-={q[2],q[2]+1}
            cut|=d
    cut=mend(tk,cut)
    if cut&{r['i'],r['lo'],r['hi']}: return None
    n1,n0=tk[x[1]].num,tk[y[1]].num
    if min(n1,n0)<8: return None
    if sub: k=rng.uniform(1.3,6); g1,g0=int(n1*k),int(n0*k*rng.uniform(.95,1.05))
    else: g1,g0=n1,n0
    t=rng.choice(T_)
    if three:
        # a third arm: only the names tell which two sizes belong to this result
        tc=W(rng.choice(rng.choice(BANK)))
        if {k.t for k in tc}<={k.t for k in ta+tb}: return None
        g2=max(8,int((g1+g0)/2*rng.uniform(.85,1.15))); o=[(ta,g1,'a'),(tb,g0,'b'),(tc,g2,'c')]; rng.shuffle(o)
        head,w3=fill(rng.choice(T3),o[0][0],o[1][0],o[0][1],o[1][1],X,rng,None,o[2][0],o[2][1]); wh={o[j][2]:w3[k] for j,k in enumerate('abc')}
    elif rng.random()<.35: head,wh=fill(t,tb,ta,g0,g1,X,rng); wh={'a':wh['b'],'b':wh['a']}
    else: head,wh=fill(t,ta,tb,g1,g0,X,rng)
    mid=fill(rng.choice(MID),ta,tb,0,0,X,rng)[0] if rng.random()<.5 else []
    pre=fill(rng.choice(SUB),ta,tb,0,0,X,rng)[0] if sub else []
    # other sizes equal to these elsewhere in the text stay; the sentence goes one to three sentences before the result
    back=rng.randint(0,3); s1=s0
    while back and s1>0:
        s1-=1
        while s1>0 and sn[s1-1]==sn[s1]: s1-=1
        back-=1
    out=[];ns=[];mp={};c=0
    def add(ks,s,src=None):
        for z,k in enumerate(ks):
            if src is not None: mp[src[z]]=len(out)
            out.append(k); ns.append(s)
    off=0
    for i in range(len(tk)):
        if i==s1: base=sn[i]; h0=len(out); add(head,base); add(mid,base+1); off=1+bool(mid)
        if i==s0 and pre: add(pre,sn[i]+off)
        if rep and i==rep[0]: add(rep[1],sn[i]+off)
        if i not in cut: add([tk[i]],sn[i]+off,[i])
    T=dict(lo=[mp[r['lo']]],hi=[mp[r['hi']]],e1=[],e0=[],p1=[],p0=[])
    if keep and not whole:
        for s,q in(('1',x),('0',y)):
            if q[2] is not None and q[2] in mp: T['p'+s]=[mp[q[2]]]
    if sub: T['n1']=T['n0']=[]
    else: T['n1']=[h0+i for i in wh['a']]; T['n0']=[h0+i for i in wh['b']]
    return out,ns,mp[r['i']],T
def pairs_of(tk):
    st=[];o={}
    for i,k in enumerate(tk):
        if k.t in('(','['): st.append(i)
        elif k.t in(')',']') and st: j=st.pop(); o[i]=j;o[j]=i
    return o
def mend(tk,cut):
    """when half of a pair of brackets goes, so does the other half. Empty brackets and doubled commas go too"""
    P=pairs_of(tk)
    for i in list(cut):
        if i in P: cut.add(P[i])
    for i,j in P.items():
        if i<j and i not in cut and all(q in cut or tk[q].t in(',',';','/','of','=','n') for q in range(i+1,j)): cut|=set(range(i,j+1))
    return cut
def bare(tk,sn,r,rng):
    """drops the words 'confidence interval' so results are known by their shape too: 0.39, 0.32 to 0.48"""
    i,lo=r['i'],r['lo']; mid=range(i+1,lo); cut=set(mid); op=rng.choice([',','(','[',';']); return cut,op
