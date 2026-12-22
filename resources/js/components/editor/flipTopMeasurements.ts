import { bounds, fromMm, generateDieline, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'gableGlue' | 'gableGT' | 'gableSnap' | 'gableS1' | 'gableK3' | 'gableMT' | 'gableMR' | 'gableBleed' | 'gableHandle' | 'gableMating' | 'gableHR' | 'gableBR' | 'gableRY' | 'gableHX';
type Detail = { key: Key; label: string; value: number; unit: string; children?: Detail[]; reference?: boolean };
export function flipTopDetails(params: BoxParams, sheet?: DielineResult) {
    // Only measured 151120 sheets have the separate receiver stem. The
    // catalogue labels describe the nominal slot before caliper allowance.
    const net = params.frontTab151120 && params.unit === 'mm' && params.length === 380 &&
        params.width === 290 && params.depth === 57 && params.thickness >= .2 && params.thickness <= 1
        ? sheet ?? generateDieline(params) : undefined;
    const front = net?.panels.find(panel => panel.id === 'front');
    const cuts = front?.slits;
    const tab = net?.panels.find(panel => panel.id === 'lid-front-tab')?.polygon;
    const corner = net?.panels.find(panel => panel.id === 'front-right')?.polygon;
    const measured = net && cuts?.length === 4 && tab && corner ? {
        ny: corner[2].y,
        length: 2 * tab[4].x - net.overallSize.width,
        slot: cuts[1].b.x - cuts[1].a.x + params.thickness,
        neck: tab[7].y - tab[6].y,
        wing: tab[8].x - tab[7].x,
        stem: cuts[3].a.y - cuts[3].b.y,
        bleed: net.bleed,
    } : undefined;
    const ref = (key: Key, label: string, mm: number, children?: Detail[]): Detail => ({ key, label, value: round(fromMm(mm, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit, children, reference: true });
    return [
        ref('gableGlue', 'Body folded flaps', 49, [ref('gableGT', 'NX', 7), ref('gableSnap', 'NY', measured?.ny ?? 2.5), ref('gableS1', 'NT', 8)]),
        ref('gableHandle', 'Lid', 49, [ref('gableHR', 'TT', 7)]),
        ref('gableMating', 'Main locking tabs and slots', measured?.length ?? 166, [ref('gableK3', 'SL2', 45), ref('gableMT', 'SL3', measured?.slot ?? 72), ref('gableMR', 'SW1', measured?.neck ?? 5.5), ref('gableBR', 'SW2', measured?.wing ?? 9), ref('gableRY', 'SD', 3), ref('gableHX', 'SD1', measured?.stem ?? 15.5)]),
        ref('gableBleed', 'Bleed', measured?.bleed ?? 3),
    ];
}
export function flipTopMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const panel = (id: string) => result.panels.find(p => p.id === id);
    const bb = panel('base'), lid = panel('lid'), tab = panel('lid-front-tab'), lf = panel('base-left'), rf = panel('base-right'), front = panel('front');
    const upperLeft = panel('front-left'), upperRight = panel('front-right'), midLeft = panel('back-left');
    if (!bb || !lid || !tab || !lf || !rf || !front || !upperLeft || !upperRight || !midLeft) return [];
    const b = (p: Pt[]) => bounds([p]);
    const base = b(bb.polygon), lock = b(tab.polygon), lowerLeft = b(panel('lid-left')?.polygon ?? lf.polygon);
    const ul = b(upperLeft.polygon), ur = b(upperRight.polygon), ml = b(midLeft.polygon);
    const font = Math.max(5, Math.max(result.overallSize.width,result.overallSize.height)*0.02);
    const flip = (p: Pt) => ({ x: side === 'inside' ? result.overallSize.width-p.x : p.x, y:p.y });
    const lead = (at: Pt,to: Pt): FlapMark => ({key:'gableGT',text:'',at:flip(at),to:flip(to)});
    const rule = (at: Pt,a: Pt,bp: Pt,key:Key): FlapMark => ({key,text:'',at:flip(at),line:{a:flip(a),b:flip(bp)}});
    const mid=(a:number,b:number)=>(a+b)/2;
    const marks: Record<Key, FlapMark> = {
      gableGlue: rule({x:ul.minX-font*3,y:ul.minY+font*2},{x:ul.minX,y:ul.minY},{x:ul.minX,y:ul.minY+49},'gableGlue'),
      // Pacdora NX (7 mm) sits beside the small left gusset between body panels.
      gableGT: rule({x:ml.minX-font*4,y:ml.minY+3.5},{x:ml.minX,y:ml.minY},{x:ml.minX,y:ml.minY+7},'gableGT'),
      // Pacdora's Lid 49 mm callout measures the short horizontal edge at the
      // lower lock tab, rather than the full height of the lid side panel.
      gableHandle: rule({x:lock.minX+24.5,y:lock.maxY+font},{x:lock.minX,y:lock.maxY},{x:lock.minX+49,y:lock.maxY},'gableHandle'),
      gableMating: rule({x:mid(lock.minX,lock.maxX),y:lock.maxY+font*1.5},{x:mid(lock.minX,lock.maxX)-83,y:lock.maxY+font*1.5},{x:mid(lock.minX,lock.maxX)+83,y:lock.maxY+font*1.5},'gableMating'),
      // NY and NT are called out from opposite top corners in Pacdora.
      gableSnap: lead({x:ur.maxX+font*1.2,y:ur.minY+font*0.5},{x:ur.maxX,y:ur.minY}),
      gableS1: lead({x:ul.minX-font*5,y:ul.minY+font*0.7},{x:ul.minX,y:ul.minY}),
      gableK3: lead({x:mid(lock.minX,lock.maxX)-115,y:lock.maxY+font*3.4},{x:mid(lock.minX,lock.maxX)-45,y:lock.maxY}),
      gableMT: rule({x:lowerLeft.minX-font,y:lowerLeft.maxY-35},{x:lowerLeft.minX,y:lowerLeft.maxY-72},{x:lowerLeft.minX,y:lowerLeft.maxY},'gableMT'),
      gableMR: lead({x:mid(lock.minX,lock.maxX)-65,y:lock.maxY+font*3.4},{x:mid(lock.minX,lock.maxX)-25,y:lock.maxY}),
      gableHR: lead({x:ml.minX-font*3,y:ml.minY+font*0.4},{x:ml.minX,y:ml.minY}),
      gableBR: lead({x:mid(lock.minX,lock.maxX)+65,y:lock.maxY+font*3.4},{x:mid(lock.minX,lock.maxX)+25,y:lock.maxY}),
      gableRY: lead({x:mid(lock.minX,lock.maxX),y:lock.maxY+font*4.8},{x:mid(lock.minX,lock.maxX),y:lock.maxY}),
      gableHX: rule({x:mid(front.slits?.[0]?.a.x ?? base.minX,front.slits?.[0]?.b.x ?? base.maxX),y:(front.slits?.[0]?.a.y ?? 0)-font},{x:front.slits?.[0]?.a.x ?? base.minX,y:front.slits?.[0]?.a.y ?? 0},{x:front.slits?.[0]?.b.x ?? base.maxX,y:front.slits?.[0]?.b.y ?? 0},'gableHX'),
      gableBleed: lead({x:base.maxX+font*2,y:base.maxY},{x:base.maxX,y:base.maxY}),
    };
    if (params.frontTab151120 && front.slits?.length === 4) {
        const [, slot, , stem] = front.slits;
        const right = tab.polygon[4].x;
        const left = result.overallSize.width - right;
        const y = lock.maxY + font * 1.5;
        marks.gableMating = rule({x: mid(left, right), y}, {x: left, y}, {x: right, y}, 'gableMating');
        marks.gableMT = rule({x: mid(slot.a.x, slot.b.x), y: slot.a.y + font}, slot.a, slot.b, 'gableMT');
        marks.gableHX = rule({x: stem.a.x, y: stem.b.y - font}, stem.a, stem.b, 'gableHX');
    }
    const details=flipTopDetails(params, result), opened=details.filter(d=>groups.includes(d.key));
    const shown=opened.length?opened.flatMap(d=>[d,...(d.children??[])]):focus?details.flatMap(d=>[d,...(d.children??[])]).filter(d=>d.key===focus):details;
    return shown.map(d=>({...marks[d.key],key:d.key,text:`${d.value} ${d.unit}`}));
}
