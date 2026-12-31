import type { BoxParams, DielineResult, FlapKey, Panel } from '../../../types/design';
import materials from '../reference/sleeve-150120-materials.json';
import { pt } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { sleeve150120Faces, sleeve150120Panels, sleeve150120Pieces, sleeve150120Specs, sleeveLockCount } from './sleeve150120';
import { SLEEVE_TREE } from './sleeve150120Faces';

// Pacdora 150120 "Sleeve Box with Tuck Front". The drawing is styles/sleeve150120.ts, at any size and board. The sixteen
// stocks captured from the editor at 300 x 200 x 60 mm (reference/pacdora-captures/150120-mat-*.json) give the calipers
// and the bleed, 3 mm on paperboard and 5 mm on flutes. 350g kraft (0.46 mm) goes by the drawing rule; its own capture is pending.

type Row = (typeof materials)[keyof typeof materials];

export const SLEEVE_STOCKS = Object.keys(materials) as (keyof typeof materials)[];

export function sleeveRow(stock: string | undefined): Row | undefined {
    return stock && Object.hasOwn(materials, stock) ? materials[stock as keyof typeof materials] : undefined;
}

/** The recorded caliper of a stock option: paperboard is fixed on Pacdora, flutes start here. */
export function sleeveCaliper(stock: string | undefined) {
    return sleeveRow(stock)?.t;
}

export const isSleevePaperboard = (stock: string) => !stock.startsWith('corrugated-');

const board = (params: BoxParams) => Math.max(0.2, dims(params).t);

/**
 * The measured stock for the live design. The editor may hand us a bare family ("white", "kraft",
 * …) before a grade is chosen, so resolve to the grade whose caliper matches the current thickness
 * (within the family when one is named). Returns undefined for a thickness no captured stock has.
 */
function resolveStock(params: BoxParams): string | undefined {
    const { t } = dims(params);
    const raw = params.measuredEditorStock;
    if (raw && sleeveRow(raw) && Math.abs(t - sleeveRow(raw)!.t) < 1e-6) return raw;
    const fam = typeof raw === 'string' ? raw.split('-')[0] : undefined;
    const entries = Object.entries(materials) as [string, Row][];
    const byFam = fam ? entries.find(([k, r]) => k.startsWith(fam) && Math.abs(r.t - t) < 1e-6) : undefined;
    return (byFam ?? entries.find(([, r]) => Math.abs(r.t - t) < 1e-6))?.[0];
}

/** The Details fields and Pacdora's codes: all but the bleed are locked on Pacdora (shown, not edited). */
const LOCKED = {
    sleeveCorner: 'corner', sleeveInner: 'inner', sleeveLidSide: 'lidSide', sleeveFront: 'frontSide',
    sleeveLength: 'band', sleeveGlue: 'glue', sleeveTray: 'spacing',
} as const satisfies Partial<Record<FlapKey, string>>;

const flapsOf = (params: BoxParams) => {
    const { L, W, D } = dims(params);
    const specs = sleeve150120Specs(L, W, D, board(params));
    return Object.fromEntries(Object.entries(specs).map(([key, [value]]) => [key, value])) as Parameters<typeof sleeve150120Faces>[4];
};

export function sleeveSettings(params: BoxParams) {
    const unit = params.unit, factor = unit === 'in' ? 25.4 : 1;
    const defaultBleed = isSleevePaperboard(resolveStock(params) ?? params.measuredEditorStock ?? (dims(params).t < 0.9 ? 'white-350g' : 'corrugated-e')) ? 3 : 5;
    const input = params.flapSizes?.bleed;
    const mm = typeof input === 'number' && Number.isFinite(input) ? Math.min(10, Math.max(0, input * factor)) : defaultBleed;
    const fields: Record<string, { value: number; min: number; max: number; unit: string; mm: number }> = {
        bleed: { value: mm / factor, min: 0, max: 10 / factor, unit, mm },
    };
    const flaps = flapsOf(params);
    for (const [key, of] of Object.entries(LOCKED)) fields[key] = { value: flaps[of] / factor, min: flaps[of] / factor, max: flaps[of] / factor, unit, mm: flaps[of] };
    // K is a count, not a length.
    const locks = sleeveLockCount(dims(params).W);
    fields.sleeveLock = { value: locks, min: locks, max: locks, unit: '', mm: locks };
    return fields;
}

const STEPS = 6;

/** Pacdora folds the sheet as one tree from the tray's base; the sleeve lies beside it, joined to nothing. */
function sleeveMailerPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const { faces, trayWidth } = sleeve150120Faces(L, W, D, board(params), flapsOf(params));
    const rim = !!faces.LL;
    const tree: typeof SLEEVE_TREE = { ...SLEEVE_TREE, ...(rim ? {
        LL: { id: 'sleeve-ll', name: 'Left rim', parent: 'L', angle: 90, step: 3 }, RR: { id: 'sleeve-rr', name: 'Right rim', parent: 'R', angle: 90, step: 3 },
        HL: { ...SLEEVE_TREE.HL, parent: 'LL', angle: 90 }, HR: { ...SLEEVE_TREE.HR, parent: 'RR', angle: 90 },
    } : {}) };
    const panels = sleeve150120Panels(faces, Object.fromEntries(Object.entries(tree).map(([face, { id, name, angle, step }]) =>
        [face, { id, name, side: 'outside' as const, foldAngle: angle, foldStage: [step / STEPS, (step + 1) / STEPS] as [number, number] }])));
    const base = faces.H.polygon;
    return panels.map((panel) => panel.id === SLEEVE_TREE.TF.id
        ? { ...panel, parentId: SLEEVE_TREE.H.id, hinge: hinge(pt(trayWidth, base[1].y), pt(trayWidth, base[2].y)), hingeKind: 'glued' as const } : panel);
}

export function generateSleeveTuck150120(params: BoxParams): DielineResult {
    // Pacdora's bleed leaves out the sleeve's glue flap on every stock captured (206 x 538.5 on white 350 g, 210 x 567 on B-flute).
    const result = buildDielineResult(sleeveMailerPanels(params), { bleed: sleeveSettings(params).bleed.mm, bleedSkips: [SLEEVE_TREE.THT.id] });
    const sleeve: string[] = [SLEEVE_TREE.TF, SLEEVE_TREE.TFB, SLEEVE_TREE.TFT, SLEEVE_TREE.TH, SLEEVE_TREE.THT].map((face) => face.id);
    return { ...result, editorPieces: sleeve150120Pieces(result, (panel) => sleeve.includes(panel.id), SLEEVE_TREE.H.id, dims(params).D) };
}
