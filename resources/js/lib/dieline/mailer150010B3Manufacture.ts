// Exact measured Standard Mailer 150010 B3 Manufacture export geometry. No panel/3D or stock mutation.
type Point = { x: number; y: number };
type Selection = {
  templateId: string; sizeMode: string; material: string; unit: string;
  length: number; width: number; depth: number; thickness: number;
  flapOverrides?: Readonly<Record<string, unknown>>;
};
function measuredStandardMailer150010(s: Selection) {
const inside = s.sizeMode === 'inside';
const e = s.material === 'corrugated-e';
const white = s.material === 'white-350g';
if (s.templateId !== '150010' || (!inside && s.sizeMode !== 'manufacture') || (!e && !white && s.material !== 'corrugated-b') || ((e || white) && inside) || s.unit !== 'mm'
    || ![s.length,s.width,s.depth,s.thickness].every((v,i)=>Number.isFinite(v)&&Math.abs(v-[315,202,62,white?.5:e?1.5:3][i])<1e-7)
    || Object.entries(s.flapOverrides ?? {}).some(([key,value])=>key!=='bleed'||value!==5)) return undefined;
const rad=(a:number)=>a*Math.PI/180;
const V=(x:number,y:number):Point=>({x,y}), add=(a:Point,b:Point)=>V(a.x+b.x,a.y+b.y), sub=(a:Point,b:Point)=>V(a.x-b.x,a.y-b.y);
const mul=(a:Point,t:number)=>V(a.x*t,a.y*t), cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;
const vec=(ang:number)=>V(Math.cos(rad(ang)),Math.sin(rad(ang)));
const cw=(a:Point)=>V(-a.y,a.x);
const unit=(a:Point)=>mul(a,1/Math.hypot(a.x,a.y));
const intersect=(a:Point,u:Point,b:Point,v:Point)=>add(a,mul(u,cross(sub(b,a),v)/cross(u,v)));
const at=(c:Point,r:number,a:number)=>add(c,mul(vec(a),r));
const P:string[]=[],F:string[]=[],B:string[]=[];
// These are the two exact knife tuples read from the signed source layers, not a generic conversion.
const [L,W,H] = inside ? [343,206,66] : [315,202,62];
const T=white?.5:e?1.5:3,d=5, S=L+4*H+(white?3:e?13:22),Y=2*W+3*H;
const slotEdge=white?41:e?43.5:inside?46:45.5, slotLength=white?40:e?35:inside?32:31, slotSpan=white?40:e?45:inside?50:49;
const x=(S-L)/2, f=H-T, b=f+W,l=b+H,z=l+W+T, tailDrop=white?1:e?2.5:T, tailY=Y-tailDrop;
const step=white?.5:e?1.5:2, rootFront=white?.5:e?1:2.25, rootBack=white||e?0:.75;
const junctionR=white?.5:e?1.5:2.25, clipR=white?.75:e?1:2, lidInset=white?1.5:e?5:9, tailX=white?.5:e?1.5:3;
const mirrored=(q:Point)=>V(S-q.x,q.y);
const pos=(q:Point)=>q.x.toFixed(6)+' '+(Y-q.y).toFixed(6);
const path=(arr:Point[])=>arr.map((q,j)=>(j?'L':'M')+pos(q)).join(' ');
const line=(out:string[],...arr:Point[])=>out.push(path(arr));
const mirrorL=(out:string[],...arr:Point[])=>{line(out,...arr);line(out,...arr.map(mirrored));};
function contour(fn:(angle:number)=>Point,a:number,b:number){
 const n=Math.max(4,Math.ceil(Math.abs(a-b)));
 return Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
}
function cn(out:string[],c:Point,r:number,a:number,b:number){mirrorL(out,...contour(t=>at(c,r,t),a,b));}
function qu(out:string[],a:Point,c:Point,b:Point){
 const list=Array.from({length:48+1},(_,i)=>{const t=i/48,s=1-t;return add(add(mul(a,s*s),mul(c,2*s*t)),mul(b,t*t));});
 mirrorL(out,...list);
}
function qarc(out:string[],c:Point,r:number,a:number,b:number){
 const A=at(c,r,a), Z=at(c,r,b);
 const Q=intersect(A,cw(vec(a)),Z,cw(vec(b)));
 qu(out,A,Q,Z);
}
const m=(...q:Point[])=>mirrorL(P,...q);
const o=(...q:Point[])=>mirrorL(B,...q);
// Rolls, ear roots and locking slots.
const innerRoll=x-H, outerRoll=innerRoll-(white?1.5:e?5:9), flapEdge=white?2.25:e?3.75:6.5;
const tabStarts=inside ? [f+42,f+124] : [f+41.5,f+121.5];
const tabLength=white?38:e?36:inside?34:33, tabRamp=white?.5:e?1.5:3;
const roll=[V(flapEdge,f+step)];
for(const y of tabStarts)roll.push(V(flapEdge,y),V(0,y+tabRamp),V(0,y+tabLength+tabRamp),V(flapEdge,y+tabLength+2*tabRamp));
roll.push(V(flapEdge,b-step));
m(V(x+rootFront,f),V(innerRoll,f),V(outerRoll,f+step),...roll,V(outerRoll,b-step),V(innerRoll,b),V(x+rootBack,b));
const frontStart=white?x-80:x+(e?2.5:4.5)-(inside?82:81), midStart=x-(white?80.5:e?79.5:inside?79:78);
line(P,V(frontStart,0),V(S-frontStart,0));
if (white) {
   // Paperboard has 3:4 diagonals instead of the full semicircular roll reliefs.
   const taper=Math.atan2(4,3)*180/Math.PI, cf=V(x+rootFront,f-junctionR), cb=V(x,b+junctionR);
   m(V(frontStart,0),V(frontStart,f-3),V(x-2,f-3),at(cf,junctionR,-taper));
   cn(P,cf,junctionR,-taper,90);
   cn(P,cb,junctionR,-90,taper);
   m(at(cb,junctionR,taper),V(x-2.5,b+3),V(midStart,b+3),V(midStart,l-clipR),V(x+lidInset-clipR,l-clipR));
} else {
   m(V(frontStart,0),V(frontStart,f-2*junctionR),V(x+rootFront,f-2*junctionR));
   cn(P,V(x+rootFront,f-junctionR),junctionR,-90,90);
   cn(P,V(x+rootBack,b+junctionR),junctionR,-90,90);
   m(V(x+rootBack,b+2*junctionR),V(midStart,b+2*junctionR),V(midStart,l-clipR),V(x+lidInset-clipR,l-clipR));
}
for(const s of [f+slotEdge,f+slotEdge+slotLength+slotSpan]){
 const r=e?2.5:4.5, sc=x+r,t=s+slotLength;
 if(white) {
   m(V(x,s),V(x+1.5,s+1),V(x+1.5,t-1),V(x,t));
 } else {
   m(V(sc-r,s),V(sc-r,t));m(V(sc+r,s),V(sc+r,t));
   cn(P,V(sc,s),r,180,360);cn(P,V(sc,t),r,0,180);
 }
}
// The lid wing uses tangent 20-degree sides, 15 mm outside rounds and 3 mm root rounds.
const lidLeft=x+lidInset, wingLeft=x-(white?60:e?55.5:inside?54:50), wingR=15, rootR=white?.75:T, slope=20;
const c1=V(lidLeft-rootR,l), c4=V(lidLeft-rootR,z);
const wingX=wingLeft+wingR;
const a1=at(c1,rootR,90-slope), a4=at(c4,rootR,slope-90);
const wingBottomY=a1.y+(a1.x-(wingX-wingR*Math.sin(rad(slope))))*Math.tan(rad(slope))+wingR*Math.cos(rad(slope));
const wingTopY=l+z-wingBottomY;
const c2=V(wingX,wingBottomY), c3=V(wingX,wingTopY);
const a2=at(c2,wingR,270-slope),a3=at(c3,wingR,90+slope);
cn(P,V(lidLeft-clipR,l),clipR,-90,0);
cn(P,c1,rootR,0,70);m(a1,a2);cn(P,c2,wingR,180,250);
m(at(c2,wingR,180),at(c3,wingR,180));
cn(P,c3,wingR,110,180);m(a3,a4);cn(P,c4,rootR,-70,0);
cn(P,V(lidLeft-clipR,z),clipR,0,90);
const closureX=wingX+(white?5.5:e?3:inside?2:0), closureR=white||inside?14:13;
m(V(lidLeft-clipR,z+clipR),V(closureX,z+clipR));
const corner=V(closureX,z+clipR+closureR);
cn(P,corner,closureR,180,270);
const ec=V(x+tailX,corner.y), rx=ec.x-(closureX-closureR), ry=tailY-ec.y;
const ep=(deg:number)=>add(ec,V(rx*Math.cos(rad(deg)),ry*Math.sin(rad(deg))));
mirrorL(P,...contour(ep,90,180));
m(V(ec.x,tailY),V(ec.x+tailDrop,Y));
line(P,V(ec.x+tailDrop,Y),V(S-ec.x-tailDrop,Y));
// Equal symmetric creases.
for(const [i,j,y] of [[rootBack,rootBack,b],[rootFront,rootFront,f],[lidInset,lidInset,l],[lidInset,lidInset,z]])line(F,V(x+i,y),V(S-x-j,y));
for(const [a,y1,y2] of [...(white?[]:[[outerRoll,f+step,b-step]]),[innerRoll,f,b],[x+(white?1:e?2.5:4.5),0,f-junctionR],[x+tailX,b+junctionR,l-clipR],[x+tailX,z+clipR,Y-tailDrop],[x+lidInset,l,z]])mirrorL(F,V(a,y1),V(a,y2));
for(const [y1,y2] of [[f,f+slotEdge],[f+slotEdge+slotLength,f+slotEdge+slotLength+slotSpan],[f+slotEdge+2*slotLength+slotSpan,b]])mirrorL(F,V(x,y1),V(x,y2));
// Offset the tab outline 5 mm. Square joins bridge the roll root and are intentionally not cuts.
const offLeft=(u:Point,v:Point):[Point,Point]=>{const t=sub(v,u);return [add(u,mul(unit(cw(t)),d)),t];};
const offs=roll.slice(0,-1).map((p,i)=>offLeft(p,roll[i+1]));
const bleedTabs=offs.slice(1).map(([p,u],i)=>intersect(offs[i][0],offs[i][1],p,u));
const fb=f-(white?4.5:e?3.5:3), bb=b+(white?4.5:e?3.5:3), join=l+(white?4.25:e?4:3), hjoin=z-(white?4.25:e?4:3);
o(V(frontStart-d,-d),V(frontStart-d,fb),V(flapEdge-d,fb),...bleedTabs,V(flapEdge-d,bb),V(midStart-d,bb),V(midStart-d,join));
line(B,V(frontStart-d,-d),V(S-frontStart+d,-d));
const q2=at(c2,wingR+d,250),q3=at(c3,wingR+d,110);
const crossY=(p:Point,m:number,y:number)=>V(p.x+(y-p.y)/m,y);
o(V(midStart-d,join),crossY(q2,-Math.tan(rad(slope)),join),q2);
qarc(B,c2,wingR+d,250,215);qarc(B,c2,wingR+d,215,180);
o(at(c2,wingR+d,180),at(c3,wingR+d,180));
qarc(B,c3,wingR+d,180,145);qarc(B,c3,wingR+d,145,110);
o(q3,crossY(q3,Math.tan(rad(slope)),hjoin),V(closureX,hjoin));
qarc(B,corner,closureR+d,270,225);qarc(B,corner,closureR+d,225,180);
// Outward ellipse offset: clip to the offset 45-degree chamfer, and use tangent quadratic arcs on each side of 135 degrees.
const et=(deg:number)=>V(-rx*Math.sin(rad(deg)),ry*Math.cos(rad(deg)));
const eo=(deg:number)=>add(ep(deg),mul(unit(V(ry*Math.cos(rad(deg)),rx*Math.sin(rad(deg)))),d));
const diagonal=tailY-ec.x+d*Math.SQRT2;
const left45=eo(135), left90=eo(90);
const controlFull=intersect(left45,et(135),left90,et(90));
const lerp=(p:Point,q:Point,t:number)=>add(p,mul(sub(q,p),t));
const qt=(t:number)=>lerp(lerp(left45,controlFull,t),lerp(controlFull,left90,t),t);
let low=0, high=1;
while(high-low>1e-10){const q=(low+high)/2,p=qt(q);if(p.y-p.x>diagonal)low=q;else high=q;}
const tClip=(low+high)/2, diagonalStart=qt(tClip);
qu(B,left45,lerp(left45,controlFull,tClip),diagonalStart);
qu(B,eo(180),intersect(eo(180),et(180),left45,et(135)),left45);
const topX=Y+d-diagonal;
o(diagonalStart,V(topX,Y+d));line(B,V(topX,Y+d),V(S-topX,Y+d));
return {overallSize:{width:S,height:Y},cutPath:P.join(' '),creasePaths:F,bleedPath:B.join(' '),dxfBleed:true};
}
export function standardMailer150010B3Manufacture(s: Selection) {
    return s.sizeMode === 'manufacture' && s.material === 'corrugated-b' ? measuredStandardMailer150010(s) : undefined;
}

export function standardMailer150010B3Inside(s: Selection) {
    return s.sizeMode === 'inside' && s.material === 'corrugated-b' ? measuredStandardMailer150010(s) : undefined;
}

export function standardMailer150010E15Manufacture(s: Selection) {
    return s.sizeMode === 'manufacture' && s.material === 'corrugated-e' ? measuredStandardMailer150010(s) : undefined;
}

export function standardMailer150010White50Manufacture(s: Selection) {
    return s.sizeMode === 'manufacture' && s.material === 'white-350g' ? measuredStandardMailer150010(s) : undefined;
}
