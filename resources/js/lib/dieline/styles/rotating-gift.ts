import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { resolveFlaps } from '../flaps';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { rotatingGift184130Details, rotatingGift184130Sizes } from './rotatingGift184130Profile';
import { rotatingGiftDrawing, rotatingGiftFaces, sampled, type RotatingGiftPart, type Score } from './rotatingGift184130Drawing';

/**
 * Rotating gift box, Pacdora dieline 184130 (100.6 × 60.6 × 21.1 mm Manufacture default, 350 g white paperboard).
 *
 * Two loose pieces on one sheet. The outer box is a strip of eight panels that folds to two square cells back to back; the
 * two panels on top each carry a window that opens down along the middle wall. The tray, with doubled walls, stands in that
 * opening. No magnet is drawn, on Pacdora's sheet or in its 3D.
 *
 * Every line is drawn by rule from the size and the board (rotatingGift184130Drawing).
 * See docs/pacdora-reverse-engineering/rotating-gift-184130.md.
 */

function ring(points: Pt[]) {
    const out = points.map((p) => pt(p.x, p.y)).filter((p, i, all) => i === 0 || distance(all[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}
const fmt = (v: number) => String(round(v));
const path = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');
const at = (points: Pt[], dx: number, dy: number) => points.map((p) => pt(p.x + dx, p.y + dy));

type Part = { id: string; name: string; part: RotatingGiftPart; parent?: string; angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve']; layer?: number };

/**
 * When each piece folds, as read on Pacdora's slider on 31 December 2026 (100.6 x 60.6 x 21.1 on 0.5 mm), in steps of 1/10.5 of it.
 * The outer box and the tray fold at the same time; the tray lies still from step 7 until it is lifted and set on the box.
 */
export const ROTATING_GIFT_SLIDER = { steps: 10.5, box: 8.5, tray: 7, lift: [8.5, 9.5], across: [9.5, 10.5] } as const;
const boxStep = (from: number, to: number): [number, number] => [from / ROTATING_GIFT_SLIDER.box, to / ROTATING_GIFT_SLIDER.box];
const trayStep = (from: number, to: number): [number, number] => [from / ROTATING_GIFT_SLIDER.tray, to / ROTATING_GIFT_SLIDER.tray];
/** The outer box: end flaps, middle wall, sides, tops with their glue flaps turned down early, windows. */
const S = { ends: boxStep(0, 1), middle: boxStep(1, 2), side: boxStep(2, 3), glue: boxStep(3, 3.5), top: boxStep(3, 4.2), window: boxStep(7.35, 8.5) };
/** The window stays in the top's plane while the glue flap turns down (90° against it), then hangs down along the middle wall (180°). */
const ease = (u: number) => u * u * (3 - 2 * u);
const EIGHTHS = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => i / 8);
const windowAt = ([from, to]: [number, number], u: number) => ease((from + (to - from) * u - S.glue[0]) / (S.window[1] - S.glue[0]));
const WINDOW_CURVE: Panel['foldCurve'] = [
    ...EIGHTHS.map((u) => ({ at: windowAt(S.glue, u), angle: 90 * ease(u) })),
    { at: windowAt(S.window, 0), angle: 90 },
    ...EIGHTHS.map((u) => ({ at: windowAt(S.window, u), angle: 90 + 90 * ease(u) })),
];

const SIDES = [['left', 'Left'], ['right', 'Right']] as const, ENDS = [['back', 'Back'], ['front', 'Front']] as const;
const outer: Part[] = SIDES.flatMap(([s, Side]): Part[] => [
    s === 'left' ? { id: 'floor-left', name: 'Left Floor', part: 'case' } : { id: 'floor-right', name: 'Right Floor', part: 'case', parent: 'middle-right', angle: 90, stage: S.middle },
    s === 'left' ? { id: 'middle-left', name: 'Left Middle Wall', part: 'case', parent: 'floor-left', angle: 90, stage: S.middle } : { id: 'middle-right', name: 'Right Middle Wall', part: 'case', parent: 'middle-left', angle: -180, stage: S.middle },
    { id: `side-${s}`, name: `${Side} Side`, part: 'case', parent: `floor-${s}`, angle: 90, stage: S.side },
    { id: `top-${s}`, name: `${Side} Top`, part: 'case', parent: `side-${s}`, angle: 90, stage: S.top },
    { id: `glue-${s}`, name: `${Side} Glue Flap`, part: 'case', parent: `top-${s}`, angle: 90, stage: S.glue, side: 'inside' },
    { id: `window-${s}`, name: `${Side} Window Flap`, part: 'case', parent: `glue-${s}`, angle: 180, stage: [S.glue[0], S.window[1]], side: 'inside', curve: WINDOW_CURVE },
    ...(['top', 'side', 'floor', 'middle'] as const).flatMap((wall) => ENDS.map(([e, End]): Part => (
        { id: `${wall}-${s}-${e}`, name: `${Side} ${{ top: 'Top', side: 'Side', floor: 'Floor', middle: 'Middle' }[wall]} ${End} Flap`, part: 'case', parent: `${wall}-${s}`, angle: 90, stage: S.ends, side: wall === 'top' ? 'outside' : 'inside' }))),
]);
const tray: Part[] = [
    { id: 'tray', name: 'Tray Floor', part: 'tray' },
    ...SIDES.flatMap(([s, Side]): Part[] => [
        { id: `tray-side-${s}`, name: `Tray ${Side} Wall`, part: 'tray', parent: 'tray', angle: 90, stage: trayStep(1, 2) },
        { id: `tray-rim-${s}`, name: `Tray ${Side} Rim`, part: 'tray', parent: `tray-side-${s}`, angle: 90, stage: trayStep(2, 3) },
        { id: `tray-inner-${s}`, name: `Tray ${Side} Inner Wall`, part: 'tray', parent: `tray-rim-${s}`, angle: 90, stage: trayStep(2, 3), side: 'inside' },
        { id: `tray-tab-${s}`, name: `Tray ${Side} Floor Tab`, part: 'tray', parent: `tray-inner-${s}`, angle: -90, stage: trayStep(1, 2), side: 'inside' },
        ...ENDS.flatMap(([e, End]): Part[] => [
            { id: `tray-ear-${s}-${e}`, name: `Tray ${Side} ${End} Corner Flap`, part: 'tray', parent: `tray-side-${s}`, angle: 90, stage: trayStep(0, 1), side: 'inside' },
            { id: `tray-lock-${s}-${e}`, name: `Tray ${Side} ${End} Locking Flap`, part: 'tray', parent: `tray-inner-${s}`, angle: -90, stage: trayStep(0, 1), side: 'inside', layer: s === 'right' ? 1 : 0 },
        ]),
    ]),
    ...ENDS.flatMap(([e, End]): Part[] => [
        { id: `tray-end-${e}`, name: `Tray ${End} Wall`, part: 'tray', parent: 'tray', angle: 90, stage: trayStep(4, 5) },
        { id: `tray-end-rim-${e}`, name: `Tray ${End} Rim`, part: 'tray', parent: `tray-end-${e}`, angle: 90, stage: trayStep(5, 6) },
        { id: `tray-end-inner-${e}`, name: `Tray ${End} Inner Wall`, part: 'tray', parent: `tray-end-rim-${e}`, angle: 90, stage: trayStep(6, 7), side: 'inside' },
        { id: `tray-end-tab-${e}`, name: `Tray ${End} Floor Tab`, part: 'tray', parent: `tray-end-inner-${e}`, angle: -90, stage: trayStep(3, 4), side: 'inside' },
    ]),
];
const PARTS = [...outer, ...tray];
/** In a narrow or short tray one wall's floor tab would meet the opposite rim on its way in: there one of the two rolls over first. */
const NARROW: Record<string, [number, number]> = { left: trayStep(2, 2.5), right: trayStep(2.5, 3), back: trayStep(5, 6), front: trayStep(6, 7) };
/** There a side's inner wall first turns in close under its rim, then comes down with it; an end's comes over the locking flaps instead. */
const ROLLED_SIDE: Record<string, Panel['foldCurve']> = {
    rim: [{ at: .5, angle: 0 }, { at: 1, angle: 90 }], inner: [{ at: .5, angle: 170 }, { at: 1, angle: 90 }],
    tab: [{ at: .01, angle: 0 }, { at: .5, angle: -90 }, { at: 1, angle: -90 }], lock: [{ at: .01, angle: 0 }, { at: .5, angle: -90 }, { at: 1, angle: -90 }],
};
const ROLLED_END: Record<string, Panel['foldCurve']> = { inner: [{ at: .4, angle: 80 }, { at: 1, angle: 90 }], tab: [{ at: .4, angle: -90 }, { at: 1, angle: -90 }] };
const ROLLS = /^tray-(?:end-)?(rim|inner|tab|lock)-(left|right|back|front)/;

/**
 * The last print edges drawn. One takes some 40 ms, nearly all of a drawing's time, and picking a stock asks for the same one
 * several times. It hangs on the size, the board and the bleed alone.
 */
const PRINTS = new Map<string, Record<RotatingGiftPart, Pt[][]>>();
function printOf(key: string, draw: () => Record<RotatingGiftPart, Pt[][]>) {
    const print = PRINTS.get(key) ?? draw();
    PRINTS.delete(key);
    PRINTS.set(key, print);
    if (PRINTS.size > 8) PRINTS.delete(PRINTS.keys().next().value!);
    return print;
}

export function generateRotatingGift(params: BoxParams): DielineResult {
    const { L, W, H, board, rules } = rotatingGift184130Details(params);
    const { bleed } = resolveFlaps(params);
    const d = rotatingGiftDrawing(L, W, H, board, rules);
    const { faces, hinges } = rotatingGiftFaces(d);
    const room = d.x.rim - d.x.k4 + rules.tip + 5, tight = { left: W / 2 < room, right: W / 2 < room, back: L / 2 < room, front: L / 2 < room };
    const foldOf = (p: Part): Partial<Panel> => {
        const rolls = ROLLS.exec(p.id);
        if (!rolls || !tight[rolls[2] as keyof typeof tight]) return { foldStage: p.stage!, ...(p.curve ? { foldCurve: p.curve, foldCurveEase: 'linear' } : {}) };
        const curve = p.id.includes('-end-') ? ROLLED_END[rolls[1]] : ROLLED_SIDE[rolls[1]];
        return { foldStage: NARROW[rolls[2]], ...(curve ? { foldCurve: curve } : {}) };
    };
    const panels = PARTS.map((p): Panel => {
        const panel: Panel = { id: p.id, name: p.name, polygon: ring(faces[p.id]), foldAngle: 0, side: p.side ?? 'outside', part: p.part };
        if (!p.parent) return panel;
        const [a, b, x, y] = hinges[p.id];
        return { ...panel, parentId: p.parent, foldAngle: p.angle!, ...foldOf(p), ...(p.layer ? { stackLayer: p.layer } : {}), hinge: { a: pt(a, b), b: pt(x, y) } };
    });
    const print = printOf([L, W, H, board.t, bleed].join(), () => (bleed > 0 ? d.printEdge(bleed) : { case: [], tray: [] }));
    const cuts: Record<RotatingGiftPart, Pt[]> = { case: ring(sampled(d.outline.case)), tray: ring(sampled(d.outline.tray)) };
    // A window is cut on three sides and folds on the fourth.
    const windows = d.windows.map((w) => sampled(w));
    const cutOf = (part: RotatingGiftPart, dx = 0, dy = 0) => [polygonsToPath([at(cuts[part], dx, dy)]), ...(part === 'case' ? windows.map((w) => path(at(w, dx, dy))) : [])].join(' ');
    const creases = (part: RotatingGiftPart, dx = 0, dy = 0) => d.scores[part].map(([a, b, x, y]: Score) => path(at([pt(a, b), pt(x, y)], dx, dy)));
    /** One piece's lines alone, from its own top left corner: what its own print file is drawn from. */
    const piece = (part: RotatingGiftPart) => {
        const dx = -Math.min(...cuts[part].map((p) => p.x)), dy = -Math.min(...cuts[part].map((p) => p.y));
        return { cutPath: cutOf(part, dx, dy), creasePaths: creases(part, dx, dy), bleedPath: print[part].length ? polygonsToPath(print[part].map((p) => at(p, dx, dy))) : '' };
    };
    return {
        panels,
        cutPath: `${cutOf('case')} ${cutOf('tray')}`,
        creasePaths: [...creases('case'), ...creases('tray')],
        safePath: polygonsToPath(offset(panels.map((p) => p.polygon), -SAFE_MM)),
        bleed, bleedPath: polygonsToPath([...print.case, ...print.tray]), dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
        sizes: rotatingGift184130Sizes(L, W, H, board.t),
        parts: ['case', 'tray'],
        partPaths: { case: piece('case'), tray: piece('tray') },
        combinedSheet: true,
    };
}
