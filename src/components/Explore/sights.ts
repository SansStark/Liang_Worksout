import type { Position, Trail } from './gpx';
import { overpass, region } from './overpass';

const labels: Record<string, Record<string, string>> = {
  natural: {
    peak: '山峰',
    volcano: '火山',
    saddle: '山口',
    cave_entrance: '洞口',
    spring: '泉水',
    rock: '岩石',
    arch: '天然拱门',
  },
  waterway: { waterfall: '瀑布' },
  water: { lake: '湖泊', reservoir: '水库' },
  historic: {
    monument: '纪念建筑',
    memorial: '纪念地',
    ruins: '遗址',
    archaeological_site: '古迹',
    castle: '城堡',
    fort: '要塞',
    city_gate: '城门',
  },
  amenity: { place_of_worship: '宗教建筑' },
  'tower:type': { observation: '观景塔' },
  tourism: {
    viewpoint: '观景点',
    museum: '博物馆',
    gallery: '美术馆',
    attraction: '景点',
  },
  leisure: { park: '公园', garden: '花园' },
};
type Coordinate = { lon: number; lat: number };
type Element = {
  type: 'node' | 'way' | 'relation';
  id: number;
  tags: Record<string, string>;
  center?: Coordinate;
  lon?: number;
  lat?: number;
};
export type Sight = {
  id: string;
  name: string;
  kind: string;
  xy: Position;
  off: number;
  distance: number;
  near: Position;
  area: boolean;
};
export const ranges = [100, 300, 500];
const maxRange = Math.max(...ranges);
const metre = 111195;
const longitudeScale = (lat: number) => metre * Math.cos((lat * Math.PI) / 180);

export function sightQuery(bounds: Trail['bounds']) {
  const padding = (maxRange + 10) / metre;
  const latitude = Math.max(Math.abs(bounds[1]), Math.abs(bounds[3])) + padding;
  const box = region(
    bounds,
    padding,
    (maxRange + 10) / longitudeScale(latitude)
  );
  const filters = Object.entries(labels)
    .map(
      ([key, values]) =>
        'nwr["' +
        key +
        '"~"^(' +
        Object.keys(values).join('|') +
        ')$"][~"^name(:zh|:zh-Hans|:en)?$"~"."](' +
        box +
        ');'
    )
    .join('');
  return (
    '[out:json][timeout:25][maxsize:67108864];(' +
    filters +
    ');out body center;'
  );
}

// Find the nearest position on a continuous GPX edge, not just the closest recorded point.
export function matchSights(trail: Trail, elements: Element[]): Sight[] {
  const {
    points,
    bounds: [west, south, , north],
  } = trail;
  const scale = longitudeScale((north + south) / 2);
  const project = ([x, y]: Position): Position => [
    (x - west) * scale,
    (y - south) * metre,
  ];
  const projected = points.map((p) => project(p.xy));
  const groups = new Map<string, Sight[]>();
  for (const el of elements) {
    const tags = el.tags;
    const name = (
      tags?.['name:zh-Hans'] ||
      tags?.['name:zh'] ||
      tags?.name ||
      tags?.['name:en']
    )?.trim();
    const { lon, lat } = el.center ?? el;
    if (
      !name ||
      typeof lon !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(lon + lat)
    )
      continue;
    if (
      !['node', 'way', 'relation'].includes(el.type) ||
      !Number.isSafeInteger(el.id)
    )
      continue;
    const kind = Object.entries(labels)
      .map(([key, values]) => values[tags[key]])
      .find((v) => typeof v === 'string');
    if (!kind) continue;
    const xy: Position = [lon, lat],
      [x, y] = project(xy);
    let best: Sight | null = null;
    let limit = maxRange * maxRange;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      if (b.start || b.distance === a.distance) continue;
      const [x0, y0] = projected[i - 1],
        [x1, y1] = projected[i];
      if (
        x < Math.min(x0, x1) - maxRange ||
        x > Math.max(x0, x1) + maxRange ||
        y < Math.min(y0, y1) - maxRange ||
        y > Math.max(y0, y1) + maxRange
      )
        continue;
      const dx = x1 - x0,
        dy = y1 - y0;
      const fraction = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy);
      const t = Math.max(0, Math.min(1, fraction));
      const squared = (x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2;
      if (squared > limit || (best && squared === limit)) continue;
      limit = squared;
      best = {
        id: el.type + '/' + el.id,
        name,
        kind,
        xy,
        off: Math.sqrt(squared),
        area: !!el.center,
        distance: a.distance + t * (b.distance - a.distance),
        near: [
          a.xy[0] + t * (b.xy[0] - a.xy[0]),
          a.xy[1] + t * (b.xy[1] - a.xy[1]),
        ],
      };
    }
    if (!best) continue;
    const key = name.replace(/\s/g, '').toLowerCase();
    const entries = groups.get(key) ?? [];
    const same = entries.findIndex(
      (p) => Math.hypot((p.xy[0] - lon) * scale, (p.xy[1] - lat) * metre) < 40
    );
    if (same === -1) entries.push(best);
    else if (entries[same].area && !best.area) entries[same] = best;
    groups.set(key, entries);
  }
  return Array.from(groups.values())
    .flat()
    .sort((a, b) => a.distance - b.distance || a.off - b.off);
}

export async function querySights(trail: Trail, signal: AbortSignal) {
  return matchSights(
    trail,
    await overpass<Element>(sightQuery(trail.bounds), signal, '景点')
  );
}
