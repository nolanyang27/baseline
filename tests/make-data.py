# Gathers what each locked trial printed, and the 20 stories, from the public result files.
import json,re
R='/mnt/project-files/baseline/product/next/results/'
# The record links to the copy each number was read from. The page links to the paper's own page.
OWN={'2018-ascend.pdf': 'https://pubmed.ncbi.nlm.nih.gov/30146931/',
  'n_3_Fatty_Acids': 'https://pubmed.ncbi.nlm.nih.gov/22686415/',
  '2023-lincoff.pdf': 'https://pubmed.ncbi.nlm.nih.gov/37952131/',
  'NEJMoa1911303.pdf': 'https://pubmed.ncbi.nlm.nih.gov/31535829/',
  '160924313.pdf': 'https://pubmed.ncbi.nlm.nih.gov/19717846/',
  'Zinman_Empagliflozin': 'https://pubmed.ncbi.nlm.nih.gov/26378978/',
  'guerin-c': 'https://pubmed.ncbi.nlm.nih.gov/23688302/',
  'nejmoa2107659.pdf': 'https://pubmed.ncbi.nlm.nih.gov/34192426/',
  '204890.pdf': 'https://pubmed.ncbi.nlm.nih.gov/31733140/',
  'qxmd.com/r/2057034': 'https://pubmed.ncbi.nlm.nih.gov/2057034/',
  '674518': 'https://pubmed.ncbi.nlm.nih.gov/16899775/',
  '08f26344': 'https://doi.org/10.1056/NEJMoa1113572'}
own=lambda url:next((v for k,v in OWN.items() if k in url),url)
load=lambda f:json.load(open(R+f))
kinds={'HR':'hazard ratio','RR':'risk ratio','OR':'odds ratio','hazard':'hazard ratio','rate':'rate ratio','risk':'risk ratio','odds':'odds ratio'}
def big(r):
    m=r['measure']; p=r['ratio_as_printed']
    return {'url':r['url'],'outcome':r['outcome'],'kind':kinds.get(m,m),'printed':'%s (%s to %s)'%tuple(p)}
def old(r): return {'url':own(r['study_url']),'outcome':r['outcome'],'kind':kinds.get(r['ratio_type'],r['ratio_type']),'printed':r['printed'],'compared':r['compared']}
out={'first':[old(r) for r in load('trials-18.json')],'extra':[big(r) for r in load('trials-20.json')['trials']],'second':[big(r) for r in load('trials-second.json')['trials']]}
probs=load('second.json')['trials']
for a,b in zip(out['second'],probs):
    if b['problem']: a['problem']=b['problem']
stories=[]
for l in open(R+'missing-risk.md'):
    m=re.match(r'\| ([A-D]\d) \| \[([^,]+), ([\d-]+)\]\(([^)]+)\) \| (.+?) \| (.+?) \|',l)
    if m:
        v=m[6]; s='no' if v.startswith('No') else 'yes' if v.startswith('Yes') else 'unknown'
        stories.append({'site':m[2],'date':m[3],'url':m[4],'claim':m[5],'has':s,'note':v.replace('*','')})
SHORT={'A3':'61 per 100,000 a year','A4':'almost 7%','B1':'13.5%','B2':'6.7%','B3':'30%','C1':'7.1% of the time','C2':'12%'}
yes=iter(['A3','A4','B1','B2','B3','C1','C2'])
for x in stories:
    if x['has']=='yes': x['risk']=SHORT[next(yes)]
    del x['note'], x['date']
out['stories']=stories
s=json.dumps(out,ensure_ascii=False,indent=1)
s=re.sub(r'\n  +(?=["}])',' ',s)
open('page-data.js','w').write("// What each test trial printed, and the 20 health stories, gathered from results/. Made by make-data.py.\nwindow.Baseline = window.Baseline || {};\nwindow.Baseline.pageData = "+s+";\n")
import collections
print(len(out['first']),len(out['extra']),len(out['second']),collections.Counter(x['has'] for x in stories))
for k in('first','extra','second'):
    for r in out[k]: print(k,r)
