import type { FeatureCollection, Position } from 'geojson';
import type { RPGeometry } from '@/static/run_countries';

// Fit the activity to a 320 × 160 SVG with a 10px margin. Avoid spread
// arguments here because a single activity can contain thousands of points.
function project(lines: Position[][]) {
  const paths: [number, number][][] = [];
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  let previous: number | undefined;
  for (const line of lines) {
    let path: [number, number][] = [];
    for (const [lng, lat] of line) {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
        path = [];
        continue;
      }
      // Unwrap longitude across the antimeridian before fitting the bounds.
      const x: number = lng + 360 * Math.round(((previous ?? lng) - lng) / 360);
      previous = x;
      const y =
        (-Math.asinh(
          Math.tan((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)
        ) *
          180) /
        Math.PI;
      path.push([x, y]);
      if (path.length === 1) continue;
      if (path.length === 2) paths.push(path);
      const [prevX, prevY] = path[path.length - 2];
      left = Math.min(left, prevX, x);
      right = Math.max(right, prevX, x);
      top = Math.min(top, prevY, y);
      bottom = Math.max(bottom, prevY, y);
    }
  }
  if (!paths.length || (left === right && top === bottom)) return [];
  const scale = Math.min(300 / (right - left), 140 / (bottom - top));
  return paths.map((path) =>
    path
      .map(
        ([x, y]) =>
          (160 + (x - (left + right) / 2) * scale).toFixed(1) +
          ',' +
          (80 + (y - (top + bottom) / 2) * scale).toFixed(1)
      )
      .join(' ')
  );
}

// geoJsonForRuns emits adjacent segments for each activity, newest first.
// Draw them with separate polylines so GPS gaps stay visible in the preview.
export function previewLine({ features }: FeatureCollection<RPGeometry>) {
  for (let i = 0; i < features.length; i++) {
    const { properties, geometry } = features[i];
    if (geometry.type !== 'LineString' || properties?.activityType === 'Flight')
      continue;
    const lines = [geometry.coordinates];
    const id = properties?.runId;
    while (id != null && features[i + 1]?.properties?.runId === id) {
      const next = features[++i];
      if (
        next.geometry.type === 'LineString' &&
        next.properties?.activityType !== 'Flight'
      )
        lines.push(next.geometry.coordinates);
    }
    const paths = project(lines);
    if (paths.length) return { paths, color: properties?.color || '#0d9488' };
  }
  return null;
}
