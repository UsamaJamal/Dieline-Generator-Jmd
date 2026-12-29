import { Quaternion, Vector3 } from 'three';
import type { DielineResult, Panel, Pt } from '../../types/design';
import { SLIDE_SQUARE_GIFT_STEPS } from '../dieline/styles/slide-square-gift';
import type { AssemblyPiece } from './assembly';
import { foldedBounds } from './foldShape';

/**
 * The slider of the slide square gift box (Pacdora 16302001), as Pacdora's own 3D view shows it (looked at on 25 and
 * 28 December 2026, the second time with its view zoomed right out, 100 cubed): open, both pieces lie flat beside each
 * other as on the sheet, the cross-shaped piece on the left. The scalloped piece stands up first. The cross-shaped
 * piece then folds where it lies, its mouth up; about three quarters of the way it is turned over in the air, crosses to
 * the box and comes down over it as its lid, its top on the petals' tips, so that the box shows under the lid's rim
 * (a lid of 105 over a box of 138 leaves 33).
 */
export const SLIDE_SQUARE_GIFT_SHOW = {
    /** Slider share over which the flat scalloped piece becomes the standing box (Pacdora: standing at 7 %). */
    box: 0.07,
    /**
     * The lid folds where it lies: slider share, and how far its own fold (TRAY_STEPS) is there. Pacdora: side walls
     * square at 0.1, their dust flaps in at 0.17, end walls up at 0.3, the ends' inner walls down at 0.5, one side's at
     * 0.64, then the other's.
     */
    folds: [[0.02, 0], [0.1, 0.15], [0.17, 0.25], [0.3, 0.4], [0.5, 0.75], [0.64, 0.88], [0.69, 1]] as const,
    /** Turned over while it goes up (Pacdora: over and up at 0.75, not yet moved across). */
    turns: [0.69, 0.75] as const,
    /** Crosses to above the box (Pacdora: half way at 0.79, there at 0.84). */
    crosses: [0.75, 0.82] as const,
    /** Comes down over it (Pacdora: a little over half way at 0.88, seated at 0.93). */
    lid: [0.82, 0.92] as const,
    /** How far the lid's rim hovers above the petals' tips when it is off, mm. */
    hover: 10,
};
/** The scalloped piece's own fold as a standing box: walls up, each corner's fan a pleat standing on the corner's diagonal, every petal in its own face's plane (Pacdora's 3D view, 28 December 2026). */
export const SLIDE_SQUARE_GIFT_STANDING = SLIDE_SQUARE_GIFT_STEPS.walls[1];

/** Slider share of the scalloped piece's own fold over which the corner petals' tips turn over, as the walls come upright. */
const TIPS_TURN: [number, number] = [SLIDE_SQUARE_GIFT_STANDING - 0.05, SLIDE_SQUARE_GIFT_STANDING];

/**
 * On a box taller than about 1.84 times its length the corner fans' petals stand above the walls' petals (1.7 mm at
 * 70 x 70 x 140): cut whole on the sheet, they are longer than the box is high. With the lid off they stand whole, as
 * on Pacdora; with the lid on, what stands over is turned over level under it, so that the box keeps its height (ours).
 */
function tipsTurned(panels: Panel[]): Panel[] {
    const by = new Map(panels.map((panel) => [panel.id, panel]));
    const wall = by.get('wall-top'), petals = by.get('wall-top-petal-1');
    if (!wall?.hinge || !petals) return panels;
    const { a, b } = wall.hinge, long = Math.hypot(b.x - a.x, b.y - a.y);
    const high = Math.max(...petals.polygon.map((q) => Math.abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) / long));
    return panels.flatMap((panel): Panel[] => {
        const k = Number(/^fan-\w+-(\d)-petal$/.exec(panel.id)?.[1]), fan = by.get(panel.parentId ?? '');
        if (!k || !fan || !panel.hinge) return [panel];
        const { a: from, b: to } = panel.hinge;
        const far = (q: Pt, p: Pt) => Math.hypot(q.x - p.x, q.y - p.y);
        // The pleat stands on the corner with every other crease upright: of this piece, the one at its odd end.
        const corner = fan.polygon.reduce((best, q) => (Math.min(far(q, from), far(q, to)) > Math.min(far(best, from), far(best, to)) ? q : best));
        const upright = k % 2 ? from : to, reach = far(upright, corner);
        const over = (q: Pt) => ((q.x - corner.x) * (upright.x - corner.x) + (q.y - corner.y) * (upright.y - corner.y)) / reach - high;
        if (Math.max(...panel.polygon.map(over)) < 0.01) return [panel];
        const under: Pt[] = [], tip: Pt[] = [], cuts: Pt[] = [];
        panel.polygon.forEach((q, i) => {
            const next = panel.polygon[(i + 1) % panel.polygon.length], [d, e] = [over(q), over(next)];
            (d > 0 ? tip : under).push(q);
            if (d > 0 === e > 0) return;
            const s = d / (d - e), at = { x: q.x + (next.x - q.x) * s, y: q.y + (next.y - q.y) * s };
            under.push(at); tip.push(at); cuts.push(at);
        });
        return [{ ...panel, polygon: under }, {
            ...panel, id: `${panel.id}-tip`, name: `${panel.name} Tip`, polygon: tip, parentId: panel.id,
            hinge: { a: cuts[0], b: cuts[1] }, foldStage: TIPS_TURN,
        }];
    });
}

const pieces = new WeakMap<DielineResult, Record<string, DielineResult>>();
/** A piece of the sheet, its panels where they are on it (the artwork is the whole sheet's). */
function piece(result: DielineResult, part: 'tray' | 'insert' | 'insert-lidded'): DielineResult {
    let own = pieces.get(result);
    if (!own) pieces.set(result, (own = {}));
    if (own[part]) return own[part];
    const panels = result.panels.filter((panel) => panel.part === part.replace('-lidded', ''));
    return (own[part] = { ...result, panels: part === 'insert-lidded' ? tipsTurned(panels) : panels });
}

/** The scalloped piece's own fold for a slider position. */
export function slideSquareGiftFold(p: number): number {
    return SLIDE_SQUARE_GIFT_STANDING * Math.min(1, Math.max(0, p) / SLIDE_SQUARE_GIFT_SHOW.box);
}

/** The lid's own fold for a slider position. */
export function slideSquareGiftLidFold(p: number): number {
    const steps = SLIDE_SQUARE_GIFT_SHOW.folds, next = steps.findIndex(([at]) => p < at);
    if (next <= 0) return next < 0 ? 1 : 0;
    const [[from, a], [to, b]] = [steps[next - 1], steps[next]];
    return a + (b - a) * (p - from) / (to - from);
}

export function slideSquareGiftAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const show = SLIDE_SQUARE_GIFT_SHOW, none = new Quaternion();
    const share = ([from, to]: readonly [number, number]) => Math.max(0, Math.min(1, (p - from) / (to - from)));
    const smooth = (span: readonly [number, number]) => { const k = share(span); return k * k * (3 - 2 * k); };
    // The lid is the tray turned over: its floor on top, its walls hanging down.
    const over = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
    const lid = piece(result, 'tray'), box = piece(result, p > show.lid[0] ? 'insert-lidded' : 'insert');
    const standing = foldedBounds(box.panels, SLIDE_SQUARE_GIFT_STANDING, none), middle = standing.getCenter(new Vector3());
    const boxAt: [number, number, number] = [-middle.x, board - standing.min.y, -middle.z];
    const tips = boxAt[1] + standing.max.y;
    const stands: AssemblyPiece = { key: 'insert', surface: 'main', result: box, fold: slideSquareGiftFold(p), orientation: none, position: boxAt };
    const place = (fold: number, orientation: Quaternion, position: [number, number, number]): AssemblyPiece[] =>
        [{ key: 'tray', surface: 'main', result: lid, fold, orientation, position }, stands];

    // Folding, it lies where it is on the sheet beside the scalloped piece.
    if (p <= show.turns[0]) return place(slideSquareGiftLidFold(p), none, boxAt);

    const seated = foldedBounds(lid.panels, 1, over), high = seated.max.y - seated.min.y;
    const down = tips + board + 0.3 - high, off = tips + board + 0.3 + show.hover;
    const turn = smooth(show.turns), across = smooth(show.crosses);
    const orientation = turn === 1 ? over : new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI * turn);
    const now = foldedBounds(lid.panels, 1, orientation), centre = now.getCenter(new Vector3());
    const flat = foldedBounds(lid.panels, 1, none), lay = flat.getCenter(new Vector3());
    // Off, its rim is clear of the petals' tips; down, its floor lies on them.
    const rim = turn < 1 ? board + (off - board) * turn : off + (down - off) * smooth(show.lid);
    return place(1, orientation, [
        (lay.x + boxAt[0]) * (1 - across) - centre.x,
        rim - now.min.y,
        (lay.z + boxAt[2]) * (1 - across) - centre.z,
    ]);
}
