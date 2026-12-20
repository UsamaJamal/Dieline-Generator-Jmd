import type { BoxParams, DielineResult, Pt } from '../../../types/design';

type VectorProfile = { thickness: number; wallTop: number; sheetWidth: number; wallRadius: number; rootRadius: number; rootSink: number; sideDepth: number };

// Pacdora 112030 native visible vector, Manufacture, 160 mm cube. Use measured stocks only.
// The archived 0.5 mm DXF is a different representation and is handled separately.
const PROFILES: readonly VectorProfile[] = [
    { thickness: 2.2, wallTop: 197.25, sheetWidth: 664, wallRadius: 2, rootRadius: 1, rootSink: .7, sideDepth: 75 },
];
const close = (a: number, b: number) => Math.abs(a - b) < .00001;
const p = (x: number, y: number): Pt => ({ x, y });
const n = (v: number) => String(+v.toFixed(6));
const xy = ({ x, y }: Pt) => `${n(x)} ${n(y)}`;

/** Tangent from a point to a circle, on the indicated side of the centre-to-point ray. */
function tangent(center: Pt, q: Pt, radius: number, side: -1 | 1): Pt {
    const x = q.x - center.x, y = q.y - center.y;
    const d2 = x * x + y * y;
    const k = (radius * radius) / d2;
    const m = (side * radius * Math.sqrt(d2 - radius * radius)) / d2;
    return p(center.x + k * x - m * y, center.y + k * y + m * x);
}

export function partyFavorNativeVectors(params: BoxParams): Pick<DielineResult, 'cutPath' | 'creasePaths'> | undefined {
    const unit = params.unit === 'in' ? 25.4 : 1;
    const t = params.thickness * unit;
    if (params.style !== 'reverse-tuck' || params.options?.partyFavor !== true || params.options.bottom !== 'snap-lock'
        || params.options.hangTab || params.options.window
        || [params.length, params.width, params.depth].some(v => !close(v * unit, 160))) return;
    // The measured vector uses the standard glue flap and no geometry overrides.
    if (Object.entries(params.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && key !== 'standard'
        && (key !== 'glue' || typeof value !== 'number' || !close(value * unit, 25)))) return;
    if (params.flapSizes?.standard === false) return;

    const profile = PROFILES.find(entry => close(t, entry.thickness));
    if (!profile) return;
    const { wallTop: top, sheetWidth, wallRadius, rootRadius, rootSink, sideDepth } = profile;
    const glue = 25, bay = 160, bottom = top + bay, fold = top - 80 + t / 2;
    const outerBottom = bottom + 112;
    const slotWidth = Math.max(2, 2 * t + .5), slotR = slotWidth / 2;
    const radius = 40, centerY = top - (160 - t);
    const wall = [glue, glue + bay, glue + 2 * bay, glue + 3 * bay, sheetWidth];
    const cut: string[] = [], creasePaths: string[] = [];
    const M = (v: Pt) => cut.push(`M${xy(v)}`);
    const L = (v: Pt) => cut.push(`L${xy(v)}`);
    const A = (r: number, v: Pt, sweep: 0 | 1) => cut.push(`A${n(r)} ${n(r)} 0 0 ${sweep} ${xy(v)}`);
    const C = (a: Pt, b: Pt) => creasePaths.push(`M${xy(a)} L${xy(b)}`);
    const outerTopTangent = (x: number, q: Pt, side: -1 | 1) => tangent(p(x, top - wallRadius), q, wallRadius, side);
    const reliefSpan = Math.sqrt(rootRadius * rootRadius - rootSink * rootSink);
    const reliefApex = bottom + rootSink - rootRadius;
    const glueTaper = glue * Math.tan(Math.PI / 12);

    M(p(glue, reliefApex));
    L(p(0, reliefApex - glueTaper));
    L(p(0, top + glueTaper));
    L(p(glue, top));
    for (let i = 0; i < 4; i++) {
        const left = wall[i], right = wall[i + 1], slotted = i % 2 === 1;
        const leftShoulder = p(left + 40, fold);
        const rightShoulder = p(left + (slotted ? 122 - slotWidth : 120), fold);
        const leftCenter = p(left + 41, centerY), rightCenter = p(left + (slotted ? 121 - slotWidth : 119), centerY);
        const middleX = left + 80;
        const valleyX = slotted ? left + 81 - slotWidth : middleX;
        const valleyY = (x: number, center: Pt) => center.y - Math.sqrt(radius * radius - (x - center.x) ** 2);

        A(wallRadius, outerTopTangent(left, leftShoulder, 1), 0);
        L(leftShoulder);
        L(tangent(leftCenter, leftShoulder, radius, 1));
        A(radius, p(leftCenter.x, centerY - radius), 1);
        A(radius, p(valleyX, valleyY(valleyX, leftCenter)), 1);
        if (slotted) {
            const slotRight = left + 81, capY = top - 110 + t - slotR;
            L(p(valleyX, capY));
            A(slotR, p(slotRight, capY), 0);
            L(p(slotRight, valleyY(slotRight, rightCenter)));
        }
        A(radius, p(rightCenter.x, centerY - radius), 1);
        A(radius, tangent(rightCenter, rightShoulder, radius, -1), 1);
        L(rightShoulder);
        L(outerTopTangent(right, rightShoulder, -1));
        A(wallRadius, p(right, top), 0);

        C(p(left, top), p(right, top));
        C(p(left, reliefApex), p(left, top));
        C(p(left + reliefSpan, bottom), p(i === 3 ? right : right - reliefSpan, bottom));
        if (slotted) C(leftShoulder, p(left + 120, fold));
        else {
            C(leftShoulder, p(middleX - slotR, fold));
            C(p(middleX + slotR, fold), p(left + 120, fold));
        }
    }

    const rootFromRight = (x: number, fromShoulder = false, toWall = false) => {
        if (!fromShoulder) A(rootRadius, p(x + reliefSpan, bottom), 0);
        A(rootRadius, p(x, reliefApex), 0);
        if (toWall) return;
        A(rootRadius, p(x - reliefSpan, bottom), 0);
        A(rootRadius, p(x - rootRadius, bottom + rootSink), 0);
    };
    const sideFoot = (x: number, reverse: boolean) => {
        const y = bottom + sideDepth;
        if (reverse) {
            L(p(x + 8, y));
            A(8, p(x, y - 8), 1);
            L(p(x, y - 21));
        } else {
            L(p(x, y - 21));
            L(p(x, y - 8));
            A(8, p(x - 8, y), 1);
        }
    };
    const tongueHalf = (53 - 2 * rootRadius) / 2, notchHalf = 27 - rootRadius;
    const front = wall[2] + 80, back = wall[0] + 80;

    L(p(sheetWidth, bottom));
    sideFoot(sheetWidth - 80, false);
    L(p(wall[3] + rootRadius, bottom + sideDepth));
    L(p(wall[3] + rootRadius, bottom + rootSink));
    A(rootRadius, p(wall[3] + reliefSpan, bottom), 0);
    A(rootRadius, p(wall[3], reliefApex), 0);
    A(rootRadius, p(wall[3] - reliefSpan, bottom), 0);
    L(p(front + tongueHalf, bottom + 80));
    L(p(front + tongueHalf, outerBottom - 8));
    A(8, p(front + tongueHalf - 8, outerBottom), 1);
    L(p(front - tongueHalf + 8, outerBottom));
    A(8, p(front - tongueHalf, outerBottom - 8), 1);
    L(p(front - tongueHalf, bottom + 80));
    L(p(wall[2] + reliefSpan, bottom));
    rootFromRight(wall[2], true);
    L(p(wall[2] - rootRadius, bottom + sideDepth));
    sideFoot(wall[1] + 80, true);
    L(p(wall[1] + reliefSpan, bottom));
    rootFromRight(wall[1], true);
    L(p(wall[1] - rootRadius, outerBottom));
    L(p(back + notchHalf + 8, outerBottom));
    A(8, p(back + notchHalf, outerBottom - 8), 1);
    L(p(back + notchHalf, bottom + 80));
    L(p(back - notchHalf, bottom + 80));
    L(p(back - notchHalf, outerBottom - 8));
    A(8, p(back - notchHalf - 8, outerBottom), 1);
    L(p(glue + rootRadius, outerBottom));
    L(p(glue + rootRadius, bottom + rootSink));
    rootFromRight(glue, false, true);
    cut.push('Z');

    for (const i of [0, 2]) {
        const x = wall[i] + 80;
        const capTop = fold - 50 + slotR, capBottom = fold + 50 - slotR;
        M(p(x - slotR, capTop));
        A(slotR, p(x + slotR, capTop), 1);
        L(p(x + slotR, capBottom));
        A(slotR, p(x - slotR, capBottom), 1);
        cut.push('Z');
    }
    return { cutPath: cut.join(' '), creasePaths };
}
