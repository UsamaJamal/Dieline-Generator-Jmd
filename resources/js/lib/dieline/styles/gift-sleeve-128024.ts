import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { resolveFlaps } from '../flaps';
import { SAFE_MM } from '../result';
import { giftSleeve128024Drawing, giftSleeve128024Rules, type GiftSleeveDrawing, type GiftSleeveOwn } from './giftSleeve128024Drawing';
import { giftSleeve128024Details, giftSleeve128024Sizes } from './giftSleeve128024Profile';
import { hinge } from './parts';

/**
 * Gift sleeve box, Pacdora dieline 128024 (200.6 × 110.6 × 50.6 mm Manufacture default, 350 g white paperboard).
 *
 * A tray with hollow walls and the sleeve that slides over it along the length, two loose pieces on one sheet. The
 * tray's four walls stand up with the corner gussets (on board over 0.8 mm: corner flaps) between them; the long walls
 * roll over with their hooked ears turned in along the short walls, where the ears of the two hook into each other;
 * the short walls roll over those last, and the lock tabs at their ends go into the slots beside the ears.
 *
 * Unlike 128022 every line is drawn by rule from the size and the board (giftSleeve128024Drawing).
 * See docs/pacdora-reverse-engineering/gift-sleeve-128024.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((q, i) => i === 0 || distance(points[i - 1], q) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}
const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((q, i) => (i ? 'L' : 'M') + fmt(q.x) + ' ' + fmt(q.y)).join(' ');

/** The two pieces, as the 3D view and the editor name them. */
export const GIFT_SLEEVE_128024_PARTS = ['sleeve', 'drawer'] as const;

/**
 * On board over 0.8 mm, as Pacdora's 3D shows it on E- and N-flute (200.6 x 110.6 x 50.6, 200 x 200 x 200, 61 x 41 x 21): both long walls
 * come up as one and roll over on the way, then the ears and the corner flaps turn in as one, and the short walls come up and roll in last.
 * The page turns them all at once, its hooks through each other; ours lets the front ears go 2 % of the slider ahead, so that they pass, and the corner flaps close behind them.
 */
const FLAP_STAGES = { tab: [0, 0.1], long: [0, 0.28], front: [0.33, 0.41], back: [0.36, 0.44], flap: [0.38, 0.47], short: [0.47, 0.68], ends: [0.68, 1] } as Record<'tab' | 'long' | 'front' | 'back' | 'flap' | 'short' | 'ends', [number, number]>;
/**
 * Rolling a wall over: `rim` and `inner` turn. A long inner wall turns down on the standing rim first, then the rim lies
 * down with it: on a box as high as it is wide that wall is as long as the floor is wide, and turned with the rim it
 * would go through the wall opposite. A short one has the ears under it: there both turn together until the inner wall
 * hangs straight down, then the rim finishes its turn.
 */
const LONG_ROLL = { rim: [{ at: 0.5, angle: 0 }, { at: 1, angle: 90 }], inner: (most: number) => [{ at: 0.5, angle: most }, { at: 1, angle: 90 }] };
const SHORT_ROLL = { rim: [{ at: 0.6, angle: 70 }, { at: 1, angle: 90 }], inner: [{ at: 0.6, angle: 110 }, { at: 1, angle: 90 }] };
const LOCK_BEND = [{ at: 0.3, angle: -90 }, { at: 0.96, angle: -90 }, { at: 1, angle: 0 }];

/**
 * On paper, read on the page at twelve places of its slider on 200 g art, nine on 350 g kraft and ten on 350 g white (200.6 x 110.6 x 50.6,
 * 31 December 2026), as shares of the tray's own folding, which takes three quarters of the slider (GIFT_SLEEVE_128024_STEPS in assembly.ts):
 * all four walls come up together; the four ears turn in as one while they stand up; both long walls roll over; the short walls' inner walls,
 * which have lain flat outward at the rim's height all the while, go up, over and down into the box.
 */
const PAPER_STAGES = { walls: [0, 0.16], gusset: [0.12, 0.32], ear: [0.08, 0.33], tab: [0.08, 0.33], long: [0.34, 0.52], ends: [0.52, 1] } as Record<'walls' | 'gusset' | 'ear' | 'tab' | 'long' | 'ends', [number, number]>;
/** Of a short wall's roll, the share in which it goes over; in the rest its inner wall goes down. */
const OVER = 0.6;
const smooth = ([a, b]: [number, number], p: number) => { const u = Math.max(0, Math.min(1, (p - a) / (b - a))); return u * u * (3 - 2 * u); };
/** A fold whose angle is any function of the tray's folding, 0 to 1. */
const timed = (angle: (p: number) => number): Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase'> => ({
    foldStage: [0, 1], foldCurveEase: 'linear', foldCurve: Array.from({ length: 100 }, (_, i) => ({ at: smooth([0, 1], (i + 1) / 100), angle: angle((i + 1) / 100) })),
});

/** The two short walls roll in together; on a short box they would meet, so there one goes after the other. */
const endStage = ([a, b]: [number, number], apart: number, reach: number, first: boolean): [number, number] => {
    return 2 * reach < apart ? [a, b] : first ? [a, (a + b) / 2] : [(a + b) / 2, b];
};

/**
 * How far a long inner wall turns down on its rim. The land beside the lock's slot stands `slotDepth` behind the ear's crease: on a low box
 * it lies so near the rim that at 160 degrees it would come out through it.
 */
function longTurn(d: GiftSleeveDrawing): number {
    const crease = d.hinges['ear-front-left'], rim = d.hinges['inner-front'];
    const behind = d.faces['ear-front-left'].filter((q) => q.x > crease[0] + 0.01);
    const down = Math.min(...behind.map((q) => Math.abs(q.y - rim[1])));
    return behind.length ? Math.min(160, 180 - (Math.atan2(d.board.slotDepth, down) * 180) / Math.PI) : 160;
}

function panelsOf(d: GiftSleeveDrawing, L: number, H: number): Panel[] {
    const panels: Panel[] = [], { t, rim, thick } = d.board, turn = longTurn(d);
    const add = (id: string, name: string, part: 'drawer' | 'sleeve', fold: Partial<Panel> = {}) => {
        const score = d.hinges[id];
        panels.push({
            id, name, polygon: ring(d.faces[id]), foldAngle: 0, side: 'outside', part,
            ...(score && fold.parentId ? { hinge: hinge(pt(score[0], score[1]), pt(score[2], score[3])) } : {}), ...fold,
        });
    };

    add('base', 'Tray Base', 'drawer');
    for (const [name, Side] of [['back', 'Back'], ['front', 'Front']] as const) {
        const Name = `Tray ${Side}`, foldStage = thick ? FLAP_STAGES.long : PAPER_STAGES.long, earStage = thick ? FLAP_STAGES[name] : PAPER_STAGES.ear;
        // A corner flap turns in before the short wall comes up outside it; a gusset goes up between the two walls.
        add(`wall-${name}`, `${Name} Wall`, 'drawer', { parentId: 'base', foldAngle: 90, foldStage: thick ? FLAP_STAGES.long : PAPER_STAGES.walls });
        add(`rim-${name}`, `${Name} Rim`, 'drawer', { parentId: `wall-${name}`, foldAngle: 90, foldStage, foldCurve: LONG_ROLL.rim });
        add(`inner-${name}`, `${Name} Inner Wall`, 'drawer', { parentId: `rim-${name}`, foldAngle: 90, foldStage, foldCurve: LONG_ROLL.inner(turn) });
        // Down the inside of the wall, the flap lies on the floor: it is turned the other way before its wall rolls over.
        add(`tab-${name}`, `${Name} Fold-in Flap`, 'drawer', { parentId: `inner-${name}`, foldAngle: -90, foldStage: thick ? FLAP_STAGES.tab : PAPER_STAGES.tab });
        for (const [where, End] of [['left', 'Left'], ['right', 'Right']] as const) {
            // On along the short wall, in its hollow.
            add(`ear-${name}-${where}`, `${Name} ${End} Hook Flap`, 'drawer', { parentId: `inner-${name}`, foldAngle: -90, foldStage: earStage });
            if (thick) {
                add(`gusset-${name}-${where}`, `${Name} ${End} Corner Flap`, 'drawer', { parentId: `wall-${name}`, foldAngle: 90, foldStage: FLAP_STAGES.flap });
                continue;
            }
            // The corner square folds on its diagonal: the long wall's half right back on that wall, the short wall's half over it.
            add(`gusset-${name}-${where}`, `${Name} ${End} Gusset`, 'drawer', { parentId: `wall-${name}`, foldAngle: 180, foldFollow: 'gusset', foldStage: PAPER_STAGES.gusset });
            add(`gusset-${where}-${name}`, `Tray ${End} ${Side} Gusset`, 'drawer', { parentId: `wall-${where}`, foldAngle: 90, foldFollow: 'gusset', foldStage: PAPER_STAGES.gusset });
        }
    }
    for (const [name, Side] of [['left', 'Left'], ['right', 'Right']] as const) {
        const foldStage = endStage(thick ? FLAP_STAGES.ends : PAPER_STAGES.ends, L, rim + H - t, name === 'left'), down: [number, number] = [foldStage[0] + OVER * (foldStage[1] - foldStage[0]), foldStage[1]];
        // On paper the tabs give way before their wall goes down, and spring once it is down.
        const spring = down[1] - 0.04 * (down[1] - down[0]), give = down[0] - 0.4 * (down[0] - foldStage[0]);
        add(`wall-${name}`, `Tray ${Side} Wall`, 'drawer', { parentId: 'base', foldAngle: 90, foldStage: thick ? FLAP_STAGES.short : PAPER_STAGES.walls });
        add(`rim-${name}`, `Tray ${Side} Rim`, 'drawer', { parentId: `wall-${name}`, foldAngle: 90, ...(thick ? { foldStage, foldCurve: SHORT_ROLL.rim } : timed((p) => 180 * smooth([foldStage[0], down[0]], p) - 90 * smooth(PAPER_STAGES.walls, p))) });
        add(`inner-${name}`, `Tray ${Side} Inner Wall`, 'drawer', { parentId: `rim-${name}`, foldAngle: 90, ...(thick ? { foldStage, foldCurve: SHORT_ROLL.inner } : { foldStage: [down[0], spring] }) });
        // The lock tabs give way while they pass the long walls' rims, and spring into the slots at the end.
        for (const [end, End] of [['back', 'Back'], ['front', 'Front']] as const) {
            add(`lock-${name}-${end}`, `Tray ${Side} ${End} Lock Tab`, 'drawer', { parentId: `inner-${name}`, faceOf: `inner-${name}`, hingeKind: 'bend', foldAngle: 0, ...(thick ? { foldStage, foldCurve: LOCK_BEND } : timed((p) => 90 * (smooth([spring, down[1]], p) - smooth([give, down[0]], p)))) });
        }
    }

    add('sleeve-bottom', 'Sleeve Bottom', 'sleeve');
    // Each face hangs on the one below it on the sheet, on the crease between them.
    add('sleeve-front', 'Sleeve Front', 'sleeve', { parentId: 'sleeve-bottom', foldAngle: 90, foldStage: [0, 0.4] });
    add('sleeve-top', 'Sleeve Top', 'sleeve', { parentId: 'sleeve-front', foldAngle: 90, foldStage: [0.4, 0.75] });
    add('sleeve-back', 'Sleeve Back', 'sleeve', { parentId: 'sleeve-top', foldAngle: 90, foldStage: [0.7, 1] });
    add('sleeve-glue', 'Sleeve Glue Flap', 'sleeve', { parentId: 'sleeve-bottom', foldAngle: 90, foldStage: [0, 0.4], side: 'inside' });
    return panels;
}

/** The drawing of this box with the sizes its customer has set in the Details panel. */
export function giftSleeve128024Sheet(params: BoxParams): { drawing: GiftSleeveDrawing; bleed: number } {
    const { L, W, H, board, rules } = giftSleeve128024Details(params);
    const set = (Object.entries(params.flapSizes ?? {}) as [FlapKey, unknown][]).filter(([, v]) => v !== undefined && v !== null && Number.isFinite(Number(v)));
    if (!set.some(([key]) => (key as string) !== 'standard')) return { drawing: giftSleeve128024Drawing(L, W, H, board, rules), bleed: board.bleedMm };
    // A size the customer has set replaces the rule's, and the sizes that must fit it follow.
    const f = resolveFlaps(params);
    const own: GiftSleeveOwn = { sleeveLength: f.outerLength, sleeveWidth: f.outerWidth, sleeveHeight: f.outerHeight, glueAngle: f.glueAngle, foldOffset: f.foldOffset };
    const mine = {
        ...giftSleeve128024Rules(L, W, H, { ...board, rim: f.shoulder }), arm: f.wing, tip: f.hookRadius, hook: f.hookHeight, footRadius: f.hookTopRadius, slot: f.hookLength, hookRadius: f.slotRadius,
        lock: f.lock, lockDepth: f.lockNotch, lockRadius: f.lockRadius, glue: f.glue, ...(board.thick ? { dust: f.dust } : {}),
    };
    return { drawing: giftSleeve128024Drawing(L, W, H, { ...board, rim: f.shoulder, tab: f.tab, slotDepth: f.slotDepth, ...(board.thick ? { cornerGap: f.dustNX, cornerRadius: f.dustR } : {}) }, mine, own), bleed: f.bleed };
}

export function generateGiftSleeve128024(params: BoxParams): DielineResult {
    const { L, H } = giftSleeve128024Details(params), { drawing: d, bleed } = giftSleeve128024Sheet(params);
    const edge = bleed > 0 ? d.printEdge(bleed) : { drawer: [], sleeve: [] };
    /** One piece's lines alone, from its own top left corner: what its own print file is drawn from. */
    const piece = (part: 'drawer' | 'sleeve') => {
        const outline = d.outline[part];
        const dx = -Math.min(...outline.map((q) => q.x)), dy = -Math.min(...outline.map((q) => q.y));
        const move = (points: Pt[]) => points.map((q) => pt(q.x + dx, q.y + dy));
        return {
            cutPath: [polygonsToPath([move(outline)]), ...(part === 'drawer' ? d.inside.map((line) => openPath(move(line))) : [])].join(' '),
            creasePaths: d.scores.filter((s) => s.part === part).map(({ line: [x, y, u, v] }) => openPath(move([pt(x, y), pt(u, v)]))),
            bleedPath: edge[part].length ? polygonsToPath(edge[part].map(move)) : '',
        };
    };
    return {
        panels: panelsOf(d, L, H),
        cutPath: [polygonsToPath([d.outline.drawer, d.outline.sleeve]), ...d.inside.map(openPath)].join(' '),
        creasePaths: d.scores.map(({ line: [x, y, u, v] }) => openPath([pt(x, y), pt(u, v)])),
        safePath: polygonsToPath(offset(d.rough, -SAFE_MM)),
        bleed, bleedPath: polygonsToPath([...edge.drawer, ...edge.sleeve]), dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
        parts: [...GIFT_SLEEVE_128024_PARTS],
        partPaths: { drawer: piece('drawer'), sleeve: piece('sleeve') },
        combinedSheet: true,
        sizes: giftSleeve128024Sizes(params, params.flapSizes ? resolveFlaps(params) : undefined),
    };
}
