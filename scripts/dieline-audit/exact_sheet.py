"""Pacdora reference sheets for audit 25. Requires svgpathtools. Offline by default."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import urllib.parse
import urllib.request
import uuid
from xml.sax.saxutils import quoteattr

from svgpathtools import parse_path

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / 'results/custom-25'
SECTIONS = ROOT / '../../resources/js/lib/dieline/reference/audit25Sections.json'


def number(v):
    if not math.isfinite(v) or v <= 0 or round(v, 2) != v:
        raise ValueError('Use positive mm values with at most two decimal places')
    return int(v) if int(v) == v else v


def inputs(model, dims, thickness, bleed):
    return dict(modelId=model, length=number(dims[0]), width=number(dims[1]),
                height=number(dims[2]), thickness=number(thickness),
                sizeType='die-cut', bleed=number(bleed))


def references():
    for pattern in ('svg-*.json', 'probes/svg-*.json', 'svg-holdout*/*.json', 'exact/*.json'):
        for f in sorted(CACHE.glob(pattern)):
            g = json.loads(f.read_text())
            if g.get('response') and 'cutline' in g['response']:
                yield g


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get_sheet(query, live=False):
    for g in references():
        if g['input'] == query:
            return g
    if not live:
        raise SystemExit('No exact cached reference. --live allows one paid SVG request.')
    url = 'https://api.pacdora.com/api/v2/open/v2/die-line/svgs?' + urllib.parse.urlencode(query)
    file = CACHE / 'exact' / (hashlib.sha256(url.encode()).hexdigest() + '.json')
    file.parent.mkdir(parents=True, exist_ok=True)
    headers = {'x-pacdora-appid': os.environ['PACDORA_APP_ID'],
               'x-pacdora-appkey': os.environ['PACDORA_APP_KEY']}
    # Persist the request ID before transmission so a retry reuses it.
    if not file.exists():
        with file.open('x') as stream:
            json.dump(dict(input=query, rid=str(uuid.uuid4())), stream)
    g = json.loads(file.read_text())
    if g.get('response'):
        return g
    headers['x-pacdora-request-id'] = g['rid']
    with urllib.request.build_opener(NoRedirect()).open(urllib.request.Request(url, headers=headers), timeout=45) as res:
        body = json.load(res)
    if body['code'] != 200 or not body.get('data'):
        raise SystemExit('API error ' + str(body['code']))
    g['response'] = body['data']
    temp = file.with_suffix('.tmp')
    temp.write_text(json.dumps(g))
    temp.replace(file)
    return g


def path(item):
    if isinstance(item, str):
        return item
    if isinstance(item, list):
        return ' '.join(map(path, item))
    cmd = item.get('mtd')
    if not cmd:
        return ''
    fields = {'M':'x y','L':'x y','Q':'cx cy x y','A':'rx ry ang arc dir x y','Z':''}
    return cmd + ' ' + ' '.join(str(abs(item[k]) if k in ('rx','ry') else item[k]) for k in fields[cmd].split())


def render(g):
    a = g['response']
    b = g['input']['bleed']
    cut = path([a['cutline'], a.get('holes') or []])
    crease = ' '.join('M{x1} {y1}L{x2} {y2}'.format(**p) for p in a['foldline'])
    bleed = path(a['bleedline'])
    if not all(s.strip() for s in (cut, crease, bleed)):
        raise ValueError('Incomplete reference layers')
    x, X, y, Y = parse_path(cut).bbox()
    u, U, v, V = parse_path(bleed).bbox()
    left, top = min(x,u-b)-1, min(y,v-b)-1
    w, h = max(X,U-b)+1-left, max(Y,V-b)+1-top
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="{left} {top} {w} {h}" fill="none" stroke-width=".2">
<path id="bleed" stroke="green" transform="translate({-b} {-b})" d={quoteattr(bleed)}/>
<path id="cut" stroke="blue" d={quoteattr(cut)}/>
<path id="crease" stroke="red" stroke-dasharray="2 1" d={quoteattr(crease)}/>
</svg>'''
    return svg, (X-x,Y-y)


if __name__ == '__main__':
    models = json.loads(SECTIONS.read_text())
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', choices=models)
    parser.add_argument('stock')
    parser.add_argument('dimensions', nargs=3, type=float, metavar='mm')
    parser.add_argument('--live', action='store_true', help='Allow one paid API call on a cache miss')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    matches = [(float(t), p['bleedMm']) for t,p in models[args.model]['calipers'].items() if args.stock in p['stocks']]
    if len(matches) != 1:
        parser.error('Stock missing or ambiguous for this model. Check the measured stock list.')
    ref = get_sheet(inputs(args.model, args.dimensions, *matches[0]), args.live)
    svg, size = render(ref)
    dest = args.output or CACHE / 'exact' / (ref['rid'] + '.svg')
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(svg)
    print(ref['input'], 'Cut bounds (mm)', size, 'Request', ref['rid'], dest)
