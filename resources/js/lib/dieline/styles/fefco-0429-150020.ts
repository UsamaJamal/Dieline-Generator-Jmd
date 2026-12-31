import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { fefco0429Board, fefco0429Inside } from '../fefco0429Board';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 150020 — FEFCO 0429 tray box with self-locking end walls and a hinged lid with side flaps.
 *
 * Every rule here was fitted to Pacdora's own DXF exports of 30 December 2026 (Manufacture dimensions), each
 * direction and the board varied alone and then together; docs/pacdora-reverse-engineering/fefco-0429-150020.md
 * lists them and what is still unread. The sizes a customer can change come from the flap spec (flapSpecs.ts),
 * whose defaults are Pacdora's Details values.
 */
export const FEFCO_0429_150020_REFERENCE = {
    id: 150020,
    size: [313, 202, 62] as const,
    thickness: 1.5,
    designArea: { width: 585.5, height: 574 },
    bleed: 5,
} as const;

const DEG = Math.PI / 180;
/** A polygon's corner `b` rounded with radius `r`, coming from `a` and going to `c`. */
function round(a: Pt, b: Pt, c: Pt, r: number): Pt[] {
    if (r <= 0.01) return [b];
    const u = Math.atan2(a.y - b.y, a.x - b.x), v = Math.atan2(c.y - b.y, c.x - b.x);
    const open = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u)));
    const leg = r / Math.tan(open / 2), far = r / Math.sin(open / 2);
    const mid = Math.atan2(Math.sin(u) + Math.sin(v), Math.cos(u) + Math.cos(v));
    const centre = pt(b.x + far * Math.cos(mid), b.y + far * Math.sin(mid));
    const from = Math.atan2(b.y + leg * Math.sin(u) - centre.y, b.x + leg * Math.cos(u) - centre.x);
    const to = Math.atan2(b.y + leg * Math.sin(v) - centre.y, b.x + leg * Math.cos(v) - centre.x);
    const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return arcPoints(centre, r, from, from + turn, 24);
}

/** Where the line from `p` touches the round of the corner flap's gap, on the flap's side (`way` -1 left, 1 right). */
function touch(p: Pt, c: Pt, r: number, way: 1 | -1): number {
    const far = Math.hypot(p.x - c.x, p.y - c.y);
    if (far <= r) return way < 0 ? -Math.PI : 0;
    return Math.atan2(p.y - c.y, p.x - c.x) - way * -Math.acos(r / far);
}

export function generateFefco0429_150020(entered: BoxParams): DielineResult {
    // Pacdora lowers a height over the length to the length; so does the size form (`pacdoraFormSize`).
    const params = entered.depth > entered.length ? { ...entered, depth: entered.length } : entered;
    const raw = dims(params);
    // Every size the editor takes is drawn as it is entered, as on Pacdora; this only keeps a drawing from collapsing.
    const L = Math.max(10, raw.L), W = Math.max(10, raw.W), D = Math.max(10, raw.D);
    const board = clamp(raw.t, 0.1, 12), less = fefco0429Inside(board);
    const f = resolveFlaps(params), b = fefco0429Board(board, L, W, D);
    // Pacdora draws a thick board thinner on a small box.
    const t = b.t;

    const x0 = D - b.wall, x1 = x0 + W, x2 = x1 + D, x3 = x2 + W - t;
    const inner = f.mailerInner, body = Math.min(f.mailerInnerBody, inner), rim = b.slot;
    // On a thin board the inner wall's own height starts at the end wall's crease: the rim is part of it.
    const y0 = inner + (b.thin ? 0 : rim) + D, y1 = y0 + L;
    const mid = (y0 + y1) / 2;
    const flip = (p: Pt) => pt(p.x, 2 * mid - p.y);
    const cx = (x0 + x1) / 2;

    const count = Math.max(1, Math.round(f.mailerLockCount));
    const length = f.mailerSlotLength, tabWidth = Math.min(f.tab, length);
    const centres = Array.from({ length: count }, (_, i) => cx + (i - (count - 1) / 2) * f.mailerSlotPitch);
    // The Details field is the radius of the slot's ends.
    const slotDepth = 2 * f.mailerSlotWidth;

    const [nx, r] = [f.mailerCornerSetback, Math.min(f.mailerCornerRadius, f.mailerCornerSetback / 2)];
    const leftY = y0 + b.hinge, rightY = y0 + b.back, lidY = y0 + b.slot;
    const leftC = pt(x0 - r, leftY - r), rightC = pt(x1 + r, rightY - r);
    const leftFoot = pt(x0 - nx, leftY - nx), rightFoot = pt(x1 + nx, rightY - nx);
    const leftTouch = touch(leftFoot, leftC, r, -1), rightTouch = touch(rightFoot, rightC, r, 1);
    const root = Math.min(f.relief, Math.max(0, lidY - rightY));

    const panels: Panel[] = [];
    const add = (top: Panel, name: [string, string]) => {
        const bottom = (p: Pt[]) => p.map(flip);
        panels.push(
            { ...top, id: `${top.id}-top`, name: `${top.name} ${name[0]}` },
            {
                ...top, id: `${top.id}-bottom`, name: `${top.name} ${name[1]}`, polygon: bottom(top.polygon),
                parentId: top.parentId && ['end', 'rim'].includes(top.parentId) ? `${top.parentId}-bottom` : top.parentId,
                ...(top.hinge ? { hinge: hinge(flip(top.hinge.a), flip(top.hinge.b)) } : {}),
                ...(top.hingeGaps ? { hingeGaps: top.hingeGaps.map((s) => ({ a: flip(s.a), b: flip(s.b) })) } : {}),
                ...(top.slits ? { slits: top.slits.map((s) => ({ a: flip(s.a), b: flip(s.b) })) } : {}),
            },
        );
        const first = panels[panels.length - 2];
        if (first.parentId && ['end', 'rim'].includes(first.parentId)) first.parentId = `${first.parentId}-top`;
    };
    const both = (top: Pt[]) => [...top, ...[...top].reverse().map(flip)];

    // A slot touches the base's end crease, which stops for it.
    const hole = (c: number): Pt[] => {
        const q = Math.min(slotDepth, length) / 2, [a, z] = [c - length / 2 + q, c + length / 2 - q];
        return [
            ...arcPoints(pt(z, y0 + q), q, -Math.PI / 2, 0, 12),
            ...arcPoints(pt(z, y0 + slotDepth - q), q, 0, Math.PI / 2, 12),
            ...arcPoints(pt(a, y0 + slotDepth - q), q, Math.PI / 2, Math.PI, 12),
            ...arcPoints(pt(a, y0 + q), q, Math.PI, 1.5 * Math.PI, 12),
        ];
    };
    const holes = b.thin ? [] : centres.flatMap((c) => [hole(c), hole(c).map(flip)]);
    panels.push(
        { id: 'base', name: 'Base', polygon: rect(x0, y0, W, L), foldAngle: 0, side: 'outside', ...(holes.length ? { holes } : {}) },
        {
            id: 'left', name: 'Front wall',
            polygon: both([pt(0, leftY), ...arcPoints(leftC, r, Math.PI / 2, 0, 12)]),
            hinge: hinge(pt(x0, leftY - r), flip(pt(x0, leftY - r))),
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.22], side: 'outside',
        },
        {
            id: 'right', name: 'Back wall (lid hinge)',
            polygon: both([
                pt(x2, lidY), ...arcPoints(pt(x2, lidY - root), root, Math.PI / 2, Math.PI, 12).slice(1),
                pt(x2 - f.relief, rightY),
                ...arcPoints(rightC, r, Math.PI / 2, Math.PI, 12),
            ]),
            hinge: hinge(pt(x1, rightY - r), flip(pt(x1, rightY - r))),
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.22], side: 'outside',
        },
    );

    const corner = { foldAngle: 90, foldStage: [0.2, 0.32] as [number, number], side: 'inside' as const, stackLayer: 1 };
    add({
        id: 'corner-left', name: 'Corner flap front',
        polygon: [
            pt(0, leftY), pt(0, leftY - f.mailerCorner), pt(x0 - nx, leftY - f.mailerCorner), leftFoot,
            ...arcPoints(leftC, r, leftTouch < 0 ? leftTouch + 2 * Math.PI : leftTouch, Math.PI / 2, 12),
        ],
        hinge: hinge(pt(0, leftY), pt(x0 - r, leftY)), parentId: 'left', ...corner,
    }, ['top', 'bottom']);
    const outer = x2 - root;
    add({
        id: 'corner-right', name: 'Corner flap back',
        polygon: [
            pt(outer, rightY), pt(outer, rightY - f.mailerCorner), pt(x1 + nx, rightY - f.mailerCorner), rightFoot,
            ...arcPoints(rightC, r, rightTouch, Math.PI / 2, 12),
        ],
        hinge: hinge(pt(x1 + r, rightY), pt(outer, rightY)), parentId: 'right', ...corner,
    }, ['top', 'bottom']);

    // Doubled end walls: outer wall, the rim over its top, inner wall with the lock tabs.
    const endY = y0 - D, rimY = endY - rim, tab = inner - body, sx = f.mailerInnerSetback;
    const gaps = b.thin ? centres.map((c) => ({ a: pt(c - length / 2, y0), b: pt(c + length / 2, y0) })) : [];
    // On a thin board the tab's own outline is cut into the base, and on up into the end wall.
    const slits = b.thin ? centres.flatMap((c) => {
        const run = (length - tabWidth) / 2 + b.slant, up = b.cutUp;
        const [w, foot] = [length / 2 - run, y0 + rim];
        const [top, wide] = [y0 - up, length / 2 + (run * up) / rim];
        return [
            { a: pt(c - wide, top), b: pt(c - w, foot) }, { a: pt(c - w, foot), b: pt(c + w, foot) }, { a: pt(c + w, foot), b: pt(c + wide, top) },
        ];
    }) : [];
    add({
        id: 'end', name: 'End wall', polygon: rect(x0, endY, W, D),
        hinge: hinge(pt(x0, y0), pt(x1, y0)), ...(b.thin ? { hingeGaps: gaps, slits } : {}),
        parentId: 'base', foldAngle: 90, foldStage: [0.32, 0.46], side: 'outside',
    }, ['top', 'bottom']);
    const edge = (b.thin ? endY : rimY) - body;
    const wall = [pt(x0 + sx, rimY), pt(x0 + sx, edge), ...centres.flatMap((c) => {
        const tip = tabWidth / 2 - b.slant;
        return tab > 0.01 ? [pt(c - length / 2, edge), pt(c - tip, edge - tab), pt(c + tip, edge - tab), pt(c + length / 2, edge)] : [];
    }), pt(x1 - sx, edge), pt(x1 - sx, rimY)];
    if (b.thin) {
        add({
            id: 'inner', name: 'Inner end wall (lock tabs)', polygon: [pt(x0, endY), ...wall, pt(x1, endY)],
            hinge: hinge(pt(x0, endY), pt(x1, endY)),
            parentId: 'end', foldAngle: 180, foldStage: [0.46, 0.68], side: 'outside', stackLayer: 2,
        }, ['top', 'bottom']);
    } else {
        add({
            id: 'rim', name: 'End rim', polygon: [pt(x0, endY), pt(x1, endY), pt(x1 - sx, rimY), pt(x0 + sx, rimY)],
            hinge: hinge(pt(x0, endY), pt(x1, endY)),
            parentId: 'end', foldAngle: 90, foldStage: [0.46, 0.56], side: 'outside',
        }, ['top', 'bottom']);
        add({
            id: 'inner', name: 'Inner end wall (lock tabs)', polygon: wall,
            hinge: hinge(pt(x0 + sx, rimY), pt(x1 - sx, rimY)),
            parentId: 'rim', foldAngle: 90, foldStage: [0.56, 0.68], side: 'outside', stackLayer: 2,
        }, ['top', 'bottom']);
    }

    const lidEnd = flip(pt(0, lidY)).y;
    panels.push({
        id: 'lid', name: 'Lid', polygon: rect(x2, lidY, x3 - x2, lidEnd - lidY),
        hinge: hinge(pt(x2, lidY), pt(x2, lidEnd)),
        parentId: 'right', foldAngle: 90, foldStage: [0.8, 0.96], side: 'outside',
    });

    // Lid side flaps: they leave the crease in a round and lean in at MT on both sides.
    const slope = Math.tan(f.mailerLidAngle * DEG), earTop = lidY - f.mailerLidSide, right = x3 - f.mailerLidRelief;
    const foot = pt(x2 + f.innerRelief * Math.cos(f.mailerLidAngle * DEG), lidY - f.innerRelief * (1 - Math.sin(f.mailerLidAngle * DEG)));
    const [ul, ur] = [pt(foot.x + (foot.y - earTop) * slope, earTop), pt(right - f.mailerLidSide * slope, earTop)];
    add({
        id: 'lid-ear', name: 'Lid side flap',
        polygon: [
            ...arcPoints(pt(x2, lidY - f.innerRelief), f.innerRelief, Math.PI / 2, f.mailerLidAngle * DEG, 12),
            ...round(foot, ul, ur, f.mailerLidRadius), ...round(ul, ur, pt(right, lidY), f.mailerLidRadius), pt(right, lidY),
        ],
        hinge: hinge(pt(x2, lidY), pt(right, lidY)),
        parentId: 'lid', foldAngle: 90, foldStage: [0.7, 0.84], side: 'inside', stackLayer: 1,
    }, ['top', 'bottom']);

    const front = x3 + f.mailerFront, corner1 = pt(front, lidY + f.mailerFront * Math.tan(f.tuckAngle * DEG));
    panels.push({
        id: 'lid-tuck', name: 'Lid front flap',
        polygon: both([pt(x3, lidY), ...round(pt(x3, lidY), corner1, flip(corner1), f.mailerFrontRadius)]),
        hinge: hinge(pt(x3, lidY), pt(x3, lidEnd)),
        parentId: 'lid', foldAngle: 90, foldStage: [0.88, 1], foldFollow: 'tuck', side: 'inside', stackLayer: 1,
    });

    const result = buildDielineResult(panels, {
        bleed: f.bleed,
        sizes: {
            // As Pacdora's project/knife gives them; what a board adds is the board's own, even where it is drawn thinner.
            inner: { length: L - 2 * rim - 2 * t - less, width: W - less, depth: D - less },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 2 * board - less, width: W + 2 * board - less, depth: D + 2 * board - less },
            foldOffset: rim,
        },
    });
    return { ...result, dxfBleed: f.bleed > 0 };
}
