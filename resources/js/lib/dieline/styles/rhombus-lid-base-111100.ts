import type { BoxParams, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims } from './parts';

/**
 * Pacdora 111100 "Rhombus lid and base box" (new10 Group C, 2026-12-28).
 * Built from the signed-in DXFs in sess-4090179603 (default white-350g
 * t=0.5, custom t=0.2 and t=0.8; the DXF holds the blank twice offset
 * (30,60), one blank is the design area). L=80 is the rhombus side,
 * H=60 the base wall depth; the lid wall is 20 (floor(D/3)).
 *
 * One blank = lid piece over base piece, 30 mm apart. Each piece is a
 * four-wall strip (glue flap 16, walls of one rhombus side, last wall
 * trimmed) with trapezoid dust flaps (16 deep, 50-degree sides, the
 * dust flap beside the main panel trimmed to a 10-degree side) and one
 * rhombus main panel (side = wall side, slant side*sin(10deg), reach
 * side*cos(10deg)) on the second wall.
 *
 * Thickness, read off the three DXFs: base walls stay L; the lid side
 * grows as L + 2 + 3t (82.6 / 83.5 / 84.4 at t=0.2/0.5/0.8) so the lid
 * fits over the base; the last-wall trim is t rounded up to the 0.5
 * grid (0.5 at t=0.2/0.5, 1.0 at t=0.6/0.7/0.8 — the t=0.6/0.7 step
 * is from Pacdora overall readings 2026-12-29, see below); the base
 * piece sits 1.5*(lidSide-L) right of the lid piece, which centres
 * the two main panels. Bleed 3 mm wraps the whole outline, glue flap
 * included. Single-blank cut bounds: 345.9x270.13 (t=0.2),
 * 349.5x271.016 (t=0.5), 350.2x271.31 (t=0.6), 351.4x271.61 (t=0.7),
 * 352.6x271.902 (t=0.8). Other thicknesses and sizes follow these
 * formulas (see docs/pacdora-new10-c-111100-151040.md).
 *
 * 2026-12-30: flaps, lid height and trim re-read from Pacdora's own answers (die-line/knife) at 75 sizes and boards,
 * each direction alone: rhombus111100Specs below, fixture knife-111100.json.
 */
export const RHOMBUS_111100_REFERENCE = {
    size: [80, 80, 60] as const,
    // [thickness, overall width, overall height] from the DXF cut bounds.
    points: [
        [0.2, 345.9, 270.13],
        [0.5, 349.5, 271.016],
        // Pacdora overall readings 2026-12-29 (custom white/kraft plus):
        // height already matched; width was 0.5 over at both steps
        // because the trim step sits above t=0.5, not between 0.7/0.8.
        [0.6, 350.2, 271.31],
        [0.7, 351.4, 271.61],
        [0.8, 352.6, 271.902],
    ] as const,
    lidSide: (L: number, t: number) => L + 2 + 3 * t,
    /** 0.5 up to 0.55 mm, 1 from 0.6 (read at 0.2-0.55 and 0.6-1; the box takes no board over 1 mm). */
    trim: (t: number) => (t < 0.6 - 1e-6 ? 0.5 : Math.max(1, Math.ceil(t * 2 - 1e-9) / 2)),
};

/** Pacdora's glue flap for half the way round the walls, mm: the same steps as its other glued boxes. */
const glueFor = (half: number) => (half < 125 ? 13 : half < 250 ? 16 : half < 300 ? 19 : half < 350 ? 25 : half < 400 ? 35 : 45);

/** Pacdora's Details at a size and board, [value, min, max] in mm: G, G1, F and D1. */
export function rhombus111100Specs(L: number, D: number, t: number): Record<'glue' | 'lidGlue' | 'dust' | 'lidHeight', [number, number, number]> {
    const lidSide = RHOMBUS_111100_REFERENCE.lidSide(L, t), trim = RHOMBUS_111100_REFERENCE.trim(t);
    // A dust flap's two 50 degree sides meet at half the trimmed last wall.
    const dustMax = (L - trim) / (2 * Math.tan(50 * Math.PI / 180));
    const glue = (side: number): [number, number, number] => {
        const max = Math.max(1, side - trim - 1);
        return [Math.min(glueFor((4 * side - trim) / 2), max), Math.min(5, max), max];
    };
    const lidMax = Math.max(1, D - t);
    return {
        glue: glue(L),
        lidGlue: glue(lidSide),
        dust: [Math.min(dustMax, Math.max(10, Math.floor(L / 5 + 1e-6))), Math.min(10, dustMax), dustMax],
        lidHeight: [Math.min(lidMax, Math.max(10, Math.floor(D / 3 + 1e-6))), Math.min(10, lidMax), lidMax],
    };
}

const SIN10 = Math.sin(Math.PI / 18);
const COS10 = Math.cos(Math.PI / 18);

function piece(
    prefix: 'lid' | 'base',
    originX: number,
    wallTop: number,
    side: number,
    wallH: number,
    dir: -1 | 1,
    trim: number,
    glue: number,
    dust: number,
    t: number,
): Panel[] {
    const part = prefix;
    const y0 = wallTop;
    const y1 = wallTop + wallH;
    const flapY = dir < 0 ? y0 : y1;
    const xs = [originX + glue];
    for (let i = 0; i < 4; i++) xs.push(xs[i] + side - (i === 3 ? trim : 0));
    const mainH = side * COS10;
    const slant = side * SIN10;
    const inset = Math.min(dust * Math.tan(50 * Math.PI / 180), (side - trim) / 2);
    const insetNear = dust * Math.tan(10 * Math.PI / 180);
    const panels: Panel[] = [];
    const mainId = `${prefix}-main`;
    panels.push({
        id: mainId,
        name: prefix === 'lid' ? 'Lid Top' : 'Base Bottom',
        polygon: [
            pt(xs[1], flapY), pt(xs[2], flapY),
            pt(xs[2] - slant, flapY + dir * mainH), pt(xs[1] - slant, flapY + dir * mainH),
        ],
        foldAngle: 0, side: 'outside', part,
    });
    const wallIds = [1, 2, 3, 4].map((n) => `${prefix}-wall-${n}`);
    for (let i = 0; i < 4; i++) {
        const parentId = i === 1 ? mainId : i === 0 ? wallIds[1] : wallIds[i - 1];
        const hinge = i === 1
            ? { a: pt(xs[1], flapY), b: pt(xs[2], flapY) }
            : { a: pt(xs[i === 0 ? 1 : i], y0), b: pt(xs[i === 0 ? 1 : i], y1) };
        panels.push({
            id: wallIds[i],
            name: `${prefix === 'lid' ? 'Lid' : 'Base'} Wall ${i + 1}`,
            polygon: rect(xs[i], y0, xs[i + 1] - xs[i], wallH),
            hinge, parentId,
            foldAngle: i === 1 ? 90 : i === 2 ? 100 : 80,
            foldStage: [0, 0.5],
            side: 'outside', part,
        });
    }
    const chamfer = Math.min(glue * Math.tan(15 * Math.PI / 180), wallH / 2 - t);
    panels.push({
        id: `${prefix}-glue`, name: `${prefix === 'lid' ? 'Lid' : 'Base'} Glue Flap`,
        polygon: [pt(xs[0], y0), pt(originX, y0 + chamfer), pt(originX, y1 - chamfer), pt(xs[0], y1)],
        hinge: { a: pt(xs[0], y0), b: pt(xs[0], y1) },
        parentId: wallIds[0], foldAngle: 80, foldStage: [0.4, 0.8],
        side: 'outside', part,
    });
    for (const i of [0, 2, 3]) {
        const left = inset;
        const right = i === 0 ? insetNear : inset;
        panels.push({
            id: `${prefix}-dust-${i + 1}`,
            name: `${prefix === 'lid' ? 'Lid' : 'Base'} Dust Flap ${i + 1}`,
            polygon: [
                pt(xs[i], flapY), pt(xs[i + 1], flapY),
                pt(xs[i + 1] - right, flapY + dir * dust),
                pt(xs[i] + left, flapY + dir * dust),
            ],
            hinge: { a: pt(xs[i], flapY), b: pt(xs[i + 1], flapY) },
            parentId: wallIds[i], foldAngle: 90, foldStage: [0.45, 0.85],
            side: 'outside', part,
        });
    }
    return panels;
}

export function generateRhombusLidBase111100(params: BoxParams) {
    const { L, D, t } = dims(params);
    const flap = (key: 'glue' | 'glueRight' | 'dust' | 'telescopeLidHeight' | 'bleed', fallback: number, min: number, max: number) => {
        const v = params.flapSizes?.[key];
        const mm = typeof v === 'number' && Number.isFinite(v)
            ? (params.unit === 'in' ? v * 25.4 : v) : fallback;
        return clamp(mm, min, max);
    };
    const spec = rhombus111100Specs(L, D, t);
    const glue = flap('glue', ...spec.glue);
    // One glue size set on an older design goes for both pieces.
    const lidGlue = params.flapSizes?.glueRight === undefined && params.flapSizes?.glue !== undefined
        ? flap('glue', ...spec.lidGlue) : flap('glueRight', ...spec.lidGlue);
    const dust = flap('dust', ...spec.dust);
    // Paper bleed 3 (DXF-measured, incl. custom kraft t=0.5); corrugated
    // N/F are selectable on Pacdora and take the usual corrugated bleed 5
    // (no corrugated DXF captured for this box: unverified).
    const corrugated = params.measuredEditorStock?.startsWith('corrugated-')
        || params.construction === 'corrugated';
    const bleed = flap('bleed', corrugated ? 5 : 3, 0, 15);
    const lidSide = RHOMBUS_111100_REFERENCE.lidSide(L, t);
    const trim = RHOMBUS_111100_REFERENCE.trim(t);
    const lidH = flap('telescopeLidHeight', ...spec.lidHeight);
    const lidMainH = lidSide * COS10;
    const baseTop = lidMainH + lidH + 30;
    const panels = [
        ...piece('lid', 0, lidMainH, lidSide, lidH, -1, trim, lidGlue, dust, t),
        ...piece('base', lidGlue + 1.5 * (lidSide - L) - glue, baseTop, L, D, 1, trim, glue, dust, t),
    ];
    const result = buildDielineResult(panels, {
        // Pacdora prints no Lid/Base sheet names on this dieline
        // (user screenshot 2026-12-29); parts stay for 3D/editor use.
        bleed, tidyBleed: true, bleedIncludesGlue: true, parts: ['lid', 'base'],
    });
    return { ...result, bleedPath: bleed > 0 ? result.bleedPath : '', dxfBleed: bleed > 0 };
}
