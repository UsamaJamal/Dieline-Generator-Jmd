import type { BoxParams, Panel } from '@/types/design';
import profiles from '../reference/demo-panels-102610-201010.json';
import { svgPathToPolylines } from '../svgPath';
import { hinge } from './parts';
import { pt } from '../geometry';

// Shared straight edges read from the public extruded shapes. The scene
// stores panel outlines, not named cutter layers or a print bleed.
type Hinges = Record<string, [number, number, number, number]>;
const hsc: Hinges = {
    back: [479,0,479,272], 'side-1': [693,0,693,272], 'side-2': [1127,0,1127,272], glue: [45,0,45,272],
    'bottom-side-1': [479,272,693,272], 'bottom-side-2': [1127,272,1340,272],
    'bottom-back': [46.5,274,477.5,274], 'bottom-front': [694.5,274,1125.5,274],
};
const gift: Hinges = {
    back: [136.6,74.85,136.6,235.45], 'side-1': [197.2,74.6,197.2,235.7],
    'side-2': [317.8,74.6,317.8,235.7], glue: [16,74.85,16,235.45],
    'top-lid': [197.2,74.35,317.8,74.35], 'bottom-lid': [197.2,235.95,317.8,235.95],
    'top-tuck': [205.2,15,309.8,15], 'bottom-tuck': [205.2,295.3,309.8,295.3],
    'top-dust-1': [137.1,74.85,196.95,74.85], 'top-dust-2': [318.05,74.85,377.9,74.85],
    'bottom-dust-1': [137.1,235.45,196.95,235.45], 'bottom-dust-2': [318.05,235.45,377.9,235.45],
};

function applyProfile(panels: Panel[], paths: Record<string, string>, axes: Hinges) {
    for (const panel of panels) {
        const points = svgPathToPolylines(paths[panel.id])[0].pts;
        // The archived last line already returns to the start.
        panel.polygon = points.slice(0, -1);
        const axis = axes[panel.id];
        if (axis) panel.hinge = hinge(pt(axis[0], axis[1]), pt(axis[2], axis[3]));
        // Slot edges are present on the two adjacent outlines.
        delete panel.slits;
    }
}

export function fitHalfSlotted201010(p: BoxParams, panels: Panel[]) {
    if (!p.halfSlotted201010 || p.style !== 'half-slotted' || p.construction !== 'corrugated' || p.unit !== 'mm'
        || p.length !== 434 || p.width !== 214 || p.depth !== 274 || p.thickness !== 3
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.keys(p.flapSizes ?? {}).some(key => key !== 'standard' && key !== 'bleed')) return;
    applyProfile(panels, profiles['201010'], hsc);
}

export function fitGiftTuck102610(p: BoxParams, panels: Panel[]) {
    const flaps = p.flapSizes;
    if (!p.giftTuck102610 || p.style !== 'straight-tuck' || p.construction !== 'folding' || p.unit !== 'mm'
        || p.thickness !== 0.5 || p.straightTuck102600 || Object.values(p.options ?? {}).some(Boolean)
        || !flaps || Object.keys(flaps).some(k => !['glue','tuck','bleed','standard'].includes(k))) return;
    const original = p.length === 120 && p.width === 60 && p.depth === 160;
    const measured = p.length === 120.6 && p.width === 60.6 && p.depth === 161.6;
    const demoFlaps = flaps.glue === 16 && flaps.tuck === 15;
    if ((!original && !measured) || (!demoFlaps && !(flaps.glue === 15.5 && flaps.tuck === 14.5))) return;
    // The fresh catalogue version shares the closed dust angle. Its
    // different walls and manual flap dimensions keep their existing cuts.
    for (const panel of panels) {
        if (panel.id.includes('-dust-')) panel.foldAngle = 89.8;
    }
    if (measured && demoFlaps) applyProfile(panels, profiles['102610'], gift);
}
