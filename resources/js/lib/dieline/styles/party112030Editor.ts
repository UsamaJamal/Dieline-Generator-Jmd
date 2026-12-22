import type { BoxParams, DielineResult, FoldCurvePoint, Panel, Pt } from '@/types/design';
import { bounds, distance, mergeSegments, offset, polygonEdges, polygonsToPath, pt, segmentsToPath, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/party-112030-editor.json';
import white350 from '../reference/party-112030-white350-bleed5.json';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';

/** The catalogue's 160 mm Manufacture cube, with 25 mm glue and the heart closure. */
export function party112030Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (p.style !== 'reverse-tuck' || !p.measuredPaperPreset || p.construction !== 'folding'
        || !p.flapSizes?.standard || !stock || stock.includes('-custom-') || !Object.hasOwn(profiles, stock)
        || !p.options?.partyFavor || p.options.bottom !== 'snap-lock'
        || Object.entries(p.options).some(([k, v]) => !['partyFavor', 'bottom'].includes(k) && v)
        || Object.entries(p.flapSizes).some(([k, v]) => v !== undefined && !['glue', 'standard', 'bleed'].includes(k))) return;
    const { L, W, D, t } = dims(p);
    const glue = p.flapSizes.glue === undefined ? 25 : p.flapSizes.glue * (p.unit === 'in' ? 25.4 : 1);
    if (Math.abs(L - 160) + Math.abs(W - 160) + Math.abs(D - 160) + Math.abs(glue - 25) > 1e-6) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - t) <= 1e-6) return row;
    const alternate = stock + '-' + Number(t.toFixed(6));
    if (stock.endsWith('-custom') && Object.hasOwn(profiles, alternate)) return profiles[alternate as keyof typeof profiles];
}

type Drawing = NonNullable<ReturnType<typeof party112030Profile>>;

// Four wall indices and their connecting score indices. Keep the original
// front wall as root and retain the snap-lock panel and artwork IDs.
const walls = ['back', 'side-1', 'front', 'side-2'];
const indices: Record<string, [face: number, score?: number]> = {
    glue: [0, 2], back: [1, 5], 'side-1': [2, 8], front: [3], 'side-2': [4, 11],
    'bottom-back': [5, 1], 'bottom-side-1': [6, 4], 'bottom-front': [7, 7], 'bottom-side-2': [8, 10],
};

/**
 * The two hearts with open slots fold in first. The closed slots then
 * slide over them. Let the paper flex just beyond each 50 mm slot while
 * threading it. The flex disappears in both the flat and seated poses.
 * Split these faces after computing the drawing so the bend cannot put
 * a score or an extra cut in the print file.
 */
function threadHearts(panels: Panel[], t: number) {
    const run = 80 - t / 2;
    const reach = 50 + .2;
    const rad = Math.PI / 180;
    // At 3 mm the shoulder sits 1.5 mm from centre, but the narrow
    // side of the mating slot clears only 1 mm. A slight inward
    // lean gives 0.62 mm clearance correction at 50 mm height.
    const lean = t === 3 ? .71 : 0;
    const seated = t / 2 - reach * Math.sin(lean * rad);
    const shoulder: FoldCurvePoint[] = [], cap: FoldCurvePoint[] = [];
    // One degree per sample. As the shoulder moves towards centre,
    // keep the crown upright a quarter mm off centre, within the open
    // slot. Release to its measured offset over the last 40 degrees.
    for (let turn = 1; turn < 90; turn++) {
        const release = Math.max(0, (turn - 50) / 40);
        const offset = .25 + release * (seated - .25);
        const travel = 80 - run * Math.sin(turn * rad) - offset;
        const inclination = Math.min(turn, Math.asin(Math.min(1, travel / reach)) / rad);
        shoulder.push({ at: turn / 90, angle: inclination - turn });
        cap.push({ at: turn / 90, angle: release * lean - inclination });
    }
    for (let i = 0; i < 4; i++) {
        const base = panels.find(p => p.id === 'party-heart-' + i)!;
        const heart = panels.find(p => p.id === base.id + '-lobes')!;
        heart.foldAngle += lean;
        if (i % 2) {
            // A four-degree overfold lowers the open slots until the
            // other two hearts have cleared the crowns.
            for (const p of [base, heart]) {
                const angle = p === base ? 94 : -94;
                p.foldStage = [.59, 1];
                p.foldCurve = [{ at: .37, angle }, { at: .77, angle }];
            }
            continue;
        }
        base.foldStage = heart.foldStage = [.76, 1];
        heart.foldCurve = shoulder;
        heart.foldCurveEase = 'linear';
        const points = heart.polygon;
        const y = heart.hinge!.a.y - reach;
        const crossing = (a: Pt, b: Pt) => ({ x: a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y), y });
        const end = points.findIndex((p, j) => j > 1 && p.y > y);
        const left = crossing(points[0], points[1]), right = crossing(points[end - 1], points[end]);
        heart.polygon = [points[0], left, right, ...points.slice(end)];
        panels.push({
            id: heart.id + '-cap', name: 'Heart crown', side: 'outside', parentId: heart.id,
            polygon: [left, ...points.slice(1, end), right],
            hinge: hinge(left, right), hingeKind: 'bend', foldAngle: 0, foldStage: heart.foldStage,
            foldCurve: cap, foldCurveEase: 'linear',
        });
    }
}

export function measuredParty112030(base: Panel[], row: Drawing, bleed = row.bleedMm): DielineResult {
    const panels = base.filter(p => !p.id.startsWith('top-'));
    const panel = (id: string) => panels.find(q => q.id === id)!;
    // The lobes project a quarter-caliper past the editor's nominal
    // origin. Shift before rounding, once for every layer and hinge.
    const score = ([x, y, u, v]: number[]) => hinge(pt(x, y - row.apexY), pt(u, v - row.apexY));
    const face = (index: number, guide = false) => {
        const points = svgPathToPolylines(row.faces[index], { precise: true, arcSegments: guide ? 32 : index >= 13 ? 192 : 128 })[0].pts;
        const poly = points.filter((p, i) => !i || distance(p, points[i - 1]) > 1e-6)
            .map(p => pt(p.x, p.y - row.apexY));
        if (distance(poly[0], poly[poly.length - 1]) < 1e-6) poly.pop();
        // The B and D face masks close with a redundant point on the
        // horizontal hinge. On thicker grades it doubles back past the
        // left shoulder. The zero-area tail is absent from the knife.
        if ((index === 14 || index === 16) && poly.at(-1)!.y === poly[0].y && poly.at(-2)!.y === poly[0].y) poly.pop();
        return signedArea(poly) < 0 ? poly.reverse() : poly;
    };
    for (const [id, [i, h]] of Object.entries(indices)) {
        const p = panel(id);
        p.polygon = face(i);
        if (h !== undefined) p.hinge = score(row.scores[h]);
    }

    // The tongue belongs to the front blank. Its virtual bend only sets
    // the relative stack in the 3D lock, without adding another score.
    const front = panel('bottom-front'), tab = panel('bottom-front-tab');
    const points = front.polygon;
    const last = points.length - 2;
    front.polygon = [points[0], points[1], points[last], points[last + 1]];
    tab.polygon = points.slice(1, -1);
    tab.hinge = hinge(points[last], points[1]);
    for (const [id, peak] of Object.entries({
        'bottom-back': 135, 'bottom-side-1': 112, 'bottom-side-2': 112, 'bottom-front': 100,
    })) {
        for (const key of panel(id).foldCurve!) key.angle = peak;
    }

    // Keep the full masks until the cut and guide are resolved.
    for (let i = 0; i < 4; i++) {
        const id = 'party-heart-' + i;
        const a = [12, 14, 15, 17][i], b = i % 2 ? a : a + 1;
        panels.push({
            id, name: 'Heart closure', polygon: face(9 + i), parentId: walls[i], side: 'outside',
            hinge: score(row.scores[3 * i]), foldAngle: 90,
        }, {
            id: id + '-lobes', name: 'Heart lobes', polygon: face(13 + i), parentId: id, side: 'outside',
            hinge: hinge(score(row.scores[a]).a, score(row.scores[b]).b),
            foldAngle: -90,
        });
    }
    const archive = row === profiles['white-350g'] && bleed === 5;
    // At small radii the first chord can round onto a crease. Subtract
    // the scores before rounding so a closing chord never goes missing.
    const edges = panels.flatMap(p => {
        // On thick stock the B and D shoulders have two measurements.
        // The face mask and score keep the full 80 mm span. The knife
        // leaves the slotted lobe at its narrower right-hand corner.
        if (p.id !== 'party-heart-1' && p.id !== 'party-heart-3') return polygonEdges(p.polygon);
        const crest = panel(p.id + '-lobes');
        const end = crest.hinge!.b;
        const corner = crest.polygon.reduce((best, q) =>
            Math.abs(q.y - end.y) < 1e-6 && q.x > best.x ? q : best, crest.hinge!.a);
        return polygonEdges(p.polygon.map(q => distance(q, end) < 1e-6 ? corner : q));
    });
    const axes = panels.flatMap(p => p.hinge ? [p.hinge] : []);
    const cutPath = segmentsToPath(mergeSegments(edges, axes));
    let bleedPath = '';
    if (archive) {
        bleedPath = polygonsToPath(svgPathToPolylines(white350.path, { precise: true }).map(path => path.pts));
    } else if (bleed === row.bleedMm) {
        bleedPath = polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed - row.apexY))));
    } else if (bleed > 0) {
        bleedPath = polygonsToPath(offset(panels.filter(p => p.id !== 'glue').map(p => p.polygon), bleed, true));
    }
    // Use the normal editor curve resolution for the inset guide only.
    // One guide per physical face avoids a false seam at the tongue.
    const safePath = polygonsToPath(offset(row.faces.map((_, i) => face(i, true)), -SAFE_MM));
    const { width, height } = bounds(panels.map(p => p.polygon));
    // The score stops on both sides of the two closed slots. Do not
    // export the continuous 3D rotation axes through those openings.
    const creasePaths = row.scores.map(line => segmentToPath(score(line)));
    threadHearts(panels, row.t);
    return {
        panels, cutPath, creasePaths, bleed, bleedPath, safePath, dxfBleed: bleed > 0, overallSize: { width, height },
        editorHeight: { mm: row.h, labelMm: row.labelHeight },
    };
}
