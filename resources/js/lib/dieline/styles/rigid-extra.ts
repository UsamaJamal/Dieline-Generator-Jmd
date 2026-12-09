import type { BoxParams, ChipboardPiece, DielineResult, Panel } from '../../../types/design';
import { bounds, pt, rect, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { linerPanels, rigidSizes, wrapPanels } from './rigid';

/** Sleeve wrap laid out as a closed four-wall band, with a glue seam and end turn-ins. */
function drawerSleevePanels(length: number, width: number, height: number, turnIn: number, board: number): Panel[] {
    const glue = Math.max(10, board * 4);
    const faces: { id: string; name: string; y: number; height: number; parent?: string; hingeY?: number }[] = [
        { id: 'bottom', name: 'Bottom', y: 0, height: width },
        { id: 'side-a', name: 'Side', y: -height, height, parent: 'sleeve-bottom', hingeY: 0 },
        { id: 'top', name: 'Top', y: -height - width, height: width, parent: 'sleeve-side-a', hingeY: -height },
        { id: 'side-b', name: 'Side', y: -2 * height - width, height, parent: 'sleeve-top', hingeY: -height - width },
        { id: 'glue', name: 'Glue Flap', y: -2 * height - width - glue, height: glue, parent: 'sleeve-side-b', hingeY: -2 * height - width },
    ];
    const panels: Panel[] = faces.map((face) => ({
        id: `sleeve-${face.id}`,
        name: `Sleeve ${face.name}`,
        polygon: rect(0, face.y, length, face.height),
        ...(face.parent && face.hingeY !== undefined ? { parentId: face.parent, hinge: { a: pt(0, face.hingeY), b: pt(length, face.hingeY) } } : {}),
        foldAngle: face.parent ? (face.id === 'glue' ? 180 : 90) : 0,
        side: face.id === 'glue' ? 'inside' : 'outside',
        part: 'sleeve',
    }));

    // Turn-ins at both open ends wrap the board edges. These are distinct from the
    // four structural walls and are trimmed for mitred corners during conversion.
    const ti = turnIn + board;
    for (const face of faces.slice(0, 4)) {
        const y0 = face.y;
        const y1 = face.y + face.height;
        for (const [end, x, outward] of [
            ['left', 0, -1],
            ['right', length, 1],
        ] as const) {
            const free = x + outward * ti;
            panels.push({
                id: `sleeve-turnin-${face.id}-${end}`,
                name: `Sleeve Turn-in ${face.name} ${end}`,
                polygon: [pt(x, y0), pt(free, y0 + Math.min(ti, face.height / 2)), pt(free, y1 - Math.min(ti, face.height / 2)), pt(x, y1)],
                parentId: `sleeve-${face.id}`,
                hinge: { a: pt(x, y0), b: pt(x, y1) },
                foldAngle: 180,
                side: 'inside',
                part: 'sleeve',
            });
        }
    }
    return panels;
}

function piecesFor(part: ChipboardPiece['part'], dims: [string, number, number, number][]): ChipboardPiece[] {
    return dims.map(([name, width, height, quantity]) => ({
        part,
        name,
        width: Math.round(width * 10) / 10,
        height: Math.round(height * 10) / 10,
        quantity,
    }));
}

function packParts(groups: Panel[][], gap = 25): Panel[] {
    const output: Panel[] = [];
    let x = 0;
    for (const group of groups) {
        if (!group.length) continue;
        const box = bounds(group.map((panel) => panel.polygon));
        const dx = x - box.minX;
        const dy = -box.minY;
        output.push(
            ...group.map((panel) => ({
                ...panel,
                polygon: translate(panel.polygon, dx, dy),
                hinge: panel.hinge
                    ? { a: pt(panel.hinge.a.x + dx, panel.hinge.a.y + dy), b: pt(panel.hinge.b.x + dx, panel.hinge.b.y + dy) }
                    : undefined,
            })),
        );
        x += box.width + gap;
    }
    return output;
}

export function generateRigidDrawer(params: BoxParams): DielineResult {
    const s = rigidSizes(params);
    const board = s.board;
    const turnIn = s.turnIn;
    const drawerHeight = Math.max(5, s.base.height - board);
    const sleeveHeight = drawerHeight + board + 1.5;
    const sleeveWidth = s.base.width + 1.5;
    const drawer = wrapPanels('drawer', s.base.length, s.base.width, drawerHeight, turnIn, board);
    const liner = linerPanels(s.liner.length, s.liner.width, s.liner.wall);
    const sleeve = drawerSleevePanels(s.base.length + 1.5, sleeveWidth, sleeveHeight, turnIn, board);
    const panels = packParts([drawer, liner, sleeve]);
    const chipboard = [
        ...piecesFor('drawer', [
            ['Drawer bottom', s.base.length, s.base.width, 1],
            ['Drawer long wall', s.base.length, drawerHeight, 2],
            ['Drawer short wall', s.base.width - 2 * board, drawerHeight, 2],
        ]),
        ...piecesFor('sleeve', [
            ['Sleeve top/bottom', s.base.length + 1.5, sleeveWidth, 2],
            ['Sleeve side wall', s.base.length + 1.5, sleeveHeight - board, 2],
        ]),
    ];
    return { ...buildDielineResult(panels, { parts: ['drawer', 'liner', 'sleeve'] }), chipboard };
}
