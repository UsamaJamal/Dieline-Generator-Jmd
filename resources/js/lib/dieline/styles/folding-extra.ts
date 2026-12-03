import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { chamferFlap, clamp, dims, DOWN, flap, hinge, LEFT, RIGHT, UP } from './parts';

/**
 * Extra folding-carton styles, all built from public/standard carton geometry
 * (not copied from any catalog). Inside size is length L (front width), width W
 * (side width) and depth D (height).
 *
 * Shared body: a four-wall tube back|side1|front|side2 with a glue joint on the
 * back panel's left edge, matching the tuck-end layout used elsewhere in this lib.
 */
function wallTube(L: number, W: number, D: number, glue: number): { panels: Panel[]; x: Record<string, number> } {
    const glueTaper = Math.min(glue * 0.6, D / 4);
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };
    const walls: [string, string, number, number][] = [
        ['back', 'Back', x.back, L],
        ['side-1', 'Side 1', x.side1, W],
        ['front', 'Front', x.front, L],
        ['side-2', 'Side 2', x.side2, W],
    ];
    const panels: Panel[] = [];
    let parent = '';
    for (const [id, name, px, w] of walls) {
        panels.push({
            id,
            name,
            polygon: rect(px, 0, w, D),
            ...(parent ? { hinge: hinge(pt(px, 0), pt(px, D)), parentId: parent } : {}),
            foldAngle: parent ? 90 : 0,
            side: 'outside',
        });
        parent = id;
    }
    panels.push({
        id: 'glue',
        name: 'Glue Joint',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });
    return { panels, x };
}

/** The tube (glued at the factory) is squared up first, before any end flap moves. */
const TUBE_STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.36],
    front: [0, 0.36],
    'side-2': [0, 0.36],
    glue: [0, 0.36],
};

/** Gives each listed panel its fold window; the rest keep theirs. */
function withStages(panels: Panel[], stages: Record<string, [number, number]>): Panel[] {
    return panels.map((p) => (stages[p.id] ? { ...p, foldStage: stages[p.id] } : p));
}

/**
 * Seal-end carton. Front and back panels carry full end flaps that overlap and
 * are glued; the side panels carry dust flaps that tuck under. Closed both ends.
 */
export function generateSealEnd(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.3, 8, 15);
    const { panels, x } = wallTube(L, W, D, glue);

    const seal = W / 2; // end flap depth so opposite flaps meet
    const dust = Math.min(W * 0.5, L * 0.45);
    const dustTaper = Math.min(dust * 0.3, W * 0.2);

    // Full seal flaps on back and front, top and bottom.
    for (const wall of ['back', 'front'] as const) {
        const px = x[wall];
        panels.push(
            {
                id: `top-${wall}`,
                name: `Top Seal ${wall}`,
                polygon: rect(px, -seal, L, seal),
                hinge: hinge(pt(px, 0), pt(px + L, 0)),
                parentId: wall,
                foldAngle: 90,
                side: 'outside',
            },
            {
                id: `bottom-${wall}`,
                name: `Bottom Seal ${wall}`,
                polygon: rect(px, D, L, seal),
                hinge: hinge(pt(px, D), pt(px + L, D)),
                parentId: wall,
                foldAngle: 90,
                side: 'outside',
            },
        );
    }

    // Dust flaps on both sides.
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push(
            {
                id: `top-dust-${sideId}`,
                name: `Top Dust ${sideId}`,
                polygon: flap(pt(px, 0), pt(px + W, 0), UP, dust, dustTaper),
                hinge: hinge(pt(px, 0), pt(px + W, 0)),
                parentId: sideId,
                foldAngle: 90,
                side: 'inside',
            },
            {
                id: `bottom-dust-${sideId}`,
                name: `Bottom Dust ${sideId}`,
                polygon: flap(pt(px, D), pt(px + W, D), DOWN, dust, dustTaper),
                hinge: hinge(pt(px, D), pt(px + W, D)),
                parentId: sideId,
                foldAngle: 90,
                side: 'inside',
            },
        );
    }

    return buildDielineResult(
        withStages(panels, {
            ...TUBE_STAGES,
            // Dust flaps in first, then the back seal flap over them and the front one last, both ends.
            'top-dust-side-1': [0.4, 0.6],
            'top-dust-side-2': [0.4, 0.6],
            'bottom-dust-side-1': [0.4, 0.6],
            'bottom-dust-side-2': [0.4, 0.6],
            'top-back': [0.6, 0.8],
            'bottom-back': [0.6, 0.8],
            'top-front': [0.8, 1],
            'bottom-front': [0.8, 1],
        }),
    );
}

/**
 * Gable-top box (gift / takeaway). The two side panels rise into triangular gable
 * ends; the front and back panels carry roof panels that fold up to the ridge, one
 * with a glue lip. The base is a seal-end bottom.
 */
export function generateGable(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.3, 8, 15);
    const { panels, x } = wallTube(L, W, D, glue);

    const peak = clamp(W * 0.5, 15, W); // gable height above the wall top
    const slant = Math.hypot(W / 2, peak); // roof panel length
    const lip = clamp(L * 0.08, 6, 15); // ridge glue lip

    // Triangular gable ends on the two side panels.
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        const tri: Pt[] = [pt(px, 0), pt(px + W, 0), pt(px + W / 2, -peak)];
        panels.push({
            id: `gable-${sideId}`,
            name: `Gable End ${sideId}`,
            polygon: tri,
            hinge: hinge(pt(px, 0), pt(px + W, 0)),
            parentId: sideId,
            foldAngle: 90,
            side: 'outside',
        });
    }

    // Roof panels on back and front; back roof carries the ridge glue lip.
    for (const wall of ['back', 'front'] as const) {
        const px = x[wall];
        panels.push({
            id: `roof-${wall}`,
            name: `Roof ${wall}`,
            polygon: rect(px, -slant, L, slant),
            hinge: hinge(pt(px, 0), pt(px + L, 0)),
            parentId: wall,
            foldAngle: 90,
            side: 'outside',
        });
    }
    panels.push({
        id: 'ridge-lip',
        name: 'Ridge Glue Lip',
        polygon: flap(pt(x.back, -slant), pt(x.back + L, -slant), UP, lip, lip * 0.4),
        hinge: hinge(pt(x.back, -slant), pt(x.back + L, -slant)),
        parentId: 'roof-back',
        foldAngle: 90,
        side: 'inside',
    });

    // Seal-end base.
    const seal = W / 2;
    const dust = Math.min(W * 0.5, L * 0.45);
    for (const wall of ['back', 'front'] as const) {
        panels.push({
            id: `bottom-${wall}`,
            name: `Bottom Seal ${wall}`,
            polygon: rect(x[wall], D, L, seal),
            hinge: hinge(pt(x[wall], D), pt(x[wall] + L, D)),
            parentId: wall,
            foldAngle: 90,
            side: 'outside',
        });
    }
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `bottom-dust-${sideId}`,
            name: `Bottom Dust ${sideId}`,
            polygon: flap(pt(px, D), pt(px + W, D), DOWN, dust, Math.min(dust * 0.3, W * 0.2)),
            hinge: hinge(pt(px, D), pt(px + W, D)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    return buildDielineResult(panels);
}

/**
 * Tuck-top auto-bottom (snap-lock bottom) carton. Reverse-tuck top; the bottom is a
 * self-locking base: the two length panels fold in as the main base, the two side
 * panels carry angled lock flaps that hook when the box is popped open.
 *
 * The lock geometry here is a standard representative snap-lock, suitable for preview
 * and layout; a factory may fine-tune the hook angle per board.
 */
export function generateAutoBottom(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.3, 8, 15);
    const { panels, x } = wallTube(L, W, D, glue);

    const tuck = Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const tuckChamfer = tuck * 0.45;
    const dust = Math.min(L * 0.45, W * 0.9);
    const dustTaper = Math.min(dust * 0.3, W * 0.2);

    // Reverse-tuck top: lid on the back, tuck flap, dust flaps on the sides.
    panels.push(
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: rect(x.back, -W, L, W),
            hinge: hinge(pt(x.back, 0), pt(x.back + L, 0)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: chamferFlap(pt(x.back, -W), pt(x.back + L, -W), UP, tuck, tuckChamfer),
            hinge: hinge(pt(x.back, -W), pt(x.back + L, -W)),
            parentId: 'top-lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
    );
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `top-dust-${sideId}`,
            name: `Top Dust ${sideId}`,
            polygon: flap(pt(px, 0), pt(px + W, 0), UP, dust, dustTaper),
            hinge: hinge(pt(px, 0), pt(px + W, 0)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    // Snap-lock bottom. Main base flaps on back and front reach ~0.6·W with an
    // angled inner corner; side lock flaps are trapezoids that hook under them.
    const base = W * 0.62;
    const sideLock = W * 0.52;
    const hook = Math.min(L * 0.25, base * 0.6);

    // Back base flap: angled on the glue (left) side.
    panels.push({
        id: 'base-back',
        name: 'Base Back',
        polygon: [pt(x.back, D), pt(x.back + L, D), pt(x.back + L, D + base), pt(x.back + hook, D + base), pt(x.back, D + base - hook)],
        hinge: hinge(pt(x.back, D), pt(x.back + L, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });
    // Front base flap: mirror of the back flap (angled on the right side).
    panels.push({
        id: 'base-front',
        name: 'Base Front',
        polygon: [pt(x.front, D), pt(x.front + L, D), pt(x.front + L, D + base - hook), pt(x.front + L - hook, D + base), pt(x.front, D + base)],
        hinge: hinge(pt(x.front, D), pt(x.front + L, D)),
        parentId: 'front',
        foldAngle: 90,
        side: 'inside',
    });
    // Side lock flaps: trapezoids that tuck/hook under the base flaps.
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `lock-${sideId}`,
            name: `Lock ${sideId}`,
            polygon: [pt(px, D), pt(px + W, D), pt(px + W - sideLock * 0.5, D + sideLock), pt(px + sideLock * 0.5, D + sideLock)],
            hinge: hinge(pt(px, D), pt(px + W, D)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    return buildDielineResult(
        withStages(panels, {
            ...TUBE_STAGES,
            // Snap-lock bottom one flap at a time: the side lock flaps, then the back base flap, then the
            // front one. Then the top: dust flaps in, lid shut with its tuck following it.
            'lock-side-1': [0.36, 0.5],
            'lock-side-2': [0.36, 0.5],
            'base-back': [0.5, 0.64],
            'base-front': [0.64, 0.78],
            'top-dust-side-1': [0.72, 0.84],
            'top-dust-side-2': [0.72, 0.84],
            'top-lid': [0.84, 1],
        }),
    );
}

/**
 * Four-corner tray (cake / bakery tray). A base with four walls; each wall carries
 * corner tabs that fold around and glue to the neighbouring wall, giving a rigid
 * double-thickness corner. Taller walls than the shallow `tray` style.
 */
export function generateFourCornerTray(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const tab = clamp(D * 0.9, 10, W * 0.45);
    const tabTaper = Math.min(tab * 0.3, D * 0.3);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.62, 1],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.62, 1],
            side: 'outside',
        },
    ];

    // Corner glue tabs on the front and back walls, wrapping onto the side walls.
    const corners: [string, string, number, number, number][] = [
        ['back-left', 'back', 0, 0, -D],
        ['back-right', 'back', L, 0, -D],
        ['front-left', 'front', 0, W, W + D],
        ['front-right', 'front', L, W, W + D],
    ];
    for (const [id, parentId, px, y0, y1] of corners) {
        const out = px === 0 ? LEFT : RIGHT;
        panels.push({
            id: `tab-${id}`,
            name: `Corner Tab ${id.replace('-', ' ')}`,
            polygon: flap(pt(px, y0), pt(px, y1), out, tab, 0, tabTaper),
            hinge: hinge(pt(px, y0), pt(px, y1)),
            parentId,
            foldAngle: 90,
            foldStage: [0.3, 0.62],
            side: 'inside',
        });
    }

    return buildDielineResult(panels);
}
