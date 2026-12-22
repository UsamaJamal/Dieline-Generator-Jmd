import { folder151011Stock } from './folder151011Stock';
import type { BoxParams, Design, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { pt, rect, polygonToPath } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * FEFCO 0410 five panel folder, laid out like Pacdora's (151011, its .ai at 300 × 200 × 50 mm in
 * 1.5 mm E-flute). Length runs across the sheet:
 *
 *   [flap][ back      ][flap]
 *   [side][ base      ][side]
 *   [flap][ front     ][flap]
 *    [flap][ lid     ][flap]
 *          [ lid front ]
 *
 * Going outwards the pieces step by the fold line offset, about a board: the back and front walls'
 * flaps fold that much inside the base's side walls, the lid's that much outside them. The slots
 * between the flaps end in rounds at the base's corners.
 */
const FIVE_PANEL_PROFILES = {
    '151011-manufacture-b3': { material: 'corrugated-b', thickness: 3 },
    '151011-manufacture-white350': { material: 'white-350g', thickness: 0.5 },
    '151011-manufacture-kraft350': { material: 'kraft-350g', thickness: 0.46 },
} as const;

/** An input evidence flag, not something the ordinary Inside-dimensions picker can infer. */
export function fivePanelProofFits(params: BoxParams, material?: Design['material'] | null): boolean {
    const proof = params.options?.fivePanelProfile;
    const expected = proof && FIVE_PANEL_PROFILES[proof];
    return !!expected && params.style === 'five-panel-folder' && params.construction === 'corrugated' &&
        params.unit === 'mm' && params.length === 300 && params.width === 200 && params.depth === 50 &&
        params.thickness === expected.thickness && (material === undefined || material === expected.material) &&
        !Object.values(params.flapSizes ?? {}).some((value) => value !== undefined);
}

export function generateFivePanelFolder(params: BoxParams): DielineResult {
    if (folder151011Stock(params)) return fivePanelFolderNet(params, true, true);
    const standard = fivePanelFolderNet(params, false);
    if (!fivePanelProofFits(params)) return standard;
    const measured = fivePanelFolderNet(params, true);
    return { ...standard, cutPath: measured.cutPath, creasePaths: measured.creasePaths, bleedPath: measured.bleedPath };
}

function fivePanelFolderNet(params: BoxParams, measured: boolean, library = false): DielineResult {
    const { L, W, D } = dims(params);
    const { foldOffset: o, slotRadius: defaultRadius, cornerFlap, lidDepth, lidFlap, bleed } = resolveFlaps(params);
    const r = measured && !library ? Math.min(1.5, 2 * o) : defaultRadius;
    const lower = measured ? o : r;
    const sideRelief = measured ? Math.max(0, r - o) : 0;
    const sideGap = measured && o < r ? Math.sqrt(r * r - (r - o) * (r - o)) : r;
    const lidTop = W + D;
    const lidEnd = lidTop + lidDepth;

    /**
     * A quarter of a slot's end, by the corner at (x, y): from the wall's crease `o` in from the
     * corner, to the point `r` up or down the base's edge. `sx` points into the box, `sy` away from the wall.
     */
    const slotEnd = (x: number, y: number, sx: 1 | -1, sy: 1 | -1, byWall = false): Pt[] => {
        if (o < 0.05) return [pt(x, y + sy * r)];
        const center = measured ? x + sx * (o - r) : x;
        // On the 400 × 120 × 80 profile the base face stops where the
        // relief reaches the side score. Its remaining arc belongs to the side.
        const a = library && byWall && sideRelief ? Math.acos(sideRelief / r) : Math.PI / 2;
        const count = measured ? 32 : 6;
        const out = Array.from({ length: count + 1 }, (_, i) => pt(
            center + sx * (measured ? r : o) * Math.cos(i * a / count),
            y + sy * r * Math.sin(i * a / count),
        ));
        if (measured && byWall && o > r) out.push(pt(x, y + sy * r));
        return out;
    };

    function sidePanel(x: number, out: number): Pt[] {
        if (!library || !sideRelief) return rect(Math.min(x + out * sideRelief, x + out * D), r, D - sideRelief, W - 2 * r);
        const start = Math.acos(sideRelief / r);
        const arc = (y: number, sy: number) => Array.from({ length: 17 }, (_, i) => {
            const angle = start + (Math.PI / 2 - start) * i / 16;
            return pt(x + out * (sideRelief - r * Math.cos(angle)), y + sy * r * Math.sin(angle));
        });
        const ring = [...arc(0, 1), pt(x + out * D, r), pt(x + out * D, W - r), ...arc(W, -1).reverse()];
        return out < 0 ? ring.reverse() : ring;
    }

    /** Left and right of the middle. */
    const sides = [
        { side: 'left', Side: 'Left', x: 0, out: -1, sx: 1 },
        { side: 'right', Side: 'Right', x: L, out: 1, sx: -1 },
    ] as const;

    /** The flaps on a wall's two ends, `slots` says which of its ends are cut by a slot. */
    const endFlaps = (wall: 'back' | 'front', top: number, bottom: number, slots: { top: boolean; bottom: boolean }): Panel[] =>
        sides.map(({ side, Side, x, out, sx }) => {
            const free = x + sx * o + out * cornerFlap;
            return {
                id: `${wall}-${side}`,
                name: `${wall === 'back' ? 'Back' : 'Front'} Flap ${Side}`,
                polygon: [
                    ...(slots.top ? slotEnd(x, top, sx, 1) : [pt(x + sx * o, top)]),
                    pt(free, slots.top ? top + r : top),
                    pt(free, slots.bottom ? bottom - r : bottom),
                    ...(slots.bottom ? slotEnd(x, bottom, sx, -1).reverse() : [pt(x + sx * o, bottom)]),
                ],
                hinge: hinge(pt(x + sx * o, top), pt(x + sx * o, bottom)),
                parentId: wall,
                foldAngle: 90,
                foldStage: [0, 0.22] as [number, number],
                side: 'inside' as const,
            };
        });

    const panels: Panel[] = [
        {
            id: 'base',
            name: 'Base',
            polygon: [...slotEnd(0, 0, 1, 1, true).reverse(), ...slotEnd(L, 0, -1, 1, true), ...slotEnd(L, W, -1, -1, true).reverse(), ...slotEnd(0, W, 1, -1, true)],
            foldAngle: 0,
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(o, -D, L - 2 * o, D),
            hinge: hinge(pt(o, 0), pt(L - o, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.42],
            side: 'outside',
        },
        ...endFlaps('back', -D, 0, { top: false, bottom: true }),
        ...sides.map(({ side, Side, x, out }): Panel => ({
            id: side,
            name: Side,
            polygon: sidePanel(x, out),
            hinge: hinge(pt(x, sideGap), pt(x, W - sideGap)),
            ...(!library && sideRelief > 0 ? { bends: [hinge(pt(x + out * sideRelief, r), pt(x + out * sideRelief, W - r))] } : {}),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        })),
        {
            id: 'front',
            name: 'Front',
            polygon: rect(o, W, L - 2 * o, D),
            hinge: hinge(pt(o, W), pt(L - o, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.42],
            side: 'outside',
        },
        ...endFlaps('front', W, lidTop, { top: true, bottom: true }),
        // The lid's flaps close outside the tray.
        {
            id: 'lid',
            name: 'Lid',
            polygon: [
                ...slotEnd(0, lidTop, 1, 1).reverse(),
                ...slotEnd(L, lidTop, -1, 1),
                pt(L + o, lidTop + r),
                pt(L + o, lidEnd - lower),
                pt(L, lidEnd - lower),
                pt(L, lidEnd),
                pt(0, lidEnd),
                pt(0, lidEnd - lower),
                pt(-o, lidEnd - lower),
                pt(-o, lidTop + r),
            ],
            hinge: hinge(pt(o, lidTop), pt(L - o, lidTop)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.68, 1],
            side: 'outside',
        },
        ...sides.map(({ side, Side, x, out }): Panel => ({
            id: `lid-${side}`,
            name: `Lid Flap ${Side}`,
            polygon: rect(out < 0 ? x - o - lidFlap : x + o, lidTop + r, lidFlap, lidDepth - r - lower),
            hinge: hinge(pt(x + out * o, lidTop + r), pt(x + out * o, lidEnd - lower)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.6, 0.9],
            stackLayer: -1,
            side: 'outside',
        })),
        {
            id: 'lid-front',
            name: 'Lid Overlap Panel',
            polygon: rect(0, lidEnd, L, lidFlap),
            hinge: hinge(pt(0, lidEnd), pt(L, lidEnd)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.6, 0.9],
            stackLayer: -1,
            side: 'outside',
        },
    ];

    const result = buildDielineResult(panels, { bleed, tidyBleed: params.flapSizes?.bleed !== undefined });
    if (library && bleed === 5) {
        // The print layer bridges each rounded slot using right-angle steps.
        const x = D + o - cornerFlap - bleed, y = D - o - lidFlap - bleed;
        const left = [
            pt(x, -bleed), pt(x, D + r - bleed), pt(-bleed, D + r - bleed),
            pt(-bleed, D + W - r + bleed), pt(x, D + W - r + bleed),
            pt(x, D + lidTop - r + bleed), pt(y, D + lidTop - r + bleed),
            pt(y, D + lidEnd - lower + bleed), pt(D - bleed, D + lidEnd - lower + bleed),
            pt(D - bleed, D + lidEnd + lidFlap + bleed),
        ];
        const right = left.map(p => pt(L + 2 * D - p.x, p.y));
        return { ...result, dxfBleed: true, bleedPath: polygonToPath([...right, ...left.reverse()]) };
    }
    if (library && !bleed) return { ...result, bleedPath: '' };
    return bleed > 0 ? { ...result, dxfBleed: true } : result;
}
