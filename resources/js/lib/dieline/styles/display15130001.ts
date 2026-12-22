import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { polygonToPath, pt, roundPt, segmentToPath, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/display-15130001-editor.json';

// Clipper stalls on the hundreds of near-coincident edge bands around the
// thumb notch. Bound each inset/offset chord to 0.003 mm from the measured
// curve before rounding. Keep all cut, score and 3D coordinates separately.
function offsetOutline(points: Pt[]): Pt[] {
    const result = [points[0]];
    function span(start: number, end: number) {
        const a = points[start], b = points[end];
        const dx = b.x - a.x, dy = b.y - a.y;
        const length2 = dx * dx + dy * dy || 1;
        let split = -1, max = 0.003;
        for (let i = start + 1; i < end; i++) {
            const x = points[i].x - a.x, y = points[i].y - a.y;
            const u = Math.max(0, Math.min(1, (x * dx + y * dy) / length2));
            const distance = Math.hypot(x - u * dx, y - u * dy);
            if (distance > max) {
                split = i;
                max = distance;
            }
        }
        if (split < 0) result.push(b);
        else {
            span(start, split);
            span(split, end);
        }
    }
    span(0, points.length - 1);
    return result;
}

// The tray has two sidewall folds plus a return without a score. The
// width of that return is set by the stock. It is not linear in caliper.
export function measuredDisplay(p: BoxParams, panels: Panel[], sizes: DielineResult['sizes']) {
    const stock = p.measuredEditorStock;
    if (!stock || !p.flapSizes?.standard || p.unit !== 'mm' || p.length !== 103 || p.width !== 107 || p.depth !== 73
        || Object.values(p.options ?? {}).some(Boolean) || !Object.hasOwn(profiles,stock)
        || Object.entries(p.flapSizes).some(([k,v]) => !['standard','bleed'].includes(k) && v !== undefined)) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t-p.thickness)>1e-7) return;
    const cuts = svgPathToPolylines(row.cut);
    const scores = row.scores.map(([x,y,u,v]) => ({a:pt(x,y), b:pt(u,v)}));
    const a = (i:number) => scores[i].a;
    const b = (i:number) => scores[i].b;
    const outline = cuts[0].pts;
    const cut = (i:number) => cuts[i].pts;
    const at = (q:Pt) => {
        const index = outline.findIndex(v => Math.hypot(v.x-q.x,v.y-q.y)<.0001);
        if (index<0) throw new Error('Missing display tray cut junction');
        return index;
    };
    const run = (start:Pt,end:Pt) => outline.slice(at(start),at(end)+1);
    const face = (id:string, polygon:Pt[], score?:number, end?:number) => {
        const panel = panels.find(v => v.id===id)!;
        panel.polygon = signedArea(polygon)*signedArea(panel.polygon)<0 ? [...polygon].reverse() : polygon;
        if (score!==undefined) panel.hinge = {a:a(score), b:b(end??score)};
        return panel;
    };
    const left = cut(11), right = cut(9);
    face('base',[a(16),a(0),b(0),a(13),...right,b(14),b(7),a(7),b(15),...left.slice().reverse()]);
    face('front',[a(0),pt(a(0).x,0),pt(b(0).x,0),b(0)],0);
    face('front-flap-left',[...run(cut(7)[2],a(1)),a(0),a(16)],1);
    face('front-flap-right',[...run(a(2),cut(8)[2]),a(13),b(0)],2);
    face('back',[a(7),b(7),b(8),a(8)],7);
    face('back-flap-left',[...cut(6),cut(3)[1],a(8)],5);
    face('back-flap-right',[...cut(5),cut(4)[1],b(8)],6);
    face('lid',[a(10),a(9),b(9),b(11),a(11),b(10)],8);
    face('lid-side-left',[a(10),pt(cut(1)[2].x,a(10).y),cut(1)[2],b(10)],10);
    face('lid-side-right',[a(9),pt(cut(2)[2].x,a(9).y),cut(2)[2],b(9)],9);
    face('lid-wing-left',[...cut(1),pt(cut(1)[2].x,row.h),b(12)],12);
    face('lid-wing-right',[...cut(2),pt(cut(2)[2].x,row.h),b(17)],17);
    const notch = outline.filter(q => q.x>a(12).x && q.x<a(17).x && q.y>a(12).y);
    face('lid-front',[a(11),b(11),b(17),...notch,b(12)],11);
    face('side-left',[a(16),...left,b(15),b(3),a(3)],16,15).hingeGaps = [{a:b(16),b:a(15)}];
    face('side-right',[a(13),...right,b(14),b(4),a(4)],13,14).hingeGaps = [{a:b(13),b:a(14)}];
    for (const [side,score] of [['left',3],['right',4]] as const) {
        const i = at(a(score)), j = at(b(score));
        const s = i<j ? 1 : -1;
        const top = outline[i+s], bottom = outline[j-s];
        face('side-'+side+'-edge',[a(score),b(score),bottom,top],score);
        const inner = face('side-'+side+'-inner',run(s===1?top:bottom,s===1?bottom:top));
        inner.hinge = {a:top,b:bottom};
    }
    const bleed = Math.max(0,Math.min(15,p.flapSizes.bleed??row.bleedMm));
    const insetPanels = panels.map(panel => panel.id === 'lid-front' || panel.id.startsWith('front-flap-')
        ? { ...panel, polygon: offsetOutline(panel.polygon) }
        : panel);
    const measuredMargin = bleed === row.bleedMm;
    const sheet = buildDielineResult(insetPanels, {
        sizes, bleed: measuredMargin ? 0 : bleed, tidyBleed: true,
    });
    // Measured sheet coordinates already start at the cut origin.
    panels.forEach((panel, i) => {
        if (panel !== insetPanels[i]) sheet.panels[i].polygon = panel.polygon.map(q => roundPt(q));
    });
    const margin = measuredMargin
        ? svgPathToPolylines(row.bleed).map(c => polygonToPath(c.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    // The two lock slots are each drawn twice in opposite directions in
    // the SVG. The tab edges are already part of the external outline.
    return {
        ...sheet, bleed, dxfBleed: bleed > 0,
        bleedPath: bleed ? margin : '',
        cutPath: cuts.slice(0,11).map(c => {
            const d = polygonToPath(c.pts);
            return c.closed ? d : d.replace(/ Z$/,'');
        }).join(' '),
        creasePaths: scores.map(segmentToPath),
    };
}
