import { Box3, Matrix4 } from 'three';
import { OBB } from 'three/examples/jsm/math/OBB.js';
import { expect, it } from 'vitest';
import catalogue from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams, Panel } from '@/types/design';
import { generateDieline, newBoxParams, withBoard } from '../dieline';
import { catalogueMeasurement } from '../dieline/catalogueMeasurements';
import { buildAssembly, type AssemblyPiece } from './assembly';
import { pieceWorldBounds } from './cameraFraming';
import { clashesAt } from './foldCollisions';
import { foldShape } from './foldShape';
import { toWorld } from './foldTree';
import { panelLayers } from './layers';
import { rigidPlate } from './rigidSkin';

// The final 5 mm sits under the floor liner. Check both the generator's
// standalone fold tree and the tray as the drawer or cover moves around it.
function checkTips(panels: Panel[], height: number) {
    const folded = foldShape(panels, 1);
    const plate = (id: string) => {
        const panel = panels.find(p => p.id === id)!;
        return new Box3().setFromPoints(panel.polygon.map(v => folded.place(id, v).point));
    };
    const base = plate('drawer-base');
    for (const [side, axis] of [['top', 'z'], ['bottom', 'z'], ['left', 'x'], ['right', 'x']] as const) {
        const tip = plate(`drawer-${side}-tip`);
        expect(tip.min.y - base.min.y).toBeCloseTo(height, 5);
        expect(tip.max.y).toBeCloseTo(tip.min.y, 5);
        expect(tip.max[axis] - tip.min[axis]).toBeCloseTo(5, 5);
        expect(tip.min[axis]).toBeGreaterThan(base.min[axis]);
        expect(tip.max[axis]).toBeLessThan(base.max[axis]);
    }
}

// The magnetic flap rotates around the tray. A world-axis box around the
// tilted flap would also include the empty triangular space below it.
function checkClearance(piece: AssemblyPiece, board: number, tray: Box3, progress: number) {
    const panels = piece.result.panels;
    const shape = foldShape(panels, piece.fold);
    const layers = panelLayers(panels);
    const pose = new Matrix4().makeRotationFromQuaternion(piece.orientation).setPosition(...piece.position);
    for (const panel of panels) {
        const { at, thickness } = rigidPlate(panel, piece.skin!, board, layers.get(panel.id) ?? 0, 1);
        const local = new Box3().setFromPoints(panel.polygon.map(toWorld));
        local.min.y = at;
        local.max.y = at + thickness;
        const transform = pose.clone().multiply(shape.matrix(panel.id));
        const plate = new OBB().fromBox3(local);
        plate.center.applyMatrix4(transform);
        plate.rotation.setFromMatrix4(transform);
        expect(plate.intersectsBox3(tray), panel.id + ' at ' + progress).toBe(false);
    }
}

for (const slug of ['rigid-drawer', 'square-drawer-gift-box', 'rigid-magnetic'] as const) {
    const preset = newBoxParams(catalogueMeasurement(catalogue[slug] as BoxParams, slug)!.params);
    it.each([1.5, 2, 2.5, 3])(slug + ' keeps all four returns inside on %s mm greyboard', t => {
        const params = { ...preset, ...withBoard(preset, t, 'manufacture') };
        const sheet = generateDieline(params);
        const magnetic = slug === 'rigid-magnetic';
        // 362011 and 36201101 have 0.3 mm of wall allowance. The return on
        // 361011 is another 0.15 mm shorter than the wall minus its caliper.
        const height = t + (magnetic ? .45 : .3);
        expect(sheet.partPaths).toBeDefined();
        expect(clashesAt(sheet.panels, 1)).toEqual([]);
        checkTips(sheet.panels, height);
        for (let step = 0; step <= 100; step++) {
            const progress = step / 100;
            const pieces = buildAssembly(params.style, sheet, progress, t);
            const tray = pieces.find(piece => piece.key === (magnetic ? 'base' : 'drawer'))!;
            if (step % 50 === 0) checkTips(tray.result.panels, height);
            const envelope = pieceWorldBounds(tray);
            const outer = pieces.filter(piece => piece !== tray && piece.key !== 'liner');
            expect(outer).toHaveLength(magnetic ? 4 : 1);
            for (const piece of outer) checkClearance(piece, t, envelope, progress);
        }
    });
}
