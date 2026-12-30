import type { Pt } from '../../../types/design';
import type { Flaps } from '../flaps';
import { arcPoints, pt } from '../geometry';
import { fillet } from './parts';

/**
 * A lid with its tuck and the dust flaps beside it, as Pacdora draws them on its newer tuck end boxes (103010 and
 * 10001001). Everything is laid out by itself: `x` along the crease, up from the crease negative for the lid and
 * positive for the dust flaps. The sizes are in flapSpecs.ts.
 */
const DEG = Math.PI / 180;

/** The lid over a wall `L` long: x from 0 to L, its crease at y 0. The shoulders are a cut; the crease between them lies a little below. */
export function lidWithTuck(f: Flaps, L: number, W: number) {
    const crease = -W + f.lockOffset;
    const nick = f.lockRadius;
    const lock = nick > 0.01
        ? [pt(f.lock, crease), ...arcPoints(pt(f.lock - nick, -W + nick), nick, 0, -Math.PI / 2, 10)]
        : [pt(f.lock, crease), pt(f.lock, -W)];
    const mirror = (q: Pt) => pt(L - q.x, q.y);
    const shoulder = [pt(0, -W), pt(f.tuckGap, -W), ...[...lock].reverse()];
    const rise = f.tuck - f.lockOffset;
    const inset = f.tuckGap + rise * Math.tan(f.tuckAngle * DEG);
    const tuckTop = fillet([pt(f.tuckGap, -W), pt(inset, -W - rise), pt(L / 2, -W - rise)], 1, f.tuckRadius, 24, 0.95).slice(0, -1);
    return {
        crease,
        lid: [pt(0, 0), ...shoulder, ...shoulder.map(mirror).reverse(), pt(L, 0)],
        tuck: [...lock, ...tuckTop, ...tuckTop.map(mirror).reverse(), ...lock.map(mirror).reverse()],
        /** The nicks at the ends of the tuck's crease run on into the lid. */
        slits: [f.lock, L - f.lock].map((u) => [pt(u, crease), pt(u, crease + f.lockNotch)]),
    };
}

/**
 * The dust flaps: x from the side beside the lid, y up from their crease. A round cut at the lid's corner bites into the
 * wall below; the flap's edge leaves it at a tangent.
 */
export function dustFlaps(f: Flaps) {
    const [r, o] = [f.dustRelief, f.dustOffset];
    const biteEnd = r ? -Math.asin(Math.min(1, o / r)) : 0;
    const bite = (from: number, to: number, n: number) => arcPoints(pt(r, o), r, from, to, n);
    return {
        /** Where the crease starts past the round cut. */
        start: r ? bite(biteEnd, biteEnd, 2)[0].x : 0,
        /** The wall's corner beside the lid, from the dust flap's crease round the cut to the post. */
        corner: r ? bite(biteEnd, -Math.PI, 20) : [pt(0, 0)],
        /** A flap over a wall `width` wide, `gap` in from its far side; without the round cut where no lid stands beside it. */
        flap(width: number, gap: number, cut = true): Pt[] {
            const foot = pt(f.dustLidGap, f.dustLidFoot);
            const away = Math.hypot(foot.x - r, foot.y - o);
            const touch = r && away > r ? Math.max(biteEnd, Math.atan2(foot.y - o, foot.x - r) - Math.acos(r / away)) : biteEnd;
            const shoulderX = width - gap - f.dustShoulderWidth;
            const shoulderY = f.dustFoot + f.dustShoulderHeight;
            const line = [
                foot, pt(f.dustLidTop, f.dust), pt(shoulderX - (f.dust - shoulderY) * Math.tan(f.dustAngle * DEG), f.dust),
                pt(shoulderX, shoulderY), pt(width - gap, f.dustFoot), pt(width - gap, 0),
            ];
            return [...(r && cut ? bite(biteEnd, touch, 6) : [pt(0, 0)]), ...fillet(line, 2, f.dustRadius, 24, 0.95)];
        },
    };
}
