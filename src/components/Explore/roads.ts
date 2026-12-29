import { overpass, region } from './overpass';
import type { Point, Position, Trail } from './gpx';

export const roadKinds = {
  stairs: ['台阶', '#ff6877'],
  fire: ['防火道', '#ffb849'],
  wild: ['疑似野路', '#cb92ff'],
  path: ['步道 / 小径', '#64e3a3'],
  track: ['农林道', '#e3cb83'],
  road: ['一般道路', '#66c4ff'],
  unknown: ['未确定', '#bac4cd'],
} as const;
export type RoadKind = keyof typeof roadKinds;
type Tags = Record<string, string>;
type Node = { lon: number; lat: number };
type Way = { tags: Tags; geometry: (Node | null)[] };
type Evidence = { kind: RoadKind; reason: string; restricted: boolean };
export type RoadPart = Evidence & {
  number: number;
  from: number;
  to: number;
  points: Point[];
  bounds: Trail['bounds'];
};
export type RoadResult = {
  parts: RoadPart[];
  totals: Record<RoadKind, number>;
};

export function classify(tags: Tags): Evidence {
  const h = tags.highway;
  const restricted = ['no', 'private'].includes(tags.foot || tags.access);
  const evidence = (kind: RoadKind, reason: string) => ({
    kind,
    reason,
    restricted,
  });
  if (h === 'steps') return evidence('stairs', '地图标注为台阶');
  const fireName = [tags.name, tags['name:zh'], tags['name:en']].find(
    (n) => n && /防火(?:通道|道路|道|公路|路)|\bfire road\b/i.test(n)
  );
  if (fireName) return evidence('fire', '道路名称含防火用途 · ' + fireName);
  if (h === 'track') return evidence('track', '农林作业道，防火用途未确认');
  if (['path', 'footway', 'bridleway', 'pedestrian', 'cycleway'].includes(h)) {
    const hard = /^(paved|asphalt|concrete.*|paving_stones|sett|tiles)$/.test(
      tags.surface
    );
    if (!hard && (h === 'path' || h === 'footway')) {
      if (tags.informal === 'yes')
        return evidence('wild', '推测 · 地图标注为非正式小径');
      if (['bad', 'horrible', 'no'].includes(tags.trail_visibility))
        return evidence('wild', '推测 · 地图标注为路径难辨');
    }
    if (h === 'cycleway') return evidence('path', '自行车道');
    if (hard) return evidence('path', '已铺装步道');
    if (
      [
        'dirt',
        'earth',
        'ground',
        'rock',
        'stone',
        'gravel',
        'unpaved',
        'mud',
        'grass',
        'sand',
      ].includes(tags.surface)
    )
      return evidence('path', '土石或未铺装小径');
    return evidence('path', '步道标注，路面不详');
  }
  return evidence(
    'road',
    h === 'service' ? '服务道路，用途未确认' : '地图标注为普通道路'
  );
}

const unknown = (reason: string): Evidence => ({
  kind: 'unknown',
  reason,
  restricted: false,
});
const missing = unknown('未匹配到方向一致的近邻道路');
const conflict = unknown('多条邻近道路，无法区分');
const sparse = unknown('轨迹点相距过远，无法判断');
const cell = 50;
const tolerance = 16;

type Edge = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  length: number;
  info: Evidence;
};

// Index just the cells traversed by this GPX. Incoming road geometry stays local.
export function matchRoads(trail: Trail, ways: Way[]): RoadResult {
  const [west, south, east, north] = trail.bounds;
  const scale = 111195 * Math.cos(((south + north) * Math.PI) / 360);
  const project = ([lon, lat]: Position): Position => [
    (lon - west) * scale,
    (lat - south) * 111195,
  ];
  const bins = new Map<string, Edge[]>();
  const key = (x: number, y: number) =>
    Math.floor(x / cell) + ',' + Math.floor(y / cell);
  const parts: RoadPart[] = [];
  const totals = Object.fromEntries(
    Object.keys(roadKinds).map((k) => [k, 0])
  ) as Record<RoadKind, number>;
  function sampleEdges(visit: (a: Point, b: Point, large: boolean) => void) {
    for (let i = 1; i < trail.points.length; i++) {
      const a = trail.points[i - 1],
        b = trail.points[i];
      const distance = b.distance - a.distance;
      if (b.start || distance <= 0) continue;
      if (distance > 150) {
        visit(a, b, true);
        continue;
      }
      const count = Math.ceil(distance / 12);
      let prior = a;
      for (let n = 1; n <= count; n++) {
        const t = n / count;
        const lerp = (x: number, y: number) => x + (y - x) * t;
        const p: Point =
          n === count
            ? b
            : {
                distance: lerp(a.distance, b.distance),
                xy: [lerp(a.xy[0], b.xy[0]), lerp(a.xy[1], b.xy[1])],
                start: false,
                elevation:
                  a.elevation === null || b.elevation === null
                    ? null
                    : lerp(a.elevation, b.elevation),
              };
        visit(prior, p, false);
        prior = p;
      }
    }
  }
  function sampleKey(a: Point, b: Point) {
    const [x, y] = project(a.xy),
      [u, v] = project(b.xy);
    return key((x + u) / 2, (y + v) / 2);
  }
  sampleEdges((a, b, large) => {
    if (!large) bins.set(sampleKey(a, b), []);
  });
  const [maxX, maxY] = project([east, north]);
  for (const way of ways) {
    if (
      !way.tags?.highway ||
      way.tags.area === 'yes' ||
      !Array.isArray(way.geometry)
    )
      continue;
    const info = classify(way.tags);
    for (let i = 1; i < way.geometry.length; i++) {
      const a = way.geometry[i - 1],
        b = way.geometry[i];
      if (!a || !b) continue;
      const [x, y] = project([a.lon, a.lat]),
        [u, v] = project([b.lon, b.lat]);
      const dx = u - x,
        dy = v - y,
        length = Math.hypot(dx, dy);
      if (!Number.isFinite(length) || length < 0.1) continue;
      const edge = { x, y, dx, dy, length, info };
      const left = Math.max(0, Math.floor((Math.min(x, u) - tolerance) / cell));
      const bottom = Math.max(
        0,
        Math.floor((Math.min(y, v) - tolerance) / cell)
      );
      const right = Math.floor(
        Math.min(maxX, Math.max(x, u) + tolerance) / cell
      );
      const top = Math.floor(Math.min(maxY, Math.max(y, v) + tolerance) / cell);
      for (let col = left; col <= right; col++)
        for (let row = bottom; row <= top; row++)
          bins.get(col + ',' + row)?.push(edge);
    }
  }

  function nearest(a: Point, b: Point): Evidence {
    const [x, y] = project(a.xy),
      [u, v] = project(b.xy);
    const ax = u - x,
      ay = v - y,
      len = Math.hypot(ax, ay);
    if (len < 0.01) return missing;
    let best = Infinity,
      second = Infinity,
      match = missing;
    for (const e of bins.get(sampleKey(a, b)) ?? []) {
      const cosine = Math.abs(ax * e.dx + ay * e.dy) / (len * e.length);
      if (cosine < 0.82) continue;
      const mx = (x + u) / 2 - e.x,
        my = (y + v) / 2 - e.y;
      const along = (mx * e.dx + my * e.dy) / e.length;
      if (along < -5 || along > e.length + 5) continue;
      const t = Math.max(0, Math.min(1, along / e.length));
      const offset = Math.hypot(mx - t * e.dx, my - t * e.dy);
      if (offset > tolerance) continue;
      const score = offset + 20 * (1 - cosine);
      const different =
        e.info.kind !== match.kind || e.info.restricted !== match.restricted;
      if (score < best) {
        if (different) second = best;
        best = score;
        match = e.info;
      } else if (different) second = Math.min(second, score);
    }
    return second - best < 4 ? conflict : match;
  }
  sampleEdges((a, b, large) => {
    const info = large ? sparse : nearest(a, b);
    totals[info.kind] += b.distance - a.distance;
    const prior = parts[parts.length - 1];
    if (
      !prior ||
      a.start ||
      prior.points[prior.points.length - 1] !== a ||
      prior.reason !== info.reason ||
      prior.restricted !== info.restricted
    ) {
      parts.push({
        ...info,
        number: parts.length + 1,
        from: a.distance,
        to: b.distance,
        points: [a, b],
        bounds: [
          Math.min(a.xy[0], b.xy[0]),
          Math.min(a.xy[1], b.xy[1]),
          Math.max(a.xy[0], b.xy[0]),
          Math.max(a.xy[1], b.xy[1]),
        ],
      });
    } else {
      prior.points.push(b);
      prior.to = b.distance;
      const box = prior.bounds;
      box[0] = Math.min(box[0], b.xy[0]);
      box[1] = Math.min(box[1], b.xy[1]);
      box[2] = Math.max(box[2], b.xy[0]);
      box[3] = Math.max(box[3], b.xy[1]);
    }
  });
  return { parts, totals };
}

export function roadQuery(bounds: Trail['bounds']) {
  return (
    '[out:json][timeout:25][maxsize:67108864];way["highway"~"^(steps|path|footway|track|bridleway|pedestrian|cycleway|service|residential|unclassified|tertiary|secondary|primary|living_street)$"](' +
    region(bounds, 0.001) +
    ');out tags geom;'
  );
}

export async function queryRoads(trail: Trail, signal: AbortSignal) {
  return matchRoads(
    trail,
    await overpass<Way>(roadQuery(trail.bounds), signal, '路网')
  );
}
