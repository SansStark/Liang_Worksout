import * as polyline from '@mapbox/polyline';
import breaks from './routeBreaks.json';

const byId: Record<number, (string | number)[][]> = breaks;

export function splitRoute(id: number, encoded?: string | null) {
  const cuts = byId[id];
  if (!encoded || !cuts) return;
  const points = polyline.decode(encoded);
  const segments: string[] = [];
  let start = 0;
  for (const [index, edge] of cuts) {
    // A later sync may replace or simplify this route differently.
    if (
      typeof index !== 'number' ||
      index < start ||
      index + 2 > points.length ||
      polyline.encode(points.slice(index, index + 2)) !== edge
    )
      return;
    if (index > start)
      segments.push(polyline.encode(points.slice(start, index + 1)));
    start = index + 1;
  }
  if (points.length - start >= 2)
    segments.push(polyline.encode(points.slice(start)));
  return segments.length ? segments : undefined;
}
