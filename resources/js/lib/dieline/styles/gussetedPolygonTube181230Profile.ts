import type { BoxParams, FlapKey } from '@/types/design';
import { sizeToMm } from '../geometry';
import { dims } from './parts';
import {
    gussetedPolygonTubeRules, POLYGON_TUBE_SIDES, polygonTubeDust, polygonTubeDustMax, polygonTubeGlue, polygonTubeGlueAngleMax, polygonTubeGlueMax,
    type GussetedPolygonTubeBoard, type GussetedPolygonTubeRules,
} from './gussetedPolygonTubeDrawing';

/** The two flap sizes this box adds to the shared ones: how many walls it has, and the lean of the lid's glue flap. */
export const POLYGON_SIDES = 'polygonSides' as FlapKey;
export const LID_GLUE_ANGLE = 'lidGlueAngle' as FlapKey;

/** Pacdora's own limits for 181230, on 0.5 mm board (1 and 9999 typed in each field, 30 December 2026). */
export const GUSSETED_POLYGON_TUBE_LIMITS = { length: { min: 15, max: 2000 }, height: { min: 25, max: 2000 } } as const;

/** The thickness (mm) each stock with a range opens with when it is picked (30 December 2026). F-flute is 1 mm here, not 1.2. */
export const GUSSETED_POLYGON_TUBE_CALIPER: Record<string, number> = {
    'white-custom': 0.5, 'kraft-custom': 0.5, 'art-custom': 0.2, 'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1,
};

/**
 * What the board changes: the last wall is 0.5 narrower up to 0.59 mm and 1 narrower from 0.6 and on flute (custom white read at
 * 0.59 and 0.6), the bleed is 3 on paper of any thickness and 5 on flute (30 December 2026).
 */
export function gussetedPolygonTubeBoard(t: number, stock?: string): GussetedPolygonTubeBoard {
    const flute = stock ? stock.startsWith('corrugated-') : t > .8;
    return { t, last: flute || t >= .6 - 1e-9 ? 1 : .5, bleedMm: flute ? 5 : 3 };
}

/** Sets a size's limits and gives the size the box has: the customer's, or `base` (flapSpecs.ts). */
type Take = (key: FlapKey, base: number, min: number, max: number) => number;

/**
 * Pacdora's Details tab on 181230: number of sides 3 to 9, dust flap from 10, glue flap from 5 to 1 mm short of the last
 * wall, both glue flap angles 0 to 45 degrees or as far as the flap's height
 * allows, bleed 3 to 10 on paper and 5 to 10 on flute (its field takes 2, the drawing stays at 3 or 5). Every limit read by typing past it (30 December 2026).
 */
export function gussetedPolygonTubeFlaps(p: BoxParams, take: Take): GussetedPolygonTubeRules & { bleed: number } {
    const { L, D: H, t } = dims(p);
    const board = gussetedPolygonTubeBoard(t, p.measuredEditorStock);
    const sides = Math.round(take(POLYGON_SIDES, POLYGON_TUBE_SIDES.base, POLYGON_TUBE_SIDES.min, POLYGON_TUBE_SIDES.max));
    const rules = gussetedPolygonTubeRules(L, H, board, sides);
    const dustMax = polygonTubeDustMax(L, sides), glueMax = polygonTubeGlueMax(L, sides, board);
    const dust = take('dust', polygonTubeDust(L, sides), Math.min(10, dustMax), dustMax);
    const glue = take('glue', Math.min(polygonTubeGlue(L, board), glueMax), Math.min(5, glueMax), glueMax);
    const turned = (key: FlapKey, reach: number) => { const max = polygonTubeGlueAngleMax(reach, glue); return take(key, Math.min(15, max), 0, max); };
    const glueAngle = turned('glueAngle', H), lidGlueAngle = turned(LID_GLUE_ANGLE, L);
    return { ...rules, dust, glue, glueAngle, lidGlueAngle, bleed: take('bleed', board.bleedMm, board.bleedMm, 10) };
}

/** The box's own flap sizes, whatever the customer set among them. */
export function gussetedPolygonTubeOwnFlaps(p: BoxParams) {
    const angles: FlapKey[] = [POLYGON_SIDES, 'glueAngle', LID_GLUE_ANGLE];
    return gussetedPolygonTubeFlaps(p, (key, base, min, max) => {
        const typed = p.flapSizes?.[key];
        if (typed === undefined || typed === null || !Number.isFinite(Number(typed))) return base;
        return Math.min(Math.max(min, max), Math.max(min, angles.includes(key) ? Number(typed) : sizeToMm(Number(typed), p)));
    });
}

/** Pacdora's Info tab gives this box a Manufacture size only (length x height), no inside or outside. */
export function gussetedPolygonTubeSizes(L: number, H: number) {
    const size = { length: round2(L), width: round2(L), depth: round2(H) };
    return { inner: size, knife: size, outer: size, foldOffset: 0 };
}
const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;
