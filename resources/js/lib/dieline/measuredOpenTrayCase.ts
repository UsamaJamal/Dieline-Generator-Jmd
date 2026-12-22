import type { MeasuredManufactureCase } from './measuredManufactureTypes';

type Point = readonly [number, number];
export function fourfold(quarter: readonly Point[], width: number, height: number, radius = 0): string {
    const faces: ReadonlyArray<readonly [boolean, boolean, boolean]> = [[false,false,false],[false,true,true],[true,true,false],[true,false,true]];
    const point = ([x,y]: Point, mirrorX: boolean, mirrorY: boolean) => [mirrorX ? width-x : x,mirrorY ? height-y : y].map(v => +v.toFixed(6)).join(' ');
    const n = quarter.length;
    const chunks = ['M ' + point(quarter[0], false, false)];
    for (const [mx,my,reverse] of faces) {
        for (let j = 1; j < n; j++) {
            const idx = reverse ? n-1-j : j;
            const prev = reverse ? idx+1 : idx-1;
            const relief = radius && Math.min(prev,idx) === 6;
            chunks.push((relief ? `A ${radius} ${radius} 0 0 1 ` : 'L ') + point(quarter[idx],mx,my));
        }
    }
    return chunks.join(' ')+' Z';
}
function openTray120090N1Paths(L: number, W: number, D: number) {
    // Measured 120090 Manufacture N-flute proof. Not an extrapolation to other settings.
    const foldGap=.5, sideInset=1, rim=3, cornerRadius=.5, bleed=5;
    const tuck=Math.round(L*.49), innerHeight=D-1.5, ear=Math.floor(Math.min(D*1.55,W*.48)*2)/2;
    const base=tuck+innerHeight+rim+D;
    const width=L+2*base, height=W+2*D, midX=width/2, midY=height/2, earEdge=base-ear;
    const outlineQuarter: Point[] = [[midX,0],[base+foldGap,0],[base,foldGap],
        [earEdge,foldGap],[earEdge,D-rim],[base-2.5,D-rim],[base+.6*cornerRadius,D-cornerRadius- .8*cornerRadius],
        [base,D],[base-D,D],[base-D-rim,D+sideInset],[0,D+sideInset],[0,midY]];
    const miter=bleed*(1-Math.SQRT2);
    const bleedQuarter: Point[] = [[midX,-bleed],[base+foldGap+miter,-bleed],[base+miter,foldGap-bleed],
        [earEdge-bleed,foldGap-bleed],[earEdge-bleed,D+sideInset-bleed],[-bleed,D+sideInset-bleed],[-bleed,midY]];
    const line = (x1:number,y1:number,x2:number,y2:number) => `M ${x1} ${y1} L ${x2} ${y2}`;
    const creasePaths=[line(base,D,width-base,D),line(base,height-D,width-base,height-D)];
    for(const side of [false,true]){
        const x=(v:number)=>side?width-v:v;
        creasePaths.push(line(x(base),D,x(base),height-D),
            line(x(base-D),D,x(base-D),height-D),
            line(x(base-D-rim),D+sideInset,x(base-D-rim),height-D-sideInset),
            line(x(tuck),D+sideInset,x(tuck),height-D-sideInset),
            line(x(base+foldGap),0,x(base+foldGap),D-cornerRadius),
            line(x(base+foldGap),height-D+cornerRadius,x(base+foldGap),height));
    }
    return {cutPath:fourfold(outlineQuarter,width,height,cornerRadius),creasePaths,solidCreasePaths:[],bleedPath:fourfold(bleedQuarter,width,height),bleed,dxfBleed:true,overallSize:{width,height}};
}

// Pacdora native DXF SHA256 e60b0f920e2a52ebc7daafd585c0c150cab9fed8176bbf0d3900c8395833f201.
const dimensionsMm = [306, 201, 51.5] as const;
export const openTrayManufactureProof = {
    slug: 'tray', style: 'tray', templateId: '120090', name: 'Open Tray', dimensionsMm,
    materialLabel: 'N-flute', thicknessMm: 1,
    getEvidence: () => ({ panels: [], safePath: '', ...openTray120090N1Paths(...dimensionsMm) }),
} satisfies MeasuredManufactureCase;
