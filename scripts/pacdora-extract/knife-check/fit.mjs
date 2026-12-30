// Formulas behind Pacdora's drawings, from the readings in scan/<id>.grid.jsonl.
// usage: node fit.mjs <id> [layer-substring] [--params] ; --params prints only the Details values and size table.
import fs from 'node:fs';
const DIR=new URL('./scan/',import.meta.url), a=process.argv.slice(2), id=a[0], want=a.slice(1).filter(s=>!s.startsWith('--')), only=a.includes('--params');
const R=['grid','more'].map(k=>new URL(id+'.'+k+'.jsonl',DIR)).filter(u=>fs.existsSync(u)).map(u=>fs.readFileSync(u,'utf8')).join('\n').split('\n').filter(Boolean).map(l=>JSON.parse(l)); const rigid=!R[0].layer.traditional;
const T=r=>rigid?r.t:r.layer.traditional.t, opens=r=>Object.fromEntries((r.open||[]).map(o=>[o[0],o[1]]));
const names=(R[0].open||[]).map(o=>o[0]), vary=names.filter(n=>new Set(R.map(r=>opens(r)[n])).size>1);
console.log('rows',R.length,'layers',Object.keys(R[0].layer).join(' ')); console.log('Details that never change:',JSON.stringify(Object.fromEntries(names.filter(n=>!vary.includes(n)).map(n=>[n,opens(R[0])[n]]))));
const d0=Object.fromEntries((R[0].open||[]).map(o=>[o[0],o.join()])); const sh=v=>JSON.stringify(v);
console.log('\nDefault row',R[0].got,'@',T(R[0]),'Details [name,value,min,max]:',sh(R[0].open),'inside',sh(R[0].inside),'outside',sh(R[0].outside),'max board',sh(R[0].ccal));
console.log('Other rows: size asked -> size given @board, Details that differ from the default row as name=value[min~max]');
for(const r of R.slice(1)) console.log(' ',sh(r.ask),sh(r.ask)!==sh(r.got)?'-> '+sh(r.got):'','@'+T(r),(r.open||[]).filter(o=>o.join()!==d0[o[0]]).map(o=>`${o[0]}=${o[1]}[${o[2]}~${o[3]}]`).join(' '),'| in',sh(r.inside),'out',sh(r.outside),'max',[...new Set(Object.values(r.ccal))].join('/'));
if(only) process.exit();
const num=v=>String(+Math.abs(v).toFixed(4));
function solver(cols){ // least squares by orthogonal columns (1 first)
  const n=cols[0].length, Q=[], Rr=[]; for(const c of cols){ let v=[...c]; const r=[]; for(const q of Q){ let d=0; for(let i=0;i<n;i++) d+=q[i]*v[i]; r.push(d); for(let i=0;i<n;i++) v[i]-=d*q[i]; } const l=Math.hypot(...v); if(l<1e-6*Math.max(1,Math.hypot(...c))) return null; r.push(l); Q.push(v.map(x=>x/l)); Rr.push(r); }
  return y=>{ const b=Q.map(q=>q.reduce((s,x,i)=>s+x*y[i],0)); let e=0; for(let i=0;i<n;i++){ let p=0; for(let k=0;k<Q.length;k++) p+=b[k]*Q[k][i]; e=Math.max(e,Math.abs(p-y[i])); if(e>.008) return null; } const c=Array(Q.length); for(let k=Q.length-1;k>=0;k--){ let s=b[k]; for(let j=k+1;j<Q.length;j++) s-=Rr[j][k]*c[j]; c[k]=s/Rr[k][k]; } return c; }; }
function* subsets(n,m,s=0){ if(!m){yield [];return;} for(let i=s;i<=n-m;i++) for(const r of subsets(n,m-1,i+1)) yield [i,...r]; }
function fits(X,lab,Y,terms){ const n=Y[0].length, best=Y.map(()=>null), one=Array(n).fill(1); let todo=Y.map((_,i)=>i);
  for(let m=0;m<=terms&&todo.length;m++){ if(n<m+3) break; for(const S of subsets(lab.length,m)){ const f=solver([one,...S.map(j=>X[j])]); if(!f) continue; for(const q of todo){ const c=f(Y[q]); if(!c) continue; const s=c.slice(1).reduce((k,v)=>k+(Math.abs(v*4-Math.round(v*4))>.02?1:0),0); if(!best[q]||s<best[q].s) best[q]={s,c,S}; } } todo=todo.filter(q=>!best[q]); }
  return best.map(b=>{ if(!b) return '?'; const t=b.S.map((j,i)=>(b.c[i+1]>=0?'+':'-')+(Math.abs(Math.abs(b.c[i+1])-1)<2e-3?'':num(b.c[i+1]))+lab[j]).join(' '); const k=b.c[0]; return ((t+(Math.abs(k)>.002||!t?(k<0?' -':' +')+num(k):'')).trim().replace(/^\+/,''))||'0'; }); }
const spread=v=>Math.max(...v)-Math.min(...v);
for(const layer of Object.keys(R[0].layer)){ if(want.length&&!want.some(w=>layer.toLowerCase().includes(w.toLowerCase()))) continue;
  const G=new Map(); for(const r of R){ const l=r.layer[layer]; if(!l) continue; const s=l.cuts.map(c=>c.mtd).join('')+'|'+l.folds.map(f=>f.name).join(); (G.get(s)||G.set(s,[]).get(s)).push(r); }
  console.log(`\n===== layer ${layer}: ${G.size} shapes, holes ${JSON.stringify(R[0].layer[layer].holes??null).slice(0,300)}`);
  for(const rs of [...G.values()].sort((x,y)=>y.length-x.length)){ console.log(`\n--- shape with ${rs.length} rows:`,rs.map(r=>r.got.join('x')+'@'+T(r)).join(', ')); const L0=rs[0].layer[layer];
    if(rs.length<4){ console.log('   too few rows to fit; first row: '+L0.cuts.map(c=>c.mtd+(c.x===undefined?'':c.x.toFixed(2)+','+c.y.toFixed(2)+(c.rx?`(r${c.rx})`:''))).join(' ')+' creases '+L0.folds.map(f=>[f.x1,f.y1,f.x2,f.y2].map(v=>+v.toFixed(2)).join(',')).join(' ; ')); continue; }
    let lab=['L','W','H','t',...vary], X=lab.map((n,j)=>rs.map(r=>j<3?+r.got[j]||0:j===3?T(r):+opens(r)[n]||0)); const keep=[],same=[];
    lab.forEach((n,j)=>{ if(spread(X[j])<1e-6) return; const c=v=>{const m=v.reduce((s,x)=>s+x)/v.length,u=v.map(x=>x-m),l=Math.hypot(...u);return u.map(x=>x/l);}; const u=c(X[j]); const d=keep.find(i=>Math.abs(Math.abs(c(X[i]).reduce((s,x,k)=>s+x*u[k],0))-1)<1e-9); if(d===undefined) keep.push(j); else same.push(`${n}~${lab[d]}`); });
    X=keep.map(j=>X[j]); lab=keep.map(j=>lab[j]); console.log('   varies with',lab.join(' '),same.length?'; moves exactly with another: '+same.join(' '):'');
    const terms=lab.length>16?2:3, pts=rs.map(r=>r.layer[layer].cuts.filter(c=>c.mtd!=='Z')), n=pts[0].length, col=(i,k)=>pts.map(p=>p[i][k]), Y=[]; for(let i=0;i<n;i++) for(const k of ['x','y']) Y.push(i?pts.map(p=>p[i][k]-p[i-1][k]):col(i,k));
    const f=fits(X,lab,Y,terms), arcs=pts[0].map((c,i)=>c.mtd==='A'?i:-1).filter(i=>i>=0), rf=arcs.length?fits(X,lab,arcs.flatMap(i=>[col(i,'rx'),pts.map(p=>p[i].ry??p[i].rx)]),2):[];
    console.log('   cut: step from the point before (x,y of the first row in brackets)'); for(let i=0;i<n;i++){ const c=pts[0][i],q=arcs.indexOf(i); console.log(`   ${i} ${c.mtd} (${c.x.toFixed(2)},${c.y.toFixed(2)}) dx=${f[2*i]} dy=${f[2*i+1]}`+(q>=0?` r=${rf[2*q]}${rf[2*q]===rf[2*q+1]?'':' x '+rf[2*q+1]} dir=${c.dir}`:'')); }
    console.log('   creases: each end as a cut point plus an offset'); L0.folds.forEach((fo,j)=>{ const e=[['x1','y1'],['x2','y2']].map(ks=>ks.map((k,ax)=>{ let b; for(let i=0;i<n;i++){ const d=rs.map((r,q)=>r.layer[layer].folds[j][k]-pts[q][i]['xy'[ax]]), s=spread(d); if(!b||s<b.s-1e-3||(s<b.s+1e-3&&Math.abs(d[0])<Math.abs(b.o))) b={s,o:d[0],i}; } return 'xy'[ax]+b.i+(Math.abs(b.o)<.002?'':(b.o<0?'-':'+')+num(b.o))+(b.s>.01?'~?':''); }).join(',')); console.log(`      ${fo.name}: ${e.join(' -> ')}`); });
  } }
