import type { BoxParams, DielineResult } from '../../types/design';

type ExactProof = { templateId: string; mode: 'inside' | 'outside' | 'manufacture'; material: string };

/** 116011 Manufacture White 350 g only. Completes measured SCORE marks, NOT CUT/BLEED or panel geometry. */
export function addMeasuredSealEndScores(result: DielineResult, params: BoxParams, proof: ExactProof): DielineResult {
    if (proof.templateId !== '116011' || proof.mode !== 'manufacture' || proof.material !== 'white-350g'
        || params.style !== 'seal-end' || params.construction !== 'folding' || params.unit !== 'mm'
        || [params.length, params.width, params.depth, params.thickness].some((v, i) => !Number.isFinite(v) || Math.abs(v - [120.6, 60.6, 160.6, .5][i]) > 1e-8)
        || Object.values(params.options ?? {}).some((v) => v !== undefined && v !== false)
        || Object.values(params.flapSizes ?? {}).some((v) => v !== undefined)
        || Math.abs(result.overallSize.width - 377.9) > 1e-8 || Math.abs(result.overallSize.height - 306.2) > 1e-8) return result;
    const { length: L, width: W, thickness: t } = params;
    const x0 = 16 + L, x1 = x0 + W, x2 = x1 + L, right = x2 + W;
    const side = W + t, back = W;
    const line = (a: number, b: number, x: number, y: number) => {
        // The measured positions are above the bottom of the CUT; SVG y grows down.
        const n = (v: number) => Number(v.toFixed(6));
        return `M${n(a)} ${n(result.overallSize.height - b)}L${n(x)} ${n(result.overallSize.height - y)}`;
    };
    const extra = [
        line(x1, side, x1, back), line(x2, side, x2, back),
        line(x0 + t, side, x0 + 2 * t, side), line(x1 - 2 * t, side, x1 - t, side),
        line(x2 + t, side, x2 + 2 * t, side), line(right - 2 * t, side, right - t, side),
    ];
    // Keep normal geometry and avoid double-scoring: the additions only meet existing path endpoints.
    return { ...result, creasePaths: [...result.creasePaths, ...extra] };
}

/** Three-layer measured proof, one stock and Manufacture tuple, no alternate templates or renderer mutations. */
export function measuredSealEnd116011(result: DielineResult, params: BoxParams, proof: ExactProof): DielineResult {
    const scored = addMeasuredSealEndScores(result, params, proof);
    if (scored === result) return result;
    const { length: L, width: W, depth: D, thickness: t } = params;
    const { width: S, height: H } = result.overallSize;
    type P = { x: number; y: number };
    type Quad = [P, P, P];
    const P = (x: number, y: number): P => ({ x, y });
    const add = (a: P, b: P) => P(a.x + b.x, a.y + b.y);
    const sub = (a: P, b: P) => P(a.x - b.x, a.y - b.y);
    const mul = (v: P, n: number) => P(v.x*n, v.y*n);
    const mix = (a: P, b: P, u: number) => add(a, mul(sub(b, a), u));
    const cross = (a: P, b: P) => a.x*b.y-a.y*b.x;
    const deg = (a: number) => a * Math.PI / 180;
    const dir = (a: number) => P(Math.cos(deg(a)), Math.sin(deg(a)));
    const at = (c: P, r: number, a: number) => add(c, mul(dir(a), r));
    const tangent = (a: number) => dir(a+90);
    const intersect = (a: P, u: P, b: P, v: P) => add(a, mul(u, cross(sub(b,a), v)/cross(u,v)));
    const ray = (a: P, b: P, offset: number): [P,P] => {
        const v = sub(b,a), n = Math.hypot(v.x,v.y);
        return [add(a,P(offset*v.y/n,-offset*v.x/n)),v];
    };
    const xAtY = (r: [P,P], y: number) => intersect(r[0],r[1],P(0,y),P(1,0));
    const yAtX = (r: [P,P], x: number) => intersect(r[0],r[1],P(x,0),P(0,1));
    const cx = 16, sx = cx + L, fx = sx + W, rx = fx + L;
    const front = W-t, back = W, sides = W+t; // lower die-score levels; upward from front cut floor
    const wallTop = front+D, roof = wallTop+42, ridge = roof+20;
    const glueTop = wallTop+cx/Math.tan(deg(35)), glueSlope = cx*Math.tan(deg(15)), corner = 6.03;
    const heel = 0.016528; // measured tiny transition at the back seam before its 3° taper
    const bottomOfBack = 1, bottomOfDust = sides-40;
    const filletCenter = (top: P, y: number, r: number, a: number, sign: 1|-1) =>
        P(top.x+sign*((top.y-y-r)*Math.tan(deg(a))+r/Math.cos(deg(a))),y+r);
    const backLeftRoot = P(cx+heel,back), backRightRoot = P(sx,back);
    const backLeft = filletCenter(backLeftRoot,bottomOfBack,corner,3,1);
    const backRight = filletCenter(backRightRoot,bottomOfBack,corner,3,-1);
    const fl = P(fx+corner,corner), fr = P(rx-corner,corner);
    const dustCenters = (a: number,b: number) => {
        const leftRoot = P(a+t,back), rightRoot = P(b-t,back);
        const left = filletCenter(at(leftRoot,t,8),bottomOfDust,6,8,1);
        const right = filletCenter(at(rightRoot,t,172),bottomOfDust,6,8,-1);
        return { leftRoot,rightRoot,left,right };
    };
    const side1 = dustCenters(sx,fx), side2 = dustCenters(rx,rx+W);
    const enc = (p: P) => `${p.x.toFixed(6)} ${(H-p.y).toFixed(6)}`;
    const svg = (points: P[]) => points.map((p,i)=>(i?'L':'M')+enc(p)).join(' ');
    const sample = (fn: (u: number)=>P, count: number) => Array.from({length:count+1},(_,i)=>fn(i/count));
    const circle = (center: P, r: number, a: number,b: number) =>
        svg(sample(u=>at(center,r,a+(b-a)*u),Math.max(4,Math.ceil(Math.abs(a-b)/.75))));
    const CUT: string[] = [], BLEED: string[] = [];
    const cutL = (...points: P[]) => CUT.push(svg(points));
    const cutA = (c: P,r: number,a: number,b: number) => CUT.push(circle(c,r,a,b));
    cutL(P(cx,wallTop),P(0,glueTop),P(0,ridge),P(fx,ridge),P(fx,H),P(rx,H),P(rx,ridge),P(S,ridge),P(S,sides));
    cutL(P(S,sides),at(side2.right,6,-8));
    cutA(side2.right,6,-90,-8);
    cutL(at(side2.right,6,-90),at(side2.left,6,-90));
    cutA(side2.left,6,-172,-90);
    cutL(at(side2.left,6,-172),at(side2.leftRoot,t,8));
    cutA(side2.leftRoot,t,8,180);
    cutL(P(rx,back),P(rx,corner));
    cutA(fr,corner,-90,0);
    cutL(at(fr,corner,-90),at(fl,corner,-90));
    cutA(fl,corner,-180,-90);
    cutL(P(fx,corner),P(fx,back));
    cutA(side1.rightRoot,t,0,172);
    cutL(at(side1.rightRoot,t,172),at(side1.right,6,-8));
    cutA(side1.right,6,-90,-8);
    cutL(at(side1.right,6,-90),at(side1.left,6,-90));
    cutA(side1.left,6,-172,-90);
    cutL(at(side1.left,6,-172),at(side1.leftRoot,t,8));
    cutA(side1.leftRoot,t,8,180);
    cutL(backRightRoot,at(backRight,corner,-3));
    cutA(backRight,corner,-90,-3);
    cutL(at(backRight,corner,-90),at(backLeft,corner,-90));
    cutA(backLeft,corner,-177,-90);
    cutL(at(backLeft,corner,-177),backLeftRoot,P(cx,back),P(0,back+glueSlope),P(0,wallTop-glueSlope),P(cx,wallTop));

    const bleed = 3; // source default observed; missing on ordinary current DXF
    const makeQuad = (center: P,r: number,a: number,b: number): Quad => {
        const A=at(center,r,a), B=at(center,r,b);
        return [A, intersect(A,tangent(a),B,tangent(b)), B];
    };
    const quarterPair = (c: P,r: number,a: number,b: number) =>
        [makeQuad(c,r,a,(a+b)/2),makeQuad(c,r,(a+b)/2,b)] as const;
    const split = ([a,b,c]: Quad,u: number): [Quad,Quad] => {
        const ab=mix(a,b,u),bc=mix(b,c,u),p=mix(ab,bc,u);
        return [[a,ab,p],[p,bc,c]];
    };
    const trimAtX = (q: Quad,x: number,left: boolean) => {
        const increasing=q[0].x<q[2].x;
        let lo=0,hi=1;
        for(let i=0;i<42;i++){
            const mid=(lo+hi)/2,p=split(q,mid)[0][2];
            if((p.x<x)===increasing)lo=mid;else hi=mid;
        }
        return split(q,(lo+hi)/2)[left?0:1];
    };
    const BL = (...points:P[]) => BLEED.push(svg(points));
    const BQ = (q:Quad) => BLEED.push(svg(sample(u=>split(q,u)[0][2],64)));
    const backL = quarterPair(backLeft,corner+bleed,-177,-90);
    const backR = quarterPair(backRight,corner+bleed,-90,-3);
    const d1L = quarterPair(side1.left,6+bleed,-172,-90);
    const d1R = quarterPair(side1.right,6+bleed,-90,-8);
    const d2L = quarterPair(side2.left,6+bleed,-172,-90);
    const d2R = quarterPair(side2.right,6+bleed,-90,-8);
    const flb = quarterPair(fl,corner+bleed,-180,-90);
    const frb = quarterPair(fr,corner+bleed,-90,0);
    const negFront = fx-bleed, posFront = rx+bleed;
    const trimmedD1R = trimAtX(d1R[1],negFront,true), trimmedD2L = trimAtX(d2L[0],posFront,false);
    const startY = back-bleed;
    const lLine: [P,P]=[backL[0][0],tangent(-177)];
    const rLine: [P,P]=[backR[1][2],tangent(-3)];
    const lDust: [P,P]=[d1L[0][0],tangent(-172)];
    const recess = intersect(rLine[0],rLine[1],lDust[0],lDust[1]);
    BL(P(cx-bleed,startY),xAtY(lLine,startY),backL[0][0]);
    backL.forEach(BQ); BL(backL[1][2],backR[0][0]); backR.forEach(BQ);
    BL(backR[1][2],recess,d1L[0][0]); d1L.forEach(BQ);
    BL(d1L[1][2],d1R[0][0]); BQ(d1R[0]); BQ(trimmedD1R);
    BL(trimmedD1R[2],flb[0][0]); flb.forEach(BQ); BL(flb[1][2],frb[0][0]); frb.forEach(BQ);
    BL(frb[1][2],trimmedD2L[0]); BQ(trimmedD2L); BQ(d2L[1]);
    BL(d2L[1][2],d2R[0][0]); d2R.forEach(BQ);
    const sideOuter = ray(at(side2.right,6,-8),P(S,sides),bleed);
    const bleedGlueLine = ray(P(0,glueTop),P(cx,wallTop),bleed);
    BL(d2R[1][2],yAtX(sideOuter,S+bleed),P(S+bleed,ridge+bleed),P(posFront,ridge+bleed),
        P(posFront,H+bleed),P(negFront,H+bleed),P(negFront,ridge+bleed),P(-bleed,ridge+bleed),
        yAtX(bleedGlueLine,-bleed),yAtX(bleedGlueLine,cx-bleed),P(cx-bleed,startY));
    return { ...scored, cutPath:CUT.join(' '), bleedPath:BLEED.join(' '), dxfBleed:true };
}
