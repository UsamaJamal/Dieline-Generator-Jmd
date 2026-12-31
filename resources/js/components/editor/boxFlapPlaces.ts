import { bounds, centroid, flapGroups, resolveFlaps } from '@/lib/dieline';
import { cakeGableKnob } from '@/lib/dieline/flapSpecs';
import { dims, fluteMeasured } from '@/lib/dieline/styles/parts';
import { flipTopFolioSheet } from '@/lib/dieline/styles/flip-top-folio';
import { fefco0471Sheet } from '@/lib/dieline/styles/fefco-0471';
import { flipTopFixed150440Details, flipTopFixedBleed, flipTopFixedSet } from '@/lib/dieline/styles/flipTopFixed150440Profile';
import { flipTopFixedDrawing } from '@/lib/dieline/styles/flipTopFixedDrawing';
import { lockEndDrawing, type LockEndRules } from '@/lib/dieline/styles/lockEnd203010Drawing';
import { LOCK_END_KEYS, lockEnd203010Details } from '@/lib/dieline/styles/lockEnd203010Profile';
import { snap153080Row } from '@/lib/dieline/styles/snap153080Profile';
import { flipTop158230FlapLabelAnchors, FLIP_TOP_158230_FLAP_GROUPS } from '@/lib/dieline/styles/flip-top-158230';
import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '@/types/design';
import { clearFlapPlaces } from './clearFlapPlaces';

/**
 * Where a flap size goes on the sheet: its number, and the arrow it measures or a lead `to` its feature. `font` and
 * `thin` draw one number smaller and finer than the rest, for a box whose flaps are close together.
 */
export type FlapPlace = { at: Pt; line?: { a: Pt; b: Pt }; to?: Pt; via?: Pt; alsoTo?: Pt; font?: number; thin?: boolean };
/** A label up to this many font sizes wide, from its middle, has room beside the sheet; a longer one, in inches, has not. */
const BESIDE_SHEET = 2.6;

/** The bleed of an upright edge, outwards of it (`s` 1 = right): its label beside the sheet, or a long one under the arrow. */
export function bleedPlace(x: number, s: number, bleed: number, y: number, half: number, font: number): FlapPlace {
    const out = x + s * bleed;
    const at = half > font * BESIDE_SHEET ? { x: out, y: y + font * 1.6 } : { x: out + s * (half + font * 0.6), y };
    return { at, ...(bleed ? { line: { a: { x: Math.min(x, out), y }, b: { x: Math.max(x, out), y } } } : {}) };
}

export type FlapPlaces = Partial<Record<FlapKey, () => FlapPlace | null>>;

/**
 * Where the flap sizes of the boxes in lib/dieline/flapSpecs.ts (and a tuck carton's hang tab and
 * auto lock bottom) are shown on the dieline, seen from the outside. `font` is the numbers' size and
 * `half` half the width of one's label (mm).
 */
export function boxFlapPlaces(result: DielineResult, params: BoxParams, font: number, half: (key: FlapKey) => number): FlapPlaces {
    if (params.rigidCoreProfile === 36201105) {
        const panel = (id: string) => result.panels.find((q) => q.id === id);
        const box = (id: string) => { const p = panel(id); return p ? bounds([p.polygon]) : null; };
        const across = (b: ReturnType<typeof box>, y?: number): FlapPlace | null => b ? {
            at: { x: (b.minX + b.maxX) / 2, y: (y ?? (b.minY + b.maxY) / 2) - font * 1.25 },
            line: { a: { x: b.minX, y: y ?? (b.minY + b.maxY) / 2 }, b: { x: b.maxX, y: y ?? (b.minY + b.maxY) / 2 } },
        } : null;
        const down = (b: ReturnType<typeof box>): FlapPlace | null => b ? {
            at: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 },
            line: { a: { x: (b.minX + b.maxX) / 2, y: b.minY }, b: { x: (b.minX + b.maxX) / 2, y: b.maxY } },
        } : null;
        const liner = box('liner-base');
        return {
            glue: () => across(box('sleeve-tab-1')),
            tuck: () => down(box('sleeve-top-flap')),
            dust: () => down(box('drawer-top-tab')),
            bleed: () => liner ? bleedPlace(liner.minX, -1, 3, (liner.minY + liner.maxY) / 2, half('bleed'), font) : null,
        };
    }
    if (params.flipTop158230) {
        // Labels on their own flap from generator anchors; window X/Y split.
        const anchors = flipTop158230FlapLabelAnchors(params.length, params.width, params.depth, params.thickness);
        const places: FlapPlaces = {};
        for (const g of FLIP_TOP_158230_FLAP_GROUPS) for (const f of g.fields) {
            const a = anchors[f.key]; if (!a) continue;
            const dy = f.key === 'windowX' ? -font * 1.6 : f.key === 'windowY' ? font * 1.6 : 0;
            places[f.key as FlapKey] = () => ({ at: { x: a.x, y: a.y + dy }, to: a });
        }
        places.bleed = () => bleedPlace(result.overallSize.width, 1, result.bleed ?? 3, result.overallSize.height / 2, half('bleed'), font);
        return places;
    }
    if (params.tuckBottle110430) {
        // Pacdora 110430 panels: wall-1..4, glue, dust-1/3, holder, tuck, bottom-*.
        const mm = resolveFlaps(params);
        const panel = (id: string) => result.panels.find((q) => q.id === id);
        const box = (id: string) => { const q = panel(id); return q ? bounds([q.polygon]) : null; };
        const at = (x: number, y: number): Pt => ({ x, y });
        const span = (a: Pt, b: Pt, label: Pt): FlapPlace => ({ at: label, line: { a, b } });
        const across = (x0: number, x1: number, y: number): FlapPlace =>
            span(at(x0, y), at(x1, y), at((x0 + x1) / 2, y - font * 1.25));
        const down = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace =>
            span(at(x, y0), at(x, y1), at(x + half(key) + font, (y0 + y1) / 2));
        const leadTo = (key: FlapKey, x: number, y: number, dx: number, dy: number) => () =>
            ({ at: at(x + dx * (half(key) + font), y + dy * font), to: at(x, y) });
        const glue = box('glue'), holder = box('holder'), tuck = box('tuck');
        // Square: dust-1/3, major-1/3, minor-2/4. Rectangular (L>W) flap order
        // rotates: dust-2/4, major-2/4, minor-1/3 — labels follow their own flap.
        const dust = box('dust-1') ?? box('dust-2');
        const major = box('bottom-major-1') ?? box('bottom-major-2');
        const minor = box('bottom-minor-2') ?? box('bottom-minor-1');
        const rect = !box('dust-1');
        const wallMajor = box(rect ? 'wall-2' : 'wall-1'), wallMinor = box(rect ? 'wall-1' : 'wall-2');
        const wall1 = wallMajor, wall2 = wallMinor;
        if (!glue || !holder || !tuck || !dust || !major || !minor || !wall1 || !wall2) return {};
        const hole = panel('holder')?.holes?.[0] ? bounds(panel('holder')!.holes!) : holder;
        const cx = (hole.minX + hole.maxX) / 2, cy = (hole.minY + hole.maxY) / 2;
        const downLeft = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace =>
            span(at(x, y0), at(x, y1), at(x - half(key) - font * 0.6, (y0 + y1) / 2));
        return {
            glue: () => across(glue.minX, glue.maxX, (glue.minY + glue.maxY) / 2),
            bottleGT: leadTo('bottleGT', glue.minX, glue.minY, -1, -1.6),
            bottleC: () => down('bottleC', tuck.minX + tuck.width * 0.45, tuck.minY, tuck.minY + mm.bottleC),
            bottleE: leadTo('bottleE', tuck.minX + mm.bottleCX + 0.5, tuck.minY + mm.bottleC - mm.bottleY, -1.15, -1.7),
            bottleCR: leadTo('bottleCR', tuck.minX + mm.bottleCX + 0.5 + mm.bottleCR * 0.3, tuck.minY + mm.bottleCR * 0.3, 1.15, -1.7),
            bottleCX: () => across(tuck.maxX - mm.bottleCX, tuck.maxX, tuck.minY + mm.bottleC),
            bottleY: leadTo('bottleY', tuck.minX + mm.bottleCX + 0.5, tuck.minY + mm.bottleC - mm.bottleY / 2, -1.15, 1.9),
            bottleB1: () => down('bottleB1', major.minX + major.width * 0.3, major.maxY - mm.bottleB1, major.maxY),
            bottleBT: leadTo('bottleBT', major.minX + 5, major.maxY - 4, -1.1, 2.2),
            bottleBY1: leadTo('bottleBY1', wall1.maxX - mm.bottleBY1, wall1.maxY + mm.bottleBY1, 1.1, 3.4),
            bottleBR1: leadTo('bottleBR1', major.maxX - 9, major.maxY - 2, 1.1, 2.2),
            bottleBX1: leadTo('bottleBX1', wall2.minX + mm.bottleBX1, wall2.maxY, -1.1, 1.9),
            bottleBX2: leadTo('bottleBX2', Math.max(major.minX + 4, major.maxX - 44), minor.maxY, -0.4, 4.6),
            bottleBT2: () => across(Math.max(minor.minX, minor.maxX - mm.bottleBT2), minor.maxX, minor.maxY),
            bottleBR: leadTo('bottleBR', minor.minX + 1, minor.maxY - 2, -1.15, 2.2),
            bottleSA: leadTo('bottleSA', minor.minX + 1, wall2.maxY + mm.bottleSA, -1.15, 0.4),
            bottleNX: leadTo('bottleNX', minor.minX + Math.min(25, minor.width / 3), minor.maxY - mm.bottleNX, 0.9, 4.6),
            bottleR: leadTo('bottleR', wall2.minX + mm.bottleR, wall2.minY - mm.bottleR, -1.1, -1.7),
            bottleBT3: leadTo('bottleBT3', major.maxX - 5, wall1.maxY + 11, 1.25, 1.4),
            bottleBT4: () => across(wall1.minX, Math.min(wall1.maxX, wall1.minX + mm.bottleBT4 - 5.5), minor.maxY),
            bottleD1: () => down('bottleD1', holder.maxX - font * 1.2, holder.maxY - mm.bottleD1, holder.maxY),
            bottleW2: () => downLeft('bottleW2', holder.minX + font * 1.2, holder.minY, holder.minY + mm.bottleW2),
            bottleR1: () => span(at(cx, cy), at(cx + mm.bottleR1, cy), at(cx + mm.bottleR1 / 2, cy - font * 1.25)),
            bottleR2: leadTo('bottleR2', holder.maxX - mm.bottleR2 * 0.3, holder.minY + mm.bottleR2 * 0.3, 1.1, -1.7),
            bottleR3: () => span(at(cx, cy), at(cx, cy - mm.bottleR3), at(cx - half('bottleR3') - font * 0.6, cy - mm.bottleR3 / 2)),
            bottleA: () => down('bottleA', dust.minX + dust.width * 0.3, dust.minY, dust.maxY),
            bottleATT: leadTo('bottleATT', dust.minX + 4, dust.minY + 5, -1.15, -1.7),
            bottleAR: leadTo('bottleAR', dust.minX + 9, dust.minY + 1, 1.1, -1.9),
            bleed: () => bleedPlace(result.overallSize.width, 1, mm.bleed, result.overallSize.height / 2, half('bleed'), font),
        };
    }
    if (params.style === 'rigid-double-door-open') {
        const mm = resolveFlaps(params);
        const panel = (id: string) => result.panels.find((q) => q.id === id);
        const at = (x: number, y: number): Pt => ({ x, y });
        const span = (a: Pt, b: Pt, label: Pt): FlapPlace => ({ at: label, line: { a, b } });
        const turnIn = (id: string, key: 'doorInnerTurnIn' | 'doorOuterTurnIn'): FlapPlace | null => {
            const p = panel(id);
            if (!p?.hinge || !p.creases?.length) return null;
            const b = bounds([p.polygon]);
            const x = (b.minX + b.maxX) / 2;
            const crease = p.creases[0].a.y;
            return span(at(x, crease), at(x, crease - mm[key]), at(x + half(key) + font, crease - mm[key] / 2));
        };
        const ear = (id: string, key: 'doorInnerEar' | 'doorOuterEar'): FlapPlace | null => {
            const p = panel(id);
            if (!p?.hinge) return null;
            const b = bounds([p.polygon]);
            const x = p.hinge.a.x;
            const y = b.minY + b.height * 0.32;
            return span(at(x - mm[key], y), at(x, y), at(x - mm[key] / 2, y - font * 1.3));
        };
        const tab = panel('connect-left-tab');
        const tabBox = tab && bounds([tab.polygon]);
        const bleedOn = panel('base-lining-left') ?? panel('lid-lining-left') ?? panel('connect-left-tab') ?? panel('connect-right-tab');
        const bleedBox = bleedOn && bounds([bleedOn.polygon]);
        return {
            doorInnerTurnIn: () => turnIn('base-lining-back', 'doorInnerTurnIn'),
            doorInnerEar: () => ear('base-ear-back-left', 'doorInnerEar'),
            doorOuterTurnIn: () => turnIn('lid-flap-back', 'doorOuterTurnIn'),
            doorOuterEar: () => ear('lid-wing-right-back-ear', 'doorOuterEar'),
            doorConnectionFlap: () => {
                if (!tabBox) return null;
                const y = (tabBox.minY + tabBox.maxY) / 2;
                return span(at(tabBox.minX, y), at(tabBox.maxX, y), at((tabBox.minX + tabBox.maxX) / 2, y - font * 1.3));
            },
            glueAngle: () => tabBox ? { at: at(tabBox.minX - half('glueAngle') - font, tabBox.minY - font * 1.8),
                to: at((tabBox.minX + tabBox.maxX) / 2, tabBox.minY + (mm.doorConnectionFlap - 2) * Math.tan(mm.glueAngle * Math.PI / 180) / 2) } : null,
            bleed: () => bleedBox ? bleedPlace(bleedBox.minX, -1, mm.bleed, (bleedBox.minY + bleedBox.maxY) / 2, half('bleed'), font) : null,
        };
    }
    if (params.style === 'long-sleeve-drawer') {
        // 360210: sleeve length across its floor face, turn-in / wing / seam on
        // the interior wrap, sheet gap in the grid row gap under it.
        const mm = resolveFlaps(params);
        const box = (id: string) => {
            const p = result.panels.find((q) => q.id === id);
            return p ? bounds([p.polygon]) : null;
        };
        const sleeveFace = box('sleeve-face-3');
        const turnIn = box('drawer-turnin-2');
        const wing = box('drawer-wing-1');
        const seam = box('drawer-seam');
        const end = box('drawer-end');
        const drawerParts = result.panels.filter((q) => q.part === 'drawer');
        const drawerBottom = drawerParts.length ? Math.max(...drawerParts.map((q) => bounds([q.polygon]).maxY)) : 0;
        const drawerRight = drawerParts.length ? Math.max(...drawerParts.map((q) => bounds([q.polygon]).maxX)) : 0;
        const across = (x0: number, x1: number, y: number): FlapPlace => ({
            at: { x: (x0 + x1) / 2, y: y - font * 1.25 }, line: { a: { x: x0, y }, b: { x: x1, y } },
        });
        const down = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace => ({
            at: { x: x + half(key) + font, y: (y0 + y1) / 2 }, line: { a: { x, y: y0 }, b: { x, y: y1 } },
        });
        return {
            outerLength: () => sleeveFace ? across(
                sleeveFace.minX + (sleeveFace.width - mm.outerLength) / 2,
                sleeveFace.minX + (sleeveFace.width + mm.outerLength) / 2,
                sleeveFace.minY + sleeveFace.height * 0.3,
            ) : null,
            tab: () => turnIn ? across(turnIn.minX, turnIn.minX + mm.tab, turnIn.minY + turnIn.height / 2) : null,
            wing: () => wing ? across(wing.maxX - mm.wing, wing.maxX, wing.minY + wing.height * 0.55) : null,
            glue: () => seam ? down('glue', seam.minX + seam.width * 0.2, seam.minY, seam.minY + mm.glue) : null,
            partGap: () => down('partGap', drawerRight - font * 2, drawerBottom + 8, drawerBottom + 8 + mm.partGap),
            bleed: () => end ? bleedPlace(end.maxX, 1, mm.bleed, (end.minY + end.maxY) / 2, half('bleed'), font) : null,
        };
    }
    if (params.style === 'rigid-lid-base' && params.rigidCoreProfile === 36601008) {
        // Blue Details numbers on the wraps: turn-in on the base back turn-in,
        // ear width on its corner ear, bleed beside the lid wrap.
        const mm = resolveFlaps(params);
        const panel = (id: string) => result.panels.find((q) => q.id === id);
        const at = (x: number, y: number): Pt => ({ x, y });
        const turnPanel = panel('base-turnin-back');
        const earPanel = panel('base-ear-back-left');
        const lidRight = panel('lid-right');
        return {
            handCreamTurnIn: () => {
                if (!turnPanel?.creases?.length) return null;
                const b = bounds([turnPanel.polygon]);
                const x = (b.minX + b.maxX) / 2;
                const crease = turnPanel.creases[0].a.y;
                return { at: at(x + half('handCreamTurnIn') + font, crease - mm.handCreamTurnIn / 2),
                    line: { a: at(x, crease), b: at(x, crease - mm.handCreamTurnIn) } };
            },
            handCreamEar: () => {
                if (!earPanel?.hinge) return null;
                const b = bounds([earPanel.polygon]);
                const x = earPanel.hinge.a.x;
                const y = b.minY + b.height * 0.35;
                return { at: at(x - mm.handCreamEar / 2, y - font * 1.3),
                    line: { a: at(x - mm.handCreamEar, y), b: at(x, y) } };
            },
            bleed: () => {
                if (!lidRight) return null;
                const b = bounds([lidRight.polygon]);
                return bleedPlace(b.maxX, 1, mm.bleed, (b.minY + b.maxY) / 2, half('bleed'), font);
            },
        };
    }
    if (params.style === 'rigid-vslot-frame') {
        // 36018006: blue Details numbers on the wraps - tray turn-in and ear
        // on the bottom wrap, frame turn-in and end flap on the left frame
        // wrap, bleed beside the top wrap.
        const mm = resolveFlaps(params);
        const panel = (id: string) => result.panels.find((q) => q.id === id);
        const at = (x: number, y: number): Pt => ({ x, y });
        const turnPanel = panel('base-turnin-front');
        const earPanel = panel('base-ear-front-left');
        const frameTurn = panel('sleeve-a-turnin-long');
        const endFlap = panel('sleeve-a-end-long');
        const lidRight = panel('lid-right');
        return {
            vslotTurnIn: () => {
                if (!turnPanel?.creases?.length) return null;
                const b = bounds([turnPanel.polygon]);
                const x = (b.minX + b.maxX) / 2;
                const crease = turnPanel.creases[0].a.y;
                return { at: at(x + half('vslotTurnIn') + font, crease + mm.vslotTurnIn / 2),
                    line: { a: at(x, crease), b: at(x, crease + mm.vslotTurnIn) } };
            },
            vslotEar: () => {
                if (!earPanel?.hinge) return null;
                const b = bounds([earPanel.polygon]);
                const x = earPanel.hinge.a.x;
                const y = b.minY + b.height * 0.55;
                return { at: at(x - mm.vslotEar / 2, y - font * 1.3),
                    line: { a: at(x - mm.vslotEar, y), b: at(x, y) } };
            },
            vslotFrameTurnIn: () => {
                if (!frameTurn?.creases?.length) return null;
                const b = bounds([frameTurn.polygon]);
                const x = (b.minX + b.maxX) / 2;
                const crease = frameTurn.creases[0].a.y;
                return { at: at(x + half('vslotFrameTurnIn') + font, crease - mm.vslotFrameTurnIn / 2),
                    line: { a: at(x, crease), b: at(x, crease - mm.vslotFrameTurnIn) } };
            },
            vslotEndFlap: () => {
                if (!endFlap?.hinge) return null;
                const b = bounds([endFlap.polygon]);
                const x = endFlap.hinge.a.x;
                const y = (b.minY + b.maxY) / 2;
                return { at: at(x - mm.vslotEndFlap / 2, y - font * 1.3),
                    line: { a: at(x - mm.vslotEndFlap, y), b: at(x, y) } };
            },
            bleed: () => {
                if (!lidRight) return null;
                const b = bounds([lidRight.polygon]);
                return bleedPlace(b.maxX, 1, mm.bleed, (b.minY + b.maxY) / 2, half('bleed'), font);
            },
        };
    }
    if (params.style === 'double-snap-lock') {
        const f = resolveFlaps(params);
        const { L, W, D } = dims(params);
        const { width, height } = result.overallSize;
        const right = width / 2 + W / 2;
        const top = (height - L) / 2;
        const front = right - W / 2;
        const lockLeft = front - (f.lockSpacing + f.lockTab) / 2;
        const snap = snap153080Row(params);
        const slotTop = snap && 'slotTop' in snap ? snap.slotTop : top;
        const earX = right + D;
        const across = (x0: number, x1: number, y: number): FlapPlace => ({
            at: { x: (x0 + x1) / 2, y: y - font * 1.25 }, line: { a: { x: x0, y }, b: { x: x1, y } },
        });
        const down = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace => ({
            at: { x: x + half(key) + font, y: (y0 + y1) / 2 }, line: { a: { x, y: y0 }, b: { x, y: y1 } },
        });
        return {
            dust: () => down('dust', right + D / 2, top - D - f.dust, top - D),
            lockTab: () => across(lockLeft, lockLeft + f.lockTab, top),
            lockSpacing: () => across(front - f.lockSpacing / 2, front + f.lockSpacing / 2, top - font * 3),
            slot: () => down('slot', lockLeft, slotTop, slotTop + f.slot),
            innerWall: () => across(earX, earX + f.innerWall, height / 2 - font * 2),
            bleed: () => bleedPlace(width, 1, f.bleed, height / 2, half('bleed'), font),
        };
    }
    if (params.options?.sleeveFoodBox) {
        // Sleeve food 128060 has no rim/ear panels: the 128022 gift-sleeve places
        // below would crash on them. Its own sizes sit on the tray end flap,
        // inner wall and finger flap, and on the sleeve band and glue flap.
        const mm = resolveFlaps(params);
        const panels = new Map(result.panels.map((q) => [q.id, q]));
        const part = (id: string) => {
            const panel = panels.get(id);
            if (!panel) return null;
            const b = bounds([panel.polygon]);
            return { ...b, panel, midX: (b.minX + b.maxX) / 2, midY: (b.minY + b.maxY) / 2 };
        };
        const [tab, inner, base, top, front, glue] = ['tab-left', 'inner-left', 'base', 'sleeve-top', 'sleeve-front', 'sleeve-glue'].map(part);
        if (!tab || !inner || !base || !top || !front || !glue) return {};
        const p = (x: number, y: number): Pt => ({ x, y });
        const across = (x0: number, x1: number, y: number, dy = font * 1.3): FlapPlace => ({ at: p((x0 + x1) / 2, y + dy), line: { a: p(x0, y), b: p(x1, y) } });
        const down = (key: FlapKey, x: number, y0: number, y1: number, s = 1): FlapPlace => ({ at: p(x + s * (half(key) + font * 0.6), (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) } });
        const holePts = (base.panel.slits ?? []).flatMap((s) => [s.a, s.b]).filter((q) => q.x < base.midX);
        const hole = holePts.length ? { minX: Math.min(...holePts.map((q) => q.x)), maxX: Math.max(...holePts.map((q) => q.x)), minY: Math.min(...holePts.map((q) => q.y)), maxY: Math.max(...holePts.map((q) => q.y)) } : null;
        return {
            endFlap: () => across(tab.minX, tab.maxX, tab.midY, -font * 1.3),
            innerWall: () => across(inner.minX, inner.maxX, inner.midY),
            holeSize: () => (hole ? down('holeSize', hole.minX, hole.minY, hole.maxY) : null),
            slotWidth: () => (hole ? across(hole.minX, hole.maxX, hole.minY, -font * 1.3) : null),
            foldOffset: () => ({ at: p(base.minX + half('foldOffset') + font, base.minY - font * 1.3), to: p(base.minX, base.minY) }),
            outerLength: () => across(top.minX, top.maxX, top.minY + font * 0.5),
            outerWidth: () => ({ ...down('outerWidth', top.midX, top.minY, top.maxY, -1), at: p(top.midX - half('outerWidth') - font * 0.6, top.midY + font * 2) }),
            outerHeight: () => down('outerHeight', front.midX, front.minY, front.maxY),
            glue: () => down('glue', glue.minX + glue.width * 0.12, glue.minY, glue.maxY),
            glueAngle: () => ({ at: p(glue.maxX - half('glueAngle') - font * 1.4, glue.minY - font * 1.8), to: p(glue.maxX - (mm.glue * Math.tan((mm.glueAngle * Math.PI) / 180)) / 2, glue.midY) }),
            bleed: () => bleedPlace(top.maxX, 1, mm.bleed, top.midY, half('bleed'), font),
        };
    }
    if (params.style === 'inserts-dividers' && params.options?.inserts310370) {
        // 310370 has none of the generic divider's glue/lock panels: its sizes
        // sit on the centre panel (W2), top end flap (C), bottom flap (W4),
        // the round opening (r) and the top flap's 0.5 mm offset. Every panel
        // is guarded, so a missing piece hides its label instead of crashing.
        const mm = resolveFlaps(params);
        const { width, height } = result.overallSize;
        const part = (id: string) => {
            const panel = result.panels.find((q) => q.id === id);
            if (!panel) return null;
            const b = bounds([panel.polygon]);
            return { ...b, panel, midX: (b.minX + b.maxX) / 2, midY: (b.minY + b.maxY) / 2 };
        };
        const centre = part('centre'), topEnd = part('flap-top-end'), bottom = part('flap-bottom'), strip = part('strip-1');
        const hole = strip?.panel.holes?.[0] ? bounds([strip.panel.holes[0]]) : null;
        const p = (x: number, y: number): Pt => ({ x, y });
        const across = (x0: number, x1: number, y: number): FlapPlace => ({
            at: p((x0 + x1) / 2, y - font * 1.25), line: { a: p(x0, y), b: p(x1, y) },
        });
        const down = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace => ({
            at: p(x - (half(key) + font * 0.6), (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) },
        });
        return {
            linerHeight: () => centre ? across(centre.midX - mm.linerHeight / 2, centre.midX + mm.linerHeight / 2, centre.minY + font * 2.5) : null,
            endFlap: () => topEnd ? down('endFlap', topEnd.minX, topEnd.minY, topEnd.minY + mm.endFlap) : null,
            innerWall: () => bottom ? down('innerWall', bottom.minX, bottom.minY, bottom.minY + mm.innerWall) : null,
            holeRadius: () => hole ? {
                at: p((hole.minX + hole.maxX) / 2, (hole.minY + hole.maxY) / 2),
                line: { a: p((hole.minX + hole.maxX) / 2, (hole.minY + hole.maxY) / 2), b: p(hole.maxX, (hole.minY + hole.maxY) / 2) },
            } : null,
            foldOffset: () => centre ? {
                at: p(centre.minX + mm.foldOffset + half('foldOffset') + font, centre.minY - font * 1.3),
                to: p(centre.minX + mm.foldOffset, centre.minY),
            } : null,
            bleed: () => bleedPlace(width, 1, mm.bleed, height / 2, half('bleed'), font),
        };
    }
    if (params.style === 'inserts-dividers') {
        const mm = resolveFlaps(params);
        const { L } = dims(params);
        const { width, height } = result.overallSize;
        const mid = mm.glue + L;
        const band = mm.lockOffset;
        const across = (x0: number, x1: number, y: number): FlapPlace => ({
            at: { x: (x0 + x1) / 2, y: y + font * 1.25 },
            line: { a: { x: x0, y }, b: { x: x1, y } },
        });
        const x = mid - mm.lockTab;
        return {
            glue: () => across(0, mm.glue, height / 2),
            glueAngle: () => ({ at: { x: 0, y: -font * 1.5 }, to: { x: mm.glue / 2, y: mm.glue * Math.tan((mm.glueAngle * Math.PI) / 180) / 2 } }),
            lockTab: () => across(x, mid, band),
            lock: () => across(mid, mid + mm.lock, band),
            lockOffset: () => ({ at: { x: x - half('lockOffset') - font, y: band / 2 }, line: { a: { x, y: 0 }, b: { x, y: band } } }),
            bleed: () => bleedPlace(width, 1, mm.bleed, height / 2, half('bleed'), font),
        };
    }
    if (params.style === 'divider-monolithic') {
        const mm = resolveFlaps(params);
        const { width, height } = result.overallSize;
        return { bleed: () => bleedPlace(width, 1, mm.bleed, height * 0.75, half('bleed'), font) };
    }
    if (params.style === 'divider-folds') {
        // 311030: corner flap across the front-left corner, centre band across
        // the middle strip, bleed at the right edge.
        const mm = resolveFlaps(params);
        const { L, D, t } = dims(params);
        const { width, height } = result.overallSize;
        // Corner crease overhang as drawn (flapSpecs/generator table):
        // max(0, t - 1) misplaced the corner label at E (0.5 for 1)
        // and A (4 for 3), so its arrow did not span the flap.
        const fxL = L + fluteMeasured(t, [0.5, 0.5, 1, 2, 2.5, 3], Math.max(0, t - 1));
        const bandX = L + D;
        const across = (x0: number, x1: number, y: number): FlapPlace => ({
            at: { x: (x0 + x1) / 2, y: y + font * 1.25 },
            line: { a: { x: x0, y }, b: { x: x1, y } },
        });
        return {
            cornerFlap: () => across(fxL, fxL + mm.cornerFlap, D / 2),
            glue: () => across(bandX, bandX + mm.glue, height / 2),
            bleed: () => bleedPlace(width, 1, mm.bleed, height / 2, half('bleed'), font),
        };
    }
    if (params.style !== 'flip-top-insert') return stylePlaces(result, params, font, half, params.style);
    // The open square mailer's cut with its lid at the top of the sheet: that one's places, turned round.
    const { width, height } = result.overallSize;
    const turn = (q: Pt): Pt => ({ x: width - q.x, y: height - q.y });
    const panels = result.panels.map((q) => ({
        ...q,
        polygon: q.polygon.map(turn),
        ...(q.hinge ? { hinge: { a: turn(q.hinge.a), b: turn(q.hinge.b) } } : {}),
        ...(q.holes ? { holes: q.holes.map((h) => h.map(turn)) } : {}),
    }));
    const places: FlapPlaces = {};
    for (const [key, place] of Object.entries(stylePlaces({ ...result, panels }, params, font, half, 'square-mailer')) as [FlapKey, () => FlapPlace | null][]) {
        places[key] = () => {
            const found = place();
            return found && { at: turn(found.at), ...(found.line ? { line: { a: turn(found.line.a), b: turn(found.line.b) } } : {}), ...(found.to ? { to: turn(found.to) } : {}) };
        };
    }
    return { ...places, ...linerPlaces(result, params, font, half) };
}

/** The insert's own sizes, on the sheet as it is, and the length of the lock tabs. */
function linerPlaces(result: DielineResult, params: BoxParams, font: number, half: (key: FlapKey) => number): FlapPlaces {
    const mm = resolveFlaps(params);
    const part = (id: string) => {
        const { polygon } = result.panels.find((p) => p.id === id)!;
        return { ...bounds([polygon]), polygon };
    };
    const p = (x: number, y: number): Pt => ({ x, y });
    const [insert, left, back, tabs] = ['insert', 'insert-left', 'insert-back', 'side-right-inner'].map(part);
    const mid = p((insert.minX + insert.maxX) / 2, (insert.minY + insert.maxY) / 2);
    const [rowA, rowB] = [mid.y - mm.linerHeight / 2, mid.y + mm.linerHeight / 2];
    const [top, foot] = [rowA - mm.linerStrip, rowB + mm.linerStrip];
    const across = (x0: number, x1: number, y: number): FlapPlace => ({ at: p((x0 + x1) / 2, y + font * 1.3), line: { a: p(x0, y), b: p(x1, y) } });
    const ends = mid.x - mm.linerStripLength / 2;
    const right = mid.x + mm.linerLength / 2 + font * 0.5;
    const slant = (angle: number, out: number) => out * Math.tan((angle * Math.PI) / 180);
    return {
        // On the right hand inner wall, where the other sizes of the group are not.
        lockTab: () => {
            const edge = tabs.polygon.filter((q) => Math.abs(q.x - tabs.maxX) < 0.01).map((q) => q.y).sort((a, b) => b - a);
            const [y1, y0] = [edge[0] + 1.5, edge[0] + 1.5 - mm.lockTab];
            const x = tabs.maxX + font * 0.4;
            return { at: p(x + half('lockTab') + font * 0.6, (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) } };
        },
        linerRadius: () => {
            const to = left.polygon.reduce((best, q) => (q.x + q.y < best.x + best.y ? q : best));
            return { at: p(left.minX - half('linerRadius') - font * 0.8, left.minY + font * 2), to };
        },
        linerStripLength: () => across(ends, ends + mm.linerStripLength, rowA + font * 0.7),
        linerLength: () => across(mid.x - mm.linerLength / 2, mid.x + mm.linerLength / 2, rowA + font * 3),
        linerHeight: () => ({ at: p(right + half('linerHeight') + font * 0.6, mid.y), line: { a: p(right, rowA), b: p(right, rowB) } }),
        linerStrip: () => ({ at: p(right + half('linerStrip') + font * 0.6, top - font * 0.2), to: p(ends + mm.linerStripLength, top + mm.linerStrip / 2) }),
        linerWall: () => across(ends, ends + mm.linerWall, foot + font * 0.5),
        linerThumb: () => ({ at: p(mid.x - half('linerThumb') - font * 1.4, insert.minY - font * 1.2), to: p(mid.x - mm.linerThumb * 0.95, top - mm.linerThumbDepth * 0.3) }),
        linerThumbDepth: () => ({ at: p(mid.x + half('linerThumbDepth') + font * 1.4, insert.minY - font * 1.2), to: p(mid.x, top - mm.linerThumbDepth) }),
        linerAngle: () => {
            const out = (left.minX + insert.minX) / 2;
            return { at: p(out - font * 0.5, left.maxY + font * 1.2), to: p(out, left.maxY - slant(mm.linerAngle, insert.minX - out)) };
        },
        linerEndAngle: () => {
            const y = (back.minY + back.maxY) / 2;
            return { at: p(back.maxX + half('linerEndAngle') + font, y), to: p(back.maxX - slant(mm.linerEndAngle, y - back.minY), y) };
        },
    };
}

function stylePlaces(result: DielineResult, params: BoxParams, font: number, half: (key: FlapKey) => number, style: BoxParams['style']): FlapPlaces {
    const mm = resolveFlaps(params);
    const panels = new Map(result.panels.map((p) => [p.id, p]));
    const part = (id: string) => {
        const p = panels.get(id)!;
        const b = bounds([p.polygon]);
        return { ...b, panel: p, midX: (b.minX + b.maxX) / 2, midY: (b.minY + b.maxY) / 2 };
    };
    const has = (id: string) => panels.has(id);
    const p = (x: number, y: number): Pt => ({ x, y });
    const middle = (a: Pt, b: Pt) => p((a.x + b.x) / 2, (a.y + b.y) / 2);

    /** An arrow across the sheet, its number below. */
    const across = (x0: number, x1: number, y: number): FlapPlace => ({ at: p((x0 + x1) / 2, y + font * 1.3), line: { a: p(x0, y), b: p(x1, y) } });
    /** An arrow down the sheet, its number beside it. */
    const down = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace => ({
        at: p(x + half(key) + font * 0.6, (y0 + y1) / 2),
        line: { a: p(x, y0), b: p(x, y1) },
    });
    const lead = (at: Pt, to: Pt): FlapPlace => ({ at, to });
    /** A number beside `x` (`s` 1 = starting there, -1 = ending there) with a lead to its feature. */
    const beside = (key: FlapKey, x: number, s: 1 | -1, y: number, to: Pt) => (): FlapPlace => lead(p(x + s * half(key), y), to);
    /** How far a side leaning by `angle` has come in, `out` from its foot. */
    const leaning = (angle: number, out: number) => out * Math.tan((angle * Math.PI) / 180);
    /** An arrow along a slanted edge, set off towards `side`, its number further that way. */
    const along = (key: FlapKey, a: Pt, b: Pt, side: Pt): FlapPlace => {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const m = middle(a, b);
        let n = p(-(b.y - a.y) / len, (b.x - a.x) / len);
        if (n.x * (side.x - m.x) + n.y * (side.y - m.y) < 0) n = p(-n.x, -n.y);
        const off = (q: Pt, d: number) => p(q.x + n.x * d, q.y + n.y * d);
        const label = font * 1.5 + Math.abs(n.x) * half(key) + Math.abs(n.y) * font * 0.3;
        return { at: off(m, label), line: { a: off(a, font * 0.6), b: off(b, font * 0.6) } };
    };
    /** The point of a panel furthest in a direction, e.g. (1, 1) its bottom right corner. */
    const corner = (id: string, dx: number, dy: number): Pt =>
        panels.get(id)!.polygon.reduce((best, q) => (q.x * dx + q.y * dy > best.x * dx + best.y * dy ? q : best));
    /** The lower one of a small tab's two rounded corners, away from its hinge. */
    const tabCorner = (panel: Panel): Pt => {
        const { a, b } = panel.hinge!;
        const m = middle(a, b);
        const c = centroid(panel.polygon);
        const out = Math.hypot(c.x - m.x, c.y - m.y) || 1;
        const len = Math.hypot(b.x - a.x, b.y - a.y) * (b.y > a.y ? 1 : -1) || 1;
        const d = p((c.x - m.x) / out + (b.x - a.x) / len, (c.y - m.y) / out + (b.y - a.y) / len);
        return panel.polygon.reduce((best, q) => (q.x * d.x + q.y * d.y > best.x * d.x + best.y * d.y ? q : best));
    };
    /** The bleed beside a panel's right hand edge. */
    const bleed = (id: string) => (): FlapPlace => bleedPlace(part(id).maxX, 1, mm.bleed, part(id).midY, half('bleed'), font);
    const glue = (): FlapPlace => {
        const b = part('glue');
        return across(b.minX, b.maxX, b.minY + b.height * 0.6);
    };
    const glueAngle = (): FlapPlace => {
        const b = part('glue');
        return lead(p(b.midX, b.maxY + font * 1.1), p(b.midX, b.maxY - (mm.glue * Math.tan((mm.glueAngle * Math.PI) / 180)) / 2));
    };

    switch (style) {
        case 'buttonhole-ampoule': {
            const g = part('glue'), tuck = part('top-tuck'), dust = part('top-dust-right'), dustLeft = part('top-dust-left'), back = part('back'), bottom = part('bottom-left');
            const center = back.minX + mm.notchWidth;
            const da = dustLeft.panel.hinge!.a.x, db = dustLeft.panel.hinge!.b.x, dy = dustLeft.panel.hinge!.a.y;
            const nearDust = (target: Pt) => dustLeft.panel.polygon.reduce((best, q) => Math.hypot(q.x-target.x,q.y-target.y) < Math.hypot(best.x-target.x,best.y-target.y) ? q : best);
            const dustCall = (key: FlapKey, side: -1 | 1, row: number, target: Pt) => lead(
                p(side < 0 ? da - half(key) - font * 1.2 : db + half(key) + font * 1.2, dy - mm.dust + row * font * 1.65), target,
            );
            const tuckCall = (key: FlapKey, side: -1 | 1, row: number, target: Pt) => lead(
                p(side < 0 ? tuck.minX - half(key) - font * 1.2 : tuck.maxX + half(key) + font * 1.2, tuck.minY + row * font * 1.65), target,
            );
            const snapCall = (key: FlapKey, side: -1 | 1, row: number, target: Pt) => lead(
                p(side < 0 ? bottom.minX - half(key) - font * 1.2 : part('bottom-lock').maxX + half(key) + font * 1.2, bottom.minY + row * font * 1.65), target,
            );
            return {
                glue: () => across(g.minX, g.maxX, g.midY),
                glueAngle: () => lead(p(g.minX - half('glueAngle') - font, g.minY - font), g.panel.polygon[1]),
                tuck: () => down('tuck', tuck.midX, tuck.minY, tuck.maxY),
                lock: () => across(tuck.minX, tuck.minX + mm.lock, tuck.maxY + font * 1.4),
                tuckRadius: () => tuckCall('tuckRadius', 1, 0, p(tuck.maxX - mm.tuckRadius * (1 - Math.SQRT1_2), tuck.minY + mm.tuckRadius * (1 - Math.SQRT1_2))),
                tuckAngle: () => tuckCall('tuckAngle', 1, 1, p(tuck.maxX - mm.tuckGap, tuck.midY)),
                tuckGap: () => tuckCall('tuckGap', -1, 0, p(part('top-lid').minX + mm.tuckGap, tuck.maxY)),
                lockOffset: () => tuckCall('lockOffset', -1, 1, p(part('top-lid').minX + mm.lock, tuck.maxY + mm.lockOffset)),
                lockNotch: () => tuckCall('lockNotch', 1, 2, p(part('top-lid').maxX - mm.lock, tuck.maxY + mm.lockNotch)),
                lockRadius: () => tuckCall('lockRadius', -1, 2, p(part('top-lid').minX + mm.lock, tuck.maxY + mm.lockOffset)),
                dust: () => down('dust', dust.midX, dust.minY, dust.maxY),
                dustRadius: () => dustCall('dustRadius', 1, 0, nearDust(p(db - mm.dustGap - mm.dustShoulderWidth, dy - mm.dust))),
                dustAngle: () => dustCall('dustAngle', 1, 1, nearDust(p(db - mm.dustGap - mm.dustShoulderWidth, dy - mm.dust * .65))),
                dustShoulderWidth: () => dustCall('dustShoulderWidth', 1, 2, p(db - mm.dustGap - mm.dustShoulderWidth / 2, dy - mm.dustFoot - mm.dustShoulderHeight)),
                dustShoulderHeight: () => dustCall('dustShoulderHeight', 1, 3, p(db - mm.dustGap - mm.dustShoulderWidth, dy - mm.dustFoot - mm.dustShoulderHeight / 2)),
                dustFoot: () => dustCall('dustFoot', 1, 4, p(db - mm.dustGap, dy - mm.dustFoot / 2)),
                dustGap: () => dustCall('dustGap', 1, 5, p(db - mm.dustGap / 2, dy)),
                dustLidTop: () => dustCall('dustLidTop', -1, 0, p(da + mm.dustLidTop, dy - mm.dust)),
                dustLidGap: () => dustCall('dustLidGap', -1, 1, p(da + mm.dustLidGap, dy - mm.dustLidFoot)),
                dustLidFoot: () => dustCall('dustLidFoot', -1, 2, p(da + mm.dustLidGap, dy - mm.dustLidFoot / 2)),
                dustRelief: () => dustCall('dustRelief', -1, 3, nearDust(p(da,dy))),
                dustOffset: () => dustCall('dustOffset', -1, 4, p(da, dy - mm.dustOffset / 2)),
                tab: () => down('tab', bottom.midX, bottom.maxY - mm.tab, bottom.maxY),
                ampouleSlots: () => snapCall('ampouleSlots', 1, 0, p(bottom.midX, bottom.minY + bottom.height * .35)),
                autoStep: () => {
                    const side = part('bottom-side-left');
                    const flatY = back.maxY + side.width * 21 / 40;
                    return down('autoStep', side.midX, flatY - mm.autoStep, flatY);
                },
                autoAngle: () => snapCall('autoAngle', 1, 1, p(part('bottom-lock').maxX - part('bottom-lock').width * .3, back.maxY + part('bottom-lock').height * .45)),
                autoRadius: () => snapCall('autoRadius', -1, 1, p(bottom.minX + bottom.width * 12 / 45, bottom.maxY)),
                autoTabRadius: () => snapCall('autoTabRadius', -1, 2, p(part('bottom-side-left').minX, back.maxY)),
                autoRelief: () => snapCall('autoRelief', 1, 2, p(part('bottom-side-right').minX, back.maxY)),
                thumbWidth: () => across(center - mm.thumbWidth / 2, center + mm.thumbWidth / 2, back.minY - font * 1.5),
                thumbDepth: () => down('thumbDepth', center + mm.thumbWidth / 2 + font, back.minY, back.minY + mm.thumbDepth),
                notchWidth: () => across(back.minX, center, back.minY + mm.thumbDepth + font * 1.5),
                bleed: () => bleedPlace(part('side-2').maxX, 1, mm.bleed, part('side-2').midY, half('bleed'), font),
            };
        }
        case 'flip-cover-151070': {
            const base = part('base'), cornerFlap = part('front-left'), backCorner = part('back-left'), lid = part('lid'), tuck = part('tuck'), side = part('left-dust');
            // Use the cutout polygons themselves as the source of truth. The old
            // hand-derived positions put the depth arrow beyond the slot and made
            // the setback arrow measure most of the corner flap.
            const lockSlots = (base.panel.holes ?? [])
                .map((hole) => bounds([hole]))
                .sort((a, b) => a.minX - b.minX);
            const [leftSlot, rightSlot] = lockSlots;
            const slotCenter = (slot: NonNullable<typeof leftSlot>) => (slot.minX + slot.maxX) / 2;
            const radiusTarget = p(side.minX + mm.wingRadius * (1 - Math.SQRT1_2), side.maxY - mm.wingRadius * (1 - Math.SQRT1_2));
            return {
                cornerFlap: () => down('cornerFlap', cornerFlap.midX, cornerFlap.minY, cornerFlap.maxY),
                innerWall: () => {
                    const rightCorner = part('back-right');
                    return across(rightCorner.minX, rightCorner.maxX, rightCorner.midY);
                },
                dustGap: () => across(base.minX - mm.dustGap, base.minX, cornerFlap.maxY),
                dustRadius: () => lead(p(base.minX + half('dustRadius') + font * 2, base.minY - font * 2), p(base.minX + mm.dustRadius, base.minY - mm.dustRadius)),
                tuckGap: () => down('tuckGap', backCorner.midX, backCorner.maxY, base.minY),
                tuck: () => down('tuck', tuck.midX, tuck.minY, tuck.maxY),
                tuckRadius: () => lead(p(tuck.minX + font * 3, tuck.minY - font * 2), tuck.panel.polygon[4]),
                mailerSlotWidth: () => leftSlot ? down('mailerSlotWidth', slotCenter(leftSlot), leftSlot.minY, leftSlot.maxY) : null,
                slot: () => leftSlot
                    ? { at: p(slotCenter(leftSlot), base.maxY + font * 3), line: { a: p(leftSlot.minX, base.maxY + font * 1.8), b: p(leftSlot.maxX, base.maxY + font * 1.8) } }
                    : null,
                wingRadius: () => lead(p(side.minX - half('wingRadius') - font * 0.8, radiusTarget.y), radiusTarget),
                lockSpacing: () => leftSlot && rightSlot
                    ? { at: p((slotCenter(leftSlot) + slotCenter(rightSlot)) / 2, base.maxY - font * 0.8), line: { a: p(slotCenter(leftSlot), base.maxY - font * 2), b: p(slotCenter(rightSlot), base.maxY - font * 2) } }
                    : null,
                mailerInnerSetback: () => down('mailerInnerSetback', cornerFlap.midX, cornerFlap.minY, base.maxY),
                dust: () => across(side.minX, side.maxX, side.midY),
                foldOffset: () => {
                    const x0 = base.minX, x1 = lid.panel.hinge!.a.x, y = lid.maxY;
                    return { at: p(x1 + half('foldOffset') + font * 1.2, y - font * 1.5), to: p((x0 + x1) / 2, y), line: { a: p(x0, y), b: p(x1, y) } };
                },
                dustAngle: () => lead(p(side.minX - font * 4, side.minY - font * 3), side.panel.polygon[1]),
                bleed: () => bleedPlace(part('right-dust').maxX, 1, mm.bleed, side.midY, half('bleed'), font),
            };
        }
        case 'flip-top-handle': {
            const base = part('base'), handle = part('handle'), tab = part('lock-tab');
            const hole = bounds([handle.panel.holes![0]]);
            const slot = bounds([part('lid-front').panel.holes![0]]);
            const corner = part('front-left-corner'), rim = part('left-rim'), inner = part('front-inner');
            return {
                // Panel bounds include the side bulges (radius 11–22 by
                // size); the strap itself is handleWidth across.
                handleWidth: () => across(handle.midX - mm.handleWidth / 2, handle.midX + mm.handleWidth / 2, handle.minY + font),
                handleHeight: () => down('handleHeight', handle.midX, handle.minY, handle.maxY),
                hangHoleWidth: () => across(hole.minX, hole.maxX, hole.minY - font),
                hangHoleHeight: () => down('hangHoleHeight', hole.maxX + font, hole.minY, hole.maxY),
                slotHeight: () => down('slotHeight', slot.maxX + font, slot.minY, slot.maxY),
                tuck: () => down('tuck', tab.midX, tab.minY, tab.maxY),
                lidTabWidth: () => across(tab.panel.hinge!.a.x, tab.panel.hinge!.b.x, tab.maxY + font),
                cornerFlap: () => across(corner.minX, base.minX, corner.midY),
                dust: () => across(rim.minX, rim.maxX, rim.midY),
                innerWall: () => down('innerWall', inner.minX + font * 2, inner.minY, inner.maxY),
                bleed: () => bleedPlace(part('right-rim').maxX, 1, mm.bleed, part('right-rim').midY, half('bleed'), font),
            };
        }
        case 'buckle-lock-mailer': {
            const base = part('base'), wing = part('left-wing'), corner = part('front-left-corner');
            const lid = part('lid'), lidSide = part('lid-left'), tab = part('lock-tab');
            const slot = bounds([part('front-spine').panel.holes![0]]);
            const inner = part('front-inner'), spine = part('left-spine');
            return {
                wing: () => across(wing.minX, wing.maxX, wing.midY),
                cornerFlap: () => across(corner.minX, part('front').minX, corner.midY),
                lidDepth: () => down('lidDepth', lid.midX, lid.minY - (mm.lidDepth - lid.height), lid.maxY),
                lidFlap: () => across(lidSide.minX, lidSide.maxX, lidSide.midY),
                tuck: () => down('tuck', tab.midX, tab.minY, tab.minY + mm.tuck),
                lidTabWidth: () => across(tab.panel.hinge!.a.x, tab.panel.hinge!.b.x, tab.maxY + font),
                slotLength: () => across(slot.minX + mm.slotHeight / 2, slot.maxX - mm.slotHeight / 2, slot.minY - font),
                slotHeight: () => down('slotHeight', slot.maxX + font, slot.minY, slot.maxY),
                innerWall: () => down('innerWall', inner.minX + font * 2, inner.minY, inner.maxY),
                foldOffset: () => across(spine.minX, spine.maxX, spine.midY),
                bleed: () => bleedPlace(part('right-wing').maxX, 1, mm.bleed, part('right-wing').midY, half('bleed'), font),
            };
        }
        case 'rsc':
        case 'full-overlap':
        case 'half-slotted': {
            const end = has('top-back') ? 'top' : 'bottom';
            const tall = (key: FlapKey, id: string) => () => down(key, part(id).minX + part(id).width * 0.3, part(id).minY, part(id).maxY);
            return {
                glue,
                glueAngle,
                flapMain: tall('flapMain', `${end}-back`),
                flapSide: tall('flapSide', `${end}-side-1`),
                flapSideBottom: tall('flapSideBottom', 'bottom-side-1'),
                slot: () => {
                    // On the front's flap, which has no number of its own.
                    const [flap, x] = [part(`${end}-front`), part('front').maxX];
                    const y = flap.midY;
                    return { at: p(x - mm.slot / 2 - half('slot') - font * 0.6, y), line: { a: p(x - mm.slot / 2, y), b: p(x + mm.slot / 2, y) } };
                },
                foldOffset: () => {
                    const [front, side] = [part('front'), part('side-1')];
                    return lead(p(front.midX, front.maxY - font * 2.5), p(front.midX - half('foldOffset') * 1.5, (front.maxY + side.maxY) / 2));
                },
                bleed: bleed('side-2'),
            };
        }
        case 'five-panel-folder': {
            const base = part('base');
            return {
                lidDepth: () => down('lidDepth', part('lid').midX, part('lid').minY, part('lid').maxY),
                lidFlap: () => down('lidFlap', part('lid-front').midX, part('lid-front').minY, part('lid-front').maxY),
                cornerFlap: () => across(part('front-left').minX, part('front-left').maxX, part('front-left').minY + part('front-left').height * 0.35),
                slotRadius: () => lead(p(base.maxX - half('slotRadius') - font * 2, base.maxY - font * 2.5), p(base.maxX, base.maxY)),
                foldOffset: () => lead(p(base.minX + half('foldOffset') + font * 2, base.minY + font * 2.5), p(base.minX + mm.foldOffset / 2, base.minY)),
                bleed: bleed('right'),
            };
        }
        case 'tuck-auto-lock-bottom':
        case 'tuck-bottom-buckles': {
            const wall = part('back'), glue = part('glue'), side = part('side-1');
            const bottom = part('base-back'), lock = part('base-left');
            const slot = bounds(wall.panel.holes ?? []);
            const radiusY = bottom.maxY - mm.buckleRadius * .293;
            const radiusPoints = bottom.panel.polygon.filter(q => q.x > bottom.minX+bottom.width*.08 && q.x < bottom.midX);
            const radiusPoint = radiusPoints.reduce<Pt | undefined>((best, q) =>
                !best || Math.abs(q.y-radiusY) < Math.abs(best.y-radiusY) ? q : best, undefined);
            const pointer = (key: FlapKey, x: number, y: number, dx: number, dy: number) => () =>
                lead(p(x+dx*(half(key)+font),y+dy*font),p(x,y));
            const auto = style === 'tuck-auto-lock-bottom';
            const tip = auto ? part('Lock back') : null;
            const lockHinge = tip?.panel.hinge;
            return {
                glue: () => across(glue.minX, glue.maxX, glue.midY),
                buckleGlueEnd: pointer('buckleGlueEnd',glue.minX,glue.minY,-1,-2),
                buckleLock: () => down('buckleLock',bottom.midX+bottom.width*.24,bottom.maxY-mm.buckleLock,bottom.maxY),
                buckleStep: pointer('buckleStep',lock.midX,lock.maxY,1,3),
                buckleSideDepth: () => down('buckleSideDepth',lock.maxX-font,lock.maxY-mm.buckleSideDepth,lock.maxY),
                buckleTaper: auto
                    ? pointer('buckleTaper',bottom.minX+bottom.height*.045,bottom.midY,-1,1)
                    : pointer('buckleTaper',lock.midX,lock.maxY-mm.buckleSideDepth,-1,5),
                buckleRadius: () => radiusPoint
                    ? lead(p(radiusPoint.x-half('buckleRadius')-font*2,bottom.maxY+font*3),radiusPoint)
                    : null,
                buckleRootRadius: pointer('buckleRootRadius',side.minX,side.maxY,-1,-2),
                buckleRelief: pointer('buckleRelief',side.maxX,side.maxY,1,-2),
                buckleHandle: () => down('buckleHandle',wall.maxX+half('buckleHandleDepth')*2+font*3,wall.minY,side.minY),
                buckleHandleWidth: () => across(slot.minX,slot.maxX,slot.maxY+font*(auto ? 3.3 : .5)),
                buckleHandleDepth: () => down('buckleHandleDepth',slot.maxX+font,slot.minY,slot.maxY),
                buckleHandleOffset: () => down('buckleHandleOffset',(slot.minX+slot.maxX)/2,wall.minY,slot.minY),
                buckleTopRadius: pointer('buckleTopRadius',wall.minX+mm.buckleTopRadius*.293,wall.minY+mm.buckleTopRadius*.293,-1,-3),
                buckleSlotRadius: auto ? () => ({
                    at: p(slot.minX-half('buckleSlotRadius')-font*2,wall.minY-font*2),
                    to: p(slot.minX+mm.buckleSlotRadius*.293,slot.minY+mm.buckleSlotRadius*.293),
                    alsoTo: p(wall.minX+mm.buckleSlotRadius*.293,wall.minY+mm.buckleSlotRadius*.293),
                }) : pointer('buckleSlotRadius',slot.minX+mm.buckleSlotRadius*.293,slot.minY+mm.buckleSlotRadius*.293,-1,.5),
                bleed: () => bleedPlace(glue.minX,-1,mm.bleed,glue.midY+font*3,half('bleed'),font),
                ...(tip && lockHinge ? {
                    autoGiftRun: () => down('autoGiftRun',bottom.minX+bottom.width*.17,lockHinge.b.y,bottom.maxY),
                    autoGiftTaper: () => {
                        const y = bottom.midY;
                        return {
                            at: p(wall.minX-half('autoGiftTaper')-font,y),
                            line: { a:p(wall.minX,y), b:p(wall.minX+mm.autoGiftTaper,y) },
                        };
                    },
                    autoGiftStep: () => {
                        const x = lockHinge.b.x-font*2.8;
                        return { ...down('autoGiftStep',x,lockHinge.b.y,lockHinge.b.y+mm.autoGiftStep), at:p(x-font*2,lockHinge.b.y+font*3) };
                    },
                    autoGiftTipRadius: pointer('autoGiftTipRadius',tip.panel.polygon.reduce((a,b)=>a.y>b.y?a:b).x,tip.maxY,1,2),
                    autoGiftInset: () => across(side.minX-mm.autoGiftInset,side.minX,tip.midY),
                    autoGiftDiagonal: () => along('autoGiftDiagonal',p(side.minX,side.maxY),lockHinge.a,p(side.minX-font*2,side.maxY-font*4)),
                    autoGiftSide: () => {
                        const innerFoot = lock.panel.polygon.filter(q => Math.abs(q.y-lock.maxY)<.05)
                            .reduce((a,b) => a.x < b.x ? a : b, p(lock.maxX,lock.maxY));
                        const y = innerFoot.y+font*1.6;
                        return {
                            ...across(side.minX,innerFoot.x,y),
                            at: p(side.maxX-font*2,y+font*1.3),
                            to: p(innerFoot.x,innerFoot.y),
                        };
                    },
                    buckleRootRadius: pointer('buckleRootRadius',wall.minX,wall.maxY,-1,-2),
                    buckleRelief: () => {
                        const x = wall.minX+wall.width*.24;
                        return {
                            ...down('buckleRelief',x,wall.maxY,wall.maxY+mm.buckleRelief),
                            at: p(x,wall.maxY-font*3.7),
                            to: p(x,wall.maxY+mm.buckleRelief/2),
                        };
                    },
                    autoGiftClearance: pointer('autoGiftClearance',(lockHinge.a.x+lockHinge.b.x)/2,(lockHinge.a.y+lockHinge.b.y)/2,-1,-1),
                    autoGiftHandleInset: () => across(wall.minX,slot.minX,slot.maxY+font*.5),
                } : {}),
            };
        }
        case 'house-gift': {
            const wall = part('back');
            const roof = part('roof-0');
            const base = part('bottom-2');
            const slot = roof.panel.holes?.[0];
            const slotBounds = slot ? bounds([slot]) : null;
            const wing = panels.get('bottom-2-wing')?.hinge;
            const reinforcement = panels.get('bottom-1-wing')?.hinge;
            const corner = p(wing ? wall.maxX : wall.maxX + .4, wall.maxY);
            const diagonal = mm.houseReinforcement / Math.sqrt(2);
            const lock = part('bottom-1');
            const stepY = reinforcement?.a.y ?? wall.maxY + lock.width / 2;
            const pointer = (key: FlapKey, target: Pt, row: number, side = 1) => () =>
                lead(p(target.x + side*(half(key)+font*2), target.y + row*font), target);
            const tipY = wing ? base.maxY : base.maxY + mm.houseTabDepth;
            const shoulderY = tipY - mm.houseTabDepth;
            const centre = wing ? part('front').midX : base.midX;
            const slotY = wall.maxY-mm.houseSlotDepth;
            return {
                glue: () => across(wall.minX-mm.glue, wall.minX, wall.midY),
                houseGlueEnd: pointer('houseGlueEnd', p(wall.minX-mm.glue, wall.minY + mm.houseGlueEnd * (wing ? 1 : .35)), -1, -1),
                houseLockStep: () => down('houseLockStep', lock.midX-font*2, stepY, stepY + mm.houseLockStep),
                houseLockTaper: pointer('houseLockTaper', p(wall.minX+wall.width*.025, part('bottom-0').midY), 2, -1),
                houseLockInset: () => across(wall.maxX, wall.maxX+mm.houseLockInset, lock.maxY-font),
                houseSideTaper: pointer('houseSideTaper', p(lock.maxX-lock.width*.09, lock.midY), 4),
                houseLockClearance: pointer('houseLockClearance', reinforcement?.b ?? p(corner.x+diagonal, corner.y+diagonal), 2),
                houseLockRadius: pointer('houseLockRadius', p(wall.maxX, corner.y), -3),
                houseLockRelief: pointer('houseLockRelief', p(lock.maxX, wall.maxY), -1),
                houseTabTip: () => across(centre-Math.min(mm.houseTabTip, mm.houseGableTab)/2, centre+Math.min(mm.houseTabTip, mm.houseGableTab)/2, tipY+font*.65),
                houseSlotLength: () => ({
                    ...across(wall.midX-mm.houseSlotLength/2, wall.midX+mm.houseSlotLength/2, slotY-font*.7),
                    at: p(wall.midX, slotY-font*2),
                }),
                houseSlotDepth: () => ({
                    ...down('houseSlotDepth', wall.midX+mm.houseSlotLength/2, slotY, wall.maxY),
                    at: p(wall.midX+mm.houseSlotLength/2+half('houseSlotDepth')+font*2, wall.maxY+font),
                    to: p(wall.midX+mm.houseSlotLength/2, (slotY+wall.maxY)/2),
                }),
                houseTabAngle: () => {
                    const axis = part('front').maxX;
                    const y = base.midY;
                    const crease = (wing?.a.x ?? axis-.5)-(y-(wing?.a.y ?? part('front').maxY))*Math.tan(mm.houseTabAngle*Math.PI/180);
                    return {
                        at: p(axis+half('houseTabAngle')+font*2, y-font*1.4),
                        line: { a: p(crease,y), b: p(axis,y) },
                        to: p((crease+axis)/2,y),
                    };
                },
                houseTabDepth: () => ({
                    ...down('houseTabDepth', centre+mm.houseGableTab/2, shoulderY, tipY),
                    at: p(centre+mm.houseGableTab/2+half('houseTabDepth')+font*2, shoulderY-font),
                    to: p(centre+mm.houseGableTab/2, (shoulderY+tipY)/2),
                }),
                roofGlue: () => across(roof.minX-mm.roofGlue, roof.minX, roof.midY),
                roof: () => down('roof', roof.minX+roof.width*.25, roof.minY, roof.maxY),
                houseRibbonSlot: () => slotBounds ? {
                    at: p(slotBounds.minX-half('houseRibbonSlot')-font, slotBounds.maxY+font),
                    to: p(slotBounds.minX, (slotBounds.minY+slotBounds.maxY)/2),
                    line: { a: p(slotBounds.minX,slotBounds.minY), b: p(slotBounds.minX,slotBounds.maxY) },
                } : null,
                houseRibbonLength: () => slotBounds ? across(slotBounds.minX, slotBounds.maxX, slotBounds.maxY + font) : null,
                houseRibbonOffset: () => slotBounds ? down('houseRibbonOffset', slotBounds.maxX, roof.minY, slotBounds.minY) : null,
                houseRibbonRadius: () => slotBounds ? lead(p(slotBounds.minX-half('houseRibbonRadius')-font, slotBounds.minY-font), p(slotBounds.minX+mm.houseRibbonRadius*.293, slotBounds.minY+mm.houseRibbonRadius*.293)) : null,
                houseGableTab: () => ({
                    ...across(centre-mm.houseGableTab/2, centre+mm.houseGableTab/2, shoulderY-font*.35),
                    at: p(centre, shoulderY-font*1.4),
                }),
                houseReinforcement: () => ({
                    at: p(corner.x + half('houseReinforcement') + font, corner.y - font*.65),
                    line: { a: corner, b: p(corner.x+diagonal, corner.y+diagonal) },
                }),
                bleed: () => bleedPlace(part('side-2').maxX, 1, mm.bleed, wall.midY, half('bleed'), font),
            };
        }
        case 'fefco-0409': {
            const topLeft = part('left-top-flap'), topBase = part('base-top-flap');
            const topLid = part('cover-top-flap');
            const end = part('end');
            const creaseY = topLeft.maxY;
            const bodyLength = part('left').height;
            const notchHalf = Math.min(mm.fefcoThumbDepth, bodyLength / 2);
            const notchY = creaseY + Math.max(notchHalf, Math.min(bodyLength - notchHalf, mm.fefcoThumbOffset));
            const notchX = end.maxX - Math.min(mm.fefcoThumbRadius, end.width * 0.5);
            const taperedTip = topLeft.panel.polygon.filter((v) => v.y === topLeft.minY).at(-1);
            const angleTarget = p(taperedTip?.x ?? topLeft.maxX, topLeft.minY);
            const radiusTarget = p(topLeft.maxX, topLeft.maxY);
            return {
                cornerFlap: () => down('cornerFlap', topLeft.midX, topLeft.minY, topLeft.maxY),
                fefcoCornerAngle: () => lead(p(topLeft.maxX + half('fefcoCornerAngle') + font * 1.5, topLeft.minY - font * 2.2), angleTarget),
                fefcoCornerRadius: () => lead(p(topLeft.maxX + half('fefcoCornerRadius') + font * 2, topLeft.maxY + font * 1.5), radiusTarget),
                fefcoThumbDepth: () => ({ at: p(notchX - half('fefcoThumbDepth') - font * 0.7, notchY), line: { a: p(notchX - font * 0.3, notchY), b: p(notchX - font * 0.3, notchY + notchHalf) } }),
                fefcoThumbRadius: () => lead(p(end.maxX + half('fefcoThumbRadius') + font, notchY + font * 2), p(notchX, notchY)),
                fefcoThumbOffset: () => ({ at: p(end.maxX + half('fefcoThumbOffset') + font * 2, (creaseY + notchY) / 2), line: { a: p(end.maxX + font * 0.8, creaseY), b: p(end.maxX + font * 0.8, notchY) } }),
                lidDepth: () => down('lidDepth', topLid.midX, topLid.minY, topLid.maxY),
                foldOffset: () => ({ at: p(topBase.minX + half('foldOffset') + font * 3, creaseY + font * 1.8), to: p(topBase.minX + font * 1.5, (creaseY + topBase.maxY) / 2), line: { a: p(topBase.minX + font * 1.5, creaseY), b: p(topBase.minX + font * 1.5, topBase.maxY) } }),
                fefcoSecondLayerOffset: () => ({ at: p(topLid.minX + half('fefcoSecondLayerOffset') + font * 3, creaseY + font * 1.8), to: p(topLid.minX + font * 1.5, (creaseY + topLid.maxY) / 2), line: { a: p(topLid.minX + font * 1.5, creaseY), b: p(topLid.minX + font * 1.5, topLid.maxY) } }),
                bleed: () => bleedPlace(end.maxX, 1, mm.bleed, end.minY + end.height * 0.15, half('bleed'), font),
            };
        }
        case 'four-corner-tray': {
            const base = part('base');
            const [back, front] = [part('back'), part('front')];
            // On the lower flaps: the canvas' legend is at the top left.
            const tab = part('tab-front-left');
            const tabR = part('tab-front-right');
            return {
                tab: () => across(tab.minX, tab.maxX, tab.minY + tab.height * 0.45),
                tabAngle: () =>
                    lead(p(tab.midX, tab.maxY + font * 1.6), p(tab.midX, tab.maxY - (mm.tab / 2) * Math.tan((mm.tabAngle * Math.PI) / 180))),
                tabRadius: () => lead(p(tabR.midX, tabR.midY), corner('tab-front-right', 1, 1)),
                thumbWidth: () => across(back.midX - mm.thumbWidth / 2, back.midX + mm.thumbWidth / 2, back.minY + mm.thumbDepth + font * 0.6),
                thumbDepth: () => down('thumbDepth', front.midX, front.maxY - mm.thumbDepth, front.maxY),
                foldOffset: () => lead(p(base.minX + half('foldOffset') + font * 2, base.minY + font * 2.5), p(base.minX + mm.foldOffset / 2, base.minY)),
                foldAngle: () => {
                    const run = Math.min(front.height / Math.tan((mm.foldAngle * Math.PI) / 180), front.width / 2);
                    return lead(p(front.minX + run * 0.5 + half('foldAngle') + font * 1.8, front.midY), p(front.minX + run / 2, front.midY));
                },
                slotRadius: () => lead(p(base.maxX - half('slotRadius') - font * 2, base.maxY - font * 2.5), p(base.maxX, base.maxY)),
                bleed: bleed('right'),
            };
        }
        case 'seal-end': {
            const side1 = part('side-1');
            const [shutBack, shutFront] = [part('bottom-back'), part('bottom-front')];
            const [dust, dust2] = [part('bottom-dust-side-1'), part('bottom-dust-side-2')];
            return {
                roof: () => down('roof', part('top-back').midX, part('top-back').minY, part('top-back').maxY),
                ridge: () => down('ridge', part('top-back-lip').midX, part('top-back-lip').minY, part('top-back-lip').maxY),
                ridgeTab: () => down('ridgeTab', part('top-front-tab').midX, part('top-front-tab').minY, part('top-front-tab').maxY),
                closure: () => down('closure', shutFront.midX, shutFront.minY, shutFront.maxY),
                closureAngle: () => {
                    const lean = (shutBack.height / 2) * Math.tan((mm.closureAngle * Math.PI) / 180);
                    return lead(p(shutBack.maxX - half('closureAngle') - font * 2.5, shutBack.midY), p(shutBack.maxX - lean, shutBack.midY));
                },
                closureRadius: () => lead(p(shutFront.minX + half('closureRadius') + font, shutFront.maxY + font * 1.7), corner('bottom-front', -1, 1)),
                dust: () => down('dust', dust.minX + dust.width * 0.25, dust.minY, dust.maxY),
                dustAngle: () => lead(p(dust2.midX + font, dust2.midY), p(dust2.minX + (dust2.height / 2) * Math.tan((mm.dustAngle * Math.PI) / 180), dust2.midY)),
                dustRadius: () => lead(p(dust.midX, dust.maxY + font * 2), corner('bottom-dust-side-1', 1, 1)),
                dustGap: () => lead(p(side1.midX, side1.maxY - font * 1.8), p(side1.minX + mm.dustGap / 2, side1.maxY)),
                glue,
                glueAngle,
                roofGlue: () => across(part('top-glue-ext').minX, part('top-glue-ext').maxX, part('top-glue-ext').minY + font * 0.8),
                foldOffset: () => lead(p(side1.midX, side1.maxY - font * 1.8), p(side1.maxX, side1.maxY + mm.foldOffset)),
                bleed: bleed('side-2'),
            };
        }
        case 'cake-gable': {
            const size = dims(params);
            const [notch, side, tongue, handle, roof, end, end2] = ['bottom-back', 'bottom-side-1', 'bottom-front', 'back-handle', 'back-roof', 'end-1', 'end-2'].map(part);
            // 11229001 opens to the roof crease, so the grip may be a
            // notch in the mask instead of a separate interior ring.
            const gripBounds = (face: typeof handle) => {
                const ring = face.panel.holes?.[0];
                if (ring) return bounds([ring]);
                return bounds([[p(face.midX - mm.handleWidth / 2, face.maxY - mm.handleHeight),
                    p(face.midX + mm.handleWidth / 2, face.maxY)]]);
            };
            const grip = gripBounds(handle);
            const slit = bounds([panels.get('end-1')!.holes![0]]);
            const crease = part('back').panel.hinge!.a.x;
            const foot = part('back').maxY;
            const knob = p(handle.minX + mm.hookRadius, handle.maxY - cakeGableKnob(size.t, mm));
            // The handles' sizes are shared out over the two of them.
            const other = part('front-handle');
            const grip2 = gripBounds(other);
            const above = handle.minY - font * 1.6;
            /** On the right hand edge of the handle, above its knob. */
            const high = mm.ridge * 0.15;
            const slope = p(handle.maxX - leaning(mm.tabAngle, mm.ridge - high), handle.minY + high);
            // The round foot of the side flap, beside the middle of its wall.
            const inner = side.minX + size.W / 2 + mm.lockOffset;
            return {
                glue,
                glueAngle,
                notchDepth: () => down('notchDepth', notch.midX - font * 1.5, notch.maxY - mm.notchDepth, notch.maxY),
                shoulder: () => across(notch.minX, notch.minX + mm.shoulder, notch.maxY - mm.notchDepth - font),
                sideTab: () => ({ at: p(side.maxX - half('sideTab') - font, side.maxY + font * 1.6), line: { a: p(side.maxX - font * 2, side.maxY - mm.sideTab), b: p(side.maxX - font * 2, side.maxY) } }),
                lockOffset: () => lead(p(side.minX + font * 1.6, side.maxY - mm.sideTab - font), p(inner, side.maxY - mm.sideTab / 2)),
                sideTabRadius: () => lead(p(notch.minX + mm.shoulder, notch.maxY + font * 1.8), p(notch.minX + mm.shoulder - mm.sideTabRadius * 0.3, notch.maxY - mm.sideTabRadius * 0.3)),
                tongueRadius: () => lead(p(tongue.midX, tongue.maxY + font * 1.8), p(tongue.maxX - mm.shoulder - mm.tongueRadius * 0.3, tongue.maxY - mm.tongueRadius * 0.3)),
                baseRadius: beside('baseRadius', crease - font * 1.5, -1, foot - font * 2.2, p(crease - mm.baseRadius * 0.7, foot + mm.baseRaise)),
                baseRaise: beside('baseRaise', crease + font * 1.5, 1, foot - font * 2.2, p(crease, foot + mm.baseRaise / 2)),
                ridge: () => down('ridge', grip2.maxX + font * 0.8, other.minY, other.maxY),
                hookRadius: () => lead(p(knob.x, above), p(knob.x, knob.y - mm.hookRadius)),
                handleWidth: () => across(grip.minX, grip.maxX, handle.maxY + font * 1.6),
                handleHeight: () => down('handleHeight', grip.minX + grip.width / 2, grip.minY, grip.maxY),
                tabAngle: () => lead(p(slope.x + font, above), slope),
                rootRadius: () => lead(p(other.minX, above), p(other.minX + 2 * mm.hookRadius + mm.rootRadius, knob.y + mm.rootRadius)),
                handleRadius: () => lead(p(grip2.maxX + font, above), p(grip2.maxX - mm.handleRadius * 0.3, grip2.minY + mm.handleRadius * 0.3)),
                slitRadius: beside('slitRadius', crease + font * 1.5, 1, roof.maxY + font * 2.5, p(crease, roof.maxY - mm.slitRadius)),
                handleTop: () => ({ at: p(end.maxX - font, slit.minY - mm.handleTop / 2), line: { a: p(end.midX, end.minY), b: p(end.midX, slit.minY) } }),
                tabTopRadius: () => lead(p(end.minX, end.minY - font * 1.2), p(end.midX - mm.tabTopRadius * 0.7, end.minY + mm.tabTopRadius * 0.3)),
                slot: () => ({ ...across(slit.minX, slit.maxX, (slit.minY + slit.maxY) / 2), at: p(end.midX, slit.maxY + font * 1.6) }),
                closureAngle: () => lead(p(end2.midX, roof.maxY - font * 2.5), p(end2.midX, roof.maxY)),
                bleed: bleed('side-2'),
            };
        }
        case 'cord-gable': {
            const [back, notch, side1, side2] = ['back', 'bottom-back', 'bottom-side-1', 'bottom-side-2'].map(part);
            const [slope, band, cord] = ['front-roof', 'front-band', 'back-band'].map(part);
            const holes = (id: string) => panels.get(id)!.holes!.map(centroid).sort((a, b) => a.x - b.x);
            // 112047 B-flute has a straight edge running into the rounded
            // foot. The short side tab is part of the same preview face.
            const tip = (n: 1 | 2) => {
                const split = panels.get('bottom-side-' + n + '-tab')?.hinge;
                if (split) return split;
                const flap = n === 1 ? side1 : side2;
                const shoulder = flap.panel.polygon.find(q => Math.abs(q.y - (flap.maxY - mm.sideTab)) < .001);
                const x = shoulder?.x ?? flap.midX;
                return { a: p(x, flap.maxY - mm.sideTab), b: p(x, flap.maxY) };
            };
            return {
                glue,
                glueAngle,
                roof: () => down('roof', slope.minX + slope.width * 0.35, slope.minY, slope.maxY),
                ridge: () => down('ridge', band.minX + band.width * 0.06, band.minY, band.maxY),
                gableHeight: () => down('gableHeight', part('side-1-gable').midX, part('side-1-gable').minY, part('side-1-gable').maxY),
                cordSpacing: () => {
                    const [a, b] = holes('back-band');
                    return { at: p(cord.midX, cord.maxY + font * 1.2), line: { a, b } };
                },
                cordRadius: () => {
                    const [, b] = holes('front-band');
                    return lead(p(b.x, band.maxY + font * 1.2), p(b.x + mm.cordRadius * 0.7, b.y + mm.cordRadius * 0.7));
                },
                // Square across the wing, from its crease to the cut beside it.
                roofGlue: () => {
                    const wing = part('side-1-wing-a');
                    const { a: foot, b: top } = wing.panel.hinge!;
                    const cut = wing.panel.polygon.filter((q) => Math.hypot(q.x - foot.x, q.y - foot.y) > 0.5 && Math.hypot(q.x - top.x, q.y - top.y) > 0.5);
                    const m = middle(cut[0], cut[1]);
                    const [dx, dy] = [top.x - foot.x, top.y - foot.y];
                    const u = ((m.x - foot.x) * dx + (m.y - foot.y) * dy) / (dx * dx + dy * dy);
                    return { at: p(part('side-1-gable').midX, wing.minY - font * 1.2), line: { a: m, b: p(foot.x + u * dx, foot.y + u * dy) } };
                },
                notchWidth: () => across(notch.midX - mm.notchWidth / 2, notch.midX + mm.notchWidth / 2, notch.maxY - mm.notchDepth - font * 2.2),
                notchDepth: () => ({ at: p(notch.midX, notch.maxY + font * 1.6), line: { a: p(notch.midX, notch.maxY - mm.notchDepth), b: p(notch.midX, notch.maxY) } }),
                sideTab: () => {
                    const { a, b } = tip(1);
                    return along('sideTab', a, b, centroid(side1.panel.polygon));
                },
                sideTabRadius: () => lead(p(side1.midX, side1.maxY + font * 1.6),
                    has('bottom-side-1-tab') ? tabCorner(panels.get('bottom-side-1-tab')!) : corner('bottom-side-1', -1, 1)),
                tabAngle: () => {
                    const { a, b } = tip(2);
                    const out = (mm.sideTab / 2) * Math.tan((mm.tabAngle * Math.PI) / 180);
                    return lead(p(side2.midX, side2.maxY + font * 1.6), p(a.x + out, Math.min(a.y, b.y) + mm.sideTab / 2));
                },
                tongueRadius: () => lead(p(part('bottom-front-tab').midX, part('bottom-front-tab').maxY + font * 1.6), tabCorner(panels.get('bottom-front-tab')!)),
                lockGap: () => lead(p(back.midX, back.maxY - font * 1.8), p(back.maxX - mm.lockGap / 2, back.maxY + 1)),
                bleed: bleed('side-2'),
            };
        }
        case 'flip-top-gift': {
            // The lid is to the right: 'left' parts are along the top of the sheet, 'right' ones along its foot.
            const [ear, inner, dust, dust2, front, back, lid] = ['ear-back-left', 'side-left-inner', 'lid-dust-left', 'lid-dust-right', 'lid-front-ear-left', 'back', 'lid'].map(part);
            // The slots along the upper side wall, from the left, and those along the lower one.
            const holes = panels.get('base')!.holes!.map((h) => bounds([h])).sort((a, b) => a.minY - b.minY || a.minX - b.minX);
            const slots = holes.slice(0, holes.length / 2);
            const other = holes[slots.length];
            const last = slots[slots.length - 1];
            const mid = (s: (typeof slots)[number]) => (s.minX + s.maxX) / 2;
            const below = slots[0].maxY + font * 0.8;
            const gap = p(back.minX, part('base').minY);
            const tip = (y: number, key: FlapKey, x: number, y0: number): FlapPlace => ({ at: p(x + half(key) + font * 0.6, y), line: { a: p(x, y0), b: p(x, inner.maxY) } });
            return {
                cornerFlap: () => down('cornerFlap', ear.minX + font * 0.5, ear.minY, ear.maxY),
                gapWidth: beside('gapWidth', gap.x - font * 1.5, -1, gap.y + font * 2, p(gap.x + mm.gapHeight / 2, gap.y + mm.gapWidth / 4)),
                gapHeight: beside('gapHeight', gap.x - font, -1, gap.y - font * 2.2, p(gap.x + mm.gapHeight / 2, gap.y - font * 0.6)),
                gapRadius: beside('gapRadius', gap.x + font * 1.5, 1, gap.y + font * 2, p(gap.x + mm.gapHeight * 0.85, gap.y + mm.gapWidth * 0.35)),
                lockCount: () => lead(p(mid(other), other.minY - font * 2), p(mid(other), (other.minY + other.maxY) / 2)),
                slot: () => across(slots[0].minX, slots[0].maxX, below),
                lockSpacing: () => across(mid(slots[0]), mid(slots[1] ?? slots[0]), below + font * 3),
                slotRadius: beside('slotRadius', last.maxX + font, 1, last.maxY + font * 1.6, p(last.maxX, last.maxY)),
                innerWall: () => tip(inner.minY + font, 'innerWall', inner.minX + font, inner.minY),
                innerBody: () => tip(inner.minY + font * 2.9, 'innerBody', inner.midX, inner.maxY - mm.innerBody),
                innerSetback: beside('innerSetback', inner.maxX + font * 1.4, 1, inner.midY, p(inner.maxX + mm.innerSetback / 2, inner.midY)),
                lidFlap: () => down('lidFlap', dust.midX, dust.minY, dust.maxY),
                dustAngle: () => {
                    const { a, b } = dust2.panel.hinge!;
                    return lead(p(dust2.midX + font * 2.4, dust2.midY), p(Math.max(a.x, b.x) - leaning(mm.dustAngle, mm.lidFlap / 2), dust2.midY));
                },
                backAngle: () => {
                    const { a, b } = dust2.panel.hinge!;
                    return lead(p(dust2.midX - font * 2.4, dust2.midY), p(Math.min(a.x, b.x) + leaning(mm.backAngle, mm.lidFlap / 2), dust2.midY));
                },
                dustRadius: () => lead(p(dust.midX - font * 1.5, dust.maxY + font * 1.6), corner('lid-dust-left', -1, -1)),
                rootRadius: beside('rootRadius', dust.maxX - font, -1, dust.maxY + font * 3.6, p(dust.maxX - mm.rootRadius * 0.7, dust.maxY - mm.rootRadius * 0.7)),
                stepRadius: beside('stepRadius', lid.maxX - font * 1.5, -1, lid.maxY - font * 2, p(lid.maxX, lid.maxY)),
                wing: () => down('wing', front.midX, front.minY, front.maxY),
                wingRadius: () => lead(p(front.midX, front.maxY + font * 1.6), corner('lid-front-ear-left', -1, -1)),
                bleed: bleed('lid-front'),
            };
        }
        case 'folding-display': {
            // The front wall is on the left, the lid on the right: 'top' parts are along the upper side wall.
            const [ear, inner, dust, dust2, front, tip, foot] = ['corner-front-top', 'inner-top', 'lid-side-top', 'lid-side-bottom', 'lid-front', 'catch-tip', 'catch'].map(part);
            const [base, lid, back, under] = ['base', 'lid', 'back', 'inner-bottom'].map(part);
            const count = Math.round(mm.lockCount);
            const mid = (i: number) => base.midX + (i - (count - 1) / 2) * mm.lockSpacing;
            const y = base.minY;
            const below = y + font * 1.8;
            const last = mid(count - 1) + mm.slot / 2;
            const long = (key: FlapKey, x: number, y0: number, y1: number, side: -1 | 1 = 1, share = 0.5): FlapPlace => ({ at: p(x + side * (half(key) + font * 0.6), y0 + (y1 - y0) * share), line: { a: p(x, y0), b: p(x, y1) } });
            const tab = mid(0);
            return {
                cornerFlap: () => down('cornerFlap', ear.minX + font * 0.5, ear.minY, ear.maxY),
                gapWidth: beside('gapWidth', base.minX + font, 1, ear.minY + font * 0.5, p(base.minX - mm.gapWidth / 2, ear.minY + font)),
                gapHeight: beside('gapHeight', base.minX - font * 1.5, -1, ear.maxY + font * 1.6, p(ear.maxX, ear.maxY - mm.gapHeight)),
                dustRelief: beside('dustRelief', base.minX + font, 1, ear.maxY + font * 3.4, p(base.minX - mm.dustRelief * 0.6, ear.maxY - mm.dustRelief * 0.3)),
                lockCount: () => lead(p(mid(0), base.maxY - font * 2.4), p(mid(0), base.maxY)),
                slot: () => across(mid(count - 1) - mm.slot / 2, last, below),
                lockSpacing: () => (count > 1 ? across(mid(0), mid(1), below + font * 3) : null),
                slotRadius: beside('slotRadius', last + font, 1, y - font * 1.6, p(last, y + mm.slotRadius)),
                lockTab: () => across(tab - mm.lockTab / 2, tab + mm.lockTab / 2, inner.minY + (mm.innerWall - mm.sideBody) + font * 1.6),
                innerWall: () => long('innerWall', inner.minX + font * 0.8, inner.minY, inner.minY + mm.innerWall, 1, 0.38),
                sideBody: () => long('sideBody', inner.maxX - font * 0.8, inner.minY + mm.innerWall - mm.sideBody, inner.minY + mm.innerWall, -1, 0.9),
                innerSetback: beside('innerSetback', under.minX - font * 1.4, -1, under.midY, p(under.minX, under.midY)),
                lidFlap: () => down('lidFlap', dust.midX, dust.minY, dust.maxY),
                dustAngle: () => lead(p(dust2.midX + font * 2.4, dust2.midY), p(lid.maxX - mm.dustOffset - leaning(mm.dustAngle, mm.lidFlap / 2), dust2.midY)),
                dustRadius: () => lead(p(dust.minX + font * 4, dust.minY - font * 1.6), corner('lid-side-top', -1, -1)),
                dustOffset: beside('dustOffset', lid.maxX - font * 2, -1, lid.minY + font * 2, p(lid.maxX - mm.dustOffset / 2, lid.minY)),
                rootRadius: beside('rootRadius', back.maxX - font, -1, dust.maxY + font * 3.9, p(back.maxX - mm.rootRadius * 0.7, dust.maxY - mm.rootRadius * 0.3)),
                baseRadius: beside('baseRadius', back.maxX + font, 1, dust.maxY + font * 3.8, p(back.maxX + mm.baseRadius * 0.7, dust.maxY - mm.baseRadius * 0.3)),
                tuck: () => across(lid.maxX, front.maxX, front.minY + front.height * 0.25),
                tuckRadius: () => lead(p(front.maxX - font * 2, front.minY - font * 1.2), corner('lid-front', 1, -1)),
                tuckAngle: () => lead(p(front.midX + font * 2, front.maxY + font * 2), p(front.midX, front.maxY - leaning(mm.tuckAngle, mm.tuck / 2))),
                catchReach: () => across(tip.minX, tip.maxX, tip.minY - mm.catchNotch - font * 1.2),
                catchDepth: () => across(foot.minX, foot.maxX, foot.maxY + mm.catchNotch + font * 1.4),
                catchWidth: () => long('catchWidth', foot.maxX + font * 0.6, foot.minY, foot.maxY),
                catchSlot: () => long('catchSlot', lid.maxX - font * 0.8, lid.midY - mm.catchSlot / 2, lid.midY + mm.catchSlot / 2, -1),
                catchRadius: () => lead(p(tip.minX - half('catchRadius') - font, tip.maxY + font * 1.4), corner('catch-tip', -1, 1)),
                catchNotch: beside('catchNotch', foot.maxX + font * 3, 1, foot.minY - mm.catchNotch, p(foot.minX + mm.catchNotch / 2, foot.minY - mm.catchNotch / 2)),
                bleed: bleed('lid-front'),
            };
        }
        case 'square-mailer': {
            // The lid is at the foot of the sheet: 'left' parts are on its right, 'right' ones on its left.
            const [ear, inner, dust, dust2, wing, wing2] = ['ear-front-left', 'side-left-inner', 'lid-dust-left', 'lid-dust-right', 'lid-front-ear-left', 'lid-front-ear-right'].map(part);
            const [base, lid] = ['base', 'lid'].map(part);
            // The slots along the right side wall, from the top, and those along the left one.
            const holes = panels.get('base')!.holes!.map((h) => bounds([h])).sort((a, b) => b.minX - a.minX || a.minY - b.minY);
            const slots = holes.slice(0, holes.length / 2);
            const other = holes[slots.length];
            const last = slots[slots.length - 1];
            const mid = (s: (typeof slots)[number]) => (s.minY + s.maxY) / 2;
            const gap = p(base.maxX, part('back').minY);
            const left = (key: FlapKey, x: number, y0: number, y1: number): FlapPlace => ({ at: p(x - half(key) - font * 0.6, (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) } });
            return {
                cornerFlap: () => across(ear.minX, ear.maxX, ear.midY - font * 0.4),
                gapWidth: beside('gapWidth', gap.x - font * 1.5, -1, gap.y - font * 2, p(gap.x - mm.gapWidth / 4, gap.y + mm.gapHeight / 2)),
                gapHeight: beside('gapHeight', gap.x + font, 1, gap.y - font * 1.6, p(gap.x + font * 0.6, gap.y + mm.gapHeight / 2)),
                gapRadius: beside('gapRadius', gap.x - font * 1.5, -1, gap.y + font * 2, p(gap.x - mm.gapWidth * 0.35, gap.y + mm.gapHeight * 0.85)),
                lockCount: beside('lockCount', other.maxX + font * 3.5, 1, base.minY - font * 2, p((other.minX + other.maxX) / 2, mid(other))),
                slot: () => left('slot', slots[0].minX - font * 0.6, slots[0].minY, slots[0].maxY),
                lockSpacing: () => left('lockSpacing', slots[0].minX - font * 2.4 - 2 * half('slot'), mid(slots[0]), mid(slots[1] ?? slots[0])),
                slotRadius: beside('slotRadius', last.minX - font * 1.5, -1, last.maxY + font * 1.5, p(last.minX, last.maxY)),
                innerWall: () => across(inner.minX, inner.maxX, inner.minY + font),
                innerBody: () => across(inner.minX, inner.minX + mm.innerBody, inner.maxY - font * 2.8),
                innerSetback: () => lead(p(inner.midX, inner.minY - font * 1.6), p(inner.midX, inner.minY - mm.innerSetback / 2)),
                lidFlap: () => across(dust.minX, dust.maxX, dust.midY),
                dustAngle: () => {
                    const { a, b } = dust2.panel.hinge!;
                    return lead(p(dust2.midX, dust2.midY + font * 1.2), p(dust2.midX, Math.max(a.y, b.y) - leaning(mm.dustAngle, mm.lidFlap / 2)));
                },
                backAngle: () => {
                    const { a, b } = dust2.panel.hinge!;
                    return lead(p(dust2.midX, dust2.midY - font * 1.2), p(dust2.midX, Math.min(a.y, b.y) + leaning(mm.backAngle, mm.lidFlap / 2)));
                },
                dustRadius: () => lead(p(dust.maxX + half('dustRadius') + font * 0.6, dust.minY - font * 0.2), corner('lid-dust-left', 1, -1)),
                rootRadius: beside('rootRadius', dust.maxX + font * 0.6, 1, dust.maxY - font, p(dust.minX + mm.rootRadius * 0.7, dust.maxY - mm.rootRadius * 0.7)),
                stepRadius: beside('stepRadius', lid.maxX - font * (params.style === style ? 1.5 : 2.4), -1, lid.maxY - font * 2, p(lid.maxX, lid.maxY)),
                wing: () => across(wing.minX, wing.maxX, wing.minY + wing.height * 0.35),
                wingRadius: () => lead(p(wing2.minX - half('wingRadius') - font * 0.6, wing2.minY + font), corner('lid-front-ear-right', -1, -1)),
                bleed: () => bleedPlace(inner.maxX, 1, mm.bleed, inner.midY, half('bleed'), font),
            };
        }
        case 'sweet-lid-base': {
            // Pacdora 16101202: the box is left of the lid, each flap's size on its own flap behind it.
            const [flap, other, wall, tab] = ['corner-back-left', 'corner-back-right', 'wall-back', 'tab-left'].map(part);
            const [lidFlap, lidOther, lidWall, lidTab, lidTop] = ['lid-corner-back-left', 'lid-corner-back-right', 'lid-wall-back', 'lid-tab-back', 'lid-base'].map(part);
            const corner = (key: 'wallRadius' | 'cornerRadius', b: typeof flap) => lead(p(b.maxX + half(key) + font * 0.8, b.minY - font), p(b.maxX - mm[key] * 0.3, b.minY + mm[key] * 0.3));
            return {
                cornerFlap: () => across(flap.minX, flap.maxX, flap.midY),
                wallRadius: () => corner('wallRadius', other),
                lidCornerFlap: () => across(lidFlap.minX, lidFlap.maxX, lidFlap.midY),
                cornerRadius: () => corner('cornerRadius', lidOther),
                tab: () => across(tab.minX, tab.maxX, tab.midY),
                lidTab: () => down('lidTab', lidTab.midX, lidTab.minY, lidTab.maxY),
                lidDepth: () => down('lidDepth', lidWall.minX + lidWall.width / 3, lidWall.minY, lidWall.maxY),
                foldOffset: () => lead(p(wall.minX + half('foldOffset') + font, wall.minY + font * 1.4), p(wall.minX + mm.foldOffset / 2, wall.minY + mm.foldOffset / 2)),
                partGap: () => across(part('tab-right').maxX, part('lid-tab-left').minX, lidTop.midY),
                bleed: () => bleedPlace(part('lid-inner-back').midX, 1, mm.bleed, part('lid-tab-front').maxY, half('bleed'), font),
            };
        }
        case 'four-fold-lid-base': {
            // The base is left of the lid: its sizes round its back wall, the lid's round its own.
            const [tab, inner, wall, end, web, side] = ['tab-back', 'inner-back', 'wall-back', 'end-back-left', 'web-right-back', 'inner-left'].map(part);
            const [lidWall, lidInner, lidTab, lidEnd, lidOther, lidTop] = ['lid-wall-back', 'lid-inner-back', 'lid-tab-back', 'lid-corner-back-right', 'lid-corner-back-left', 'lid-base'].map(part);
            return {
                tab: () => down('tab', tab.midX, tab.minY, tab.maxY),
                tabStep: () => lead(p(tab.maxX + half('tabStep') + font * 1.6, tab.midY), p(tab.maxX + mm.tabStep / 2, tab.maxY)),
                tabAngle: () => lead(p(tab.minX - half('tabAngle') - font, tab.midY - font * 0.4), p(tab.minX + (mm.tab / 2) * Math.tan((mm.tabAngle * Math.PI) / 180), tab.midY)),
                lidDepth: () => down('lidDepth', lidWall.midX - lidWall.width * 0.15, lidWall.minY, lidWall.maxY),
                slotRadius: () => lead(p(lidTop.minX + half('slotRadius') + font * 1.6, lidTop.minY + font * 1.4), p(lidTop.minX + mm.foldOffset * 0.7, lidTop.minY - mm.slotRadius * 0.6)),
                tuckGap: () => lead(p(lidTab.maxX + half('tuckGap') + font * 1.6, lidTab.midY), p(lidTab.maxX + mm.tuckGap / 2, lidTab.maxY)),
                lidCornerFlap: () => across(lidEnd.minX, lidEnd.maxX, lidEnd.midY),
                cornerRadius: () => lead(p(lidOther.minX - font * 0.4, lidOther.minY - font * 1.3), p(lidOther.minX + mm.cornerRadius * 0.3, lidOther.minY + mm.cornerRadius * 0.3)),
                cornerFlap: () => across(end.minX, end.maxX, end.midY),
                slot: () => lead(p(inner.maxX - half('slot') - font, wall.minY + font * 1.2), p(inner.maxX + font * 0.4, inner.maxY - mm.slot / 2)),
                lidTab: () => down('lidTab', lidTab.midX, lidTab.minY, lidTab.maxY),
                foldOffset: () => lead(p(side.maxX + half('foldOffset') + font, side.minY + font * 1.8), p(side.maxX - mm.foldOffset / 2, side.minY + mm.foldOffset / 2)),
                backAngle: () => lead(p(web.maxX + half('backAngle') + font * 0.8, web.minY + font * 0.6), p(web.maxX - (web.height / 2) * Math.tan((mm.backAngle * Math.PI) / 180), web.midY)),
                partGap: () => across(part('tab-right').maxX, part('lid-tab-left').minX, lidTop.midY),
                bleed: () => bleedPlace(lidInner.midX, 1, mm.bleed, part('lid-tab-front').maxY, half('bleed'), font),
            };
        }
        case 'finger-lid-base':
        case 'roll-lid-base': {
            // The base is left of the lid: its sizes round its left half, the lid's round its right half.
            const [corner, end, tab, shoulder, inner] = ['corner-left-back', 'end-back-left', 'tab-back', 'shoulder-front', 'inner-right'].map(part);
            const [lidCorner, lidEnd, lidTab, lidWall] = ['lid-corner-right-back', 'lid-end-back-right', 'lid-tab-back', 'lid-wall-back'].map(part);
            const baseWall = part('wall-front');
            const frontCorner = part('corner-left-front');
            const lidSide = part('lid-tab-left');
            /** The end flap's number is off the sheet, where the corner flap's below it is not in its way. */
            const ear = (b: typeof end, at: Pt): FlapPlace => ({ ...across(b.minX, b.maxX, b.midY), at });
            return {
                slot: () => lead(p(baseWall.minX + half('slot') + font * 1.2, frontCorner.maxY - font * 0.5), p(baseWall.minX - mm.slot / 2, frontCorner.maxY - font * 0.5)),
                foldOffset: () => lead(p(baseWall.minX + half('foldOffset') + font * 1.2, baseWall.minY - font), p(baseWall.minX - mm.foldOffset, baseWall.minY - mm.foldOffset / 2)),
                cornerFlap: () => down('cornerFlap', corner.minX + corner.width * 0.15, corner.minY, corner.maxY),
                endFlap: () => ear(end, p(end.midX, end.minY - font * 0.85)),
                tab: () => down('tab', tab.minX + tab.width * 0.9, tab.minY, tab.maxY),
                shoulder: () => lead(p(shoulder.midX - half('shoulder') - font, shoulder.midY + font * 1.1), p(shoulder.midX, shoulder.midY)),
                // Box with finger holes: the slot at the base's right front corner, and the hole in the lid's left wall.
                slotRadius: () => lead(p(baseWall.maxX - half('slotRadius') - font * 1.2, baseWall.minY - font), p(baseWall.maxX + mm.slotRadius, baseWall.minY)),
                slotDepth: () => lead(p(baseWall.maxX - half('slotDepth') - font * 1.2, baseWall.minY + font * 1.4), p(baseWall.maxX + mm.slot / 2, baseWall.minY + mm.slotDepth / 2)),
                thumbRadius: () => lead(p(part('lid-side-left').maxX + half('thumbRadius') + font, inner.midY - font * 2), p(part('lid-side-left').minX + mm.thumbRadius * 0.7, inner.midY - mm.thumbRadius * 0.7)),
                lidCornerFlap: () => down('lidCornerFlap', lidCorner.maxX - lidCorner.width * 0.15, lidCorner.minY, lidCorner.maxY),
                lidEndFlap: () => ear(lidEnd, p(lidEnd.maxX + half('lidEndFlap') + font * 0.6, lidEnd.midY)),
                lidTab: () => ({ ...down('lidTab', lidTab.midX, lidTab.minY, lidTab.maxY), at: p(lidTab.midX - half('lidTab') - font * 0.6, lidTab.midY) }),
                lidDepth: () => down('lidDepth', lidWall.midX, lidWall.minY, lidWall.maxY),
                partGap: () => across(part('tab-right').maxX, lidSide.minX, inner.midY),
                bleed: () => bleedPlace(baseWall.midX, 1, mm.bleed, part('tab-front').maxY, half('bleed'), font),
            };
        }
        case 'tuck-end-handle': {
            // Pacdora 112043: every number where its Details panel draws it, group by group (a screenshot of each opened
            // group, 23 December 2026). Pacdora writes small plain numbers right at their flap; ours are labels, so they
            // are drawn at six tenths of the usual size, one beside each arrow, clear of each other and of the cut they measure.
            const k = 0.6;
            const f = font * k;
            const hs = (key: FlapKey) => half(key) * k;
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            /** Pacdora sets a measuring arrow about this far (mm) off the edge it measures. */
            const off = 4;
            const acrossS = (x0: number, x1: number, y: number, labelY = y + f * 1.25): FlapPlace => small({ at: p((x0 + x1) / 2, labelY), line: { a: p(x0, y), b: p(x1, y) } });
            const downS = (key: FlapKey, x: number, y0: number, y1: number, s: 1 | -1 = 1): FlapPlace => small({ at: p(x + s * (hs(key) + f * 0.45), (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) } });
            const leadS = (at: Pt, to: Pt): FlapPlace => small({ at, to });
            const [flap, wall1, lock, dust, roof1, tuck, thumb, wall4] = ['glue', 'wall-1', 'bottom-1', 'bottom-2', 'roof-1', 'tuck', 'thumb', 'wall-4'].map(part);
            const [crease, foot] = [wall1.maxX, wall1.maxY];
            // A box so high and narrow that it has no slot: a point in the middle, where Pacdora's own path shrinks to.
            const slotsOf = (piece: typeof roof1) => (piece.panel.holes?.length ? piece.panel.holes : [[p(piece.midX, piece.midY)]]).map((h) => bounds([h]));
            const grip = slotsOf(roof1)[0];
            // The handle slot of the tuck, the wider of its two openings: Pacdora shows the slot's radius and SP1 there.
            const slot = slotsOf(tuck).reduce((w, h) => (h.maxX - h.minX > w.maxX - w.minX ? h : w));
            // The dust flap's deepest edge and the knee above it, where its short leaning end starts.
            const deep = dust.panel.polygon.filter((q) => q.y > dust.maxY - 1e-6);
            const hook = (Math.min(...deep.map((q) => q.x)) + Math.max(...deep.map((q) => q.x))) / 2;
            const knees = dust.panel.polygon.filter((q) => Math.abs(q.y - (dust.maxY - mm.sideTab)) < 1e-6);
            const knee = knees.length ? knees.reduce((w, q) => (q.x < w.x ? q : w)) : p(hook, dust.maxY - mm.sideTab);
            const lean = p(knee.x - leaning(mm.autoAngle, mm.sideTab * 0.35), knee.y + mm.sideTab * 0.35);
            // The notch of the lock flap: the part of it that stops short of its end.
            const notch = lock.panel.polygon.filter((q) => Math.abs(q.y - (lock.maxY - mm.notchDepth)) < 1e-6);
            const [left, right] = notch.length ? [Math.min(...notch.map((q) => q.x)), Math.max(...notch.map((q) => q.x))] : [lock.minX, lock.maxX];
            const tuckSide = p(tuck.minX + leaning(mm.tuckAngle, tuck.height / 2), tuck.midY);
            const tuckCorner = p(tuck.minX + leaning(mm.tuckAngle, tuck.height) + mm.tuckRadius * 0.3, tuck.minY + mm.tuckRadius * 0.3);
            const slotCorner = p(slot.minX + mm.handleRadius * 0.3, slot.minY + mm.handleRadius * 0.3);
            const slotTopX = slot.maxX + off;
            const bleedY = wall4.midY;
            const thumbY = thumb.minY - Math.min(off, (thumb.minY - tuck.minY) / 2);
            return {
                // Glue flap: across the flap at mid height, its number under the arrow; GT at the flap's slanted top end.
                glue: () => acrossS(flap.minX, flap.maxX, flap.midY),
                glueAngle: () => leadS(p(flap.minX - hs('glueAngle') - f * 0.5, flap.minY - f * 0.6), p(flap.midX, flap.minY + leaning(mm.glueAngle, mm.glue) / 2)),
                // Snap-lock bottom: the notch depth in the middle of the notch, MR at the foot of its left leg, K3 down the
                // middle of the dust flap's foot, MT at that flap's leaning end, BR and RY at the crease corner.
                notchDepth: () => downS('notchDepth', (left + right) / 2, lock.maxY - mm.notchDepth, lock.maxY),
                sideTabRadius: () => leadS(p(left + hs('sideTabRadius') + f * 0.5, lock.maxY + f * 0.95), p(left - mm.sideTabRadius * 0.29, lock.maxY - mm.sideTabRadius * 0.29)),
                sideTab: () => downS('sideTab', hook, dust.maxY - mm.sideTab, dust.maxY),
                autoAngle: () => leadS(p(lean.x - hs('autoAngle') - f * 1.2, lean.y), lean),
                baseRadius: () => leadS(p(crease - hs('baseRadius') - f * 0.8, foot - f * 1.8), p(crease - mm.baseRadius * 0.7, foot + mm.baseRaise)),
                baseRaise: () => leadS(p(crease + hs('baseRaise') + f * 1.2, foot), p(crease, foot + mm.baseRaise / 2)),
                // Gable top: the roof's height between the handle slot and the right crease, its number right of the arrow;
                // T on the tuck's leaning side, R above its corner, SD beside its right foot.
                roof: () => downS('roof', grip.maxX + (roof1.maxX - grip.maxX) * 0.37, roof1.minY, roof1.maxY),
                tuckAngle: () => leadS(p(tuckSide.x - hs('tuckAngle') - f, tuckSide.y), tuckSide),
                tuckRadius: () => leadS(p(tuckCorner.x, tuck.minY - f * 1.1), tuckCorner),
                ridge: () => leadS(p(tuck.maxX + hs('ridge') + f * 1.2, tuck.maxY), p(tuck.maxX, tuck.maxY + mm.ridge / 2)),
                // Locking tabs and slots: the thumb cut's width on an arrow above it (its number beside that arrow: a label
                // inside the cut would hide it), Y right of the cut, SP left of it from the top edge down.
                thumbWidth: () => small({ at: p(thumb.maxX + hs('thumbWidth') + f * 0.45, thumbY - f * 0.45), line: { a: p(thumb.minX, thumbY), b: p(thumb.maxX, thumbY) } }),
                thumbDepth: () => downS('thumbDepth', thumb.maxX + off, thumb.minY, thumb.maxY),
                lockOffset: () => downS('lockOffset', thumb.minX - off, tuck.minY, thumb.minY, -1),
                // Carrying handle: the slot's width on an arrow under the front slot, SW down its middle; R1 and SP1 on the
                // tuck's slot, SP1 from the slot's top down to the crease, its number under the slot beside the arrow.
                handleWidth: () => acrossS(grip.minX, grip.maxX, grip.maxY + off),
                handleHeight: () => downS('handleHeight', (grip.minX + grip.maxX) / 2, grip.minY, grip.maxY),
                handleRadius: () => leadS(p(slotCorner.x, slot.minY - f * 1.6), slotCorner),
                handleTop: () => small({ at: p(slotTopX - hs('handleTop') - f * 0.45, (slot.maxY + tuck.maxY) / 2), line: { a: p(slotTopX, tuck.maxY - mm.handleTop), b: p(slotTopX, tuck.maxY) } }),
                bleed: () => small({ at: p(wall4.maxX + mm.bleed + hs('bleed') + f * 0.45, bleedY), ...(mm.bleed ? { line: { a: p(wall4.maxX, bleedY), b: p(wall4.maxX + mm.bleed, bleedY) } } : {}) }),
            };
        }
        case 'flip-top-folio': {
            // Pacdora 156260: every number where its Details panel draws it, group by group (one screenshot with every
            // group closed and one of each opened group, 23 December 2026), in the upper left quarter of the sheet as there.
            // Pacdora writes small plain numbers right at their flap; ours are labels, so they are drawn at six tenths of
            // the usual size and set just off the cut they measure, on the side Pacdora writes the number.
            const { drawing: d } = flipTopFolioSheet(params);
            const { x, y, marks, rules } = d;
            const f = font * 0.6;
            /** Half the width and half the height of a small label as it is drawn (flapAnnotations). */
            const hw = (key: FlapKey) => (half(key) - 0.45 * font) * 0.708 + 0.27 * font;
            const tall = f * 0.725;
            const off = f * 0.45;
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            const leadS = (at: Pt, to: Pt): FlapPlace => small({ at, to });
            const right = (q: number) => d.width - q;
            const round = (cx: number, cy: number, r: number, deg: number) => p(cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180));
            const W = d.height - 2 * y.base;
            const slotMid = (i: number) => (d.slots[i][0] + d.slots[i][1]) / 2;
            // Corner flaps: the flap's length at mid height of the strip; NY in the gap under it, 15 mm left of the base crease.
            const flapMid = (y.strip + y.flapFoot) / 2;
            const gapX = x.base - Math.min(15, (x.end - x.flap) / 2);
            // The thumb cut: straight in from the crease, then round.
            const [depth, r3] = [Math.max(rules.thumbDepth, rules.thumbRadius), rules.thumbRadius];
            const lidArrow = x.middle + Math.max((d.width - 2 * x.lid) * 0.08, r3 + 4);
            const [low, foot] = marks.wingEdge;
            const wingEdge = p(low.x + (foot.x - low.x) * 0.7, low.y + (foot.y - low.y) * 0.7);
            const tuckSideAt = p(marks.tuckSide.x - f * 0.8 - hw('backAngle'), marks.tuckSide.y - f * 0.3);
            return {
                // Corner flaps: the arrow across the upper left flap, its number under the arrow near its right end. NY: its
                // number right of the arrows at the corner (above the gap, which a label on it would hide). NX: at the right
                // corner, across the base crease in the gap, its number above. R: a lead from the corner into the base.
                cornerFlap: () => small({ at: p(gapX - off - hw('cornerFlap'), flapMid + f * 1.05), line: { a: p(x.flap, flapMid), b: p(x.end, flapMid) } }),
                gapHeight: () => small({ at: p(gapX + off + hw('gapHeight'), y.flapFoot - f * 0.3 - tall), line: { a: p(gapX, y.flapFoot), b: p(gapX, y.base) } }),
                gapWidth: () => small({ at: p(right(x.base), y.flapFoot - f * 0.3 - tall), line: { a: p(right(x.base) - mm.gapWidth / 2, (y.flapFoot + y.base) / 2), b: p(right(x.base) + mm.gapWidth / 2, (y.flapFoot + y.base) / 2) } }),
                gapRadius: () => leadS(p(x.base + f * 1.2 + hw('gapRadius'), y.base + W / 12 + f * 1.2), round(x.end - rules.gapRadius, y.base - rules.gapRadius, rules.gapRadius, 45)),
                // Locking tabs and slots: the count is not drawn, as on Pacdora (it is set in the panel).
                // SP: just right of the left wall's slots, from the middle of one to the middle of the next (with one slot,
                // the same length about its middle), its number right of the arrow. SX: on the step at the top of the
                // wall's fold strip, its number left of the arrows, above the wall.
                lockCount: () => null,
                lockSpacing: () => {
                    const [a, b] = d.slots.length > 1 ? [slotMid(0), slotMid(1)] : [slotMid(0) - rules.pitch / 2, slotMid(0) + rules.pitch / 2];
                    return small({ at: p(x.lid + 4 + off + hw('lockSpacing'), (a + b) / 2), line: { a: p(x.lid + 4, a), b: p(x.lid + 4, b) } });
                },
                innerSetback: () => small({ at: p(x.roll - off - hw('innerSetback'), y.base + rules.step / 2 - f * 0.35 - tall), line: { a: p(x.roll, y.base), b: p(x.roll, y.base + rules.step) } }),
                // Lid side flaps: the arrow down the tuck flap a little right of its middle, its number right of the arrow.
                // MT under the wing's lower slanted edge near the lid crease, MR left of the wing at its lower corner, MT1
                // left of the tuck flap's slanted side at two thirds of its height, MR1 up and left of its top corner, R1
                // from the foot of the wing into the end strip below.
                lidFlap: () => small({ at: p(lidArrow + off + hw('lidFlap'), y.tuck / 2), line: { a: p(lidArrow, 0), b: p(lidArrow, y.tuck) } }),
                dustAngle: () => leadS(p(wingEdge.x, y.lid + f * 0.3 + tall), wingEdge),
                dustRadius: () => leadS(p(x.wing - f * 0.8 - hw('dustRadius'), marks.wingCorner.y), marks.wingCorner),
                backAngle: () => leadS(tuckSideAt, marks.tuckSide),
                tuckRadius: () => leadS(p(marks.tuckCorner.x - f * 0.5 - hw('tuckRadius'), Math.min(marks.tuckCorner.y - f * 0.6, tuckSideAt.y - tall - 1) - tall), marks.tuckCorner),
                rootRadius: () => leadS(p(x.lid + f * 1.2 + hw('rootRadius'), y.lid + f * 1.6), marks.root),
                // Thumb cut: how far the cut reaches into the lid, down its middle, its number under the cut; R3 at the
                // right of its round end, its number right of the cut on the crease line.
                thumbDepth: () => small({ at: p(x.middle, y.tuck + depth + f * 0.35 + tall), line: { a: p(x.middle, y.tuck), b: p(x.middle, y.tuck + depth) } }),
                thumbRadius: () => leadS(p(x.middle + Math.max(r3 + f, hw('thumbDepth') + f * 0.3) + hw('thumbRadius'), y.tuck), round(x.middle, y.tuck + depth - r3, r3, 45)),
                // Bleed: Pacdora does not draw it; ours is beside the first tab of the right wall, as on our other boxes.
                bleed: () => small({ at: p(right(x.tab) + mm.bleed + off + hw('bleed'), slotMid(0)), ...(mm.bleed ? { line: { a: p(right(x.tab), slotMid(0)), b: p(right(x.tab) + mm.bleed, slotMid(0)) } } : {}) }),
            };
        }
        case 'fefco-0471': {
            // Pacdora 156000: every number where its Details panel draws it (every group shut, and the two groups that
            // open, 24 December 2026). Pacdora writes small plain numbers right at their flap; ours are labels, so they
            // are drawn at six tenths of the usual size, on the side of the arrow Pacdora writes the number.
            const { drawing: d } = fefco0471Sheet(params);
            const { x, y, marks } = d;
            const f = font * 0.6;
            /** Half the width and half the height of a small label as it is drawn (flapAnnotations). */
            const hw = (key: FlapKey) => (half(key) - 0.45 * font) * 0.708 + 0.27 * font;
            const tall = f * 0.725;
            const off = f * 0.45;
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            const right = (q: number) => d.width - q;
            // Pacdora's arrows that measure along a crease or a cut are drawn 3.9 mm off it.
            const beside = 3.9;
            const under = (cx: number, cy: number): Pt => p(cx, cy + f * 0.35 + tall);
            const above = (cx: number, cy: number): Pt => p(cx, cy - f * 0.35 - tall);
            const floorX = x.tabLeft / 2;
            const flapMid = (y.frontFlap + y.frontFlapEnd) / 2;
            const wallMid = (y.wallTop + y.wallFoot) / 2;
            const earCorner = p(right(marks.earCorner.x), marks.earCorner.y);
            return {
                // Folding bottom panel: upright in the left floor flap, half way between the sheet's edge and the slot, its
                // number right of the arrow. OF3: on the left end of the crease under the base, 3.9 mm below the front
                // wall's corner, its number right of the arrow. On a flap typed shorter than the number is high, the number
                // starts at the flap's crease, clear of the tab's arrow over it.
                flapSideBottom: () => small({ at: p(floorX + off + hw('flapSideBottom'), Math.max((y.wallFoot + y.floorEnd) / 2, y.wallFoot + tall)), line: { a: p(floorX, y.wallFoot), b: p(floorX, y.floorEnd) } }),
                fefco0471FrontInset: () => small({ at: p(x.front + off + hw('fefco0471FrontInset'), y.frontFlap + beside), line: { a: p(x.base, y.frontFlap + beside), b: p(x.front, y.frontFlap + beside) } }),
                // Lid side flaps: across the left side flap of the front wall at mid height, its number under the arrow.
                // TRH: along the sheet's top edge from the lid flap's right crease to the end of the right ear, its number
                // above. TRR: at the round corner of the right ear, its number outside it.
                fefco0471SideFlap: () => small({ at: under((x.flapEnd + x.front) / 2, flapMid), line: { a: p(x.flapEnd, flapMid), b: p(x.front, flapMid) } }),
                dust: () => small({ at: above(right((x.ear + x.earEnd) / 2), 0), line: { a: p(right(x.ear), 0), b: p(right(x.earEnd), 0) } }),
                dustRadius: () => small({ at: p(earCorner.x + f * 0.8 + hw('dustRadius'), earCorner.y + f * 0.3), to: earCorner }),
                // Locking tab width: 3.9 mm above the left slot, its number above the arrow.
                lockTab: () => small({ at: above((x.tabLeft + x.tabRight) / 2, y.wallFoot - beside), line: { a: p(x.tabLeft, y.wallFoot - beside), b: p(x.tabRight, y.wallFoot - beside) } }),
                // Fold offset: between the base's corner and the back wall's left crease, 3.9 mm below the top of the
                // side wall, its number right of the arrow.
                foldOffset: () => small({ at: p(x.back + off + hw('foldOffset'), y.wallTop + beside), line: { a: p(x.base, y.wallTop + beside), b: p(x.back, y.wallTop + beside) } }),
                // Second layer height offset: 3.9 mm right of the back wall's left crease, from the floor flap's crease
                // down to the base's, its number under the arrow.
                fefcoSecondLayerOffset: () => small({ at: under(x.back + beside, y.base), line: { a: p(x.back + beside, y.wallFoot), b: p(x.back + beside, y.base) } }),
                // Fold offset 2: 3.9 mm right of the left ear's crease, from the foot of the ear down to the lid's front
                // crease, its number under the arrow.
                secondOffset: () => small({ at: under(x.ear + beside, y.lidFront), line: { a: p(x.ear + beside, y.earFoot), b: p(x.ear + beside, y.lidFront) } }),
                // Bleed: Pacdora does not draw it; ours is beside the right side wall, as on our other boxes.
                bleed: () => small({ at: p(d.width + mm.bleed + off + hw('bleed'), wallMid), ...(mm.bleed ? { line: { a: p(d.width, wallMid), b: p(d.width + mm.bleed, wallMid) } } : {}) }),
            };
        }
        case 'tuck-back-open': {
            const [back, wall1, front, lock, tab, lid, dust, notch, side, tongue] = ['back', 'side-1', 'front', 'top-back', 'lock-tab', 'top-front', 'dust-1', 'bottom-back', 'bottom-side-1', 'bottom-front'].map(part);
            const size = dims(params);
            const [crease, foot] = [back.maxX, front.minY + size.D];
            const under = back.minY;
            const grip = bounds([lid.panel.holes![0]]);
            const strap = bounds([lock.panel.holes![1]]);
            const straps = bounds(lock.panel.holes!);
            const slit = lock.midX + mm.tongueTip / 2;
            return {
                glue,
                glueAngle,
                notchDepth: () => down('notchDepth', notch.midX, notch.maxY - mm.notchDepth, notch.maxY),
                shoulder: () => across(notch.minX, notch.minX + mm.shoulder, notch.maxY - mm.notchDepth - font),
                sideTab: () => down('sideTab', side.maxX - font * 2, side.maxY - mm.sideTab, side.maxY),
                autoAngle: () => lead(p(side.minX + font * 1.6, side.maxY - mm.sideTab), p(side.minX + size.W / 2 - leaning(mm.autoAngle, mm.sideTab / 2), side.maxY - mm.sideTab / 2)),
                sideTabRadius: () => lead(p(notch.minX + mm.shoulder, notch.maxY + font * 1.8), p(notch.minX + mm.shoulder - mm.sideTabRadius * 0.3, notch.maxY - mm.sideTabRadius * 0.3)),
                tongueRadius: () => lead(p(tongue.midX, tongue.maxY + font * 1.8), p(tongue.maxX - mm.shoulder - mm.tongueRadius * 0.3, tongue.maxY - mm.tongueRadius * 0.3)),
                baseRadius: beside('baseRadius', crease - font * 1.5, -1, foot - font * 2.2, p(crease - mm.baseRadius * 0.7, foot + mm.baseRaise)),
                baseRaise: beside('baseRaise', crease + font * 1.5, 1, foot - font * 2.2, p(crease, foot + mm.baseRaise / 2)),
                tuck: () => down('tuck', tab.maxX + font * 0.6, tab.minY, tab.maxY),
                slotHeight: () => lead(p(tab.minX - font * 1.5, tab.maxY - font), p(tab.midX - mm.slotLength * 0.4, tab.maxY - mm.slotHeight / 2)),
                lockTab: () => across(tab.minX, tab.maxX, tab.minY - font),
                slotLength: () => across(tab.midX - mm.slotLength / 2, tab.midX + mm.slotLength / 2, tab.maxY - mm.slotHeight - font * 0.6),
                lockRadius: () => lead(p(tab.minX - font * 1.4, tab.minY - font), p(tab.minX + mm.lockRadius * 0.3, tab.minY + mm.lockRadius * 0.3)),
                thumbWidth: () => across(tab.midX - mm.thumbWidth / 2, tab.midX + mm.thumbWidth / 2, tab.maxY + mm.thumbDepth + font * 0.6),
                thumbDepth: () => lead(p(tab.midX + mm.thumbWidth / 2 + font * 2, tab.maxY + font * 1.4), p(tab.midX, tab.maxY + mm.thumbDepth)),
                tongueRise: () => down('tongueRise', lock.midX, under - mm.tongueRise, under),
                tongueShoulder: () => down('tongueShoulder', slit + font * 0.6, under, under + mm.tongueShoulder),
                tabRadius: () => lead(p(lock.midX - mm.tongueTip / 2 - font * 1.4, under - mm.tongueRise - font), p(lock.midX - mm.tongueTip / 2 + mm.tabRadius * 0.3, under - mm.tongueRise + mm.tabRadius * 0.3)),
                slitLength: () => across(lock.midX - mm.slitLength / 2, lock.midX + mm.slitLength / 2, under + font),
                lockGap: () => lead(p(lock.midX + mm.lockTab / 2 + font * 1.6, under - font * 1.8), p(lock.midX + (mm.lockTab + mm.lockGap) / 2, under - mm.slotHeight / 2)),
                tabStep: () => lead(p(tab.maxX + font * 3, tab.maxY - font), p(tab.maxX + 1, tab.maxY - mm.tabStep / 2)),
                cornerRadius: () => lead(p(lock.minX - font, lock.minY - font), p(lock.minX + mm.dustGap / 2 + mm.cornerRadius * 0.3, lock.minY + mm.cornerRadius * 0.3)),
                handleWidth: () => across(straps.minX, straps.maxX, straps.minY - font * 0.4),
                notchWidth: () => across(lid.midX - mm.notchWidth / 2, lid.midX + mm.notchWidth / 2, grip.maxY + font),
                handleHeight: () => down('handleHeight', strap.maxX + font * 0.6, strap.minY, strap.maxY),
                slot: () => lead(p(strap.maxX + font, strap.maxY + font * 1.2), p(strap.maxX - mm.slot / 2, strap.maxY - mm.slot / 2)),
                outerLength: () => across(grip.minX, grip.maxX, grip.minY - font * 0.5),
                hookHeight: () => down('hookHeight', grip.maxX + font * 0.4, grip.maxY - mm.hookHeight, grip.maxY),
                dust: () => down('dust', dust.maxX - font * 2, dust.minY, wall1.minY),
                dustGap: () => lead(p(front.minX + font * 1.5, front.minY - font * 1.2), p(front.minX, front.minY - font * 1.2)),
                dustRadius: () => lead(p(dust.maxX - font, dust.minY - font * 1.4), p(dust.maxX - mm.dustRadius * 0.3, dust.minY + mm.dustRadius * 0.3)),
                tabAngle: () => lead(p(dust.midX - font * 2.4, dust.minY - font), p(dust.midX - size.W * 0.12, dust.minY + font)),
                dustAngle: () => lead(p(dust.minX + font * 2.4, dust.midY), p(dust.minX, dust.midY)),
                foldOffset: () => lead(p(crease + font * 1.8, under + font * 1.6), p(crease, under - mm.foldOffset / 2)),
                bleed: () => bleedPlace(front.midX, 1, mm.bleed, tongue.maxY, half('bleed'), font),
            };
        }
        case 'snap-back-open': {
            const [back, wall, front, lid, tuck, dust, notch, side, tongue] = ['back', 'side-1', 'front', 'top-lid', 'top-tuck', 'top-dust-1', 'bottom-back', 'bottom-side-1', 'bottom-front'].map(part);
            const size = dims(params);
            const foot = front.minY + size.D;
            const end = notch.maxY;
            const post = back.maxX;
            const [lidY, dustY] = [front.minY, front.minY + mm.dustOffset];
            const cut = lid.minY;
            const outer = wall.minX + mm.dustGap;
            const slopeY = dustY - (mm.dust + mm.dustFoot + mm.dustShoulderHeight) / 2;
            const slopeX = outer + mm.dustShoulderWidth + leaning(mm.dustAngle, (mm.dust - mm.dustFoot - mm.dustShoulderHeight) / 2);
            const hookX = side.minX + mm.lockLength;
            const slot = p(notch.midX - mm.slotWidth / 2, foot + size.W / 2);
            return {
                glue,
                glueAngle,
                tuck: () => down('tuck', tuck.midX, tuck.minY, cut + mm.lockOffset),
                lock: () => across(front.minX, front.minX + mm.lock, cut + font * 0.8),
                tuckRadius: () => lead(p(front.minX - half('tuckRadius') - font, tuck.minY - font), p(front.minX + mm.tuckGap + mm.tuckRadius * 0.3, tuck.minY + mm.tuckRadius * 0.3)),
                tuckAngle: () => lead(p(front.maxX + half('tuckAngle') + font, tuck.minY - font * 0.4), p(front.maxX - mm.tuckGap, cut - mm.tuck * 0.3)),
                tuckGap: () => lead(p(front.maxX + half('tuckGap') + font, tuck.minY + font * 1.4), p(front.maxX - mm.tuckGap / 2, cut)),
                lockOffset: () => lead(p(front.maxX - mm.lock - half('lockOffset') - font * 1.4, cut - font * 1.2), p(front.maxX - mm.lock, cut + mm.lockOffset / 2)),
                lockNotch: () => lead(p(front.maxX - mm.lock - half('lockNotch') - font * 1.4, cut + font * 2.4), p(front.maxX - mm.lock, cut + mm.lockOffset + mm.lockNotch)),
                lockRadius: () => lead(p(front.minX + mm.lock + half('lockRadius') + font * 1.4, cut - font * 1.2), p(front.minX + mm.lock - mm.lockRadius * 0.3, cut + mm.lockRadius * 0.3)),
                dust: () => down('dust', dust.midX, dust.minY, dustY),
                dustRadius: () => lead(p(dust.minX - half('dustRadius') - font * 0.4, dust.minY - font), p(outer + mm.dustShoulderWidth + leaning(mm.dustAngle, mm.dust - mm.dustFoot) + mm.dustRadius * 0.3, dust.minY + mm.dustRadius * 0.3)),
                dustAngle: () => lead(p(dust.minX - half('dustAngle') - font, slopeY), p(slopeX, slopeY)),
                dustGap: () => lead(p(wall.minX - half('dustGap') - font, dustY + font * 1.6), p(wall.minX + mm.dustGap / 2, dustY)),
                dustFoot: () => down('dustFoot', outer + font * 0.4, dustY - mm.dustFoot, dustY),
                dustShoulderWidth: () => lead(p(dust.minX - half('dustShoulderWidth') - font * 2.6, dustY - mm.dustFoot - mm.dustShoulderHeight - font * 0.2), p(outer + mm.dustShoulderWidth / 2, dustY - mm.dustFoot - mm.dustShoulderHeight)),
                dustShoulderHeight: () => lead(p(dust.minX - half('dustShoulderHeight') - font * 1.2, dustY - font * 0.8), p(outer, dustY - mm.dustFoot - mm.dustShoulderHeight / 2)),
                dustLidGap: () => lead(p(front.minX - mm.dustLidGap - half('dustLidGap') - font * 1.4, dustY - font * 3), p(front.minX - mm.dustLidGap / 2, dustY - mm.dustLidFoot)),
                dustLidFoot: () => lead(p(front.maxX + half('dustLidFoot') + font * 1.6, dustY - font * 2), p(front.maxX + mm.dustLidGap, dustY - mm.dustLidFoot / 2)),
                dustLidTop: () => lead(p(front.minX - mm.dustLidTop - half('dustLidTop') - font, dust.minY - font), p(front.minX - mm.dustLidTop / 2, dust.minY)),
                dustRelief: () => lead(p(front.minX + half('dustRelief') + font * 1.2, lidY + font * 1.8), p(front.minX - mm.dustRelief, lidY + mm.dustRelief * 0.8)),
                dustOffset: () => lead(p(front.minX - half('dustOffset') - font * 1.6, dustY + font * 1.6), p(front.minX - mm.dustRelief, (lidY + dustY) / 2)),
                notchDepth: () => down('notchDepth', notch.midX, end - mm.notchDepth, end),
                sideTab: () => down('sideTab', hookX + mm.sideTabRadius, end - mm.sideTab, end),
                autoAngle: () => lead(p(hookX - half('autoAngle') - font * 1.2, end - mm.sideTab * 0.3), p(hookX - leaning(mm.autoAngle, mm.sideTab * 0.4), end - mm.sideTab * 0.6)),
                sideTabRadius: () => lead(p(slot.x - half('sideTabRadius') - font * 0.4, end + font * 1.5), p(slot.x - mm.sideTabRadius * 0.3, end - mm.sideTabRadius * 0.3)),
                tongueRadius: () => lead(p(notch.midX, end + font * 1.5), p(slot.x + mm.slotWidth / 3 + mm.tongueRadius * 0.3, end - mm.tongueRadius * 0.3)),
                baseRadius: beside('baseRadius', post - font * 1.5, -1, foot - font * 1.6, p(post - mm.baseRadius * 0.7, foot + mm.baseRaise)),
                baseRaise: beside('baseRaise', post + font * 1.5, 1, foot - font * 1.6, p(post, foot + mm.baseRaise / 2)),
                slotWidth: () => across(slot.x, slot.x + mm.slotWidth, slot.y - font * 2.2),
                lockLength: () => across(side.minX, hookX, end + font * 0.5),
                flapSide: () => down('flapSide', side.maxX - font * 2.4, foot, foot + mm.flapSide),
                bleed: () => bleedPlace(front.midX, 1, mm.bleed, tongue.maxY + mm.notchDepth, half('bleed'), font),
            };
        }
        case 'ribbon-tray': {
            // As on Pacdora: the numbers are on the left flaps and the box's column.
            const [base, side, dust, tray, inner] = ['base', 'side-left', 'dust-left', 'tray-back-left', 'inner-lid'].map(part);
            const y = base.minY + mm.foldOffset;
            const notch = dust.minX + mm.thumbDepth;
            return {
                cornerFlap: () => ({ ...down('cornerFlap', tray.minX + font * 0.4, y - mm.cornerFlap, y), at: p(tray.minX - half('cornerFlap') - font * 0.2, y - mm.cornerFlap / 2) }),
                gapWidth: beside('gapWidth', base.minX + font, 1, y - mm.gapHeight - font * 3.2, p(base.minX - mm.gapWidth / 2, y - mm.gapHeight - font)),
                gapHeight: beside('gapHeight', base.minX + font, 1, y - font * 1.2, p(base.minX - mm.gapWidth, y - mm.gapHeight / 2)),
                dustRelief: beside('dustRelief', base.minX + font, 1, y + font * 1.2, p(base.minX - mm.dustRelief, y)),
                holeRadius: beside('holeRadius', base.midX + mm.holeRadius + font, 1, base.minY + font * 1.6, p(base.midX + mm.holeRadius * 0.7, base.minY + mm.holeRadius * 0.7)),
                thumbDepth: () => across(dust.minX, notch, base.midY - font * 1.6),
                thumbRadius: beside('thumbRadius', dust.maxX + font * 0.6, 1, base.midY + font * 1.6, p(notch, base.midY)),
                dust: () => across(dust.minX, dust.maxX, dust.minY + font * 0.3),
                lidFlap: () => down('lidFlap', inner.minX + font * 0.8, inner.minY, inner.minY + mm.lidFlap),
                foldOffset: beside('foldOffset', side.maxX - font * 1.4, -1, base.maxY - font * 1.4, p(side.maxX - mm.gapWidth, base.maxY - mm.foldOffset / 2)),
                bleed: bleed('inner-lid'),
            };
        }
        case 'square-box': {
            // The top's own: on the back's lid and the dust flap to its right.
            const [wall, front, lid, tuck, dust, last] = ['side-1', 'back', 'top-lid', 'top-tuck', 'top-dust-1', 'bottom-lid'].map(part);
            const [lidY, dustY] = [front.minY, front.minY + mm.dustOffset];
            const cut = lid.minY;
            const outer = wall.maxX - mm.dustGap;
            const slopeY = dustY - (mm.dust + mm.dustFoot + mm.dustShoulderHeight) / 2;
            const slopeX = outer - mm.dustShoulderWidth - leaning(mm.dustAngle, (mm.dust - mm.dustFoot - mm.dustShoulderHeight) / 2);
            return {
                glue,
                glueAngle,
                tuck: () => down('tuck', tuck.midX, tuck.minY, cut + mm.lockOffset),
                lock: () => across(front.minX, front.minX + mm.lock, cut + font * 0.8),
                tuckRadius: () => lead(p(front.minX - half('tuckRadius') - font, tuck.minY - font), p(front.minX + mm.tuckGap + mm.tuckRadius * 0.3, tuck.minY + mm.tuckRadius * 0.3)),
                tuckAngle: () => lead(p(front.maxX + half('tuckAngle') + font, tuck.minY - font * 0.4), p(front.maxX - mm.tuckGap, cut - mm.tuck * 0.3)),
                tuckGap: () => lead(p(front.maxX + half('tuckGap') + font, tuck.minY + font * 1.4), p(front.maxX - mm.tuckGap / 2, cut)),
                lockOffset: () => lead(p(front.maxX - mm.lock - half('lockOffset') - font * 1.4, cut - font * 1.2), p(front.maxX - mm.lock, cut + mm.lockOffset / 2)),
                lockNotch: () => lead(p(front.maxX - mm.lock - half('lockNotch') - font * 1.4, cut + font * 2.4), p(front.maxX - mm.lock, cut + mm.lockOffset + mm.lockNotch)),
                lockRadius: () => lead(p(front.minX + mm.lock + half('lockRadius') + font * 1.4, cut - font * 1.2), p(front.minX + mm.lock - mm.lockRadius * 0.3, cut + mm.lockRadius * 0.3)),
                dust: () => down('dust', dust.midX, dust.minY, dustY),
                dustRadius: () => lead(p(dust.maxX + half('dustRadius') + font * 0.4, dust.minY - font), p(outer - mm.dustShoulderWidth - leaning(mm.dustAngle, mm.dust - mm.dustFoot) - mm.dustRadius * 0.3, dust.minY + mm.dustRadius * 0.3)),
                dustAngle: () => lead(p(dust.maxX + half('dustAngle') + font, slopeY), p(slopeX, slopeY)),
                dustGap: () => lead(p(wall.maxX + half('dustGap') + font, dustY + font * 1.6), p(wall.maxX - mm.dustGap / 2, dustY)),
                dustFoot: () => down('dustFoot', outer - font * 0.4, dustY - mm.dustFoot, dustY),
                dustShoulderWidth: () => lead(p(dust.maxX + half('dustShoulderWidth') + font * 2.6, dustY - mm.dustFoot - mm.dustShoulderHeight - font * 0.2), p(outer - mm.dustShoulderWidth / 2, dustY - mm.dustFoot - mm.dustShoulderHeight)),
                dustShoulderHeight: () => lead(p(dust.maxX + half('dustShoulderHeight') + font * 1.2, dustY - font * 0.8), p(outer, dustY - mm.dustFoot - mm.dustShoulderHeight / 2)),
                dustLidGap: () => lead(p(front.maxX + mm.dustLidGap + half('dustLidGap') + font * 1.4, dustY - font * 3), p(front.maxX + mm.dustLidGap / 2, dustY - mm.dustLidFoot)),
                dustLidFoot: () => lead(p(front.maxX - half('dustLidFoot') - font * 1.6, dustY - font * 2), p(front.maxX + mm.dustLidGap, dustY - mm.dustLidFoot / 2)),
                dustLidTop: () => lead(p(front.maxX + mm.dustLidTop + half('dustLidTop') + font, dust.minY - font), p(front.maxX + mm.dustLidTop / 2, dust.minY)),
                dustRelief: () => lead(p(front.maxX - half('dustRelief') - font * 1.2, lidY + font * 1.8), p(front.maxX + mm.dustRelief, lidY + mm.dustRelief * 0.8)),
                dustOffset: () => lead(p(front.maxX + half('dustOffset') + font * 1.6, dustY + font * 1.6), p(front.maxX + mm.dustRelief, (lidY + dustY) / 2)),
                bleed: () => bleedPlace(last.maxX, 1, mm.bleed, last.maxY - font, half('bleed'), font),
            };
        }
        case 'one-piece-folder': {
            const [base, half1, half2, support, flap] = ['base', 'lid-left', 'lid-right', 'support-left-back', 'corner-left-back'].map(part);
            const lock = has('lock-tab') ? part('lock-tab') : null;
            const strip = has('tuck-strip') ? part('tuck-strip') : null;
            const slot = strip?.panel.holes?.[0] ? bounds([strip.panel.holes[0]]) : null;
            const crease = base.minX + mm.foldOffset;
            /** A width of the locking tab, `out` from its crease. */
            const wide = (key: FlapKey, out: number, value: number) => (): FlapPlace | null =>
                lock && { at: p(lock.maxX - out, lock.maxY + font * 1.4), line: { a: p(lock.maxX - out, lock.midY - value / 2), b: p(lock.maxX - out, lock.midY + value / 2) } };
            return {
                closure: () => strip && across(strip.minX, strip.maxX, strip.minY + strip.height * 0.25),
                closureRadius: () => strip && lead(p(strip.maxX + half('closureRadius') + font, strip.minY - font), p(strip.maxX - mm.closureRadius * 0.3, strip.minY + mm.closureRadius * 0.3)),
                cornerFlap: () => across(crease - mm.cornerFlap, crease, flap.midY),
                lidDepth: () => across(half1.minX, half1.maxX, half1.midY + (lock ? half1.height * 0.3 : 0)),
                notchWidth: () => lead(p(crease + half('notchWidth') + font, base.minY + font * 1.3), p(crease - mm.notchWidth, base.minY - mm.notchWidth)),
                relief: () => lead(p(crease + half('relief') + font, base.minY - font), p(crease, base.minY - mm.relief)),
                cornerRadius: () => lead(p(support.maxX + half('cornerRadius') + font * 0.6, support.minY - font), p(support.maxX - mm.cornerRadius * 0.3, support.minY + mm.cornerRadius * 0.3)),
                sideTab: () => down('sideTab', support.midX, support.minY, support.maxY),
                tabAngle: () => lead(p(support.minX - half('tabAngle') - font * 0.4, support.midY - font), p(support.minX + leaning(mm.tabAngle, mm.sideTab / 2), support.midY)),
                lockLength: () => lock && ({ ...across(lock.minX, lock.maxX, lock.midY), at: p(lock.minX - half('lockLength') - font * 0.6, lock.midY) }),
                tab: () => lock && down('tab', lock.maxX + font * 0.3, lock.midY - mm.tab / 2, lock.midY + mm.tab / 2),
                lockTab: wide('lockTab', mm.lockGap, mm.lockTab),
                tongueTip: () => lock && ({ at: p(lock.minX - half('tongueTip') - font * 0.6, lock.midY + font * 1.6), line: { a: p(lock.minX, lock.midY - mm.tongueTip / 2), b: p(lock.minX, lock.midY + mm.tongueTip / 2) } }),
                lockGap: () => lock && lead(p(lock.maxX + half('lockGap') + font * 1.6, lock.minY - font), p(lock.maxX - mm.lockGap / 2, lock.minY + 1)),
                tabRadius: () => lock && lead(p(lock.minX - half('tabRadius') - font * 0.4, lock.minY - font * 0.4), p(lock.minX + mm.tabRadius * 0.3, lock.midY - mm.tongueTip / 2 + mm.tabRadius * 0.3)),
                slotLength: () => slot && ({ at: p(slot.minX - half('slotLength') - font * 0.9, slot.minY + slot.height / 2), line: { a: p(slot.minX - font * 0.5, slot.minY), b: p(slot.minX - font * 0.5, slot.maxY) } }),
                slotHeight: () => slot && lead(p(slot.maxX + half('slotHeight') + font * 0.7, slot.maxY + font), p(slot.minX + mm.slotHeight / 2, slot.maxY - mm.slotHeight / 2)),
                foldOffset: () => lead(p(half2.minX - half('foldOffset') - font, base.minY + font * 1.3), p(half2.minX + mm.foldOffset, base.minY + mm.foldOffset / 2)),
                bleed: () => bleedPlace(base.midX, 1, mm.bleed, part('wall-front').maxY, half('bleed'), font),
            };
        }
        case 'lock-lid-base': {
            // The base is left of the lid: its sizes round its back and front flaps, the lid's round its own.
            const [base, flap, tab, foot, slit] = ['base', 'flap-back-left', 'tab-back-left', 'tab-front-left', 'lock-left-back'].map(part);
            const [lidFlap, lidTab, lidFoot, lidWall, lidSlit] = ['lid-flap-back-right', 'lid-tab-back-right', 'lid-tab-front-right', 'lid-wall-back', 'lid-lock-right-back'].map(part);
            const end = part('wall-front').maxX;
            /** The number of a round in a lock tab: `s` the side of the sheet the tab points to, `low` the corner by the floor. */
            const round = (key: FlapKey, b: typeof foot, s: 1 | -1, low: boolean) => {
                const [x, y, d] = [s > 0 ? b.maxX : b.minX, low ? b.minY : b.maxY, low ? -1 : 1];
                return beside(key, x + s * font, s, y + d * font * 1.6, p(x - s * mm[key] * 0.3, y - d * mm[key] * 0.3));
            };
            /** The round at the corner of a slit, in the middle of its outline. */
            const bend = (b: typeof slit) => () => lead(p(b.midX, b.maxY + font * 1.6), b.panel.polygon[Math.floor(b.panel.polygon.length / 2)]);
            return {
                tab: () => ({ ...across(tab.minX, tab.maxX, tab.midY), at: p(tab.minX - half('tab') - font * 0.6, tab.midY) }),
                lockLength: () => ({ ...down('lockLength', foot.minX - font * 0.4, foot.minY, foot.maxY), at: p(foot.minX - half('lockLength') - font, foot.midY) }),
                tabTopRadius: round('tabTopRadius', foot, -1, false),
                tabRadius: round('tabRadius', foot, -1, true),
                slitRadius: bend(slit),
                lidTab: () => ({ ...across(lidTab.minX, lidTab.maxX, lidTab.midY), at: p(lidTab.maxX + half('lidTab') + font * 0.6, lidTab.midY) }),
                lidTabWidth: () => ({ ...down('lidTabWidth', lidFoot.maxX + font * 0.4, lidFoot.minY, lidFoot.maxY), at: p(lidFoot.maxX + half('lidTabWidth') + font, lidFoot.midY) }),
                lidTabTopRadius: round('lidTabTopRadius', lidFoot, 1, false),
                lidTabRadius: round('lidTabRadius', lidFoot, 1, true),
                lidSlitRadius: bend(lidSlit),
                cornerFlap: () => ({ ...across(tab.minX, flap.maxX, flap.minY + flap.height * 0.15), at: p((tab.minX + flap.maxX) / 2, flap.minY - font * 0.9) }),
                lidDepth: () => down('lidDepth', lidWall.midX, lidWall.minY, lidWall.maxY),
                lidCornerFlap: () => ({ ...across(lidFlap.minX, lidTab.maxX, lidFlap.minY + lidFlap.height * 0.15), at: p((lidFlap.minX + lidTab.maxX) / 2, lidFlap.minY - font * 0.9) }),
                foldOffset: beside('foldOffset', base.maxX - font * 1.2, -1, base.maxY - font * 2, p(end - mm.foldOffset / 2, base.maxY + font * 0.2)),
                bleed: () => bleedPlace(part('wall-front').midX, 1, mm.bleed, part('wall-front').maxY, half('bleed'), font),
            };
        }
        case 'flip-top-easy': {
            const [strip, hook, hook2, flap, end, base, inner] = ['strip-left', 'hook-left-back', 'hook-left-front', 'flap-right-back', 'end-back', 'base', 'inner-left'].map(part);
            const [gapHook, side] = ['hook-right-back', 'top-right'].map(part);
            const r = mm.cornerRadius;
            return {
                wing: () => ({ ...across(hook.minX, hook.minX + mm.wing, hook.midY + font * 0.3), at: p(hook.minX + mm.wing + mm.notchWidth + half('wing') + font * 0.6, hook.midY + font * 0.3) }),
                tab: () => ({ ...across(strip.minX, strip.maxX, strip.midY), at: p(strip.maxX + half('tab') + font * 0.6, strip.midY) }),
                tabStep: () => lead(p(strip.minX - font * 0.5, strip.minY - font * 1.6), p(strip.maxX, strip.minY + mm.tabStep / 2)),
                tabRadius: () => lead(p(strip.minX - font * 0.5, strip.maxY + font * 1.6), p(strip.minX + mm.tabRadius * 0.3, strip.maxY - mm.tabRadius * 0.3)),
                notchWidth: () => lead(p(hook.minX + mm.wing + half('notchWidth') + font * 1.2, hook.minY - font * 1.2), p(hook.minX + mm.wing + mm.notchWidth / 2, hook.midY)),
                tuckRadius: () => lead(p(end.maxX + half('tuckRadius') + font, end.minY + font * 0.5), p(end.maxX - mm.tuckRadius * 0.293, end.minY + mm.tuckRadius * 0.293)),
                baseRadius: beside('baseRadius', base.maxX - font * 1.5, -1, base.maxY - font * 2.2, p(base.maxX - mm.baseRadius * 0.7, base.maxY - mm.baseRadius * 0.3)),
                baseRaise: beside('baseRaise', base.maxX - font * 1.5, -1, base.minY + font * 2.2, p(base.maxX, side.minY - mm.baseRaise / 2)),
                dustGap: () => ({ at: p(gapHook.midX, side.minY + font * 1.3), line: { a: p(gapHook.midX, side.minY - mm.dustGap), b: p(gapHook.midX, side.minY) } }),
                dustRelief: () => lead(p(flap.maxX - font, flap.minY - font * 1.4), p(flap.maxX, side.minY - mm.dustRelief)),
                dustFoot: () => {
                    const x = flap.minX + mm.dustFoot;
                    return { at: p(flap.minX - half('dustFoot') - font * 0.6, flap.midY), line: { a: p(Math.min(flap.minX, x - mm.dustFoot), flap.midY), b: p(x, flap.midY) } };
                },
                wingNotch: () => ({ ...down('wingNotch', hook.minX + mm.wing / 2, hook.minY, hook.minY + mm.wingNotch), at: p(hook.minX - font * 0.6, hook.minY - font * 1.2) }),
                wingRadius: () => lead(p(hook2.minX - half('wingRadius') - font * 0.6, hook2.maxY + font * 0.6), p(hook2.minX + mm.wingRadius * 0.3, hook2.maxY - mm.wingRadius * 0.3)),
                cornerRadius: () => lead(p(flap.midX, flap.midY), p(flap.minX + r * 0.293, flap.minY + r * 0.293)),
                foldOffset: () => lead(p(inner.midX, side.minY + font * 2.2), p(inner.midX, side.minY + mm.foldOffset / 2)),
                bleed: () => bleedPlace(part('strip-right').maxX, 1, mm.bleed, strip.midY, half('bleed'), font),
            };
        }
        case 'insert-support': {
            // Where Pacdora draws them: round the pocket, at the walls' left ends and the support's middle.
            const [top, left, right, back, front, side, riser] = ['top', 'pocket-left', 'pocket-right', 'back', 'front', 'side-left', 'riser'].map(part);
            const [py0, py1] = [left.minY, left.maxY];
            const cx = (left.minX + right.maxX) / 2;
            return {
                pocketDepth: () => ({ at: p(left.midX, left.midY + font * 1.6), line: { a: p(left.minX, left.midY + font * 0.3), b: p(left.maxX, left.midY + font * 0.3) } }),
                pocketDepthRight: () => down('pocketDepthRight', cx - mm.thumbRadius * 3, py1 - mm.pocketDepthRight, py1),
                relief: () => lead(p(top.minX + half('relief') + font, top.minY + font * 1.2), p(top.minX, top.minY)),
                linerAngle: () => lead(p(back.minX - half('linerAngle') - font * 0.6, back.midY), p((back.minX + top.minX + mm.relief) / 2, back.midY)),
                wallRadius: () => lead(p(front.minX - half('wallRadius') - font * 0.6, front.maxY), corner('front', -1, 1)),
                tabAngle: () => lead(p(side.midX, top.minY - font * 1.2), p(side.midX, side.minY + (side.maxX - side.midX) * Math.tan((mm.tabAngle * Math.PI) / 180))),
                cornerRadius: () => lead(p(side.minX + half('cornerRadius'), side.minY - font), corner('side-left', -1, -1)),
                holeSize: () => ({ at: p(cx + half('holeSize') + font, py0 - font * 0.9), line: { a: p(left.minX, py0 - font * 0.4), b: p(right.maxX, py0 - font * 0.4) } }),
                slotWidth: () => down('slotWidth', right.maxX + font * 0.4, py0, py1),
                tab: () => down('tab', riser.midX, riser.minY, riser.maxY),
                thumbRadius: () => lead(p(cx + mm.thumbRadius + half('thumbRadius') + font, py0 - font * 2.2), p(cx, py0 - mm.thumbRadius)),
                bleed: () => bleedPlace(part('side-right').maxX, 1, mm.bleed, top.midY, half('bleed'), font),
            };
        }
        case 'sleeve-tuck-front': {
            // Pacdora 150120 Details: N on a corner flap, K at the side lock slot,
            // DC on an inner side panel, M on a lid side flap, TRH on a front side
            // flap, LX across the sleeve band, G down its glue flap, spacing
            // between the two pieces. Label placement is local (unverified live).
            const [corner, side, inner, lidSide, frontSide, band, glueP, base] =
                ['corner-back-left', 'side-left', 'inner-left', 'lid-side-left', 'front-side-left', 'sleeve-top', 'sleeve-glue', 'base'].map(part);
            const trayRight = Math.max(...result.panels.filter((q) => q.part === 'tray').flatMap((q) => q.polygon.map((v) => v.x)));
            return {
                sleeveCorner: () => across(corner.minX, corner.maxX, corner.midY),
                sleeveLock: () => lead(p(side.midX, side.minY - font * 1.4), p(side.midX, side.midY)),
                sleeveInner: () => across(inner.minX, inner.maxX, inner.midY),
                sleeveLidSide: () => across(lidSide.minX, lidSide.maxX, lidSide.midY),
                sleeveFrontSide: () => across(frontSide.minX, frontSide.maxX, frontSide.midY),
                sleeveBand: () => across(band.minX, band.maxX, band.minY + band.height * 0.3),
                sleeveGlue: () => down('sleeveGlue', glueP.minX + glueP.width * 0.12, glueP.minY, glueP.maxY),
                partGap: () => across(trayRight, band.minX, base.midY),
                bleed: bleed('sleeve-top'),
            };
        }
        case 'ampoule-lock-top': {
            // Pacdora 10201801: every number where its Details panel draws it (a screenshot of each opened group, 30 December 2026),
            // small and beside its arrow as on 112043. The lid's side of a dust flap is numbered on the first one, its height,
            // foot S and foot AS on the second, as on the page.
            const k = 0.6;
            const f = font * k;
            const hs = (key: FlapKey) => half(key) * k;
            /** Half the width of a small label as it is drawn (flapAnnotations). */
            const hw = (key: FlapKey, size = f) => (((half(key) - 0.45 * font) / font) * 0.708 + 0.27) * (size / k);
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            const acrossS = (x0: number, x1: number, y: number, labelY = y + f * 1.25): FlapPlace => small({ at: p((x0 + x1) / 2, labelY), line: { a: p(x0, y), b: p(x1, y) } });
            const downS = (key: FlapKey, x: number, y0: number, y1: number, s: 1 | -1 = 1): FlapPlace => small({ at: p(x + s * (hs(key) + f * 0.45), (y0 + y1) / 2), line: { a: p(x, y0), b: p(x, y1) } });
            /** A number `dx`, `dy` font sizes off its feature, its near end there. */
            const off = (key: FlapKey, to: Pt, dx: number, dy: number): FlapPlace => small({ at: p(to.x + Math.sign(dx) * hs(key) + dx * f, to.y + dy * f), to });
            const [glue, front, side1, back, side2, tongue, dust1, dust2, lockFlap, hook] = ['glue', 'front', 'side-1', 'back', 'side-2', 'tongue', 'dust-1', 'dust-2', 'bottom-front', 'bottom-side-1'].map(part);
            const wallTop = front.minY + mm.dustOffset, foot = front.maxY, crease = tongue.maxY, nickY = crease - mm.lockOffset;
            const [slotL, slotR] = [tongue.midX - mm.slotWidth / 2, tongue.midX + mm.slotWidth / 2], slotFoot = tongue.minY + mm.slotDepth;
            const [nickL, nickR] = [front.minX + mm.tuckGap, front.maxX - mm.tuckGap];
            // The notch between the front flap's ears, and the first side flap's foot: the points of the pieces themselves.
            const notch = lockFlap.panel.polygon.filter((q) => Math.abs(q.y - (lockFlap.maxY - mm.notchDepth)) < 1e-3).map((q) => q.x).sort((m, n) => m - n);
            // With inner locks there are several notches: the first carries the numbers, the last the count.
            const [notchL, firstR, notchR] = notch.length ? [notch[0], notch[1] ?? notch[0], notch[notch.length - 1]] : [lockFlap.minX, lockFlap.maxX, lockFlap.maxX];
            const hookFoot = hook.maxY, hookX = hook.minX + hook.width * 0.7;
            // The first dust flap's small sizes in two columns on empty sheet, a row each: over the back wall and on the lid beside it.
            const row = (n: number) => wallTop - f * (1.1 + 1.65 * n);
            const overBack = (key: FlapKey, n: number, to: Pt): FlapPlace => small({ at: p(side1.maxX + f * 1.6 + hs(key), row(n) - mm.bleed), to });
            const onLid = (key: FlapKey, n: number, to: Pt): FlapPlace => small({ at: p(side1.minX - f * 1.4 - hs(key), row(n)), to });
            /** The nick's sizes in a column on empty sheet right of the lid, by font sizes below its cut edge; higher where a low lid leaves no room over the dust flap. */
            const overDust = dust1.minY - mm.bleed - f * 2.8, column = overDust > tongue.minY - f * 1.5 ? Math.min(nickY, overDust) : nickY;
            const beside = (key: FlapKey, by: number, to: Pt): FlapPlace => small({ at: p(front.maxX + mm.bleed + f * 0.5 + hs(key), column + f * by), to });
            // Right of the middle, clear of the tongue's height.
            const offsetX = tongue.midX + (tongue.width / 2 - mm.lock) * 0.4;
            const tab = back.midX, tabHalf = mm.slotWidth / 2;
            // Where the tab's round starts, half a slot end's radius above what the tongue's slot leaves of the tongue.
            const tabFoot = wallTop + mm.tuck - mm.slotDepth - mm.slitRadius / 2, slitR = tab + tabHalf;
            const places: FlapPlaces = {
                // On the flap where the number has room there, else beside its arrow on the front.
                glue: () => (mm.glue > 2 * hw('glue') + f ? acrossS(glue.minX, glue.maxX, glue.midY) : small({ at: p(glue.maxX + f * 0.45 + hw('glue'), glue.midY), line: { a: p(glue.minX, glue.midY), b: p(glue.maxX, glue.midY) } })),
                glueAngle: () => off('glueAngle', p(glue.midX, glue.minY + leaning(mm.glueAngle, mm.glue) / 2), -0.6, -1.6),
                tuck: () => downS('tuck', (nickL + slotL) / 2, tongue.minY, crease),
                lock: () => acrossS(nickL, nickL + mm.lock, crease + f * 1.1),
                lockNotch: () => beside('lockNotch', 1.8, p(nickR - mm.lock, crease + mm.lockNotch)),
                tuckGap: () => off('tuckGap', p(nickL, nickY), -1, 0),
                lockOffset: () => small({ at: p(offsetX, crease + f * 2.2), to: p(offsetX, crease - mm.lockOffset / 2) }),
                tuckRadius: () => small({ at: p(nickR + f * 0.9 + hs('tuckRadius'), Math.min(tongue.minY - f * 1.5, column - f * 3.3)), to: p(nickR - mm.tuckRadius * 0.3, tongue.minY + mm.tuckRadius * 0.3) }),
                tuckAngle: () => beside('tuckAngle', -1.6, p(nickR, nickY - f * 0.1)),
                lockRadius: () => beside('lockRadius', 0.1, p(nickR - mm.lock, nickY + mm.lockRadius / 2)),
                // Its arrow in the middle, further to the back's side where the number needs the room.
                dust: () => downS('dust', Math.max(dust2.minX + dust2.width * 0.25, Math.min(dust2.midX, dust2.maxX - mm.dustLidTop - 2 * hw('dust') - f * 0.9)), wallTop - mm.dust, wallTop),
                dustFoot: () => small({ at: p(dust2.minX + f * 0.4 + hs('dustFoot'), wallTop + f * 1.4), line: { a: p(dust2.minX, wallTop - mm.dustFoot), b: p(dust2.minX, wallTop) } }),
                dustLidFoot: () => downS('dustLidFoot', side2.maxX + f * 0.5, wallTop - mm.dustLidFoot, wallTop),
                dustLidTop: () => onLid('dustLidTop', 2, p(side1.minX + mm.dustLidTop, dust1.minY)),
                dustLidGap: () => onLid('dustLidGap', 1, p(side1.minX + mm.dustLidGap, wallTop - mm.dustLidFoot)),
                dustRelief: () => onLid('dustRelief', 0, p(side1.minX + mm.dustRelief, front.minY)),
                dustOffset: () => off('dustOffset', p(side1.midX, wallTop), 0.6, 1.5),
                dustRadius: () => overBack('dustRadius', 4, p(dust1.maxX - mm.dustShoulderWidth - mm.dustRadius * 0.4, dust1.minY + mm.dustRadius * 0.25)),
                dustAngle: () => overBack('dustAngle', 3, p(dust1.maxX - mm.dustShoulderWidth, (dust1.minY + wallTop) / 2)),
                dustShoulderWidth: () => overBack('dustShoulderWidth', 1, p(dust1.maxX - mm.dustShoulderWidth / 2, wallTop - mm.dustFoot)),
                dustShoulderHeight: () => overBack('dustShoulderHeight', 2, p(dust1.maxX - mm.dustShoulderWidth, wallTop - mm.dustFoot - mm.dustShoulderHeight / 2)),
                dustGap: () => overBack('dustGap', 0, p(dust1.maxX, wallTop - mm.dustFoot / 2)),
                notchDepth: () => downS('notchDepth', (notchL + firstR) / 2, lockFlap.maxY - mm.notchDepth, lockFlap.maxY),
                lockCount: () => off('lockCount', p((notchR + lockFlap.maxX) / 2, lockFlap.maxY - mm.notchDepth / 2), 0.4, mm.notchDepth / 2 / f + 3.4),
                sideTabRadius: () => off('sideTabRadius', p(notchL - mm.sideTabRadius * 0.3, lockFlap.maxY - mm.sideTabRadius * 0.3), -0.6, 1.5),
                tongueRadius: () => (mm.lockCount ? off('tongueRadius', p(firstR + mm.tongueRadius * 0.3, lockFlap.maxY - mm.tongueRadius * 0.3), 0.6, 1.5) : null),
                baseRadius: () => off('baseRadius', p(front.maxX - mm.baseRadius, foot + mm.baseRaise), -1, -1.6),
                baseRaise: () => off('baseRaise', p(side1.maxX, foot + mm.baseRaise / 2), 1, -1.4),
                sideTab: () => downS('sideTab', hookX, hookFoot - mm.sideTab, hookFoot),
                autoAngle: () => off('autoAngle', p(hook.midX, hookFoot - mm.sideTab / 2), -1, 1.4),
                slotDepth: () => downS('slotDepth', slotR + f * 0.5, tongue.minY, slotFoot),
                slotWidth: () => acrossS(slotL, slotR, slotFoot + f * 0.6),
                slotRadius: () => off('slotRadius', p(slotL + mm.slotRadius * 0.3, slotFoot - mm.slotRadius * 0.3), -0.8, -0.6),
                tabTopRadius: () => small({ at: p(slitR + f * 0.45 + hw('tabTopRadius'), tabFoot - mm.tabTopRadius / 2), line: { a: p(tab, tabFoot - mm.tabTopRadius), b: p(tab, tabFoot) } }),
                slitRadius: () => off('slitRadius', p(tab - tabHalf + mm.slitRadius, tabFoot + mm.slitRadius), -1, 1.4),
                bleed: () => small({ at: p(side2.maxX + mm.bleed + f * 0.45 + hw('bleed'), side2.midY), ...(mm.bleed ? { line: { a: p(side2.maxX, side2.midY), b: p(side2.maxX + mm.bleed, side2.midY) } } : {}) }),
            };
            // On a narrow or low flap a number would lie on a line: it goes to the nearest clear spot.
            const clear = clearFlapPlaces(places, result, flapGroups(params), (key, size) => ({ w: hw(key, size), h: size * 0.725 }), ['bleed']);
            // A lead leaves its number at the near end, so that it does not run under the numbers above and below it.
            return Object.fromEntries(Object.entries(clear).map(([key, place]) => [key, () => {
                const own = place(), away = own?.to ? own.to.x - own.at.x : 0, end = hw(key as FlapKey, own?.font ?? f);
                return own && Math.abs(away) > end ? { ...own, via: p(own.at.x + Math.sign(away) * end, own.at.y) } : own;
            }])) as FlapPlaces;
        }
        case 'lock-end': {
            // Pacdora 203010, each number at the flap where its Details tab showed it on 31 December 2026 (seen, not measured): the
            // tray's corner flaps at the base's left corners, the lid's corner flap at the lid's upper left. Small, clear of the lines.
            const { L, W, H, board } = lockEnd203010Details(params);
            const d = lockEndDrawing(L, W, H, board, Object.fromEntries(Object.entries(LOCK_END_KEYS).map(([rule, key]) => [rule, mm[key]])) as LockEndRules);
            const { x, y, cy, slots } = d;
            const f = font * 0.6;
            /** Half the width and half the height of a small label as it is drawn (flapAnnotations). */
            const hw = (key: FlapKey) => (half(key) - 0.45 * font) * 0.708 + 0.27 * font;
            const tall = f * 0.725;
            const off = f * 0.45;
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            /** The same place on the base's right hand side, and on the lower half of either piece. */
            const right = (q: number) => 2 * d.cx.base - q;
            const low = (q: number) => 2 * cy - q;
            /** An arrow across, its number under it (`s` 1) or over it, about `cx`; one down, its number right of it (`s` 1) or left. */
            const acrossS = (x0: number, x1: number, at: number, s: 1 | -1, cx = (x0 + x1) / 2): FlapPlace => small({ at: p(cx, at + s * (f * 0.35 + tall)), line: { a: p(x0, at), b: p(x1, at) } });
            const downS = (key: FlapKey, at: number, y0: number, y1: number, s: 1 | -1): FlapPlace => small({ at: p(at + s * (off + hw(key)), (y0 + y1) / 2), line: { a: p(at, y0), b: p(at, y1) } });
            const mid = ([a, b]: [number, number]) => (a + b) / 2;
            const last = slots[slots.length - 1];
            const inSlot = x.floor + board.roll;
            const [ear, round, slotRound] = [mm.cornerFlap, mm.dustRelief, mm.slotRadius];
            // A long number on a narrow inner panel starts at its outer edge, clear of the numbers beside it.
            const onInner = (key: FlapKey) => Math.max(hw(key), x.roll / 2);
            const root = (last[1] - last[0] - mm.tab) / 2;
            return {
                // Tray corner flaps: the length under the lower left flap, NY in the gap over it; NX and R at the upper left corner.
                cornerFlap: () => acrossS(x.ear - ear, x.ear, low(y.top) + f * 0.4, 1),
                notchWidth: () => small({ at: p(x.ear + f * 0.8 + hw('notchWidth'), low(y.floor) + f * 1.1), to: p(x.ear - mm.notchDepth / 2, low(y.floor) + mm.notchWidth / 2) }),
                dustRelief: () => small({ at: p(x.ear + f * 0.8 + hw('dustRelief'), y.floor - f * 1.1), to: p(x.ear - round * (1 - Math.SQRT1_2), y.floor - round * (1 - Math.SQRT1_2)) }),
                notchDepth: () => small({ at: p(x.ear + f * 0.8 + hw('notchDepth'), y.floor - f * 2.7), to: p(x.ear - mm.notchDepth / 2, y.floor - mm.notchWidth / 2) }),
                // Tabs and slots: the slot's length and its round at the left slots, the spacing at the right ones, the count on
                // the side wall beside them, the tab's width outside the left panel's last tab.
                lockCount: () => small({ at: p(right(x.floor - f * 1.2 - hw('lockCount')), mid(slots[0])), to: p(right(x.floor + board.roll / 2), mid(slots[0])) }),
                slot: () => downS('slot', inSlot + f * 0.5, slots[0][0], slots[0][1], 1),
                lockSpacing: () => {
                    if (slots.length < 2) return null;
                    const [y0, y1] = [mid(slots[0]), mid(slots[1])];
                    const place = downS('lockSpacing', right(inSlot + f * 0.5), y0, y1, -1);
                    // Low on its arrow: a long number would meet the slot's own.
                    return { ...place, at: p(place.at.x, Math.max(y0 + (y1 - y0) * 0.75, y0 + f * 1.55)) };
                },
                tab: () => downS('tab', -f * 0.5, last[0] + root, last[1] - root, -1),
                slotRadius: () => small({ at: p(inSlot + f * 0.8 + hw('slotRadius'), low(y.floor) - f * 0.9), to: p(inSlot - slotRound * 0.293, last[1] - slotRound * 0.293) }),
                // Inner side panels: with its tabs through the first left tab, without them at the panel's lower end; the
                // setback over the upper end of the right one.
                innerWall: () => acrossS(0, mm.innerWall, mid(slots[0]), 1, onInner('innerWall')),
                flapSide: () => acrossS(x.inner, x.inner + mm.flapSide, low(y.floor) - mm.innerRelief - f * 1.9, 1, onInner('flapSide')),
                innerRelief: () => small({ at: p(right(onInner('innerRelief')), y.floor - f * 1.2), to: p(right(x.roll / 2), y.floor + mm.innerRelief / 2) }),
                // The lid: its height down the back wall, the tuck flap at the top edge, the corner flap in the upper left one, or beside
                // the upper right one where it is too narrow for its number.
                lidDepth: () => downS('lidDepth', d.cx.lid, y.roll, y.panel, 1),
                lidFlap: () => downS('lidFlap', x.panel + (d.cx.lid - x.panel) / 2, y.lid, y.lid + mm.lidFlap, 1),
                lidCornerFlap: () => downS('lidCornerFlap', H > 2 * hw('lidCornerFlap') + f * 2 ? x.lid + f : d.width + f * 0.5, y.ear - mm.lidCornerFlap, y.ear, 1),
                // The slant at the free corner of the base's upper right flap; the space between the pieces at the first tab.
                relief: () => small({ at: p(right(x.ear) + f * 0.8 + hw('relief'), y.top - f * 1.2), to: p(right(x.ear - mm.relief / 2), y.top + mm.relief / 2) }),
                partGap: () => small({ at: p(x.lid + off + hw('partGap'), mid(slots[0])), line: { a: p(x.lid - mm.partGap, mid(slots[0])), b: p(x.lid, mid(slots[0])) } }),
                bleed: () => small({ at: p(d.width + mm.bleed + off + hw('bleed'), cy), ...(mm.bleed ? { line: { a: p(d.width, cy), b: p(d.width + mm.bleed, cy) } } : {}) }),
            };
        }
        case 'flip-top-fixed': {
            // Pacdora 150440, measured on its Details tab at 333 x 101 x 41 on E-flute, 600 x 300 x 100 and 100 x 60 x 25 on 350 g white (30 December 2026):
            // every arrow at the middle of its own flap, the number under it or right of it, the three rounds on a leader. The numbers stand alone, without their unit.
            const { rules: standard, board } = flipTopFixed150440Details(params), rules = flipTopFixedSet(standard, mm);
            const { x, y, width } = flipTopFixedDrawing(rules, board), f = font * 0.6;
            /** Half the width and half the height of a small label as it is drawn (flapAnnotations). */
            const hw = (key: FlapKey) => (half(key) - 0.45 * font) * 0.708 + 0.27 * font;
            const tall = f * 0.725;
            const off = f * 0.45;
            const small = (place: FlapPlace): FlapPlace => ({ ...place, font: f, thin: true });
            /** A level arrow with its number under it. */
            const level = (xa: number, xb: number, at: number) => () => small({ at: p((xa + xb) / 2, at + f * 0.35 + tall), line: { a: p(xa, at), b: p(xb, at) } });
            /** The same, but over its arrow where it would run into `other`, on low boxes (ours: Pacdora lets them). Both without the room round them. */
            const levelClear = (key: FlapKey, xa: number, xb: number, at: number, otherKey: FlapKey, other: FlapPlace) => () => {
                const place = level(xa, xb, at)(), wide = hw(key) + hw(otherKey) - 0.8 * f;
                const hit = Math.abs(place.at.x - other.at.x) < wide && Math.abs(place.at.y - other.at.y) < f * 0.66;
                return hit ? { ...place, at: p((xa + xb) / 2, at - f * 0.35 - tall) } : place;
            };
            /** From an arrow or a round to the middle of the number beside it: as on Pacdora, more where the number (in inches) is longer than that. */
            const beside = (key: FlapKey, by: number) => Math.max(by * f, hw(key) - f * 0.15);
            /** A round's number on a leader that starts at the number's side, not under it. */
            const leader = (key: FlapKey, by: number, y0: number, to: Pt) => {
                const x0 = to.x + by, out = Math.max(f * 0.75, hw(key) - f * 0.3);
                return small({ at: p(x0, y0), to, via: p(x0 - Math.sign(by) * out, y0) });
            };
            /** An upright arrow with its number right of it. */
            const upright = (key: FlapKey, at: number, ya: number, yb: number) => () => small({ at: p(at + beside(key, 1 + 0.27 * hw(key) / f), (ya + yb) / 2), line: { a: p(at, ya), b: p(at, yb) } });
            // The arrow goes to the print edge as it is drawn.
            const edge = flipTopFixedBleed(mm.bleed, params);
            const foot = x.base + board.offset, shelfMid = (y.linerTop + y.linerFoot) / 2, corner = rules.earRadius * (1 - Math.SQRT1_2);
            const ear = p(foot - rules.ear + corner, y.lidFront - rules.earFoot - corner);
            const wingRadius = () => leader('wingRadius', -beside('wingRadius', 1.36), ear.y + f * 0.19, ear);
            // The gap's arrow keeps the middle of the corner flap as the box draws it, whatever is typed for the flap.
            const gapWidth = upright('gapWidth', foot - standard.cornerFlap / 2, y.base - rules.gap, y.base);
            return {
                wing: levelClear('wing', foot - rules.ear, foot, y.lidFront / 2, 'wingRadius', wingRadius()),
                wingRadius,
                rootRadius: () => leader('rootRadius', beside('rootRadius', 1.36) + rules.earFoot * 0.3, y.lidFront - f * 1.12, p(foot - rules.earFoot * 0.3, y.lidFront - rules.earFoot * 0.7)),
                cornerFlap: levelClear('cornerFlap', foot - rules.cornerFlap, foot, (y.back + y.base) / 2, 'gapWidth', gapWidth()),
                gapWidth,
                gapRadius: () => {
                    // A long number of the gap's width, in inches, comes as far as here: this one then goes under it.
                    const beyond = gapWidth().at.x + hw('gapWidth') - 1.2 * f > foot + beside('gapRadius', 1.36) - hw('gapRadius');
                    return leader('gapRadius', beside('gapRadius', 1.36) + rules.gapRadius * 0.3, y.base + f * (beyond ? 1.6 : 0.175), p(foot - rules.gapRadius * 0.3, y.base - rules.gapRadius * 0.3));
                },
                liner: level(x.tongue, x.wall, shelfMid),
                platform: upright('platform', x.wall - rules.linerFlap / 2, y.linerTop, y.linerTop + rules.edge),
                innerWall: level(x.shelfEdge, x.wall, y.base + rules.W / 4),
                endFlap: level(x.wall - rules.linerFlap, x.wall, y.back),
                bleed: () => small({ at: p(width + edge + off + hw('bleed'), shelfMid), line: { a: p(width, shelfMid), b: p(width + edge, shelfMid) } }),
            };
        }
        case 'gusseted-polygon-tube': {
            // Pacdora 181230: the dust flap's length and the glue flap's width on their arrows, each angle at its own flap. A number
            // that does not fit on its flap stands beside it on the wall or the lid, or off the sheet, clear of every line.
            // The dust flap is the one left of the floor, whatever the number of sides (read with 3 to 6, 8 and 9).
            const n = Math.floor(mm.polygonSides / 2), [dust, glue, lidGlue, wall, floor] = [`dust-${n}`, 'glue', 'lid-glue', 'wall-1', 'floor'].map(part);
            // Six tenths of the usual size; a little more on a sheet under 185 mm, which is shown smaller.
            const sheet = Math.max(result.overallSize.width, result.overallSize.height), f = Math.max(sheet * 0.0174, Math.min(sheet * 0.0215, 3.2));
            /** Half a small label as it is drawn (flapAnnotations), in the size it can have in `room`: never under LEAST, or nobody could read it. */
            const LEAST = 0.8, sized = (key: FlapKey, room = Infinity, least = LEAST) => {
                const em = ((half(key) / font - 0.45) * 0.708 + 0.27) / 0.6, size = Math.min(f, Math.max(f * least, room / (2 * em)));
                return { size, hw: em * size, tall: size * 0.725, fits: 2 * em * size <= room * 1.0001 };
            };
            const on = (place: FlapPlace, size: number): FlapPlace => ({ ...place, font: size, thin: true });
            const gap = Math.min(f * 0.6, wall.width * 0.05), air = f * 0.4, beside = wall.width - 2 * gap, mid = (flap: typeof glue) => (flap.minX + flap.maxX) / 2;
            const glueLine = { a: p(glue.minX, glue.midY), b: p(glue.maxX, glue.midY) };
            const glueEnd = p(mid(glue), glue.minY + leaning(mm.glueAngle, glue.width / 2)), lidEnd = p(mid(lidGlue), lidGlue.minY + leaning(mm.lidGlueAngle, lidGlue.width / 2));
            const [w, a, l] = [sized('glue'), sized('glueAngle'), sized('lidGlueAngle')];

            // The dust flap's depth: its arrow and number together in the middle of the flap, if its lower edge is wide and it is deep enough;
            // else over it on the wall, or under it off the sheet, clear of the floor.
            // Beside the floor it leans in as the floor's own edge does, which from six sides is more.
            const lean = dust.height * Math.max(Math.tan(Math.PI / mm.polygonSides), mm.polygonSides > 3 ? 1 / Math.tan((2 * Math.PI) / mm.polygonSides) : 0), off = f * 0.45, depth = sized('dust', beside), d = sized('dust');
            const dustFits = dust.width - 2 * lean > 2 * (depth.hw + gap) + off && dust.height > 2 * depth.tall + gap;
            const dustX = dustFits ? dust.midX - depth.hw - off / 2 : dust.midX, dustLine = { a: p(dustX, dust.minY), b: p(dustX, dust.maxY) };
            const dustPlace = dustFits ? on({ at: p(dustX + off + depth.hw, dust.midY), line: dustLine }, depth.size)
                : depth.fits && wall.height > 2 * depth.tall * 1.05 ? on({ at: p(dustX, dust.minY - Math.max(0, Math.min(gap, wall.height / 2 - depth.tall)) - depth.tall), line: dustLine }, depth.size)
                    : on({ at: p(Math.min(dustX, floor.minX - mm.bleed - air - d.hw), dust.maxY + mm.bleed + air + d.tall), to: p(dustX, dust.midY), line: dustLine }, d.size);

            // The bleed line runs over the glue flap, one bleed from the wall: the number keeps to the flap's free part.
            const free = glue.width - mm.bleed, glueFits = free > 2 * (w.hw + gap);
            // The lid's pleat runs from the wall's corner to the middle of its top edge: a number on the lid stands right of it.
            const onLid = (y: number, by: { hw: number; tall: number }) => wall.minX + ((wall.minY - y + by.tall) / lidGlue.height) * (wall.width / 2) + Math.min(air, gap) + by.hw;
            // On a tall, thin tube off the sheet, left of the glue flaps, each at the height of its place.
            const left = Math.min(glue.minX, lidGlue.minX) - f * 0.6, row = 2 * w.tall + air, top = Math.max(glueEnd.y, wall.minY + air) + a.tall;

            const beside1 = sized('glue', beside), beside2 = sized('glueAngle', beside);
            const thin = !beside1.fits && !glueFits, stacked = glueFits || wall.height > 2 * (beside1.tall + 2 * beside2.tall + 1.5 * gap);
            // On a low wall the glue flap's width and angle stand side by side, or on the lid where the wall is lower than a number.
            const pair = (beside - gap) / (2 * (w.hw + a.hw)), [lowW, lowA] = [sized('glue', pair * 2 * w.hw), sized('glueAngle', pair * 2 * a.hw)];
            const paired = !stacked && lowW.fits && lowA.fits && wall.height > 2 * lowW.tall * 1.05;
            const places = { glue: null as FlapPlace | null, glueAngle: null as FlapPlace | null };
            let lidRow = 0;
            if (glueFits) places.glue = on({ at: p(glue.minX + free / 2, glue.midY + f * 0.35 + w.tall), line: glueLine }, w.size);
            if (thin) {
                places.glue = on({ at: p(left - w.hw, Math.max(glue.midY, top + row)), line: glueLine }, w.size);
                places.glueAngle = on({ at: p(left - a.hw, top), to: glueEnd }, a.size);
            } else if (stacked) {
                places.glue ??= on({ at: p(wall.minX + gap + beside1.hw, glue.midY), line: glueLine }, beside1.size);
                places.glueAngle = on({ at: p(wall.minX + gap + beside2.hw, wall.minY + gap + beside2.tall), to: glueEnd }, beside2.size);
            } else if (paired) {
                places.glue = on({ at: p(wall.minX + gap + lowW.hw, glue.midY), line: glueLine }, lowW.size);
                places.glueAngle = on({ at: p(wall.minX + 2 * gap + 2 * lowW.hw + lowA.hw, glue.midY), to: glueEnd }, lowA.size);
            } else {
                // One over another from the crease up, or side by side on a lid with no room for three.
                const y = lidGlue.maxY - air - w.tall, x = onLid(y, w), three = lidGlue.height > 3 * row + air;
                places.glue = on({ at: p(x, y), to: p(mid(glue), glue.midY), line: glueLine }, w.size);
                places.glueAngle = on({ at: three ? p(onLid(y - row, a), y - row) : p(x + w.hw + air + a.hw, y), to: glueEnd }, a.size);
                lidRow = three ? 2 * row : row;
            }
            const lidAngle = sized('lidGlueAngle', beside * 0.8), lidY = lidGlue.maxY - Math.min(air, gap) - lidAngle.tall - lidRow, lidX = onLid(lidY, lidAngle);
            const small = result.overallSize.width > result.overallSize.height ? sized('lidGlueAngle', sheet * 0.038, 0.7) : l;
            const lidFits = !thin && lidY - lidAngle.tall > lidGlue.minY && lidX + lidAngle.hw < wall.maxX;
            // At the flap's upper end, as on the page, where the pleat leaves a corner of the lid that wide; else further down or beside it.
            const corner = sized('lidGlueAngle', (wall.width / 2) * (1 - (gap + 2 * l.tall) / lidGlue.height) - 2 * gap);
            const lidPlace = !thin && corner.fits ? on({ at: p(wall.minX + gap + corner.hw, lidGlue.minY + gap + corner.tall), to: lidEnd }, corner.size) : lidFits ? on({ at: p(lidX, lidY), to: lidEnd }, lidAngle.size)
                // Off the sheet: there is only so much room left of a wide one.
                : thin ? on({ at: p(left - l.hw, top - row), to: lidEnd }, l.size)
                    : on({ at: p(Math.min(glue.minX, lidGlue.minX) - f * 0.12 - small.hw, Math.min(lidEnd.y, wall.minY - air - small.tall)), to: lidEnd }, small.size);
            // Bleed: beside the last wall, as on our other boxes, but as small as the rest: left of the sheet (inside view) there is no more room.
            const bleed = sized('bleed', sheet * 0.045), edge = result.overallSize.width;
            return {
                dust: () => dustPlace,
                glue: () => places.glue,
                glueAngle: () => places.glueAngle,
                lidGlueAngle: () => lidPlace,
                // The number of sides measures nothing on the sheet.
                polygonSides: () => null,
                bleed: () => on({ at: p(edge + mm.bleed + f * 0.25 + bleed.hw, glue.midY), ...(mm.bleed ? { line: { a: p(edge, glue.midY), b: p(edge + mm.bleed, glue.midY) } } : {}) }, bleed.size),
            };
        }
        case 'gift-sleeve-128024': {
            const [rim, ear, tabBack, inner, base, wall] = ['rim-back', 'ear-back-left', 'tab-back', 'inner-left', 'base', 'wall-front'].map(part);
            const [lockTab, top, front, floor, glue] = ['lock-left-back', 'sleeve-top', 'sleeve-front', 'sleeve-bottom', 'sleeve-glue'].map(part);
            // The ear's crease, its middle and its hook: the slot ends at the middle.
            const crease = ear.maxX - mm.slotDepth, middle = (rim.minY + tabBack.maxY) / 2, hookTop = middle - mm.hookLength, slotSide = ear.minX + mm.hookHeight;
            // Beside the ear one under the other: the ear is smaller than its five numbers on most sizes.
            const row = (key: FlapKey, n: number) => p(ear.minX - half(key) - font * 1.2, (hookTop + ear.maxY) / 2 + (n - 1.5) * font * 1.6);
            // The front corner flap: beside the back one stands the locking tab's number.
            const flap = result.panels.some((q) => q.id === 'gusset-left-back') ? null : part('gusset-front-left');
            const places: FlapPlaces = {
                ...(flap ? {
                    dust: () => across(flap.minX, flap.maxX, flap.midY),
                    // The gap between the flap and the short wall above it, and the round at the flap's root.
                    dustNX: () => lead(p(flap.minX + flap.width * 0.3, flap.minY - mm.dustNX - font), p(flap.minX + flap.width * 0.3, flap.minY - mm.dustNX / 2)),
                    dustR: beside('dustR', flap.maxX + font, 1, flap.minY - mm.dustNX - font, p(flap.maxX, flap.minY)),
                } : {}),
                wing: () => ({ at: p(Math.max(crease - mm.wing / 2, ear.minX + half('wing')), ear.minY - font * 1.3), line: { a: p(crease - mm.wing, ear.minY - font * 0.3), b: p(crease, ear.minY - font * 0.3) } }),
                hookRadius: beside('hookRadius', crease + font * 2, 1, Math.max(middle, ear.minY + font * 0.5), p(slotSide + mm.hookRadius, middle)),
                hookHeight: () => lead(row('hookHeight', 0), p((ear.minX + slotSide) / 2, hookTop)),
                hookTopRadius: () => lead(row('hookTopRadius', 3), p(ear.minX + mm.hookTopRadius * 0.3, ear.maxY - mm.hookTopRadius * 0.3)),
                hookLength: () => ({ at: row('hookLength', 2), line: { a: p(ear.minX - font * 0.5, hookTop), b: p(ear.minX - font * 0.5, middle) } }),
                slotRadius: () => lead(row('slotRadius', 1), p(ear.minX + mm.slotRadius * 0.3, hookTop + mm.slotRadius * 0.3)),
                outerLength: () => across(top.minX, top.maxX, top.minY + top.height * 0.1),
                outerWidth: () => down('outerWidth', floor.minX + floor.width * 0.25, floor.minY, floor.maxY),
                outerHeight: () => down('outerHeight', front.minX + front.width * 0.25, front.minY, front.maxY),
                tabStep: () => lead(p(top.minX - half('tabStep') - font, top.minY - font), p(top.minX, top.minY)),
                glue: () => down('glue', glue.minX + glue.width * 0.12, glue.minY, glue.maxY),
                glueAngle: () => lead(p(glue.maxX - half('glueAngle') - font * 1.4, glue.minY - font * 1.8), p(glue.maxX - leaning(mm.glueAngle, mm.glue / 2), glue.midY)),
                lock: () => ({ at: p(lockTab.midX, lockTab.minY - font), line: { a: p(lockTab.minX, lockTab.minY - font * 0.3), b: p(lockTab.maxX, lockTab.minY - font * 0.3) } }),
                lockNotch: () => lead(p(inner.minX - half('lockNotch') - font * 0.6, lockTab.midY + font * 1.2), p(lockTab.minX, lockTab.midY)),
                lockRadius: beside('lockRadius', lockTab.maxX + font, 1, lockTab.midY + font * 1.2, p(lockTab.maxX - mm.lockRadius * 0.3, lockTab.minY + mm.lockRadius * 0.3)),
                slotDepth: beside('slotDepth', crease + mm.slotDepth + font, 1, Math.min(middle - font * 1.4, lockTab.minY - font * 2.6), p(crease + mm.slotDepth, middle - mm.lock / 4)),
                tab: () => down('tab', tabBack.midX, tabBack.minY, tabBack.maxY),
                shoulder: () => down('shoulder', rim.midX, rim.minY, rim.maxY),
                foldOffset: beside('foldOffset', base.minX + font * 1.5, 1, wall.midY, p(base.minX + mm.foldOffset / 2, wall.midY)),
                bleed: () => bleedPlace(top.maxX, 1, mm.bleed, top.midY, half('bleed'), font),
            };
            // On a low and wide or a long and narrow box the numbers are larger than the flaps between them: each keeps off
            // those before it, the ones of the back side going up and the others down.
            const settle = (shown: [FlapKey, number][]) => {
                const stand: { key: FlapKey; at: Pt }[] = [];
                for (const [key, way] of shown) {
                    const place = places[key]?.();
                    if (!place) continue;
                    const at = { ...place.at }, over = () => stand.find((other) => Math.abs(other.at.x - at.x) < half(other.key) + half(key) && Math.abs(other.at.y - at.y) < font * 1.5 - 1e-6);
                    for (let other = over(), n = 0; way && other && n < 6; other = over(), n++) at.y = other.at.y + way * font * 1.5;
                    stand.push({ key, at });
                    places[key] = () => ({ ...place, at });
                }
            };
            // The main sizes, which are all shown at once, then the sleeve's own.
            settle([['lock', 0], ['wing', -1], ['tab', -1], ['shoulder', 1], ['foldOffset', 1], ['dust', 1], ['glue', 0], ['outerLength', -1]]);
            settle([['outerLength', 0], ['tabStep', -1], ['outerHeight', 1], ['outerWidth', 1]]);
            settle([['dust', 0], ['dustNX', -1], ['dustR', -1]]);
            return places;
        }
        case 'gift-sleeve': {
            // The tray is left of the sleeve: its sizes round its left and back ends.
            const [rim, ear, ear2, endTab, tab, top, height, width] = ['rim-back', 'ear-back-left', 'ear-front-left', 'tab-back', 'tab-left', 'sleeve-top', 'sleeve-front', 'sleeve-bottom'].map(part);
            const [glue, base, wall, sideInner] = ['sleeve-glue', 'base', 'wall-front', 'inner-left'].map(part);
            // The foot of the hook on the ear at the back; the slot ends at the middle of the ear.
            const hook = ear.midY - mm.hookHeight;
            return {
                wing: () => ({ at: p(ear.maxX - mm.wing / 2, ear.minY - font), line: { a: p(ear.maxX - mm.wing, ear.minY + font * 0.15), b: p(ear.maxX, ear.minY + font * 0.15) } }),
                hookRadius: beside('hookRadius', ear.minX - font * 2, -1, ear.minY - font * 1.2, p(ear.minX + mm.hookRadius * 0.3, hook + mm.hookRadius * 0.3)),
                hookHeight: () => ({ at: p(ear.minX - half('hookHeight') - font, (hook + ear.midY) / 2), line: { a: p(ear.minX - font * 0.5, hook), b: p(ear.minX - font * 0.5, ear.midY) } }),
                hookTopRadius: beside('hookTopRadius', ear.minX - font * 1.2, -1, ear.maxY + font * 0.6, p(ear.minX + mm.hookTopRadius * 0.3, ear.maxY - mm.hookTopRadius * 0.3)),
                hookLength: () => across(ear2.minX, ear2.minX + mm.hookLength, ear2.maxY + font * 0.6),
                slotRadius: beside('slotRadius', ear2.minX - font, -1, ear2.midY - font, p(ear2.minX + mm.hookLength + mm.slotRadius, ear2.midY)),
                outerLength: () => across(top.minX, top.maxX, top.minY + top.height * 0.1),
                outerWidth: () => down('outerWidth', width.midX, width.minY, width.maxY),
                outerHeight: () => down('outerHeight', height.midX, height.minY, height.maxY),
                glue: () => down('glue', glue.minX + glue.width * 0.12, glue.minY, glue.maxY),
                glueAngle: () => lead(p(glue.maxX - half('glueAngle') - font * 1.4, glue.minY - font * 1.8), p(glue.maxX - leaning(mm.glueAngle, mm.glue / 2), glue.midY)),
                tab: () => ({ ...across(tab.minX, tab.maxX, tab.midY), at: p(tab.minX - half('tab') - font * 0.6, tab.midY) }),
                tabAngle: beside('tabAngle', endTab.maxX + font * 1.5, 1, endTab.minY - font * 0.3, p(endTab.maxX - leaning(mm.tabAngle, mm.endFlap / 2), endTab.midY)),
                tabStep: () => lead(p(tab.midX, sideInner.minY - font * 1.6), p(tab.maxX, sideInner.minY + mm.tabStep / 2)),
                endFlap: () => down('endFlap', endTab.midX, endTab.minY, endTab.maxY),
                shoulder: () => lead(p(rim.midX, rim.midY + font * 2), p(rim.midX, rim.midY)),
                foldOffset: beside('foldOffset', base.minX + font * 1.5, 1, wall.midY, p(base.minX + mm.foldOffset / 2, wall.midY)),
                bleed: () => bleedPlace(top.maxX, 1, mm.bleed, top.midY, half('bleed'), font),
            };
        }
        case 'cake-bag': {
            const strip = part('glue-left-back').panel;
            const { a, b } = strip.hinge!;
            const [near, far] = a.x > b.x ? [a, b] : [b, a];
            const len = Math.hypot(near.x - far.x, near.y - far.y);
            /** A point `along` the strip's crease from its far end, and `out` from it. */
            const on = (along: number, out: number) => {
                const u = p((near.x - far.x) / len, (near.y - far.y) / len);
                return p(far.x + u.x * along + u.y * out, far.y + u.y * along - u.x * out);
            };
            const [backWall, back, front] = ['back', 'back-handle', 'front-handle'].map(part);
            const [left, right, crease] = [back.midX - mm.handleWidth / 2, back.midX + mm.handleWidth / 2, backWall.minY];
            return {
                glue: () => {
                    const label = on(len * 0.45, mm.glue + font * 0.9 + half('glue') * 0.5);
                    return { at: label, line: { a: on(len * 0.45, 0), b: on(len * 0.45, mm.glue) } };
                },
                glueAngle: () => {
                    const end = on((mm.glue / 2) * Math.tan((mm.glueAngle * Math.PI) / 180), mm.glue / 2);
                    return lead(p(end.x + half('glueAngle') * 0.3, end.y - mm.glue - font * 1.2), end);
                },
                handleWidth: () => across(left, right, crease + font * 0.7),
                handleHeight: () => down('handleHeight', right - mm.handleWidth * 0.25, crease - mm.handleHeight, crease),
                handleRadius: () => lead(p(left - half('handleRadius') - font * 0.6, crease + font), p(left + mm.handleRadius * 0.3, crease - mm.handleRadius * 0.3)),
                handleTop: () => down('handleTop', left + mm.handleWidth * 0.2, back.minY, back.minY + mm.handleTop),
                handleCorner: () => lead(p(front.minX + half('handleCorner') + font * 1.2, front.maxY - font * 1.6), p(front.minX + mm.handleCorner * 0.3, front.maxY - mm.handleCorner * 0.3)),
                bleed: bleed('side-right'),
            };
        }
        case 'cube': {
            const [tongue, ear, front, tuck, inner, outer, dust, back] = ['tongue', 'ear-left', 'front', 'front-inner', 'bottom-inner', 'bottom-outer', 'dust-left', 'back'].map(part);
            const crease = panels.get('front-inner')!.hinge!.a.y;
            const innerCorner = corner('bottom-inner', -1, 1);
            const [dustY, innerY, outerY] = ['dust-left', 'bottom-inner', 'bottom-outer'].map((id) => panels.get(id)!.hinge!.a.y);
            const slotTop = crease - mm.slotHeight;
            /** A number left of a flap. */
            const left = (key: FlapKey, b: typeof inner, y: number, to: Pt) => beside(key, b.minX - font, -1, y, to);
            return {
                flapMain: () => down('flapMain', inner.midX, inner.minY, inner.maxY),
                innerFoot: left('innerFoot', inner, innerY - font * 1.2, p(back.minX + mm.innerGap, innerY + mm.innerFoot / 2)),
                innerGap: left('innerGap', inner, innerY + font * 0.8, p(back.minX + mm.innerGap / 2, innerY + mm.innerFoot)),
                closureAngle: () => lead(p(innerCorner.x - half('closureAngle') - font * 1.2, inner.minY + inner.height * 0.5), p(inner.minX + mm.innerGap + leaning(mm.closureAngle, inner.height * 0.5), inner.minY + inner.height * 0.5)),
                innerRadius: left('innerRadius', inner, inner.maxY - font * 0.2, p(innerCorner.x - mm.innerRadius * 0.2, inner.maxY - mm.innerRadius * 0.3)),
                closure: () => down('closure', outer.minX + outer.width * 0.2, outer.minY, outer.maxY),
                outerRadius: left('outerRadius', outer, outer.maxY - font * 0.5, p(outer.minX + mm.outerRadius * 0.3, outer.maxY - mm.outerRadius * 0.3)),
                flapSide: () => down('flapSide', dust.midX, dust.minY, dust.maxY),
                dustFoot: left('dustFoot', dust, dustY - font * 1.2, p(dust.minX + mm.dustGap, dustY + mm.dustFoot / 2)),
                dustGap: left('dustGap', dust, dustY + font * 0.8, p(dust.minX + mm.dustGap / 2, dustY + mm.dustFoot)),
                dustAngle: beside('dustAngle', dust.maxX + font * 0.5, 1, dust.maxY + font * 2, p(dust.maxX - mm.dustGap - leaning(mm.dustAngle, mm.flapSide * 0.8), dustY + mm.flapSide * 0.8)),
                dustRadius: () => lead(p(dust.minX + half('dustRadius') + font, dust.maxY + font * 2), p(dust.minX + mm.dustGap + leaning(mm.dustAngle, mm.flapSide) + mm.dustRadius * 0.3, dust.maxY - mm.dustRadius * 0.3)),
                glue,
                glueAngle,
                wing: () => across(ear.maxX - mm.wing, ear.maxX, ear.minY + ear.height * 0.66),
                innerChamfer: () => lead(p(ear.minX - half('innerChamfer') - font * 0.4, ear.maxY - font * 0.4), p(ear.minX + mm.innerChamfer * 0.5, ear.maxY - mm.innerChamfer * 0.5)),
                tuck: () => down('tuck', tuck.minX + tuck.width * 0.25, crease - mm.tuck, crease),
                tuckRadius: () => lead(p(tuck.minX - half('tuckRadius') - font * 0.6, tuck.minY - font * 0.4), p(tuck.minX + mm.tuckRadius * 0.3, tuck.minY + mm.tuckRadius * 0.3)),
                // The tongue's sizes round it, the slot's round that.
                lidTab: () => ({ at: p(tongue.maxX + half('lidTab') + font * 1.4, tongue.midY), line: { a: p(tongue.maxX + font * 0.7, tongue.minY), b: p(tongue.maxX + font * 0.7, tongue.maxY) } }),
                tongueTip: () => ({ ...across(tongue.midX - mm.tongueTip / 2, tongue.midX + mm.tongueTip / 2, tongue.minY - font * 0.7), at: p(tongue.midX, tongue.minY - font * 1.9) }),
                lidTabRadius: beside('lidTabRadius', tongue.minX - font * 1.5, -1, tongue.minY - font * 0.2, p(tongue.midX - mm.tongueTip / 2 + mm.lidTabRadius * 0.2, tongue.minY + mm.lidTabRadius * 0.3)),
                tongueRise: beside('tongueRise', tongue.minX - font * 1.5, -1, tongue.minY + font * 1.5, p(tongue.midX - mm.lidTabWidth / 2, tongue.maxY - mm.tongueRise / 2)),
                tongueRadius: beside('tongueRadius', tongue.minX - font * 1.5, -1, tongue.minY + font * 3.2, p(tongue.minX + mm.tongueRadius * 0.2, tongue.maxY - mm.tongueRise)),
                lidTabWidth: () => across(tongue.midX - mm.lidTabWidth / 2, tongue.midX + mm.lidTabWidth / 2, tongue.minY + font * 5),
                tongueShoulder: () => across(tongue.midX - mm.tongueShoulder / 2, tongue.midX + mm.tongueShoulder / 2, tongue.minY + font * 7.2),
                slotLength: () => ({ ...across(front.midX - mm.slotLength / 2, front.midX + mm.slotLength / 2, slotTop - font * 0.6), at: p(front.midX, slotTop - font * 1.8) }),
                slotHeight: beside('slotHeight', front.midX + mm.slotLength / 2 + font * 1.2, 1, crease - font * 0.2, p(front.midX + mm.slotLength / 2, crease - mm.slotHeight / 2)),
                slitLength: () => lead(p(front.midX + mm.slotLength / 2, crease + font * 1.8), p(front.midX + mm.slotLength / 2, crease + mm.slitLength / 2)),
                thumbRadius: beside('thumbRadius', front.midX - mm.thumbRadius - font * 1.2, -1, crease - font * 0.6, p(front.midX - mm.thumbRadius * 0.7, slotTop + mm.thumbDepth * 0.7)),
                thumbDepth: () => ({ at: p(front.midX, slotTop + mm.thumbDepth + font * 1.2), line: { a: p(front.midX, slotTop), b: p(front.midX, slotTop + mm.thumbDepth) } }),
                foldOffset: beside('foldOffset', back.maxX - font, -1, innerY - font * 2, p(back.maxX, (dustY + innerY) / 2)),
                secondOffset: beside('secondOffset', front.minX + font, 1, outerY - font * 2, p(front.minX, (dustY + outerY) / 2)),
                cornerRadius: beside('cornerRadius', back.minX - font, -1, back.minY + font * 2, p(back.minX, back.minY)),
                bleed: () => bleedPlace(outer.maxX, 1, mm.bleed, outer.midY, half('bleed'), font),
            };
        }
        case 'gift-box-with-window': {
            const [back, left, front, right, glueFlap, roof, lid, slot, hook, tongue, hook2] = ['back', 'left', 'front', 'right', 'glue', 'roof-glue', 'lid', 'bottom-back', 'bottom-left', 'bottom-front', 'bottom-right'].map(part);
            const base = hook.minY;
            const foot = hook.maxY;
            const recess = p(back.midX - mm.slotWidth / 2, slot.minY + dims(params).W / 2);
            const crease = p(back.maxX, base);
            const under = foot + font * 1.5;
            return {
                glue: () => across(glueFlap.minX, glueFlap.maxX, glueFlap.midY),
                glueAngle: () => lead(p(glueFlap.minX - half('glueAngle') - font * 0.4, glueFlap.minY - font * 0.4), p(glueFlap.midX, glueFlap.minY + (mm.glue / 2) * Math.tan((mm.glueAngle * Math.PI) / 180))),
                roofGlue: () => across(roof.minX, roof.maxX, roof.midY),
                lock: () => down('lock', tongue.midX, foot - mm.lock, foot),
                autoHook: () => down('autoHook', hook.minX + mm.lockLength + mm.lockRadius, foot - mm.autoHook, foot),
                autoAngle: () => lead(p(hook.minX + mm.lockLength - half('autoAngle') - font * 1.2, foot - mm.autoHook * 0.35), p(hook.minX + mm.lockLength, foot - mm.autoHook * 0.7)),
                lockRadius: () => lead(p(recess.x - half('lockRadius') - font * 0.4, under), p(recess.x - mm.lockRadius * 0.3, foot - mm.lockRadius * 0.3)),
                autoRelief: () => lead(p(crease.x - half('autoRelief') - font * 1.4, base - font * 1.4), p(crease.x - mm.autoRelief * 0.7, crease.y)),
                autoGap: () => lead(p(crease.x + half('autoGap') + font * 1.2, base - font * 1.4), p(crease.x, crease.y + mm.autoGap)),
                slotWidth: () => across(back.midX - mm.slotWidth / 2, back.midX + mm.slotWidth / 2, recess.y - font * 2.4),
                lockLength: () => across(hook.minX, hook.minX + mm.lockLength, foot + font * 0.5),
                flapSide: () => down('flapSide', hook2.midX - font, base, base + mm.flapSide),
                gableHeight: () => down('gableHeight', back.midX, lid.maxY, lid.maxY + mm.gableHeight),
                notchDepth: () => lead(p(left.minX + half('notchDepth') + font * 1.2, lid.maxY - font * 1.4), p(left.minX, lid.maxY + mm.notchDepth / 2)),
                roof: () => down('roof', lid.midX, lid.minY, lid.minY + mm.roof),
                closure: () => down('closure', lid.midX, lid.minY + mm.roof, lid.maxY),
                bleed: () => bleedPlace(right.maxX, 1, mm.bleed, front.midY, half('bleed'), font),
            };
        }
        case 'auto-lock-lid': {
            const [wall, rim, glue, side1, hook, tab, sideFlap] = ['back', 'rim-side-1', 'glue', 'side-1', 'bottom-back', 'bottom-back-glue-tab', 'bottom-side-1'].map(part);
            const [lidWall, tuck, end, flap, right, top] = ['lid-wall-back', 'lid-tuck-back', 'lid-end-back-left', 'lid-corner-left-back', 'lid-corner-right-back', 'lid-top'].map(part);
            const [crease, corner1] = [hook.minY, wall.maxX];
            const step = hook.minY + dims(params).W / 2;
            const elbow = Math.min(wall.midX, wall.maxX - dims(params).W / 2);
            return {
                glue: () => across(glue.minX, glue.maxX, glue.midY),
                glueAngle: () => lead(p(glue.minX - half('glueAngle') - font * 0.6, glue.minY - font), p(glue.midX, glue.minY + (mm.glue / 2) * Math.tan((mm.glueAngle * Math.PI) / 180))),
                autoHook: () => down('autoHook', hook.minX + hook.width * 0.18, hook.maxY - mm.autoHook, hook.maxY),
                autoAngle: () => lead(p(hook.minX - half('autoAngle') - font, hook.midY), p(hook.minX + (hook.height / 2) * Math.tan((mm.autoAngle * Math.PI) / 180), hook.midY)),
                autoStep: () => lead(p(elbow - font * 0.6, step - font * 1.4), p(elbow, step + mm.autoStep / 2)),
                autoRadius: () => lead(p(elbow - font * 0.6, hook.maxY + font * 1.5), p(elbow - mm.autoRadius * 0.3, step + mm.autoStep)),
                autoTabGap: () => lead(p(corner1 + half('autoTabGap') + font, tab.maxY), p(corner1 - mm.autoTabGap / 2, tab.midY + tab.height * 0.2)),
                autoGiftDiagonal: () => lead(p(corner1 - half('autoGiftDiagonal') - font * 2.4, crease + font * 1.2), p(corner1 - mm.autoGiftDiagonal * 0.5, crease + mm.autoGiftDiagonal * 0.5)),
                autoSideAngle: () => lead(p(sideFlap.midX + font * 0.4, sideFlap.midY), p(sideFlap.minX + (sideFlap.height / 2) * Math.tan((mm.autoSideAngle * Math.PI) / 180), sideFlap.midY)),
                autoRelief: () => lead(p(corner1 - half('autoRelief') - font * 1.8, crease - font * 1.6), p(corner1 - mm.autoRelief * 0.7, crease)),
                autoGap: () => lead(p(corner1 + half('autoGap') + font * 1.8, crease - font * 0.6), p(corner1, crease + mm.autoGap)),
                wallRadius: () => lead(p(side1.minX + half('wallRadius') + font * 1.6, side1.minY + font * 1.4), p(side1.minX + mm.wallRadius * 0.3, side1.minY - mm.wallRadius * 0.3)),
                lidCornerFlap: () => down('lidCornerFlap', flap.minX + flap.width * 0.25, flap.minY, flap.maxY),
                notchWidth: () => lead(p(flap.maxX + half('notchWidth') + font, flap.maxY - font * 2.6), p(top.minX - mm.notchWidth / 2, flap.maxY - mm.notchDepth - font * 0.4)),
                notchDepth: () => lead(p(flap.maxX + half('notchDepth') + font, flap.maxY - font * 1.1), p(top.minX - mm.notchWidth / 2, flap.maxY - mm.notchDepth / 2)),
                tabRadius: () => lead(p(right.maxX + half('tabRadius') + font * 0.4, right.maxY - font * 1.2), p(top.maxX + mm.tabRadius * 0.7, right.maxY - mm.tabRadius * 0.3)),
                lidTab: () => down('lidTab', tuck.midX, tuck.minY, tuck.maxY),
                tabAngle: () => lead(p(tuck.minX - font, tuck.minY - font), p(tuck.minX + (mm.lidTab / 2) * Math.tan((mm.tabAngle * Math.PI) / 180), tuck.midY)),
                innerWall: () => down('innerWall', rim.midX, rim.minY, rim.maxY),
                lidEndFlap: () => across(end.minX, end.maxX, end.minY + end.height * 0.3),
                lidDepth: () => down('lidDepth', lidWall.midX, lidWall.minY, lidWall.maxY),
                foldOffset: () => lead(p(lidWall.minX + half('foldOffset') + font * 1.6, lidWall.minY + font * 0.4), p(lidWall.minX + mm.foldOffset / 2, lidWall.minY)),
                partGap: () => down('partGap', wall.midX, part('lid-tuck-front').maxY, part('rim-back').minY),
                bleed: () => bleedPlace(part('side-2').maxX, 1, mm.bleed, part('side-2').midY, half('bleed'), font),
            };
        }
        case 'hex-lid-base': {
            // Straight up from the hexagon's back side is wall 0, down from its front side wall 3.
            const [tab, inner, lidWall, lidInner, lidTab] = ['tab-0', 'inner-0', 'lid-wall-3', 'lid-inner-3', 'lid-tab-3'].map(part);
            const [corner0, lidCorner0] = ['corner-0-right', 'lid-corner-0-right'].map(part);
            const foot = part('inner-3');
            /** An arrow down the sheet, its number left of it and `lower` by that much. */
            const downLeft = (key: FlapKey, x: number, y0: number, y1: number, lower = 0): FlapPlace => ({ at: p(x - half(key) - font * 0.6, (y0 + y1) / 2 + lower), line: { a: p(x, y0), b: p(x, y1) } });
            const creaseEnd = panels.get('lid-inner-3')!.hinge!;
            const left = creaseEnd.a.x < creaseEnd.b.x ? creaseEnd.a : creaseEnd.b;
            return {
                tab: () => downLeft('tab', tab.minX + tab.width * 0.2, tab.minY, tab.maxY, font * 0.8),
                tabAngle: () => lead(p(tab.maxX + half('tabAngle') + font, tab.midY), p(tab.maxX - (mm.tab / 2) * Math.tan((mm.tabAngle * Math.PI) / 180), tab.midY)),
                innerWall: () => down('innerWall', inner.minX + font * 0.5, inner.minY, inner.maxY),
                cornerFlap: () => across(corner0.minX, corner0.maxX, corner0.minY + font * 0.3),
                lidDepth: () => down('lidDepth', lidWall.midX, lidWall.minY, lidWall.maxY),
                lidInnerWall: () => down('lidInnerWall', lidInner.minX + lidInner.width * 0.1, lidInner.minY, lidInner.maxY),
                lidCornerFlap: () => across(lidCorner0.minX, lidCorner0.maxX, lidCorner0.minY + font * 0.3),
                lidTab: () => down('lidTab', lidTab.maxX - lidTab.width * 0.1, lidTab.minY, lidTab.maxY),
                innerRelief: () => lead(p(left.x - half('innerRelief') - font, left.y + font * 0.2), p(left.x + mm.foldOffset / 2, left.y + mm.innerRelief)),
                foldOffset: () => lead(p(left.x - half('foldOffset') - font, left.y + font * 1.7), p(left.x + mm.foldOffset, left.y + Math.min(font * 1.7, mm.lidInnerWall * 0.8))),
                partGap: () => downLeft('partGap', lidTab.midX - lidTab.width * 0.3, lidTab.maxY, tab.minY, -font * 0.05),
                bleed: () => bleedPlace(foot.maxX, 1, mm.bleed, foot.midY, half('bleed'), font),
            };
        }
        case 'four-sided-corner-flip-top': {
            // 151240: corner gusset reach across a front corner gusset,
            // lid's side wing (F), its tip (A), the locking strip (F2) and the
            // wall step (C) on their own flaps, bleed off the right wall.
            const [post, wing, tip, strip, right] = ['base-corner-front-right', 'base-lid-wing-right', 'base-lid-wing-tip-right', 'base-lock-strip', 'base-right'].map(part);
            return {
                cornerFlap: () => down('cornerFlap', post.midX, post.minY, post.maxY),
                shoulder: () => across(right.maxX - mm.shoulder, right.maxX, right.maxY + mm.shoulder),
                lidFlap: () => across(wing.minX, wing.maxX, wing.midY),
                dust: () => down('dust', tip.midX, tip.minY, tip.minY + mm.dust),
                innerWall: () => down('innerWall', strip.midX, strip.minY, strip.minY + mm.innerWall),
                lidTabWidth: () => across(strip.maxX - mm.lidTabWidth, strip.maxX, strip.maxY),
                bleed: () => bleedPlace(right.maxX, 1, mm.bleed, right.midY, half('bleed'), font),
            };
        }
        case 'rigid-open-gift': {
            // Blue flap labels on the tray band and the cover flap (36011001).
            const turnin = part('base-turnin-front');
            const wall = part('base-wall-front');
            const ear = part('base-ear-front');
            const glue = part('base-wall-glue-left');
            const flap = part('lid-board-flap');
            return {
                giftTurnIn: () => down('giftTurnIn', wall.midX, turnin.minY, turnin.maxY),
                giftEar: () => down('giftEar', wall.midX, ear.minY, ear.maxY),
                glue: () => across(glue.minX, glue.maxX, glue.midY),
                giftFlap: () => down('giftFlap', flap.midX, flap.maxY - mm.giftFlap, flap.maxY),
                giftMagnet: () => lead(p(flap.midX + font * 2, flap.maxY - mm.giftFlap / 2), p(flap.midX + mm.giftMagnet, flap.maxY - mm.giftFlap / 2)),
                bleed: () => bleedPlace(turnin.minX, -1, mm.bleed, turnin.midY, half('bleed'), font),
            };
        }
        case 'rigid-half-center-open': {
            // Blue flap labels on the tray turn-in, corner ear and the
            // connection paper's glue flap (36208001).
            const turnin = part('base-lining-back');
            const ear = part('base-ear-back-left');
            const glueFlap = part('connect-left-tab');
            return {
                giftTurnIn: () => down('giftTurnIn', turnin.midX, turnin.minY, turnin.minY + mm.giftTurnIn),
                giftEar: () => across(ear.minX, ear.maxX, ear.midY),
                glue: () => across(glueFlap.minX, glueFlap.maxX, glueFlap.midY),
                bleed: () => bleedPlace(turnin.minX, -1, mm.bleed, turnin.midY, half('bleed'), font),
            };
        }
        case 'flower-lid-base': {
            // Lid left, base right (163020): petal sizes on the lid, corner flap and gap on the base.
            const [top, backPetal, frontPetal, cornerFlap, base] = ['lid-top', 'lid-petal-back', 'lid-petal-front', 'base-corner-front-left', 'base'].map(part);
            const lidRight = part('lid-petal-right');
            const baseLeft = Math.min(...result.panels.filter((q) => q.part === 'base').map((q) => bounds([q.polygon]).minX));
            // The lobe radius the generator actually cuts (clamped to the petal span and depth).
            const r = Math.max(1, Math.min(mm.petalRadius, top.width / 4, mm.petalDepth * 0.6));
            const lobeCentre = p(top.minX + top.width * 0.75, backPetal.maxY - (mm.petalDepth - r));
            const cornerX = cornerFlap.maxX - font * 0.8;
            return {
                petalDepth: () => down('petalDepth', top.midX, frontPetal.minY, frontPetal.maxY),
                petalRadius: () => across(lobeCentre.x, lobeCentre.x + r, lobeCentre.y),
                cornerFlap: () => ({
                    at: p(cornerX - half('cornerFlap') - font * 0.6, base.maxY + mm.cornerFlap / 2),
                    line: { a: p(cornerX, base.maxY), b: p(cornerX, base.maxY + mm.cornerFlap) },
                }),
                partGap: () => across(lidRight.maxX, baseLeft, top.midY),
                bleed: () => bleedPlace(part('base-tip-front').maxX, 1, mm.bleed, part('base-tip-front').midY, half('bleed'), font),
            };
        }
        case 'lotion-lid-36601009': {
            // Rigid 36601009: turn-in labelled on the base wrap, bleed at the lid wrap's edge.
            const turnIn = part('base-turnin-back');
            const lidRight = part('lid-turnin-right');
            return {
                innerWall: () => down('innerWall', turnIn.midX, turnIn.minY, turnIn.minY + mm.innerWall),
                bleed: () => bleedPlace(lidRight.maxX, 1, mm.bleed, lidRight.midY, half('bleed'), font),
            };
        }
        case 'square-lid-base': {
            // One sheet (188260): glue width across the divider glue flap, tuck and
            // dust depths down their flaps, bleed at the right side wall.
            const [glueFlap, tuckFlap, dustFlap, sideWall] =
                ['divider-back-glue', 'tuck', 'dust-front-left', 'side-back-right'].map(part);
            return {
                glue: () => across(glueFlap.minX, glueFlap.maxX, glueFlap.midY),
                tuck: () => down('tuck', tuckFlap.midX, tuckFlap.minY, tuckFlap.minY + mm.tuck),
                dust: () => down('dust', dustFlap.midX, dustFlap.minY, dustFlap.minY + mm.dust),
                bleed: () => bleedPlace(sideWall.maxX, 1, mm.bleed, sideWall.midY, half('bleed'), font),
            };
        }
        case 'polygonal-lid-181220': {
            // 181220: each blue number on its own flap/panel (lid above, base below).
            const sides = Math.max(3, Math.min(12, Math.round(mm.polygonSides)));
            const mid = Math.floor(sides / 2);
            const [lidCap, lidWall, lidFlap, baseCap, baseWall, baseFlap, baseGlue] =
                ['lid-cap', `lid-wall-${mid}`, 'lid-flap-0', 'base-cap', `base-wall-${mid}`, 'base-flap-0', 'base-glue'].map(part);
            return {
                polygonSides: () => lead(p(baseCap.midX, baseCap.midY), p(baseCap.midX, baseWall.maxY)),
                lidDepth: () => down('lidDepth', lidWall.minX + lidWall.width * 0.25, lidWall.minY, lidWall.maxY),
                lidFlap: () => down('lidFlap', lidFlap.midX, lidFlap.minY, lidFlap.maxY),
                dust: () => down('dust', baseFlap.midX, baseFlap.minY, baseFlap.maxY),
                glue: () => across(baseGlue.minX, baseGlue.maxX, baseGlue.midY),
                glueAngle: () => lead(p(baseGlue.minX - half('glueAngle') - font * 0.6, baseGlue.minY - font * 0.4),
                    p(baseGlue.minX + mm.glue / 2, baseGlue.minY + (mm.glue * Math.tan((mm.glueAngle * Math.PI) / 180)) / 2)),
                telescopeFit: () => across(lidWall.minX, lidWall.minX + mm.telescopeFit, lidWall.minY + font * 0.8),
                partGap: () => down('partGap', baseWall.midX, lidWall.maxY, baseWall.minY),
                bleed: bleed(`base-wall-${sides - 1}`),
            };
        }
        case 'double-ears-lid-base': {
            // Base left, lid right (161013): ear sizes on the back ears, wall/return/tip
            // depths down the back strips, the gap between the pieces.
            const [ear, lidEar, inner, lidWall, lidInner, tab, lidTab] = ['base-ear-back-left', 'lid-ear-back-left', 'base-return-back', 'lid-wall-back', 'lid-return-back', 'base-tip-back', 'lid-tip-back'].map(part);
            const baseRight = Math.max(...result.panels.filter((q) => q.part === 'base').map((q) => bounds([q.polygon]).maxX));
            const lidLeft = Math.min(...result.panels.filter((q) => q.part === 'lid').map((q) => bounds([q.polygon]).minX));
            // Ear arrow near the ear's floor edge, its number centred on the ear
            // above the arrow: across() puts the number font*1.3 below the
            // arrow, which at this sheet size lands off the ear (40 mm tall,
            // font ~24) over the side wall and return below it.
            const earPlace = (e: typeof ear): FlapPlace => {
                const y = e.maxY - Math.min(font * 0.35, e.height * 0.25);
                return { at: p(e.midX, e.midY), line: { a: p(e.minX, y), b: p(e.maxX, y) } };
            };
            return {
                cornerFlap: () => earPlace(ear),
                lidCornerFlap: () => earPlace(lidEar),
                innerWall: () => down('innerWall', inner.minX + inner.width * 0.1, inner.minY, inner.maxY),
                lidDepth: () => down('lidDepth', lidWall.midX, lidWall.minY, lidWall.maxY),
                lidInnerWall: () => down('lidInnerWall', lidInner.minX + lidInner.width * 0.1, lidInner.minY, lidInner.maxY),
                tab: () => down('tab', tab.minX + tab.width * 0.9, tab.minY, tab.maxY),
                lidTab: () => down('lidTab', lidTab.minX + lidTab.width * 0.9, lidTab.minY, lidTab.maxY),
                partGap: () => across(baseRight, lidLeft, part('base').midY),
                bleed: () => bleedPlace(part('lid-tip-right').maxX, 1, mm.bleed, part('lid-tip-right').midY, half('bleed'), font),
            };
        }
        case 'popcorn': {
            const [front, side, back, flap] = ['front', 'side-right', 'back', 'bottom-front'].map(part);
            const glueFlap = panels.get('glue')!.polygon;
            const outside = (panel: typeof front) => {
                // Away from the foot of the wall.
                const top = panel.panel.polygon.slice(0, 2);
                const foot = centroid(panel.panel.polygon);
                return p(2 * ((top[0].x + top[1].x) / 2) - foot.x, 2 * ((top[0].y + top[1].y) / 2) - foot.y);
            };
            return {
                // The flap's outline: hinge top, outer top, outer foot, hinge foot (or the other way round).
                glue: () => {
                    const { a, b } = panels.get('glue')!.hinge!;
                    const free = glueFlap.filter((q) => [a, b].every((h) => Math.hypot(q.x - h.x, q.y - h.y) > 0.5));
                    const [from, to] = [middle(free[0], free[1]), middle(a, b)];
                    return { at: p((from.x + to.x) / 2, (from.y + to.y) / 2 + font * 1.5), line: { a: from, b: to } };
                },
                glueAngle: () => {
                    const { a, b } = panels.get('glue')!.hinge!;
                    const foot = a.y > b.y ? a : b;
                    const outer = corner('glue', -0.2, 1) === foot ? corner('glue', -1, 1) : corner('glue', -0.2, 1);
                    const to = middle(foot, outer);
                    return lead(p(to.x - font, to.y + font * 2), to);
                },
                topFront: () => along('topFront', front.panel.polygon[0], front.panel.polygon[1], outside(front)),
                topSide: () => along('topSide', side.panel.polygon[0], side.panel.polygon[1], outside(side)),
                notchDepth: () => {
                    const x = flap.midX;
                    return { at: p(x, flap.maxY + font * 1.6), line: { a: p(x, flap.maxY - mm.notchDepth), b: p(x, flap.maxY) } };
                },
                sideTab: () => {
                    const { a, b } = panels.get('bottom-left-tab')!.hinge!;
                    return along('sideTab', a, b, centroid(panels.get('bottom-left')!.polygon));
                },
                sideTabReach: () => lead(p(part('bottom-right').midX + font, part('bottom-right').maxY + font * 1.6), centroid(panels.get('bottom-right-tab')!.polygon)),
                sideTabRadius: () => lead(p(part('bottom-left').midX - font, part('bottom-left').maxY + font * 1.6), tabCorner(panels.get('bottom-left-tab')!)),
                tongueRadius: () => lead(p(part('bottom-back-tab').midX, part('bottom-back-tab').maxY + font * 1.6), tabCorner(panels.get('bottom-back-tab')!)),
                bleed: () => {
                    const [, top, foot] = back.panel.polygon;
                    const len = Math.hypot(foot.x - top.x, foot.y - top.y);
                    const m = middle(top, foot);
                    const n = p((foot.y - top.y) / len, -(foot.x - top.x) / len);
                    const out = p(m.x + n.x * mm.bleed, m.y + n.y * mm.bleed);
                    return { at: p(out.x + half('bleed') + font * 0.8, out.y), ...(mm.bleed ? { line: { a: m, b: out } } : {}) };
                },
            };
        }
        case 'tree-holiday': {
            // Pacdora 181600 Details labels on the sheet: the lid's height
            // down its band, the shared glue width across the body glue flap,
            // its two end angles beside each piece's glue flap, and each
            // glue flap height (G1 slopes, G2 trunk) down a body flap.
            const [lidBand, glueFlap, lidGlue, slope, trunkFlap] =
                ['lid-band-6', 'glue-flap', 'lid-glue-flap', 'slope-flap-0', 'slope-flap-2'].map(part);
            // Trunk of the body front tree: polygon points 3..6 are the
            // opening right, trunk end right/left and opening left (L1). Pacdora
            // labels L2 (72) across the trunk end and W1 (30) down its depth.
            const trunk = part('tree-front').panel.polygon;
            const [openR, trunkR, trunkL, openL] = [trunk[3], trunk[4], trunk[5], trunk[6]];
            return {
                treeNeck: () => ({ at: p((openL.x + openR.x) / 2, openR.y - font * 0.8), line: { a: p(openL.x, openR.y), b: p(openR.x, openR.y) } }),
                treeL2: () => ({ at: p((trunkL.x + trunkR.x) / 2, trunkR.y - font * 1.3), line: { a: p(trunkL.x, trunkR.y), b: p(trunkR.x, trunkR.y) } }),
                treeW1: () => down('treeW1', trunkR.x + font * 0.8, openR.y, trunkR.y),
                lidDepth: () => down('lidDepth', lidBand.minX + lidBand.width * 0.82, lidBand.minY, lidBand.maxY),
                glue: () => across(glueFlap.minX, glueFlap.maxX, glueFlap.midY),
                glueAngle: () => lead(p(glueFlap.minX - half('glueAngle') - font * 0.6, glueFlap.minY - font * 0.4),
                    p(glueFlap.minX + mm.glue / 2, glueFlap.minY + (mm.glue * Math.tan((mm.glueAngle * Math.PI) / 180)) / 2)),
                treeLidGlueAngle: () => lead(p(lidGlue.minX - half('treeLidGlueAngle') - font * 0.6, lidGlue.minY - font * 0.4),
                    p(lidGlue.minX + mm.glue / 2, lidGlue.minY + (mm.glue * Math.tan((mm.treeLidGlueAngle * Math.PI) / 180)) / 2)),
                treeSlopeFlap1: () => down('treeSlopeFlap1', slope.midX, slope.minY, slope.maxY),
                treeSlopeFlap2: () => down('treeSlopeFlap2', trunkFlap.midX, trunkFlap.minY, trunkFlap.maxY),
                bleed: bleed('lid-band-6'),
            };
        }
        case 'tuck-lid-110090':
        case 'christmas-heart-112060': {
            // Pacdora 110090 Details: each blue number sits on its own flap — lid and
            // heart on the top closure, tuck beside them, bottom flap below, the centre
            // slit and relief on the front lid, glue and its end angle at the left edge.
            const [lidBack, lidFront, heart, tuck, bottom, glue] =
                ['lid-back', 'lid-front', 'heart-front', 'tuck-side-1', 'bottom-front', 'glue'].map(part);
            const slitY = lidFront.minY + mm.slitLength / 2;
            const taperMid = middle(glue.panel.polygon[0], glue.panel.polygon[1]);
            return {
                lidFlap: () => down('lidFlap', lidBack.minX + font * 1.2, lidBack.minY, lidBack.maxY),
                lidTab: () => ({
                    at: p(heart.midX + half('lidTab') + font * 0.9, heart.midY),
                    line: { a: p(heart.midX, heart.minY), b: p(heart.midX, heart.maxY) },
                }),
                tuck: () => down('tuck', tuck.midX - font * 1.6, tuck.minY, tuck.maxY),
                dust: () => down('dust', bottom.minX + font * 1.2, bottom.minY, bottom.maxY),
                slotWidth: () => ({
                    at: p(lidFront.midX - half('slotWidth') - font * 1.6, slitY + font * 2.6),
                    line: { a: p(lidFront.midX - mm.slotWidth / 2, slitY), b: p(lidFront.midX + mm.slotWidth / 2, slitY) },
                    to: p(lidFront.midX - mm.slotWidth / 2, slitY),
                }),
                slitLength: () => down('slitLength', lidFront.midX + font * 1.1, lidFront.minY, lidFront.minY + mm.slitLength),
                relief: () => lead(
                    p(lidFront.maxX - half('relief') - font * 1.1, lidFront.maxY - font * 1.2),
                    p(lidFront.maxX, lidFront.maxY),
                ),
                glue: () => across(glue.minX, glue.maxX, glue.midY),
                glueAngle: () => lead(p(font * 0.2, glue.minY - font * 1.4), taperMid),
                bleed: bleed('side-2'),
            };
        }
        case 'fefco-0421': {
            // Pacdora 150040 Details: each blue number sits on its own flap.
            const [dust, back, lid, tuck, inner, rim, base] =
                ['corner-left-top', 'corner-right-top', 'lid', 'lid-tuck', 'inner-top', 'rim-top', 'base'].map(part);
            const locks = Math.round(mm.mailerLockCount);
            const [c0, half0] = [base.midX - ((locks - 1) / 2) * mm.mailerSlotPitch, mm.slotLength / 2];
            const slotY = base.minY + mm.slotWidth, edge = inner.minY + mm.mailerInner - mm.innerBody;
            const crease = dust.minY + mm.mailerCorner;
            return {
                mailerCorner: () => down('mailerCorner', dust.midX, dust.minY, crease),
                mailerCornerSetback: () => lead(p(back.midX, crease - font * 2.4), p(base.maxX + mm.mailerCornerSetback / 2, crease - mm.dustShoulderHeight - font)),
                dustShoulderHeight: () => lead(p(back.midX, crease - font * 1.2), p(base.maxX + mm.mailerCornerSetback, crease - mm.dustShoulderHeight)),
                mailerCornerRadius: () => lead(p(dust.midX, crease + font * 2), p(base.minX - mm.mailerCornerRadius, crease)),
                relief: () => lead(p(lid.minX + font * 2.6, crease + font * 2), p(lid.minX, crease)),
                lidDepth: () => across(lid.minX, lid.maxX, lid.midY),
                tuck: () => across(tuck.minX, tuck.maxX, tuck.midY),
                tuckRadius: () => lead(p(tuck.midX, tuck.minY + mm.tuckRadius + font * 1.5), p(tuck.maxX - mm.tuckRadius * 0.3, tuck.minY + mm.tuckRadius * 0.3)),
                mailerInner: () => down('mailerInner', inner.minX + font, inner.minY, inner.minY + mm.mailerInner),
                innerBody: () => down('innerBody', inner.maxX - font * 4, edge, edge + mm.innerBody),
                mailerInnerSetback: () => lead(p(inner.midX, inner.maxY - font * 1.5), p(base.minX + mm.mailerInnerSetback, inner.maxY - font * 0.5)),
                mailerLockCount: () => ({ at: p(base.midX, slotY + font * 6) }),
                slotLength: () => across(c0 - half0, c0 + half0, slotY + font * 1.2),
                mailerSlotPitch: () => locks > 1 ? across(c0, c0 + mm.mailerSlotPitch, slotY + font * 3.4) : null,
                lidTabWidth: () => across(c0 - mm.lidTabWidth / 2, c0 + mm.lidTabWidth / 2, edge + font * 1.6),
                slotRadius: () => lead(p(base.maxX - half('slotRadius') - font * 0.3, slotY + font * 1.2), p(c0 + (locks - 1) * mm.mailerSlotPitch + half0, base.minY + mm.slotWidth / 2)),
                foldOffset: () => lead(p(rim.maxX + half('foldOffset') + font, rim.midY), p(rim.maxX - mm.foldOffset, rim.midY)),
                bleed: bleed('lid-tuck'),
            };
        }
        case 'fefco-0429': {
            // Pacdora 150020 Details: each blue number sits on the flap it measures, as on the page.
            const [base, corner, cornerBack, inner, ear, tuck] =
                ['base', 'corner-left-top', 'corner-right-top', 'inner-top', 'lid-ear-top', 'lid-tuck'].map(part);
            const locks = Math.round(mm.mailerLockCount);
            const [c0, half0] = [base.midX - ((locks - 1) / 2) * mm.mailerSlotPitch, mm.mailerSlotLength / 2];
            const slotY = base.minY + 2 * mm.mailerSlotWidth;
            const edge = inner.minY + mm.mailerInner - mm.mailerInnerBody;
            return {
                mailerCorner: () => down('mailerCorner', corner.minX + font * 0.4, corner.minY, corner.minY + mm.mailerCorner),
                mailerCornerSetback: () => lead(p(cornerBack.midX, base.minY - font * 1.6), p(base.maxX + mm.mailerCornerSetback / 2, base.minY - mm.mailerCornerSetback)),
                mailerCornerRadius: () => lead(p(corner.midX, base.minY + font * 2), p(base.minX - mm.mailerCornerRadius, base.minY + mm.mailerCornerRadius)),
                mailerLockCount: () => ({ at: p(base.midX, slotY + font * 7.6) }),
                mailerSlotLength: () => across(c0 - half0, c0 + half0, slotY + font * 1.7),
                mailerSlotPitch: () => locks > 1 ? across(c0, c0 + mm.mailerSlotPitch, slotY + font * 4.4) : null,
                tab: () => across(c0 - mm.tab / 2, c0 + mm.tab / 2, edge + font * 1.6),
                mailerSlotWidth: () => lead(p(base.maxX - half('mailerSlotWidth') - font * 0.3, slotY + font * 1.2), p(c0 + (locks - 1) * mm.mailerSlotPitch + half0, base.minY + mm.mailerSlotWidth)),
                mailerInner: () => down('mailerInner', inner.maxX - font * 4.4, inner.minY, inner.minY + mm.mailerInner),
                mailerInnerBody: () => down('mailerInnerBody', inner.midX - font * 3.6, edge, edge + mm.mailerInnerBody),
                mailerInnerSetback: () => lead(p(inner.minX + half('mailerInnerSetback') + font, inner.maxY + font * 2), p(base.minX + mm.mailerInnerSetback, inner.maxY)),
                mailerLidSide: () => down('mailerLidSide', ear.midX, ear.minY, ear.maxY),
                mailerLidAngle: () => lead(p(ear.minX + ear.height * 0.25 + font * 2.4, ear.midY + font * 0.6), p(ear.minX + ear.height * 0.2, ear.midY)),
                mailerLidRadius: () => lead(p(ear.maxX + font, ear.minY - font * 0.8), p(ear.maxX - ear.height * 0.36 - mm.mailerLidRadius * 0.4, ear.minY + mm.mailerLidRadius * 0.4)),
                mailerLidRelief: () => lead(p(tuck.minX - font * 2.6, ear.maxY + font * 1.4), p(tuck.minX - mm.mailerLidRelief / 2, ear.maxY)),
                relief: () => lead(p(ear.minX - font * 2.2, ear.maxY + font * 1.4), p(ear.minX - mm.relief, ear.maxY - mm.relief)),
                innerRelief: () => lead(p(ear.minX + font * 2.8, ear.maxY + font * 1.4), p(ear.minX + mm.innerRelief, ear.maxY - mm.innerRelief)),
                mailerFront: () => across(tuck.minX, tuck.maxX, tuck.midY),
                mailerFrontRadius: () => lead(p(tuck.maxX, tuck.minY - font * 0.2), p(tuck.maxX - mm.mailerFrontRadius * 0.35, tuck.minY + mm.mailerFront * Math.tan((mm.tuckAngle * Math.PI) / 180) + mm.mailerFrontRadius * 0.2)),
                tuckAngle: () => lead(p(tuck.midX, tuck.minY - font * 1.4), p(tuck.midX, tuck.minY + (mm.mailerFront / 2) * Math.tan((mm.tuckAngle * Math.PI) / 180))),
                bleed: bleed('lid-tuck'),
            };
        }
        case 'barbie-favor-112100': {
            // Pacdora 112100 Details: each blue number sits on its own flap —
            // RW on the front handle, W2 and the slot on the tall side flap, K1 on the
            // notched front bottom flap, G and its angle on the glue.
            const [handle, tall, bottom, glueP] =
                ['handle-front', 'top-side-1', 'bottom-front', 'glue'].map(part);
            const taperMid = middle(glueP.panel.polygon[0], glueP.panel.polygon[1]);
            return {
                glue: () => across(glueP.minX, glueP.maxX, glueP.midY),
                glueAngle: () => lead(p(glueP.midX, glueP.minY - font * 1.4), taperMid),
                lidFlap: () => across(tall.midX - mm.lidFlap / 2, tall.midX + mm.lidFlap / 2, tall.minY + font),
                handleRadius: () => ({
                    at: p(handle.midX + half('handleRadius') + font * 0.9, handle.midY),
                    line: { a: p(handle.midX, handle.minY), b: p(handle.midX, handle.maxY) },
                }),
                notchDepth: () => down('notchDepth', bottom.midX + font * 2.2, bottom.maxY - mm.notchDepth, bottom.maxY),
                slotWidth: () => ({
                    at: p(tall.midX - half('slotWidth') - font * 1.6, tall.midY),
                    line: { a: p(tall.midX - mm.slotWidth / 2, tall.midY), b: p(tall.midX + mm.slotWidth / 2, tall.midY) },
                    to: p(tall.midX - mm.slotWidth / 2, tall.midY),
                }),
                // Beside the tall flap's left edge: the glue label owns the right.
                bleed: () => bleedPlace(0, -1, mm.bleed, bottom.maxY - font * 2, half('bleed'), font),
            };
        }
        case 'hinged-lid-tray': {
            const [lid, liner, tab, neck] = ['lid', 'lid-inner', 'lid-tab', 'front-neck'].map(part);
            const inner = part('left-outer');
            const wingNotch = part('front-wing-right');
            return {
                lidTab: () => down('lidTab', tab.midX, tab.minY, tab.maxY),
                lidTabWidth: () => across(tab.midX - mm.lidTabWidth / 2, tab.midX + mm.lidTabWidth / 2, lid.minY + font * 0.7),
                lidTabRadius: () => lead(p(tab.minX - half('lidTabRadius') - font * 0.8, tab.minY - font), corner('lid-tab', -1, -1)),
                liner: () => down('liner', liner.minX + liner.width * 0.08, liner.minY, liner.maxY),
                wing: () => across(part('back-wing-left').minX, part('back-wing-left').minX + mm.wing, part('back-wing-left').minY + part('back-wing-left').height * 0.3),
                wingNotch: () => {
                    const end = wingNotch.maxX - mm.wing;
                    return across(end - mm.wingNotch, end, wingNotch.minY + wingNotch.height * 0.3);
                },
                wingRadius: () => {
                    const wing = part('back-wing-right');
                    return lead(p(wing.midX, wing.minY - font * 1.4), corner('back-wing-right', 1, 1));
                },
                innerWall: () => across(inner.minX, inner.maxX, inner.minY + inner.height * 0.3),
                innerChamfer: () => {
                    const right = part('right-outer');
                    return lead(p(right.midX, right.minY + font * 2), p(right.minX + mm.innerChamfer / 2, right.minY));
                },
                platform: () => down('platform', neck.midX, neck.minY, neck.maxY),
                legAngle: () => {
                    const leg = part('front-platform-left');
                    const taper = (leg.width / 2) * Math.tan((mm.legAngle * Math.PI) / 180);
                    return lead(p(leg.maxX + half('legAngle') + font * 1.5, leg.minY + font * 2.2), p(leg.midX, leg.minY + taper));
                },
                bleed: bleed('right-outer'),
            };
        }
    }

    /* ------------------------------------------------ the hang tab and auto lock bottom of a tuck carton */
    const out: FlapPlaces = {};
    const hole = has('hang-tab') ? bounds(part('hang-tab').panel.holes ?? []) : null;
    if (hole) {
        const tab = part('hang-tab');
        out.hangTab = () => down('hangTab', tab.minX + font * 0.8, tab.minY, tab.maxY);
        out.hangHoleWidth = () => ({ at: p((hole.minX + hole.maxX) / 2, hole.minY - font * 1.7), line: { a: p(hole.minX, hole.minY - font * 0.6), b: p(hole.maxX, hole.minY - font * 0.6) } });
        out.hangHoleHeight = () => down('hangHoleHeight', hole.maxX + font * 0.6, hole.minY, hole.maxY);
    }
    if (has('bottom-back-hook')) {
        const [back, side1, front, hook, flap, glueTab, sideFlap] = ['back', 'side-1', 'front', 'bottom-back-hook', 'bottom-front', 'bottom-front-glue-tab', 'bottom-side-1'].map(part);
        const crease = flap.minY;
        out.autoHook = () => down('autoHook', hook.minX + hook.width * 0.35, hook.minY, hook.maxY);
        out.autoAngle = () => {
            const y = part('bottom-front-hook').midY;
            return lead(p(front.minX - half('autoAngle') - font * 1.2, y), p(part('bottom-front-hook').minX, y));
        };
        out.autoStep = () => lead(p(hook.maxX - font, hook.minY - font * 1.6), p(hook.maxX, hook.minY + mm.autoStep / 2));
        out.autoRadius = () => lead(p(hook.maxX, hook.maxY + font * 1.6), p(hook.maxX - 0.3, hook.minY + mm.autoStep));
        out.autoTabGap = () => {
            const y = glueTab.midY + font * 0.4;
            return lead(p(front.maxX + half('autoTabGap') + font * 1.2, y), p(front.maxX - mm.autoTabGap / 2, y));
        };
        out.autoTabRadius = () => lead(p(glueTab.midX, glueTab.maxY + font * 1.6), corner('bottom-front-glue-tab', 1, 1));
        out.autoGap = () => lead(p(side1.midX, crease - font * 1.8), p(front.minX + mm.autoGap / 2, crease));
        out.autoSideAngle = () =>
            lead(p(sideFlap.midX + font * 0.6, sideFlap.midY), p(sideFlap.minX + (sideFlap.height / 2) * Math.tan((mm.autoSideAngle * Math.PI) / 180), sideFlap.midY));
        out.autoRelief = () => lead(p(back.maxX - half('autoRelief') - font * 2, crease - font * 1.8), p(back.maxX - mm.autoRelief, crease + mm.autoRelief));
    }
    return out;
}
