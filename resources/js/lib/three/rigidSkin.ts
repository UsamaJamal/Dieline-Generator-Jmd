import type { Panel } from '../../types/design';

/**
 * How thick each panel of a rigid box is in 3D, and on which side of the sheet it lies. The sheet
 * is a thin wrap paper glued over greyboard: its faces carry a board, its turn-ins and corner ears
 * are only paper, folded round the board's edge onto its inside.
 *
 * - outside: the sheet's fold lines are the box's outside edges, so the board lies inside them;
 * - standing: the same, but the walls stand on the floor board, which lies below them;
 * - inside: the fold lines are the inside edges and the boards lie outside them (a drawer's sleeve,
 *   a book's cover, the base under a full-depth lid);
 * - lining: paper only, against the inside of the boards.
 */
export type RigidSkin = 'outside' | 'standing' | 'inside' | 'lining';

/** Wrap paper in 3D (mm): a little more than real paper, so faces lying on each other do not flicker. */
export const PAPER_MM = 0.25;
/** A turn-in is sunk this far into its board (mm), so no light shows through the seam along the rim. */
export const SINK_MM = 0.05;

/**
 * Where a panel's plate is along its own inside normal (mm): from `at` to `at + thickness`.
 * `turned` is how far it is folded (0 flat, 1 done), `layer` its stacking layer (lib/three/layers.ts).
 */
export function rigidPlate(
    panel: Pick<Panel, 'side' | 'foldAngle' | 'parentId' | 'faceOf'>,
    skin: RigidSkin,
    board: number,
    layer: number,
    turned: number,
): { thickness: number; at: number } {
    const paper = Math.min(PAPER_MM, board);
    if (skin === 'lining') return { thickness: paper, at: layer * paper };
    const outward = skin === 'inside' || (skin === 'standing' && !panel.parentId);
    if (panel.side === 'outside') return { thickness: board, at: outward ? -board : 0 };

    // Paper: level with the sheet while flat, then on the inside face of the board it folds over.
    const flat = skin === 'inside' ? -paper : 0;
    const face = skin === 'inside' ? 0 : board;
    let folded = 0;
    // A turn-in lies face down on the board: its own inside normal points back at the wall.
    if (panel.foldAngle === 180) folded = SINK_MM - face - paper * (1 + layer);
    // A corner ear goes on behind the next wall; its tail (a piece of it) lies on the rim.
    else if (!panel.faceOf) folded = face + paper * Math.max(0, layer - 1);
    return { thickness: paper, at: flat + (folded - flat) * turned };
}
