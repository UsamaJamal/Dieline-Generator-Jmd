"""Offline reference validation and coverage. No remote calls."""
import csv
import json
from pathlib import Path
import xml.etree.ElementTree as ET
from exact_sheet import CACHE, SECTIONS, inputs, references, render, parse_path

def check():
    models = json.loads(SECTIONS.read_text())
    axes = json.loads(SECTIONS.with_name('audit25Axes.json').read_text())
    refs = {g['rid']: g for g in references()}
    totals = {}
    for key, g in refs.items():
        svg, bounds = render(g)
        layers = ET.fromstring(svg)
        totals[key] = bounds, {p.attrib['id']: parse_path(p.attrib['d']).length() for p in layers}
    for q in axes:
        rid = q['svgSource']
        size, lengths = totals[rid]
        if any(abs(a-b) > .005 for a,b in zip(size,q['sheet'])):
            raise ValueError(('bounds',rid))
        if any(abs(lengths[k]-v) > .02 for k,v in zip(('cut','crease','bleed'),q['pathLengths'])):
            raise ValueError(('layer lengths',rid))
    with (CACHE/'stock-coverage.csv').open('w') as out:
        writer = csv.writer(out)
        writer.writerow(['model','stock','thickness_mm','bleed_mm','base_reference','custom_reference_count','custom_LxWxH_mm','custom_request_ids'])
        for m,model in models.items():
            for t,p in model['calipers'].items():
                query = inputs(m,model['size'],float(t),p['bleedMm'])
                base = next((g['rid'] for g in refs.values() if g['input']==query),'')
                custom = {tuple(g['input'][k] for k in ('length','width','height')):g['rid'] for g in refs.values()
                          if g['input']!=query and all(g['input'].get(k)==query[k] for k in ('modelId','thickness','sizeType','bleed')) and not g['input'].get('dielineParams')}
                for stock in p['stocks']:
                    writer.writerow([m,stock,t,p['bleedMm'],base,len(custom),' | '.join('x'.join(map(str,s)) for s in custom),' | '.join(custom.values())])
    print(len(refs),'references rendered,',len(axes),'bounds and layer length checks passed')

if __name__=='__main__':
    check()
