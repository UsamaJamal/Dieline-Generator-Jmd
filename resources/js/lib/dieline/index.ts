import type { BoxOptions, BoxParams, BoxStyle, DielineResult } from '../../types/design';
import { centroid, toMm } from './geometry';
import { buildDielineResult } from './result';
import { generateBag } from './styles/bag';
import { generateFivePanelFolder, generateFullOverlap, generateHalfSlotted } from './styles/corrugated';
import { generateEnvelope, generateFolder } from './styles/flat';
import { generateAutoBottom, generateFourCornerTray, generateSealEnd } from './styles/folding-extra';
import { generateCarryHandle, generateFlipTop, generateGable } from './styles/handle';
import { generateRigidMagnetic } from './styles/magnetic';
import { generateMailer } from './styles/mailer';
import { generatePillow } from './styles/pillow';
import { generatePolygon, minPolygonLength } from './styles/polygon';
import { generateRigidLidBase } from './styles/rigid';
import { generateRigidBook } from './styles/rigid-book';
import { generateRigidDrawer } from './styles/rigid-extra';
import { generateRigidShoulder } from './styles/rigid-shoulder';
import { generateRsc } from './styles/shipping';
import { generateBurger, generateSleeve, generateTray } from './styles/trays';
import { generateDisplay, generateHingedLidTray, generateInsert, generateSelfLockTray } from './styles/trays-extra';
import { generateReverseTuck, generateStraightTuck } from './styles/tuck';
import { generateDrawer } from './styles/drawer';
import { generateLidBase } from './styles/two-piece';

export * from './geometry';
export { BLEED_MM, buildDielineResult, SAFE_MM } from './result';
export { magneticSizes, type MagneticSizes } from './styles/magnetic';
export { rigidSizes, WRAP_MM, type RigidSizes } from './styles/rigid';
export * from './uploadedSvg';

type Generator = (params: BoxParams) => DielineResult;

/** Styles the engine can generate today. The rest land in Sprint 1–3 (see the implementation plan). */
const GENERATORS: Partial<Record<BoxStyle, Generator>> = {
    mailer: generateMailer,
    'reverse-tuck': generateReverseTuck,
    'straight-tuck': generateStraightTuck,
    burger: generateBurger,
    tray: generateTray,
    sleeve: generateSleeve,
    'full-overlap': generateFullOverlap,
    'half-slotted': generateHalfSlotted,
    'five-panel-folder': generateFivePanelFolder,
    'seal-end': generateSealEnd,
    'auto-bottom': generateAutoBottom,
    'four-corner-tray': generateFourCornerTray,
    'rigid-lid-base': generateRigidLidBase,
    'rigid-magnetic': generateRigidMagnetic,
    'rigid-drawer': generateRigidDrawer,
    'rigid-shoulder': generateRigidShoulder,
    'rigid-book': generateRigidBook,
    rsc: generateRsc,
    'lid-base': generateLidBase,
    'self-lock-tray': generateSelfLockTray,
    'hinged-lid-tray': generateHingedLidTray,
    drawer: generateDrawer,
    gable: generateGable,
    'carry-handle': generateCarryHandle,
    'flip-top': generateFlipTop,
    display: generateDisplay,
    pillow: generatePillow,
    'shopping-bag': generateBag,
    polygon: generatePolygon,
    envelope: generateEnvelope,
    folder: generateFolder,
    insert: generateInsert,
};

// Default product params are reused by the style-card previews and the active editor. Reuse
// that generated dieline on selection; the signature also invalidates entries if params mutate.
const generatedResultCache = new WeakMap<BoxParams, { signature: string; result: DielineResult }>();

export const SUPPORTED_STYLES = Object.keys(GENERATORS) as BoxStyle[];

/**
 * Which options (BoxOptions) each style understands. The editor shows these controls and the
 * admin product form offers them; anything else in `options` is ignored by the generator.
 */
export const STYLE_OPTIONS: Partial<Record<BoxStyle, (keyof BoxOptions)[]>> = {
    'reverse-tuck': ['bottom', 'hangTab', 'window'],
    'straight-tuck': ['bottom', 'hangTab', 'window'],
    gable: ['bottom', 'window'],
    'carry-handle': ['bottom', 'window'],
    'flip-top': ['bottom', 'window'],
    rsc: ['flaps'],
    'lid-base': ['window'],
    'hinged-lid-tray': ['window'],
    drawer: ['window'],
    pillow: ['window'],
    'shopping-bag': ['window'],
    polygon: ['sides', 'window'],
    envelope: ['window'],
    insert: ['holes'],
};

export function styleOptions(style: BoxStyle): (keyof BoxOptions)[] {
    return STYLE_OPTIONS[style] ?? [];
}

/** What each style does when an option is left out (the generators' own defaults). */
export function optionDefaults(style: BoxStyle): Required<Pick<BoxOptions, 'bottom' | 'sides' | 'flaps' | 'holes'>> {
    return {
        bottom: style === 'gable' ? 'auto-lock' : style === 'carry-handle' || style === 'flip-top' ? 'snap-lock' : 'tuck',
        sides: 6,
        flaps: 'rsc',
        holes: { rows: 2, cols: 3, shape: 'round' },
    };
}

export function isStyleSupported(style: BoxStyle): boolean {
    return style in GENERATORS;
}

export class UnsupportedStyleError extends Error {
    constructor(public readonly style: BoxStyle) {
        super(`Dieline style "${style}" is not supported yet.`);
        this.name = 'UnsupportedStyleError';
    }
}

export class InvalidParamsError extends Error {
    constructor(public readonly errors: string[]) {
        super(`Invalid box parameters: ${errors.join('; ')}`);
        this.name = 'InvalidParamsError';
    }
}

/** Limits in mm. Admin-editable limits per product can replace these later. */
export const LIMITS = {
    dimension: { min: 20, max: 1200 },
    thickness: { min: 0.1, max: 10 },
} as const;

/** Returns a list of human-readable problems; an empty list means the params are usable. */
export function validateParams(params: BoxParams): string[] {
    const errors: string[] = [];
    const dims: [keyof Pick<BoxParams, 'length' | 'width' | 'depth'>, string][] = [
        ['length', 'Length'],
        ['width', 'Width'],
        ['depth', 'Depth'],
    ];
    for (const [key, label] of dims) {
        const value = params[key];
        if (!Number.isFinite(value)) {
            errors.push(`${label} must be a number.`);
            continue;
        }
        const mm = toMm(value, params.unit);
        if (mm < LIMITS.dimension.min || mm > LIMITS.dimension.max) {
            errors.push(`${label} must be between ${LIMITS.dimension.min} and ${LIMITS.dimension.max} mm.`);
        }
    }
    if (params.construction === 'rigid' && params.rigid) {
        const r = params.rigid;
        const depth = toMm(params.depth, params.unit);
        if (r.turnIn !== undefined && (toMm(r.turnIn, params.unit) < 5 || toMm(r.turnIn, params.unit) >= depth)) {
            errors.push('Turn-in must be at least 5 mm and less than the depth.');
        }
        if (r.lidDepth !== undefined && toMm(r.lidDepth, params.unit) < 5) {
            errors.push('Lid depth must be at least 5 mm.');
        }
        if (r.boardThickness !== undefined && (r.boardThickness <= 0 || toMm(r.boardThickness, params.unit) > 6)) {
            errors.push('Chipboard must be thicker than 0 and at most 6 mm.');
        }
    }
    if (params.style === 'polygon' && errors.length === 0) {
        const sides = params.options?.sides === 8 ? 8 : 6;
        const min = minPolygonLength(toMm(params.width, params.unit), sides);
        if (toMm(params.length, params.unit) < min) {
            errors.push(`For a ${sides === 6 ? 'hexagon' : 'octagon'} box the length must be at least ${Math.ceil(min)} mm for this width.`);
        }
    }
    // A pillow box's faces bow into arcs; deeper than half its width they would have to fold back
    // past flat at the side creases, which board cannot do.
    if (params.style === 'pillow' && errors.length === 0 && params.depth > params.width / 2) {
        errors.push('For a pillow box the depth can be at most half the width.');
    }
    const holes = params.options?.holes;
    if (params.style === 'insert' && holes) {
        for (const [key, label] of [
            ['rows', 'Rows'],
            ['cols', 'Columns'],
        ] as const) {
            if (!Number.isInteger(holes[key]) || holes[key] < 1 || holes[key] > 12) errors.push(`${label} must be a whole number from 1 to 12.`);
        }
    }
    const t = toMm(params.thickness, params.unit);
    if (!Number.isFinite(t) || t < LIMITS.thickness.min || t > LIMITS.thickness.max) {
        errors.push(`Thickness must be between ${LIMITS.thickness.min} and ${LIMITS.thickness.max} mm.`);
    } else if (errors.length === 0 && t * 4 >= Math.min(toMm(params.width, params.unit), toMm(params.depth, params.unit))) {
        errors.push('Board is too thick for this box size.');
    }
    return errors;
}

/**
 * The single entry point used by the 2D editor, the 3D builder and the exporters.
 * Output coordinates are always millimetres with the cut outline starting at (0, 0);
 * the bleed outline extends into negative coordinates by BLEED_MM.
 */
export function generateDieline(params: BoxParams): DielineResult {
    const signature = JSON.stringify(params);
    const cached = generatedResultCache.get(params);
    if (cached?.signature === signature) return cached.result;

    const generator = GENERATORS[params.style];
    if (!generator) {
        throw new UnsupportedStyleError(params.style);
    }
    const errors = validateParams(params);
    if (errors.length) {
        throw new InvalidParamsError(errors);
    }
    const result = generator(params);
    generatedResultCache.set(params, { signature, result });
    return result;
}

/**
 * One part of a multi-part (rigid) result as its own dieline, starting at (0, 0).
 * The editor shows one part per tab and the 3D view textures each part separately.
 * Folding styles have no parts: the result is returned unchanged.
 */
export function extractPart(result: DielineResult, part: string | null): DielineResult {
    if (!part || !result.parts?.length) return result;
    const panels = result.panels.filter((p) => p.part === part);
    if (!panels.length) return result;
    // A chipboard sheet is cut, not printed: no bleed or safe zone.
    const board = part.endsWith('-board') ? { bleedPath: '', safePath: '' } : {};
    return {
        ...buildDielineResult(panels, { foldPlane: result.foldPlane, sizes: result.sizes }),
        ...board,
        chipboard: result.chipboard?.filter((c) => c.part === part),
    };
}

/**
 * Assigns a letter (A, B, C, … then A1, B1 past 26) to each panel in reading order
 * (top-to-bottom in rows, then left-to-right). Keyed by panel id so the 2D canvas,
 * the AI context and colour edits all agree on which panel is "B".
 * Helper panels (turn-in shades etc.) are skipped.
 */
export function panelLetters(panels: { id: string; polygon: { x: number; y: number }[]; faceOf?: string }[]): Map<string, string> {
    // A piece of another panel (faceOf) goes by that panel's letter.
    const real = panels.filter((p) => !p.id.includes('turnin-') && !p.faceOf && p.polygon.length >= 3);
    const withC = real.map((p) => ({ id: p.id, c: centroid(p.polygon) }));
    withC.sort((a, b) => (Math.abs(a.c.y - b.c.y) > 25 ? a.c.y - b.c.y : a.c.x - b.c.x));
    const map = new Map<string, string>();
    withC.forEach((p, i) => map.set(p.id, i < 26 ? String.fromCharCode(97 + i) : `${String.fromCharCode(97 + (i % 26))}${Math.floor(i / 26)}`));
    return map;
}
