/**
 * Pacdora's covered drawer box, one drawing at two default sizes: 36201104 (240 x 166 x 80 mm) and 36201105
 * (170 x 130 x 35 mm). What its two wraps and two boards do besides following the size and the board one for one,
 * fitted to its project/knife answers of 2026-12-30 (259 sizes and boards, 40 to 720 mm, board 0.5 to 5 mm). One is
 * still 0.1 mm off: the drawer wrap's walls at 240 x 166 x 32 mm. A step between two sizes read stands at a round
 * number between them: the shoulder's between 200 and 216 mm, the glue tab's between 144 and 153 and between 250 and 255.
 */
const half = (v: number) => Math.round(2 * v + 1e-6) / 2;
const whole = (v: number) => Math.round(v + 1e-6);

/** The turn over a board's edge: half a millimetre more than the board. A few tenths come out 0.1 mm short in Pacdora. */
const SHORT_TURNS = [6, 14, 19, 24, 29, 34];
const turn = (t: number) => t + (SHORT_TURNS.some((v) => Math.abs(10 * t - v) < 1e-6) ? 0.4 : 0.5);

/**
 * The wall is the depth and 0.3 mm, cut after the first decimal. Pacdora reaches it in steps whose sum can fall just short,
 * and loses 0.1 mm there: at 32, 33.9, 48.9 and 112.6 mm of depth, not at the other 40 depths read. These steps do the same.
 */
const wall = (H: number) => {
    const steps = H - 1 + 1.3 - 0.5, tenth = Math.round(steps * 10) / 10;
    return steps < tenth && tenth - steps < 1e-9 ? H + 0.2 : H + 0.3;
};

export function drawerCovered3620(L: number, W: number, H: number, t: number) {
    // The sleeve's faces, crease to crease.
    const [face, side] = [W + 2.3 + 2 * t, H + 2.3 + 2 * t];
    return {
        wrap: {
            wall: wall(H),
            turn: turn(t),
            radius: half(0.8 * t),
            inset: t < 0.95 ? 0 : t < 2.95 ? 0.5 : 1, // the end walls' setback
            wedge: t < 0.65 ? 0.3 : t < 0.75 ? 0.4 : t < 2.95 ? 0.5 : t < 4.95 ? 1 : 1.5,
            corner: Math.max(2.5, t),
            flap: Math.min(Math.floor(H / 2 + 1e-6), H <= 140 ? 15 : H <= 200 ? 20 : 30),
        },
        sleeve: {
            turn: turn(t),
            glue: Math.min(L <= 150 ? 15 : L <= 250 ? 20 : 30, side / 2, face / 2),
            tuck: Math.min(side / 2, Math.max(20, Math.min(25, whole(side / 4)))),
        },
        tooling: {
            shoulder: Math.min(Math.max(L, W) < 210 ? 15 : 20, whole(side / 3), whole(Math.min(L, W) / 4)),
            pitch: Math.max(10, whole(L / 5)),
            slot: whole(H / 2),
            indent: whole(W / 2),
        },
        tick: Math.min(4, 2 * t),
    };
}
