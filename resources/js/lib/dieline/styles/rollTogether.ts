/**
 * When the two side walls of a mailer roll over (their inner halves turning in across the box and down). Pacdora's 3D
 * view turns both at once (156000 and 156260, looked at on 28 December 2026). A wall nearly as long as half the box
 * would then go through the other one in the middle: there one starts later, by as little as keeps them apart.
 */
export type RollingWall = {
    /** Between the two outer walls. */
    gap: number;
    /** From the outer wall's top crease to the inner wall's (0 on paperboard, which has one crease), and the inner wall from there to its far end. */
    rim: number;
    inner: number;
    /** On paperboard: how far the tab, bent back square, stands off the inner wall's end. */
    tab: number;
    /** Turn of the rim and of the inner wall on it (degrees) at a share 0..1 of the fold. */
    turn: (share: number) => [number, number];
    /** How far the two must stay apart. */
    clear: number;
};

type P2 = [number, number];
const smooth = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };

/** The turn of a `foldCurve` whose frames ease in and out, at a share 0..1 of its fold. */
export function curveTurn(frames: { at: number; angle: number }[], share: number): number {
    let from = { at: 0, angle: 0 };
    for (const to of frames) {
        if (share <= to.at) return from.angle + (to.angle - from.angle) * smooth((share - from.at) / (to.at - from.at));
        from = to;
    }
    return from.angle;
}

/** Shortest distance between two stretches (0 when they cross). */
function apart(a: P2, b: P2, c: P2, d: P2): number {
    const side = (o: P2, p: P2, q: P2) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
    const to = (p: P2, u: P2, v: P2) => {
        const [x, y] = [v[0] - u[0], v[1] - u[1]], l = x * x + y * y;
        const k = l ? Math.max(0, Math.min(1, ((p[0] - u[0]) * x + (p[1] - u[1]) * y) / l)) : 0;
        return Math.hypot(p[0] - u[0] - k * x, p[1] - u[1] - k * y);
    };
    return Math.min(to(a, c, d), to(b, c, d), to(c, a, b), to(d, a, b));
}

/**
 * The two walls' own stages inside `[from, to]`: the same one where there is room, else the right one's later. `clear`
 * is false where even one after the other does not keep a wall clear of the other: it is as long as the box is wide.
 */
export function rollStages([from, to]: [number, number], wall: RollingWall): Record<'left' | 'right', [number, number]> & { clear: boolean } {
    /** The section of a wall, from its top crease (the origin), x into the box and y up. */
    const section = (share: number): P2[] => {
        const [rim, inner] = wall.turn(share).map((deg) => (deg * Math.PI) / 180);
        const step = ([x, y]: P2, way: number, length: number): P2 => [x + Math.sin(way) * length, y + Math.cos(way) * length];
        const crease = step([0, 0], rim, wall.rim), end = step(crease, rim + inner, wall.inner);
        return [[0, 0], crease, end, step(end, rim + inner - Math.PI / 2, wall.tab)];
    };
    // How fast (mm for a whole fold) a wall's end can move at most, so that no moment between two looked at is missed.
    const PARTS = 200;
    let speed = 0;
    for (let i = 1; i <= PARTS; i++) {
        const [a, b] = [wall.turn((i - 1) / PARTS), wall.turn(i / PARTS)], rad = Math.PI / 180 * PARTS;
        speed = Math.max(speed, wall.rim * Math.abs(b[0] - a[0]) * rad + (wall.inner + wall.tab) * Math.abs(b[0] + b[1] - a[0] - a[1]) * rad);
    }
    const clears = (lag: number) => {
        const long = 1 / (1 + lag);
        // Both walls at once, each at the fastest of its easing (one and a half times the even pace).
        const fastest = 2 * 1.5 * speed / long;
        for (let at = 0; at <= 1;) {
            const left = section(smooth(at / long)), right = section(smooth((at - lag * long) / long)).map(([x, y]): P2 => [wall.gap - x, y]);
            let room = Infinity;
            for (let a = 1; a < left.length; a++) for (let b = 1; b < right.length; b++) room = Math.min(room, apart(left[a - 1], left[a], right[b - 1], right[b]));
            if (room < wall.clear) return false;
            // On to the first moment they could be too near, a quarter of a millimetre at least.
            at += Math.max(room - wall.clear, .25) / fastest;
        }
        return true;
    };
    let lag = 0;
    let clear = clears(lag);
    while (lag < 1 && !clear) clear = clears((lag = Math.min(1, lag + 0.01)));
    const long = (to - from) / (1 + lag);
    return { left: [from, from + long], right: [to - long, to], clear };
}
