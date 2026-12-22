import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { offset, polygonsToPath, pt, rect, segmentsToPath } from '../geometry';
import { resolveFlaps } from '../flaps';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { house113000Profile } from './house113000Profile';
import { measuredHouse113000 } from './house113000Editor';
import reference from '../reference/house-gift.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';
import { svgPathToPolylines } from '../svgPath';

/** Four-wall house carton with a gabled roof and locking base. */
export function generateHouseGift(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const f = resolveFlaps(params);
    const measured = house113000Profile(params);
    if (measured) {
        const sheet = measuredHouse113000(measured, f.bleed);
        // 113000 White 400g shows 324.28 mm for a 324.275 mm cut.
        if (params.measuredEditorStock === 'white-400g') {
            sheet.editorHeight = { mm: sheet.overallSize.height, labelMm: measured.labelHeight };
        }
        return sheet;
    }
    const l=Math.max(20,L), w=Math.max(20,W), h=Math.max(15,D), glue=f.glue;
    const roof=f.roof, bottom=w*124.5/125;
    const left = Math.max(glue, f.roofGlue);
    const x=[0,l,l+w,2*l+w,2*l+2*w];
    const panels:Panel[]=[];
    const ids=['back','side-1','front','side-2'];
    for(let i=0;i<4;i++) {
        const id=ids[i], parent=i ? ids[i-1] : undefined;
        panels.push({id,name:id,polygon:rect(x[i],0,x[i+1]-x[i],h),side:'outside',foldAngle:parent?90:0,
            ...(parent?{parentId:parent,hinge:hinge(pt(x[i],0),pt(x[i],h)),foldStage:[0,.4] as [number,number]}:{})});
    }
    // The window and heart cuts in the DXF are closed loops inside the walls.
    // Give those same loops to the foldable panels so they remain holes in 3D.
    const sourceWalls=[49,189,314,454,578.5];
    const entities=reference.entities as ReferenceEntity[];
    for (let i=0;i<4;i++) {
        const from=sourceWalls[i], to=sourceWalls[i+1];
        const inside=(p:Pt)=>p.x>from+0.01 && p.x<to-0.01 && p.y>188.26 && p.y<293.24;
        const mapWall=(p:Pt)=>({x:x[i]+(p.x-from)*(x[i+1]-x[i])/(to-from),y:(293.25-p.y)*h/105});
        const pieces=entities.filter((e)=>e.layer==='cuts' && (e.vertices?.length ? e.vertices.every(inside) : e.center ? inside(e.center) : false))
            .flatMap((e)=>svgPathToPolylines(referencePath(e,mapWall)).map((p)=>[...p.pts])).filter((p)=>p.length>1);
        const close=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y)<.03;
        const holes:Pt[][]=[];
        while(pieces.length) {
            const loop=pieces.shift()!;
            while(pieces.length && !close(loop[0],loop[loop.length-1])) {
                const end=loop[loop.length-1], n=pieces.findIndex((p)=>close(p[0],end)||close(p[p.length-1],end));
                if(n<0) break;
                const next=pieces.splice(n,1)[0]; if(!close(next[0],end)) next.reverse(); loop.push(...next.slice(1));
            }
            if(loop.length>3 && close(loop[0],loop[loop.length-1])) holes.push(loop.slice(0,-1));
        }
        if(holes.length) panels.find((p)=>p.id===ids[i])!.holes=holes;
    }
    panels.push({id:'glue',name:'Glue flap',polygon:[pt(0,0),pt(-glue,h*.05),pt(-glue,h*.85),pt(0,h)],parentId:'back',hinge:hinge(pt(0,0),pt(0,h)),foldAngle:90,foldStage:[0,.35],side:'inside'});
    panels.push({id:'roof-glue',name:'Roof edge',polygon:[pt(0,0),pt(-f.roofGlue,-roof*(28.53/94)),pt(-f.roofGlue,-roof),pt(0,-roof)],parentId:'roof-0',hinge:hinge(pt(0,0),pt(0,-roof)),foldAngle:0,side:'outside'});
    for(let i=0;i<4;i++) {
        const a=x[i], b=x[i+1], side=i%2===1;
        const roofShape:Pt[]=side?[pt(a,0),pt((a+b)/2,-roof),pt(b,0)]:rect(a,-roof,b-a,roof);
        panels.push({id:`roof-${i}`,name:side?'Gable end':'Roof',polygon:roofShape,parentId:ids[i],hinge:hinge(pt(a,0),pt(b,0)),foldAngle:side?0:60,foldStage:[.65,.95],side:'outside'});
        if (side) {
            const peak = pt((a+b)/2,-roof);
            panels.push({id:`roof-${i}-left`,name:'Roof corner',polygon:[pt(a,0),pt(a,-roof),peak],parentId:`roof-${i}`,hinge:hinge(pt(a,0),peak),foldAngle:0,side:'outside'});
            panels.push({id:`roof-${i}-right`,name:'Roof corner',polygon:[pt(b,0),peak,pt(b,-roof)],parentId:`roof-${i}`,hinge:hinge(peak,pt(b,0)),foldAngle:0,side:'outside'});
        }
        const depth=i===2?bottom:bottom*.5;
        const bottomShape = side
            ? [pt(a,h),pt(a+(b-a)*3/125,h+bottom*87.5/124.5),pt(a+(b-a)*37.5/125,h+bottom*87.5/124.5),pt(a+(b-a)*62.5/125,h+depth),pt(b-(b-a)*23.2/125,h+depth),pt(b,h)]
            : [pt(a,h),pt(a+(b-a)*.04,h+depth),pt(b-(b-a)*.04,h+depth),pt(b,h)];
        // On short cartons the full-depth front needs the neighbouring
        // wings to turn in sequence instead of swinging through each other.
        const foldStage: [number, number] = 2 * h <= w ? [(4 + i) / 10, (5 + i) / 10] : [.4, .7];
        panels.push({id:`bottom-${i}`,name:'Bottom flap',polygon:bottomShape,parentId:ids[i],hinge:hinge(pt(a,h),pt(b,h)),foldAngle:90,foldStage,side:'outside'});
    }
    const map = (p: Pt): Pt => {
        const seamWidth = p.y > 293.25 ? f.roofGlue : glue;
        let x = interpolateReference(p.x, sourceWalls, [left, left+l, left+l+w, left+2*l+w, left+2*l+2*w]);
        if (p.x < 49) x = left + (p.x - 49) * seamWidth / 19;
        let y = interpolateReference(p.y, [63.75,125.75,188.25,293.25,387.25], [roof+h+bottom,roof+h+w/2,roof+h,roof,0]);
        if (p.x < 49 && p.y > 280 && p.y <= 293.25) {
            y += (293.25 - p.y) / 5.2445 * (f.houseGlueEnd - 15) * .35;
        }
        if (p.y < 188.25) {
            if (p.x > 49 && p.x < 189 && p.y <= 125.75) {
                const taper = Math.tan(f.houseLockTaper*Math.PI/180) - Math.tan(5*Math.PI/180);
                x += (p.x < 119 ? 1 : -1) * (roof+h-y > 0 ? 0 : y-roof-h) * taper;
            }
            const sideStart = p.x >= 454 ? 454 : 189;
            if (p.x >= sideStart+2 && p.x <= sideStart+8 && p.y >= 100 && p.y <= 182) {
                x += f.houseLockInset - 3;
                if (p.y > 175) x += f.houseLockClearance - .25;
            }
            if (p.y >= 100 && p.y <= 100.75 && ([189,454].some(start => p.x >= start+2 && p.x <= start+38))) {
                y = roof+h+w/2+f.houseLockStep;
            }
            if ((p.x > 280 && p.x < 314) || (p.x > 545 && p.x <= 578.5)) {
                const taper = Math.tan(f.houseSideTaper*Math.PI/180)-Math.tan(20*Math.PI/180);
                x -= (y-roof-h)*taper;
            }
            if (p.y > 187 && [49,189,314,454].some(root => Math.abs(root-p.x) <= .51)) {
                const root = [49,189,314,454].find(root => Math.abs(root-p.x) <= .51)!;
                x += (p.x-root)*(f.houseLockRadius/.5-1);
                y += (188.25-p.y)*(f.houseLockRelief/.3-1);
            }
        }
        if (p.x >= 106.34 && p.x <= 131.66 && p.y >= 187.94 && p.y <= 189.26) {
            x = left+l/2 + (p.x-119)*f.houseSlotLength/24;
            y = roof+h - (p.y-188.25)*f.houseSlotDepth;
        }
        if (p.y <= 63.75 && p.x >= 371.9 && p.x <= 396.1) {
            const center = left + l + w + l / 2;
            const tip = p.y < 63.5;
            const width = tip ? Math.min(f.houseTabTip, f.houseGableTab) : f.houseGableTab;
            x = center + Math.sign(p.x - 384) * width / 2;
            if (tip) y = roof+h+bottom+f.houseTabDepth;
        }
        if (p.y === 63.75 && Math.abs(p.x-424.56987951807224)<.001) {
            x += bottom*(Math.tan(13.97*Math.PI/180)-Math.tan(f.houseTabAngle*Math.PI/180));
        }
        if (p.y > 175 && p.y <= 188.25 && [189.4,454.4].some(root => p.x >= root-.01 && p.x < root+8)) {
            const root = p.x < 300 ? 189.4 : 454.4;
            x += (p.x-root)*(f.houseReinforcement/10 - w/125);
            y = roof+h + (188.25-p.y)*f.houseReinforcement/10;
        }
        return { x, y };
    };
    const replacedSlots = new Set<ReferenceEntity>();
    const slotOutlines: Pt[][] = [];
    for (const [index, center] of [[0,119], [2,384]] as const) {
        const slot = entities.filter(e => e.layer === 'cuts' &&
            (e.center ? Math.abs(e.center.x-center)<10 && e.center.y===374.75 :
                e.vertices?.every(p => Math.abs(p.x-center)<10 && p.y>=372 && p.y<=378)));
        slot.forEach(e => replacedSlots.add(e));
        const x0 = map(pt(center, 387.25)).x - f.houseRibbonLength / 2;
        const y0 = f.houseRibbonOffset;
        const radius = f.houseRibbonRadius;
        const x1 = x0 + f.houseRibbonLength;
        const y1 = y0 + f.houseRibbonSlot;
        const corners = [pt(x1-radius,y0+radius), pt(x1-radius,y1-radius), pt(x0+radius,y1-radius), pt(x0+radius,y0+radius)];
        const outline = radius === 0 ? corners : corners.flatMap((c, i) => Array.from({length:9}, (_, step) => {
            const angle = (i - 1 + step / 8) * Math.PI / 2;
            return pt(c.x + radius*Math.cos(angle), c.y + radius*Math.sin(angle));
        })).filter((point, i, all) => i === 0 || Math.hypot(point.x-all[i-1].x, point.y-all[i-1].y) > 1e-6);
        slotOutlines.push(outline);
        panels.find(p => p.id === `roof-${index}`)!.holes = [outline.map(p => pt(p.x-left,p.y-roof))];
    }
    const result = buildDielineResult(panels,{bleed:f.bleed});
    const bleedSegments = entities.filter(e => e.layer === 'bleeds')
        .flatMap(e => svgPathToPolylines(referencePath(e,map)))
        .flatMap(({pts}) => pts.slice(1).map((b,i) => ({a:pts[i],b})));
    const referenceBleed = segmentsToPath(bleedSegments);
    const bleedPath = f.bleed === 3 ? referenceBleed : polygonsToPath(offset(svgPathToPolylines(referenceBleed).map(({pts}) => [...pts]), f.bleed-3));
    const cuts = entities.filter(e => e.layer === 'cuts' && !replacedSlots.has(e)).map(e => referencePath(e,map));
    return {...result,cutPath:[...cuts,polygonsToPath(slotOutlines)].join(' '),creasePaths:entities.filter(e=>e.layer==='folds').map(e=>referencePath(e,map)),bleedPath};
}
