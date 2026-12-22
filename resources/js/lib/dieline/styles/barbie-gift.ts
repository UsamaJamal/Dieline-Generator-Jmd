import { measuredWindowAmpoule } from './measured-window-ampoule';
import type { BoxParams, DielineResult, Pt } from '../../../types/design';
import { bounds } from '../geometry';
import { buildDielineResult } from '../result';
import { roundedRect } from './options';
import { guideTuckInsertion, tuckEndPanels } from './tuck';
import { dims } from './parts';
import { resolveFlaps } from '../flaps';
import reference from '../reference/barbie-gift.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';

/** Windowed straight-tuck carton from the supplied gift-box DXF. */
export function generateBarbieGift(params: BoxParams): DielineResult {
    const tuckParams: BoxParams = {
        ...params,
        style: 'straight-tuck',
        options: { ...params.options, bottom: 'tuck' },
        flapSizes: { ...params.flapSizes, standard: true },
    };
    const panels = tuckEndPanels(tuckParams, 'straight');
    const measured = measuredWindowAmpoule(params, panels);
    if (measured) return measured;
    const face = panels.find((p) => p.id === 'front')!;
    const b = bounds([face.polygon]);
    const { D, W } = dims(params);
    guideTuckInsertion(panels, W);
    face.holes = [roundedRect(b.minX + b.width * .125, b.minY + D * (20 / 180), b.width * .75, D * (140 / 180), Math.min(6, b.width * .05))];
    const bleed = resolveFlaps(tuckParams).bleed;
    const result = buildDielineResult(panels, { bleed, tidyBleed: params.flapSizes?.bleed !== undefined });
    const hasCustomFlapSizes = Object.entries(params.flapSizes ?? {}).some(([key, value]) => key !== 'standard' && value !== undefined);
    if (hasCustomFlapSizes) return result;
    const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
    const back = part('back'), side1 = part('side-1'), front = part('front'), side2 = part('side-2');
    const sheet = bounds(result.panels.map((p) => p.polygon));
    const srcX = [30,46,166,226,346,405.5], dstX = [sheet.minX,back.minX,back.maxX,side1.maxX,front.maxX,side2.maxX];
    const srcY = [63,137.25,317.25,391.5], dstY = [sheet.maxY,front.maxY,front.minY,sheet.minY];
    const map = (p: Pt) => ({ x: interpolateReference(p.x,srcX,dstX), y: interpolateReference(p.y,srcY,dstY) });
    const entities=reference.entities as ReferenceEntity[];
    return {...result, cutPath:entities.filter((e)=>e.layer==='cuts').map((e)=>referencePath(e,map)).join(' '), creasePaths:entities.filter((e)=>e.layer==='folds').map((e)=>referencePath(e,map)), bleedPath:entities.filter((e)=>e.layer==='bleeds').map((e)=>referencePath(e,map)).join(' ')};
}
