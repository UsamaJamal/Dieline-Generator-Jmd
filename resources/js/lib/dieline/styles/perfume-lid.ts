import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, polygonsToPath, pt, rect, segmentToPath, union } from '../geometry';
import { STEPS } from '../betweenGrades';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { place } from './sheetGrid';

/**
 * Pacdora "Perfume Box with Lid" (16001002), Manufacture dimensions. Every number below was read
 * from Pacdora's own dieline at 240 × 200 × 60 mm across 0.2–3 mm board
 * (docs/pacdora-reverse-engineering/perfume-box-with-lid-16001002.md). The rules depend on the
 * caliper only (named stocks and the custom thickness field give the same drawing) and are stepped,
 * not linear:
 *
 * - `notch`: radius of the round relief at each corner, centred on the floor/side-wall crease. The
 *   corner flap and the long wall each stop this far from that crease.
 * - `inset`: how far the side-wall crease ends sit inside the long-wall crease line.
 * - `ease`: the lid's extra clearance. Lid floor = L + 2t + ease by W + 3t + ease, lid walls D + t.
 */
export function perfumeLidRule(t:number):{notch:number;inset:number;ease:number} {
    const notch=t<=0.5?1:Math.max(1.5,Math.round(2*t)/2);
    const inset=t<0.25?0:t<0.75?0.5:t<2.25?1:2;
    // Pacdora floors the caliper to a 0.075 mm grid below 1 mm (read up to 0.9) and to a 0.75 mm grid from there on,
    // and doubles it. On the fine grid a caliper exactly on a grid line counts as the step below
    // (0.6 mm draws 1.05, seven steps: the only such point measured); on the coarse grid it counts
    // as its own step (1.5 mm draws 3, 3 mm draws 6).
    const ease=STEPS.ease(t);
    return {notch,inset,ease};
}

// The editor and native DXF both use quadratic curves, split at the creases.
// The control is the intersection of the two endpoint tangents.
function quadratic(a: Pt, c: Pt, b: Pt): Pt[] {
    return Array.from({ length: 17 }, (_, i) => {
        const t = i / 16, u = 1 - t;
        return pt(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y);
    });
}

function tray(part:'base'|'lid', L:number, W:number, H:number, notch:number, inset:number, measured: boolean, corner = H):Panel[] {
    const n=Math.min(notch,H/2,L/4,W/4), i=Math.min(inset,n);
    const root=`${part}-floor`;
    const add=(id:string, poly:Pt[], a:Pt, b:Pt, parent=root):Panel=>({id:`${part}-${id}`,name:`${part} ${id}`,part,polygon:poly,parentId:parent,hinge:hinge(a,b),foldAngle:90,side:'outside'});
    // The relief is a circle of radius n round (0, i - n): it passes through the side crease's end
    // (0, i) and meets the long-wall crease (y = 0) at x = ±xc.
    const cy=i-n, a0=Math.asin((n-i)/n), xc=n*Math.cos(a0);
    const sweep=(from:number,to:number,steps=8):Pt[]=>Array.from({length:steps+1},(_,k)=>{const a=from+(to-from)*k/steps;return pt(n*Math.cos(a),cy+n*Math.sin(a));});
    const arcFloor = measured
        ? i === 0 ? [pt(0, 0)] : quadratic(pt(0, i), pt(n * i / xc, i), pt(xc, 0))
        : sweep(Math.PI / 2, a0);
    const arcWall = measured
        ? quadratic(pt(xc, 0), pt(n, xc * cy / (n + xc)), pt(n, cy))
        : sweep(a0, 0);
    const arcFlap = measured
        ? quadratic(pt(-n, cy), pt(-n, i), pt(0, i))
        : sweep(Math.PI, Math.PI / 2);
    const mx=(poly:Pt[])=>poly.map(q=>pt(L-q.x,q.y));
    const my=(poly:Pt[])=>poly.map(q=>pt(q.x,W-q.y));
    const rev=(poly:Pt[])=>[...poly].reverse();

    const floor=[...arcFloor,...rev(mx(arcFloor)),...mx(my(arcFloor)),...rev(my(arcFloor))];
    const top=[pt(n,-H),pt(L-n,-H),...rev(mx(arcWall)),...arcWall];
    const flap=[pt(-H,i-corner),pt(-n,i-corner),...arcFlap,pt(-H,i)];
    const pieces:Panel[]=[{id:root,name:`${part} floor`,part,polygon:floor,foldAngle:0,side:'outside'},
        add('top',top,pt(xc,0),pt(L-xc,0)),add('bottom',rev(my(top)),pt(xc,W),pt(L-xc,W)),
        add('left',rect(-H,i,H,W-2*i),pt(0,i),pt(0,W-i)),add('right',rect(L,i,H,W-2*i),pt(L,i),pt(L,W-i))];
    for (const left of [true,false]) for (const upper of [true,false]) {
        let poly=flap;
        if (!upper) poly=rev(my(poly));
        if (!left) poly=rev(mx(poly));
        const y=upper?i:W-i, a=pt(left?-H:L,y), b=pt(left?0:L+H,y);
        const side=left?'left':'right';
        pieces.push(add(`${side}-${upper?'top':'bottom'}-corner`,poly,a,b,`${part}-${side}`));
    }
    if (measured) {
        // Stand the short walls and turn their corner flaps inward before
        // the long walls come up against them. Simultaneous turns intersect.
        for (const p of pieces) {
            if (!p.hinge) continue;
            if (p.parentId !== root) p.foldStage = [.34, .66];
            else p.foldStage = p.id.endsWith('-left') || p.id.endsWith('-right') ? [0, .34] : [.66, 1];
        }
    }
    return pieces;
}

// Local stock IDs and calipers from the 16001002 Manufacture readings.
// Keep both this profile and the associated fold sequence off saved designs.
const stocks: Record<string, [caliper: number, lidCorner: number]> = {
    'white-210g': [.27, 60], 'white-250g': [.35, 60.5], 'white-300g': [.42, 60.5],
    'white-350g': [.5, 60.5], 'white-400g': [.55, 60.5], 'white-custom': [.5, 60.5],
    'kraft-190g': [.26, 60], 'kraft-250g': [.33, 60.5], 'kraft-350g': [.46, 60.5], 'kraft-custom': [.8, 61],
    'art-200g': [.2, 60], 'art-350g': [.32, 60.5], 'art-custom': [.5, 60.5],
    'corrugated-n': [1, 61], 'corrugated-f': [1.2, 61], 'corrugated-e': [1.5, 61.5],
    'corrugated-b': [3, 63], 'corrugated-custom': [1.5, 61.5],
};

export function measuredPerfumeLidCorner(p: BoxParams) {
    const stock = stocks[p.measuredEditorStock ?? ''];
    if (stock && stock[0] === p.thickness && p.measuredPaperPreset && p.flapSizes?.standard
        && p.style === 'lid-base' && p.construction === 'folding'
        && p.unit === 'mm' && p.length === 240 && p.width === 200 && p.depth === 60
        && p.options?.perfumeLid && Object.entries(p.options).every(([k, v]) => k === 'perfumeLid' || !v)
        && Object.entries(p.flapSizes).every(([k, v]) => k === 'standard' || v === undefined)) return stock[1];
}

// Keep all 8 scores even when the two corner hinges line up with the
// long-wall crease. The bleed bridges each relief with a step at the inset.
function partPaths(panels: Panel[], wall: number, notch: number, inset: number, bleed: number) {
    const polygons = panels.map(p => p.polygon);
    const { minX, minY, maxX, maxY } = bounds(polygons);
    const x = minX - bleed, y = minY - bleed, w = maxX + bleed, h = maxY + bleed;
    const a = x + wall + notch, b = w - wall - notch;
    const margin = inset === 0 ? rect(x, y, w - x, h - y) : [
        pt(x, y + inset), pt(a, y + inset), pt(a, y), pt(b, y), pt(b, y + inset), pt(w, y + inset),
        pt(w, h - inset), pt(b, h - inset), pt(b, h), pt(a, h), pt(a, h - inset), pt(x, h - inset),
    ];
    return {
        cutPath: polygonsToPath(union(polygons)),
        creasePaths: panels.flatMap(p => p.hinge ? [segmentToPath(p.hinge)] : []),
        bleedPath: polygonsToPath([margin]),
    };
}

export function generatePerfumeLid(params:BoxParams):DielineResult {
    const { L,W,D,t }=dims(params);
    const { notch,inset,ease }=perfumeLidRule(t);
    const fitL=2*t+ease,fitW=3*t+ease,lidH=D+t;
    const lidCorner = measuredPerfumeLidCorner(params);
    const measured = lidCorner !== undefined;
    const base = tray('base', L, W, D, notch, inset, measured);
    const lid = tray('lid', L + fitL, W + fitW, lidH, notch, inset, measured, lidCorner);
    const bw = bounds(base.map(q => q.polygon)).width, lw = bounds(lid.map(q => q.polygon)).width;
    const top = measured ? (fitW + 2 * t) / 2 : 0;
    const panels = [...place(base, 0, top), ...place(lid, bw + 15, 0)];
    const labels = [{ text: 'Tray', x: 0, y: -8, width: bw }, { text: 'Lid', x: bw + 15, y: -8, width: lw }];
    const sheet = buildDielineResult(panels, { parts: ['base', 'lid'], combinedSheet: true, sheetLabels: labels, bleed: measured ? 0 : 5 });
    if (!measured) return sheet;
    const bleed = 5;
    const paths = (part: 'lid' | 'base', local = false) => {
        const group = sheet.panels.filter(p => p.part === part);
        const endStep = part === 'base' ? inset : inset + lidH - lidCorner;
        return partPaths(local ? place(group, 0, 0) : group, part === 'base' ? D : lidH, notch, endStep, bleed);
    };
    const a = paths('base'), b = paths('lid');
    return {
        ...sheet, previewTemplate: 16001002, bleed, dxfBleed: true,
        cutPath: a.cutPath + ' ' + b.cutPath,
        creasePaths: [...a.creasePaths, ...b.creasePaths],
        bleedPath: a.bleedPath + ' ' + b.bleedPath,
        partPaths: { base: paths('base', true), lid: paths('lid', true) },
    };
}
