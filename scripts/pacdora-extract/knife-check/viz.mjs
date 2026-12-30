import fs from 'node:fs'; import * as O from './ours.mjs'; import {open,st} from './open.mjs';
const S='./scan/', rows=JSON.parse(fs.readFileSync(S+'rows.json')), only=process.argv.slice(2);
const oval=(c,p)=>{ const k=(c.ry||c.rx)/c.rx, f=q=>({x:q.x,y:q.y/k}); return O.roundBetween(c.rx,!!c.arc,!!c.dir,f(p),f(c),96).map(l=>l.map(q=>({x:q.x,y:q.y*k}))); };
const L=(a,b)=>[{x:a.x,y:a.y},{x:b.x,y:b.y}], len=([a,b])=>Math.hypot(a.x-b.x,a.y-b.y);
function cmds(cs){ const out=[]; let p,s; for(const c of cs){ if(c.mtd==='M'){p=s=c;continue;} if(c.mtd==='Z'){ if(p&&s) out.push(L(p,s)); p=s; continue; }
  if(c.mtd==='A') out.push(...oval(c,p)); else if(c.mtd==='Q'){let l=p;for(let i=1;i<=32;i++){const t=i/32,u=1-t,n={x:u*u*p.x+2*u*t*c.cx+t*t*c.x,y:u*u*p.y+2*u*t*c.cy+t*t*c.y};out.push(L(l,n));l=n;}}
  else if(c.mtd==='C'){let l=p;const a=c.cx1??c.x1,b=c.cy1??c.y1,d=c.cx2??c.x2,e=c.cy2??c.y2;for(let i=1;i<=32;i++){const t=i/32,u=1-t,n={x:u**3*p.x+3*u*u*t*a+3*u*t*t*d+t**3*c.x,y:u**3*p.y+3*u*u*t*b+3*u*t*t*e+t**3*c.y};out.push(L(l,n));l=n;}}
  else { if(c.mtd!=='L') odd.add(c.mtd+JSON.stringify(c)); out.push(L(p,c)); } p=c; } return out.filter(l=>len(l)>1e-6); }
const odd=new Set(); const SEC=JSON.parse(fs.readFileSync('../../../resources/js/lib/dieline/reference/audit25Sections.json'));
const box=ls=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const l of ls)for(const p of l){a=Math.min(a,p.x);b=Math.min(b,p.y);c=Math.max(c,p.x);d=Math.max(d,p.y);}return [a,b,c,d];};
const flat=h=>(h||[]).flatMap(x=>Array.isArray(x)?x:x?.cuts??x?.path??[x]);
// Separate boards on one Pacdora sheet: the groups of lines whose boxes do not touch.
function pieces(cut,fold){ let g=[]; for(const [k,ls] of [['cut',cut],['fold',fold]]) for(const l of ls){ const b=box([l]); let me={b,cut:[],fold:[]}; me[k].push(l); const keep=[]; for(const q of g){ if(q.b[0]<=me.b[2]+.05&&q.b[2]>=me.b[0]-.05&&q.b[1]<=me.b[3]+.05&&q.b[3]>=me.b[1]-.05){ me={b:[Math.min(q.b[0],me.b[0]),Math.min(q.b[1],me.b[1]),Math.max(q.b[2],me.b[2]),Math.max(q.b[3],me.b[3])],cut:q.cut.concat(me.cut),fold:q.fold.concat(me.fold)}; } else keep.push(q);} g=[...keep,me]; } return g.filter(q=>q.b[2]-q.b[0]>1||q.b[3]-q.b[1]>1); }
const place=(p)=>{const b=box(p.cut);const m=ls=>ls.map(l=>l.map(q=>({x:q.x-b[0],y:q.y-b[1]})));return {cut:m(p.cut),crease:m(p.fold??p.crease),size:[b[2]-b[0],b[3]-b[1]]};};
const turn=(p,k)=>{const f=q=>{let {x,y}=q;if(k&4)[x,y]=[y,x];if(k&1)x=-x;if(k&2)y=-y;return {x,y};};return place({cut:p.cut.map(l=>l.map(f)),fold:p.crease.map(l=>l.map(f))});};
const far=(a,b,s)=>!a.length?0:!b.length?999:O.furthestFrom(a,b,s).gap;
function gap(t,o){ let best=null; for(let k=0;k<8;k++){ const q=turn(o,k); const ds=Math.max(Math.abs(q.size[0]-t.size[0]),Math.abs(q.size[1]-t.size[1])); if(best&&ds>best.ds+5) continue; const c=Math.max(far(t.cut,q.cut,4),far(q.cut,t.cut,4)); if(!best||c<best.cut-1e-6) best={k,cut:c,ds,q}; if(c<.03) break; }
  const f=t.crease.filter(l=>len(l)>.02); return {cut:Math.max(far(t.cut,best.q.cut,1),far(best.q.cut,t.cut,1)),crease:Math.max(far(f,best.q.crease,2),far(best.q.crease,t.crease,2)),size:best.ds,ours:best.q.size}; }
const STOCKS=t=>[[.2,'art-200g'],[.27,'white-210g'],[.35,'white-250g'],[.42,'white-300g'],[.5,'white-350g'],[.55,'white-400g']].filter(([v])=>Math.abs(v-t)<1e-6).map(q=>q[1]).concat(t<=.8?['white-custom']:[],t>=.8&&t<=1?['corrugated-n']:[],t>=1&&t<=1.2?['corrugated-f']:[],t>1&&t<=2?['corrugated-e']:[],t>=2.5&&t<=3?['corrugated-b']:[],t>=3.5&&t<=4?['corrugated-c']:[],t>4?['corrugated-a']:[],['corrugated-custom']);
const FL={n:1,f:1.2,e:1.5,b:3,c:4,a:5};
for(const r of rows){ if(only.length&&!only.includes(r.id)) continue; const f=S+r.id+'.grid.jsonl'; if(!fs.existsSync(f)) continue; const data=['grid','more'].map(k=>S+r.id+'.'+k+'.jsonl').filter(p=>fs.existsSync(p)).map(p=>fs.readFileSync(p,'utf8')).join('\n').split('\n').filter(Boolean).map(l=>JSON.parse(l)).slice(process.env.VIZ?+process.env.VIZ-1:0);
 const slug=r.slugs[r.slugs.length-1]; const res=[];
 for(const q of data){ const rigid=!q.layer.traditional, one={key:q.key,tag:q.tag,ask:q.ask,t:q.t,got:q.got}; try{
   const d0=open(slug); let p=d0.source.params; one.opens=rigid?(p.rigid?.boardThickness??p.thickness):p.thickness; one.style=p.style; const t=rigid?q.t:q.layer.traditional.t; const deep=v=>r.id==='36101109'?v-t:v;
   const dim=(v)=>({length:v[0],width:v[1]||v[0],depth:deep(v[2])});
   // What our size form makes of the size asked for.
   const typed={...p,...dim(q.ask)}; const form={...typed,...O.pacdoraFormSize(typed)}; const w=O.withSquareFloor(typed,{}); one.form=[w.length??form.length,form.width,form.depth];
   one.clamp=['length','width','depth'].some((k,i)=>(i!==1||q.got[1])&&Math.abs(form[k]-dim(q.got)[k])>.011);
   if(rigid){ st().updateParams({...O.withBoard(p,t,'manufacture'),rigid:{...p.rigid,boardThickness:t}}); st().updateParams(dim(q.got)); }
   else { const m=STOCKS(t).find(s=>O.boxStock({...p,...dim(q.got)},s)!=='greyed'); st().updateParams(dim(q.got)); if(m) st().setMaterial(m,t); st().updateParams({thickness:t});
     if(q.tag!=='board') one.stock=Object.entries(FL).filter(([k,v])=>(v<=q.ccal.traditional+1e-9)!==(O.boxStock({...p,...dim(q.got)},'corrugated-'+k)!=='greyed')).map(([k,v])=>k+(v<=q.ccal.traditional?' greyed by us':' left on by us')); }
   p=st().design.source.params; one.material=st().design.material; const drew=[p.length,p.width,p.depth,rigid?p.rigid?.boardThickness:p.thickness]; const want=[...Object.values(dim(q.got)),t]; if(drew.some((v,i)=>Math.abs(v-want[i])>.02)) one.changed=drew;
   let x; try{ x=O.generateDieline(p); }catch(e){ one.refused=String(e.errors??e.message??e).slice(0,140); res.push(one); continue; }
   const theirs0=()=>Object.entries(q.layer).flatMap(([n,v])=>{const c=cmds([...v.cuts,...flat(v.holes)]),fo=v.folds.map(u=>L({x:u.x1,y:u.y1},{x:u.x2,y:u.y2})); return rigid?[{...place({cut:c,fold:fo}),n}]:pieces(c,fo).filter(g=>g.cut.length).map(g=>({...place(g),n}));});
   if(process.env.VIZ){ const th=Object.values(q.layer).map(v=>place({cut:cmds([...v.cuts,...flat(v.holes)]),fold:v.folds.map(u=>L({x:u.x1,y:u.y1},{x:u.x2,y:u.y2}))})), ou=(x.parts?.length?x.parts:[null]).map(n=>{const o=O.ourPiece(x,n);return place({cut:o.cut,fold:o.crease});});
     const row=(ps,y)=>{let X=0,h=0,o='';for(const p of ps){const dr=(ls,c)=>`<path fill="none" stroke="${c}" stroke-width="2" d="${ls.map(l=>`M${l[0].x+X} ${l[0].y+y}L${l[1].x+X} ${l[1].y+y}`).join('')}"/>`;o+=dr(p.crease,'red')+dr(p.cut,'black');X+=p.size[0]+40;h=Math.max(h,p.size[1]);}return {o,X,h};};
     const A=row(th,0),B=row(ou,A.h+60); const W=Math.max(A.X,B.X),H=A.h+60+B.h,M=Math.max(W,H); fs.writeFileSync('viz-'+r.id+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="-10 -10 ${M+20} ${M+20}"><rect x="-10" y="-10" width="${M+20}" height="${M+20}" fill="white"/>${A.o}${B.o}<path stroke="blue" stroke-width="3" d="M0 ${A.h+30}H${W}"/></svg>`); break; }
   const T0=theirs0(); const judge=(x)=>{ const o1={parts:[]}; const ours=(x.parts?.length?x.parts:[null]).map(n=>({n,...O.ourPiece(x,n)})).flatMap(o=>o.n&&(rigid&&x.parts.length>=T0.length)?[{...place({cut:o.cut,fold:o.crease}),n:o.n}]:pieces(o.cut,o.crease).filter(g=>g.cut.length).map(g=>({...place(g),n:'sheet'})));
    o1.count=[T0.length,ours.length]; const left=[...ours];
    for(const T of [...T0].sort((a,b)=>b.size[0]*b.size[1]-a.size[0]*a.size[1])){ if(!left.length){o1.parts.push({n:T.n,missing:true});continue;} const near=left.map((o,i)=>({i,d:Math.min(Math.abs(o.size[0]-T.size[0])+Math.abs(o.size[1]-T.size[1]),Math.abs(o.size[1]-T.size[0])+Math.abs(o.size[0]-T.size[1]))})).sort((a,b)=>a.d-b.d).slice(0,2);
     let best; for(const c of near){ const g=gap(T,left[c.i]); if(!best||g.cut<best.g.cut) best={i:c.i,g}; if(g.cut<.05) break; } o1.parts.push({n:T.n,o:left[best.i].n,theirs:T.size.map(v=>+v.toFixed(2)),ours:best.g.ours.map(v=>+v.toFixed(2)),cut:+best.g.cut.toFixed(3),crease:+best.g.crease.toFixed(3)}); left.splice(best.i,1); }
    const m=f=>Math.max(...o1.parts.map(p=>p.missing?999:f(p))); o1.cut=m(p=>p.cut); o1.crease=m(p=>p.crease); o1.size=m(p=>Math.max(...p.theirs.map((v,i)=>Math.abs(v-p.ours[i])))); return o1; };
   Object.assign(one,judge(x));
   // A blank design of ten styles shows (and exports) a drawing projected from a saved sheet instead of the generator's.
   const shown=O.hasAuditProfile(p.style)?O.auditSheet(SEC,p,st().design.material,x):undefined; if(shown){ const g=judge({...shown,parts:undefined}); one.saved={cut:g.cut,crease:g.crease,size:g.size}; }
  }catch(e){ one.error=String(e.stack||e).slice(0,260);} res.push(one); }
 if(process.env.VIZ) continue; fs.writeFileSync(S+r.id+'.res.json',JSON.stringify(res));
 const ok=res.filter(o=>o.cut<=.06&&o.crease<=.06).length, c=k=>res.filter(k).length;
 console.log(r.id,r.name.slice(0,34).padEnd(34),`${ok}/${res.length} match`,`refused ${c(o=>o.refused)}`,`clamp ${c(o=>o.clamp)}`,`stock ${c(o=>o.stock?.length)}`,`changed ${c(o=>o.changed)}`,`err ${c(o=>o.error)}`,`saved-sheet wrong ${c(o=>o.saved&&Math.max(o.saved.cut,o.saved.crease)>.06)}/${c(o=>o.saved)}`,'worst cut',Math.max(0,...res.map(o=>o.cut??0)).toFixed(2),'size',Math.max(0,...res.map(o=>o.size??0)).toFixed(2));
}
if(odd.size) console.log('odd',[...odd].slice(0,3));
