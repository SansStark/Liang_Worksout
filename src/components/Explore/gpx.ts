export type Position = [number, number];
export type Sample = { xy: Position; elevation: number | null };
export type Point = Sample & { distance: number; start: boolean };
export type Trail = ReturnType<typeof measure>;

function metres([x, y]: Position, [u, v]: Position) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((v - y) * rad) / 2) ** 2 +
    Math.cos(y * rad) * Math.cos(v * rad) * Math.sin(((u - x) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function measure(name: string, segments: Sample[][]) {
  const points: Point[] = [];
  let distance = 0,
    up = 0,
    down = 0,
    low = Infinity,
    high = -Infinity,
    missing = 0;
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity;
  for (const segment of segments) {
    if (segment.length < 2) continue;
    let anchor: number | null = null;
    segment.forEach(({ xy, elevation }, i) => {
      const [lon, lat] = xy;
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      north = Math.max(north, lat);
      south = Math.min(south, lat);
      if (i) distance += metres(segment[i - 1].xy, xy);
      if (elevation === null) {
        missing++;
        anchor = null;
      } else {
        low = Math.min(low, elevation);
        high = Math.max(high, elevation);
        // Ignore small fluctuations until a 3 m change, closing each elevation run at its end.
        const delta: number = anchor === null ? 0 : elevation - anchor;
        if (
          anchor === null ||
          Math.abs(delta) >= 3 ||
          segment[i + 1]?.elevation == null
        ) {
          up += Math.max(0, delta);
          down += Math.max(0, -delta);
          anchor = elevation;
        }
      }
      points.push({ xy, elevation, distance, start: i === 0 });
    });
  }
  if (!distance)
    throw new Error('没有可绘制的轨迹，请选择含连续轨迹点的 GPX 文件。');
  return {
    name,
    points,
    distance,
    up,
    down,
    low,
    high,
    missing,
    bounds: [west, south, east, north] as [number, number, number, number],
  };
}

function numeric(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function parseGPX(xml: string, filename: string) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('不支持带有文档类型声明的 GPX。');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  if (root.localName !== 'gpx' || doc.querySelector('parsererror'))
    throw new Error('文件格式有误，请重新导出 GPX。');
  const children = (el: Element, tag: string) =>
    Array.from(el.children).filter((c) => c.localName === tag);
  const nameOf = (el?: Element) =>
    el && children(el, 'name')[0]?.textContent?.trim();
  const tracks = children(root, 'trk');
  const routes = children(root, 'rte');
  function read(elements: Element[], tag: string) {
    const segments: Sample[][] = [];
    for (const el of elements) {
      let segment: Sample[] = [];
      for (const pt of children(el, tag)) {
        const lon = numeric(pt.getAttribute('lon')),
          lat = numeric(pt.getAttribute('lat'));
        if (
          lon === null ||
          lat === null ||
          Math.abs(lon) > 180 ||
          Math.abs(lat) > 90
        ) {
          if (segment.length > 1) segments.push(segment);
          segment = [];
          continue;
        }
        segment.push({
          xy: [lon, lat],
          elevation: numeric(children(pt, 'ele')[0]?.textContent),
        });
      }
      if (segment.length > 1) segments.push(segment);
    }
    return segments;
  }
  const segments = read(
    tracks.flatMap((t) => children(t, 'trkseg')),
    'trkpt'
  );
  const name =
    nameOf(segments.length ? tracks[0] : routes[0]) ||
    nameOf(children(root, 'metadata')[0]) ||
    filename.replace(/\.gpx$/i, '') ||
    '未命名路线';
  return measure(name, segments.length ? segments : read(routes, 'rtept'));
}

// Distance is cumulative across segments; skip the gap itself, including during playback.
export function pointAt(points: Point[], distance: number) {
  let left = 0,
    right = points.length - 1;
  while (left < right) {
    const mid = (left + right) >>> 1;
    if (points[mid].distance < distance) left = mid + 1;
    else right = mid;
  }
  const b = points[left],
    a = points[left - 1];
  if (!a || b.start || distance >= b.distance || b.distance === a.distance)
    return b;
  const t = (distance - a.distance) / (b.distance - a.distance);
  const lerp = (x: number, y: number) => x + t * (y - x);
  return {
    distance,
    xy: [lerp(a.xy[0], b.xy[0]), lerp(a.xy[1], b.xy[1])] as Position,
    elevation:
      a.elevation === null || b.elevation === null
        ? null
        : lerp(a.elevation, b.elevation),
  };
}

export const km = (m: number) => (m / 1000).toFixed(2);
