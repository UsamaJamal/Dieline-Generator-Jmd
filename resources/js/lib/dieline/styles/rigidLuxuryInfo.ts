import { round } from '../geometry';

/**
 * Pacdora's Info panel of four rigid boxes: the inner and the outer size of a box of L x W x H (`knife`, the Manufacture size) in
 * boards of `t` mm, not rounded. The generators and the size modes (sizeMode.ts) go by the same rules.
 */
type Size = { length: number; width: number; depth: number };
export type RigidInfo = { inner: Size; knife: Size; outer: Size };
const size = (length: number, width: number, depth: number): Size => ({ length, width, depth });

/** 360090. Inside the frame: a tray's wall, the frame's wall and their papers at each end; two trays less their floors. */
export const luxury360090Info = (L: number, W: number, H: number, t: number): RigidInfo => ({
    inner: size(L - 4 * t - 0.6, W - 4 * t - 0.6, 2 * H - 2 * t),
    knife: size(L, W, H),
    outer: size(L + 0.3, W + 0.3, 2 * H + t + 0.3),
});

/** 360130. The inside is between the side walls; the outside has a board more on every side. */
export const flipTop360130Info = (L: number, W: number, H: number, t: number): RigidInfo => ({
    inner: size(L - 2 * t, W, H),
    knife: size(L, W, H),
    outer: size(L + 2 * t, W + 2 * t, H + 2 * t),
});

/** 360151. Between the side walls, from the back wall to the flap, from the support board to the top. */
export const luxury360151Info = (L: number, W: number, H: number, t: number): RigidInfo => ({
    inner: size(L - 6 - 2 * t, W - 3 * t, H - 3 * t),
    knife: size(L, W, H),
    outer: size(L + 0.3, W + 0.3, H + 0.3),
});

/** 366012: the play of the lid round the tray, and the paper (mm). */
export const LID_366012_PLAY = 1.8;
export const PAPER_366012 = 0.15;
/**
 * The lid wrap's face: two boards and the play round the size, two boards and the paper round that, up to the hundredth.
 * Summed in this order it is 0.01 mm longer at 130 (143.96 in 3 mm board) and at 200.02, and not at 110, 130.17, 189, 279,
 * 500 or 1000, as Pacdora draws all of them (232 lengths, 29 December 2026). Keep the order.
 */
export const lidFace366012 = (side: number, t: number) => round(Math.ceil((2 * t + LID_366012_PLAY + side + 2 * t + PAPER_366012) / 0.01) * 0.01, 2);
/** 366012. The inside is the tray's floor and its walls' height; the lid's top board lies on those walls, three papers between and over them. */
export const boxWithLid366012Info = (L: number, W: number, H: number, t: number, face = lidFace366012): RigidInfo => ({
    inner: size(L, W, H),
    knife: size(L, W, H),
    outer: size(face(L, t), face(W, t), H + 2 * t + 3 * PAPER_366012),
});
/** The same for the size modes: without the odd 0.01 mm, so that a number typed comes back as it was typed (Outer 300 x 210 is 294.05 x 204.05 in 1 mm board). */
export const boxWithLid366012Modes = (L: number, W: number, H: number, t: number): RigidInfo =>
    boxWithLid366012Info(L, W, H, t, (side, board) => side + 4 * board + LID_366012_PLAY + PAPER_366012);
