import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { hookTongueEditor } from './hookTongueEditor';
import { measuredGiftTuck } from './gift-tuck-measured';
import { roofLidEditor } from './roofLidEditor';
import { buildDielineResult } from '../result';
import { resolveFlaps } from '../flaps';
import { offset, polygonsToPath, segmentsToPath, union } from '../geometry';
import { dims, hinge } from './parts';
import { interpolateReference } from './reference-paths';
import tongue from '../reference/tuck-tongue-inserts.json';
import roof from '../reference/tuck-roof-type.json';
import lid from '../reference/tuck-lid.json';
import buckles from '../reference/tuck-bottom-buckles.json';
import automatic from '../reference/tuck-auto-lock-bottom.json';

const templates = {
    'tuck-tongue-inserts': tongue,
    'tuck-roof-type': roof,
    'tuck-lid': lid,
    'tuck-bottom-buckles': buckles,
    'tuck-auto-lock-bottom': automatic,
};

type Span = [number, number];

// Shallow custom nets use the archived faces. Fold their overlapping
// bottom flaps one at a time. On the tongue box the side flaps extend
// beyond the centre, so they must also take turns.
function shallowGiftStages(panels: Panel[], style: BoxParams['style']) {
    const turn = (from: number, to: number, ...ids: string[]) => {
        for (const p of panels) {
            if (ids.includes(p.id)) p.foldStage = [from, to];
        }
    };
    turn(.4, .5, 'base-back');
    turn(.5, .6, 'base-left');
    turn(.6, .7, 'base-right');
    turn(.7, .8, 'base-front');
    if (style === 'tuck-lid') {
        // The two back tabs enter beside the front lid after it seats.
        turn(.4, .53, 'Left dust', 'Right dust');
        turn(.49, .62, 'Tuck');
        turn(.56, .73, 'Front lid');
        turn(.71, .84, 'Left tab', 'Right tab');
        turn(.78, 1, 'Back lid');
    } else if (style === 'tuck-roof-type') {
        // Pre-fold the seam while the walls are open. The gussets and
        // attached wings swing inside before the roof panels come down.
        turn(0, .13, 'Roof seam');
        for (const end of ['Back', 'Front']) {
            turn(.42, .67, end + ' gusset left', end + ' gusset right');
            turn(.72, 1, end + ' roof', end + ' tab', end + ' lock');
        }
    }
}

// Keep curved cuts and the short reliefs at each fold at their drawn size.
// Only the straight runs between them absorb a change in panel size.
function resizeSpan(start: number, end: number, size: number, features: Span[]) {
    const fixed: Span[] = [];
    for (const [a, b] of features.sort((a,b) => a[0] - b[0])) {
        const lo = Math.max(start, a);
        const hi = Math.min(end, b);
        if (hi <= lo) continue;
        const last = fixed[fixed.length - 1];
        if (last && lo <= last[1]) last[1] = Math.max(last[1], hi);
        else fixed.push([lo, hi]);
    }
    const length = end - start;
    const protectedLength = fixed.reduce((sum, [a,b]) => sum + b - a, 0);
    const free = length - protectedLength;
    // For very small cartons reserve some straight stock between adjacent curves.
    const scale = Math.min(1, size / (protectedLength + free * .1));
    const stretch = free > 1e-6 ? (size - protectedLength * scale) / free : scale;
    const source = [start];
    const target = [0];
    for (const [a,b] of fixed) {
        const offset = target[target.length-1] + (a - source[source.length-1]) * stretch;
        if (a > source[source.length-1]) {
            source.push(a);
            target.push(offset);
        }
        source.push(b);
        target.push(offset + (b-a) * scale);
    }
    if (source[source.length-1] < end) {
        source.push(end);
        target.push(size);
    }
    return (v: number) => interpolateReference(v, source, target);
}

export function generateGiftTuck(params: BoxParams): DielineResult {
    const data = templates[params.style as keyof typeof templates];
    const measured = measuredGiftTuck(params, data);
    if (measured && (params.style === 'tuck-lid' || params.style === 'tuck-roof-type')) return roofLidEditor(params, measured);
    if (measured && params.style === 'tuck-tongue-inserts') return hookTongueEditor(params, measured);
    if (measured) return measured;
    const { L, W, D, t } = dims(params);
    // Pacdora shrinks the fold-over top flap of these variations as the board thickens (the side/wall
    // creases stay put). Measured on the Lid variation 110900 (120.6×80.6×161.1): the sheet height is
    // 316.25 mm at 0.5 mm board and ≈ 317 − t for corrugated boards, i.e. it loses ~1 mm per mm of
    // board above the 0.8 mm where the corrugated field starts, while the width is unchanged.
    // See docs/pacdora-reverse-engineering/tuck-lid-110900.md. Zero up to 0.8 mm keeps the default net.
    const giftBoard = Math.max(0, t - 0.8);
    // The Roof-type variation (110890) does the opposite: its two roof panels get TALLER as the board
    // thickens, so the overall sheet height grows ~2 mm per mm of board. Measured linear across 0.5–3 mm
    // (H = 295.66 + 2t at 120.6×60.6×160.6). Zero at the 0.5 mm default keeps the current net.
    // See docs/pacdora-reverse-engineering/tuck-roof-type-110890.md.
    const roofGrow = 2 * Math.max(0, t - 0.5);
    const { left, length, width, height, base, top } = data;
    const seam = data === roof ? 0.5 : 0;
    const walls = (l: number, w: number) => [
        left, left+l-seam, left+l+w-seam, left+2*l+w-seam, left+2*(l+w)-seam,
    ];
    const source = walls(length, width);
    const target = walls(L, W);
    const shoulder = base + height;
    const handle = data === automatic || data === buckles;
    const lidVariation = data === lid;
    // Give each extra lock its own run of board, based on the width of the bottom flap.
    const roofVariation = data === roof;
    const tongueVariation = data === tongue;
    const buckleVariation = data === buckles;
    const buckle = buckleVariation ? resolveFlaps(params) : null;
    const autoLock = data === automatic ? resolveFlaps(params) : null;
    const handleFlaps = buckle ?? autoLock;
    const availableLocks = Math.max(1, Math.floor((L + W * .25) / (W * 1.35)));
    const lockCount = buckleVariation ? Math.max(1, Math.floor(L / (W*1.12)))
        : roofVariation ? Math.min(2, availableLocks) : lidVariation ? availableLocks : 1;
    const repeatLocks = lockCount > 1;
    const resizeBackLocks = (lidVariation && (repeatLocks || W !== width || L !== length)) || ((roofVariation || buckleVariation) && repeatLocks);
    const longLidAllowance = Math.min(10, Math.max(0, (L-length) * .08));
    const rise = (lidVariation ? Math.max(12, top - shoulder + (W-width)*1.01852 + longLidAllowance + Math.max(0,W-120)*.09848)
        : handleFlaps ? handleFlaps.buckleHandle
        : roofVariation ? Math.max(12,top-shoulder+(W-width)*.947) + roofGrow
          : (top - shoulder) * (handle ? 1 : W / width))
        // The lid's cover flap shortens with the board (verified against Pacdora 110900).
        - (lidVariation ? giftBoard : 0);
    const curves = data.cuts.filter(path => path.length > 2);
    const spans = (axis: number): Span[] => curves.map(path => {
        const values = path.map(i => data.points[i][axis]);
        return [Math.min(...values) - 3, Math.max(...values) + 3];
    });
    const horizontal = spans(0);
    const vertical = spans(1);
    const wallMaps = source.slice(0,4).map((a,i) => {
        const b = source[i+1];
        return resizeSpan(a, b, target[i+1]-target[i], [...horizontal, [a,a+4], [b-4,b]]);
    });
    const bottom = Math.min(...data.cuts.flat().map(i => data.points[i][1]));
    const lowerHeight = lidVariation ? Math.max(6, base-bottom+(W-width)*.583)
        : roofVariation ? Math.max(6,base-bottom+(W-width)*.51659)
          : (base-bottom)*W/width;
    const lower = resizeSpan(bottom, base, lowerHeight, [...vertical, [base-3,base]]);
    const tongueScale = Math.min(Math.sqrt(W/width), L/65, W/55, rise/30);
    const mapUpper = resizeSpan(shoulder, top, rise, [...vertical, [shoulder,shoulder+4]]);
    const glue = data.panels.find(face => face.name === 'glue')!;
    const ends = glue.polygon.map(i => data.points[i][1]).sort((a,b) => a-b);
    // The longest vertical run is the straight outer edge of the glue seam.
    let split = 1;
    for (let i=2; i<ends.length; i++) {
        if (ends[i]-ends[i-1] > ends[split]-ends[split-1]) split = i;
    }
    const body = resizeSpan(base, shoulder, D, [[base,ends[split-1]+3], [ends[split]-3,shoulder]]);
    const glueWidth = handleFlaps ? handleFlaps.glue
        : lidVariation ? Math.max(8, left-30+(L-length)*(19/179.4)+(Math.min(W,120)-width)*.254)
        : left-30;
    const origin = left-glueWidth;
    const frontInset = Math.min(L*.34, W*(40.25/80.6));
    const roofFrontInset = Math.min(L*.34, W/2);
    const buckleFrontInset = Math.min(L * .4, W * .5 + 6.45);
    const roofSeamWidth = Math.max(8, 16 + (W-width)*.07614 + Math.min(19.05, Math.max(0,L-2*W)*.16));
    // The long and short base flaps have different reaches and corner reliefs.
    const tongueBottomMaps = [79.5,65,79.5,65].map((end,i) => resizeSpan(
        end, base,
        Math.max(8, base-end + (W-width)*(i%2 === 0 ? .69348 : .28)),
        [[end,end+6],[base-2,base]],
    ));
    const openingPoints = new Set(handleFlaps ? data.panels.find(p => p.name === 'back')?.holes[0] : []);
    const points = data.points.map(([x, y], index) => {
        if (handleFlaps && openingPoints.has(index)) {
            const radius = handleFlaps.buckleSlotRadius;
            const half = handleFlaps.buckleHandleWidth/2;
            const mid = glueWidth+(autoLock ? Math.min(L-half-2,autoLock.autoGiftHandleInset+half) : L/2);
            const slotTop = handleFlaps.buckleHandleOffset;
            const slotBottom = slotTop+handleFlaps.buckleHandleDepth;
            return {
                x: interpolateReference(x,autoLock ? [110.3,115.3,195.3,200.3] : [88.3,94.3,216.3,222.3],[mid-half,mid-half+radius,mid+half-radius,mid+half]),
                y: interpolateReference(y,autoLock ? [439.6,444.6,454.6,459.6] : [434.6,440.6,453.6,459.6],
                    [slotBottom,slotBottom-radius,slotTop+radius,slotTop]),
            };
        }
        const wall = source.findIndex((edge,i) => i < 4 && x >= edge && x <= source[i+1]);
        const tongueNotchWidth = Math.min(L*.75, Math.max(L*.32, L-W-1));
        const mappedX = tongueVariation && y < base && wall === 0
            ? interpolateReference(x, [source[0],126.5,325.5,source[1]], [
                target[0], target[0]+(L-tongueNotchWidth)/2, target[0]+(L+tongueNotchWidth)/2, target[1],
            ])
            : buckleVariation && y < base && wall === 2
            ? interpolateReference(x, [source[2],442.95,510.05,source[3]], [
                target[2], target[2]+buckleFrontInset, target[3]-buckleFrontInset, target[3],
            ])
            : roofVariation && y < base && wall === 2
            ? interpolateReference(x, [source[2],241.45,300.55,source[3]], [target[2],target[2]+roofFrontInset,target[3]-roofFrontInset,target[3]])
            : lidVariation && y < base && wall === 2
            ? interpolateReference(x, [source[2],287.45,327.55,source[3]], [target[2],target[2]+frontInset,target[3]-frontInset,target[3]])
            : wall < 0 ? interpolateReference(x, source, target) : target[wall] + wallMaps[wall](x);
        const localBottom = tongueVariation && wall >= 0 ? tongueBottomMaps[wall] : lower;
        const upperY = tongueVariation
            ? interpolateReference(y, [shoulder,top-25,top], [0,rise-25*tongueScale,rise])
            : mapUpper(y);
        const mappedY = y < base ? D + localBottom(base) - localBottom(y)
            : y > shoulder ? -upperY : D - body(y);
        const rightWall = target[4];
        const adjustedX = (lidVariation || tongueVariation || handleFlaps) && x < left ? left+(x-left)*glueWidth/(left-30)
            : roofVariation && x > source[4] ? rightWall+(x-source[4])*roofSeamWidth/16
              : mappedX;
        // Keep the seam's tapered ends at the reference angle as the seam widens.
        const seamTaper = roofVariation && x > source[4]
            ? (x-source[4])*(roofSeamWidth/16-1)*Math.tan(Math.PI/12)
            : 0;
        const taperY = y > shoulder+10 ? seamTaper : y < base+10 ? -seamTaper : 0;
        const tongueEdgeX = tongueVariation && y > 306 ? (() => {
            const anchors = [source[0], 353.5, 378.5, 477.5, 502.5, 757.5, 782.5, 884.5, 909.5];
            const positions = [target[0], target[1]+1.5-25*tongueScale, target[1]+1.5,
                target[2]-1.5, target[2]-1.5+25*tongueScale, target[3]+1.5-25*tongueScale,
                target[3]+1.5, target[4]+1.5, target[4]+1.5+25*tongueScale];
            return interpolateReference(x, anchors, positions);
        })() : adjustedX;
        const tongueBlend = tongueVariation ? Math.max(0,Math.min(1,(y-306)/25)) : 0;
        const point = { x: adjustedX+(tongueEdgeX-adjustedX)*tongueBlend-origin, y: rise + mappedY + taperY };
        if (buckle) {
            if (x < left && y >= base) {
                const taper = (left-x)/25 * (buckle.buckleGlueEnd-15) * .45;
                point.y += y > (base+shoulder)/2 ? taper : -taper;
            }
            if (y >= top-3.01 && (x <= left+3.01 || Math.abs(x-source[1]) <= 3.01)) {
                const edge = x < left+4 ? target[0] : target[1];
                point.x += (point.x+origin-edge)*(buckle.buckleTopRadius/3-1);
                point.y *= buckle.buckleTopRadius/3;
            }
            if (y < base && wall >= 0) {
                const foot = rise+D+lowerHeight;
                if (wall === 0 && x >= 109.49 && x <= 201.11 && y > bottom) {
                    point.y = foot-(y-bottom)*buckle.buckleLock/24;
                }
                if (wall % 2 === 1 && y <= 87) {
                    point.y = foot-(y-bottom)*buckle.buckleSideDepth/23.8;
                    const direction = wall === 1 ? 1 : -1;
                    point.x += direction*((y-bottom)*(Math.tan(buckle.buckleTaper*Math.PI/180)-Math.tan(Math.PI/12))+buckle.buckleStep);
                }
                if (y <= bottom+6.01 && y > bottom) point.y += (y-bottom)*(1-buckle.buckleRadius/6);
                if (base-y <= .51) {
                    point.y += (base-y)*(buckle.buckleRelief/.3-1);
                    const edge = x < (source[wall]+source[wall+1])/2 ? target[wall] : target[wall+1];
                    point.x += (point.x+origin-edge)*(buckle.buckleRootRadius/.5-1);
                }
            }
        }
        if (autoLock) {
            if (x < left && y > shoulder-25) point.y += (left-x)/25*(autoLock.buckleGlueEnd-15)*.45;
            if (y >= top-5.01 && (x <= left+5.01 || Math.abs(x-source[1]) <= 5.01)) {
                const edge = x < left+6 ? target[0] : target[1];
                point.x += (point.x+origin-edge)*(autoLock.buckleSlotRadius/5-1);
                point.y *= autoLock.buckleSlotRadius/5;
            }
            if (y < base && wall >= 0) {
                const localX = x-source[wall];
                const faceWidth = source[wall+1]-source[wall];
                const foot = rise+D+lower(base)-lower(63);
                if (wall % 2 === 0) {
                    if (y >= 93 && y <= 99.01) {
                        point.y = foot-autoLock.autoGiftRun+(99-y)*autoLock.autoGiftStep/5.3;
                        if (localX > faceWidth*.65) point.x += autoLock.autoGiftClearance-.25;
                    }
                    if (localX < 10 && y <= 63.01) {
                        point.x += autoLock.autoGiftTaper-5;
                    }
                    if (localX > faceWidth-9 && y < 54) {
                        point.x -= autoLock.autoGiftInset-3;
                        point.y += (54-y)/8.35*(autoLock.autoGiftTipRadius-4);
                    }
                    if (localX > faceWidth-9 && y >= 148 && y < 154) {
                        point.y += (autoLock.autoGiftDiagonal-10)*(base-y)/7.05;
                        point.x -= autoLock.autoGiftInset-3;
                    }
                } else if (Math.abs(y-99)<.01 && localX < faceWidth/2) {
                    point.x = target[wall]-origin+autoLock.autoGiftSide;
                }
                if (base-y < .51) {
                    const edge = localX < faceWidth/2 ? target[wall] : target[wall+1];
                    point.x += (point.x+origin-edge)*(autoLock.buckleRootRadius/.5-1);
                    point.y += (base-y)*(autoLock.buckleRelief/.3-1);
                }
            }
        }
        return point;
    });
    const outline = (indices: number[]) => indices.map(i => points[i]);
    const panels: Panel[] = data.panels.map(face => {
        const [a, b] = outline(data.folds[face.fold]);
        return {
            id: face.name, name: face.name, side: 'outside', polygon: outline(face.polygon),
            foldAngle: face.angle, foldStage: [face.stage[0], face.stage[1]],
            ...(face.parent ? { parentId: face.parent, hinge: hinge(a,b) } : {}),
            ...(face.holes.length ? { holes: face.holes.map(outline) } : {}),
        };
    });
    if (D <= W) shallowGiftStages(panels, params.style);
    const lockCuts: Panel['polygon'][] = [];
    const removedEdges: Span[] = [];
    if (resizeBackLocks) {
        const foot = rise + D + lowerHeight;
        const notchWidth = buckleVariation ? Math.min(W*.49,L/(lockCount+1)*.7)
            : roofVariation ? Math.min(L*.26,W*1.3)
            : lockCount === 1 ? Math.min(L*.46,W*.66) : Math.min(L*.24, W*.66, L/(lockCount+1)*.65);
        const notchDepth = buckle ? buckle.buckleLock : Math.min(36, W*.26, lowerHeight*.55);
        for (const [id, startX, from, to, centers] of [
            ['base-back', target[0]-origin, buckleVariation ? 55.5 : roofVariation ? 30 : 46.5, buckleVariation ? 255.1 : roofVariation ? 149.6 : 166.1, roofVariation ? [.23,.77] : Array.from({length:lockCount}, (_,i) => buckleVariation ? (i+.75)/(lockCount+.5) : (i+1)/(lockCount+1))],
            ['base-front', target[2]-origin, buckleVariation ? 442.95 : roofVariation ? 245.45 : 292.45, buckleVariation ? 510.05 : roofVariation ? 296.55 : 322.55, [.5]],
        ] as const) {
            if (id === 'base-front' && !repeatLocks) continue;
            const panel = panels.find(p => p.id === id)!;
            const reference = data.panels.find(p => p.name === id)!;
            const first = reference.polygon.findIndex(i => data.points[i][0] === from && data.points[i][1] === bottom);
            const last = reference.polygon.findIndex(i => data.points[i][0] === to && data.points[i][1] === bottom);
            const edge = panel.polygon.slice(first,last+1);
            const insetWidth = Math.min(notchWidth, edge[edge.length-1].x-edge[0].x-8);
            const notch = centers.flatMap(fraction => {
                const x = id === 'base-front' ? (edge[0].x+edge[edge.length-1].x)/2 : startX+L*fraction;
                const a = x-insetWidth/2, b = x+insetWidth/2, r = buckle ? Math.min(buckle.buckleRadius, notchDepth/2) : 3;
                return [{x:a-r,y:foot},{x:a-1,y:foot-1},{x:a,y:foot-r},
                    {x:a,y:foot-notchDepth},{x:b,y:foot-notchDepth},{x:b,y:foot-r},
                    {x:b+1,y:foot-1},{x:b+r,y:foot}];
            });
            const replacement = [edge[0],...notch,edge[edge.length-1]];
            const original = reference.polygon.slice(first,last+1);
            original.slice(1).forEach((b,i) => removedEdges.push([original[i],b]));
            panel.polygon.splice(first,edge.length,...replacement);
            lockCuts.push(replacement);
        }
    }
    const draw = (points: Panel['polygon']) => points.map(({x,y}, i) =>
        `${i ? 'L' : 'M'} ${x.toFixed(5)} ${y.toFixed(5)}`).join(' ');
    const path = (indices: number[]) => draw(outline(indices));
    const cuts = resizeBackLocks ? data.cuts.filter(indices => !indices.slice(1).every((b,i) =>
        removedEdges.some(([u,v]) => (u === indices[i] && v === b) || (v === indices[i] && u === b)))) : data.cuts;
    const bleed = data.bleeds.flatMap(indices => indices.slice(1).map((end, i) =>
        ({ a: points[indices[i]], b: points[end] })));
    const result = buildDielineResult(panels, lidVariation || roofVariation || tongueVariation || handleFlaps ? { bleed: handleFlaps?.bleed ?? 3 } : {});
    return {
        ...result,
        cutPath: [...cuts.map(path),...lockCuts.map(draw)].join(' '),
        creasePaths: data.folds.map(path),
        bleedPath: tongueVariation ? result.bleedPath : lidVariation || roofVariation || handleFlaps
            ? polygonsToPath(offset(union(result.panels.map(panel => panel.polygon)), handleFlaps?.bleed ?? 3, true))
            : segmentsToPath(bleed),
    };
}
