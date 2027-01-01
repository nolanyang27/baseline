"""Splits a study summary into tokens. reader.js does exactly the same thing; tests/parity checks it."""
import re, html
SP='[ \u00a0\u2009\u202f]'
TOK=re.compile(r"[0-9]{1,3}(?:,[0-9]{3})+(?![0-9])(?:\.[0-9]+)?|[0-9]{1,3}(?:"+SP+r"[0-9]{3})+(?![0-9.,])|[0-9]+(?:\.[0-9]+)?|\.[0-9]+|[A-Za-z\u00c0-\u024f\u0370-\u03ff]+|[^\s\ufeff]")
UNITS={w:i for i,w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split())}
TENS={w:10*(i+2) for i,w in enumerate('twenty thirty forty fifty sixty seventy eighty ninety'.split())}
def clean(s):
    s=re.sub(r'</h4>','. ',s or ''); s=re.sub(r'<h4>',' ',s)
    s=re.sub(r'</?[a-zA-Z][^>]*>','',s)
    return html.unescape(s)
def norm(s):
    # one character for one character, so places in the text stay the same
    return s.translate({0xb7:'.',0x2219:'.',0x22c5:'.',0x2010:'-',0x2011:'-',0x2012:'-',0x2013:'-',0x2014:'-',0x2212:'-',0xfe63:'-',0xff0d:'-',0x2019:"'"})
class Tok:
    __slots__=('t','s','e','num','dec','glue','up')
    def __init__(k,t,s,e,num=None,dec=0,glue=0): k.t=t;k.s=s;k.e=e;k.num=num;k.dec=dec;k.glue=glue;k.up=False
    def __repr__(k): return k.t
def tokenize(text):
    s=norm(text); out=[]
    for m in TOK.finditer(s):
        t=m.group(); c=t[0]
        if c in '0123456789' or (c=='.' and len(t)>1):
            v=re.sub(r'[,\u00a0\u2009\u202f ]','',t); p=s[m.start()-1] if m.start() else ' '
            out.append(Tok(v,m.start(),m.end(),float(v),len(v.split('.')[1]) if '.' in v else 0,1 if re.match('[A-Za-z]',p) else 0))
        else: out.append(Tok(t.lower(),m.start(),m.end()))
    # "fifty-two" and "twenty" become numbers; "one" to "nine" stay words
    res=[];i=0
    while i<len(out):
        k=out[i]
        if k.num is None and k.t in TENS:
            v=TENS[k.t];e=k.e;j=i+1
            if j+1<len(out) and out[j].t=='-' and 0<UNITS.get(out[j+1].t,0)<10: v+=UNITS[out[j+1].t];e=out[j+1].e;j+=2
            elif j<len(out) and 0<UNITS.get(out[j].t,0)<10 : v+=UNITS[out[j].t];e=out[j].e;j+=1
            res.append(Tok(str(v),k.s,e,float(v),0,2)); i=j; continue
        if k.num is None and UNITS.get(k.t,0)>=10: res.append(Tok(str(UNITS[k.t]),k.s,k.e,float(UNITS[k.t]),0,2)); i+=1; continue
        res.append(k); i+=1
    return res
def sentences(toks):
    """index of the sentence each token is in"""
    out=[];n=0
    for i,k in enumerate(toks):
        out.append(n)
        if k.t in '.?!' and len(k.t)==1 and i+1<len(toks) and toks[i+1].s>k.e and not (i and toks[i-1].t in('vs','p','al','e','g','i') ): n+=1
    return out
