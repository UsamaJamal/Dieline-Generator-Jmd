import { measuredFlipGiftStock } from '../three/boxStock';
import { squareAmpouleGrade } from './styles/measuredPaperLayers';
import { display171002Grade, isDisplay171002PublicSize, display171002Stock, isDisplay171002Preset } from './styles/display171002Stock';
import { isInsert310016 } from './styles/insert310016';
import { octagon158080Caliper } from './styles/octagon158080Stock';
import { matchesOctagon158080 } from './styles/octagon-flip-top';
import { isSelfLock120036, selfLock120036Caliper } from './styles/selfLock120036Profile';
import { folder151011Grade, folder151011Stock, isFolder151011Preset } from './styles/folder151011Stock';
import { snapCustomCaliper } from './styles/snap102010Editor';
import { publicRscCaliper, publicRscProfile } from './styles/rsc200010';
import { publicSealStock } from './styles/sealEnd116011';
import { cartonCaliper, freshCarton, isEditorCarton, isPublicRsc, publicHscProfile } from './styles/editorCartonProfile';
import { customMailerGrade, customMailerManufacture, isMailer150010Preset, mailer150010Grade, mailer150010Manufacture, newMailer150010Params } from './styles/mailer150010Stock';
import { openTray120090Caliper } from './openTray120090Profile';
import { divider310260Caliper, divider310260Stock } from './styles/divider310260Profile';
import { isGift15001103 } from './styles/gift15001103Profile';
import { isTelescopic161015 } from './styles/telescopic161015';
import { is0409EditorE, is0409Manufacture } from './styles/fefco0409-profile';
import { isGame160160, isGame160160E } from './styles/game160160Profile';
import { isSnap153080 } from './styles/snap153080Profile';
import { isFlipInsert150170 } from './styles/flipInsert150170Profile';
import { isDivider311050 } from './styles/insertDivider311050';
import { freshInsertPreset, isEditorInsert, measuredInsert } from './styles/insertEditorPresets';
import { isTuck310190, tuck310190Caliper } from './styles/tuck310190Profile';
import { isCovered310270 } from './styles/covered310270Profile';
import { isLotion10001029, lotion10001029Caliper } from './styles/lotion10001029Profile';
import { isSupport310140 } from './styles/support310140Profile';
import { isLockLid160024 } from './styles/lockLid160024Profile';
import { giftSleeve128022Caliper, isGiftSleeve128022 } from './styles/giftSleeve128022Profile';
import { fourCorner120100Grade, isFourCorner120100 } from './styles/fourCorner120100Profile';
import { isCream10201103, newCream10201103 } from './styles/cream10201103';
import { isHangingDisplay102660 } from './styles/hanging102660Profile';
import { isTrayHandle120290 } from './styles/handle120290Profile';
import { isGable112290 } from './styles/gable112290Profile';
import { isCake11229001 } from './styles/cake11229001Profile';
import { cakeHandle11208301Caliper, isCakeHandle11208301 } from './styles/cakeHandle11208301Profile';
import { TUCK_END_HANDLE_CALIPER } from './styles/tuckEndHandle112043Profile';
import { HANGING_FLIP_TOP_WINDOW_CALIPER } from './styles/hangingFlipTopWindow102051Profile';
import { SLIDE_SQUARE_GIFT_CALIPER } from './styles/slideSquareGift16302001Profile';
import { FLIP_TOP_FOLIO_CALIPER } from './styles/flipTopFolio156260Profile';
import { FEFCO_0471_CALIPER } from './styles/fefco0471Mailer156000Profile';
import type { BoxParams } from '@/types/design';

type Preset = {
    id: number;
    style: BoxParams['style'];
    size: [number, number, number];
    material: string;
    thickness: number;
    options?: BoxParams['options'];
};

// Factory inputs in mm from docs/pacdora-catalogue-2026-12-21.csv. Only new selections use these
// measurements. Existing designs and user-entered dimensions bypass them.
const presets: Record<string, Preset> = {
    'custom-dimensions-flip-top-flip-covers': { id: 151070, style: 'flip-cover-151070', size: [302, 205.5, 52], material: 'corrugated-e', thickness: 1.5 },
    'snap-lock-bottom-box': { id: 102010, style: 'reverse-tuck', options: { bottom: 'snap-lock' }, size: [120.6, 60.6, 161.1], material: 'white-350g', thickness: .5 },
    'hexagon-box': { id: 112700, style: 'polygon', options: { sides: 6 }, size: [120.6, 120.6, 161.6], material: 'white-350g', thickness: .5 },
    'octagon-box': { id: 113010, style: 'polygon', options: { sides: 8 }, size: [120.6, 120.6, 161.6], material: 'white-350g', thickness: .5 },
    'shopping-bag': { id: 220012, style: 'shopping-bag', size: [220, 80, 280], material: 'kraft-190g', thickness: .26 },
    'tuck-top-tray': { id: 156216, style: 'hinged-lid-tray', size: [265, 267, 47], material: 'corrugated-e', thickness: 1.5 },
    'carry-handle-box': { id: 121082, style: 'carry-handle', size: [203, 150, 52], material: 'corrugated-e', thickness: 1.5 },
    'drawer-box': { id: 128030, style: 'drawer', size: [201.6, 101.6, 50.6], material: 'white-350g', thickness: .5 },
    // Pacdora 128020 default stock is 210 g white (0.27 mm), Abdullah screenshot 2026-12-28; 350 g stays selectable.
    'drawer-gift-box': { id: 128020, style: 'drawer', size: [341.6, 241.6, 61], material: 'white-210g', thickness: .27 },
    'sliding-surprise-gift-box': { id: 12802001, style: 'drawer', options: { slidingSurprise: true }, size: [240, 166, 30], material: 'white-350g', thickness: .5 },
    'reverse-tuck': { id: 100010, style: 'reverse-tuck', size: [120, 60, 160], material: 'white-350g', thickness: .5 },
    'face-cream-open-tuck-end-box': { id: 10001018, style: 'reverse-tuck', options: { bottom: 'tuck', faceCreamOpenTuck: true }, size: [65, 65, 69], material: 'white-350g', thickness: .5 },
    'auto-lock-bottom-box': { id: 105014, style: 'reverse-tuck', options: { bottom: 'auto-lock' }, size: [120.6, 60.6, 161.6], material: 'white-350g', thickness: .5 },
    'window-box': { id: 100242, style: 'reverse-tuck', options: { window: true }, size: [120.6, 120.6, 301.1], material: 'white-350g', thickness: .5 },
    'hanging-window-box': { id: 100025, style: 'reverse-tuck', options: { window: true, hangTab: true }, size: [80, 70, 110], material: 'white-350g', thickness: .5 },
    'perfume-box-with-lid': { id: 16001002, style: 'lid-base', options: { perfumeLid: true }, size: [240, 200, 60], material: 'corrugated-e', thickness: 1.5 },
    'lid-base-box': { id: 161015, style: 'lid-base', size: [100, 100, 30], material: 'white-350g', thickness: .5 },
    'popcorn-box': { id: 112910, style: 'popcorn', size: [64, 64, 106], material: 'white-350g', thickness: .5 },
    'barbie-gift-box': { id: 102630, style: 'barbie-gift', size: [120, 60, 180], material: 'white-350g', thickness: .5 },
    // Keep the local ampoule dimensions separate from the public 45 × 45 × 60 demo.
    'buttonhole-ampoule-box': { id: 10201104, style: 'buttonhole-ampoule', size: [44, 39, 60], material: 'white-350g', thickness: .5 },
    'roofing-cord-buckle-bottom-box': { id: 112047, style: 'cord-gable', size: [70, 50, 60], material: 'white-350g', thickness: .5 },
    'bakery-window-box': { id: 156221, style: 'hinged-lid-tray', options: { window: true }, size: [200, 150, 51], material: 'white-350g', thickness: .5 },
    // The local validator needs a positive depth even on flat products. Here it
    // means a placeholder on Envelope and pocket depth on the folder.
    'square-hanging-toy-box-with-window': { id: 102622, style: 'hook-window', size: [102, 102, 102], material: 'white-350g', thickness: .5 },
    envelope: { id: 245031, style: 'envelope', size: [180.2, 110.2, 20], material: 'art-custom', thickness: .2 },
    'presentation-folder': { id: 246060, style: 'folder', size: [228.6, 304.8, 102], material: 'white-300g', thickness: .42 },
    'tuck-lid': { id: 110900, style: 'tuck-lid', size: [120.6, 80.6, 161.1], material: 'white-350g', thickness: .5 },
    'tuck-roof-type': { id: 110890, style: 'tuck-roof-type', size: [120.6, 60.6, 160.6], material: 'white-350g', thickness: .5 },
    'tuck-bottom-buckles': { id: 111070, style: 'tuck-bottom-buckles', size: [200.6, 120.6, 250.3], material: 'white-350g', thickness: .5 },
    'tuck-auto-lock-bottom': { id: 111080, style: 'tuck-auto-lock-bottom', size: [200.6, 120.6, 250.3], material: 'white-350g', thickness: .5 },
    'tuck-tongue-inserts': { id: 110810, style: 'tuck-tongue-inserts', size: [302, 102, 153.5], material: 'corrugated-e', thickness: 1.5 },
    'easy-flip-top-box': { id: 152210, style: 'flip-top-easy', size: [100.6, 150.6, 101.1], material: 'white-350g', thickness: .5 },
    'lock-flip-top-152020': { id: 152020, style: 'flip-top', options: { lockFlipTop: true }, size: [151.6, 100.6, 60.6], material: 'white-350g', thickness: .5 },
    'straight-tuck': { id: 102600, style: 'straight-tuck', size: [120, 60, 160], material: 'white-350g', thickness: .5 },
    // 15001002 Sweet Box: a drifted catalogue row (size/thickness/construction)
    // still opens fresh at the Pacdora default E-flute 1.5, Manufacture
    // 315 x 202 x 80, instead of inheriting the previous board. The exact-row
    // guard in catalogueMeasurement runs first; flapSizes/flag drift stays out.
    'sweet-box': { id: 15001002, style: 'mailer', options: { sweetBox: true }, size: [315, 202, 80], material: 'corrugated-e', thickness: 1.5 },
};

export function editorCatalogueMeasurement(params: BoxParams, slug: string) {
    const preset = catalogueMeasurement(params, slug);
    if (preset && slug === 'four-corner-tray' && preset.params.style === 'four-corner-tray' && preset.params.measuredPaperPreset) {
        return { material: 'white-210g', params: { ...preset.params, length: 305, width: 202, depth: 61, thickness: 0.27 } };
    }
    if (preset && slug === 'shipping-box' && preset.params.style === 'rsc' && preset.params.measuredPaperPreset) {
        return { ...preset, params: { ...preset.params, length: 434, width: 214, depth: 278 } };
    }
    if (preset && slug === 'buttonhole-ampoule-box' && preset.params.measuredPaperPreset) {
        return { ...preset, params: { ...preset.params, length: 45, width: 45, depth: 60 } };
    }
    if (preset?.params.mailer150010Manufacture === 'all-stocks' && slug === 'mailer-box') {
        return { ...preset, params: newMailer150010Params(preset.params) };
    }
    return preset;
}

/**
 * 10001038's first local default fitted a wrong 212.5 x 163 Pacdora read
 * with a 9.5 mm tuck; the live read is 212.5 x 166 with an 11 mm tuck
 * (flaps.ts). A saved design, local draft or stale catalogue row that
 * materialised that 9.5 mm value at the exact catalogue size would keep
 * drawing 163 forever, because flapSizes overrides the corrected default.
 * Drop only that exact stale override; any other size or tuck value is a
 * customer choice and stays.
 */
export function withoutStaleCosmeticsJarTuck(params: BoxParams): BoxParams {
    if (params.style !== 'reverse-tuck' || !params.options?.cosmeticsJar || params.unit !== 'mm'
        || params.length !== 50 || params.width !== 50 || params.depth !== 45 || params.thickness !== .5
        || params.flapSizes?.tuck !== 9.5) return params;
    return { ...params, flapSizes: { ...params.flapSizes, tuck: undefined } };
}

const netPresets = [
    ['flip-top-tuck-front-mailer-151030', 151030, 'mailer', 309, 204.5, 102, 1.5],
    ['rotary-chocolate-box-150233', 150233, 'flip-top-gift', 300, 200, 50, 1.5],
    ['roof-suitcase-box-112370', 112370, 'tuck-roof-type', 302, 122, 203.5, 1.5],
    ['tuck-end-auto-bottom-snap-lock-102012', 102012, 'double-snap-lock', 120.6, 60.6, 161.1, 0.5],
] as const;

export function catalogueMeasurement(params: BoxParams, slug: string) {
    if (slug === 'sleeve-pen-box-36201107' && params.style === 'gift-sleeve' && params.construction === 'rigid'
        && params.unit === 'mm' && params.length === 184.3 && params.width === 50 && params.depth === 30 && params.thickness === 2)
        return { params: { ...params, sleevePen36201107: true as const }, material: 'wrap-paper' };
    for (const [key, catalogueNet, style, length, width, depth, thickness] of netPresets) {
        if (key === slug && params.style === style && params.unit === 'mm' && !params.flapSizes &&
            params.length === length && params.width === width && params.depth === depth && params.thickness === thickness)
            return { params: { ...params, catalogueNet }, material: catalogueNet === 102012 ? 'white-350g' : 'corrugated-e' };
    }
    if (slug === 'square-gift-cake-161012' && params.style === 'roll-lid-base' && params.unit === 'mm'
        && params.construction === 'folding' && params.length === 102 && params.width === 101
        && params.depth === 25 && params.thickness === 0.5 && !params.flapSizes)
        return { params: { ...params, cake161012: true as const }, material: 'white-350g' };
    if (slug === 'fefco-0300-full-telescope' && params.style === 'fefco-0300' && params.unit === 'mm'
        && params.length === 302 && params.width === 204 && params.depth === 61 && params.thickness === 1.5
        && params.construction === 'corrugated' && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    if (slug === 'fefco-0217-carrying-handle' && params.style === 'fefco-0217' && params.unit === 'mm'
        && params.length === 302 && params.width === 152 && params.depth === 182 && params.thickness === 1.5
        && params.construction === 'corrugated' && (params.options?.bottom ?? 'snap-lock') === 'snap-lock' && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    // 150011. Roll-end layout at its catalogue size; Pacdora design/inner/outer/flaps checked 2026-12-24 at E 1.5 and A 5, overall design size live at every enabled stock (N 590 x 572, F 590.2 x 573, E 590 x 576, B 590 x 585, C/BE 590 x 591, A 590 x 597). A material change reaches those sheets through the stock caliper alone: catalogueCaliper starts N/F/BE at 1/1.2/4 mm for this manufacture template (isManufactureTemplate), the library gives E/B/C/A their usual 1.5/3/4/5 mm, and the generator steps the sheet by caliper.
    if (slug === 'fefco-0427-roll-end-tray' && params.style === 'mailer' && params.unit === 'mm'
        && params.length === 315 && params.width === 202 && params.depth === 62 && params.thickness === 1.5
        && params.construction === 'corrugated' && params.options?.fefco0427 && !params.flapSizes)
        return { params, material: 'corrugated-e' };
    // 15001002 Sweet Box, live Pacdora: manufacture 315 x 202 x 80,
    // E-flute 1.5 mm default, design 648 x 644, bleed 5. The measured
    // preset mark lets a material change carry its stock slug through
    // drawingForMaterial, like the other measured mailers.
    if (slug === 'sweet-box' && params.style === 'mailer' && params.unit === 'mm'
        && params.length === 315 && params.width === 202 && params.depth === 80 && params.thickness === 1.5
        && params.construction === 'corrugated' && params.options?.sweetBox && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    if (slug === 'display-box' && params.thickness === 1.5 && !params.flapSizes && isDisplay171002Preset(params)) {
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    }
    if (slug === 'box-insert' && !params.flapSizes && params.thickness === 1.5
        && (params.depth === 30 || params.depth === 40) && Object.keys(params.options ?? {}).length === 1) {
        // Only new catalogue selections migrate to the minimum height allowed by 310016.
        const fresh = { ...params, depth: 40, measuredPaperPreset: true as const };
        if (isInsert310016(fresh)) return { params: fresh, material: 'corrugated-e' };
    }
    const carton = freshCarton(params, slug);
    if (carton) return carton;
    if (slug === 'mailer-box' && params.thickness === 1.5 && !params.flapSizes && isMailer150010Preset(params)) {
        return { params: { ...params, measuredPaperPreset: true as const, mailer150010Manufacture: 'all-stocks' as const }, material: 'corrugated-e' };
    }
    if (slug === 'five-panel-folder' && params.thickness === 3 && !params.flapSizes && isFolder151011Preset(params)) {
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-b' };
    }
    if (slug === 'self-lock-tray' && params.unit === 'mm') {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isSelfLock120036(marked, 'white-350g')) return { params: marked, material: 'white-350g' };
    }
    if (isEditorInsert(params)) return freshInsertPreset(params, slug);
    if (slug === 'box-with-lid' && params.unit === 'mm') {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isLockLid160024(marked, 'corrugated-e')) return { params: marked, material: 'corrugated-e' };
    }
    if (slug === 'gift-sleeve-box' && params.unit === 'mm') {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isGiftSleeve128022(marked, 'white-350g')) return { params: marked, material: 'white-350g' };
    }
    if (slug === 'four-corner-tray' && params.unit === 'mm') {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isFourCorner120100(marked, 'corrugated-e')) return { params: marked, material: 'corrugated-e' };
    }
    const preset = presets[slug];
    if (slug === 'gift-box-with-window' && params.style === slug && params.unit === 'mm'
        && params.construction === 'folding' && params.thickness === 0.5 && !params.flapSizes) {
        return { params, material: 'white-350g' };
    }
    // 128021, 116730, 161130, 128150, 103010, 160170, 114070 and 150022 open on 350 g white.
    if (((slug === 'gift-drawer-box-with-insert' && params.style === 'gift-drawer-insert') || (slug === 'book-sleeve-box' && params.style === 'book-sleeve') || (slug === 'auto-lock-box-with-rope-holes' && params.style === 'gusset-auto-lock') || (slug === 'box-with-lid-auto-lock-bottom' && params.style === 'auto-lock-lid') || (slug === 'auto-bottome-snap-lock-boxes-back-open' && params.style === 'snap-back-open') || (slug === 'boxes-with-lid-four-folds' && params.style === 'four-fold-lid-base') || (slug === 'sweet-box-with-lid' && params.style === 'sweet-lid-base') || (slug === 'gift-box-with-lid' && params.style === 'platform-lid-base') || (slug === 'tuck-end-box-variations-tear-open' && params.style === 'tear-open') || (slug === 'custom-dimensions-tuck-end-box-variations-heart-shaped' && params.style === 'heart-lock') || (slug === 'custom-dimensions-tuck-end-boxes-front-open' && params.style === 'front-open') || (slug === 'square-box' && params.style === 'square-box') || (slug === 'tuck-end-box-variations-triangle' && params.style === 'triangle-twist') || (slug === 'folding-display-box' && params.style === 'folding-display')) && params.unit === 'mm'
        && params.construction === 'folding' && params.thickness === 0.5) {
        return { params, material: 'white-350g' };
    }
    // 361010, 362010, 36018004, 360110 and 360011 open on 2 mm board under wrap paper.
    if (((slug === 'flip-top-jewelry-box' && params.style === 'rigid-jewelry') || (slug === 'jewellery-drawer-box' && params.style === 'rigid-jewelry-drawer') || (slug === 'jewelry-gift-box' && params.style === 'rigid-jewelry-gift') || (slug === 'flip-top-magnetic-gift-box-360110' && params.style === 'rigid-flip-magnetic') || (slug === 'custom-dimensions-box-with-lid-luxury-box' && params.style === 'rigid-lined-lid')) && params.unit === 'mm' && params.construction === 'rigid' && params.thickness === 2) {
        return { params, material: 'wrap-paper' };
    }
    // 120260 opens on 1 mm N flute.
    if (slug === 'custom-dimensions-tray-boxes-ribbon-holes' && params.style === 'ribbon-tray' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 1) {
        return { params, material: 'corrugated-n' };
    }
    // 360130 opens on 2 mm board under wrap paper.
    if (slug === 'flip-top-luxury-rigid-box' && params.style === 'rigid-flip-top-luxury' && params.unit === 'mm' && params.construction === 'rigid' && params.thickness === 2) {
        return { params, material: 'wrap-paper' };
    }
    // 366012 opens on 2 mm board under wrap paper.
    if (slug === 'rigid-box-with-lid' && params.style === 'rigid-box-with-lid' && params.unit === 'mm' && params.construction === 'rigid' && params.thickness === 2) {
        return { params, material: 'wrap-paper' };
    }
    // 360090 opens on 2 mm board under wrap paper.
    if (slug === 'luxury-rigid-box-360090' && params.style === 'rigid-luxury-360090' && params.unit === 'mm' && params.construction === 'rigid' && params.thickness === 2) {
        return { params, material: 'wrap-paper' };
    }
    // 360151 opens on 2 mm board under wrap paper.
    if (slug === 'luxury-rigid-box-360151' && params.style === 'rigid-luxury-360151' && params.unit === 'mm' && params.construction === 'rigid' && params.thickness === 2) {
        return { params, material: 'wrap-paper' };
    }
    // 160161 (flute only) and 151110 open on 1.5 mm E.
    if (((slug === 'box-with-lid-finger-buckles' && params.style === 'finger-lid-base') || (slug === 'fefco-0416-one-piece-folder' && params.style === 'one-piece-folder') || (slug === 'tuck-end-boxes-back-open' && params.style === 'tuck-back-open')) && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 1.5) {
        return { params, material: 'corrugated-e' };
    }
    if (slug === 'cake-box-with-window' && params.unit === 'mm' && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isCake11229001(marked, 'white-350g')) return { params: marked, material: 'white-350g' };
    }
    // 112043 opens on 350 g white board.
    if (slug === 'tuck-end-box-with-handle' && params.style === 'tuck-end-handle' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 0.5) {
        return { params, material: 'white-350g' };
    }
    // 102051 opens on 350 g white board.
    if (slug === 'hanging-flip-top-window-box' && params.style === 'hanging-flip-top-window' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 0.5) {
        return { params, material: 'white-350g' };
    }
    // 16302001 opens on 350 g white board.
    if (slug === 'slide-square-gift-box' && params.style === 'slide-square-gift' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 0.5) {
        return { params, material: 'white-350g' };
    }
    // 156260 opens on 1.5 mm E-flute.
    if (slug === 'flip-top-boxes-folio' && params.style === 'flip-top-folio' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 1.5) {
        return { params, material: 'corrugated-e' };
    }
    // 156000 opens on 1.5 mm E-flute.
    if (slug === 'fefco-0471-polygonal-mailer' && params.style === 'fefco-0471' && params.unit === 'mm' && params.construction === 'folding' && params.thickness === 1.5) {
        return { params, material: 'corrugated-e' };
    }
    if (slug === 'cake-box-with-handle' && params.unit === 'mm' && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isCakeHandle11208301(marked, 'white-350g')) return { params: marked, material: 'white-350g' };
    }
    // 112290 uses White 350 in the public editor. Do not promote saved
    // .4 mm drawings or altered catalogue variants to the measured outline.
    if (slug === 'gable-box' && params.unit === 'mm' && params.thickness === .4 && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const, thickness: .5 };
        if (isGable112290(marked, 'white-350g')) return { params: marked, material: 'white-350g' };
    }
    if (slug === 'double-snap-lock-auto-bottom-flip-top-box' && params.style === 'double-snap-lock'
        && params.unit === 'mm' && params.construction === 'folding' && !params.options && !params.flapSizes
        && params.length === 306 && params.width === 201 && params.depth === 61 && params.thickness === 1.5) {
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    }
    // 10001038. Pacdora Manufacture 50 x 50 x 45 mm on 350 g white paperboard
    // (0.5 mm): design 212.5 x 166 mm, inner 49 x 49 x 44, outer
    // 50.5 x 50.5 x 45.5, bleed 3; E-flute (1.5 mm) design 212 x 165.5 mm,
    // inner 48 x 48 x 41.5, outer 51 x 51 x 47.5, bleed 5. The generator
    // now reproduces those two sheets, but no per-stock outline was measured,
    // so this only sets the default board; it does not mark the preset measured.
    if (slug === 'square-cosmetics-jar-box' && params.style === 'reverse-tuck' && params.unit === 'mm'
        && params.construction === 'folding' && params.options?.cosmeticsJar
        && params.length === 50 && params.width === 50 && params.depth === 45 && params.thickness === .5)
        return { params: withoutStaleCosmeticsJarTuck(params), material: 'white-350g' };
    if (slug === 'body-lotion-box' && params.style === 'reverse-tuck' && params.unit === 'mm'
        && params.construction === 'folding' && params.options?.bodyLotion && params.options.bottom === 'tuck'
        && params.length === 60 && params.width === 45 && params.depth === 120 && params.thickness === .5)
        return {
            // The catalogue's fixed 3 mm margin belongs to the default paper.
            // Release it on a new selection so each grade supplies its own bleed.
            params: { ...params, measuredPaperPreset: true as const,
                flapSizes: params.flapSizes?.bleed === 3 ? { ...params.flapSizes, bleed: undefined } : params.flapSizes },
            material: 'white-350g',
        };
    if (slug === 'buttonhole-face-cream-box') {
        const cream = newCream10201103(params);
        if (cream) return { params: cream, material: 'white-350g' };
    }
    // The 310370 reference opens at 0.5 mm. Replace the old E-flute
    // factory default only on a fresh catalogue selection.
    if (slug === 'custom-dimensions-inserts-dividers-310370' && params.style === 'inserts-dividers'
        && params.options?.inserts310370 && Object.keys(params.options).length === 1
        && params.unit === 'mm' && params.construction === 'folding' && !params.flapSizes
        && params.length === 200.6 && params.width === 200.6 && params.depth === 40.6
        && (params.thickness === 1.5 || params.thickness === 0.5)) {
        return { params: { ...params, thickness: 0.5 }, material: 'white-350g' };
    }
    if (slug === 'inserts-dividers' && params.style === 'inserts-dividers' && params.unit === 'mm'
        && params.construction === 'folding' && params.length === 52 && params.width === 52 && params.depth === 150
        && params.thickness === 1.5 && !params.options && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    if (slug === 'custom-dimensions-inserts-dividers-one-piece' && params.unit === 'mm' && params.thickness === 1.5) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isDivider311050(marked)) return { params: marked, material: 'corrugated-e' };
    }
    if (slug === 'custom-dimensions-flip-top-boxes-rectangular-inserts' && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isFlipInsert150170(marked, 'corrugated-e')) return { params: marked, material: 'corrugated-e' };
    }
    if (slug === 'board-game-box-with-lid' && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (isGame160160E(marked, 'corrugated-e')) return { params: marked, material: 'corrugated-e' };
    }
    if (slug === 'fefco-0409-gift' && !params.flapSizes) {
        const marked = { ...params, measuredPaperPreset: true as const };
        if (is0409EditorE(marked, 'corrugated-e')) return { params: marked, material: 'corrugated-e' };
    }
    // 15001103. Keep the stock and size mode tied to the measured factory input.
    if (slug === 'flip-top-gift-box' && params.style === 'flip-top-gift' && params.unit === 'mm'
        && params.construction === 'folding' && params.length === 304 && params.width === 304 && params.depth === 101
        && params.thickness === 1.5 && !params.options && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    // 15001001. Unmarked square mailers keep the original Illustrator geometry.
    if (slug === 'open-square-mailer-box' && params.style === 'square-mailer' && params.unit === 'mm'
        && params.construction === 'folding' && params.length === 150 && params.width === 150 && params.depth === 50
        && params.thickness === 1.5 && !params.options && !params.flapSizes)
        return { params: { ...params, measuredPaperPreset: true as const }, material: 'corrugated-e' };
    // 112030. A new selection starts on the live 350 g board. Preserve the
    // original .4 mm seed in saved projects, including any custom flaps.
    if (slug === 'party-favor-box' && params.style === 'reverse-tuck' && params.unit === 'mm'
        && params.construction === 'folding' && params.options?.partyFavor && params.options.bottom === 'snap-lock'
        && params.length === 160 && params.width === 160 && params.depth === 160
        && (params.thickness === .4 || params.thickness === .5)
        && params.flapSizes?.glue === 25 && params.flapSizes.bleed === 3 && Object.keys(params.flapSizes).length === 2
        && !Object.entries(params.options).some(([key, value]) => !['bottom', 'partyFavor'].includes(key) && value)) {
        return { params: { ...params, thickness: .5, measuredPaperPreset: true as const, flapSizes: { standard: true, glue: 25 } }, material: 'white-350g' };
    }
    // 109020. Only the original catalogue pair of settings gets the
    // measured stock defaults. Existing designs keep their stored bleed.
    if (slug === 'arc-overlap-lids-box' && params.style === 'reverse-tuck' && params.unit === 'mm'
        && params.construction === 'folding' && params.options?.arcOverlap
        && params.length === 163.5 && params.width === 62 && params.depth === 208 && params.thickness === 1.5
        && params.flapSizes?.glue === 5 && params.flapSizes.bleed === 5
        && Object.keys(params.flapSizes).length === 2
        && !Object.entries(params.options).some(([key, value]) => key !== 'arcOverlap' && value)) {
        return { params: { ...params, measuredPaperPreset: true as const, flapSizes: { standard: true } }, material: 'corrugated-e' };
    }
    // 158080. Enable measured stock changes on fresh catalogue selections.
    // The previous coming-soon catalogue row labelled it as folding board.
    if (slug === 'octagon-flip-top' && params.style === slug && params.unit === 'mm'
        && params.length === 250 && params.width === 250 && params.depth === 50 && params.thickness === 1.5
        && (params.construction === 'folding' || params.construction === 'corrugated') && !params.options && !params.flapSizes) {
        return { params: { ...params, measuredPaperPreset: true as const, construction: 'corrugated' as const }, material: 'corrugated-e' };
    }
    if (!params.flapSizes && !params.options && params.unit === 'mm' && params.thickness === .5 && params.construction === 'folding') {
        if (slug === 'hanging-display-box') {
            const marked = { ...params, measuredPaperPreset: true as const };
            if (isHangingDisplay102660(marked)) return { params: marked, material: 'white-350g' };
        }
        if (slug === 'tray-boxes-handle' && params.style === 'tray-handles'
            && params.length === 91 && params.width === 61 && params.depth === 41) {
            return { params: { ...params, length: 90.6, width: 60.6, depth: 40.6, measuredPaperPreset: true as const }, material: 'white-350g' };
        }
        if (slug === 'house-gift-box' && params.style === 'house-gift'
            && params.length === 140 && params.width === 125 && params.depth === 105)
            return { params: { ...params, measuredPaperPreset: true as const, flapSizes: { standard: true } }, material: 'white-350g' };
        // 161080 has two inputs. In the local regular-hexagon model width repeats the side.
        if (slug === 'custom-dimensions-boxes-with-lid' && params.style === 'hex-lid-base'
            && params.length === 61.6 && params.width === 61.6 && params.depth === 45.6)
            return { params: { ...params, measuredPaperPreset: true as const, flapSizes: { standard: true } }, material: 'white-350g' };
        if (slug === 'cake-paper-bag' && params.style === 'cake-bag' && params.length === 160 && params.width === 100.6 && params.depth === 100.6)
            return { params: { ...params, cakeBagStock: 'white-350g' }, material: 'white-350g' };
        if (slug === 'hanging-fish-shaped-box' && params.style === 'fish-hang' && params.length === 80.6 && params.width === 20.6 && params.depth === 180.6)
            return { params: { ...params, fishHangStock: 'white-350g' }, material: 'white-350g' };
    }
    // The public poses for these products use different wall dimensions.
    // Keep the catalogue sizes and activate only the corresponding material at render time.
    if (slug === 'custom-dimensions-tuck-end-hexagon' && params.style === 'hexagon-tuck-variation' && params.unit === 'mm'
        && params.length === 61 && params.width === 160 && params.depth === 61 && params.thickness === .35
        && params.construction === 'folding' && !params.options && !params.flapSizes) {
        return { params: { ...params, white350Pose: false, flapSizes: { standard: true } }, material: 'white-250g' };
    }
    if (slug === 'gift-tuck-end-box' && params.style === 'straight-tuck' && params.unit === 'mm'
        && params.length === 120 && params.width === 60 && params.depth === 160 && params.thickness === .4
        && params.construction === 'folding' && !params.options && params.flapSizes?.standard
        && params.flapSizes.glue === 15.5 && params.flapSizes.tuck === 14.5 && Object.keys(params.flapSizes).length === 3) {
        // Fresh 102610 selections use the live Manufacture size. Keep the old
        // demo flag separate so previously saved manual settings still work.
        return { params: { ...params, length: 120.6, width: 60.6, depth: 161.6, thickness: .5,
            measuredPaperPreset: true as const, giftTuck102610: false, flapSizes: { standard: true } }, material: 'white-350g' };
    }
    // 5a6a935 introduced the first 362080 preset in Manufacture mm as a
    // double-door option on a book. Route only its unchanged product seed to
    // the measured seven-piece style, which stores inside dimensions.
    if (slug === 'double-door-luxury-box' && params.style === 'rigid-book'
        && params.construction === 'rigid' && params.unit === 'mm' && !params.flapSizes
        && params.options?.doubleDoor === true && Object.keys(params.options).length === 1
        && params.length === 123 && params.width === 103 && params.depth === 41.5 && params.thickness === 1.5
        // MoreBoxStylesSeeder creates the alias before the migration that supplies rigid settings.
        && (params.rigid === undefined || (params.rigid?.boardThickness === 1.5 && params.rigid.turnIn === 18 && Object.keys(params.rigid).length === 2))) {
        const measured: BoxParams = { ...params, style: 'rigid-double-door-open', length: 120, width: 100, depth: 40,
            rigid: { boardThickness: 1.5, turnIn: 15, lidClearance: 1.4 }, rigidCoreProfile: 362080, doubleDoorAlias: true };
        delete measured.options;
        return { params: measured, material: 'wrap-paper' };
    }
    if (!params.flapSizes && !params.options && params.unit === 'mm' && params.construction === 'rigid'
        && params.rigid && params.rigid.boardThickness === params.thickness) {
        const r = params.rigid;
        if (params.style === 'rigid-lid-base' && params.thickness === 2 && r.turnIn === 15 && !r.reference
            && ((slug === 'rigid-lid-base' && params.length === 200 && params.width === 150 && params.depth === 60 && r.lidDepth === 30 && r.lidClearance === 1.5)
                || (slug === 'luxury-box-with-lid' && params.length === 180 && params.width === 100 && params.depth === 40 && r.lidDepth === undefined && r.lidClearance === 1.4))) {
            const rigid = slug === 'rigid-lid-base' ? { ...r, turnIn: 20, lidClearance: 1.4 } : r;
            return { params: { ...params, rigid, rigidCoreProfile: 366010 as const }, material: 'wrap-paper' };
        }
        // Check the original rigid seed before switching to the measured profile.
        // Keep their own dimensions and tooling when exporting the sheet set.
        if ((slug === params.style || slug === 'flip-top-magnetic-gift-box') && params.thickness === 2 && !r.reference
            && ((slug === 'rigid-shoulder' && params.length === 180 && params.width === 130 && params.depth === 75
                && r.turnIn === 18 && r.lidDepth === 35 && r.lidClearance === 1.5 && r.shoulderHeight === 20 && Object.keys(r).length === 5)
            || (slug === 'rigid-drawer' && params.length === 180 && params.width === 120 && params.depth === 45
                && r.turnIn === 16 && r.lidClearance === 1.5 && r.ribbonPull === true && Object.keys(r).length === 4)
            || ((slug === 'rigid-magnetic' || slug === 'flip-top-magnetic-gift-box') && params.length === 220 && params.width === 160 && params.depth === 70
                && r.turnIn === 18 && r.magnet === true && Object.keys(r).length === 3)
            // Flip Top Magnetic opens at the Pacdora 361011 default Manufacture
            // 184 x 104 x 42.15 mm, stored as inside 180 x 100 x 40.15 at 2 mm board.
            || (slug === 'flip-top-magnetic-gift-box' && params.length === 180 && params.width === 100 && params.depth === 40.15
                && r.turnIn === 18 && r.magnet === true && Object.keys(r).length === 3)
            || (slug === 'rigid-book' && params.length === 210 && params.width === 150 && params.depth === 55
                && r.turnIn === 18 && Object.keys(r).length === 2))) {
            if (slug === 'rigid-shoulder') {
                const rigid = { ...r, turnIn: 20, lidDepth: 30, shoulderHeight: 10 };
                return { params: { ...params, rigid, rigidCoreProfile: 360180 as const }, material: 'wrap-paper' };
            }
            if (slug === 'rigid-magnetic' || slug === 'flip-top-magnetic-gift-box') {
                return { params: { ...params, rigid: { ...r, turnIn: 30 }, rigidCoreProfile: 361011 as const, rigidLocalPreview: true as const }, material: 'wrap-paper' };
            }
            if (slug === 'rigid-drawer') {
                return { params: { ...params, rigidCoreProfile: 362011 as const, rigidLocalPreview: true as const }, material: 'wrap-paper' };
            }
            // New book presets adopt 360101's separate back strip. The original
            // six-piece construction remains available on saved designs.
            return { params: { ...params, rigidCoreProfile: 360101 as const, rigidLocalPreview: true as const }, material: 'wrap-paper' };
        }
        if (slug === 'square-double-opening-perfume-box' && params.style === 'rigid-lid-base'
            && params.length === 230 && params.width === 220 && params.depth === 60 && params.thickness === 2
            && r.turnIn === 20 && r.lidClearance === 1.9 && r.reference === 'square-double-opening-perfume') {
            return { params: { ...params, rigidCoreProfile: 36001004 as const }, material: 'wrap-paper' };
        }
        if (params.length === 120 && params.width === 100 && params.depth === 40 && params.thickness === 1.5
            && r.turnIn === 15 && r.lidClearance === 1.4) {
            if (slug === 'double-door-open-luxury-box' && params.style === 'rigid-double-door-open')
                return { params: { ...params, rigidCoreProfile: 362080 as const }, material: 'wrap-paper' };
            if (slug === 'double-door-rigid-gift-box' && params.style === 'rigid-double-door')
                return { params: { ...params, rigidCoreProfile: 362081 as const }, material: 'wrap-paper' };
        }
    }
    if (params.construction === 'folding' && params.unit === 'mm' && !params.options && !params.flapSizes) {
        if (slug === 'cube-folding-box' && params.style === 'cube'
            && params.length === 100.6 && params.width === 100.6 && params.depth === 91.6 && params.thickness === .5)
            return { params: { ...params, flapSizes: { standard: true } }, material: 'white-350g' };
        if (slug === 'macaron-box' && params.style === 'macaron'
            && params.length === 60 && params.width === 60 && params.depth === 180 && params.thickness === .5)
            return { params: { ...params, flapSizes: { standard: true } }, material: 'white-350g' };
        if (slug === 'flip-top-box' && params.style === 'flip-top'
            && params.length === 380 && params.width === 290 && params.depth === 57 && params.thickness === .5)
            return { params: { ...params, frontTab151120: true as const }, material: 'white-350g' };
        if (slug === 'seal-end' && params.style === 'seal-end'
            && params.length === 120 && params.width === 80 && params.depth === 150 && params.thickness === .4)
            return { params: { ...params, sealEndStock: 'white-custom' }, material: 'white-custom' };
        if (slug === 'tuck-top-display-box' && params.style === 'tuck-top-display'
            && params.length === 103 && params.width === 107 && params.depth === 73 && params.thickness === .5)
            return { params: { ...params, flapSizes: { standard: true } }, material: 'white-350g' };
        if (slug === 'burger-box' && params.style === 'burger'
            && params.length === 115 && params.width === 115 && params.depth === 85 && params.thickness === .4)
            return { params: { ...params, flapSizes: { standard: true } }, material: 'white-custom' };
    }
    if (slug === 'pillow-box' && params.style === 'pillow' && params.construction === 'folding' && params.unit === 'mm'
        && !params.options && !params.flapSizes && !params.pillowDetails && params.length === 160 && params.width === 100 && params.depth === 40 && params.thickness === .35) {
        return { params: { ...params, pillow187000: true as const }, material: 'white-250g' };
    }
    if (slug === 'sleeve' && params.style === 'sleeve' && params.construction === 'folding' && params.unit === 'mm'
        && !params.options && !params.flapSizes && params.length === 55 && params.width === 20 && params.depth === 105 && params.thickness === .35) {
        return { params: { ...params, sleeve240012: true as const }, material: 'white-250g' };
    }
    if (slug === 'square-drawer-gift-box' && params.style === 'rigid-drawer' && params.construction === 'rigid'
        && params.unit === 'mm' && params.length === 210 && params.width === 210 && params.depth === 60
        && params.thickness === 2 && params.rigid?.boardThickness === 2 && params.rigid.turnIn === 16
        && params.rigid.lidClearance === 1.5 && params.rigid.ribbonPull === true && !params.flapSizes && !params.options) {
        return { params: { ...params, flapSizes: { standard: true } }, material: 'wrap-paper' };
    }
    if (slug === 'magnetic-gift-box' && params.style === 'rigid-magnetic-gift' && params.construction === 'rigid'
        && params.unit === 'mm'
        && params.rigid?.boardThickness === 2 && params.thickness === 2 && !params.flapSizes && !params.options) {
        const original = params.length === 298 && params.width === 211 && params.depth === 74;
        const seeded = params.length === 184 && params.width === 104 && params.depth === 42.15
            && params.rigid.turnIn === 30 && params.rigid.lidClearance === 1.5 && params.rigid.magnet === true
            && Object.keys(params.rigid).length === 4;
        // Fresh 36101102 opens at the measured 302 × 215 × 76 mm Manufacture size.
        if (original || seeded) return {
            params: { ...params, length: 302, width: 215, depth: 74, rigidCoreProfile: 36101102 as const }, material: 'wrap-paper',
        };
    }
    if (!preset || preset.style !== params.style || params.unit !== 'mm' || params.construction === 'rigid') return;
    if (Object.values(params.flapSizes ?? {}).some(v => v !== undefined) || params.bagDetails) return;
    const options = params.options ?? {};
    const expected = preset.id === 100242 && options.doubleTray
        ? { ...preset.options, doubleTray: true } : preset.options ?? {};
    if (Object.entries(options).some(([k, v]) => v && v !== expected[k as keyof typeof expected])
        || Object.entries(expected).some(([k,v]) => v !== options[k as keyof typeof options])) return;
    const [length, width, depth] = preset.size;
    const next: BoxParams = { ...params, length, width, depth, thickness: preset.thickness };
    if ([220012, 102622, 245031, 246060, 151070, 100025, 112047, 112910, 102630, 10201104, 156221, 161015, 156216, 121082, 110900, 110890, 111070, 111080, 110810, 152020, 152210].includes(preset.id)) next.flapSizes = { standard: true };
    if ([156216, 156221, 245031, 246060, 102630, 10201104, 112910, 112047, 100025, 100242, 152210, 152020].includes(preset.id)) next.measuredPaperPreset = true;
    if (preset.id === 16001002) {
        if (params.construction !== 'folding' || params.length !== length || params.width !== width || params.depth !== depth || params.thickness !== preset.thickness) return;
        next.measuredPaperPreset = true;
        next.flapSizes = { standard: true };
    }
    if (preset.id === 15001002) {
        next.measuredPaperPreset = true;
        next.construction = 'corrugated';
    }
    if (preset.id === 128030) next.drawer128030 = true;
    if (preset.id === 128020) next.drawer128020 = true;
    if (preset.id === 121082 && params.construction === 'folding' && params.length === length && params.width === width
        && params.depth === depth && params.thickness === preset.thickness) next.measuredPaperPreset = true;
    if (preset.id === 151070) next.flipCoverSequence151070 = true;
    if (preset.id === 100010) next.reverseTuck100010 = true;
    if (preset.id === 102010) {
        next.snapLock102010 = true;
        next.measuredPaperPreset = true;
    }
    if (preset.id === 102600) next.straightTuck102600 = true;
    if (preset.id === 112700 || preset.id === 113010) next.measuredPaperPreset = true;
    if (preset.id === 112700 || preset.id === 105014) next.white350Pose = true;
    if (preset.id === 105014) {
        next.autoLock105014 = true;
        next.measuredPaperPreset = true;
    }
    if (preset.id === 100242) next.options = { ...options, doubleTray: true };
    return { params: next, material: preset.material };
}

export function isManufactureTemplate(params: BoxParams, material?: string) {
    if (params.style === 'inserts-dividers' && params.options?.inserts310370) return true;
    if (params.style === 'gift-box-with-window' || params.style === 'book-sleeve' || params.style === 'gusset-auto-lock' || params.style === 'auto-lock-lid' || params.style === 'finger-lid-base' || params.style === 'one-piece-folder' || params.style === 'gift-drawer-insert' || params.style === 'tuck-back-open' || params.style === 'snap-back-open' || params.style === 'four-fold-lid-base' || params.style === 'sweet-lid-base' || params.style === 'platform-lid-base' || params.style === 'ribbon-tray' || params.style === 'heart-lock' || params.style === 'front-open' || params.style === 'tear-open' || params.style === 'square-box' || params.style === 'triangle-twist' || params.style === 'folding-display' || params.style === 'tuck-end-handle' || params.style === 'hanging-flip-top-window' || params.style === 'rigid-jewelry' || params.style === 'rigid-jewelry-drawer' || params.style === 'rigid-jewelry-gift' || params.style === 'rigid-flip-magnetic' || params.style === 'rigid-lined-lid') return true;
    if (params.style === 'rigid-flip-top-luxury' || params.style === 'rigid-box-with-lid' || params.style === 'rigid-luxury-360090' || params.style === 'rigid-luxury-360151') return true;
    // 15001002 Sweet Box is entered in manufacture dimensions at any
    // size, like the generator and flap specs treat it; the measured
    // preset flag only marks the catalogue default for material changes.
    if (params.style === 'mailer' && params.options?.sweetBox) return true;
    // 150011 FEFCO 0427 likewise (315 x 202 x 62 manufacture at E-flute).
    if (params.style === 'mailer' && params.options?.fefco0427) return true;
    if (params.style === 'fefco-0300' && params.measuredPaperPreset && params.unit === 'mm'
        && params.length === 302 && params.width === 204 && params.depth === 61) return true;
    if (params.style === 'fefco-0217' && params.measuredPaperPreset && params.unit === 'mm') return true;
    if (customMailerManufacture(params, material) || mailer150010Manufacture(params, material)) return true;
    if (display171002Stock(params, material)) return true;
    if (isInsert310016(params)) return true;
    if (publicRscProfile(params, material) || isEditorCarton(params, material)) return true;
    if (isFlipInsert150170(params, material)) return true;
    if (isGame160160(params, material)) return true;
    if (isSelfLock120036(params, material)) return true;
    if (divider310260Stock(params, material)) return true;
    if (is0409Manufacture(params, material)) return true;
    if (material === 'corrugated-e' && params.thickness === 1.5 && params.unit === 'mm'
        && !Object.keys(params.options ?? {}).length && !Object.keys(params.flapSizes ?? {}).length) {
        if (params.style === 'rsc' && params.construction === 'corrugated' && params.length === 300
            && params.width === 200 && params.depth === 150) return true;
        if (params.style === 'inserts-dividers' && params.construction === 'folding' && params.length === 52
            && params.width === 52 && params.depth === 150) return true;
    }
    if (measuredInsert(params, material) || isTuck310190(params, material)
        || isCovered310270(params, material) || isSupport310140(params, material)) return true;
    if (isLockLid160024(params, material)) return true;
    if (isGiftSleeve128022(params, material)) return true;
    if (isFourCorner120100(params, material)) return true;
    if (folder151011Stock(params, material)) return true;
    if (isGable112290(params, material)) return true;
    if (isCake11229001(params, material)) return true;
    if (params.style === 'cake-handle') return true;
    if (params.style === 'slide-square-gift') return true;
    if (params.style === 'flip-top-folio') return true;
    if (params.style === 'fefco-0471') return true;
    if (isGift15001103(params, material)) return true;
    if (isSnap153080(params, material)) return true;
    if (params.style === 'square-mailer' && params.measuredPaperPreset) return true;
    if (isTrayHandle120290(params)) return true;
    if (isHangingDisplay102660(params)) return true;
    if (isCream10201103(params)) return true;
    if (isDivider311050(params)) return true;
    if (params.style === 'house-gift' && params.measuredPaperPreset && params.flapSizes?.standard) return true;
    if (params.style === 'hex-lid-base' && params.measuredPaperPreset && params.flapSizes?.standard) return true;
    if (params.style === 'octagon-flip-top') {
        return matchesOctagon158080(material ? { ...params, measuredEditorStock: material } : params);
    }
    if (params.rigidCoreProfile === 360101 || params.rigidCoreProfile === 360180 || params.rigidCoreProfile === 361011 || params.rigidCoreProfile === 362011) return true;
    if (params.style === 'rigid-drawer' && params.flapSizes?.standard) return true;
    if (params.rigidCoreProfile === 36001004 || params.rigidCoreProfile === 36101102 || params.rigidCoreProfile === 366010) return true;
    if (params.frontTab151120 || params.sealEndStock || params.cakeBagStock || params.fishHangStock || params.pillow187000 || params.sleeve240012) return true;
    if (params.flapSizes?.standard && ['burger', 'cube', 'macaron', 'tuck-top-display', 'hexagon-tuck-variation', 'hook-window', 'popcorn', 'buttonhole-ampoule', 'barbie-gift', 'cord-gable', 'tuck-lid', 'tuck-roof-type', 'tuck-bottom-buckles', 'tuck-auto-lock-bottom', 'tuck-tongue-inserts'].includes(params.style)) return true;
    if (params.style === 'reverse-tuck') {
        // 10001038 is sized by Pacdora Manufacture dimensions (50 x 50 x 45).
        if (params.options?.cosmeticsJar) return true;
        if (params.options?.bodyLotion && isLotion10001029(params, material)) return true;
        if (params.options?.partyFavor && params.measuredPaperPreset && params.flapSizes?.standard) return true;
        if (params.reverseTuck100010 && !Object.values(params.options ?? {}).some(Boolean)) return true;
        const o = params.options ?? {};
        if (o.window && (o.doubleTray || o.hangTab)) return true;
        return !!o.arcOverlap || ((o.bottom === 'snap-lock' || o.bottom === 'auto-lock')
            && !Object.entries(o).some(([k, v]) => k !== 'bottom' && v));
    }
    if (params.style === 'lid-base') return !!params.options?.perfumeLid || telescopicEditorMode(params, material) === 'manufacture';
    if (params.style === 'envelope' || params.style === 'folder') return !!params.flapSizes?.standard;
    if (params.style === 'flip-top-easy' && params.flapSizes?.standard) return true;
    if (params.style === 'flip-top' && params.options?.lockFlipTop) return true;
    if (params.style === 'straight-tuck') return !Object.values(params.options ?? {}).some(Boolean);
    if (params.style === 'hinged-lid-tray') return !params.options?.window || !!params.flapSizes?.standard;
    return ['flip-cover-151070','shopping-bag','polygon','carry-handle','drawer'].includes(params.style);
}

// The deployed library still assigns 0.8 / 0.9 / 4.5 mm to N / F / BE.
// Correct a new selection only. Leave existing custom calipers and the
// admin's material library intact. See docs/pacdora-thickness-limits.md.
export function catalogueCaliper(p: BoxParams, slug: string, library?: number | null) {
    // 110430/102052 custom white/kraft: keep user's thickness (clamped by
    // picker/withMaterialBoard), never reset to 0.5 on stock selection.
    if ((p.tuckBottle110430 || p.hanging102052 || p.christmas112031 || p.flipTop158230) && (slug === 'white-custom' || slug === 'kraft-custom')) return null;
    // Pacdora named-flute calipers on the folding boxes Muse made, at any
    // L/W/H: the admin library's F-flute thickness (0.9 deployed) must not
    // reach these generators — overall size is thickness-exact (flip
    // 120x111x144 F t1.2 = 579.8x481.75; t0.9/0.5 gives 580.1/581).
    // E starts at 1.2 only on tuck 110430 (range 1.2-1.8); 1.5 elsewhere.
    if (p.tuckBottle110430 || p.hanging102052 || p.christmas112031 || p.flipTop158230) {
        const flute: Record<string, number> = {
            'corrugated-n': 1, 'corrugated-f': 1.2,
            'corrugated-e': p.tuckBottle110430 ? 1.2 : 1.5,
            'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5,
            'white-350g': 0.5,
        };
        if (slug in flute) return flute[slug];
    }
    if (p.style === 'gift-box-with-window') {
        const defaults: Record<string, number> = {
            'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5,
            'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4,
        };
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 116730, 161130, 160161, 151110, 128150, 103090, 103010 and 114070: the thickness each flute opens with, read 2026-12-23.
    if (p.style === 'gusset-auto-lock' || p.style === 'auto-lock-lid' || p.style === 'finger-lid-base' || p.style === 'one-piece-folder' || p.style === 'gift-drawer-insert' || p.style === 'tuck-back-open' || (p.style === 'snap-back-open' || p.style === 'triangle-twist')) {
        const defaults: Record<string, number> = { 'corrugated-n': 1, 'corrugated-f': 1.2 };
        if (p.style === 'finger-lid-base') Object.assign(defaults, { 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5, 'corrugated-custom': 1.5 });
        if (p.style === 'one-piece-folder' || p.style === 'gift-drawer-insert' || p.style === 'tuck-back-open' || (p.style === 'snap-back-open' || p.style === 'triangle-twist')) Object.assign(defaults, { 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-custom': 1.5 });
        if (p.style === 'tuck-back-open') Object.assign(defaults, { 'corrugated-c': 4, 'corrugated-be': 4 });
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 120260, read 2026-12-29.
    if (p.style === 'ribbon-tray') {
        const defaults: Record<string, number> = { 'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-custom': 1.5 };
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 163030, read 2026-12-28.
    if (p.style === 'platform-lid-base') {
        const defaults: Record<string, number> = { 'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-custom': 1.5 };
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 114090, read 2026-12-28 and 2026-12-29: F goes 1 to 1 mm and custom board 0.8 to 1.
    if (p.style === 'tear-open') {
        const defaults: Record<string, number> = { 'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1 };
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 150022, read 2026-12-24, 10001001, read 2026-12-28, and 110081, read 2026-12-29 (their BE and A flutes taken over from 150022).
    if (p.style === 'folding-display' || p.style === 'square-box' || p.style === 'heart-lock' || p.style === 'front-open') {
        const defaults: Record<string, number> = { 'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5, 'corrugated-custom': 1.5 };
        if (Object.hasOwn(defaults, slug)) return defaults[slug];
    }
    // 128020 resets custom thickness on selection, including when
    // the old caliper is within the new material's range.
    if (p.style === 'drawer' && p.drawer128020) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return 0.5;
        if (slug === 'art-custom') return 0.2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    // 189020 starts a new custom corrugated selection at 1.5 mm even from paper.
    if (p.style === 'fish-hang' && p.fishHangStock && slug === 'corrugated-custom') return 1.5;
    // 15001002 Sweet Box: a new custom selection starts where Pacdora's
    // custom selectors start on the other measured boxes (white/kraft
    // custom 0.5 mm, art custom 0.2 mm, corrugated custom 1.5 mm), not
    // clamped from the previous board to the custom range maximum
    // (0.8 / 0.5 mm from the E-flute default). Not separately read on
    // 15001002; the ranges themselves are the recorded ones.
    if (p.style === 'mailer' && p.options?.sweetBox) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.style === 'five-panel-folder') {
        const row = folder151011Grade(p, slug);
        if (row) return row.t;
    }
    const seal = publicSealStock(p, slug);
    if (seal) return seal.t;
    const snap = snapCustomCaliper(p, slug);
    if (snap !== undefined) return snap;
    const ampoule = squareAmpouleGrade(p, slug);
    if (ampoule) return ampoule.t;
    const display = display171002Grade(p, slug);
    if (display) return display.t;
    if (isInsert310016(p)) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be') return 4;
        if (slug === 'corrugated-custom') return 1.5;
    }
    // 160010 recorded selections: custom white and custom kraft both start
    // at 0.5 mm (design 865.9 x 329.4), custom art at 0.2 mm (864.1 x 327.3).
    if (p.style === 'fefco-0300' && p.measuredPaperPreset && p.unit === 'mm'
        && p.length === 302 && p.width === 204 && p.depth === 61 && (slug === 'white-custom' || slug === 'kraft-custom')) return .5;
    if (p.style === 'fefco-0300' && p.measuredPaperPreset && p.unit === 'mm'
        && p.length === 302 && p.width === 204 && p.depth === 61 && slug === 'art-custom') return .2;
    // 112310 recorded selections: custom stocks start at these calipers, so
    // the measured reference drawing applies instead of a clamped fallback.
    if (p.style === 'fefco-0217' && p.measuredPaperPreset && p.unit === 'mm' && !p.flapSizes) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    const carton = publicRscCaliper(p, slug) ?? cartonCaliper(p, slug);
    if (carton !== undefined) return carton;
    if (p.style === 'mailer') {
        const row = customMailerGrade(p, slug) ?? mailer150010Grade(p, slug);
        if (row) return row.t;
    }
    if (p.style === 'four-corner-tray') {
        const grade = fourCorner120100Grade(p, slug);
        if (grade) return grade.t;
    }
    if (p.style === 'gift-sleeve') {
        const t = giftSleeve128022Caliper(p, slug);
        if (t !== undefined) return t;
    }
    // Sliding surprise 12802001 only: a new custom selection starts at
    // Pacdora's default for that family (custom kraft 0.5 mm, custom art
    // 0.2 mm, custom corrugated 1.5 mm), as in withMaterialBoard; without
    // this the picker only clamped the previous board into the range.
    // Custom white is greyed on this box, so it has no default here.
    if (p.options?.slidingSurprise) {
        if (slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    // Sleeve food 128060 only: N-flute and custom corrugated start at
    // 0.8 mm (not 1.0 / the generic custom default), custom kraft at
    // 0.5 mm and custom art at 0.2 mm, whatever board was on before.
    // Flag-only: plain gift-sleeve (128022) keeps its own calipers below.
    if (p.options?.sleeveFoodBox) {
        if (slug === 'corrugated-n' || slug === 'corrugated-custom') return .8;
        if (slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
    }
    // Face Cream Open tuck end box (Pacdora 10001018): a new custom selection starts
    // at Pacdora's default for that family (custom kraft 0.5 mm, custom art 0.2 mm,
    // custom corrugated 1.5 mm), not at whatever thickness the previous stock left.
    if (p.options?.faceCreamOpenTuck) {
        if (slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.options?.bodyLotion) {
        const thickness = lotion10001029Caliper(p, slug);
        if (thickness !== undefined) return thickness;
    }
    if (p.style === 'self-lock-tray') {
        const caliper = selfLock120036Caliper(p, slug);
        if (caliper !== undefined) return caliper;
    }
    if (p.style === 'tray') {
        const caliper = openTray120090Caliper(p, slug);
        if (caliper !== undefined) return caliper;
    }
    if (p.style === 'inserts-dividers') {
        const caliper = divider310260Caliper(p, slug);
        if (caliper !== undefined) return caliper;
    }
    if (p.style === 'insert-tuck' && /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) {
        const t = tuck310190Caliper(p, slug);
        if (t !== undefined) return t;
    }
    if (p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding' && !p.flapSizes && !p.options
        && ((p.style === 'insert-support' && p.length === 200.6 && p.width === 100.6 && p.depth === 50.3)
            || (p.style === 'insert-tuck' && p.length === 302 && p.width === 202 && p.depth === 52)
            || (p.style === 'insert-covered' && p.length === 302 && p.width === 202 && p.depth === 62))) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be') return 4;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding' && !p.flapSizes && !p.options
        && ((p.style === 'double-snap-lock' && p.length === 306 && p.width === 201 && p.depth === 61)
            || (p.style === 'lock-lid-base' && p.length === 302 && p.width === 302 && p.depth === 251)
            || (p.style === 'roll-lid-base' && p.length === 361 && p.width === 261 && p.depth === 52))) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be') return 4;
        if (slug === 'corrugated-custom') return 1.5;
    }
    // 15001103, 150170 and 15001001 share these picker defaults only on
    // fresh Manufacture presets. Keep manual sizes and saved calipers intact.
    if (p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding' && !p.flapSizes
        && ((p.style === 'flip-top-gift' && p.length === 304 && p.width === 304 && p.depth === 101)
            || (p.style === 'flip-top-insert' && p.length === 313 && p.width === 202 && p.depth === 62)
            || (p.style === 'square-mailer' && p.length === 150 && p.width === 150 && p.depth === 50))) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be' && p.style !== 'square-mailer') return 4;
    }
    if (measuredFlipGiftStock(p)) {
        if (slug === 'corrugated-bb') return 6;
        if (slug === 'corrugated-bc' || slug === 'corrugated-ab') return 7;
    }
    // Native 151010 drawings and live defaults at the catalogue Manufacture settings.
    if (p.style === 'fefco-0409' && p.measuredPaperPreset && p.unit === 'mm'
        && p.construction === 'corrugated' && p.length === 305 && p.width === 202 && p.depth === 62
        && !Object.keys(p.flapSizes ?? {}).length) {
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be') return 4;
        if (slug === 'corrugated-custom') return 1.5;
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
    }
    // Start new custom stock selections at the measured 102610 values,
    // even when the previous stock was a different flute or paper.
    if (p.style === 'straight-tuck' && p.giftTuck102610 !== undefined && p.measuredPaperPreset) {
        if (slug === 'corrugated-custom') return 1.5;
        if (['white-custom', 'kraft-custom', 'art-custom'].includes(slug)) return .5;
    }
    if (isTrayHandle120290(p) || (p.style === 'house-gift' && p.measuredPaperPreset)) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.measuredPaperPreset && p.flapSizes?.standard && p.unit === 'mm' && p.construction === 'folding'
        && ((p.style === 'carry-handle' && p.length === 203 && p.width === 150 && p.depth === 52)
            || (p.style === 'hinged-lid-tray' && p.options?.window && p.length === 200 && p.width === 150 && p.depth === 51))) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.style === 'hinged-lid-tray' && p.measuredPaperPreset && p.flapSizes?.standard && !p.options?.window
        && p.unit === 'mm' && p.construction === 'folding' && p.length === 265 && p.width === 267 && p.depth === 47) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if (p.measuredPaperPreset && p.construction === 'folding' && p.unit === 'mm' && !p.flapSizes
        && ((p.style === 'cake-gable' && p.length === 220 && p.width === 110 && p.depth === 120 && !p.options)
            || (p.style === 'gable' && p.options?.window && p.options.bottom === 'snap-lock'
                && p.length === 300 && p.width === 150 && p.depth === 180))) {
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
        if (slug === 'art-custom') return .2;
        if (slug === 'corrugated-n') return 1;
        if (slug === 'corrugated-f') return 1.2;
        if (slug === 'corrugated-be') return 4;
        if (slug === 'corrugated-custom') return 1.5;
    }
    if ((isCream10201103(p) || isHangingDisplay102660(p)) && ['white-custom', 'kraft-custom', 'art-custom'].includes(slug)) return .5;
    if (isDivider311050(p)) {
        if (slug === 'white-custom' || slug === 'kraft-custom' || slug === 'art-custom') return .5;
        if (slug === 'corrugated-e') return 1.5;
        if (slug === 'corrugated-n' || slug === 'corrugated-f' || slug === 'corrugated-custom') return 1;
    }
    // 161080 caps F at 1 mm and starts the custom selectors at their measured defaults.
    if (p.style === 'hex-lid-base' && p.measuredPaperPreset && p.flapSizes?.standard) {
        if (slug === 'corrugated-f' || slug === 'corrugated-custom') return 1;
        if (slug === 'white-custom' || slug === 'kraft-custom') return .5;
    }
    // 109020 and 112030 start custom paper at 0.5 mm.
    if (p.style === 'reverse-tuck' && (p.options?.arcOverlap || p.options?.partyFavor) && p.measuredPaperPreset
        && ['white-custom', 'kraft-custom', 'art-custom'].includes(slug)) return .5;
    // The custom white selector in 16001002 starts at 0.5 mm even from E-flute.
    if (p.style === 'lid-base' && p.options?.perfumeLid && p.measuredPaperPreset && slug === 'white-custom') return .5;
    if (p.style === 'octagon-flip-top') return octagon158080Caliper(p, slug);
    // 11208301 reads 1 mm for N, F and custom flute, and starts custom paper at its measured default.
    if (p.style === 'cake-handle') return cakeHandle11208301Caliper(p, slug) ?? library;
    // 112043 reads 1 mm for N, F and custom flute; its custom papers open at 0.5, 0.5 and 0.2 mm.
    if (p.style === 'tuck-end-handle' && Object.hasOwn(TUCK_END_HANDLE_CALIPER, slug)) return TUCK_END_HANDLE_CALIPER[slug];
    if (p.style === 'hanging-flip-top-window' && Object.hasOwn(HANGING_FLIP_TOP_WINDOW_CALIPER, slug)) return HANGING_FLIP_TOP_WINDOW_CALIPER[slug];
    // 16302001's custom papers open at 0.5, 0.5 and 0.2 mm.
    if (p.style === 'slide-square-gift' && Object.hasOwn(SLIDE_SQUARE_GIFT_CALIPER, slug)) return SLIDE_SQUARE_GIFT_CALIPER[slug];
    // 156260: the thickness each flute and each custom board opens with, read 2026-12-23.
    if (p.style === 'flip-top-folio' && Object.hasOwn(FLIP_TOP_FOLIO_CALIPER, slug)) return FLIP_TOP_FOLIO_CALIPER[slug];
    // 156000: the thickness each flute and each custom board opens with, read 2026-12-23.
    if (p.style === 'fefco-0471' && Object.hasOwn(FEFCO_0471_CALIPER, slug)) return FEFCO_0471_CALIPER[slug];
    const stock = slug === 'corrugated-n' ? 1 : slug === 'corrugated-f' ? 1.2 : slug === 'corrugated-be' ? 4 : undefined;
    if (stock === undefined) return library;
    if ((p.style === 'tuck-top-display' || p.style === 'burger') && p.flapSizes?.standard && slug === 'corrugated-n') return .8;
    // 10263003 offers N from 0.8 to 1 mm and locks F at 1 mm. Both start at 1 mm.
    if (p.style === 'macaron' && p.flapSizes?.standard && (slug === 'corrugated-n' || slug === 'corrugated-f')) return 1;
    // The 112730 selector locks N to 0.8 mm at this Manufacture preset.
    if (p.style === 'hexagon-tuck-variation' && p.flapSizes?.standard && p.white350Pose !== undefined && slug === 'corrugated-n') return .8;
    // 151120 starts both flutes at 1 mm, with distinct corner reliefs.
    if (p.frontTab151120 && p.style === 'flip-top' && (slug === 'corrugated-n' || slug === 'corrugated-f')) return 1;
    // 116011 starts both N and F at 1 mm, with a 4 mm return over the ridge.
    if (p.sealEndStock && p.style === 'seal-end' && (slug === 'corrugated-n' || slug === 'corrugated-f')) return 1;
    if (p.cakeBagStock && (slug === 'corrugated-n' || slug === 'corrugated-f')) return 1;
    // 246060 and 10201104 cap F at 1 mm. Both N and F start at that caliper.
    if ((p.style === 'folder' || p.style === 'buttonhole-ampoule') && p.flapSizes?.standard && (slug === 'corrugated-n' || slug === 'corrugated-f')) return 1;
    if (p.style === 'reverse-tuck' && !isManufactureTemplate(p)) {
        const o = p.options ?? {};
        const known = Object.entries(o).every(([k, v]) => !v || ['window', 'hangTab', 'doubleTray'].includes(k)
            || (k === 'bottom' && (v === 'auto-lock' || v === 'tuck')));
        return known ? stock : library;
    }
    if (isManufactureTemplate(p) || ['mailer', 'tray', 'flip-top-gift', 'hex-lid-base', 'popcorn', 'cord-gable', 'flip-top-easy', 'hinged-lid-tray'].includes(p.style)
        || p.options?.perfumeLid || p.options?.lockFlipTop) return stock;
    return library;
}

// Switching away from Kraft 250 restores Manufacture on supported stocks.
// Keep a saved choice intact for the next visit to that stock.
export function telescopicEditorMode(params: BoxParams, stock?: string) {
    if (isTelescopic161015(params, stock)) return params.telescopicSizeMode ?? 'manufacture';
    if (isTelescopic161015(params, stock, 'manufacture')) return 'manufacture';
    return undefined;
}

/** Boxes whose bleed goes by paper or corrugated board (see boardKind.ts). */
const BLEEDS_BY_STOCK = new Set<BoxParams['style']>([
    'tear-open', 'front-open', 'triangle-twist', 'gusset-auto-lock', 'auto-lock-lid', 'gift-drawer-insert',
    'snap-back-open', 'folding-display', 'square-box', 'platform-lid-base', 'heart-lock',
]);

/** Supply stock identifiers only for rendering. Saved designs keep their own dimensions. */
export function drawingForMaterial(params: BoxParams, stock: string): BoxParams {
    if (BLEEDS_BY_STOCK.has(params.style)) return /^(white|kraft|art)/.test(stock) ? { ...params, paperBoard: true } : params;
    if (params.style === 'gift-box-with-window') return { ...params, measuredEditorStock: stock };
    // 102052/110430: stock identity drives bleed/geometry (custom white/kraft
    // thickness moves overall; t>0.55 custom paper is not corrugated).
    if (params.tuckBottle110430 || params.hanging102052 || params.christmas112031 || params.flipTop158230) return { ...params, measuredEditorStock: stock };
    if (params.style === 'fefco-0300' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'fefco-0217' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (publicHscProfile(params, stock)) return { ...params, measuredEditorStock: stock };
    if (isPublicRsc(params, stock)) {
        return { ...params, measuredEditorStock: stock, options: { rscReference: 'pacdora-200010-b3-manufacture-v1' } };
    }
    if (isInsert310016(params) || (params.measuredPaperPreset && (isDisplay171002Preset(params) || isDisplay171002PublicSize(params)))) {
        return { ...params, measuredEditorStock: stock };
    }
    if (params.measuredPaperPreset && (params.style === 'rsc' || params.style === 'full-overlap' || params.style === 'half-slotted')) {
        return { ...params, measuredEditorStock: stock, ...(params.style === 'half-slotted' ? { halfSlotted201010: stock === 'corrugated-b' } : {}) };
    }
    if (params.style === 'double-snap-lock' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'flip-top-insert' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'roll-lid-base' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'fefco-0409' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.measuredPaperPreset && (params.style === 'tray' || params.style === 'self-lock-tray' || params.style === 'inserts-dividers' || isEditorInsert(params))) return { ...params, measuredEditorStock: stock };
    if (params.measuredPaperPreset && (params.style === 'lock-lid-base' || params.style === 'gift-sleeve' || params.style === 'four-corner-tray'))
        return { ...params, measuredEditorStock: stock };
    if (params.measuredPaperPreset && params.style === 'reverse-tuck' && params.options?.bodyLotion)
        return { ...params, measuredEditorStock: stock };
    if (params.style === 'hinged-lid-tray' && !params.options?.window && params.flapSizes?.standard) {
        return { ...params, pizzaStock: stock };
    }
    if (params.measuredPaperPreset && params.style === 'hinged-lid-tray' && params.options?.window)
        return { ...params, measuredEditorStock: stock };
    if (params.style === 'gable' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'cake-gable' && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (params.style === 'cake-handle') return { ...params, measuredEditorStock: stock };
    if (params.style === 'tuck-end-handle') return { ...params, measuredEditorStock: stock };
    if (params.style === 'hanging-flip-top-window') return { ...params, measuredEditorStock: stock };
    if (params.style === 'flip-top-folio') return { ...params, measuredEditorStock: stock };
    if (params.style === 'fefco-0471') return { ...params, measuredEditorStock: stock };
    // 15001002 Sweet Box: the stock slug decides paper vs corrugated at
    // 0.8 mm (white/kraft custom maximum = custom corrugated minimum),
    // so carry it from the sweetBox option itself, like manufacture
    // labelling, not only while the catalogue preset flag is set. A
    // resized or reloaded sweet box without the flag otherwise drew
    // 0.8 mm custom paperboard on the N-flute profile (645 mm wide).
    if (params.style === 'mailer' && params.options?.sweetBox) return { ...params, measuredEditorStock: stock };
    if ((params.style === 'square-mailer' || params.style === 'mailer' || params.style === 'five-panel-folder') && params.measuredPaperPreset) return { ...params, measuredEditorStock: stock };
    if (isTrayHandle120290(params)) return { ...params, measuredEditorStock: stock };
    if (isHangingDisplay102660(params)) return { ...params, measuredEditorStock: stock };
    if (params.style === 'straight-tuck' && params.giftTuck102610 !== undefined && params.measuredPaperPreset)
        return { ...params, measuredEditorStock: stock, giftTuck102610: stock === 'white-350g' };
    if (isCream10201103(params)) return { ...params, measuredEditorStock: stock };
    if (isDivider311050(params)) return { ...params, measuredEditorStock: stock };
    if (params.style === 'polygon' && params.measuredPaperPreset) return {
        ...params, measuredEditorStock: stock,
        ...(params.options?.sides === 6 && { white350Pose: stock === 'white-350g' }),
    };
    if (params.snapLock102010 && params.measuredPaperPreset && params.style === 'reverse-tuck' && params.options?.bottom === 'snap-lock') return { ...params, measuredEditorStock: stock };
    if (params.autoLock105014 && params.measuredPaperPreset && params.style === 'reverse-tuck')
        return { ...params, measuredEditorStock: stock, white350Pose: stock === 'white-350g' };
    if (params.style === 'octagon-flip-top') return { ...params, measuredEditorStock: stock };
    if (params.flapSizes?.standard && params.style === 'hexagon-tuck-variation' && params.white350Pose !== undefined)
        return { ...params, measuredEditorStock: stock, white350Pose: stock === 'white-350g' };
    if (params.frontTab151120 && params.style === 'flip-top') return { ...params, measuredEditorStock: stock };
    if (params.pillow187000 && params.style === 'pillow') return { ...params, measuredEditorStock: stock };
    if (params.sleeve240012 && params.style === 'sleeve') return { ...params, measuredEditorStock: stock };
    if (params.drawer128030 && params.style === 'drawer') return { ...params, measuredEditorStock: stock };
    // 128020 bleed is 3 mm on paperboard, 5 mm on corrugated: pass the stock.
    // A colour / custom hex is not a stock: keep the measured slug it was
    // picked from, or a 0.8 mm corrugated drawer recoloured in the picker
    // draws the 3 mm paper bleed (the classes overlap at 0.8 mm).
    if (params.drawer128020 && params.style === 'drawer') {
        return stock === 'white' || stock === 'kraft' || /^#[0-9a-f]{6}$/i.test(stock)
            ? params
            : { ...params, measuredEditorStock: stock };
    }
    if (params.style === 'carry-handle' && !params.options?.window && params.flapSizes?.standard) {
        return { ...params, carryStock: stock };
    }
    if (params.flapSizes?.standard && (params.measuredPaperPreset || ['cube', 'macaron', 'tuck-top-display', 'burger', 'shopping-bag', 'flip-cover-151070', 'hook-window', 'tuck-tongue-inserts', 'tuck-lid', 'tuck-roof-type', 'tuck-bottom-buckles'].includes(params.style))) {
        return { ...params, measuredEditorStock: stock };
    }
    if (params.sealEndStock !== undefined && params.style === 'seal-end') return { ...params, sealEndStock: stock };
    if (params.cakeBagStock !== undefined) return { ...params, cakeBagStock: stock };
    if (params.fishHangStock !== undefined) return { ...params, fishHangStock: stock };
    if (params.white350Pose !== undefined) return { ...params, white350Pose: stock === 'white-350g' };
    if (params.halfSlotted201010 !== undefined) return { ...params, halfSlotted201010: stock === 'corrugated-b' };
    if (params.giftTuck102610 !== undefined) return { ...params, giftTuck102610: stock === 'white-350g' };
    if (params.reverseTuck100010) return { ...params, reverseTuckStock: stock };
    if (params.style === 'flip-top-gift') {
        if (params.measuredPaperPreset) return {
            ...params, measuredEditorStock: stock,
            ...(stock === 'white-300g' && { flipTopGiftWhite300Profile: true }),
            ...(stock === 'white-350g' && { flipTopGiftWhite350Profile: true }),
        };
        if (stock === 'white-300g') return { ...params, flipTopGiftWhite300Profile: true };
        if (stock === 'white-350g') return { ...params, flipTopGiftWhite350Profile: true };
    }
    if (params.style === 'lid-base' && !params.options?.perfumeLid) {
        const mode = telescopicEditorMode(params, stock);
        if (mode) return { ...params, telescopicStock: stock, telescopicSizeMode: mode };
    }
    return params;
}
