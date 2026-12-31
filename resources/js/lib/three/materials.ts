import { catalogueCaliper } from '../dieline/catalogueMeasurements';
import { octagon158080Caliper } from '@/lib/dieline/styles/octagon158080Stock';
import { sleeveCaliper, isSleevePaperboard } from '@/lib/dieline/styles/sleeveTuck150120';
import { measured0409Stock } from '@/lib/dieline/styles/fefco0409-profile';
import { isDivider311050 } from '@/lib/dieline/styles/insertDivider311050';
import { useSyncExternalStore } from 'react';
import type { BoxParams, Design } from '../../types/design';
import { foldingBoardTop, isSteppedCarton, rigidBoardRange } from '../dieline/boardRange';
import { boxKind, type BoxKind } from '../dieline/boxKind';
import { rigidThicknessRange } from '../dieline/rigidOuter';
import { fromMm, roundThickness, sizeToMm, toMm } from '../dieline/geometry';
import { boxMaxThickness, boxStock, CUSTOM_FLUTE_MIN, FLUTE_RANGE, fluteRanges, flutesFollowSize, hasBoxStock, isFrontTabLock151120, measuredCartonStock, measuredFlipGiftStock, measuredTuckStock, PAPER_RANGE, paperRange, sixGridTop } from './boxStock';

// Keep this file free of `three` imports: the 2D editor bundles it (vite.config.js puts it in
// the 'editor-core' chunk), and importing Three.js here pulls all of Three into that chunk and
// drops resources/js/pages/editor.tsx from the Vite manifest (/editor then fails with a 500).
// Anything that needs Three.js objects goes in another lib/three file, e.g. bumpMaps.ts.

export type MaterialSpec = {
    label: string;
    outside: string;
    inside: string;
    roughness: number;
    bumpScale: number;
    group?: string | null;
    thicknessMm?: number | null;
    customizable?: boolean;
    sortOrder?: number;
    image_url?: string | null;
    /** 'greyboard' is the board inside a rigid box; everything else is what the box shows. */
    category?: string | null;
    /** Shown greyed out: too thick or too thin for the box at hand. */
    disabled?: boolean;
    /** Kinds of box that may use it (all when missing). */
    constructions?: BoxKind[];
};

const GROUP_ORDER = ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board', 'Greyboard', 'Rigid & Wrap', 'Specialty'];

/** Base board and wrap-paper materials shared by the 2D canvas and the 3D preview. */
export const MATERIAL_COLORS: Record<string, MaterialSpec> = {
    // The plain paperboard grades are built in (mirroring LibrarySeeder), not only in the
    // admin library: that registers asynchronously, and until it lands materialColor()
    // returned the slug itself ('kraft-350g') as a colour, so plain kraft/white rendered
    // with an invalid texture base colour and no grain. The library still wins on arrival.
    'white-210g': { label: '210g white paperboard(0.27mm)', group: 'White Paperboard', thicknessMm: 0.27, sortOrder: 10, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.72, bumpScale: 0, constructions: ['folding', 'tray'] },
    'white-250g': { label: '250g white paperboard(0.35mm)', group: 'White Paperboard', thicknessMm: 0.35, sortOrder: 20, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.74, bumpScale: 0, constructions: ['folding', 'tray'] },
    'white-300g': { label: '300g white paperboard(0.42mm)', group: 'White Paperboard', thicknessMm: 0.42, sortOrder: 30, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.76, bumpScale: 0, constructions: ['folding', 'tray'] },
    'white-350g': { label: '350g white paperboard(0.5mm)', group: 'White Paperboard', thicknessMm: 0.5, sortOrder: 40, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.78, bumpScale: 0, constructions: ['folding', 'tray'] },
    // The rest of Pacdora's paperboard grades are built in too, not only in
    // the admin library: the picker must list every grade (enabled or
    // greyed per box, e.g. FEFCO 0427 150011 paper grades selectable with
    // Kraft 120g greyed, census 2026-12-28), which it cannot do for a
    // grade that only exists once the library has loaded. The library
    // rows win over these when registered (registerMaterials).
    'white-400g': { label: '400g white paperboard(0.55mm)', group: 'White Paperboard', thicknessMm: 0.55, sortOrder: 50, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.8, bumpScale: 0, constructions: ['folding', 'tray'] },
    'kraft-190g': { label: '190g kraft paperboard(0.26mm)', group: 'Kraft Paperboard', thicknessMm: 0.26, sortOrder: 70, outside: '#c8a27a', inside: '#b98f63', roughness: 0.91, bumpScale: 0.14, constructions: ['folding', 'tray'] },
    'kraft-250g': { label: '250g kraft paperboard(0.33mm)', group: 'Kraft Paperboard', thicknessMm: 0.33, sortOrder: 80, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.14, constructions: ['folding', 'tray'] },
    'kraft-350g': { label: '350g kraft paperboard(0.46mm)', group: 'Kraft Paperboard', thicknessMm: 0.46, sortOrder: 90, outside: '#c8a27a', inside: '#b98f63', roughness: 0.93, bumpScale: 0.15, constructions: ['folding', 'tray'] },
    'kraft-custom': { label: 'Custom kraft paperboard', group: 'Kraft Paperboard', customizable: true, sortOrder: 100, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.14, constructions: ['folding', 'tray', 'paper', 'rigid'] },
    'art-350g': { label: '350g art paper(0.32mm)', group: 'Art Paper', thicknessMm: 0.32, sortOrder: 120, outside: '#fcfcfd', inside: '#f1f5f9', roughness: 0.45, bumpScale: 0, constructions: ['folding', 'tray'] },
    'art-custom': { label: 'Custom art paper', group: 'Art Paper', customizable: true, sortOrder: 130, outside: '#fcfcfd', inside: '#f1f5f9', roughness: 0.44, bumpScale: 0, constructions: ['folding', 'tray', 'paper', 'rigid'] },
    'corrugated-c': { label: 'C-flute', group: 'Corrugated Board', thicknessMm: 4, sortOrder: 171, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['tray'] },
    'corrugated-be': { label: 'BE-flute', group: 'Corrugated Board', thicknessMm: 4, sortOrder: 172, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['tray'] },
    'corrugated-a': { label: 'A-flute', group: 'Corrugated Board', thicknessMm: 5, sortOrder: 173, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['tray'] },
    // Multiwall grades are offered only for templates with a corresponding stock list.
    'corrugated-bb': { label: 'BB-flute', group: 'Corrugated Board', thicknessMm: 6, sortOrder: 174, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['corrugated'] },
    'corrugated-bc': { label: 'BC-flute', group: 'Corrugated Board', thicknessMm: 7, sortOrder: 175, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['corrugated'] },
    'corrugated-ab': { label: 'AB-flute', group: 'Corrugated Board', thicknessMm: 8, sortOrder: 176, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['corrugated'] },
    'corrugated-ac': { label: 'AC-flute', group: 'Corrugated Board', thicknessMm: 9, sortOrder: 177, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['corrugated'] },
    'corrugated-aa': { label: 'AA-flute', group: 'Corrugated Board', thicknessMm: 9, sortOrder: 178, outside: '#c8a27a', inside: '#b98f63', roughness: 0.92, bumpScale: 0.2, constructions: ['corrugated'] },
    'kraft-120g': { label: '120g kraft paperboard(0.14mm)', group: 'Kraft Paperboard', thicknessMm: 0.14, sortOrder: 60, outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.12, constructions: ['paper', 'rigid'] },
    'white-custom': { label: 'Custom white paperboard', group: 'White Paperboard', customizable: true, sortOrder: 55, outside: '#f8fafc', inside: '#eef1f4', roughness: 0.75, bumpScale: 0, constructions: ['folding', 'tray', 'paper'] },
    'envelope-white-100g': { label: '100 gsm uncoated white paper', group: 'Envelope Paper', outside: '#f8fafc', inside: '#f8fafc', roughness: 0.8, bumpScale: 0, constructions: ['paper'] },
    'envelope-kraft-120g': { label: '120 gsm kraft paper', group: 'Envelope Paper', outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.1, constructions: ['paper'] },
    // Colours only: they stand for the white / kraft stock nearest the box's thickness (MaterialPicker).
    white: {
        label: 'White',
        group: 'White Paperboard',
        outside: '#f8fafc',
        inside: '#eef1f4',
        roughness: 0.78,
        bumpScale: 0,
        constructions: ['folding', 'tray'],
    },
    kraft: {
        label: 'Kraft',
        group: 'Kraft Paperboard',
        outside: '#c8a27a',
        inside: '#b98f63',
        roughness: 0.92,
        bumpScale: 0.14,
        constructions: ['folding', 'tray', 'paper', 'rigid'],
    },
    'art-157g': {
        label: '157g art paper(0.15mm)',
        group: 'Art Paper',
        thicknessMm: 0.15,
        sortOrder: 105,
        outside: '#fcfcfd',
        inside: '#f1f5f9',
        roughness: 0.42,
        bumpScale: 0,
        constructions: ['paper', 'rigid'],
    },
    'art-200g': {
        label: '200g art paper(0.2mm)',
        group: 'Art Paper',
        thicknessMm: 0.2,
        sortOrder: 110,
        outside: '#fcfcfd',
        inside: '#f1f5f9',
        roughness: 0.42,
        bumpScale: 0,
        constructions: ['folding', 'paper', 'rigid'],
    },
    'corrugated-e': {
        label: 'E-flute',
        group: 'Corrugated Board',
        thicknessMm: 1.5,
        sortOrder: 160,
        outside: '#c8a27a',
        inside: '#b98f63',
        roughness: 0.9,
        bumpScale: 0.18,
        constructions: ['tray', 'mailer', 'corrugated'],
    },
    'corrugated-n': { label: 'N-flute', group: 'Corrugated Board', thicknessMm: 1.0, sortOrder: 140, outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.18, constructions: ['tray', 'mailer'] },
    'corrugated-f': { label: 'F-flute', group: 'Corrugated Board', thicknessMm: 1.2, sortOrder: 150, outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.18, constructions: ['tray', 'mailer'] },
    'corrugated-custom': { label: 'Custom corrugated board', group: 'Corrugated Board', sortOrder: 180, outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.18, constructions: ['tray', 'mailer'], customizable: true },
    'corrugated-b': {
        label: 'B-flute',
        group: 'Corrugated Board',
        thicknessMm: 3,
        sortOrder: 170,
        outside: '#c8a27a',
        inside: '#b98f63',
        roughness: 0.92,
        bumpScale: 0.2,
        constructions: ['mailer', 'corrugated'],
    },
    ...Object.fromEntries(
        [1.5, 2, 2.5, 3].map((mm, i): [string, MaterialSpec] => [
            `greyboard-${String(mm).replace('.', '-')}`,
            {
                label: `${mm}mm greyboard`,
                category: 'greyboard',
                group: 'Greyboard',
                thicknessMm: mm,
                sortOrder: 191 + i,
                outside: '#a8a59e',
                inside: '#a8a59e',
                roughness: 0.95,
                bumpScale: 0.1,
                constructions: ['rigid'],
            },
        ]),
    ),
    transparent: {
        label: 'Transparent',
        group: 'Specialty',
        outside: '#e6f0f7',
        inside: '#e6f0f7',
        roughness: 0.15,
        bumpScale: 0,
        constructions: ['folding'],
    },
    'wrap-paper': {
        label: 'Wrap Paper',
        group: 'Rigid & Wrap',
        outside: '#f4f1ea',
        inside: '#e9e4d8',
        roughness: 0.68,
        bumpScale: 0.08,
        constructions: ['rigid'],
    },
    linen: {
        label: 'Linen',
        group: 'Rigid & Wrap',
        outside: '#ede7dc',
        inside: '#e2dacb',
        roughness: 0.88,
        bumpScale: 0.35,
        constructions: ['rigid'],
    },
    leatherette: {
        label: 'Leatherette',
        group: 'Rigid & Wrap',
        outside: '#2b2d34',
        inside: '#3a3d45',
        roughness: 0.56,
        bumpScale: 0.45,
        constructions: ['rigid'],
    },
};

// 310190, 302 × 202 × 52 mm Manufacture. The selector starts at the upper
// end of each observed interval. Keep AA on other templates at its own caliper.
const tripleWall = { bcb: 11, bac: 12, baa: 13, aca: 14, aaa: 15 };
for (const [code, thicknessMm] of Object.entries(tripleWall)) {
    MATERIAL_COLORS['corrugated-' + code] = {
        ...MATERIAL_COLORS['corrugated-aa'], label: code.toUpperCase() + '-flute', thicknessMm, sortOrder: 168 + thicknessMm,
    };
}
const MULTIWALL_MATERIALS = new Set(['bb', 'bc', 'ab', 'ac', 'aa', ...Object.keys(tripleWall)].map(code => 'corrugated-' + code));
export const MATERIAL_OPTIONS = Object.entries(MATERIAL_COLORS)
    .filter(([value]) => !MULTIWALL_MATERIALS.has(value))
    .map(([value, m]) => ({ value, label: m.label }));

/**
 * The built-in specs as shipped, before the admin library registers over
 * MATERIAL_COLORS. A library row for a Pacdora grade can arrive with no
 * group (or another group name); the picker must still file that grade
 * under its Pacdora category instead of losing the whole category
 * (111100 user report 2026-12-29: Art Paper options gayab).
 */
const BUILTIN_MATERIALS: Record<string, MaterialSpec> = Object.fromEntries(
    Object.entries(MATERIAL_COLORS).map(([slug, spec]) => [slug, { ...spec }]),
);

/** A material from the admin library (Filament → /api/library). */
export type RegisteredMaterial = MaterialSpec & { slug: string };

/** Slugs of the admin's active materials, in their order; null until the library has loaded. */
let adminSlugs: string[] | null = null;
let version = 0;
const listeners = new Set<() => void>();

/**
 * Adds the admin's materials (they win over a built-in with the same slug). From then on the
 * picker offers exactly the admin's active list; built-ins stay known so older designs still
 * draw in the right colour.
 */
export function registerMaterials(materials: RegisteredMaterial[]): void {
    for (const { slug, ...spec } of materials) {
        const builtIn = MATERIAL_COLORS[slug];
        // Admin rows may lack customizable/group; losing them removes the
        // custom-thickness stepper / misfiles the option in the picker.
        MATERIAL_COLORS[slug] = builtIn
            ? { ...builtIn, ...spec, customizable: spec.customizable ?? builtIn.customizable, group: spec.group ?? builtIn.group, constructions: spec.constructions ?? builtIn.constructions }
            : spec;
    }
    adminSlugs = materials.length ? materials.map((m) => m.slug) : null;
    version++;
    listeners.forEach((l) => l());
}

/** Re-renders a component when admin materials arrive (colours, picker). */
export function useMaterialsVersion(): number {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => version,
        () => version,
    );
}

export type MaterialOption = MaterialSpec & { value: string };
export type MaterialGroup = { group: string; items: MaterialOption[] };

const isGreyboard = (spec: MaterialSpec) => spec.category === 'greyboard';
const fits = (spec: MaterialSpec, kind?: BoxKind) => !kind || !spec.constructions?.length || spec.constructions.includes(kind);

/**
 * Pacdora's own stock list. These grades are built in and must always reach
 * the picker (boxStock then greys what a box cannot use): the admin library
 * may not have been seeded, or a grade may have been switched off there, and
 * neither may hide Kraft/Art paper from a box Pacdora offers them on.
 * A registered library row still wins over the built-in spec for its slug.
 */
const PACDORA_STOCK = [
    'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
    'art-200g', 'art-350g', 'art-custom',
    'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
    'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
];

/** Built-in greyboards: a rigid box's chipboard must reach its selector even when the library has no greyboard row. */
const GREYBOARD_STOCK = ['greyboard-1-5', 'greyboard-2', 'greyboard-2-5', 'greyboard-3'];

/** The materials on offer for a kind of box (all of them when none is given), in the library's order. */
function offered(kind: BoxKind | undefined, greyboard: boolean, pacdoraStock = false): MaterialOption[] {
    const slugs = adminSlugs
        ? [...new Set([...adminSlugs, ...(pacdoraStock ? PACDORA_STOCK : []), ...(greyboard ? GREYBOARD_STOCK : [])])]
        : MATERIAL_OPTIONS.map((o) => o.value);
    return slugs
        .map((value) => ({ value, ...MATERIAL_COLORS[value] }))
        .filter((m) => m.label !== undefined && isGreyboard(m) === greyboard && fits(m, kind) && !MULTIWALL_MATERIALS.has(m.value));
}

/** Greyboards for the inside of a rigid box, thinnest first. */
export const greyboards = (): MaterialOption[] => offered('rigid', true).sort((a, b) => (a.thicknessMm ?? 0) - (b.thicknessMm ?? 0));

/**
 * Greyboard grades for one rigid box. Templates swept live on Pacdora take a
 * custom board from 0.5 mm up to 4 mm (5 mm on 36018007, 3 mm measured on
 * 36101109), wider than the library's 1.5-3 mm grades, so the grades inside
 * the template's range are offered whether or not the library lists them.
 * Other rigid boxes keep the library list.
 */
export function greyboardsFor(params: BoxParams | null): MaterialOption[] {
    const range = params ? rigidThicknessRange(params) : null;
    if (!range) return greyboards();
    const grades = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5].filter((mm) => mm >= range.min && mm <= range.max);
    return grades.map((mm) => {
        const value = `greyboard-${String(mm).replace('.', '-')}`;
        const known = MATERIAL_COLORS[value];
        return {
            value,
            label: `${mm}mm greyboard`,
            category: 'greyboard',
            group: 'Greyboard',
            thicknessMm: mm,
            outside: known?.outside ?? '#a8a59e',
            inside: known?.inside ?? '#a8a59e',
            roughness: known?.roughness ?? 0.95,
            bumpScale: known?.bumpScale ?? 0.1,
            constructions: ['rigid'] as BoxKind[],
        };
    });
}

/** The material nearest a thickness (mm). */
export function nearestMaterial<T extends { thicknessMm?: number | null }>(items: T[], mm: number): T | undefined {
    const off = (m: T) => (m.thicknessMm ? Math.abs(m.thicknessMm - mm) : Infinity);
    return items.reduce<T | undefined>((best, m) => (!best || off(m) < off(best) ? m : best), undefined);
}

/** N-flute, the thinnest corrugated board. */
const THINNEST_FLUTE_MM = 0.8;

/** What each kind of box starts with; with more than one, the one nearest the box's thickness. */
const DEFAULT_MATERIALS: Record<BoxKind, string[]> = {
    folding: ['white'],
    tray: ['white'],
    paper: ['art-157g', 'art-200g'],
    mailer: ['corrugated-e', 'corrugated-b'],
    corrugated: ['corrugated-e', 'corrugated-b'],
    rigid: ['wrap-paper'],
};

/**
 * The material for a box just picked: the same family as the current one (kraft stays kraft) in the
 * weight or flute nearest the new box's thickness, or that kind of box's usual one when it cannot
 * be made of that family. A rigid box only wears its material as a wrap, so there it is kept as is.
 */
export function materialFor(params: BoxParams, current: Design['material']): Design['material'] {
    if (params.style === 'octagon-flip-top') return 'corrugated-e';
    if (params.style === 'divider-folds') return 'corrugated-b'; // 311030 opens on B-flute
    if (params.style === 'fefco-0429') return 'corrugated-e'; // 150020 opens on E-flute
    if (params.style === 'divider-monolithic') return 'corrugated-e'; // 310330 opens on E-flute
    if (params.options?.lockFlipTop || params.options?.bodyLotion) return 'white-350g';
    // Pacdora 128020 opens in 210 g white paperboard (Abdullah
    // screenshot 2026-12-28), not 350 g; withMaterialBoard then sets
    // the 0.27 mm caliper. Manufacture size is unchanged.
    if (params.style === 'drawer' && params.drawer128020) return 'white-210g';
    if (params.hanging102052 || params.tuckBottle110430 || params.christmas112031 || params.flipTop158230) return 'white-350g';
    if (params.options?.lockFlipTop || params.options?.bodyLotion || params.options?.cosmeticsJar) return 'white-350g';
    if (params.options?.arcOverlap || params.options?.perfumeLid) return 'corrugated-e';
    if (params.style === 'tuck-tongue-inserts') return 'corrugated-e';
    if (params.style === 'tuck-bottom-buckles') return 'white-350g';
    const kind = boxKind(params);
    const mm = sizeToMm(params.thickness, params);
    const spec = MATERIAL_COLORS[current];
    // Not a weight that is too thick or too thin for this very box (the kind's own stock always goes).
    const goes = (slug: string) => DEFAULT_MATERIALS[kind].includes(slug) || !['greyed', 'none'].includes(boxStock(params, slug) ?? 'on');
    const suits = !!spec && !isGreyboard(spec) && fits(spec, kind) && (!MULTIWALL_MATERIALS.has(current) || boxStock(params, current) === 'on');
    // A custom colour (#rrggbb) says nothing about the stock, so it suits any box.
    if (current.startsWith('#')) return current;
    // A tray or display drawn in flute starts in flute, whatever paperboard the last box was in.
    const tooThin = kind === 'tray' && spec?.group !== 'Corrugated Board' && mm >= THINNEST_FLUTE_MM;
    if (suits && !tooThin && (kind === 'rigid' || !spec.thicknessMm)) return current;
    // A box whose own board is thin starts in paperboard: flute is there for the customer to pick.
    const tooThick = spec?.group === 'Corrugated Board' && mm < THINNEST_FLUTE_MM;
    if (spec && kind !== 'rigid' && !tooThick && !tooThin) {
        const family = offered(kind, false).filter((m) => m.group === spec.group && m.thicknessMm && goes(m.value));
        const nearest = nearestMaterial(family, mm);
        if (nearest) return nearest.value;
    }
    const usual = (tooThin ? ['corrugated-e'] : DEFAULT_MATERIALS[kind])
        .map((value) => ({ value, ...MATERIAL_COLORS[value] }))
        // Not one the admin has switched off ('white' is a colour, not an item of the library).
        .filter((m) => !adminSlugs || m.value === 'white' || adminSlugs.includes(m.value));
    return (nearestMaterial(usual, mm) ?? nearestMaterial(offered(kind, false), mm))?.value ?? DEFAULT_MATERIALS[kind][0];
}

/** The box with the board its material comes in, so its sizes agree with the weight or flute on show. */
export function withMaterialBoard(params: BoxParams, material: Design['material']): BoxParams {
    // 102052/110430 generators key geometry/bleed off the stock identity
    // (white-350g vs white/kraft-custom vs flute), not thickness alone:
    // custom paper t>0.55 must not fall back to corrugated behaviour.
    if (params.tuckBottle110430 || params.hanging102052 || params.christmas112031 || params.flipTop158230) params = { ...params, measuredEditorStock: material };
    const kind = boxKind(params);
    const spec = MATERIAL_COLORS[material];
    const goes = spec && (fits(spec, kind) || boxStock(params, material) === 'on');
    // Pacdora's AB-flute is 7 mm on 156260, 8 elsewhere.
    const caliper = params.style === 'flip-top-folio' && material === 'corrugated-ab' ? 7 : spec?.thicknessMm;
    const mm = goes && kind !== 'rigid' ? catalogueCaliper(params, material, caliper) : null;
    if (mm) return { ...params, thickness: roundThickness(fromMm(clampThickness(mm, thicknessRange(params, material)), params.unit), params.unit) };
    // A custom board keeps the box's thickness, brought inside what that board allows on this box.
    if (!spec?.customizable) return params;
    // Sliding surprise 12802001: picking a custom board starts at Pacdora's
    // default for that family, not at the previous board's thickness.
    // Sleeve food 128060: custom kraft starts at 0.5 mm, custom art at 0.2 mm,
    // custom corrugated at 0.8 mm (its only flute thickness, as N-flute).
    // Inserts/dividers 310370: custom art starts at 0.2 mm (its Art 200g size);
    // custom corrugated keeps the clamped thickness inside its 0.8-3 mm range.
    const slidingCustom = params.options?.slidingSurprise
        ? { 'kraft-custom': 0.5, 'art-custom': 0.2, 'corrugated-custom': 1.5 }[material]
        : params.options?.sleeveFoodBox
            ? { 'kraft-custom': 0.5, 'art-custom': 0.2, 'corrugated-custom': 0.8 }[material]
            : params.options?.inserts310370
                ? { 'art-custom': 0.2 }[material]
                : undefined;
    // 10201801: 0.5 mm on custom white and kraft, 0.2 on art, 1.5 on corrugated (1 where the box takes no more), whatever was chosen before (30 December 2026).
    const ampoule = params.style === 'ampoule-lock-top' ? { 'white-custom': 0.5, 'kraft-custom': 0.5, 'art-custom': 0.2, 'corrugated-custom': 1.5 }[material] : undefined;
    // 184130: 0.5 mm on custom white and 1.5 on corrugated, whatever was chosen before; 1.5 too at 40.6 x 30.6 x 15.6, where its own range ends at 1 (31 December 2026).
    const rotating = params.style === 'rotating-gift' ? { 'white-custom': 0.5, 'corrugated-custom': 1.5 }[material] : undefined;
    if (rotating) return { ...params, thickness: roundThickness(fromMm(rotating, params.unit), params.unit) };
    if (ampoule) return { ...params, thickness: roundThickness(fromMm(clampThickness(ampoule, thicknessRange(params, material), material), params.unit), params.unit) };
    if (slidingCustom) return { ...params, thickness: roundThickness(fromMm(slidingCustom, params.unit), params.unit) };
    // A custom board keeps the box's thickness, brought inside what that board allows on this box.
    const now = sizeToMm(params.thickness, params);
    const fit = clampThickness(now, thicknessRange(params, material), material);
    return fit === now ? params : { ...params, thickness: roundThickness(fromMm(fit, params.unit), params.unit) };
}

/** The folding boxes on which Pacdora's change of stock at a size edit was read (28 December 2026). */
const STOCK_FOLLOWS_SIZE: readonly BoxParams['style'][] = ['cake-handle', 'tuck-end-handle', 'flip-top-folio', 'fefco-0471', 'hanging-flip-top-window', 'slide-square-gift', 'gift-sleeve-128024', 'six-grid', 'lock-end', 'ampoule-lock-top', 'flip-top-fixed', 'gusseted-polygon-tube', 'rotating-gift'];
/** The thinnest paper Pacdora takes anywhere, mm: a box that starts its custom papers there does not cut their range. */
const CUSTOM_PAPER_MIN = 0.1;

/**
 * The stock Pacdora goes on with when a size is edited (11208301, 112043, 156260, 156000, 102051 and 16302001, read on 28
 * December 2026). One rule fits every reading: a stock whose own thickness range the box cuts short does not outlast a
 * size edit, whether or not the new size would take it.
 * - Flutes and custom corrugated board change to the last flute whose whole range fits: A at 5 mm, C at 4 (BE, 4 to 5 mm,
 *   changes to it too), B at 3, F at 1.5, N at 1; on 156260 BC at 7 mm (AB, 7 to 8, changes to it) and A at 5.5.
 * - Custom papers change to 200 g art paper, except on 11208301, which takes their whole range. On 16302001 (0.5 mm at
 *   most) custom white and kraft change to custom art paper first.
 */
function stockAfterResize(params: BoxParams, material: string): string {
    // 10201801 where 400 g white is greyed: it went to custom art paper of 0.2 mm (300 x 60 to 300 x 25, 30 December 2026).
    if (params.style === 'ampoule-lock-top' && material === 'white-400g' && paperRange(params, 'white-custom')![1] < PAPER_RANGE['white-custom'][1]) return 'art-custom';
    const paper = paperRange(params, material);
    if (paper) {
        // Custom papers after a size edit were not read on the boxes that only follow with their flutes.
        if (!STOCK_FOLLOWS_SIZE.includes(params.style)) return material;
        if (paper[0] <= CUSTOM_PAPER_MIN) return material;
        return material !== 'art-custom' && paper[1] < PAPER_RANGE[material][1] ? 'art-custom' : 'art-200g';
    }
    const flute = /^corrugated-([a-z]+)$/.exec(material)?.[1];
    const cap = boxMaxThickness(params);
    // No flute at all on the smallest boxes: 350 g white (156000 at 40 x 41 x 30 and 60 x 90 x 29, 156260 at 40 x 40 x 35).
    if (flute && cap === null && (foldingBoardTop(params) !== null || flutesFollowSize(params) || sixGridTop(params) === '') && boxStock(params, 'white-350g') === 'on') return 'white-350g';
    const own = fluteRanges(params);
    // Custom board stays where the box takes all of it (204030 over 600 mm long).
    if (!flute || cap === null || (own[flute] && own[flute][1] <= cap) || (flute === 'custom' && own.aaa && cap >= own.aaa[1])) return material;
    const last = Object.keys(own).filter((f) => own[f][1] <= cap && Object.hasOwn(MATERIAL_COLORS, `corrugated-${f}`)).pop();
    return last ? `corrugated-${last}` : material;
}

/**
 * What a size edit does to the box's stock (`params` at the new size), on the boxes where Pacdora's own was read. The new
 * stock comes in its own thickness. The same object when nothing changes. 10201801 asks the numbers `typed` in its size mode: C-flute
 * stays at an Outer 180 x 150 x 50, which then shows 48 (31 December 2026). So does 204030: A-flute goes to B, not E, at an Outer 136 x 76 x 27; and 203010: B goes to E at an Inner 120 x 90 x 60.
 */
export function fitStockToSize(params: BoxParams, material: Design['material'], typed?: Pick<BoxParams, 'length' | 'width' | 'depth'>): { params: BoxParams; material: Design['material'] } {
    const follows = params.construction === 'folding' && STOCK_FOLLOWS_SIZE.includes(params.style);
    if (!follows && !flutesFollowSize(params)) return { params, material };
    const seen: BoxParams = (params.style === 'ampoule-lock-top' || isSteppedCarton(params.style)) && typed ? { ...params, ...typed, sizeMode: 'manufacture' } : params;
    const next = stockAfterResize(seen, material) as Design['material'];
    if (next === material) return { params, material };
    // The new stock's thickness goes by the same numbers: 204030's AA-flute at an Outer 304 x 152 x 130 comes at 10 mm, though its Manufacture 297 x 145 x 123 takes 9.
    const mm = catalogueCaliper(seen, next, MATERIAL_COLORS[next]?.thicknessMm) ?? thicknessRange(seen, next)?.min;
    return { params: mm ? { ...params, thickness: roundThickness(fromMm(mm, params.unit), params.unit) } : params, material: next };
}

/** The boxes whose custom corrugated board is drawn otherwise as picked than once its thickness was typed (11208301, 112043, 10201801). */
const DRAWN_AS_PICKED: readonly BoxParams['style'][] = ['cake-handle', 'tuck-end-handle', 'ampoule-lock-top'];

/**
 * 204030 and 203010: a flute that its box holds under its own thickness keeps the room of that one as picked, and goes by the thickness it
 * shows once a size, the thickness or the size mode is changed (steppedBoard; read 31 December 2026). `after` before its size is kept as shown.
 */
export function boardAsShown(before: BoxParams, after: BoxParams): BoxParams {
    if (!isSteppedCarton(after.style) || after.style !== before.style || after.typedThickness) return after;
    const other = (key: 'length' | 'width' | 'depth' | 'thickness') => Math.abs(toMm(after[key], after.unit) - toMm(before[key], before.unit)) > (key === 'thickness' ? 0.002 : 0.02);
    return after.sizeMode !== before.sizeMode || (['length', 'width', 'depth', 'thickness'] as const).some(other) ? { ...after, typedThickness: true } : after;
}

/** Remembers that a thickness was typed on a custom corrugated board, where Pacdora's drawing depends on it. */
export function afterThicknessEdit(before: BoxParams, after: BoxParams, material: Design['material']): BoxParams {
    if (isSteppedCarton(after.style)) return after; // boardAsShown
    if (!DRAWN_AS_PICKED.includes(after.style) || material !== 'corrugated-custom') return after.typedThickness ? { ...after, typedThickness: undefined } : after;
    const typed = after.style === before.style && Math.abs(toMm(after.thickness, after.unit) - toMm(before.thickness, before.unit)) > 0.002;
    return typed ? { ...after, typedThickness: true } : after;
}

/** What a kind of box may be made of (for a rigid box its wrap papers), grouped. */
export function materialGroups(kind?: BoxKind): MaterialGroup[] {
    return grouped(offered(kind, false));
}

function grouped(items: MaterialOption[]): MaterialGroup[] {
    const byGroup = new Map<string, MaterialOption[]>();
    for (const item of items) {
        const group = item.group || 'Other';
        byGroup.set(group, [...(byGroup.get(group) ?? []), item]);
    }

    const orderIndex = (name: string) => {
        const idx = GROUP_ORDER.indexOf(name);
        return idx === -1 ? GROUP_ORDER.length : idx;
    };

    return [...byGroup.entries()]
        .sort(([a], [b]) => orderIndex(a) - orderIndex(b) || a.localeCompare(b))
        .map(([group, items]) => ({
            group,
            items: [...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.label.localeCompare(b.label)),
        }));
}

/** Offered only by the boxes whose list names them. */
const THICK_FLUTES = ['corrugated-c', 'corrugated-be', 'corrugated-a'];

/**
 * The picker's list for a box. Where Pacdora's own list is known it is that one, in its order: what can be
 * used, the custom board, then greyed out what is too thick or too thin (too light a kraft comes first).
 * An admin's own materials join it by the kind of box they are ticked for.
 */
function isMeasured0409PickerSize(params: BoxParams) {
    return params.style === 'fefco-0409' &&
        ([['length', 305], ['width', 202], ['depth', 62]] as const).every(
            ([axis, mm]) => Math.abs(toMm(params[axis], params.unit) - mm) < (params.unit === 'in' ? 0.0013 : 0.000001),
        );
}

export function materialGroupsFor(params: BoxParams | null): MaterialGroup[] {
    const kind = params ? boxKind(params) : undefined;
    if (!params || kind === 'rigid' || !hasBoxStock(params)) {
        const groups = materialGroups(kind).map((g) => ({ ...g, items: g.items.filter((item) => !THICK_FLUTES.includes(item.value)) }));
        // New10-A/B rigid boxes (36012001, 36010101, 36010102,
        // 36201104, 36018003, 36101101; user rule
        // 2026-12-29, same as 156410/311030): the wrap finishes must
        // show even when the admin library omits them — with a library
        // missing wrap-paper the picker was empty and the box could not
        // be re-wrapped. The live Pacdora material list for these six
        // was not captured; this is the rigid family's finish list.
        if (kind === 'rigid' && params && [36012001, 36010101, 36010102, 36201104, 36018003, 36101101].includes(params.rigidCoreProfile ?? 0)) {
            const shown = new Set(groups.flatMap((g) => g.items.map((i) => i.value)));
            const missing = ['kraft', 'kraft-120g', 'kraft-custom', 'art-157g', 'art-200g', 'art-custom', 'leatherette', 'linen', 'wrap-paper']
                .filter((slug) => !shown.has(slug) && MATERIAL_COLORS[slug])
                .map((value) => ({ value, ...MATERIAL_COLORS[value] }));
            if (missing.length) return grouped([...groups.flatMap((g) => g.items), ...missing]);
        }
        return groups;
    }
    // Pacdora 151010: at the measured 305 × 202 × 62 mm Manufacture setting,
    // AC and AA remain listed but cannot be chosen. This changes the picker only.
    const measured0409 = isMeasured0409PickerSize(params);
    // 311050 opens on E-flute, but E is disabled in its stock selector.
    const measuredDivider = isDivider311050(params);
    const carton = measuredCartonStock(params);
    const multiwall = [...MULTIWALL_MATERIALS].map(value => ({
        value, ...MATERIAL_COLORS[value],
        ...(value === 'corrugated-ab' && (params.style === 'flip-top-folio' || params.style === 'flip-top-gift') ? { thicknessMm: 7 } : {}),
        ...(((measuredTuckStock(params) || carton) && value === 'corrugated-aa') || (carton && value === 'corrugated-bcb') ? { thicknessMm: 10 } : {}),
    }));
    // 110430 shares the tuck-auto-lock-bottom style but its Pacdora list was
    // given correctly with greyed options shown; do not strip them.
    const giftTuckStockOnly = !params.tuckBottle110430 && ['tuck-lid', 'tuck-roof-type', 'tuck-tongue-inserts', 'tuck-bottom-buckles', 'tuck-auto-lock-bottom'].includes(params.style);
    const listedStockOnly = params.style === 'house-gift' || giftTuckStockOnly;
    // 156410 live list: white/art categories are shown greyed, never
    // hidden. If the admin library does not list those grades, the
    // built-in Pacdora grades still join the picker (greyed via
    // boxStock) so the categories cannot vanish from the editor.
    // 311030 (user 2026-12-29): same for every category — Pacdora's
    // white/kraft/art grades and corrugated flutes must all show even
    // when the deployed library omits some of them. 188260 likewise:
    // every white/kraft/art grade and N/F/custom (E+ greyed) must show.
// 111100/151040 likewise (2026-12-29 lessons): kraft-120 greyed
    // on 111100 (art on), every flute greyed on 151040 — shown, never hidden,
    // even when the library lists none of those grades. 128091
    // (gift-drawer-insert, shared with 128150): same — every
    // white/kraft/art grade and corrugated flute must show even when
    // the deployed library omits some; greyed state comes from
    // boxStock. 128091's own live list beyond white was not read.
    const pacdoraListStyles = ['buckle-lock-mailer', 'divider-folds', 'square-lid-base',
        'rhombus-lid-base-111100', 'magnet-flip-top-151040', 'gift-drawer-insert'];
    const pacdoraSlugs = ['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom'];
    const pacdoraList = pacdoraListStyles.includes(params.style);
    const pacdoraBuiltins = pacdoraList
        ? pacdoraSlugs
            .filter((slug) => !offered(undefined, false).some((item) => item.value === slug))
            .map((value) => ({ value, ...BUILTIN_MATERIALS[value] }))
        : [];
    // Union with PACDORA_STOCK: a grade missing from (or switched off in)
    // the admin library must still reach this picker, greyed by boxStock
    // where the box cannot use it (112310 lost Kraft/Art this way).
    const items = [...offered(undefined, false, true), ...pacdoraBuiltins, ...multiwall].flatMap((rawItem) => {
        // A Pacdora grade the library lists under no group / another
        // group still belongs to its Pacdora category (111100 art).
        const builtin = pacdoraList && pacdoraSlugs.includes(rawItem.value)
            ? BUILTIN_MATERIALS[rawItem.value] : undefined;
        const item = builtin
            ? { ...rawItem, group: builtin.group, label: rawItem.label || builtin.label,
                customizable: rawItem.customizable ?? builtin.customizable,
                sortOrder: rawItem.sortOrder ?? builtin.sortOrder }
            : rawItem;
        const stock = boxStock(params, item.value);
        if (giftTuckStockOnly && stock !== 'on') return [];
        const state = stock ?? (fits(item, kind) ? 'on' : 'none');
        if (listedStockOnly && (!['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(item.group ?? '') || state !== 'on')) return [];
        const unavailableAtMeasured0409 = measured0409 && ['corrugated-ac', 'corrugated-aa'].includes(item.value);
        if (unavailableAtMeasured0409 || (measuredDivider && item.value === 'corrugated-e')) return [{ ...item, disabled: true }];
        // The live row's committed material-library value takes precedence;
        // use the observed 0409 defaults only when serving the built-in row.
        const fallback0409Thickness = params.style === 'fefco-0409' && !adminSlugs?.includes(item.value)
            ? item.value === 'corrugated-n' ? 1 : item.value === 'corrugated-f' ? 1.2 : undefined
            : undefined;
        // Sleeve food 128060 only: N-flute and custom corrugated are 0.8 mm
        // in the picker, not the built-in 1.0 mm / no default (its Pacdora
        // piece sizes are read at t = 0.8). Plain gift-sleeve keeps its own.
        const sleeveFoodThickness = params.options?.sleeveFoodBox && (item.value === 'corrugated-n' || item.value === 'corrugated-custom') ? 0.8 : undefined;
        const pickerThickness = sleeveFoodThickness ?? fallback0409Thickness;
        return state === 'none' ? [] : [{ ...item, ...(pickerThickness === undefined ? {} : { thicknessMm: pickerThickness }), disabled: state === 'greyed' }];
    });
    // Pacdora 102052/110430 flutes must show even if the admin library list lacks them.
    if (params.hanging102052 || params.tuckBottle110430 || params.christmas112031 || params.flipTop158230) {
        const wanted = params.hanging102052
            ? ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom']
            : ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
               'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
               'art-200g', 'art-350g', 'art-custom',
               'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom'];
        for (const value of wanted) {
            if (!items.some((i) => i.value === value) && MATERIAL_COLORS[value]) {
                items.push({ value, ...MATERIAL_COLORS[value], disabled: boxStock(params, value) !== 'on' });
            }
        }
    }
    if (params.style === 'tray-handles') {
        for (let i = items.length - 1; i >= 0; i--) {
            if (items[i].disabled && items[i].group === 'Corrugated Board') items.splice(i, 1);
        }
    }
    // Enabled grades, then enabled custom, then greyed grades and greyed
    // custom in Pacdora order (a greyed custom must not jump ahead of
    // its greyed grades: 111100 art read custom/200/350).
    const place = (item: MaterialOption) => (params.style === 'tray-handles' && item.value === 'kraft-350g' ? 1 : item.disabled ? (item.value === 'kraft-120g' ? 0 : 3) : item.customizable ? 2 : 1);
    let shown = items;
    if (params.style === 'tuck-lid-110090' || params.style === 'christmas-heart-112060') {
        // Show this template's swept calipers in the labels.
        shown = shown.map((item) => {
            const mm = catalogueCaliper(params, item.value, item.thicknessMm);
            if (!mm || item.customizable) return item;
            const base = item.label.replace(/\([0-9.]+mm\)$/, '').trim();
            return { ...item, thicknessMm: mm, label: `${base}(${mm}mm)` };
        });
    }
    return grouped(shown).map((g) => ({ ...g, items: [...g.items].sort((a, b) => place(a) - place(b)) }));
}

/** Rendering stock is distinct from the shape's construction family. Colour-only legacy
 * materials keep the family fallback; registered paperboard or kraft never has a flute core. */
export function hasCorrugatedCore(material: Design['material'], construction?: BoxParams['construction']): boolean {
    if (construction === 'rigid') return false;
    const spec = MATERIAL_COLORS[material];
    if (material === 'transparent') return false;
    if (material === 'white' || material === 'kraft' || material.startsWith('#')) return construction === 'corrugated';
    if (spec?.group) return spec.group === 'Corrugated Board';
    // An inactive library stock can still be stored in an earlier design.
    if (/^(white|kraft|art)-(\d+g|custom)$/.test(material)) return false;
    return construction === 'corrugated';
}

export function materialColor(material: Design['material'], side: 'outside' | 'inside'): string {
    const known = MATERIAL_COLORS[material];
    if (known) return known[side];
    // A custom material is stored as a CSS colour (e.g. "#ff8800").
    return material;
}

export type ResolvedFinishProps = {
    roughness: number;
    metalness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    bumpScale: number;
    foilTint: string | null;
};

/** Computes physical material properties for board + lamination + foil + spot UV. */
export function resolveFinishProps(material: Design['material'], finish?: Design['finish']): ResolvedFinishProps {
    const spec = MATERIAL_COLORS[material];
    let roughness = spec?.roughness ?? 0.78;
    let metalness = 0;
    let clearcoat = 0;
    let clearcoatRoughness = 0.4;
    const bumpScale = spec?.bumpScale ?? 0;
    let foilTint: string | null = null;

    if (finish?.lamination === 'gloss') {
        roughness = 0.22;
        clearcoat = 0.8;
        clearcoatRoughness = 0.12;
    } else if (finish?.lamination === 'soft-touch') {
        roughness = 0.96;
        clearcoat = 0.15;
        clearcoatRoughness = 0.78;
    } else if (finish?.lamination === 'matte') {
        roughness = Math.max(roughness, 0.84);
    }

    if (finish?.spotUv) {
        clearcoat = Math.max(clearcoat, 0.92);
        clearcoatRoughness = Math.min(clearcoatRoughness, 0.08);
    }

    if (finish?.foil === 'gold') {
        metalness = 0.85;
        roughness = 0.22;
        foilTint = '#d4af37';
    } else if (finish?.foil === 'silver') {
        metalness = 0.88;
        roughness = 0.2;
        foilTint = '#d8dee9';
    }

    return { roughness, metalness, clearcoat, clearcoatRoughness, bumpScale, foilTint };
}

/** The thickness a box may have in a material, in mm; `fixed` when the stock comes in one thickness only. */
export type ThicknessRange = { min: number; max: number; fixed: boolean };

/** White and kraft standing for their nearest stock: from the thinnest stock to the custom board's top. */
const COLOUR_RANGE: Record<string, readonly [number, number]> = { white: [0.2, 0.8], kraft: [0.14, 0.8] };

/**
 * Pacdora custom-thickness ranges and first-select defaults for the boxes
 * Muse made (read live 2026-12-29 at default sizes). Guarded by flag:
 * other boxes keep the generic rules below. Rigid boxes have no material
 * menu on Pacdora; their range/default is the board thickness itself.
 */
export const PACDORA_CUSTOM_THICKNESS: Record<string, { range: readonly [number, number]; defaultMm: number }> = {
    'white-custom': { range: [0.2, 0.8], defaultMm: 0.5 },
    'kraft-custom': { range: [0.2, 0.8], defaultMm: 0.5 },
    'art-custom': { range: [0.2, 0.5], defaultMm: 0.2 },
};
export const PACDORA_CUSTOM_CORRUGATED: Record<string, { range: readonly [number, number]; defaultMm: number }> = {
    christmas112031: { range: [0.8, 2], defaultMm: 1.5 },
    flipTop158230: { range: [0.8, 1.5], defaultMm: 1.5 },
    tuckBottle110430: { range: [0.8, 1.2], defaultMm: 1.2 },
    hanging102052: { range: [0.8, 4], defaultMm: 1.5 },
};
export const PACDORA_RIGID_THICKNESS: Record<string, { range: readonly [number, number]; defaultMm: number }> = {
    squarePerfume36018008: { range: [0.5, 5], defaultMm: 2 },
    snapCover362110: { range: [0.5, 3], defaultMm: 2 },
    bookLuxury360091: { range: [0.5, 4], defaultMm: 2 },
    rigidCoreProfile36101111: { range: [0.5, 3], defaultMm: 2 },
};
const pacdoraFlag = (params: BoxParams | null): string | null =>
    !params ? null
    : params.christmas112031 ? 'christmas112031'
    : params.flipTop158230 ? 'flipTop158230'
    : params.tuckBottle110430 ? 'tuckBottle110430'
    : params.hanging102052 ? 'hanging102052'
    : params.squarePerfume36018008 ? 'squarePerfume36018008'
    : params.snapCover362110 ? 'snapCover362110'
    : params.bookLuxury360091 ? 'bookLuxury360091'
    : params.rigidCoreProfile === 36101111 ? 'rigidCoreProfile36101111'
    : null;

/** Thickness (mm) Pacdora shows when a custom option is first selected on
 *  these boxes; null for every other box/material (keep current, clamped).
 *  Selection path only — never apply when loading a saved design. */
export function customThicknessDefault(params: BoxParams | null, material: string): number | null {
    const flag = pacdoraFlag(params);
    if (!flag) return null;
    if (material === 'corrugated-custom') return PACDORA_CUSTOM_CORRUGATED[flag]?.defaultMm ?? null;
    return PACDORA_CUSTOM_THICKNESS[material]?.defaultMm ?? null;
}

/**
 * How thick the board may be in a material, as Pacdora allows it (2026-12-18, the same rules on every
 * box; docs/pacdora-thickness-limits.md): a flute within its own range, cut off at the thickest board
 * the box takes; custom paperboard and art paper within theirs; custom corrugated board from N-flute up
 * to the box's thickest; a fixed weight only at its own thickness. Null when nothing is known (a rigid
 * box's wrap, a custom colour, a material an admin has added): then only the editor's general limits hold.
 */
export function thicknessRange(params: BoxParams | null, material: string): ThicknessRange | null {
    if (params?.sleevePen36201107) return { min: 0.5, max: 5, fixed: false };
    if (params?.catalogueNet && material === 'white-350g') return { min: 0.5, max: 0.5, fixed: true };
    if (params?.catalogueNet && params.catalogueNet !== 102012 && material === 'corrugated-e')
        return { min: 1.1, max: 2, fixed: false };
    if (params?.cake161012) {
        if (/^(white|kraft|art)-custom$/.test(material)) return { min: 0.1, max: 0.5, fixed: false };
        if (material === 'white-350g') return { min: 0.5, max: 0.5, fixed: true };
    }
    // 128091 (2026-12-28): white custom runs 0.2-0.5 mm, opening on
    // white 350g at 0.5. Other categories were not read live.
    if (params?.giftTrayDrawer128091 && material === 'white-custom') return { min: .2, max: .5, fixed: false };
    if (params?.style === 'flip-top-rectangle-150083') {
        // 150083: N/F + custom corrugated on (E+ greyed); thickness editable
        // inside each flute's Pacdora range, never locked to the caliper.
        const ranges: Record<string, readonly [number, number]> = {
            'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5],
            'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-custom': [.8, 1.2],
        };
        const range = ranges[material];
        if (range) return { min: range[0], max: range[1], fixed: false };
    }
    if (params?.style === 'tuck-round-lock' || params?.style === 'tuck-snap-lock') {
        // Pacdora 110080 sweep 2026-12-23: thickness is editable inside each
        // stock's range, never locked to the selection caliper. 156004
        // (sweep 2026-12-24) also enables C/BE, so its custom board runs
        // to the BE bottom, 4 mm.
        const snap = params.style === 'tuck-snap-lock';
        const ranges: Record<string, readonly [number, number]> = {
            'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5],
            'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2],
            'corrugated-b': [2.5, 3], 'corrugated-custom': [.8, boxMaxThickness(params) ?? .8],
            ...(snap ? { 'corrugated-c': [3.5, 4] as const, 'corrugated-be': [4, 4] as const } : {}),
        };
        const range = ranges[material];
        if (range) return { min: range[0], max: range[1], fixed: false };
    }
    // 157080: thickness is editable inside Pacdora's range for every enabled
    // flute/custom grade (B-flute 2.5-3 mm on the page, 2026-12-23), even when
    // the deployed material library names the stock with a caliper suffix
    // (e.g. corrugated-b-275), which otherwise fell through to a locked
    // fixed-thickness spec. Fixed paper weights keep their own caliper.
    // 151240 takes N-flute only, so the generic box-max logic below caps
    // N and corrugated custom at the single 0.8 mm point (as on 181600);
    // paper customs stay editable in PAPER_RANGE.
    if (params?.style === 'flip-top-renovate') {
        const slug = material.toLowerCase();
        if (slug.includes('custom')) {
            if (slug.includes('art')) return { min: 0.2, max: 0.5, fixed: false };
            if (slug.includes('corrugated') || slug.includes('flute')) return { min: CUSTOM_FLUTE_MIN, max: boxMaxThickness(params) ?? CUSTOM_FLUTE_MIN, fixed: false };
            return { min: 0.2, max: 0.8, fixed: false };
        }
        const flute = /(?:corrugated-|^)(n|f|e|b)(?:-flute|flute)?(?:-|$)/.exec(slug)?.[1]
            ?? /^([nfeb])-flute/.exec(slug)?.[1];
        if (flute && FLUTE_RANGE[flute]) {
            const [min, max] = FLUTE_RANGE[flute];
            return { min, max, fixed: false };
        }
    }
    // Custom corrugated stops at the largest board Pacdora takes at the size (boardRange.ts).
    if ((params?.style === 'tuck-lid-110090' || params?.style === 'christmas-heart-112060') && material === 'corrugated-custom') return { min: 0.8, max: boxMaxThickness(params) ?? 0.8, fixed: false };
    // 110090: flutes stay editable inside their Pacdora range (B-flute 2.5~3, as
    // the user screenshot shows), paper customs inside theirs; only fixed-weight
    // paper grades lock, via the generic rules below.
    // Pacdora 128020: 350 g white is fixed/locked at 0.5 mm
    // (live Basic+Details 2026-12-28; 12-24 adjustable record superseded).
    if (params?.rigidCoreProfile === 362030 || params?.rigidCoreProfile === 36101111) return { min: 0.5, max: 3, fixed: false };
    // Pacdora rigid custom thickness (2026-12-29): perfume 0.5-5, snap
    // 0.5-3, book 0.5-4, cosmetics 0.5-3 (above). Generator dimension-
    // dependent clamps at other sizes stay in the generators.
    const rigidFlag = pacdoraFlag(params);
    if (material === 'board' && rigidFlag && PACDORA_RIGID_THICKNESS[rigidFlag]) {
        const [min, max] = PACDORA_RIGID_THICKNESS[rigidFlag].range;
        return { min, max, fixed: false };
    }
    // Pacdora custom stocks on the folding boxes Muse made: paper/art
    // ranges as read, corrugated custom per box (not generic box maximum).
    if (rigidFlag && PACDORA_CUSTOM_CORRUGATED[rigidFlag]) {
        if (material === 'corrugated-custom') {
            const [min, max] = PACDORA_CUSTOM_CORRUGATED[rigidFlag].range;
            return { min, max, fixed: false };
        }
        const custom = PACDORA_CUSTOM_THICKNESS[material];
        if (custom) return { min: custom.range[0], max: custom.range[1], fixed: false };
    }
    if (params?.rigidCoreProfile === 360150 || params?.rigidCoreProfile === 360012) return { min: 0.5, max: 5, fixed: false };
    if (params && !isSteppedCarton(params.style) && measuredCartonStock(params)) {
        if (material === 'corrugated-aa') return { min: 9, max: 10, fixed: false };
        if (material === 'corrugated-bcb') return { min: 10, max: 10, fixed: true };
    }
    if (params && measuredTuckStock(params) && material.startsWith('corrugated-')) {
        const code = material.slice('corrugated-'.length);
        const max = code === 'aa' ? 10 : Object.hasOwn(tripleWall, code) ? tripleWall[code as keyof typeof tripleWall] : undefined;
        if (max) return { min: max - 1, max, fixed: false };
    }
    if (params && isDivider311050(params)) {
        if (material === 'corrugated-e') return { min: 1.5, max: 1.5, fixed: true };
        if (material === 'corrugated-f') return { min: 1, max: 1, fixed: true };
        if (material === 'corrugated-custom') return { min: CUSTOM_FLUTE_MIN, max: 1, fixed: false };
    }
    if (params?.style === 'hex-lid-base' && params.measuredPaperPreset && params.flapSizes?.standard) {
        // The 161080 editor accepts thinner custom paper and fixes F at one millimetre.
        if (material === 'corrugated-f') return { min: 1, max: 1, fixed: true };
        if (material === 'white-custom' || material === 'kraft-custom') return { min: .1, max: .8, fixed: false };
        if (material === 'art-custom') return { min: .1, max: .5, fixed: false };
    }
    if (params?.style === 'square-lid-base') {
        // 188260 live 2026-12-28: custom white/kraft 0.2-0.8, custom art
        // 0.2-0.5; corrugated N editable 0.8-1, F only 1, custom 0.8-1
        // (E and thicker greyed). Fixed grades keep their caliper.
        if (material === 'white-custom' || material === 'kraft-custom') return { min: .2, max: .8, fixed: false };
        if (material === 'art-custom') return { min: .2, max: .5, fixed: false };
        if (material === 'corrugated-n') return { min: .8, max: 1, fixed: false };
        if (material === 'corrugated-f') return { min: 1, max: 1, fixed: true };
        if (material === 'corrugated-custom') return { min: .8, max: 1, fixed: false };
    }
    if (params?.style === 'flower-lid-base') {
        // Pacdora 163020 (design-area sweep 2026-12-23): every custom stock ranges 0.1-0.5 mm
        // (white/kraft custom start .5, art custom starts .2); 0.5 is the box's thickest board,
        // so fixed grades stay editable only inside the same 0.1-0.5 window, not locked.
        // Unconditional like the picker greyed list: a saved design without the
        // fresh-preset flag must not fall back to the generic 0.2-0.8 custom range.
        if (/^(white|kraft|art)-/.test(material)) return { min: .1, max: .5, fixed: false };
    }
    // Arc holes paper bag 220041: custom white paperboard runs 0.1-0.4 mm on Pacdora
    // (read 2026-12-24; at 0.4 mm the sheet is 619.6 x 340), not the generic 0.2-0.8.
    // Custom kraft / custom art ranges for this box were not read: not checked.
    if (params?.options?.arcHolesPaperBag && material === 'white-custom') return { min: .1, max: .4, fixed: false };
    // Sleeve food 128060 only: custom kraft 0.1-0.8 mm, custom art 0.1-0.5 mm
    // (not the generic 0.2 mm floor in PAPER_RANGE).
    if (params?.options?.sleeveFoodBox && material === 'kraft-custom') return { min: .1, max: .8, fixed: false };
    if (params?.options?.sleeveFoodBox && material === 'art-custom') return { min: .1, max: .5, fixed: false };
    // Custom corrugated on this box is the 0.8 mm board only (N-flute is its
    // thickest flute), explicit here instead of via the generic box maximum.
    if (params?.options?.sleeveFoodBox && material === 'corrugated-custom') return { min: .8, max: .8, fixed: false };
    if (params?.style === 'octagon-flip-top') {
        const t = octagon158080Caliper(params, material);
        if (t !== undefined) return { min: t, max: t, fixed: true };
    }
    // Pacdora 150120: paperboard caliper is read-only, flutes editable.
    if (params?.style === 'sleeve-mailer' && isSleevePaperboard(material)) {
        const t = sleeveCaliper(material);
        if (t !== undefined) return { min: t, max: t, fixed: true };
    }
    // Sarim 2026-12-31: on these 10 Pacdora boxes a named flute's thickness
    // is editable inside its own Pacdora range (N 0.8-1, F 1-1.2, E 1.1-2,
    // B 2.5-3, C 3.5-4, BE 4-5, A 4.5-5, BB 5.5-6, BC 6-7, AB 7-8),
    // apart from Custom corrugated. The box maximum caps only the custom
    // board below; capping the named flute made the top flute fixed.
    const tenBoxes = !!params && (params.options?.buttonholeFaceCream || params.options?.partyFavor
        || params.style === 'flip-top-gift'
        || (params.style === 'mailer' && !params.options?.sweetBox && !params.options?.fefco0427)
        || params.style === 'insert-support' || params.style === 'insert-tuck'
        || params.options?.bodyLotion
        || (params.style === 'gable' && params.options?.window && (params.options.bottom ?? 'snap-lock') === 'snap-lock')
        || params.reverseTuck100010 || params.style === 'fefco-0409');
    if (tenBoxes) {
        const code = /^corrugated-([a-z]+)$/.exec(material)?.[1];
        if (code && code !== 'custom' && FLUTE_RANGE[code]) {
            const [min, max] = FLUTE_RANGE[code];
            return { min, max, fixed: min === max };
        }
    }
    if (params && material === 'corrugated-ab' && (params.style === 'flip-top-folio' || params.style === 'flip-top-gift' || measured0409Stock(params) === '151010-ab7')) {
        return { min: 7, max: 7, fixed: true };
    }
    // The rigid boxes whose top follows the size (366012, 360130, 360090 and 360151).
    const rigidRange = params ? rigidBoardRange(params) : null;
    if (rigidRange) return { ...rigidRange, fixed: false };
    if (params && boxKind(params) === 'rigid') {
        // Rigid templates swept live on Pacdora (2026-12-26) allow a custom
        // board across their measured range; the rest keep the editor limits.
        const range = rigidThicknessRange(params);
        return range ? { ...range, fixed: false } : null;
    }
    if (params && material === 'corrugated-custom' && isMeasured0409PickerSize(params)) {
        return { min: CUSTOM_FLUTE_MIN, max: 7, fixed: false };
    }
    // The measured F selectors lock to 1 mm. N and custom remain adjustable.
    if (material === 'corrugated-f' && (params?.cakeBagStock || isFrontTabLock151120(params) ||
        (params?.flapSizes?.standard && (params.style === 'buttonhole-ampoule' || params.style === 'macaron'))))
        return { min: 1, max: 1, fixed: true };
    if (params?.hanging102052 || params?.tuckBottle110430 || params?.christmas112031 || params?.flipTop158230) {
        // Pacdora ranges read 2026-12-24; 110430 E-flute corrected 2026-12-28 to
        // 1.2-1.8 (not 1.1-1.2), custom corrugated 0.8-1.2 read
        // directly 2026-12-29 (the inferred 1.8 top was wrong; E itself stays 1.2-1.8).
        // Flip 158230 / christmas 112031 flute ranges read 2026-12-29
        // (N 0.8-1, F 1-1.2, E to the box custom top 1.5 / 2). Named paper/art weights are
        // fixed (below); custom paper/art fall through to PAPER_RANGE (0.2-0.8 /
        // art 0.2-0.5). Only custom stocks and flutes may change thickness.
        const ranges: Record<string, readonly [number, number]> = params.hanging102052
            ? { 'corrugated-n': [0.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2], 'corrugated-b': [2.5, 3], 'corrugated-c': [3.5, 4], 'corrugated-be': [4, 4], 'corrugated-a': [4.5, 5], 'corrugated-custom': [0.8, 4] }
            : params.christmas112031
            ? { 'corrugated-n': [0.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2], 'corrugated-custom': [0.8, 2] }
            : params.flipTop158230
            ? { 'corrugated-n': [0.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.2, 1.5], 'corrugated-custom': [0.8, 1.5] }
            : { 'corrugated-n': [0.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.2, 1.8], 'corrugated-custom': [0.8, 1.2] };
        const r = ranges[material];
        if (r) return { min: r[0], max: r[1], fixed: r[0] === r[1] };
        if (material === 'white') return { min: 0.5, max: 0.5, fixed: true };
    }
    const boxMax = params ? boxMaxThickness(params) : null;
    const flute = /^corrugated-([a-z]+)$/.exec(material)?.[1];
    const own = params ? fluteRanges(params) : FLUTE_RANGE;
    if (flute && own[flute]) {
        const [min, top] = own[flute];
        // A flute the box does not take (shown greyed) keeps its own range.
        const max = boxMax !== null && boxMax >= min ? Math.min(top, boxMax) : top;
        return { min, max, fixed: false };
    }
    if (material === 'corrugated-custom') return { min: CUSTOM_FLUTE_MIN, max: Math.max(boxMax ?? FLUTE_RANGE.ab[1], CUSTOM_FLUTE_MIN), fixed: false };
    // Drawer 128020 and Square Cosmetics Jar 10001038: a colour /
    // custom hex picked from a stock keeps that stock in
    // measuredEditorStock (bleed key), and validateParams range-checks
    // the measured stock behind the colour on both boxes. The stepper
    // must offer that stock's range, not the colour envelope, or it
    // offers thicknesses the editor then rejects as invalid (on
    // 10001038 a white colour over E-flute offered 0.2-0.8 mm while
    // validation requires 1.1-1.5 mm, and over fixed 350 g white it
    // offered thicknesses other than the locked 0.5 mm).
    if (((params?.style === 'drawer' && params.drawer128020) || params?.options?.cosmeticsJar)
        && (COLOUR_RANGE[material] || /^#[0-9a-f]{6}$/i.test(material))) {
        const measured = params.measuredEditorStock;
        if (measured && boxStock(params, measured) === 'on') return thicknessRange(params, measured);
    }
    // The three closed-list boxes (10001038, 150011, 128020) share a
    // 0.2 mm envelope floor (120 g kraft at 0.14 mm is greyed and
    // click-rejected on all three, census 2026-12-28); their tops are
    // the thickest board each takes (1.5 / 5 / 3 mm). A colour standing
    // for its nearest stock still sits inside that envelope, so the
    // stepper must not offer what validateParams and the API refuse.
    const closedEnvelopeMax = params?.options?.cosmeticsJar ? 1.5
        : params?.style === 'mailer' && params.options?.fefco0427 ? 5
        : params?.style === 'drawer' && params.drawer128020 ? 3
        : null;
    const paper = paperRange(params, material) ?? COLOUR_RANGE[material];
    if (paper) {
        if (closedEnvelopeMax !== null && COLOUR_RANGE[material])
            return { min: Math.max(paper[0], 0.2), max: Math.min(paper[1], closedEnvelopeMax), fixed: false };
        return { min: paper[0], max: paper[1], fixed: false };
    }
    // A custom colour picked from a custom stock on a closed-list box
    // keeps no stock slug; without this the stepper fell back to the
    // editor's general 0.1-10 mm limits, far outside the envelope.
    if (closedEnvelopeMax !== null && /^#[0-9a-f]{6}$/i.test(material))
        return { min: 0.2, max: closedEnvelopeMax, fixed: false };
    const spec = MATERIAL_COLORS[material];
    if (spec?.thicknessMm && !spec.customizable && !isGreyboard(spec)) return { min: spec.thicknessMm, max: spec.thicknessMm, fixed: true };
    return null;
}

/** What each custom board opens with on Pacdora, whatever stock was picked before it (mm). */
const CUSTOM_START: Record<string, number> = { 'white-custom': 0.5, 'kraft-custom': 0.5, 'art-custom': 0.2, 'corrugated-custom': 1.5 };

/**
 * The thickness (mm) a stock starts with when the customer picks it on this box, never outside what the box takes: F-flute
 * is 1 mm, not 1.2, where it is the thickest flute, and N-flute 0.8 mm where it is the only one (Pacdora, 2026-12-29).
 */
export function pickedThickness(params: BoxParams, material: string, library?: number | null): number {
    // 184130 draws custom corrugated at 1.5 mm even where its own range then ends at 1 (withMaterialBoard).
    if (params.style === 'rotating-gift' && material === 'corrugated-custom') return CUSTOM_START[material];
    const start = catalogueCaliper(params, material, library) ?? CUSTOM_START[material] ?? toMm(params.thickness, params.unit);
    return clampThickness(start, thicknessRange(params, material), material);
}

/** A thickness (mm) brought inside a range; custom corrugated board that is too thin starts at 1.5 mm, as on Pacdora. */
export function clampThickness(mm: number, range: ThicknessRange | null, material?: string): number {
    if (!range) return mm;
    if (mm < range.min && material === 'corrugated-custom') return Math.min(Math.max(1.5, range.min), range.max);
    return Math.min(Math.max(mm, range.min), range.max);
}
