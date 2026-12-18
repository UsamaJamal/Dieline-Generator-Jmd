import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { dims, hinge } from './parts';
import { rigidSizes, wrapPanels } from './rigid';
import { sheetGrid } from './sheetGrid';
import { buildDielineResult } from '../result';

/** The cross-shaped interior board, before it is placed on the combined sheet. */
export function doubleDoorInteriorBoard(length: number, width: number, height: number): Panel[] {
    const part = 'base-board' as const;
    const floor = 'double-door-interior-floor';
    const wall = (id: string, polygon: Panel['polygon'], a: { x: number; y: number }, b: { x: number; y: number }): Panel => ({
        id: `double-door-interior-${id}`,
        name: `Interior board ${id}`,
        part,
        polygon,
        parentId: floor,
        hinge: hinge(a, b),
        foldAngle: 90,
        side: 'outside',
    });
    return [
        { id: floor, name: 'Interior board floor', part, polygon: rect(0, 0, length, width), foldAngle: 0, side: 'outside' },
        wall('back', rect(0, -height, length, height), pt(0, 0), pt(length, 0)),
        wall('front', rect(0, width, length, height), pt(0, width), pt(length, width)),
        wall('left', rect(-height, 0, height, width), pt(0, 0), pt(0, width)),
        wall('right', rect(length, 0, height, width), pt(length, 0), pt(length, width)),
    ];
}

/** Wrapping paper for the interior tray, kept separate from the board cutting sheet. */
export function doubleDoorInteriorWrap(length: number, width: number, height: number, turnIn: number, boardThickness: number): Panel[] {
    const ti = turnIn + boardThickness;
    const topTi = Math.min(ti, 15);
    const ear = Math.min(15, height * 0.6, width * 0.25);
    const gap = Math.min(1.5, ear / 4), step = Math.min(1, ti / 4);
    const panels = wrapPanels('base', length, width, height, turnIn, boardThickness).map((panel) => {
        switch (panel.id) {
            case 'base-turnin-back': return { ...panel, polygon: rect(0, -height - topTi, length, topTi) };
            case 'base-turnin-front': return { ...panel, polygon: rect(0, width + height, length, topTi) };
            case 'base-turnin-left': return { ...panel, polygon: rect(-height - ti, 0, ti, width) };
            case 'base-turnin-right': return { ...panel, polygon: rect(length + height, 0, ti, width) };
            case 'base-ear-back-left': return { ...panel, polygon: [pt(0, 0), pt(-ear, -ear * .4), pt(-ear, -height - topTi + step), pt(-gap, -height - topTi + step), pt(-gap, -height), pt(0, -height)], creases: [hinge(pt(-ear,-height),pt(-gap,-height))] };
            case 'base-ear-back-right': return { ...panel, polygon: [pt(length, 0), pt(length, -height), pt(length + gap, -height), pt(length + gap, -height - topTi + step), pt(length + ear, -height - topTi + step), pt(length + ear, -ear * .4)], creases: [hinge(pt(length+gap,-height),pt(length+ear,-height))] };
            case 'base-ear-front-left': return { ...panel, polygon: [pt(0, width), pt(0, width + height), pt(-gap, width + height), pt(-gap, width + height + topTi - step), pt(-ear, width + height + topTi - step), pt(-ear, width + ear * .4)], creases: [hinge(pt(-ear,width+height),pt(-gap,width+height))] };
            case 'base-ear-front-right': return { ...panel, polygon: [pt(length, width), pt(length + ear, width + ear * .4), pt(length + ear, width + height + topTi - step), pt(length + gap, width + height + topTi - step), pt(length + gap, width + height), pt(length, width + height)], creases: [hinge(pt(length+gap,width+height),pt(length+ear,width+height))] };
            default: return panel;
        }
    });
    const offset = Math.min(boardThickness, height / 4);
    const secondCreases: Record<string, ReturnType<typeof hinge>> = {
        'base-back': hinge(pt(0, -height + offset), pt(length, -height + offset)),
        'base-front': hinge(pt(0, width + height - offset), pt(length, width + height - offset)),
        'base-left': hinge(pt(-height + offset, 0), pt(-height + offset, width)),
        'base-right': hinge(pt(length + height - offset, 0), pt(length + height - offset, width)),
        'base-ear-back-left': hinge(pt(-ear, -height + offset), pt(0, -height + offset)),
        'base-ear-back-right': hinge(pt(length, -height + offset), pt(length + ear, -height + offset)),
        'base-ear-front-left': hinge(pt(-ear, width + height - offset), pt(0, width + height - offset)),
        'base-ear-front-right': hinge(pt(length, width + height - offset), pt(length + ear, width + height - offset)),
    };
    return panels.map((panel) => secondCreases[panel.id] ? { ...panel, creases: [...(panel.creases ?? []), secondCreases[panel.id]] } : panel);
}

/** Exterior board: the middle section and its four surrounding board faces. */
export function doubleDoorExteriorBoard(length: number, width: number, height: number): Panel[] {
    const part = 'lid-board' as const;
    const id = 'double-door-exterior-centre';
    const middle = length / 2;
    const wall = (name: string, polygon: Panel['polygon'], a: { x: number; y: number }, b: { x: number; y: number }): Panel => ({
        id: `double-door-exterior-${name}`, name: `Exterior board ${name}`, part, polygon,
        parentId: id, hinge: hinge(a, b), foldAngle: 90, side: 'outside',
    });
    const mid = middle / 2, notchDepth = Math.min(3, height * .1), notchHalf = Math.min(5, width * .05), y1 = width / 2 - notchHalf, y2 = width / 2 + notchHalf;
    const split = (y0: number, yEnd: number) => [{ a: pt(mid, y0), b: pt(mid, yEnd) }];
    return [
        { id, name: 'Exterior board centre', part, polygon: rect(0, 0, middle, width), slits: split(0, width), foldAngle: 0, side: 'outside' },
        wall('left', [pt(0,0),pt(0,width),pt(-height,width),pt(-height,y2),pt(-height+notchDepth,y2),pt(-height+notchDepth,y1),pt(-height,y1),pt(-height,0)], pt(0, 0), pt(0, width)),
        wall('right', [pt(middle,0),pt(middle+height,0),pt(middle+height,y1),pt(middle+height-notchDepth,y1),pt(middle+height-notchDepth,y2),pt(middle+height,y2),pt(middle+height,width),pt(middle,width)], pt(middle, 0), pt(middle, width)),
        { ...wall('top', rect(0, -height, middle, height), pt(0, 0), pt(middle, 0)), slits: split(-height, 0) },
        { ...wall('bottom', rect(0, width, middle, height), pt(0, width), pt(middle, width)), slits: split(width, width + height) },
    ];
}

export function generateDoubleDoor(params: BoxParams): DielineResult {
    const s = rigidSizes(params), { length: L, width: W, height: H } = s.base;
    const interior = dims(params);
    const board = s.board, t = s.turnIn + board, half = L / 2, spine = H * .67;
    const offset = Math.min(board, spine / 4), ear = Math.min(15, spine / 2), chamfer = Math.min(15, half / 3);
    const faces: Panel[] = [
        { id: 'lid-back', name: 'Exterior centre', polygon: rect(0, 0, L, W), part: 'lid', side: 'outside', foldAngle: 0, creases:[hinge(pt(offset,0),pt(offset,W)),hinge(pt(L-offset,0),pt(L-offset,W)),hinge(pt(0,offset),pt(L,offset)),hinge(pt(0,W-offset),pt(L,W-offset))] },
        { id: 'double-door-left-spine', name: 'Left spine', polygon: rect(-spine, 0, spine, W), part: 'lid', side: 'outside', parentId: 'lid-back', hinge: hinge(pt(0, 0), pt(0, W)), foldAngle: 90, creases:[hinge(pt(-spine+offset,0),pt(-spine+offset,W))] },
        { id: 'double-door-right-spine', name: 'Right spine', polygon: rect(L, 0, spine, W), part: 'lid', side: 'outside', parentId: 'lid-back', hinge: hinge(pt(L, 0), pt(L, W)), foldAngle: 90, creases:[hinge(pt(L+spine-offset,0),pt(L+spine-offset,W))] },
        { id: 'double-door-left-door', name: 'Left door', polygon: rect(-spine-half, 0, half, W), part: 'lid', side: 'outside', parentId: 'double-door-left-spine', hinge: hinge(pt(-spine, 0), pt(-spine, W)), foldAngle: 90, creases:[hinge(pt(-spine-half+offset,0),pt(-spine-half+offset,W)),hinge(pt(-spine-half,offset),pt(-spine,offset)),hinge(pt(-spine-half,W-offset),pt(-spine,W-offset))] },
        { id: 'double-door-right-door', name: 'Right door', polygon: rect(L+spine, 0, half, W), part: 'lid', side: 'outside', parentId: 'double-door-right-spine', hinge: hinge(pt(L+spine, 0), pt(L+spine, W)), foldAngle: 90, creases:[hinge(pt(L+spine+half-offset,0),pt(L+spine+half-offset,W)),hinge(pt(L+spine,offset),pt(L+spine+half,offset)),hinge(pt(L+spine,W-offset),pt(L+spine+half,W-offset))] },
    ];
    for (const [name, x, width] of [['centre',0,L], ['left',-spine-half,half], ['right',L+spine,half]] as const) {
        const parent = name === 'centre' ? 'lid-back' : `double-door-${name}-door`;
        for (const [edge, y, dy] of [['top',0,-t], ['bottom',W,t]] as const) {
            const sign = edge === 'top' ? -1 : 1;
            const reach = name === 'centre' ? t : H + t;
            const outer = y + sign * reach, shoulder = y + sign * (reach - chamfer);
            const polygon = name === 'centre' ? rect(x, Math.min(y,y+dy), width, t)
                : name === 'left' ? [pt(x,y),pt(x,shoulder),pt(x+chamfer,outer),pt(x+width,outer),pt(x+width,y)]
                : [pt(x,y),pt(x,outer),pt(x+width-chamfer,outer),pt(x+width,shoulder),pt(x+width,y)];
            faces.push({ id:`double-door-${name}-${edge}-turnin`, name:`${name} ${edge} turn-in`, part:'lid', side:'inside', polygon, parentId:parent, hinge:hinge(pt(x,y),pt(x+width,y)), foldAngle:180, ...(name === 'centre' ? {} : { creases:[hinge(pt(x,y+sign*H),pt(x+width,y+sign*H)),hinge(pt(x,y+sign*(H-offset)),pt(x+width,y+sign*(H-offset)))] }) });
            if (name !== 'centre') {
                const inner = name === 'left' ? x + width : x, direction = name === 'left' ? 1 : -1;
                faces.push({ id:`double-door-${name}-${edge}-ear`, name:`${name} ${edge} corner tab`, part:'lid', side:'inside', polygon:[pt(inner,y),pt(inner+direction*ear,y+sign*ear*.4),pt(inner+direction*ear,y+sign*(H-ear*.4)),pt(inner,y+sign*H)], parentId:`double-door-${name}-${edge}-turnin`, hinge:hinge(pt(inner,y),pt(inner,y+sign*H)), foldAngle:90 });
            }
        }
    }
    const single = (id: string, name: string, part: Panel['part'], width: number, height: number): Panel[] => [{ id, name, part, polygon: rect(0,0,width,height), foldAngle:0, side:'outside' }];
    const { panels, labels } = sheetGrid([
        [['Hard board paper of interior box',doubleDoorInteriorBoard(interior.L,interior.W,interior.D)], ['Wrapping paper of interior box',doubleDoorInteriorWrap(interior.L,interior.W,interior.D,s.turnIn,board)]],
        [['Hard board paper of exterior box',doubleDoorExteriorBoard(L,W,H)], ['Wrapping paper of exterior box',faces]],
        [['Bottom hard board of exterior box',single('double-door-bottom-board','Bottom board','lid-liner',L,W)], ['Left connection paper',single('double-door-left-connection','Left connection','sleeve-a',H,W)], ['Right connection paper',single('double-door-right-connection','Right connection','sleeve-b',H,W)]],
    ]);
    return buildDielineResult(panels, { parts:['base-board','base','lid-board','lid','lid-liner','sleeve-a','sleeve-b'], combinedSheet:true, sheetLabels:labels });
}
