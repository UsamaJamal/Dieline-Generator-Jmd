/** Pacdora 181600 (tree-shaped holiday box): what its size decides, fitted to its drawings of 30 December 2026 (50 to 600 mm). */

/** The Details fields that follow the size: value, min and max, with Pacdora's codes. The board (0.2 to 3 mm read) moves only the lid's max. */
export function treeHolidaySpecs(L: number, W: number, H: number, t: number, neck = Math.round(L / 3)) {
    /** Where the opening for the trunk leaves the base: its half on either side (a leg). */
    const leg = (L - neck) / 2;
    // The slope's flap reaches at most the end of the leg, measured along the half angle at the base, on the body as on the lid.
    const within = (half: number, height: number) => (leg * height) / (Math.hypot(half, height) + half);
    // A tree wider than about its height is held lower than that. This is fitted to the 28 maxima read (within 0.03 mm), not derived.
    const flat = (W * L) / (3 * Math.hypot(L / 2, W) + 2.764 * L - 1.2904 * W);
    const most = Math.min(within(L / 2, W), within(L / 2 + 1, W + 2), flat);
    const second = Math.min(15, neck / 2);
    return {
        /** L1: the opening of the trunk in the tree's base line. */
        neck: [Math.round(L / 3), 10, 0.8 * L],
        /** L2: the trunk's end. */
        trunk: [Math.min(1.5 * neck, Math.max(neck, Math.round(1.2 * neck))), neck, 1.5 * neck],
        /** W1: how far the trunk stands out. */
        depth: [30, 15, W],
        /** TD: the lid's height. */
        lid: [30, 10, H + 2 * Math.min(t, 0.8)],
        /** G: the glue flap. Its max was under 30 at 50 x 50 only (25), taken as half the height of the tree. */
        glue: [15, 10, Math.min(30, W / 2)],
        /** G1: the glue flaps on the slopes and the base's legs. */
        first: [Math.min(15, most), Math.min(10, most), most],
        /** G2: the glue flaps round the trunk. */
        second: [second, Math.min(second, Math.max(10, Math.round(L / 15) / 2)), second],
    } as const;
}

/** The space between the pieces on the sheet. Its steps lie somewhere between 90 and 108, 198 and 210.7, 450 and 540 mm long. */
export const treeHolidayGap = (L: number) => (L <= 100 ? 10 : L <= 200 ? 15 : L <= 500 ? 30 : 40);
