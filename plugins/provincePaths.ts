import type {
  FeatureCollection,
  Polygon,
  MultiPolygon,
  Position,
} from 'geojson';
import { projectProvince } from '../src/components/Dashboard/utils/projectProvince';

// Douglas–Peucker in SVG viewBox units. Keep subpixel islands as closed rings.
function simplify(
  points: Position[],
  first: number,
  last: number,
  output: Position[]
) {
  const [x, y] = points[first];
  const dx = points[last][0] - x,
    dy = points[last][1] - y;
  let best = 0.32,
    split = 0;
  for (let i = first + 1; i < last; i++) {
    const a = points[i][0] - x,
      b = points[i][1] - y;
    const t = Math.max(
      0,
      Math.min(1, (a * dx + b * dy) / (dx * dx + dy * dy || 1))
    );
    const dist = Math.hypot(a - dx * t, b - dy * t);
    if (dist > best) {
      split = i;
      best = dist;
    }
  }
  if (split) {
    simplify(points, first, split, output);
    simplify(points, split, last, output);
  } else output.push(points[first]);
}

function ringPath(ring: Position[]) {
  const points = ring.map(([x, y]) => projectProvince(x, y));
  const simple: Position[] = [];
  if (points.length < 3) return '';
  simplify(points, 0, points.length - 1, simple);
  const outline = simple.length < 3 ? points : simple;
  return (
    'M' +
    outline.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ') +
    'Z'
  );
}

export function provincePaths(data: FeatureCollection<Polygon | MultiPolygon>) {
  return data.features.map(({ properties, geometry }) => {
    const rings =
      geometry.type === 'Polygon'
        ? geometry.coordinates
        : geometry.coordinates.flat();
    return {
      name: properties?.name,
      adcode: properties?.adcode,
      path: rings.map(ringPath).join(''),
    };
  });
}
