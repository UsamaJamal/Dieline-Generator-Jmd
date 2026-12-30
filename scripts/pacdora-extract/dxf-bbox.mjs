// Parse the geometry bounding box (overall sheet W x H, in mm) from a Pacdora
// DXF, per layer. Pacdora DXFs use layers `cuts`, `folds`, `bleeds`; the overall
// trim size is the `cuts` outline (the `bleeds` layer extends a few mm beyond it).
//
// We walk the DXF as (code,value) pairs, track each entity's layer (group code 8),
// and collect vertex coordinates (10/11 = X, 20/21 = Y) only for entities on the
// requested layer. Header placeholder extents (±1e20) are ignored by magnitude.
// Validated: 188260 @120x120x161 cuts -> ~374.5 x 635.75 mm (matches live editor).

export function dxfBBox(dxfText, layer = 'cuts') {
  const lines = dxfText.split(/\r?\n/);
  const xs = [];
  const ys = [];
  let curLayer = null;
  for (let i = 0; i < lines.length - 1; i += 2) {
    const code = lines[i].trim();
    const raw = lines[i + 1];
    if (code === '0') { curLayer = null; continue; }
    if (code === '8') { curLayer = raw.trim(); continue; }
    if (layer && curLayer !== layer) continue;
    const val = parseFloat(raw);
    if (Number.isNaN(val) || Math.abs(val) >= 100000) continue;
    if (code === '10' || code === '11') xs.push(val);
    else if (code === '20' || code === '21') ys.push(val);
  }
  if (!xs.length || !ys.length) return null;
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  return {
    layer: layer || 'all',
    width: +(xmax - xmin).toFixed(2),
    height: +(ymax - ymin).toFixed(2),
    xmin: +xmin.toFixed(2), xmax: +xmax.toFixed(2),
    ymin: +ymin.toFixed(2), ymax: +ymax.toFixed(2),
    vertices: xs.length,
  };
}
