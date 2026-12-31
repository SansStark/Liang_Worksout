// Run from the project root. See docs/DATA.md for offline boundary inputs.
// No GPS data is sent to a service or written to the output index.
const fs = require('node:fs'),
  g = require('gcoord'),
  polyline = require('@mapbox/polyline');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const rows = read('src/static/activities.json');
const fixes = read('src/static/hikeRouteSegments.json');
const regions = [];
function add(f) {
  const {
    geometry: p,
    properties: { name },
  } = f;
  for (let [ring, ...holes] of p.type === 'Polygon'
    ? [p.coordinates]
    : p.coordinates) {
    const xs = ring.map((a) => a[0]),
      ys = ring.map((a) => a[1]);
    regions.push({
      name,
      ring,
      holes,
      w: Math.min(...xs),
      e: Math.max(...xs),
      s: Math.min(...ys),
      n: Math.max(...ys),
    });
  }
}
for (let code of [13, 21, 32, 51, 54, 63])
  read('.cache/yr-' + code + '0000.json').features.forEach(add);
read('src/components/Dashboard/assets/china-provinces.json')
  .features.filter((f) =>
    ['北京市', '重庆市', '天津市'].includes(f.properties.name)
  )
  .forEach(add);
function inside(x, y, ring) {
  let yes = false,
    [u, v] = ring.at(-1);
  for (const [a, b] of ring) {
    if (b > y != v > y && x < ((u - a) * (y - b)) / (v - b) + a) yes = !yes;
    u = a;
    v = b;
  }
  return yes;
}
function find([x, y]) {
  return regions.find(
    ({ w, s, e, n, ring, holes }) =>
      w <= x &&
      x <= e &&
      s <= y &&
      y <= n &&
      inside(x, y, ring) &&
      !holes.some((h) => inside(x, y, h))
  )?.name;
}

const cuts = read('src/static/routeBreaks.json');
function segments(a) {
  if (fixes[a.run_id])
    return fixes[a.run_id].map((line) => polyline.decode(line));
  const points = polyline.decode(a.summary_polyline),
    lines = [];
  let from = 0;
  for (const [i, edge] of cuts[a.run_id] ?? []) {
    if (i < from || polyline.encode(points.slice(i, i + 2)) !== edge)
      return [points];
    lines.push(points.slice(from, i + 1));
    from = i + 1;
  }
  lines.push(points.slice(from));
  return lines;
}
const grouped = {};

for (let a of rows) {
  if (
    !a.start_date_local.startsWith('2026-') ||
    !a.summary_polyline ||
    ['Train', 'RoadTrip', 'Flight'].includes(a.type)
  )
    continue;
  let hits = {};
  for (const points of segments(a)) {
    let last;
    for (const [lat, lng] of points) {
      let city = find(g.transform([lng, lat], g.WGS84, g.GCJ02)) || '?';
      let m = last
        ? Math.hypot(
            (lng - last[0]) * Math.cos((lat * Math.PI) / 180),
            lat - last[1]
          ) * 111
        : 0;
      if (m < 5 && last && last[2] === city) hits[city] = (hits[city] || 0) + m;
      last = [lng, lat, city];
    }
  }

  // Count the principal region even for a short walk. Require at least a
  // kilometre of local track to count another region near a boundary.
  const names = Object.keys(hits).filter((k) => k !== '?' && hits[k] > 0);
  if (!names.length) throw new Error('Unmatched track ' + a.run_id);
  const primary = names.reduce((a, b) => (hits[a] >= hits[b] ? a : b));
  for (const name of names) {
    if (name === primary || hits[name] >= 1)
      (grouped[name] ??= []).push(a.run_id);
  }
}
console.log(
  Object.entries(grouped)
    .map(([k, v]) => k + ' ' + v.length)
    .join('; ')
);
const file = 'src/components/Dashboard/review/places-2026.json';
require('prettier')
  .format(JSON.stringify(grouped), { parser: 'json' })
  .then((json) => fs.writeFileSync(file, json));
