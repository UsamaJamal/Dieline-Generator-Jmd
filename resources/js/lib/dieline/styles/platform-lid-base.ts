import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bleedFor, foldsAsFlute, jointTrim } from '../boardKind';
import { glueStep } from '../pacdoraSteps';
import { arcPoints, bounds, pt, rect, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Gift box with lid (Pacdora 163030, from Hassan's own .ai of its 100.6 mm cube in 350 g white;
 * docs/pacdora-reverse-engineering/gift-box-lid-163030.md). Two pieces on one sheet:
 *
 *          [flap]
 *   [flap][platform][flap]              [top]  dust  [top]  dust
 *           neck                 [glue][wall][wall][wall][wall]
 *     (  [  back  ]  )                  hem   hem   hem   hem
 *      left [floor] right
 *     (  [ front  ]  )
 *
 * The box is folded from an uncut sheet: the quarter circles in its corners fold in half and lie inside the back and
 * the front wall. A platform with a round opening hangs from the back wall on a neck, on three legs. The lid is a tube
 * with a glued top and a hem; it goes over the box. Sized crease to crease.
 */
const DEG = Math.PI / 180;
/** The platform's and the dust flaps' sides lean in by this much, in degrees. */
const LEAN = 5;
const SHEET_GAP = 20;
const CORNER = 3;

/** From this board on Pacdora draws the box for corrugated. */
const isFlute = foldsAsFlute;

/** The sizes that are not entered, in mm. */
export function platformLidSizes(params: BoxParams) {
    const { L, W, D: H, t: board } = dims(params);
    const flute = isFlute(board);
    // Pacdora leaves no less room than for 0.2 mm board.
    const t = Math.max(0.2, board);
    const neck = Math.round(H / 3);
    const grow = flute ? 6.5 : 5;
    const lid = { length: L + grow, width: W + grow, height: flute ? H - 5 : Math.max(H - 10, Math.min(H, W / 3)), trim: jointTrim(board) };
    const glue = glueStep(lid.length + lid.width);
    return {
        ...{ L, W, H, t, flute, neck, lid },
        platform: {
            inset: board <= 0.2 ? 0 : flute ? (board < 1.4 ? 3.5 : 4) : 1,
            depth: W - 1 - 2 * Math.max(0.25, t),
        },
        leg: H - neck - 2 * t,
        window: (2 / 3) * Math.min(L, W),
        glue,
        hem: Math.min(Math.max(15, glue, Math.round(lid.height / 5)), lid.height - 0.5),
        dust: Math.min(Math.round(lid.length / 3), lid.width),
        bleed: bleedFor(params, board),
    };
}
type Sizes = ReturnType<typeof platformLidSizes>;

/** When each piece folds, as stepped through in Pacdora's 3D. */
const STAGES = {
    gusset: [0, 0.16], leg: [0.16, 0.36], neck: [0.36, 0.62], wall: [0.62, 1],
    hem: [0, 0.2], tube: [0.2, 0.62], dust: [0.62, 0.76], under: [0.74, 0.9], top: [0.86, 1],
} as const;
const stage = (key: keyof typeof STAGES) => ({ foldStage: [...STAGES[key]] as [number, number] });

/** A flap that leans in, its far corners rounded. Hinge from (0, 0) to (w, 0), out along v. */
function leaning(w: number, h: number, lean: number, r: number): Pt[] {
    const a = lean * DEG;
    const x = h * Math.tan(a);
    const q = r * Math.tan((Math.PI / 2 - a) / 2);
    const left = arcPoints(pt(x + q, h - r), r, Math.PI - a, Math.PI / 2, 8);
    return [pt(0, 0), ...left, ...left.map((p) => pt(w - p.x, p.y)).reverse(), pt(w, 0)];
}

/** The box: x 0 at the back wall's left end, y 0 at its top. */
function base({ L, W, H, neck, flute, platform, leg, window }: Sizes): Panel[] {
    const same = { side: 'outside' as const, part: 'base' as const };
    const [y0, y1] = [H, H + W];
    const panels: Panel[] = [
        { id: 'base', name: 'Bottom', polygon: rect(0, y0, L, W), foldAngle: 0, ...same },
        { id: 'back', name: 'Back', polygon: rect(0, 0, L, H), hinge: hinge(pt(0, y0), pt(L, y0)), parentId: 'base', foldAngle: 90, ...stage('wall'), ...same },
        { id: 'front', name: 'Front', polygon: rect(0, y1, L, H), hinge: hinge(pt(0, y1), pt(L, y1)), parentId: 'base', foldAngle: 90, ...stage('wall'), ...same },
    ];
    // Turned over on the wall, a gusset counts its layers outwards: less than 0 is into the box.
    /** Fluted board has the middle of the corners cut away. */
    const hole = flute ? H / 2 : 0;
    for (const [side, x, sx] of [['left', 0, -1], ['right', L, 1]] as const) {
        const Side = side === 'left' ? 'Left' : 'Right';
        // In a box as high as this the gussets of both ends meet on the wall: the right one lies on the left one.
        const on = side === 'right' && 2 * H * Math.sin(Math.PI / 4) > L ? 2 : 0;
        panels.push({
            id: side, name: Side, polygon: rect(Math.min(x, x + sx * H), y0, H, W), hinge: hinge(pt(x, y0), pt(x, y1)), parentId: 'base', foldAngle: 90, ...stage('wall'), ...same,
            creases: [y0, y1].map((y) => ({ a: pt(x + sx * hole, y), b: pt(x + sx * H, y) })),
        });
        for (const [wall, y, sy] of [['back', y0, -1], ['front', y1, 1]] as const) {
            const at = (r: number, deg: number) => pt(x + sx * r * Math.sin(deg * DEG), y + sy * r * Math.cos(deg * DEG));
            /** The corner between two angles, 0 along the back or front wall's end and 90 along the side's. */
            const sector = (from: number, to: number) => {
                const arc = (r: number, a: number, b: number) => Array.from({ length: 17 }, (_, i) => at(r, a + ((b - a) * i) / 16));
                return hole ? [...arc(H, from, to), ...arc(hole, to, from)] : [pt(x, y), ...arc(H, from, to)];
            };
            const id = `gusset-${wall}-${side}`;
            const name = `${wall === 'back' ? 'Back' : 'Front'} ${Side} Gusset`;
            panels.push(
                { id, name, polygon: sector(0, 45), hinge: hinge(at(hole, 0), at(H, 0)), parentId: wall, foldAngle: 180, ...stage('gusset'), ...same, stackLayer: -1 - on },
                { id: `${id}-fold`, name: `${name} Fold`, polygon: sector(45, 90), hinge: hinge(at(hole, 45), at(H, 45)), parentId: id, foldAngle: -180, ...stage('gusset'), ...same, stackLayer: 2 + on },
            );
        }
    }

    const [px, pw, pd] = [platform.inset, L - 2 * platform.inset, platform.depth];
    const top = -neck - pd;
    const leaf = (w: number) => leaning(w, leg, LEAN, Math.min(CORNER, leg / 10));
    panels.push(
        { id: 'neck', name: 'Platform Neck', polygon: [pt(0, 0), pt(px, -neck), pt(px + pw, -neck), pt(L, 0)], hinge: hinge(pt(0, 0), pt(L, 0)), parentId: 'back', foldAngle: 180, ...stage('neck'), ...same, stackLayer: -5 },
        {
            id: 'platform', name: 'Platform', polygon: rect(px, top, pw, pd), hinge: hinge(pt(px, -neck), pt(px + pw, -neck)), parentId: 'neck', foldAngle: -90, ...stage('neck'), ...same,
            holes: [arcPoints(pt(L / 2, top + pd / 2), window / 2, 0, 2 * Math.PI, 72).slice(0, -1)],
        },
        { id: 'leg-front', name: 'Platform Front Leg', polygon: leaf(pw).map((p) => pt(px + p.x, top - p.y)), hinge: hinge(pt(px, top), pt(px + pw, top)), parentId: 'platform', foldAngle: 90, ...stage('leg'), ...same },
        { id: 'leg-left', name: 'Platform Left Leg', polygon: leaf(pd).map((p) => pt(px - p.y, top + p.x)), hinge: hinge(pt(px, top), pt(px, top + pd)), parentId: 'platform', foldAngle: 90, ...stage('leg'), ...same },
        { id: 'leg-right', name: 'Platform Right Leg', polygon: leaf(pd).map((p) => pt(px + pw + p.y, top + p.x)), hinge: hinge(pt(px + pw, top), pt(px + pw, top + pd)), parentId: 'platform', foldAngle: 90, ...stage('leg'), ...same },
    );
    return panels;
}

const HEM_SLOT = 1.5;
/** The inner glued top is this much narrower at its far edge, on either side. */
const TOP_LEAN = 5;

/** The lid: x 0 at the glue crease, y 0 at the crease of the outer top flap. */
function lid({ t, flute, lid: { length: A, width: B, height, trim }, glue, hem, dust }: Sizes): Panel[] {
    const same = { side: 'outside' as const, part: 'lid' as const };
    const inside = { side: 'inside' as const, part: 'lid' as const };
    const xs = [0, A, A + B, 2 * A + B, 2 * (A + B) - trim];
    /** The three creases of the top: the outer flap's, one board lower the inner's, and the dust flaps'. */
    const [y1, y2] = [t, 2 * t];
    const foot = height;
    const cut = Math.min(glue, (foot - y2) / 2 - 0.5);
    const wall = (i: number, id: string, name: string, extra: Partial<Panel>): Panel => {
        const [a, b] = [xs[i], xs[i + 1]];
        const y = i === 0 ? y1 : 0;
        // Beside a dust flap the corner is what the round leaves.
        const round90 = arcPoints(pt(t, y1), t, Math.PI, Math.PI / 2, 6);
        const head = i % 2 ? [...round90.map((p) => pt(a + p.x, p.y)), ...(i === 1 ? round90.map((p) => pt(b - p.x, p.y)).reverse() : [pt(b, y2)])] : [pt(a, y), pt(b, y)];
        return { id, name, polygon: [...head, pt(b, foot), pt(a, foot)], ...same, foldAngle: 90, ...stage('tube'), ...extra };
    };
    const seam = (i: number) => hinge(pt(xs[i], i ? y1 : y2), pt(xs[i], foot));
    const panels: Panel[] = [
        wall(0, 'lid-front', 'Lid Front', { foldAngle: 0 }),
        wall(1, 'lid-right', 'Lid Right', { hinge: seam(1), parentId: 'lid-front' }),
        wall(2, 'lid-back', 'Lid Back', { hinge: seam(2), parentId: 'lid-right' }),
        wall(3, 'lid-left', 'Lid Left', { hinge: seam(3), parentId: 'lid-back' }),
        { id: 'lid-glue', name: 'Lid Glue Flap', polygon: [pt(0, y2), pt(-glue, y2 + cut), pt(-glue, foot - cut), pt(0, foot)], hinge: seam(0), parentId: 'lid-front', foldAngle: 90, ...stage('tube'), ...inside },
    ];
    const names = ['front', 'right', 'back', 'left'];
    const Name = (i: number) => `Lid ${names[i][0].toUpperCase()}${names[i].slice(1)}`;
    names.forEach((name, i) => {
        const [a, b] = [xs[i], xs[i + 1]];
        const slot = (x: number, from: number, to: number) => arcPoints(pt(x, foot + HEM_SLOT), HEM_SLOT, from, to, 8);
        const left = slot(a, -Math.PI / 2, 0);
        const right = i < 3 ? [pt(b - HEM_SLOT, foot + hem), ...slot(b, Math.PI, 1.5 * Math.PI)] : [pt(b - glue, foot + hem), pt(b - glue, foot + Math.min(cut, glue * Math.tan(44 * DEG))), pt(b, foot)];
        panels.push({ id: `lid-hem-${name}`, name: `${Name(i)} Hem`, polygon: [...left, pt(a + HEM_SLOT, foot + hem), ...right], hinge: hinge(pt(a, foot), pt(b, foot)), parentId: `lid-${name}`, foldAngle: 180, ...stage('hem'), ...inside, stackLayer: -1 });
    });

    // The glued tops. The inner one leans in; between a top and a dust flap the cut ends in a round.
    const inner = B - 4 * t;
    const lean = Math.atan(Math.min(TOP_LEAN, B / 20) / inner) / DEG;
    panels.push(
        { id: 'lid-top-inner', name: 'Lid Inner Top', polygon: leaning(A, inner, lean, CORNER).map((p) => pt(xs[0] + p.x, y1 - p.y)), hinge: hinge(pt(xs[0], y1), pt(xs[1], y1)), parentId: 'lid-front', foldAngle: 90, ...stage('under'), ...inside, stackLayer: 1 },
        { id: 'lid-top', name: 'Lid Top', polygon: leaning(A, B - (flute ? t : 2 * t), 0, CORNER).map((p) => pt(xs[2] + p.x, -p.y)), hinge: hinge(pt(xs[2], 0), pt(xs[3], 0)), parentId: 'lid-back', foldAngle: 90, ...stage('top'), ...same },
    );
    for (const i of [1, 3]) {
        const [a, b] = [xs[i], xs[i + 1]];
        // From the round's end up a side that leans in, and round the corner.
        const r = Math.min(dust / 4, B / 10 + 0.3);
        const from = -LEAN * DEG;
        const foot5 = t * Math.cos(LEAN * DEG);
        const rise = t - t * Math.sin(LEAN * DEG);
        const edge = (at: number, up: number) => at + (dust - up) * Math.tan(LEAN * DEG);
        const q = r * Math.tan((90 - LEAN) * DEG / 2);
        const start = t + foot5;
        const corner = arcPoints(pt(edge(start, rise) + q, dust - r), r, Math.PI + from, Math.PI / 2, 8);
        const side = [pt(t, 0), ...arcPoints(pt(t, t), t, -Math.PI / 2, from, 6).slice(1), ...corner];
        const last = [pt(0, 0), ...arcPoints(pt(edge(0, 0) + q, dust - r), r, Math.PI + from, Math.PI / 2, 8)];
        const close = i === 1 ? side : last;
        panels.push({
            id: `lid-dust-${names[i]}`, name: `${Name(i)} Dust Flap`, polygon: [...side.map((p) => pt(a + p.x, y2 - p.y)), ...close.map((p) => pt(b - p.x, y2 - p.y)).reverse()],
            hinge: hinge(pt(a + t, y2), pt(i === 1 ? b - t : b, y2)), parentId: `lid-${names[i]}`, foldAngle: 90, ...stage('dust'), ...inside, stackLayer: 2,
        });
    }
    return panels;
}

const shifted = (panels: Panel[], dx: number, dy: number): Panel[] => {
    const at = (p: Pt) => pt(p.x + dx, p.y + dy);
    return panels.map((p) => ({
        ...p,
        polygon: p.polygon.map(at),
        ...(p.hinge && { hinge: { a: at(p.hinge.a), b: at(p.hinge.b) } }),
        ...(p.holes && { holes: p.holes.map((h) => h.map(at)) }),
        ...(p.creases && { creases: p.creases.map((c) => ({ a: at(c.a), b: at(c.b) })) }),
    }));
};

export function generatePlatformLidBase(params: BoxParams): DielineResult {
    const s = platformLidSizes(params);
    const { L, W, H, t } = s;
    const box = base(s);
    // The lid's walls are level with the middle of the floor.
    const panels = [...box, ...shifted(lid(s), L + H + SHEET_GAP + s.glue, H + (W - s.lid.height) / 2)];
    for (const p of panels) if (signedArea(p.polygon) < 0) p.polygon.reverse();
    const top = bounds(box.map((p) => p.polygon)).minY;
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return buildDielineResult(shifted(panels, H, -top), {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleedGlue: true,
        bleed: params.flapSizes?.bleed ?? s.bleed,
        sizes: {
            foldOffset: round(t, 2),
            inner: size(L - t - 0.1, W - t - 0.1, H - t - 0.1),
            knife: size(L, W, H),
            outer: size(s.lid.length + t - 0.1, s.lid.width + t - 0.1, H + 2 * t + 0.4),
        },
    });
}
