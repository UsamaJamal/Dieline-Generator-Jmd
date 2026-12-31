/**
 * Pacdora 128091 (gift tray drawer box): what its two pieces do besides following the size one for one, and their
 * outlines. Fitted to its project/knife answers of 2026-12-30: 86 sizes and boards, 20 to 480 mm, 0.2 to 0.5 mm.
 * Where Pacdora steps between two sizes read, the step stands at a round number between them.
 */
import { glueStep } from '../pacdoraSteps';
import { arcPoints, pt } from '../geometry';
import type { Pt } from '../../../types/design';

const to05 = (v: number) => Math.round(v / 0.05) * 0.05;
const upTo = (v: number, step: number) => Math.ceil(v / step - 1e-9) * step;

export function giftTray128091Rules(L: number, W: number, H: number, asked: number) {
    const t = Math.min(0.5, asked); // it draws nothing thicker, but opens the lock slots a little more
    const lock = (L < 40 ? 10 : L < 56 ? 11 : L <= 100 ? 13 : L <= 125 ? 15 : L <= 175 ? 20 : 25) - (H < 26 ? 5 : 0);
    const sleeve = H + 2 * t;
    const tabs = H < 155 ? 1 : 2;
    const tab = tabs === 1 ? Math.min(35, Math.floor(sleeve / 3)) : Math.round(sleeve / 5);
    const flare = Math.min(2, upTo(tab / 20, 0.25));
    return {
        t, tabs, tab, flare, sleeve, lock,
        /** The lock flap reaches 1.5 boards less than its crease. */
        reach: lock - to05(1.5 * t),
        lockRound: Math.ceil(lock / 2),
        notch: L < 30 ? 3 : L < 66 ? 6 : L <= 150 ? 8 : 11,
        end: glueStep(L + W),
        ear: Math.min(Math.ceil((W + lock) / 2 - 1e-9), Math.floor(L / 2)),
        earRound: W <= 30 ? 2 : Math.floor((W + lock) / 8),
        earStep: W <= 30 ? 2 : 3,
        earSlope: W <= 20 ? 0 : 13,
        earTop: W < 27 ? 2 : 3,
        /** What an ear stays clear of the fold beside it. */
        over: asked <= 0.5 ? Math.floor((0.6 * t + 0.01) / 0.05 + 1e-9) * 0.05 : Math.min(0.5, to05(0.6 * asked)),
        window: [Math.min(Math.round((2 * H) / 3), H - 10), Math.min(Math.round((2 * L) / 3), L - 9)],
        pitch: tab + 2 * flare + Math.ceil(sleeve / 5 - 1e-6) - 3,
        tabHigh: Math.min(Math.max(8, Math.round(tab / 2)), Math.round((2 * (W + 1)) / 3)),
        /** What the sleeve's first side stands over the tray's wall; read at boards up to 0.55, at 1.5 and at 3. */
        ease: asked <= 1 ? 1 : asked <= 2 ? 1.5 : 2.5,
        slotInset: tab < 30 ? 0.5 : 1,
        slotRound: asked < 0.5 ? 1 : Math.min(2, 0.8 + asked),
    };
}
export type GiftTrayRules = ReturnType<typeof giftTray128091Rules>;

/** The relief where a side wall's crease meets the fold across its end: out to the board's edge in a quarter round. */
const relief = (t: number) => { const r = to05(1.3 * t); return { r, at: r + 0.83 * t }; };

/** An end wall's edge at a relief, from its crease (u 0) to one board outside the fold's line (v 0). u runs outwards. */
export function reliefEdge(t: number): [number, number][] {
    const { r, at } = relief(t);
    return [[0, at], ...arcPoints(pt(t, r), r, Math.PI, 1.5 * Math.PI, 5).map((p): [number, number] => [p.x, p.y])];
}

/**
 * An ear of the end walls: u outwards from its crease, v along it from the end that slopes. `from` is where it starts;
 * the far end runs to the wall's corner or, `relieved`, to the relief beside the fold.
 */
export function earOutline(s: GiftTrayRules, W: number, from: number, relieved: boolean): [number, number][] {
    const { t, ear, earStep, earRound: r, notch, earTop } = s;
    const slope = (s.earSlope * Math.PI) / 180;
    const u = Math.max(2, notch - 2), high = earTop + to05(t);
    const corner = from + earStep + (ear - u - earStep) * Math.tan(slope);
    const cut = r * Math.tan((Math.PI / 2 - slope) / 2);
    // The round between the sloping edge and the outer one.
    const round = arcPoints(pt(ear - r, corner + cut), r, -Math.PI / 2 + slope, 0, 10).map((p): [number, number] => [p.x, p.y]);
    const { at } = relief(t);
    return [
        [0, from], [u, from], [u + earStep, from + earStep], ...round,
        [ear, W - high - 1], [high, W - high],
        ...(relieved ? [earTop < 3 ? [0.37 * t, W - at - 0.308 * t] : [0.264 * t, W - at - 0.24 * t], [0, W - at]] as [number, number][] : [[0, W - 0.5]] as [number, number][]),
    ];
}

/** A lock tab of the sleeve, from its crease (y 0, up) and its left end: waisted at the crease, flared, round on top. */
export function lockTab(s: GiftTrayRules): { outline: Pt[]; high: number } {
    const { t, tab: w, flare, tabHigh: h } = s;
    const v = t < 0.5 ? 1.5 : 2.5, lean = Math.atan2(flare, v);
    const r = t < 0.5 ? Math.min(0.5, flare / 2) : flare >= 1.25 ? 1 : flare / 2;
    const sunk = r * Math.sin(lean);
    const b = upTo(w / 20, 0.5), top = Math.round(h / 6), side = Math.atan2(b + flare, h - v);
    const near = r * Math.tan((lean + side) / 2), far = top * Math.tan((Math.PI / 2 - side) / 2);
    // The flare's round, then the top's: both by their centres.
    const flared = [-flare + near * Math.sin(side), v + near * Math.cos(side)];
    const waist = arcPoints(pt(flared[0] + r * Math.cos(side), flared[1] - r * Math.sin(side)), r, Math.PI + lean, Math.PI - side, 6);
    const crown = arcPoints(pt(b + far, h - top), top, Math.PI - side, Math.PI / 2, 8);
    const left = [pt(0, -sunk), ...waist, ...crown].map((p) => pt(p.x, p.y + sunk));
    return { outline: [...left, ...[...left].reverse().map((p) => pt(w - p.x, p.y))], high: h + sunk };
}
