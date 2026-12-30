// Reads one Pacdora box after another over a grid of sizes and boards. One request at a time; stops on a refusal.
import fs from 'node:fs';
import * as P from '../pacdora-api.mjs';
const S='./scan/';
const rows=JSON.parse(fs.readFileSync(S+'rows.json')); const only=process.argv.slice(2);
const r1=v=>Math.round(v*10)/10;
const sci=t=>t<.75?103:t<=1.05?8:t<1.35?7:t<=2.2?5:t<=3.2?3:t<=4.2?6:4;
for(const row of only.length?only.map(i=>rows.find(r=>r.id===i)):rows){
 const D=JSON.parse(fs.readFileSync(S+row.id+'.def.json')), k=D.knife.knifeSize, lim=['lengthLimit','widthLimit','heightLimit'].map(n=>+String(D.knife.modeCate[n]).split(',')[0]||20);
 const rigid=!D.knife.layer.traditional, b=D.base;
 const boards=rigid?Object.entries(b.layer).filter(([n,v])=>v.science_id===48||(D.knife.layer[n]?.thickness??0)>=.5).map(([n])=>n):[]; const t0=rigid?D.knife.layer[boards[0]].thickness:D.knife.layer.traditional.thickness;
 const [L,W,H]=[k.L,k.W,k.H], low=lim.map(v=>Math.max(20,v)); const g=[];
 const add=(l,w,h,t,tag)=>{ const v=[Math.max(l,low[0]),W?Math.max(w,low[1]):0,Math.max(h,low[2])].map(r1); const key=[...v,t].join('x'); if(!g.some(q=>q.key===key)) g.push({key,v,t,tag}); };
 const max=rigid?99:D.knife.ccalMap.traditional; let seed=+row.id%1000; const rnd=()=>(seed=(seed*16807+11)%2147483647)/2147483647;
 for(let i=2;i<=50;i++){ const t=i/10; if(t<=max&&(!rigid||i>=5&&i<=70)) add(L,W,H,t,'t sweep'); }
 const F=[.2,.3,.4,.6,.7,.8,.9,1.1,1.2,1.3,1.4,1.6,1.75,2.5,3];
 for(const f of F){ add(L*f,W,H,t0,'L sweep'); if(W) add(L,W*f,H,t0,'W sweep'); add(L,W,H*f,t0,'H sweep'); }
 for(let i=0;i<14;i++){ const u=()=>.35+rnd()*1.5; add(L*u(),W*u(),H*u(),i%3?t0:rigid?[1,1.5,3][i%9/3|0]:[.3,1.5,3][i%9/3|0],'holdout'); }
 const f=S+row.id+'.more.jsonl', have=new Set([f,S+row.id+'.grid.jsonl'].flatMap(p=>fs.existsSync(p)?fs.readFileSync(p,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l).key):[])); const t1=Date.now(); let n=0,bad=0,last='';
 for(const q of g){ if(have.has(q.key)) continue; try{
   const base=rigid?{...b,layer:Object.fromEntries(Object.entries(b.layer).map(([nm,v])=>[nm,boards.includes(nm)?{...v,thickness:q.t}:v]))}:b;
   await P.updateProject(base,{length:q.v[0],width:q.v[1],height:q.v[2],thickness:rigid?b.thickness:q.t,scienceId:rigid?b.science_id:sci(q.t),sizeType:'dm'});
   let d,prev=null; for(let i=0;i<6;i++){ await P.sleep(i?900:350); d=await P.getProjectKnife(b.id); const s=d.knifeSize, got=rigid?d.layer[boards[0]].thickness:d.layer.traditional.thickness;
     const okT=Math.abs(got-Math.min(q.t,rigid?99:d.ccalMap.traditional))<1e-6, okS=s.L===q.v[0]&&(!W||s.W===q.v[1])&&s.H===q.v[2]; const sig=JSON.stringify([s.L,s.W,s.H,got]); if(okT&&okS){last=sig;break;} if(okT&&sig!==last){last=sig;break;} if(prev===sig&&i>=2){last=sig;break;} prev=sig; }
   const layer=Object.fromEntries(Object.entries(d.layer).map(([nm,v])=>[nm,{t:v.thickness,x:v.totalX,y:v.totalY,cuts:v.cuts,holes:v.holes,folds:v.folds,bleeds:rigid?undefined:v.bleeds}]));
   fs.appendFileSync(f,JSON.stringify({key:q.key,tag:q.tag,ask:q.v,t:q.t,got:[d.knifeSize.L,d.knifeSize.W,d.knifeSize.H],ccal:d.ccalMap,inside:[d.size.L,d.size.W,d.size.H],outside:[d.outSize.L,d.outSize.W,d.outSize.H],open:d.openParams.flat(3).map(o=>[o.name,o.value,o.min,o.max]),layer})+'\n'); n++; await P.sleep(250);
  }catch(e){ const m=String(e).slice(0,200); console.log(row.id,q.key,'ERR',m); if(/HTTP (401|403|429)|code (401|403|429)/.test(m)){console.log('STOP refused');process.exit(1);} if(++bad>5) break; await P.sleep(3000);} }
 console.log(row.id,row.name,'|',n,'read of',g.length,'in',Math.round((Date.now()-t1)/1000),'s'); }
console.log('END');
