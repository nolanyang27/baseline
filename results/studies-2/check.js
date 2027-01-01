// node results/studies-2/check.js results/studies-2/reviews.js [out.json]   Scores js/combine.js against published reviews.
const path=require('path'),fs=require('fs'),app=path.join(__dirname,'..','..');for(const f of['parse','count','recover','odds','agree','printed','combine'])require(app+'/js/'+f+'.js');const B=Baseline,D=require(path.resolve(process.argv[2]));
const near=(a,b)=>Math.abs(a-b)<=0.01+1e-9||Math.abs(a/b-1)<=0.03,f=v=>v==null?'-':Number(v).toFixed(2),g=v=>Math.round(v),out=[];let t={match:0,count:0,average:0};
for(const d of D){
  const typed=d.trials.map(([name,et,nt,ec,nc,ratio,low,high])=>({name,measure:d.measure,interval:B.readRow({name,ratio,low,high}).interval,nc,nt,common:et+ec>(nc+nt)/2}));
  const r=B.combine(typed,{model:d.model,method:d.method}),p=d.pooled.map(Number),a=r.pooled[d.model],mine=[a.ratio,a.low,a.high],match=mine.every((v,i)=>near(v,p[i]));
  const c=d.trials.reduce((s,x)=>s+x[3],0)/d.trials.reduce((s,x)=>s+x[4],0),real=(B.treatedShare(d.measure,p[0],c)-c)*1e4,inside=!!r.change&&real>=r.change[0]-.5&&real<=r.change[1]+.5;
  const better=Math.abs(Math.log(a.ratio/p[0]))<Math.abs(Math.log(r.plain/p[0]));
  t.match+=match;t.count+=inside;t.average+=better;
  out.push({pmid:d.pmid,published:d.pooled,baseline:mine.map(f),match,i2:[d.i2,Math.round(r.pooled.i2)],plainAverage:f(r.plain),better,realChange:g(real),range:r.change&&r.change.map(g),inside,startReal:g(c*1e4),start:r.start&&r.start.map(v=>g(v*1e4)),method:r.method,problems:r.trials.map(x=>x.startProblem).filter(Boolean),agree:r.agree,cautions:r.cautions,trialStarts:r.trials.map((x,i)=>[g(d.trials[i][3]/d.trials[i][4]*1e4),x.start&&x.start.map(v=>g(v*1e4))])});
  const o=out[out.length-1];console.log(d.pmid,'|',o.published.join(' '),'| got',o.baseline.join(' '),match?'MATCH':'off','| I2',o.i2.join('/'),'| plain',o.plainAverage,better?'we win':'plain nearer','| real',o.realChange,'range',o.range,inside?'INSIDE':'OUT','start',o.startReal,o.start,o.problems.join(','),o.cautions.join(','));
}
console.log(t,'of',D.length);if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(out,null,1));
