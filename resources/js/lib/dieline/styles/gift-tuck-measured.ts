import type { BoxParams, Panel, Pt } from '@/types/design';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

type Drawing = {
    length: number; width: number; height: number; top: number;
    points: number[][]; cuts: number[][]; folds: number[][]; bleeds: number[][];
    panels: { name: string; polygon: number[]; holes: number[][]; fold: number; angle: number; parent: string; stage: number[] }[];
};

// Closed angles from the relative rotations in Pacdora's public demo scenes.
// Reversing the wall chain makes the back wall our fixed root. Other positive
// folds always lift the free panel. See docs/pacdora-reverse-engineering/gift-tuck-20261221.md.
function foldProfile(style: BoxParams['style'], panels: Panel[], folds: Pt[][]) {
    function set(id: string, angle: number, parent?: string, fold?: number) {
        const p = panels.find(p => p.id === id)!;
        p.foldAngle = angle;
        if (parent && fold !== undefined) {
            p.parentId = parent;
            p.hinge = hinge(folds[fold][0], folds[fold][1]);
        }
    }
    for (const id of ['front', 'side-1', 'side-2']) set(id, 89.8);
    for (const id of ['base-back', 'base-left', 'base-front', 'base-right']) set(id, style === 'tuck-tongue-inserts' ? 90.2 : 91);
    set('glue', style === 'tuck-lid' ? 91 : 90.2);
    if (style === 'tuck-lid') {
        set('Back lid', 89.6204);
        for (const id of ['Left tab', 'Right tab']) set(id, 90.0196);
        for (const id of ['Front lid', 'Tuck', 'Left dust', 'Right dust']) set(id, 90.2);
    } else if (style === 'tuck-tongue-inserts') {
        for (let i = 0; i < 4; i++) {
            set('Cover ' + i, i % 2 ? 89.6204 : 90.2);
            set('Tongue ' + i, 90.2);
        }
    } else {
        for (const side of ['Back', 'Front']) {
            set(side + ' roof', 31.0159);
            set(side + ' lock', 58.7841);
            set(side + ' tab', -.1804, side + ' lock', side === 'Back' ? 4 : 17);
        }
        // Three wings attach to the roof first. Only the fourth gusset
        // pivots directly from its side wall, with the seam on its return.
        set('Back wing left', 179.8, 'Back roof', 9);
        set('Back gusset left', -179.8, 'Back wing left', 10);
        set('Back wing right', 179.8, 'Front roof', 12);
        set('Back gusset right', -179.8, 'Back wing right', 11);
        set('Front wing left', 179.8, 'Front roof', 22);
        set('Front gusset left', -179.8, 'Front wing left', 23);
        set('Front gusset right', 90.2);
        set('Front wing right', -179.8);
        set('Roof seam', 179.8);
    }
}

// 110900 Manufacture, signed-in editor at 120.6 × 80.6 × 161.1 mm.
// Lid shoulder setback, first dust crease start x and clearance to the
// front. The shoulder and relief are stepped independently of the caliper.
const lidGrades: Record<number, [number, number, number]> = {
    20:[.3,136.6,.1], 26:[.4,136.6,.15], 27:[.4,136.6,.15], 32:[.5,136.6,.2],
    33:[.5,136.6,.2], 35:[.5,137.33284,.2], 42:[.65,137.50511,.25],
    46:[.7,137.58523,.3], 55:[.55,137.59641,.55], 100:[1,138.46332,1],
    120:[1.2,138.86394,1.2], 150:[1.5,139.39499,1.5], 300:[3,141.83607,3],
};

// Apply the measured changes to both sides of each joint, including the
// vertices shared by the crease, cut and 3D face. Between the observed ends
// a curved relief follows its original sampled shape.
function lidPoint(x: number, y: number, t: number, [drop, start, gap]: number[]) {
    const inset = t < .35 ? 0 : Math.min(2, t);
    const lift = .75 - drop;
    const side = lift + inset - .5;
    const dust = lift + 2 * inset - 1;
    const trim = t >= 1 ? .5 : 0;
    const edge = t >= 3 ? 1.51987 : t >= 1.5 ? .71414 : .4;
    const clearance = t >= 3 ? .7 : t >= 1.5 ? .3 : .2;
    const radius = t >= 3 ? 2 : t >= 1.5 ? 1 : .5;
    const near = (u: number, v: number) => Math.abs(u - v) < .00001;
    if (y >= 250) {
        const axis = [16,136.6,217.2,337.8].find(a => Math.abs(x-a) <= .50001);
        if (axis !== undefined) {
            const offset = Math.abs(x-axis);
            const scaled = offset <= .40001 ? offset * edge / .4 : edge + (offset-.4)*(radius-edge)/.1;
            x = axis + Math.sign(x-axis)*scaled;
        } else if (near(x,417.9)) x -= trim;
        if (y <= 255.75001) y += .2 - clearance;
        else if (y < 256.25) {
            if (y < 255.95) y += (.2-clearance)*(255.95-y)/.2;
            else y += (radius-clearance-.3)*(y-255.95)/.3;
        } else if (near(y,256.25)) y += radius-clearance-.3;
        return { x, y:y+lift };
    }
    if (x < 15) return { x, y:y+side };
    if (x <= 136.60001 && y < 20) {
        if (x >= 16.49999 && x <= 26.50001 && (x < 23 || y < 12)) x += t-.5;
        if (x >= 126.09999 && x <= 136.10001 && (x > 130 || y < 12)) x -= t-.5;
        if (y >= 14.24999 && y < 14.99999) y += lift;
    } else if (y < 20) {
        x += (x < 277.5 ? 1 : -1)*(2*inset-1);
        y += inset-.5;
    } else if (x <= 136.60001) {
        y += near(y,94.85) ? lift : side;
    } else if (x < 138 && y > 95) {
        const portion = Math.min(1,(x-136.6)/(137.66533-136.6));
        x += (start-137.66533)*portion;
        y += side+(dust-side)*portion;
    } else {
        if (x > 410) x -= trim;
        if (x >= 190 && x <= 216.90001) x -= gap-.3;
        if (x >= 338.09999 && x < 365) x += gap-.3;
        if (near(x,218.2) || near(x,336.8)) x += (x < 277.5 ? 1 : -1)*(2*inset-1);
        y += near(y,95.35) ? side : dust;
    }
    return {x, y};
}

// Measurements at the two mirrored roof gusset ends. Coordinates are in
// sheet mm including the 0.5 mm change to the left wall on flutes.
const roofTips: Record<number, [number,number]> = {
    20:[125.37344,70.28718],26:[125.40035,70.31086],27:[125.40035,70.33086],
    32:[125.40035,70.43086],33:[125.40035,70.45086],35:[125.40035,70.49086],
    42:[125.42725,70.53455],46:[125.42725,70.61455],55:[125.45416,70.69824],
    100:[125.03487,71.30930],120:[125.06178,71.61299],150:[125.11559,72.02036],
    300:[125.38464,74.05724],
};

// Interpolate along a straight span between measured feature anchors.
// The outer intervals translate by the displacement at the nearest anchor.
function spans(v:number, stops:[number,number][]) {
    if (v <= stops[0][0]) return v + stops[0][1] - stops[0][0];
    for(let i=1;i<stops.length;i++) {
        const [a,p]=stops[i-1], [b,q]=stops[i];
        if(v<=b) return p + (v-a)*(q-p)/(b-a);
    }
    const [a,p]=stops[stops.length-1];
    return v+p-a;
}

function roofPoint(x:number, y:number, t:number, tip:[number,number]) {
    const trim=t>=1?.5:0, rise=2*(t-.5);
    const base=250.36443363276517;
    const edge=t>=3?1.51987:t>=1.5?.71414:.4;
    const clearance=t>=3?.7:t>=1.5?.3:.2;
    const r=t>=3?2:t>=1.5?1:.5;
    if (Math.abs(y-70.69455)<.0001) {
        const offset=x>250?181.2:0;
        return {x:offset+(x-offset<150.4?tip[0]:300.8-2*trim-tip[0]),y:tip[1]};
    }
    const right=x>=361.89999;
    if(y>base-1 && t>=1.5) {
        for(const a of [120.1,180.7,301.3]){
            if (Math.abs(x-a)<=.50001) {
                x=a+Math.sign(x-a)*spans(Math.abs(x-a),[[0,0],[.4,edge],[.5,r]]);
                break;
            }
        }
    }
    if (right && y>240 && y<base-.01) y+=.5-Math.min(2,t);
    else if (y>base-1 && y<base+2) y=base+spans(y-base,[[-.2,-clearance],[0,0],[.3,r-clearance]]);
    if (x>=59.8-.00001) x-=trim;
    if (y>=31.29999) y+=rise;
    return {x,y};
}

function tonguePoint(x:number, y:number, t:number) {
    const paper=t<.8;
    const rise=paper?1-2*t/3:t>=3?2-t:0;
    const slot=paper?(t<.4?.5:1):t>=4?2:1.5;
    const reach=853+2*t;
    const wing=reach-slot;
    const arc=25+rise/2;
    const clearance=t>=4?.8:t>=3?.7:.2;
    const radius=t>=4?2.5:t>=3?2:.5;
    const edge=Math.sqrt(radius*radius-(radius-clearance)**2);
    if (y<100) {
        if (x>820) {
            x=spans(x,[[854.5,wing],[856,reach],[857.5,reach+slot],[879.5,wing+arc]]);
            y=spans(y,[[0,0],[21,arc-4],[25,arc],[48.5,50+rise-slot],[50,50+rise]]);
        } else if (x<50) {
            x=spans(x,[[45,45],[46.5,45+slot]]);
            y=spans(y,[[0,0],[49.5,51-slot],[51,51]]);
        } else {
            const pivot=x<398?347:x<600?449:751;
            const side=pivot===449?-1:1;
            const u=(x-pivot)*side;
            if (u >= -25.01 && u<=2) {
                const shoulder=t>=3 ? slot : Math.sqrt(Math.max(0,slot*slot-(slot+rise-1)**2));
                x=pivot+side*spans(u,[[-25,-25+rise],[-23.5,slot-arc],[-1.5,-slot],[0,0],
                    [Math.SQRT2,shoulder],[1.5,slot]]);
                y=spans(y,[[0,0],[21,arc-4],[25,arc],[48.5,50+rise-slot],[50,50+rise],[51,51],[51.5,50+rise+slot]]);
            } else {
                const sign=x<196 || (x>398 && x<600)?1:-1;
                x+=sign*rise;
            }
        }
    } else {
        const axis=[45,347,449,751].find(a=>Math.abs(x-a)<=1.00001);
        const foot=(x>347 && x<449) || x>751;
        if(axis!==undefined) {
            x=axis+Math.sign(x-axis)*spans(Math.abs(x-axis),[[0,0],[Math.sqrt(.51),edge],[1,radius]]);
        } else if(x>=850) x=reach;
        else if(x>790) x+=reach-856+edge-Math.sqrt(.51);
        else if(x>480 && x<720) x+=(x<600?1:-1)*((paper?t/2:radius)-1);
        else if(x>80 && x<310) x+=(x<196?1:-1)*(radius-1);
        if (y<=204.20001) y=spans(y,[[191,191+.3-clearance],[203.2,203.5-clearance],[203.5,203.5],[204.2,203.5+radius-clearance]]);
        else if(foot) y+=radius-1;
        y+=rise;
    }
    return {x,y};
}

// 111070 Manufacture. The locking tongue is narrowed by half the caliper
// on paper, and by the radius of the rounded side joint on the flutes.
function buckleRadius(t: number) {
    return t >= 3.75 ? 2.5 : t >= 3 ? 2 : t >= 1.5 ? 1 : .5;
}

function bucklePoint(x:number,y:number,t:number) {
    const trim=t>=1?.5:0;
    const radius=buckleRadius(t);
    const gap=t>=3.75?.8:t>=3?.7:t>=1.5?.3:.2;
    const inset=Math.sqrt(radius**2-(radius-gap)**2);
    const delta=radius-.5;
    if(x>=650) return {x:x-trim,y};
    if(y<340) return {x,y};
    const axis=[25,225.6,346.2,546.8].find(a=>Math.abs(x-a)<=.50001);
    if(axis!==undefined) {
        x=axis+Math.sign(x-axis)*spans(Math.abs(x-axis),[[0,0],[.4,inset],[.5,radius]]);
        y=spans(y,[[350.1,350.3-gap],[350.3,350.3],[350.6,350.3+radius-gap],[434.6,434.6]]);
    } else if(x<1) y+=.2-gap;
    else if(x>400 && x<500) x+=(x<446.5?1:-1)*((t>=1?radius:t/2)-.25);
    else if(x<200) x+=(x<125?1:-1)*delta;
    else if(x>590 || (x>275 && x<300)){
        const right=x>590;
        if(right) x-=trim;
        if(y<411) y+=delta;
        else x+=(right?-1:1)*delta*Math.tan(Math.PI/12);
    }
    return {x,y};
}

// 111070. The flute-specific 5 mm print margin wraps the full glue tab.
// The paper drawing uses its archived 3 mm offset. The four corrugated
// radii move the buckle shoulders and the adjacent inside joins together.
// Normalised to the cut origin for the measured size only.
const buckleFluteMargins: Record<number, string> = {
    0.5: 'M-1.2941,101.8691 L20,96.16337 L20,3 Q20,-0.31371,22.34314,-2.65685 Q24.68629,-5,28,-5 L222.60001,-5 Q225.91371,-5,228.25685,-2.65685 Q230.60001,-0.3137,230.60001,3 L230.60001,95 L671.40002,95 L671.40002,352.36621 L611.67535,412.28894 L615.28302,425.75299 Q616.68701,430.9928,613.38477,435.29639 Q610.08252,439.60001,604.65784,439.60001 L542.29999,439.60001 L542.29999,361.43332 L490.79999,412.67838 L490.79999,428.60001 Q490.79999,433.15628,487.57812,436.37814 Q484.35626,439.60001,479.79999,439.60001 L413.20001,439.60001 Q408.64371,439.60001,405.42184,436.37814 Q402.20001,433.15631,402.20001,428.60001 L402.20001,412.67834 L350.70001,361.43329 L350.70001,439.60001 L287.34216,439.60001 Q281.91757,439.60001,278.6153,435.29642 Q275.31302,430.9928,276.71698,425.75302 L280.32751,412.27826 L230.10001,361.54764 L230.10001,439.60001 L171.10001,439.60001 Q166.54367,439.60001,163.32181,436.37814 Q160.10001,433.15634,160.10001,428.60001 L160.10001,415.60001 L90.5,415.60001 L90.5,428.60001 Q90.5,433.15631,87.27817,436.37814 Q84.0563,439.60001,79.5,439.60001 L20.5,439.60001 L20.5,354.07062 L-5,347.23792 L-5,102.8621 L-1.2941,101.8691 Z',
    1: 'M-1.2941,101.8691 L20,96.16337 L20,3 Q20,-0.31371,22.34314,-2.65685 Q24.68629,-5,28,-5 L222.60001,-5 Q225.91371,-5,228.25685,-2.65685 Q230.60001,-0.3137,230.60001,3 L230.60001,95 L671.40002,95 L671.40002,352.35419 L611.67181,412.7757 L615.14905,425.75299 Q616.55298,430.99277,613.25073,435.29639 Q609.94849,439.60001,604.52386,439.60001 L542.79999,439.60001 L542.79999,360.6019 L490.29999,412.68283 L490.29999,428.60001 Q490.29999,433.15628,487.07812,436.37814 Q483.85626,439.60001,479.29999,439.60001 L413.70001,439.60001 Q409.14368,439.60001,405.92181,436.37814 Q402.70001,433.15634,402.70001,428.60001 L402.70001,412.68283 L350.20001,360.60245 L350.20001,439.60001 L287.47614,439.60001 Q282.05151,439.60001,278.74924,435.29642 Q275.44696,430.9928,276.85095,425.75299 L280.33331,412.75665 L229.60001,360.81931 L229.60001,439.60001 L170.60001,439.60001 Q166.04369,439.60001,162.82182,436.37814 Q159.60001,433.15631,159.60001,428.60001 L159.60001,415.60001 L91,415.60001 L91,428.60001 Q91,433.15631,87.77817,436.37814 Q84.5563,439.60001,80,439.60001 L21,439.60001 L21,354.10458 L-5,347.13791 L-5,102.8621 L-1.2941,101.8691 Z',
    2: 'M-1.2941,101.8691 L20,96.16337 L20,3 Q20,-0.31371,22.34314,-2.65685 Q24.68629,-5,28,-5 L222.60001,-5 Q225.91371,-5,228.25685,-2.65685 Q230.60001,-0.3137,230.60001,3 L230.60001,95 L671.40002,95 L671.40002,352.33047 L611.66486,413.74969 L614.8811,425.75299 Q616.2851,430.9928,612.98285,435.29639 Q609.6806,439.60001,604.25592,439.60001 L543.79999,439.60001 L543.79999,358.79538 L489.29999,412.6875 L489.29999,428.60001 Q489.29999,433.15631,486.07816,436.37814 Q482.85629,439.60001,478.29999,439.60001 L414.70001,439.60001 Q410.14371,439.60001,406.92184,436.37814 Q403.70001,433.15631,403.70001,428.60001 L403.70001,412.6875 L349.20001,358.79538 L349.20001,439.60001 L287.74408,439.60001 Q282.31949,439.60001,279.01721,435.29642 Q275.71494,430.9928,277.1189,425.75302 L280.34604,413.70914 L228.60001,359.12851 L228.60001,439.60001 L169.60001,439.60001 Q165.04369,439.60001,161.82182,436.37814 Q158.60001,433.15631,158.60001,428.60001 L158.60001,415.60001 L92,415.60001 L92,428.60001 Q92,433.15631,88.77817,436.37814 Q85.5563,439.60001,81,439.60001 L22,439.60001 L22,353.97253 L-5,346.73792 L-5,102.8621 L-1.2941,101.8691 Z',
    2.5: 'M-1.2940954,101.8691 L20,96.163368 L20,3 Q20,-0.31370878,22.343145,-2.6568542 Q24.686291,-5,28,-5 L222.60001,-5 Q225.91371,-5,228.25685,-2.6568542 Q230.60001,-0.31369925,230.60001,3 L230.60001,95 L671.40002,95 L671.40002,352.31879 L611.66138,414.23688 L614.74713,425.75299 Q616.15106,430.99277,612.84882,435.29639 Q609.54657,439.60001,604.12195,439.60001 L544.29999,439.60001 L544.29999,357.97867 L488.79999,412.69202 L488.79999,428.60001 Q488.79999,433.15628,485.57812,436.37814 Q482.35626,439.60001,477.79999,439.60001 L415.20001,439.60001 Q410.64368,439.60001,407.42181,436.37814 Q404.20001,433.15634,404.20001,428.60001 L404.20001,412.69202 L348.70001,357.97867 L348.70001,439.60001 L287.87805,439.60001 Q282.45346,439.59998,279.15118,435.29636 Q275.84891,430.99274,277.2529,425.75299 L280.35172,414.18799 L228.10001,358.332 L228.10001,439.60001 L169.10001,439.60001 Q164.54369,439.60001,161.32182,436.37814 Q158.10001,433.15631,158.10001,428.60001 L158.10001,415.60001 L92.5,415.60001 L92.5,428.60001 Q92.5,433.15631,89.278168,436.37814 Q86.056305,439.60001,81.5,439.60001 L22.5,439.60001 L22.5,354.00653 L-5,346.63791 L-5,102.8621 L-1.2940954,101.8691 Z',
};

// 111080. The 45-degree locking fold moves normal to its axis by half
// the board difference. The free tip moves farther than the size label.
function autoPoint(x:number,y:number,t:number) {
    const shift=(t-.5)/Math.SQRT2;
    // The outer margin reaches the glue seam. Its two diagonal entries
    // follow the corresponding locking cuts, preserving the 3 mm offset.
    if(y>430) y-=shift;
    else if(Math.abs(y-393.6)<.0001 && (Math.abs(x-164.011)<.001 || Math.abs(x-485.211)<.001)) x+=shift;
    else if(Math.abs(y-337.34785)<.0001) { x+=shift/2; y+=shift/2; }
    else if(Math.abs(y-390.6)<.00001 && (Math.abs(x-165.25355)<.0001 || Math.abs(x-486.45355)<.0001)) x+=shift;
    return {x,y};
}

export function measuredGiftTuck(params: BoxParams, data: Drawing) {
    if (!params.flapSizes?.standard ||
        Object.entries(params.flapSizes).some(([k,v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const { L, W, D, t } = dims(params);
    if (Math.max(Math.abs(L - data.length), Math.abs(W - data.width), Math.abs(D - data.height)) > .000001) return;
    const tongue = params.style === 'tuck-tongue-inserts';
    const lid = params.style === 'tuck-lid';
    const roof = params.style === 'tuck-roof-type';
    const automatic = params.style === 'tuck-auto-lock-bottom';
    const factory = Math.abs(t - (tongue ? 1.5 : .5)) < 1e-6;
    const grade = lid ? lidGrades[Math.round(t*100)] : undefined;
    const measuredLid = grade && Math.abs(Math.round(t*100)/100-t)<1e-6 ? grade : undefined;
    const stock=Math.round(t*100);
    const named=Math.abs(stock/100-t)<1e-6;
    const roofTip=roof && named ? roofTips[stock] : undefined;
    // At the upper limit of both custom papers the editor switches to
    // the 1.5 mm slot and 25 mm arc shared with N-flute.
    const thickPaper = stock === 80 && (params.measuredEditorStock === 'white-custom' || params.measuredEditorStock === 'kraft-custom');
    const tongueGrade=tongue && named && (thickPaper || stock===50 || stock===400 || !!roofTips[stock]) && !factory;
    // 111070 permits C at 3.5–4 mm and BE at exactly 4 mm at this size.
    const thickBuckle = (params.measuredEditorStock === 'corrugated-c' && t >= 3.5 && t <= 4)
        || (params.measuredEditorStock === 'corrugated-be' && t === 4);
    const buckleGrade = params.style === 'tuck-bottom-buckles' && (thickBuckle || (named && !!roofTips[stock]));
    const autoGrade=automatic && named && !!roofTips[stock] && stock<50;
    if (!factory && !autoGrade && !buckleGrade && !measuredLid && !roofTip && !tongueGrade && (automatic || (tongue ? t < 1.1 || t > 2 : t < .8 || t > 3))) return;

    // Origin and orientation refer to the archived drawing, lower left in mm.
    // The four corrugated trims preserve the vertical body creases. On
    // 110810 the seam is wider by two boards and only the side feet change.
    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const points = data.points.map(([u, v]) => {
        let x = u - 30, y = data.top - v;
        if (autoGrade) return autoPoint(x,y,stock/100);
        if (buckleGrade) return bucklePoint(x, y, thickBuckle ? t : stock / 100);
        if (roofTip) return roofPoint(x,y,stock/100,roofTip);
        if (tongueGrade) return tonguePoint(x,y,stock/100);
        if (measuredLid) return lidPoint(x, y, Math.round(t*100)/100, measuredLid);
        if (!factory) {
            if (tongue) {
                x += 2 * (t - 1.5) * clamp((x - 820) / 20);
                if (t < 1.5) y -= .5 * (1.5 - t) / .4 * clamp((y - 276.5) / 9);
            } else if (lid) {
                x -= .5 * clamp((x - 395) / 10);
                y -= (t - .75) * clamp((y - 30) / 55);
            } else if (roof) {
                x -= .5 * clamp((x - 365) / 8);
                y += 2 * (t - .5) * clamp((y - 30.3) / (data.top - 269.9 - 30.3));
            } else {
                x -= .5 * clamp((x - 635) / 20);
            }
        }
        return { x, y };
    });
    const outline = (indices: number[]) => indices.map(i => points[i]);
    const folds = data.folds.map(outline);
    const panels: Panel[] = data.panels.map(face => ({
        id: face.name, name: face.name, side: 'outside', polygon: outline(face.polygon),
        foldAngle: face.angle, foldStage: [face.stage[0], face.stage[1]],
        ...(face.parent ? { parentId: face.parent, hinge: hinge(folds[face.fold][0], folds[face.fold][1]) } : {}),
        ...(face.holes.length ? { holes: face.holes.map(outline) } : {}),
    }));
    if ((roof || lid || tongue) && (factory || roof || measuredLid || tongueGrade)) foldProfile(params.style, panels, folds);
    const nativeBleed = tongue || ((measuredLid || roofTip || buckleGrade) && t >= 1) ? 5 : 3;
    const manual = params.flapSizes.bleed;
    const bleed = manual === undefined ? nativeBleed : Math.max(0, Math.min(15, manual * (params.unit === 'mm' ? 1 : 25.4)));
    const result = buildDielineResult(panels, { bleed });
    const path = (indices: number[]) => outline(indices).map(({x, y}, i) =>
        (i ? 'L' : 'M') + ' ' + x.toFixed(6) + ' ' + y.toFixed(6)).join(' ');
    return {
        ...result,
        // 111080 measures to the straight edge of the first flap. The longer
        // auto-lock tips still determine the cut bounds and export page.
        ...(automatic && (factory || autoGrade)
            ? { editorHeight: { mm: 426.6, labelMm: 426.6, anchor: 'top-left' as const } }
            : {}),
        cutPath: data.cuts.map(path).join(' '),
        creasePaths: data.folds.map(path),
        // 110810 deliberately excludes the glue tab from its 5 mm bleed.
        ...(automatic || params.style === 'tuck-bottom-buckles' ? { dxfBleed: bleed > 0 } : {}),
        bleedPath: bleed !== nativeBleed || measuredLid || roofTip || tongueGrade ? result.bleedPath
            : buckleGrade && t >= 1 ? buckleFluteMargins[buckleRadius(t)]
            : data.bleeds.map(path).join(' '),
    };
}
