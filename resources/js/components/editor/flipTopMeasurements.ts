import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'gableGlue' | 'gableGT' | 'gableSnap' | 'gableS1' | 'gableK3' | 'gableMT' | 'gableMR' | 'gableBleed' | 'gableHandle' | 'gableMating' | 'gableHR' | 'gableBR' | 'gableRY' | 'gableHX';
type Detail = { key: Key; label: string; value: number; unit: string; children?: Detail[]; reference?: boolean };
export function flipTopDetails(params: BoxParams) {
    const ref = (key: Key, label: string, mm: number, children?: Detail[]): Detail => ({ key, label, value: round(fromMm(mm, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit, children, reference: true });
    return [
        ref('gableGlue', 'Body folded flaps', 49, [ref('gableGT', 'NX', 7), ref('gableSnap', 'NY', 2.5), ref('gableS1', 'NT', 8)]),
        ref('gableHandle', 'Lid', 49, [ref('gableHR', 'TT', 7)]),
        ref('gableMating', 'Main locking tabs and slots', 166, [ref('gableK3', 'SL2', 45), ref('gableMT', 'SL3', 72), ref('gableMR', 'SW1', 5.5), ref('gableBR', 'SW2', 9), ref('gableRY', 'SD', 3), ref('gableHX', 'SD1', 15.5)]),
        ref('gableBleed', 'Bleed', 3),
    ];
}
export function flipTopMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const panel = (id: string) => result.panels.find(p => p.id === id);
    const bb = panel('base'), lid = panel('lid'), tab = panel('lid-front-tab'), lf = panel('base-left'), rf = panel('base-right'), front = panel('front');
    const upperLeft = panel('front-left'), upperRight = panel('front-right'), midLeft = panel('back-left');
    if (!bb || !lid || !tab || !lf || !rf || !front || !upperLeft || !upperRight || !midLeft) return [];
    const b = (p: Pt[]) => bounds([p]);
    const base = b(bb.polygon), top = b(lid.polygon), lock = b(tab.polygon), left = b(lf.polygon), right = b(rf.polygon), lowerLeft = b(panel('lid-left')?.polygon ?? lf.polygon);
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
    const details=flipTopDetails(params), opened=details.filter(d=>groups.includes(d.key));
    const shown=opened.length?opened.flatMap(d=>[d,...(d.children??[])]):focus?details.flatMap(d=>[d,...(d.children??[])]).filter(d=>d.key===focus):details;
    return shown.map(d=>({...marks[d.key],key:d.key,text:`${d.value} ${d.unit}`}));
}
