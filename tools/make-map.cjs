#!/usr/bin/env node
/* One-off generator for data/journey-map.json — the country outlines drawn
   behind the Journey section. You only need to re-run it to change the area
   the map covers (edit BOUNDS below).

   Source data: Natural Earth (public domain), as packaged by world-atlas:
     https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json

   Usage:  node tools/make-map.cjs path/to/countries-50m.json */

'use strict';

const fs = require('fs');
const path = require('path');

// Area shown, in degrees. The map is drawn in a Mercator projection.
const BOUNDS = { west: -16, east: 30, south: 33, north: 55 };
const WIDTH = 1000;      // drawing units; the SVG scales to its container
const TOLERANCE = 0.8;   // outline simplification, in drawing units
const MIN_AREA = 10;     // drop islands smaller than this (square units)

const src = process.argv[2];
if (!src) { console.error('usage: node tools/make-map.cjs countries-50m.json'); process.exit(1); }
const topo = JSON.parse(fs.readFileSync(src, 'utf8'));

const merc = lat => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180 / Math.PI;
const scale = WIDTH / (BOUNDS.east - BOUNDS.west);
const top = merc(BOUNDS.north);
const HEIGHT = Math.round((top - merc(BOUNDS.south)) * scale);
const project = ([lon, lat]) => [(lon - BOUNDS.west) * scale, (top - merc(Math.max(-85, Math.min(85, lat)))) * scale];

// Douglas–Peucker, keeping both endpoints.
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/* Decode the delta-encoded arcs, project them, and simplify each arc once —
   neighbouring countries share arcs, so their common border stays identical. */
const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
const arcs = topo.arcs.map(arc => {
  let x = 0, y = 0;
  const pts = arc.map(([dx, dy]) => { x += dx; y += dy; return project([x * sx + tx, y * sy + ty]); });
  return simplify(pts, TOLERANCE);
});

function ring(indices) {
  const out = [];
  for (const i of indices) {
    const pts = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
    for (let k = out.length ? 1 : 0; k < pts.length; k++) out.push(pts[k]);
  }
  return out;
}

// Sutherland–Hodgman clip to a box a little larger than the view, so the cut
// edges fall outside the visible area.
const PAD = 12;
const edges = [
  [p => p[0] >= -PAD, (a, b) => [-PAD, a[1] + (b[1] - a[1]) * (-PAD - a[0]) / (b[0] - a[0])]],
  [p => p[0] <= WIDTH + PAD, (a, b) => [WIDTH + PAD, a[1] + (b[1] - a[1]) * (WIDTH + PAD - a[0]) / (b[0] - a[0])]],
  [p => p[1] >= -PAD, (a, b) => [a[0] + (b[0] - a[0]) * (-PAD - a[1]) / (b[1] - a[1]), -PAD]],
  [p => p[1] <= HEIGHT + PAD, (a, b) => [a[0] + (b[0] - a[0]) * (HEIGHT + PAD - a[1]) / (b[1] - a[1]), HEIGHT + PAD]]
];
function clip(pts) {
  for (const [inside, cut] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i], prev = pts[(i + pts.length - 1) % pts.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (inside(prev)) out.push(cut(prev, cur));
    }
    pts = out;
    if (!pts.length) break;
  }
  return pts;
}

function area(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

const num = n => String(Math.round(n * 10) / 10);
const countries = {};
let points = 0;
for (const g of topo.objects.countries.geometries) {
  const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
  let d = '';
  for (const poly of polys) {
    // Outer ring only: no country in view has a hole worth drawing.
    const pts = clip(ring(poly[0]));
    if (pts.length < 3 || area(pts) < MIN_AREA) continue;
    points += pts.length;
    d += 'M' + pts.map(p => num(p[0]) + ' ' + num(p[1])).join('L') + 'Z';
  }
  if (d) countries[g.properties.name] = d;
}

const out = { bounds: BOUNDS, width: WIDTH, height: HEIGHT, countries };
const file = path.join(__dirname, '..', 'data', 'journey-map.json');
fs.writeFileSync(file, JSON.stringify(out) + '\n');
console.log('Wrote ' + file + ' — ' + Object.keys(countries).length + ' countries, ' +
  points + ' points, ' + fs.statSync(file).size + ' bytes, ' + WIDTH + '×' + HEIGHT + '.');
