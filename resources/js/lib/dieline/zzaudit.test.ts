import { it } from 'vitest';
import { generateDieline } from './index';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
const R: [string, any, number[]][] = [
 ['0312 hsc', {style:'half-slotted',s:[304,304,244]}, [1260,397]],
 ['five panel', {style:'five-panel-folder',s:[300,200,50]}, [400,527.25]],
 ['self-lock paper', {style:'self-lock-tray',s:[300,200,60]}, [542.46,443]],
 ['self-lock flute', {style:'self-lock-tray',s:[300,200,60]}, [551,453]],
 ['0447 tuck top', {style:'hinged-lid-tray',s:[300,200,70]}, [487,609]],
 ['four corner', {style:'four-corner-tray',s:[305,202,61]}, [427,324]],
 ['bakery', {style:'hinged-lid-tray',s:[200,150,51],o:{window:true}}, [409.6,748.1]],
 ['burger', {style:'burger',s:[103,107,73]}, [196,373.33]],
 ['insert', {style:'insert',s:[300,200,60]}, [420,320]],
 ['display', {style:'display',s:[312,202,101]}, [404,629]],
 ['open tray', {style:'tray',s:[306,201,51.5]}, [815,304]],
 ['flip top', {style:'flip-top',s:[380,290,57]}, [495,751.5]],
 ['drawer', {style:'drawer',s:[250,179,44]}, [727,555]],
 ['gable', {style:'gable',s:[300,150,180],o:{window:true}}, [944.5,446.6]],
 ['bag', {style:'shopping-bag',s:[220,80,280]}, [619.74,380]],
 ['sleeve', {style:'sleeve',s:[55,9,105]}, [135,105]],
 ['popcorn', {style:'popcorn',s:[64,64,106]}, [319.49,170.84]],
 ['folder', {style:'folder',s:[228.6,304.8,100]}, [517.2,406.8]],
 ['mailer', {style:'mailer',s:[315,202,62]}, [576,590]],
 ['carry handle', {style:'carry-handle',s:[203,150,52]}, [453,553]],
 ['hexagon', {style:'polygon',s:[120.6,120.6,161.6],o:{sides:6}}, [737.6,607.87]],
 ['octagon', {style:'polygon',s:[120.6,120.6,161.6],o:{sides:8}}, [980.3,772.41]],
 ['auto lock', {style:'reverse-tuck',s:[120.6,60.6,161.6],o:{bottom:'auto-lock'}}, [0,0]],
];
it('audit', () => {
  for (const [n, d, ref] of R) {
    const row: string[] = [];
    for (const t of [0.27, 0.35, 0.4, 0.5, 0.8, 1, 1.5, 2, 3]) {
      try {
        const p: any = { style: d.style, length: d.s[0], width: d.s[1], depth: d.s[2], thickness: t, unit: 'mm', construction: t > 1 ? 'corrugated' : 'folding', options: d.o };
        const r = generateDieline(p);
        const off = [r.overallSize.width - ref[0], r.overallSize.height - ref[1]];
        const lab = pickBasicDimensions(r, 'outside', p).map((x) => +x.valueMm.toFixed(2)).join('/');
        row.push(`${t}: ${off.map((v) => v.toFixed(2)).join(',')} [${lab}]`);
      } catch (e: any) { row.push(t + ': ' + e.message.slice(0, 40)); }
    }
    console.log('## ' + n + ' asked ' + d.s.join('x') + '\n' + row.join('\n'));
  }
});
