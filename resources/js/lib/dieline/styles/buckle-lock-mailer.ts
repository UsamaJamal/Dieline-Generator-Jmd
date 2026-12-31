import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { polygonToPath, polygonsToPath, round, segmentToPath, type Segment } from '../geometry';
import { offsetOutline } from '../outlineOffset';
import { SAFE_MM } from '../result';
import { askedBoard } from '../drawnBoard';
import { buckleLockSheet } from './buckleLock156410';
import { dims, hinge } from './parts';

/**
 * Pacdora 156410 "Flip top boxes interlocking buckles" (buckle-lock mailer), 150 x 132 x 82 mm Manufacture on E-flute
 * 1.5 mm by default.
 *
 * Side walls on the base's long edges, each with a spine and a stepped buckle wing that folds over the top; front and
 * back walls with hook-notched corner flaps; a lid on the back wall with rounded side flaps and a lock tab for the slot
 * in the front wall's top strip, beyond which an inner panel folds down inside the front wall.
 *
 * The sheet is Pacdora's at every size and board: see buckleLock156410.ts for the rules and where they were read. The
 * flap sizes are ours (Pacdora has no Details for this box): left alone they are Pacdora's own.
 */
export function generateBuckleLockMailer(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const sheet = buckleLockSheet(L, W, D, t, f, askedBoard(params));
    const { faces, fold, over } = sheet;

    const stage = (id: string): [number, number] => {
        if (id.includes('corner')) return [0.05, 0.25];
        if (['left', 'right', 'front', 'back'].includes(id)) return [0.2, 0.45];
        if (id.startsWith('front-')) return [0.45, 0.62];
        if (id.includes('spine') || id.includes('wing')) return [0.55, 0.75];
        if (id === 'lid') return [0.7, 0.9];
        return [0.85, 1];
    };
    const panel = (id: string, name: string, polygon: Pt[], parentId?: string, at?: Segment, angle = 90): Panel => ({
        id, name, polygon, side: 'outside', foldAngle: parentId ? angle : 0,
        ...(parentId && at ? { parentId, hinge: hinge(at.a, at.b), foldStage: stage(id) } : {}),
    });
    const right = (polygon: Pt[]) => polygon.map(over).reverse();
    const across = (s: Segment): Segment => ({ a: over(s.b), b: over(s.a) });

    const panels: Panel[] = [
        panel('base', 'Base', faces.base),
        panel('left', 'Left wall', faces.side, 'base', fold.side),
        panel('right', 'Right wall', right(faces.side), 'base', across(fold.side)),
        panel('left-spine', 'Left buckle spine', faces.spine, 'left', fold.spine),
        panel('right-spine', 'Right buckle spine', right(faces.spine), 'right', across(fold.spine)),
        // Buckle wings fold over the top and interlock under the lid.
        panel('left-wing', 'Left buckle wing', faces.wing, 'left-spine', fold.wing, 0),
        panel('right-wing', 'Right buckle wing', right(faces.wing), 'right-spine', across(fold.wing), 0),
        panel('front', 'Front wall', faces.front, 'base', fold.front),
        panel('back', 'Back wall', faces.back, 'base', fold.back),
        panel('front-left-corner', 'Front corner flap left', faces.frontFlap, 'front', fold.frontFlap),
        panel('front-right-corner', 'Front corner flap right', right(faces.frontFlap), 'front', across(fold.frontFlap)),
        panel('back-left-corner', 'Back corner flap left', faces.backFlap, 'back', fold.backFlap),
        panel('back-right-corner', 'Back corner flap right', right(faces.backFlap), 'back', across(fold.backFlap)),
        { ...panel('front-spine', 'Front top strip', faces.strip, 'front', fold.strip, 180), holes: [sheet.slot] },
        panel('front-inner', 'Front inner panel', faces.inner, 'front-spine', fold.inner, 0),
        panel('front-tab', 'Front inner tab', faces.end, 'front-inner', { a: faces.end[0], b: faces.end[1] }, 0),
        { ...panel('lid', 'Lid', faces.lid, 'back', fold.lid), slits: sheet.cuts },
        panel('lid-left', 'Lid side flap left', faces.lidFlap, 'lid', fold.lidFlap),
        panel('lid-right', 'Lid side flap right', right(faces.lidFlap), 'lid', across(fold.lidFlap)),
        panel('lock-tab', 'Lock tab', faces.tab, 'lid', fold.tab),
    ];
    return {
        panels, foldPlane: 'center', bleed: f.bleed, dxfBleed: f.bleed > 0,
        cutPath: [polygonToPath(sheet.outline), polygonToPath(sheet.slot), ...sheet.cuts.map(segmentToPath)].join(' '),
        creasePaths: sheet.creases.map(segmentToPath),
        bleedPath: f.bleed > 0 ? polygonsToPath(offsetOutline(sheet.outline, f.bleed)) : '',
        safePath: polygonsToPath(panels.flatMap((p) => offsetOutline(p.polygon, -SAFE_MM))),
        overallSize: { width: round(sheet.width), height: round(sheet.height) },
    };
}
