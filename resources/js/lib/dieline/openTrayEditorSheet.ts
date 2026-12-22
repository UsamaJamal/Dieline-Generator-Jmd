import type { BoxParams, BoxSource, DielineResult, Panel } from '../../types/design';
import { cleanPolygon, offset, polygonsToPath, pt, signedArea } from './geometry';
import { manufactureCasesForSource } from './measuredManufactureCases';
import { openTrayManufactureProof } from './measuredOpenTrayCase';
import { openTray120090Layers, openTray120090Stock } from './openTray120090Profile';
import nFlute from './reference/open-tray-120090-editor.json';
import { SAFE_MM } from './result';
import { svgPathToPolylines } from './svgPath';

const cutPath = 'M252,0 L552,0 L555,3 L632,3 L632,45.5 L558,45.5 L555,45.5 A3,3 0 0,0 555,51.5 L606.5,51.5 L621.5,56.5 L804,56.5 L804,247.5 L621.5,247.5 L606.5,252.5 L555,252.5 A3,3 0 0,0 555,258.5 L558,258.5 L632,258.5 L632,301 L555,301 L552,304 L252,304 L249,301 L172,301 L172,258.5 L246,258.5 L249,258.5 A3,3 0 0,0 249,252.5 L197.5,252.5 L182.5,247.5 L0,247.5 L0,56.5 L182.5,56.5 L197.5,51.5 L249,51.5 A3,3 0 0,0 249,45.5 L246,45.5 L172,45.5 L172,3 L249,3 L252,0 Z';
const creasePaths = [
    [249,51.5,555,51.5],[555,51.5,555,252.5],[555,252.5,249,252.5],[249,252.5,249,51.5],
    [197.5,252.5,197.5,51.5],[182.5,247.5,182.5,56.5],[138,247.5,138,56.5],
    [606.5,51.5,606.5,252.5],[621.5,56.5,621.5,247.5],[666,56.5,666,247.5],
    [252,48.5,252,0],[552,0,552,48.5],[552,255.5,552,304],[252,304,252,255.5],
].map(([a,b,c,d]) => `M${a} ${b} L${c} ${d}`);

const additionalStocks = {
    'corrugated-e': {
        thickness: 1.5, width: 814,
        cutPath: 'M255,0 L559,0 L560,1 L639,1 L639,48.5 L562,48.5 L559.5885621722339,49.58856217223385 A1,1 0 0,0 560,51.5 L611.5,51.5 L616.5,53 L814,53 L814,251 L616.5,251 L611.5,252.5 L560,252.5 A1,1 0 0,0 559.5885621722339,254.41143782776615 L562,255.5 L639,255.5 L639,303 L560,303 L559,304 L255,304 L254,303 L175,303 L175,255.5 L252,255.5 L254.41143782776615,254.41143782776615 A1,1 0 0,0 254,252.5 L202.5,252.5 L197.5,251 L0,251 L0,53 L197.5,53 L202.5,51.5 L254,51.5 A1,1 0 0,0 254.41143782776615,49.58856217223385 L252,48.5 L175,48.5 L175,1 L254,1 L255,0 Z',
        folds: [[254,51.5,560,51.5],[560,51.5,560,252.5],[560,252.5,254,252.5],[254,252.5,254,51.5],[202.5,252.5,202.5,51.5],[197.5,251,197.5,53],[148,251,148,53],[611.5,51.5,611.5,252.5],[616.5,53,616.5,251],[666,53,666,251],[255,50.5,255,0],[559,0,559,50.5],[559,253.5,559,304],[255,304,255,253.5]],
    },
    'corrugated-b': {
        thickness: 3, width: 810,
        cutPath: 'M254,0 L556,0 L558,2 L636,2 L636,47.5 L560,47.5 L558,47.5 A2,2 0 0,0 558,51.5 L609.5,51.5 L618.5,54.5 L810,54.5 L810,249.5 L618.5,249.5 L609.5,252.5 L558,252.5 A2,2 0 0,0 558,256.5 L560,256.5 L636,256.5 L636,302 L558,302 L556,304 L254,304 L252,302 L174,302 L174,256.5 L250,256.5 L252,256.5 A2,2 0 0,0 252,252.5 L200.5,252.5 L191.5,249.5 L0,249.5 L0,54.5 L191.5,54.5 L200.5,51.5 L252,51.5 A2,2 0 0,0 252,47.5 L250,47.5 L174,47.5 L174,2 L252,2 L254,0 Z',
        folds: [[252,51.5,558,51.5],[558,51.5,558,252.5],[558,252.5,252,252.5],[252,252.5,252,51.5],[200.5,252.5,200.5,51.5],[191.5,249.5,191.5,54.5],[144,249.5,144,54.5],[609.5,51.5,609.5,252.5],[618.5,54.5,618.5,249.5],[666,54.5,666,249.5],[254,49.5,254,0],[556,0,556,49.5],[556,254.5,556,304],[254,304,254,254.5]],
    },
} as const;

export const openTrayFactory = { length:306, width:201, depth:51.5, thickness:1, unit:'mm' } as const;

function plainTray(p: BoxParams): boolean {
    return p.style === 'tray' && p.construction === 'folding' &&
        !Object.values(p.flapSizes ?? {}).some(v => v !== undefined) && !Object.values(p.options ?? {}).some(Boolean);
}

export function freshOpenTrayFactoryParams(p: BoxParams, routeSlug: string | null, productSlug: string, eligible: boolean): BoxParams | undefined {
    if (!eligible || routeSlug !== 'tray' || productSlug !== 'tray' || !plainTray(p)) return;
    return { ...p, ...openTrayFactory, measuredPaperPreset: true };
}

export function isMeasuredOpenTraySelection(source: BoxSource, material: string): boolean {
    if (source.kind !== 'parametric' ||
        !manufactureCasesForSource(source, '/editor/tray', null).includes(openTrayManufactureProof)) return false;
    const p = source.params;
    if (openTray120090Stock(p, material)) return true;
    const calipers: Record<string, number> = { 'corrugated-n': 1, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-a': 5 };
    const expected = calipers[material];
    return plainTray(p) && p.unit === 'mm' && p.length === 306 && p.width === 201 && p.depth === 51.5 && p.thickness === expected;
}

// Visible editor masks on 22 December 2026. Keep the existing animation
// stages, panel IDs and artwork but anchor them on the measured 14 folds.
const trayFaces: Record<string, [face: number, score?: number]> = {
    base: [0], left: [1, 3], 'left-rim': [2, 4], 'left-inner': [3, 5], 'left-tuck': [4, 6],
    right: [5, 1], 'right-rim': [6, 7], 'right-inner': [7, 8], 'right-tuck': [8, 9],
    back: [9, 0], front: [10, 2], 'corner-back-left': [11, 10], 'corner-back-right': [12, 11],
    'corner-front-left': [13, 13], 'corner-front-right': [14, 12],
};

function measuredPanel(p: Panel): Panel {
    const [face, score] = trayFaces[p.id];
    const ring = cleanPolygon(svgPathToPolylines(nFlute.faces[face], { precise: true })[0].pts);
    const polygon = signedArea(ring) < 0 ? ring.reverse() : ring;
    if (score === undefined) return { ...p, polygon };
    const [x, y, u, v] = nFlute.scores[score];
    const hinge = { a: pt(x, y), b: pt(u, v) };
    // The ear centre plane is inset by 0.5 mm. Move it the remaining
    // half board inwards to keep the outside wall clear at closure.
    return { ...p, polygon, hinge, ...(p.id.startsWith('corner-') ? { stackLayer: .5 } : {}) };
}

/** Exact fresh 120090 editor evidence only. Generic geometry and stored designs are unchanged. */
export function measuredOpenTrayEditorSheet(source: BoxSource, material: string, ordinary: DielineResult | null, routeSlug: string | null, saved: boolean): DielineResult | undefined {
    if (!ordinary || saved || routeSlug !== 'tray' || !isMeasuredOpenTraySelection(source, material)) return;
    if (material === 'corrugated-n') {
        const panels = ordinary.panels.map(measuredPanel);
        const safePath = polygonsToPath(offset(panels.map(p => p.polygon), -SAFE_MM));
        return { ...ordinary, ...openTrayManufactureProof.getEvidence(), panels, safePath, solidCreasePaths: undefined };
    }
    const selected = source.kind === 'parametric' ? openTray120090Stock(source.params, material) : undefined;
    if (selected) {
        // Position the flat editor masks and their measurement arrows on the
        // selected cut. The folding preview still uses the ordinary panels.
        const { regions, scores, ...layers } = openTray120090Layers(selected);
        const panels = ordinary.panels.map(p => {
            const [face, score] = trayFaces[p.id];
            const polygon = regions[face];
            if (score === undefined) return { ...p, polygon };
            const [x, y, u, v] = scores[score];
            return { ...p, polygon, hinge: { a: pt(x, y), b: pt(u, v) } };
        });
        return { ...ordinary, ...layers, panels };
    }
    if (material === 'corrugated-e' || material === 'corrugated-b') {
        const stock = additionalStocks[material];
        return { ...ordinary, cutPath: stock.cutPath,
            creasePaths: stock.folds.map(([a,b,c,d]) => `M${a} ${b} L${c} ${d}`), solidCreasePaths: undefined,
            overallSize: { width: stock.width, height: 304 }, safePath: '', bleedPath: '', dxfBleed: false };
    }
    if (material !== 'corrugated-a') return;
    return {
        ...ordinary, cutPath, creasePaths, solidCreasePaths: undefined,
        overallSize: { width: 804, height: 304 },
        // A is from the rendered cut and score only; never substitute generic bleed.
        safePath: '', bleedPath: '', dxfBleed: false,
    };
}
