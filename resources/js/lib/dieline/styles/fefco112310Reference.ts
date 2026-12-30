import type { BoxParams, DielineResult, Panel } from '@/types/design';
import materialReadings from '../reference/fefco-112310-materials.json';
import e2mmDxf from '../reference/fefco-112310-e-2mm.json';
import e320_15 from '../reference/fefco-112310-320x180x200-e-1.5mm.json';
import e320_2 from '../reference/fefco-112310-320x180x200-e-2mm.json';
import { svgPathToPolylines } from '../svgPath';
import { segmentToPath, toMm } from '../geometry';
import { measuredHandleSheet } from './measuredHandleSheet';
import { clamp, hinge } from './parts';

const order = ['HL','H','FR','F','FL','HT1','HT2','FT1','FT2','FRT','FLT','FRB','FLB','HB','FB'];
const profile: Parameters<typeof measuredHandleSheet>[1] = {
    arcSegments: 192,
    layout: { glue:[0,3], back:[1], 'side-1':[2,1], front:[3,5], 'side-2':[4,8],
        'top-back':[5,0], 'handle-back':[6,12], 'top-front':[7,7], 'handle-front':[8,13],
        'top-gable-1':[9,4], 'top-gable-2':[10,10], 'bottom-side-1':[11,6], 'bottom-side-2':[12,11],
        'bottom-back':[13,2], 'bottom-front':[14,9] },
    openings: { 'handle-back':2, 'top-gable-1':3, 'top-gable-2':4 },
    adjust(panel) {
        const front = panel('bottom-front'), tab = panel('bottom-front-tab'), points = front.polygon;
        front.polygon = [points[0], points[1], points.at(-2)!, points.at(-1)!];
        tab.polygon = points.slice(1, -1);
        tab.hinge = hinge(tab.polygon.at(-1)!, tab.polygon[0]);
        return [tab.hinge];
    },
};

const stockReadings: Record<string, [string, string]> = {
    'white-210g':['White Paperboard','210g'], 'white-250g':['White Paperboard','250g'],
    'white-300g':['White Paperboard','300g'], 'white-350g':['White Paperboard','350g'],
    'white-400g':['White Paperboard','400g'], 'white-custom':['White Paperboard','Custom white'],
    'kraft-190g':['Kraft Paperboard','190g'], 'kraft-250g':['Kraft Paperboard','250g'],
    'kraft-350g':['Kraft Paperboard','350g'], 'kraft-custom':['Kraft Paperboard','Custom kraft'],
    'art-200g':['Art Paper','200g'], 'art-350g':['Art Paper','350g'],
    'art-custom':['Art Paper','Custom art'],
    'corrugated-n':['Corrugated Board','N-flute'], 'corrugated-f':['Corrugated Board','F-flute'],
    'corrugated-e':['Corrugated Board','E-flute'], 'corrugated-b':['Corrugated Board','B-flute'],
    'corrugated-c':['Corrugated Board','C-flute'], 'corrugated-be':['Corrugated Board','BE-flute'],
    'corrugated-a':['Corrugated Board','A-flute'], 'corrugated-custom':['Corrugated Board','Custom corrugated'],
};

// Each reading represents one stock and thickness at the recorded manufacture size.
export function fefco112310Reference(params: BoxParams, panels: Panel[], fallback: DielineResult): DielineResult | undefined {
    if (params.style !== 'fefco-0217' || !params.measuredPaperPreset
        || params.unit !== 'mm'
        || (params.options?.bottom ?? 'snap-lock') !== 'snap-lock'
        || Object.entries(params.options ?? {}).some(([key, value]) => key !== 'bottom' && value !== undefined && value !== false)
        // A bleed-only change keeps the recorded cut/crease; any flap change leaves it.
        || Object.entries(params.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined)) return;
    const target = stockReadings[params.measuredEditorStock ?? ''];
    if (!target) return;
    const originalSize = params.length === 302 && params.width === 152 && params.depth === 182;
    const customSampleSize = params.length === 320 && params.width === 180 && params.depth === 200;
    if (customSampleSize && params.measuredEditorStock === 'corrugated-e'
        && (params.flapSizes?.bleed === undefined || params.flapSizes.bleed === 5)) {
        const row = params.thickness === 1.5 ? e320_15 : params.thickness === 2 ? e320_2 : undefined;
        if (row) return { ...fallback, cutPath: row.cutPath, creasePaths: row.creasePaths,
            bleedPath: row.bleedPath, overallSize: { width: 1044, height: params.thickness === 2 ? 495 : 495.5 },
            bleed: 5, dxfBleed: true };
    }
    if (!originalSize) return;
    // A second Pacdora DXF was exported at the E-flute upper limit. Keep its
    // actual cut, fold and bleed paths instead of reporting a corrected size
    // on top of the unrelated generic geometry.
    if (params.thickness === 2 && ['corrugated-e', 'corrugated-custom'].includes(params.measuredEditorStock ?? '')
        && (params.flapSizes?.bleed === undefined || params.flapSizes.bleed === 5)) {
        return { ...fallback, cutPath: e2mmDxf.cutPath, creasePaths: e2mmDxf.creasePaths,
            bleedPath: e2mmDxf.bleedPath, overallSize: e2mmDxf.overallSize,
            bleed: 5, dxfBleed: true };
    }
    // Recorded geometry depends on board thickness, not stock name: readings
    // at one thickness are identical across stocks (350g white, custom white
    // and custom kraft at 0.5 mm; C and BE at 4 mm; E and custom corrugated
    // at 1.5 mm). So a changeable stock edited to another recorded caliper
    // (F-flute at 1 mm, E-flute at 1.2 mm, custom corrugated at 3/4/5 mm,
    // custom paper at a recorded paper caliper) uses that thickness's
    // recorded drawing. Unrecorded thicknesses still fall back.
    const atThickness = materialReadings.filter(item => Math.abs(Number(item.inputs[3]) - params.thickness) <= 1e-6);
    const reading = atThickness.find(item => item.group === target[0] && item.name === target[1]) ?? atThickness[0];
    if (!reading || !reading.selected?.startsWith(reading.name) || !reading.cut || !reading.bleed
        || reading.faces.length !== 16 || reading.scores.length !== 15) return;
    const row = { ...reading, faces: order.map(id => reading.faces.find(face => face.id === 'knifeFace_' + id)!.d), bleedMm: 5 };
    const draw = measuredHandleSheet(row, profile);
    const toPath = (path: string, shift = 0) => svgPathToPolylines(path, { precise: true, arcSegments: 192 }).map(({ pts, closed }) =>
        pts.map((p, i) => `${i ? 'L' : 'M'}${p.x - shift},${p.y - shift}`).join(' ') + (closed ? ' Z' : '')).join(' ');
    const bleedValue = params.flapSizes?.bleed;
    const bleed = typeof bleedValue === 'number' && Number.isFinite(bleedValue) ? clamp(toMm(bleedValue, params.unit), 0, 10) : 5;
    const measured = draw(panels, bleed);
    const front = measured.panels.find(panel => panel.id === 'handle-front');
    if (front) front.holes = [svgPathToPolylines(reading.faces.find(face => face.id === 'knifeFace_FT3')!.d, { precise: true, arcSegments: 192 })[0].pts];
    const labels = [...reading.labels.matchAll(/(\d+(?:\.\d+)?) mm/g)].map(match => Number(match[1]));
    return { ...fallback, ...measured, cutPath: toPath(reading.cut),
        creasePaths: reading.scores.map(([x,y,u,v]) => segmentToPath({a:{x,y},b:{x:u,y:v}})),
        bleedPath: measured.bleedPath, bleed, dxfBleed: bleed > 0,
        overallSize: labels.length >= 2 ? { width:labels.at(-1)!, height:labels.at(-2)! } : measured.overallSize };
}
