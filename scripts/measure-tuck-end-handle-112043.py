#!/usr/bin/env python3
"""
Measures the flap sizes and positions of Pacdora 112043 (tuck end box with handle) off its own DXF exports and writes
resources/js/lib/dieline/reference/tuck-end-handle-112043.json. It reads the reference files only, never our generator.

    python3 -I scripts/measure-tuck-end-handle-112043.py

Run from the repository root. Layers: cuts, folds, bleeds; LINE, ARC and SPLINE entities; mm, y up.
"""
import glob, hashlib, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = os.path.join(ROOT, 'resources/js/fixtures/dielines')
OUT = os.path.join(ROOT, 'resources/js/lib/dieline/reference/tuck-end-handle-112043.json')



# --- DXF entities ---
def read(path):
    lines = open(path, encoding='utf8', errors='replace').read().split('\n')
    pairs = [(lines[i].strip(), lines[i+1].strip()) for i in range(0, len(lines)-1, 2)]
    # find ENTITIES
    ents = []; i = 0; insec = False; cur = None
    while i < len(pairs):
        c, v = pairs[i]
        if c == '2' and v == 'ENTITIES' and pairs[i-1] == ('0','SECTION'): insec = True; i += 1; continue
        if insec:
            if c == '0':
                if cur: ents.append(cur)
                if v == 'ENDSEC': break
                cur = {'type': v, 'codes': []}
            elif cur is not None:
                cur['codes'].append((c, v))
        i += 1
    out = []
    for e in ents:
        d = {'type': e['type']}
        codes = e['codes']
        d['layer'] = next((v for c, v in codes if c == '8'), None)
        if e['type'] == 'LINE':
            g = {c: float(v) for c, v in codes if c in ('10','20','11','21')}
            d['a'] = (g['10'], g['20']); d['b'] = (g['11'], g['21'])
        elif e['type'] == 'ARC':
            g = {c: float(v) for c, v in codes if c in ('10','20','40','50','51')}
            d['c'] = (g['10'], g['20']); d['r'] = g['40']; d['a0'] = g['50']; d['a1'] = g['51']
        elif e['type'] == 'SPLINE':
            xs = [float(v) for c, v in codes if c == '10']; ys = [float(v) for c, v in codes if c == '20']
            d['cp'] = list(zip(xs, ys)); d['deg'] = next(int(v) for c, v in codes if c == '71')
            d['knots'] = [float(v) for c, v in codes if c == '40']
            d['w'] = [float(v) for c, v in codes if c == '41']
        else:
            d['codes'] = codes
        out.append(d)
    return out


# --- entity ends and chains ---
def ends(e):
    if e['type']=='LINE': return e['a'], e['b']
    if e['type']=='ARC':
        c, r = e['c'], e['r']
        p = lambda a: (c[0]+r*math.cos(math.radians(a)), c[1]+r*math.sin(math.radians(a)))
        return p(e['a0']), p(e['a1'])
    if e['type']=='SPLINE': return e['cp'][0], e['cp'][-1]
def chains(ents):
    items = [(e, *ends(e)) for e in ents]
    used = [False]*len(items); out = []
    close = lambda p, q: abs(p[0]-q[0]) < 2e-3 and abs(p[1]-q[1]) < 2e-3
    for i in range(len(items)):
        if used[i]: continue
        used[i] = True; ch = [(items[i][0], items[i][1], items[i][2])]
        grew = True
        while grew:
            grew = False
            for j in range(len(items)):
                if used[j]: continue
                e, a, b = items[j]
                tail = ch[-1][2]; head = ch[0][1]
                if close(a, tail): ch.append((e, a, b)); used[j] = True; grew = True
                elif close(b, tail): ch.append((e, b, a)); used[j] = True; grew = True
                elif close(b, head): ch.insert(0, (e, a, b)); used[j] = True; grew = True
                elif close(a, head): ch.insert(0, (e, b, a)); used[j] = True; grew = True
        out.append(ch)
    return out
def desc(e, a, b, ox, oy):
    s = '%8.4f,%8.4f -> %8.4f,%8.4f' % (a[0]-ox, a[1]-oy, b[0]-ox, b[1]-oy)
    if e['type']=='ARC': s += '  ARC c=%.4f,%.4f r=%.4f %.3f..%.3f' % (e['c'][0]-ox, e['c'][1]-oy, e['r'], e['a0'], e['a1'])
    if e['type']=='SPLINE': s += '  Q ctrl %.4f,%.4f' % (e['cp'][1][0]-ox, e['cp'][1][1]-oy)
    return s


# --- named measures of one file ---
def measure(f):
    E = read(f)
    cuts=[e for e in E if e['layer']=='cuts']; folds=[e for e in E if e['layer']=='folds']; bl=[e for e in E if e['layer']=='bleeds']
    pts=[p for e in cuts for p in ends(e)]
    ox=min(p[0] for p in pts); oy=min(p[1] for p in pts)
    W_=max(p[0] for p in pts)-ox; H_=max(p[1] for p in pts)-oy
    def n(p): return (round(p[0]-ox,4), round(p[1]-oy,4))
    fl=[(n(e['a']),n(e['b'])) for e in folds]
    vert=[l for l in fl if abs(l[0][0]-l[1][0])<1e-6]; hor=[l for l in fl if abs(l[0][1]-l[1][1])<1e-6]
    # wall creases: long verticals
    longv=sorted(vert,key=lambda l:-abs(l[0][1]-l[1][1]))[:4]
    xs=sorted(l[0][0] for l in longv)
    x1,x2,x3,x4=xs; x5=W_
    yB=min(l[0][1] for l in hor)
    ys=sorted(set(l[0][1] for l in hor))
    yT=[y for y in ys if y>yB+1][0]
    yC=[y for y in ys if y>yT+1][0]; yTh=ys[-1]
    m={}
    m['sheet']=(round(W_,3),round(H_,3)); m['L']=round(x2-x1,3); m['W']=round(x3-x2,3); m['L3']=round(x4-x3,3); m['W4']=round(x5-x4,3); m['H']=round(yT-yB,3)
    m['x1']=x1
    # glue fold
    gl=[l for l in longv if l[0][0]==x1][0]; gy=sorted([gl[0][1],gl[1][1]])
    m['glueFold']=(round(gy[0]-yB,3), round(yT-gy[1],3))
    cp=[(n(a),n(b),e) for e in cuts for a,b in [ends(e)]]
    allp=[p for a,b,e in cp for p in (a,b)]
    left=[p for p in allp if p[0]<x1-1e-6]
    gf=[p for p in left if p[1]<yT-1e-3]; tb=[p for p in left if p[1]>yT+1e-3]
    m['glueW']=round(x1-min(p[0] for p in gf),3); m['glueY']=sorted(set(round(p[1]-yB,3) for p in gf))
    m['tabW']=round(x1-min(p[0] for p in tb),3); m['tabY']=sorted(set(round(p[1]-yT,3) for p in tb))
    yR=max(p[1] for p in allp if x1-1e-6<=p[0]<=x2+1e-6 and p[1] > yT)
    m['roof']=round(yR-yT,3); m['ridge']=round(yC-yR,3); m['tuck']=round(H_-yC,3)
    # gusset notch
    g=[p for p in allp if x2+1e-3<p[0]<x3-1e-3 and p[1]>yT]
    m['notch']=round(min(p[1] for p in g)-yT,4); m['reach']=round(min(p[0] for p in g)-x2,4)
    g4=[p for p in allp if x4+1e-3<p[0]<x5-1e-3 and p[1]>yT]
    m['reach4']=(round(min(p[0] for p in g4)-x4,4), round(x5-max(p[0] for p in g4),4))
    # arcs
    arcs=[e for e in cuts if e['type']=='ARC']
    def na(e): return (round(e['c'][0]-ox,4), round(e['c'][1]-oy,4), e['r'], e['a0'], e['a1'])
    A=[na(e) for e in arcs]
    tk=[a for a in A if a[1]>yC and x3<a[0]<x4 and abs(a[0]-(x3+x4)/2)>1]
    m['tuckR']=sorted(set(a[2] for a in tk)); m['tuckArcY']=sorted(set(round(H_-a[1],3) for a in tk)); m['tuckArcX']=sorted(round(a[0]-x3,4) for a in tk)
    th=[a for a in A if abs(a[0]-(x3+x4)/2)<1e-3 and a[1]>yC]
    m['thumb']=[(a[2], round(H_-a[1],3), a[3], a[4]) for a in th]; m['thumbFoldY']=round(H_-yTh,3)
    # chains for slots and slit
    ch=chains(cuts)
    slots=[]; slit=None
    for c in ch:
        P=[n(p) for e,a,b in c for p in (a,b)]
        closed=abs(c[0][1][0]-c[-1][2][0])<2e-3 and abs(c[0][1][1]-c[-1][2][1])<2e-3
        if len(c)==8 and closed:
            bx=(min(p[0] for p in P),max(p[0] for p in P)); by=(min(p[1] for p in P),max(p[1] for p in P))
            r=[e['r'] for e,a,b in c if e['type']=='ARC'][0]
            panel = 1 if bx[1]<x2 else 3
            base = x1 if panel==1 else x3
            slots.append((panel, round(bx[0]-base,4), round(bx[1]-bx[0],4), round(by[0]-yT,4), round(by[1]-by[0],4), r))
        elif len(c)==3 and not closed:
            slit=[(round(p[0]-x1,4), round(p[1]-yT,4)) for p in [n(c[0][1]), n(c[0][2]), n(c[1][2]), n(c[2][2])]]
        elif len(c)==1 and not closed and c[0][0]['type']=='LINE':
            slit=[(round(p[0]-x1,4), round(p[1]-yT,4)) for p in [n(c[0][1]), n(c[0][2])]]
    m['slots']=sorted(slots); m['slit']=slit
    # bottom
    rel=[a for a in A if a[2]<1.01 and a[1]<yB+0.1]
    m['relief']=sorted(set((a[2], round(yB-a[1],4)) for a in rel)); m['reliefArcs']=sorted(set((round(a[0],3), a[3], a[4]) for a in rel))
    m['bottomFolds']=sorted([(round(min(l[0][0],l[1][0]),3), round(max(l[0][0],l[1][0]),3)) for l in hor if l[0][1]==yB])
    m['yB']=round(yB,4)
    def region(a,b): return [p for p in allp if a-0.6<=p[0]<=b+0.6 and p[1]<yB-0.05]
    for name,a,b in [('b1',x1,x2),('b2',x2,x3),('b3',x3,x4),('b4',x4,x5)]:
        R=region(a,b)
        m[name]=dict(x=(round(min(p[0] for p in R)-a,4), round(b-max(p[0] for p in R),4)), depth=round(yB-min(p[1] for p in R),4),
            pts=[(round(p[0]-a,3), round(yB-p[1],3)) for p in sorted(set(R))])
    barcs=[a for a in A if a[2]>1.01 and a[1]<yB]
    m['bottomR']=sorted(set(a[2] for a in barcs))
    # bleed
    bp=[p for e in bl for p in ends(e)]
    m['bleed']=(round(ox-min(p[0] for p in bp),3), round(max(p[0] for p in bp)-ox-W_,3), round(oy-min(p[1] for p in bp),3), round(max(p[1] for p in bp)-oy-H_,3))
    m['counts']=(len(cuts),len(folds),len(bl))
    m['folds']=sorted(fl)
    return m


# --- the reference file ---
def total(ents, layer):
    s=0
    for e in ents:
        if e['layer']!=layer: continue
        if e['type']=='LINE': s+=math.dist(e['a'],e['b'])
        elif e['type']=='ARC': s+=e['r']*math.radians((e['a1']-e['a0'])%360)
        else: raise Exception(e['type'])
    return round(s, 3)
out = {
 "source": "https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-coffee-dieline-112043",
 "model": 112043,
 "date": "2026-12-23",
 "note": "Flap sizes and positions measured off Pacdora's own DXF exports (resources/js/fixtures/dielines/tuck-end-box-with-handle-112043-*-reference.dxf), one entry per file, mm. Nothing here comes from our generator. Positions are from the cut sheet's left and bottom edge; x1..x4 are the four long vertical creases. glueFold: the glue crease's ends above the bottom crease and below the roof crease. slots: [panel, left edge from the panel's left crease, width, foot above the roof crease, height, corner radius]. slit: its four points from the first wall's left crease and the roof crease. relief: [radius, centre below the bottom crease]. bottomDepth: how far each of the four bottom flaps reaches below the bottom crease, left to right. bottomCreases: where each bottom crease starts and ends. thumb: [radius, centre below the sheet's top edge]. bleed: margin past the cut sheet at left, right, bottom, top (left is past the roof glue tab or the glue flap, whichever is wider). cutLength, creaseLength: the lines and arcs of the cuts and folds layers added up; Pacdora's Info panel gives the same crease length and a cut length 0.87 to 0.89 mm shorter.",
 "files": {}
}
for f in sorted(glob.glob(F+"/tuck-end-box-with-handle-112043-*-reference.dxf")):
    m = measure(f); E = read(f)
    tag = re.search(r'112043-(.*)-reference', f).group(1)
    th = sorted(set((a[0], a[1]) for a in m['thumb']))
    assert len(th) == 1, th
    assert len(m['tuckR']) == 2 and m['tuckR'][0] == m['slots'][0][5] and len(m['bottomR']) == 1 and len(m['relief']) == 1, (m['tuckR'], m['bottomR'], m['relief'])
    out["files"][tag] = {
      "sha256": hashlib.sha256(open(f,'rb').read()).hexdigest(),
      "sheet": list(m['sheet']), "x": [round(v,4) for v in [m['x1'], m['x1']+m['L'], m['x1']+m['L']+m['W'], m['x1']+m['L']+m['W']+m['L3']]],
      "walls": [m['L'], m['W'], m['L3'], m['W4']], "height": m['H'], "bottomCrease": m['yB'],
      "glue": m['glueW'], "glueFold": list(m['glueFold']), "roofTab": m['tabW'],
      "roof": m['roof'], "ridge": m['ridge'], "tuck": m['tuck'], "tuckRadius": m['tuckR'][1],
      "notch": m['notch'], "reach": m['reach'], "reach4": list(m['reach4']),
      "thumb": list(th[0]), "thumbFold": m['thumbFoldY'],
      "slots": [list(s) for s in m['slots']], "slit": [list(p) for p in m['slit']],
      "relief": list(m['relief'][0]),
      "bottomDepth": [max(d for x, d in m[k]['pts'] if 0 <= x <= w) for k, w in zip(('b1','b2','b3','b4'), (m['L'], m['W'], m['L3'], m['W4']))], "bottomCreases": [list(c) for c in m['bottomFolds']],
      "bottomRadius": m['bottomR'][0], "bleed": list(m['bleed']), "creases": m['counts'][1], "cutLength": total(E, 'cuts'), "creaseLength": total(E, 'folds'),
    }
s = json.dumps(out, indent=1)
# keep each file's entry on few lines
s = re.sub(r'\[\s+([^\[\]]*?)\s+\]', lambda mm: '[' + re.sub(r'\s+', ' ', mm.group(1)) + ']', s)
open(OUT, 'w').write(s + '\n')
print(len(out['files']), 'files ->', os.path.relpath(OUT, ROOT))
