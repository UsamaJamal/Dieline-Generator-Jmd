import type { BoxParams, DielineResult } from '@/types/design';
import { buckleMotion } from './buckleMotion';
import { earsMotion } from './earsMotion';
import { favorMotion } from './favorMotion';
import { toMm } from './geometry';
import { renovateMotion } from './renovateMotion';
import { sectionPath } from './sectionPath';
import { featureMotion, jointMotion, renovateHoles, stationMap, stations } from './sheetStations';
import { sleeveMotion } from './sleeveMotion';
import { squareMotion } from './squareMotion';

// GET die-line/svgs, manufacture mm, 2026-12-29. Each record retains the
// request ID. Bleed origin normalized once, cut includes holes and slits.
// Only blank sheets may use these flat measurements. Panel artwork, folding,
// custom flaps and previously saved documents retain their original frames.
const templates: Record<string, string> = {
    'buckle-lock-mailer': '156410',
    'sleeve-tuck-front': '150120',
    'flip-top-renovate': '157080',
    'flip-top-handle': '156200',
    'barbie-favor-112100': '112100',
    'double-ears-lid-base': '161013',
    'tuck-snap-lock': '156004',
    'fefco-0421': '150040',
    'divider-folds': '311030',
    'square-lid-base': '188260',
};
type Profile = { bounds: number[]; cut: number[][]; bleed: number[][]; folds: number[][]; rid: string };
type Drawing = Profile & { stocks: string[]; bleedMm: number };
export type Sections = Record<string, { size: number[]; calipers: Record<string, Drawing> }>;
export function hasAuditProfile(style: string) {
    return Object.hasOwn(templates, style);
}
export function auditSheet(data: Sections, params: BoxParams, stock: string, sheet: DielineResult) {
    const id = templates[params.style];
    const section = data[id];
    if (!section || Object.keys(params.flapSizes ?? {}).some((k) => k !== 'standard') || Object.values(params.options ?? {}).some(Boolean)) return;
    const dimensions = [params.length, params.width, params.depth].map((x) => toMm(x, params.unit));
    if (id === '156004') dimensions[2] = Math.min(dimensions[2], dimensions[1]);
    if (dimensions.some((v) => !Number.isFinite(v) || v <= 0)) return;
    const thickness = toMm(params.thickness, params.unit);
    const drawing = Object.entries(section.calipers).find(([t, d]) => Math.abs(thickness - Number(t)) < 0.00001 && d.stocks.includes(stock))?.[1];
    if (!drawing || drawing.bleedMm !== sheet.bleed) return;
    const target = [sheet.overallSize.width, sheet.overallSize.height];
    const same = dimensions.every((v, i) => Math.abs(v - section.size[i]) < 0.00001);
    // 311030 is fully parametric in divider-folds, including its strap arcs.
    if (id === '311030' && !same) return;
    const to = stations(id, dimensions, target, thickness);
    // Always project the single stock master. No custom drawings are
    // selected by size, including when a request is a regression fixture.
    const profile = { ...drawing, size: section.size };
    const offset = Math.max(...section.size.map((v, i) => Math.abs(v - dimensions[i]) / v));
    const from = stations(id, profile.size, profile.bounds, thickness);
    const identity = (v: number) => v;
    const project = {
        '112100': favorMotion,
        '157080': renovateMotion,
        '156410': buckleMotion,
        '150120': sleeveMotion,
        '161013': earsMotion,
        '188260': squareMotion,
    }[id];
    const result = offset > 1e-7 && project?.(profile, dimensions, target, thickness, drawing.bleedMm);
    if (result) {
        const point = (v: number) => Number(v.toFixed(6));
        return {
            ...sheet,
            cutPath: sectionPath(result.cut, identity, identity),
            bleedPath: sectionPath(result.bleed, identity, identity),
            creasePaths: result.folds.map(([x, y, u, v]) => `M${point(x)} ${point(y)} L${point(u)} ${point(v)}`),
            safePath: '',
            solidCreasePaths: undefined,
            dxfBleed: true,
            calibratedSize: false,
        };
    }
    if (offset > 0.3) return;
    const motion = featureMotion(id, profile.size, profile.bounds, dimensions, target);
    const moveX = motion ? motion.moveX : from && to ? stationMap(from[0], to[0]) : same ? identity : undefined;
    const moveY = motion ? motion.moveY : from && to ? stationMap(from[1], to[1]) : same ? identity : undefined;
    if (!moveX || !moveY) return;
    const coord = (v: number) => Number(v.toFixed(6));
    const vents = id === '157080' ? renovateHoles(profile.cut, profile.size, dimensions, thickness) : undefined;
    const joint = jointMotion(id, profile.size, profile.bounds, dimensions, target, thickness, profile.cut, profile.folds, moveX, moveY);
    const point = (x: number, y: number) => {
        const [u, v] = joint ? joint(x, y, 0) : [moveX(x), moveY(y)];
        return coord(u) + ' ' + coord(v);
    };
    return {
        ...sheet,
        cutPath: sectionPath(vents?.outline ?? profile.cut, moveX, moveY, joint) + (vents ? ' ' + sectionPath(vents.holes, identity, identity) : ''),
        creasePaths: profile.folds.map(([x, y, u, v]) => `M${point(x, y)} L${point(u, v)}`),
        bleedPath: sectionPath(profile.bleed, moveX, moveY, joint, drawing.bleedMm),
        safePath: '',
        solidCreasePaths: undefined,
        dxfBleed: true,
        calibratedSize: offset < 1e-7,
    };
}
