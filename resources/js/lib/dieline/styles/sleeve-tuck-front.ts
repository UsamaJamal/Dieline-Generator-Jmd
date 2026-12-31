import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims } from './parts';
import { sleeve150120Faces, sleeve150120Panels, sleeve150120Pieces, sleeve150120Specs, type Sleeve150120Flaps } from './sleeve150120';

/**
 * Pacdora 150120 "Sleeve box (tuck front)", Manufacture dimensions:
 * https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-box-tuck-front-box-dieline-150120
 *
 * Two pieces on one sheet: a tray whose front wall carries the lid and its tuck, and a sleeve round it. The drawing is
 * styles/sleeve150120.ts, checked against Pacdora's knife at every size and board in fixtures/dielines/sleeve-150120.json.
 * Details other than the defaults are drawn from what each one names on the sheet; Pacdora's own reading of them was not
 * taken. The bleed is 3 mm on paperboard and 5 mm on flutes, and leaves out the sleeve's glue flap (Pacdora's editor on
 * sixteen stocks, reference/pacdora-captures/150120-mat-*.json).
 */
export type SleeveTuckFrontFlaps = Sleeve150120Flaps & { bleed: number };

/** 150120: Pacdora draws the 0.14 mm kraft grade at 0.2 mm. */
const board = (params: BoxParams) => Math.max(0.2, dims(params).t);

const corrugated = (params: BoxParams) => (params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : dims(params).t >= 0.9);

/** Flap defaults/limits (mm) for the editor's Flap Details tab. */
export function sleeveTuckFrontFlapSpecs(params: BoxParams): Record<keyof SleeveTuckFrontFlaps, [number, number, number]> {
    const { L, W, D } = dims(params);
    return { ...sleeve150120Specs(L, W, D, board(params)), bleed: [corrugated(params) ? 5 : 3, 0, 10] };
}

function resolveFlaps(params: BoxParams): SleeveTuckFrontFlaps {
    const specs = sleeveTuckFrontFlapSpecs(params);
    const given = params.flapSizes ?? {};
    const keys = {
        corner: 'sleeveCorner',
        lock: 'sleeveLock',
        inner: 'sleeveInner',
        lidSide: 'sleeveLidSide',
        frontSide: 'sleeveFrontSide',
        band: 'sleeveBand',
        glue: 'sleeveGlue',
        spacing: 'partGap',
        bleed: 'bleed',
    } as const;
    const out = {} as SleeveTuckFrontFlaps;
    for (const key of Object.keys(specs) as (keyof SleeveTuckFrontFlaps)[]) {
        const [fallback, min, max] = specs[key];
        const value = given[keys[key]];
        out[key] = clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, min, max);
    }
    return out;
}

/** Saved panel ids by Pacdora's face names, with each fold and when it closes. */
const PANELS: Record<string, Omit<Panel, 'polygon' | 'parentId'>> = {
    H: { id: 'base', name: 'Base', foldAngle: 0, side: 'outside', part: 'tray' },
    FB: { id: 'back', name: 'Back', foldAngle: 90, foldStage: [0.1, 0.3], side: 'outside', part: 'tray' },
    HB: { id: 'front', name: 'Front', foldAngle: 90, foldStage: [0.1, 0.3], side: 'outside', part: 'tray' },
    F: { id: 'lid', name: 'Lid', foldAngle: 90, foldStage: [0.55, 0.85], side: 'outside', part: 'tray' },
    FT: { id: 'front-tuck', name: 'Front Tuck Flap', foldAngle: 90, foldStage: [0.7, 1], foldFollow: 'tuck', side: 'outside', part: 'tray' },
    FL: { id: 'lid-side-left', name: 'Lid Side Flap Left', foldAngle: 90, foldStage: [0.5, 0.7], side: 'outside', part: 'tray' },
    FR: { id: 'lid-side-right', name: 'Lid Side Flap Right', foldAngle: 90, foldStage: [0.5, 0.7], side: 'outside', part: 'tray' },
    FBL: { id: 'corner-back-left', name: 'Corner Flap back left', foldAngle: 90, foldStage: [0.05, 0.25], side: 'outside', part: 'tray' },
    FBR: { id: 'corner-back-right', name: 'Corner Flap back right', foldAngle: 90, foldStage: [0.05, 0.25], side: 'outside', part: 'tray' },
    HBL: { id: 'corner-front-left', name: 'Corner Flap front left', foldAngle: 90, foldStage: [0.05, 0.25], side: 'outside', part: 'tray' },
    HBR: { id: 'corner-front-right', name: 'Corner Flap front right', foldAngle: 90, foldStage: [0.05, 0.25], side: 'outside', part: 'tray' },
    L: { id: 'side-left', name: 'Side Left', foldAngle: 90, foldStage: [0.15, 0.4], side: 'outside', part: 'tray' },
    LL: { id: 'spine-left', name: 'Spine Left', foldAngle: 90, foldStage: [0.4, 0.6], side: 'outside', part: 'tray' },
    HL: { id: 'inner-left', name: 'Inner Side Panel Left', foldAngle: 180, foldStage: [0.4, 0.6], side: 'inside', part: 'tray' },
    R: { id: 'side-right', name: 'Side Right', foldAngle: 90, foldStage: [0.15, 0.4], side: 'outside', part: 'tray' },
    RR: { id: 'spine-right', name: 'Spine Right', foldAngle: 90, foldStage: [0.4, 0.6], side: 'outside', part: 'tray' },
    HR: { id: 'inner-right', name: 'Inner Side Panel Right', foldAngle: 180, foldStage: [0.4, 0.6], side: 'inside', part: 'tray' },
    FTL: { id: 'front-side-left', name: 'Front Side Flap Left', foldAngle: 90, foldStage: [0.65, 0.85], side: 'outside', part: 'tray' },
    FTR: { id: 'front-side-right', name: 'Front Side Flap Right', foldAngle: 90, foldStage: [0.65, 0.85], side: 'outside', part: 'tray' },
    TF: { id: 'sleeve-bottom', name: 'Sleeve Bottom', foldAngle: 0, side: 'outside', part: 'sleeve' },
    TFT: { id: 'sleeve-side-a', name: 'Sleeve Side A', foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve' },
    TH: { id: 'sleeve-top', name: 'Sleeve Top', foldAngle: 90, foldStage: [0.35, 0.65], side: 'outside', part: 'sleeve' },
    TFB: { id: 'sleeve-side-b', name: 'Sleeve Side B', foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve' },
    THT: { id: 'sleeve-glue', name: 'Sleeve Glue Flap', foldAngle: 90, foldStage: [0.65, 0.9], side: 'inside', part: 'sleeve' },
};

function drawn(params: BoxParams) {
    const { L, W, D } = dims(params);
    const flaps = resolveFlaps(params);
    const { faces } = sleeve150120Faces(L, W, D, board(params), flaps);
    const inner = faces.LL ? { foldAngle: 90 } : {};
    const panels = sleeve150120Panels(faces, { ...PANELS, HL: { ...PANELS.HL, ...inner }, HR: { ...PANELS.HR, ...inner } });
    return { panels: withWindow(panels, 'lid', params.options?.window), flaps };
}

export const sleeveTuckFrontPanels = (params: BoxParams): Panel[] => drawn(params).panels;

export function generateSleeveTuckFront(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params), t = board(params);
    const { panels, flaps: f } = drawn(params);
    const result = buildDielineResult(panels, {
        bleed: f.bleed,
        parts: ['tray', 'sleeve'],
        combinedSheet: true,
        sizes: {
            inner: { length: Math.max(1, L - 2 * t), width: Math.max(1, W - 2 * t), depth: Math.max(1, D - t) },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 2 * t, width: W + 2 * t, depth: D + t },
            foldOffset: t,
        },
    });
    return { ...result, editorPieces: sleeve150120Pieces(result, (panel) => panel.part === 'sleeve', 'base', dims(params).D) };
}
