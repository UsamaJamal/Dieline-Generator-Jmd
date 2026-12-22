import type { BoxParams, Pt } from '@/types/design';
import { arcPoints, pt } from '../geometry';
import { dims } from './parts';

// Normalized dimensions from the public 245031 demo, 2026-12-21.
// See docs/pacdora-reverse-engineering/envelope-245031.md. The demo's model
// origin is slightly below the actual crest of its five-mm-radius seal.
const faceTop = 54.780324883577066;
const crestY = 4.990613119879625 - 5;
const length = 180.2;
const width = 110.2;

const profile = {
    glue: 20,
    glueEndDrop: 20 * Math.tan(Math.PI / 12),
    glueRadius: 4,
    sealDepth: faceTop - crestY,
    sealShoulder: 28,
    sealCornerRadius: 5,
    backDepth: 100.2,
    backRadius: 5,
    backInset: 1,
    backTransition: 5,
};

export function envelope245031(p: BoxParams) {
    if (p.style !== 'envelope' || !p.flapSizes?.standard || p.options?.window) return;
    const { L, W } = dims(p);
    if (Math.abs(L - length) < 1e-7 && Math.abs(W - width) < 1e-7) return profile;
}

// All coordinates below are relative to the top-left corner of the face.
// Emit matching, shared edges for the panel model and the actual cutting path.
export function seal245031() {
    const shoulder = arcPoints(pt(7.13738887470154, 30.568162968940857 - faceTop), 5, -3.054326190990078, -1.8696148936228556, 12);
    const crest = arcPoints(pt(length / 2, 4.990613119879625 - faceTop), 5, -1.88393084379045, -1.2576618097993433, 12);
    return [pt(0, 0), ...shoulder, ...crest, ...shoulder.reverse().map(p => pt(length - p.x, p.y)), pt(length, 0)];
}

function quadratic(start: Pt, control: Pt, end: Pt): Pt[] {
    return Array.from({ length: 13 }, (_, i) => {
        const t = i / 12, u = 1 - t;
        return pt(u * u * start.x + 2 * u * t * control.x + t * t * end.x,
            u * u * start.y + 2 * u * t * control.y + t * t * end.y);
    });
}

export function side245031() {
    const curve = quadratic(pt(2.9400919316408114 - 20, 59.351513473443106 - faceTop),
        pt(-20, profile.glueEndDrop), pt(-20, 63.183115877243125 - faceTop));
    const left = [pt(0, 0), ...curve, ...curve.reverse().map(p => pt(p.x, width - p.y)), pt(0, width)];
    return { left, right: left.map(p => pt(length - p.x, p.y)).reverse() };
}

export function back245031() {
    const y = width + profile.backDepth;
    // The original left corner terminates at x=25 in sheet space, one mm
    // earlier than the tangent of a symmetric quarter-circle would.
    const left = arcPoints(pt(25.998983567648278 - 20, 260.2811380294584 - faceTop), 5, 3.161756649140415, 1.7719467735920662, 8);
    const right = arcPoints(pt(length - 6, y - 5), 5, Math.PI / 2, 0, 8);
    return [pt(0, width), pt(1, width + 5), ...left, ...right, pt(length - 1, width + 5), pt(length, width)];
}
