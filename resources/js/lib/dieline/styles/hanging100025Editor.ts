import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { polygonToPath, pt, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/hanging-window-100025-editor.json';
import { printEdge, resizedPanels, stretched, type Zone, type Zones } from '../betweenSizes';
import { glueStep, tuckStep } from '../pacdoraSteps';
import { dims, hinge } from './parts';
import { hangingWindowScoreEnds } from './windowReference';

const steps: GradeRule = { glue: 1, by: ['board', 'trim', 'rise', 'drop', 'thick'] };

export function hangingProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!stock || stock.startsWith('corrugated-custom-') || !Object.hasOwn(profiles, stock) || !p.measuredPaperPreset || !p.flapSizes?.standard
        || p.style !== 'reverse-tuck' || p.construction !== 'folding'
        || !p.options?.window || !p.options.hangTab
        || Object.entries(p.options).some(([k, v]) => v && !['window', 'hangTab'].includes(k))
        || Object.entries(p.flapSizes).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined)) return;
    const key = stock === 'corrugated-custom' && (p.thickness === .8 || p.thickness === .9)
        ? stock + '-' + p.thickness : stock;
    const row = profiles[key as keyof typeof profiles];
    const { t } = dims(p);
    if (Math.abs(row.t - t) <= 1e-7) return row;
    return betweenGrades(profiles, stock, t, steps);
}

const SIZE = { length: 80, width: 70, depth: 110 };

/** Where the sheet stretches to be another size than its own 80 × 70 × 110 mm; nothing at that size. */
function sizeZones(p: BoxParams) {
    const { L, W, D } = dims(p);
    const [dL, dW, dD] = [L - SIZE.length, W - SIZE.width, D - SIZE.depth];
    if (Math.abs(dL) + Math.abs(dW) + Math.abs(dD) < 1e-6) return;
    const glue = glueStep(L + W) - 16;
    const tuck = tuckStep(L) - 13;
    // How the dust flaps get shorter on a narrow box was read at 50 mm only.
    const dust = Math.min(40, L / 2, (W * 2) / 3) - 40;
    // A longer lid leaves the ends of its lock alone; on a shorter one they draw in with it.
    const end = dL < 0 ? 0 : 11;
    const x = [[1, 15, glue], [18 + end, 44, dL / 2], [68, 94 - end, dL / 2], [101, 160, dW], [178, 189, dL / 2], [223, 234, dL / 2], [252, 309, dW]] as Zone[];
    const walls = [[91, 116, dD / 4], [125, 165, dD / 2], [174, 192, dD / 4]] as Zone[];
    const bottom = [[207, 265, dW], [275, 281, 0]] as Zone[];
    const plain = { x, y: [...walls, ...bottom] };
    // The hanger keeps its height, so the lid beside it grows upwards from the crease both stand on.
    const lid = { x, y: [[-2, -1, -(dW + tuck)], [15.3, 20.2, tuck], [28, 86, dW], ...walls] as Zone[] };
    const foot = { x, y: [...walls, [207, 265, dW], [269.2, 274, tuck]] as Zone[] };
    const dustTop = { x, y: [[-2, -1, -dust], [51, 80, dust], ...walls] as Zone[] };
    const dustFoot = { x, y: [...walls, [209, 238, dust]] as Zone[] };
    const window = { x: [x[0], [18, 35, dL / 4], [43, 69, dL / 2], [77, 94, dL / 4], ...x.slice(3)] as Zone[], y: walls };
    const place = (id: string, hole = false): Zones => {
        if (hole && id === 'front') return window;
        if (id === 'top-lid' || id === 'top-tuck') return lid;
        if (id === 'bottom-lid' || id === 'bottom-tuck') return foot;
        if (id.startsWith('top-dust')) return dustTop;
        return id.startsWith('bottom-dust') ? dustFoot : plain;
    };
    return place;
}

/** Pacdora 100025 has a doubled hanger behind its top tuck. */
export function measuredHangingWindow(p: BoxParams, net: (p: BoxParams) => Panel[], row: NonNullable<ReturnType<typeof hangingProfile>>, bleed: number): DielineResult {
    const measuredMargin = bleed === row.bleedMm;
    // The net is drawn at the size it was measured at.
    const zones = sizeZones(p);
    const drawn = zones ? { ...p, ...SIZE, unit: 'mm' as const, thickness: dims(p).t } : p;
    const panels = zones ? resizedPanels(net(drawn), zones) : net(p);
    const back = zones?.('back');
    const sheet = buildDielineResult(panels, {
        bleed: measuredMargin ? 0 : bleed, tidyBleed: true,
        creaseHoleEdges: hangingWindowScoreEnds(drawn)?.map(({ a, b }) => {
            const side = a.x < 200 ? 166 : 246;
            const x = (v: number) => stretched(side, back?.x ?? []) + v - side;
            return hinge(pt(x(a.x), a.y), pt(x(b.x), b.y));
        }),
    });
    // Generate the knife contour independently of the captured aggregate
    // cut. The four locks continue a full caliper past the tongue scores.
    const t = row.t;
    const face = (id: string) => sheet.panels.find(q => q.id === id)!;
    const paths = union(sheet.panels.map(q => q.polygon)).map(polygonToPath);
    for (const end of ['top', 'bottom']) {
        const panel = face(end + '-tuck');
        const lid = face(end + '-lid');
        const direction = end === 'top' ? 1 : -1;
        const { a, b } = panel.hinge!;
        lid.slits = (end === 'top' ? [a, b] : [b, a]).map(start => {
            const { x, y } = start;
            const side = start === a ? 1 : -1;
            const tip = pt(x, y + direction * t);
            const lock = [pt(x - side * (8 - t), y - direction * 1.5 * t)];
            // Quadratic shoulder from the straight lock edge to the slit.
            for (let i = 0; i <= 12; i++) {
                const u = i / 12;
                lock.push(pt(x - side * t * (1 - u) ** 2, y - direction * t * (1.5 - u * u)));
            }
            paths.push(polygonToPath([...lock, tip]).replace(/ Z$/, ''));
            return { a: start, b: tip };
        });
        // Local motion fit only. Keep the flat score and spread the visual
        // return over the tongue so it clears both dust shoulders.
        const radius = t * (end === 'top' ? 2 : 3.15);
        panel.foldFollow = 'tuck';
        panel.hingeKind = 'bend';
        panel.bendSpan = [0, Math.PI / 2 * radius];
    }
    for (const id of ['front', 'hang-face', 'hang-tab']) paths.push(polygonToPath(face(id).holes![0]));
    const margin = measuredMargin
        ? svgPathToPolylines(zones ? printEdge(panels, bleed) : row.bleed, { precise: true }).map(c => polygonToPath(c.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    // The 250g stock label rounds 281.775 up, even though its binary value is just below the tie.
    const editorHeight = !zones && p.measuredEditorStock === 'white-250g'
        ? { mm: sheet.overallSize.height, labelMm: 281.78 } : undefined;
    return { ...sheet, cutPath: paths.join(' '), bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '', editorHeight };
}
