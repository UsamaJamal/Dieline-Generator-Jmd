import { Box3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { AssemblyPiece } from './assembly';
import { foldedBounds } from './foldShape';

export type FitOptions = {
    fovDeg?: number;
    aspect?: number;
    fillX?: number;
    fillY?: number;
};

const WORLD_UP = new Vector3(0, 1, 0);
const FALLBACK_UP = new Vector3(0, 0, -1);

/**
 * World-space bounding box of one assembly piece, including its `orientation`, `position`,
 * and any `hingeRotation` (rigid magnetic / book lids swinging open).
 */
export function pieceWorldBounds(piece: AssemblyPiece): Box3 {
    const local = foldedBounds(piece.result.panels, piece.fold);
    const m = new Matrix4().makeTranslation(...piece.position).multiply(new Matrix4().makeRotationFromQuaternion(piece.orientation));
    if (piece.scale) m.scale(new Vector3(...piece.scale));
    if (piece.hingeRotation) {
        const { pivot, axis, angle } = piece.hingeRotation;
        const hingeQ = new Quaternion().setFromAxisAngle(new Vector3(...axis), angle);
        const hingeM = new Matrix4()
            .makeTranslation(...pivot)
            .multiply(new Matrix4().makeRotationFromQuaternion(hingeQ))
            .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
        m.premultiply(hingeM);
    }
    return local.applyMatrix4(m);
}

/**
 * Computes the camera distance along `viewDir` (unit vector from target toward camera) so all
 * 8 corners of `bounds` fit inside a perspective frustum with comfortable padding (`fillX`, `fillY`).
 */
export function computeFitDistance(bounds: Box3, viewDir: Vector3, opts: FitOptions = {}): number {
    const fovDeg = opts.fovDeg ?? 35;
    const aspect = Math.max(0.1, opts.aspect ?? 1);
    const fillX = opts.fillX ?? 0.72;
    const fillY = opts.fillY ?? 0.66;

    const dir = viewDir.clone().normalize();
    if (dir.lengthSq() === 0) dir.set(0.35, 0.45, 1).normalize();

    const upHint = Math.abs(dir.y) > 0.99 ? FALLBACK_UP : WORLD_UP;
    const right = new Vector3().crossVectors(upHint, dir).normalize();
    const up = new Vector3().crossVectors(dir, right).normalize();

    const center = bounds.getCenter(new Vector3());
    const min = bounds.min;
    const max = bounds.max;

    const tanHalfV = Math.tan(MathUtils.degToRad(fovDeg / 2));
    const tanHalfH = tanHalfV * aspect;

    let distance = 1;
    const corner = new Vector3();
    for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
            for (let iz = 0; iz < 2; iz++) {
                corner.set(ix ? max.x : min.x, iy ? max.y : min.y, iz ? max.z : min.z).sub(center);
                const xProj = Math.abs(corner.dot(right));
                const yProj = Math.abs(corner.dot(up));
                const zProj = corner.dot(dir);
                const reqX = zProj + xProj / (fillX * tanHalfH);
                const reqY = zProj + yProj / (fillY * tanHalfV);
                distance = Math.max(distance, reqX, reqY);
            }
        }
    }

    return distance;
}
