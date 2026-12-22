import type { BoxParams, Panel, Pt } from '@/types/design';
import { polygonToPath, pt, segmentToPath, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import editor from '../reference/hex-112730-editor.json';

type Layer = (typeof editor)[keyof typeof editor];

// 112730 has only two editable dimensions. The local generator passes
// the displayed width (the carton height) into the depth argument.
export function hex112730Editor(p: BoxParams, panels: Panel[]) {
    const grade = p.measuredEditorStock;
    if (!p.flapSizes?.standard || !grade || !Object.hasOwn(editor, grade) || p.unit !== 'mm'
        || p.length !== 61 || p.depth !== 160 || p.width !== 160 || p.construction === 'rigid'
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k,v]) => !['standard','bleed'].includes(k) && v !== undefined)) return;
    const row = editor[grade as keyof typeof editor];
    if (Math.abs(row.t - p.thickness) > 1e-7) return;

    const cuts = svgPathToPolylines(row.cut, { precise: true });
    const scores = row.scores.map(([x,y,u,v]) => ({a:pt(x,y), b:pt(u,v)}));
    const outline = cuts[0].pts;
    // All measured grades have the same arrangement of the outer cut.
    // Split the sampled outline at its actual line/arc endpoints, keeping
    // both sides of every relief aligned when its radius changes.
    const commands = row.cut.split(' Z')[0].split(/ (?=[AL])/);
    let cursor = 0;
    const corners = commands.map(cmd => {
        const [x,y] = cmd.split(' ').at(-1)!.replace(/^[ML]/, '').split(',').map(Number);
        while (cursor < outline.length && Math.hypot(outline[cursor].x-x,outline[cursor].y-y) > 1e-6) cursor++;
        if (cursor >= outline.length) throw new Error('Missing hexagon seam endpoint');
        return cursor;
    });
    const run = (start: number, end: number) => outline.slice(corners[start],corners[end]+1);
    const corner = (i: number) => outline[corners[i]];
    const face = (id: string, polygon: Pt[], score?: number) => {
        const panel = panels.find(v => v.id === id)!;
        panel.polygon = signedArea(panel.polygon)*signedArea(polygon) < 0 ? [...polygon].reverse() : polygon;
        if (score !== undefined) {
            const {a,b} = scores[score], old = panel.hinge!;
            const same = (old.b.x-old.a.x)*(b.x-a.x)+(old.b.y-old.a.y)*(b.y-a.y) > 0;
            panel.hinge = same ? {a,b} : {a:b,b:a};
        }
        return panel;
    };
    // Wall 0 is the root. The other five form two chains on either side.
    face('glue', run(55,58), 0);
    face('wall-3', [...run(0,1),...run(6,7),...run(48,49),...run(54,55)], 1);
    face('wall-4', [corner(7),corner(12),corner(43),corner(48)], 2);
    face('wall-5', [corner(12),scores[13].a,scores[14].b,corner(43)], 3);
    const root = face('wall-0', [scores[6].b,scores[6].a,scores[7].b,scores[7].a]);
    root.creases = [12,15,16,19].map(i => scores[i]);
    face('wall-1', [scores[17].b,corner(23),corner(32),scores[18].a], 4);
    face('wall-2', [corner(23),corner(27),corner(28),corner(32)], 5);
    face('top-end-panel', run(1,6), 8);
    face('bottom-end-panel', run(49,54), 9);
    face('top-dust-4', run(7,12), 10);
    face('bottom-dust-4', run(43,48), 11);
    face('top-dust-5', [...run(12,15),scores[6].b,scores[13].a], 13);
    face('bottom-dust-5', [scores[14].b,scores[7].a,...run(40,43)], 14);
    face('top-dust-1', [scores[17].b,scores[6].a,...run(20,23)], 17);
    face('bottom-dust-1', [...run(32,35),scores[7].b,scores[18].a], 18);
    face('top-dust-2', run(23,27), 20);
    face('bottom-dust-2', run(28,32), 21);
    const lid = face('top-lid', [scores[6].b,...run(15,20),scores[6].a], 6);
    face('bottom-lid', [scores[7].b,...run(35,40),scores[7].a], 7);
    // The first four open cuts release the shoulders. The remaining 38
    // are the two rows of cuts across the lid, including the terminal cuts.
    lid.slits = cuts.slice(5).flatMap(c => c.pts.slice(1).map((b,i) => ({a:c.pts[i], b})));

    const bleed = Math.max(0, Math.min(15,p.flapSizes.bleed ?? (row.t === .8 ? 5 : 3)));
    const sheet = buildDielineResult(panels, {bleed});
    const margin: Layer | undefined = row.bleedMm === bleed ? row
        : Object.values(editor).find(item => item.bleedMm === bleed && item.cut === row.cut);
    const bleedPath = margin ? svgPathToPolylines(margin.bleed, {precise:true})
        .map(c => polygonToPath(c.pts.map(q => pt(q.x-bleed,q.y-bleed)))).join(' ') : sheet.bleedPath;
    return {
        ...sheet, bleedPath: bleed ? bleedPath : '', dxfBleed: bleed > 0,
        creasePaths: scores.map(segmentToPath),
        cutPath: cuts.map(c => {
            const path = polygonToPath(c.pts);
            return c.closed ? path : path.replace(/ Z$/, '');
        }).join(' '),
    };
}
