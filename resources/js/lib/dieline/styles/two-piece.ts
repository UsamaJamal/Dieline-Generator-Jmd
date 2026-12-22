import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { bounds, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { dims, hinge } from './parts';
import { layoutParts, telescopicTrayPanels } from './rigid';
import { isTelescopic161015, telescopic161015Panels } from './telescopic161015';
import { twoPieceEditor } from './twoPieceEditor';
import grades from '../reference/two-piece-161015-editor.json';

/** Free space (mm) between the base's outside and the lid's inner walls, on each side. */
const CLEARANCE = 0.5;

/** The same fold order as the rigid trays (lib/three/foldTree.ts). */
const STAGES: Record<string, [number, number]> = {
    ear: [0, 0.16],
    'wall-y': [0.16, 0.34],
    'wall-x': [0.34, 0.56],
    'inner-x': [0.56, 0.78],
    'inner-y': [0.78, 1],
};

/**
 * One tray of paperboard in the shape of the rigid box's wrap (telescopicTrayPanels): what turns in
 * over the greyboard there is a second, inner wall here, folded down over the corner flaps. The
 * inner walls stop short of the corners, where the neighbouring walls' boards are.
 * Ids as before: 'base', 'back', ... and, for the lid, the same with 'lid-' before them.
 */
function doubleWallTray(part: 'lid' | 'base', length: number, width: number, height: number, t: number): Panel[] {
    const prefix = part === 'lid' ? 'lid-' : '';
    const label = part === 'lid' ? 'Lid' : 'Base';
    const rename = (id: string) => {
        const name = id.slice(part.length + 1);
        if (name === 'top' || name === 'bottom') return `${prefix}base`;
        return prefix + name.replace('turnin-', 'inner-');
    };
    return telescopicTrayPanels(part, length, width, height).map((panel): Panel => {
        const id = rename(panel.id);
        const name = id.slice(prefix.length);
        const common = { ...panel, id, parentId: panel.parentId && rename(panel.parentId) };
        if (name === 'base') return common;
        if (name.startsWith('ear-')) return { ...common, name: `${label} Corner Flap ${name.slice(4).replace('-', ' ')}`, foldStage: STAGES.ear };
        const alongX = name.endsWith('back') || name.endsWith('front');
        if (!name.startsWith('inner-')) return { ...common, foldStage: alongX ? STAGES['wall-y'] : STAGES['wall-x'] };

        // The side ones fold first, over the corner flaps; the long ones then come down between them.
        const inset = (alongX ? 2 : 1) * t + 0.25;
        const b = bounds([panel.polygon]);
        const polygon = alongX ? rect(b.minX + inset, b.minY, b.width - 2 * inset, b.height) : rect(b.minX, b.minY + inset, b.width, b.height - 2 * inset);
        const { a, b: end } = panel.hinge!;
        const shift = (p: typeof a, by: number) => (alongX ? { x: p.x + by, y: p.y } : { x: p.x, y: p.y + by });
        return {
            ...common,
            name: `${label} Inner Wall ${name.slice(6)}`,
            polygon,
            hinge: hinge(shift(a, inset), shift(end, -inset)),
            foldStage: alongX ? STAGES['inner-y'] : STAGES['inner-x'],
            // Face down on the wall: a board further from it than the corner flaps in between.
            ...(alongX ? {} : { stackLayer: -1 }),
        };
    });
}

/**
 * Folding lid & base (telescope, FEFCO 0300 family) in paperboard: the rigid lid & base box's two
 * trays, lid first, without its greyboard. The base's creases are the sizes asked for; the lid is
 * as deep as the base and bigger by the boards between them (its corner flaps and inner walls, and
 * the base's own wall) plus the clearance. Option: `window` in the lid top.
 */
export function lidBasePanels(params: BoxParams): Panel[] {
    const measured = telescopic161015Panels(params, STAGES);
    if (measured) return measured;
    const { L, W, D, t } = dims(params);
    const c = 3 * t + CLEARANCE;
    const panels = layoutParts([doubleWallTray('lid', L + 2 * c, W + 2 * c, D, t), doubleWallTray('base', L, W, D, t)]);
    return withWindow(panels, 'lid-base', params.options?.window);
}

export function generateLidBase(params: BoxParams): DielineResult {
    const sheet = buildDielineResult(lidBasePanels(params), { parts: ['lid', 'base'], combinedSheet: true });
    const stock = params.telescopicStock;
    if (!stock || !isTelescopic161015(params) || (params.telescopicSizeMode ?? 'manufacture') !== 'manufacture') return sheet;
    const key = stock.endsWith('-custom') ? 'white-350g' : stock;
    const profile = grades[key as keyof typeof grades];
    return profile?.t === params.thickness ? twoPieceEditor(sheet, profile, 'base', 'lid') : sheet;
}
