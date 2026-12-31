import type { Pt } from '../../../types/design';
import { arcPoints as arc, pt, type Segment } from '../geometry';

/**
 * Pacdora 156410 "Flip Top Boxes Interlocking Buckles".
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 111 sizes
 * and boards, a board sweep of 0.1 mm steps from 0.2 to 3 mm at 150 x 132 x 82 and sweeps of each direction
 * (fixtures/dielines/knife-156410.json). What a board adds depends on the board alone. Pacdora offers no Details here.
 */
const near = (v: number) => Math.round(v + 1e-6);

/** `asked`: the board asked for, where Pacdora draws a thinner one. Its step stays, and so does what it takes from the hooks and the strip. */
export function buckleLockBoard(t: number, asked = t) {
    const step = asked < 1 - 1e-6 ? Math.floor(asked / 0.075 - 1e-6) / 20 : Math.floor(asked / 0.75 + 1e-6) / 2;
    return {
        /** What a panel stands in beside its neighbour: the board to the nearest half millimetre. */
        a: near(2 * t) / 2,
        step,
        over: asked - step,
        /** The spine between a side wall and its buckle wing, and the front's top strip. */
        spine: t < 1.1 - 1e-6 ? 5 : Math.max(10, 3 * t),
        /** Round where the lid leaves the back wall. */
        nick: Math.min(t, 1),
        /** The lock tab's side cuts run this far past its fold; the slot is that and the board high. */
        slit: t <= 0.5 + 1e-6 ? t : step,
    };
}

export type BuckleLockFlaps = {
    wing: number; cornerFlap: number; lidDepth: number; lidFlap: number; tuck: number;
    lidTabWidth: number; slotLength: number; slotHeight: number; innerWall: number; foldOffset: number;
};

export function buckleLockFlaps(L: number, W: number, D: number, t: number, asked = t): BuckleLockFlaps {
    const b = buckleLockBoard(t, asked), inset = b.spine - b.a;
    const tab = Math.min(50, near(L / 3));
    const slotHeight = Math.min(5, t + b.slit); // 5 at 3 and at 4 mm
    return {
        wing: D - t,
        cornerFlap: W / 2 + near(W / 5) + b.step,
        lidDepth: W - inset,
        // No less than 15 mm from the board that has the wide spine (read at W 50 from 0.5 to 3 mm).
        lidFlap: Math.min(Math.max(b.spine > 5 ? 15 : 0, near(W / 4)), Math.floor(2 * (D - t) + 1e-6) / 2),
        // On a low box in a thick board (D 25 at 2 mm, 30 to 40 at 3, 40 at 4) the tab stays longer than a third of the height.
        tuck: inset + Math.min(25, Math.max(near(D / 3), Math.min(15, near(4.5 * t))), near(tab / 2)) - b.a,
        lidTabWidth: tab,
        // The straight part of a slot wider than the tab by its two shoulders, a millimetre less for a narrow tab.
        slotLength: tab + 2 * shoulder(tab) - (tab > 30 ? 0 : 1) - slotHeight,
        slotHeight,
        innerWall: D - 2 * t - tongue(D - 2 * t),
        foldOffset: b.spine,
    };
}

/** What the lock tab widens by just past its fold, and the front's inner end tab. */
const shoulder = (tab: number) => Math.min(2, Math.ceil(tab / 5 - 1e-6) / 4);
const tongue = (height: number) => Math.max(5, near(height / 4));

/** Straight pieces of a round: never more than 0.01 mm off it. */
const pieces = (r: number, turn: number) => Math.max(2, Math.ceil(Math.abs(turn) / (2 * Math.acos(Math.max(0, 1 - 0.01 / Math.max(r, 0.01))))));
const round = (centre: Pt, r: number, from: number, to: number) => (r < 1e-6 ? [centre] : arc(centre, r, from, to, pieces(r, to - from)));
const DEG = Math.PI / 180, UP = -Math.PI / 2, LEFT = -Math.PI, DOWN = Math.PI / 2;

/** Pacdora's sheet from its top left corner: the outline, the lock slot, the cuts beside the lock tab, creases and faces. */
export function buckleLockSheet(L: number, W: number, D: number, t: number, f: BuckleLockFlaps, asked = t) {
    const { a, over: past, nick, slit } = buckleLockBoard(t, asked);
    const S = f.foldOffset, inset = Math.max(0, S - a);
    // On a box wide for its height the corner flaps reach past the buckle wings; the sheet starts at whichever is further out.
    const x0 = Math.max(0, f.cornerFlap - (f.wing + S + D + inset));
    const xs = x0 + f.wing, xb = xs + S, base = xb + D, cx = base + L / 2, xf = base + inset;
    const lidEnd = D + f.lidDepth, top = lidEnd + inset, y0 = lidEnd + f.tuck;
    const at = (x: number, y: number) => pt(x, y0 + y);
    const over = (p: Pt) => pt(2 * cx - p.x, p.y);
    const both = (left: Pt[]) => [...left, ...left.map(over).reverse()];

    // A corner flap from the wall's edge out, `long` its wide edge and `short` the edge the hook stands back from.
    const reach = f.cornerFlap, foot = Math.min(near(W / 5), reach / 2), hookX = reach - foot;
    const cornerFlap = (short: number, long: number, hook: number, drop: number) => {
        const height = long - short;
        const r = Math.min(near(hookX / 10), near(0.3 * (D - 3 * a)), height / 2), q = Math.max(0.5, Math.min(near(foot / 5), near(drop / 4), foot / 2));
        const edge = near(0.75 * hookX), c = at(xf - hookX + t, hook - t), end = at(xf - edge, short);
        const away = Math.hypot(end.x - c.x, end.y - c.y);
        const touch = Math.atan2(end.y - c.y, end.x - c.x) + Math.acos(Math.min(1, t / away));
        return [
            at(xf, long),
            ...round(at(xf - reach + r, long - r), r, DOWN, Math.PI),
            ...round(at(xf - reach + q, hook - drop + q), q, LEFT, UP),
            ...round(at(xf - hookX - q, hook - drop + q), q, UP, 0),
            ...round(c, t, Math.PI, touch), end, at(xf, short),
        ];
    };
    const hookBack = D / 2 + past - 2 * a, drop = Math.max(5, near(hookBack / 2));
    const backFlap = cornerFlap(2 * a - D, -a, 2 * a - D + hookBack, drop);
    const wallEnd = W + D - t;
    const frontFlap = cornerFlap(W + a, wallEnd, W + D / 2 + past, drop);

    // Lid: a round at the back wall, a side flap leaning 20 degrees, the lock tab at the end.
    const xl = xf + 2 * a, shy = at(xl - nick, -D - nick);
    const nickEdge = round(shy, nick, DOWN, 0), nickTurn = round(shy, nick, 0, -70 * DEG);
    const lr = Math.min(15, near(W / 10), f.lidFlap), sin = Math.sin(20 * DEG), cos = Math.cos(20 * DEG), tan = sin / cos;
    const lean = (f.lidFlap - lr * (1 - sin)) * tan, far = xl - f.lidFlap;
    const foldY = -D - nick;
    // Its near edge runs on the round of the back wall, its far edge from the lid's own end.
    const start = nickTurn[nickTurn.length - 1];
    const nearY = start.y - y0 - (start.x - (far + lr * (1 - sin))) * tan;
    const lidFlap = [
        ...round(at(far + lr, nearY - lr * cos), lr, DOWN + 20 * DEG, Math.PI),
        ...round(at(far + lr, -lidEnd + lean + lr * cos), lr, LEFT, UP - 20 * DEG),
        at(xl, -lidEnd),
    ];
    const half = f.lidTabWidth / 2, wide = half + shoulder(f.lidTabWidth), lip = Math.min(5, 1.5 * Math.max(1, t));
    const height = f.tuck - inset, slope = Math.max(0.5, height - lip);
    // The tab narrows to its end (4.5 mm a side from 41 mm wide), the corners rounded.
    const taper = wide - half + Math.min(2.5, Math.ceil(f.lidTabWidth / 10 - 1e-6) / 2);
    const angle = Math.atan2(taper, slope), bend = Math.tan((Math.PI / 2 - angle) / 2);
    const tip = Math.max(0, Math.min(8, near((height + a) / 3), slope / Math.cos(angle) / bend, (wide - taper) / bend)), set = tip * bend;
    const tabLeft = [
        at(cx - half, -top), at(cx - wide, -top - lip),
        ...round(at(cx - wide + taper + set, -top - height + tip), tip, LEFT + angle, UP),
    ];

    // Buckle wing and the front's inner panel.
    const notch = tongue(D - 2 * t) + 1, wingY = W - S - a;
    const wing = [at(xs, W), at(xs - a, W - a), at(x0 + notch, W - a), at(x0 + notch, wingY), at(x0, wingY), at(x0, a), at(xs - a, a), at(xs, 0)];
    const xi = xf + t + past, stripEnd = wallEnd + S, innerEnd = stripEnd + f.innerWall, sheetEnd = innerEnd + tongue(D - 2 * t);

    const spineTop = round(at(xs, S), S, UP, 0), spineBottom = round(at(xs, W - S), S, 0, DOWN);
    const ellipse = (y: number, sign: number) => {
        const n = pieces(S, Math.PI / 2);
        return Array.from({ length: n + 1 }, (_, i) => {
            const u = (i / n) * (Math.PI / 2);
            return at(base + inset * (1 - Math.cos(u)), y - sign * S * Math.sin(u));
        });
    };
    const baseTop = ellipse(S, 1), baseBottom = ellipse(W - S, -1);
    const shoulderBack = round(at(xf + a, a - D), a, LEFT, UP);

    // Outline: the left half from the lock tab's tip down to the front's inner end, and the same turned over.
    const half1 = [
        ...tabLeft.slice().reverse(), at(xl, -top), ...lidFlap.slice().reverse(), ...nickTurn.slice().reverse(), ...nickEdge.slice().reverse(),
        ...shoulderBack.slice().reverse(), ...backFlap.slice().reverse(), at(xf, 0), ...baseTop.slice().reverse(), ...spineTop.slice().reverse(),
        ...wing.slice().reverse(), ...spineBottom.slice().reverse(), ...baseBottom, at(xf, W), ...frontFlap.slice().reverse(),
        at(xi, wallEnd), at(xi, innerEnd), at(xi - a, innerEnd), at(xi - a, sheetEnd),
    ];
    const outline = both(half1);

    const sr = f.slotHeight / 2, sl = f.slotLength / 2;
    const slot = [...round(at(cx + sl, wallEnd + sr), sr, UP, DOWN), ...round(at(cx - sl, wallEnd + sr), sr, DOWN, 3 * DOWN)];
    const cuts = [cx - half, cx + half].map((x): Segment => ({ a: at(x, -top), b: at(x, -top + a + slit) }));

    const line = (p: Pt, q: Pt): Segment => ({ a: p, b: q });
    const turned = (s: Segment) => line(over(s.a), over(s.b));
    const fold = {
        back: line(at(xf, 0), over(at(xf, 0))), front: line(at(xf, W), over(at(xf, W))),
        side: line(at(base, S), at(base, W - S)), spine: line(at(xb, S), at(xb, W - S)), wing: line(at(xs, 0), at(xs, W)),
        backFlap: line(at(xf, -a), at(xf, 2 * a - D)), frontFlap: line(at(xf, W + a), at(xf, wallEnd)),
        lid: line(at(xl - nick, -D), over(at(xl - nick, -D))), lidFlap: line(at(xl, foldY), at(xl, -lidEnd)),
        tab: line(at(cx - half, a - top), at(cx + half, a - top)),
        strip: line(at(xi, wallEnd), over(at(xi, wallEnd))), slotGap: line(at(cx - sl, wallEnd), at(cx + sl, wallEnd)),
        inner: line(at(xi, stripEnd), over(at(xi, stripEnd))),
    };
    const creases = [
        fold.back, fold.front, fold.lid, fold.tab, fold.inner,
        line(fold.strip.a, fold.slotGap.a), line(fold.slotGap.b, fold.strip.b),
        ...[fold.side, fold.spine, fold.wing, fold.backFlap, fold.frontFlap, fold.lidFlap].flatMap((s) => [s, turned(s)]),
    ];
    const faces = {
        base: both([...baseTop.slice().reverse(), ...baseBottom]),
        side: [at(xb, S), at(base, S), at(base, W - S), at(xb, W - S)],
        spine: [...spineTop, ...spineBottom],
        wing, backFlap, frontFlap,
        front: [at(xf, W), over(at(xf, W)), over(at(xf, wallEnd)), at(xf, wallEnd)],
        back: both([at(xf, 0), ...shoulderBack]),
        strip: [at(xi, wallEnd), over(at(xi, wallEnd)), over(at(xi, stripEnd)), at(xi, stripEnd)],
        inner: [at(xi, stripEnd), over(at(xi, stripEnd)), over(at(xi, innerEnd)), at(xi, innerEnd)],
        end: [at(xi - a, innerEnd), over(at(xi - a, innerEnd)), over(at(xi - a, sheetEnd)), at(xi - a, sheetEnd)],
        lid: both([at(xl - nick, -D), ...nickEdge, at(xl, -top), at(cx - half, -top), at(cx - half, a - top)]),
        lidFlap: [at(xl, foldY), ...nickTurn, ...lidFlap],
        tab: both([at(cx - half, a - top), ...tabLeft]),
    };
    return { outline, slot, cuts, creases, fold, faces, over, width: 2 * cx, height: y0 + sheetEnd };
}
