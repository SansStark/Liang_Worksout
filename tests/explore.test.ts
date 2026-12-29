import assert from 'node:assert/strict';
import test from 'node:test';
import { matchSights, sightQuery } from '../src/components/Explore/sights';
import {
  classify,
  matchRoads,
  roadQuery,
} from '../src/components/Explore/roads';
import {
  analyze,
  gradeAt,
  gradeColor,
  unknownColor,
} from '../src/components/Explore/climbs';
import { measure, pointAt, type Sample } from '../src/components/Explore/gpx';

const sample = (x: number, elevation: number | null): Sample => ({
  xy: [x, 0],
  elevation,
});

const peak = (id: number, lon: number, lat: number, name: string) => ({
  type: 'node' as const,
  id,
  lon,
  lat,
  tags: { natural: 'peak', name },
});

test('Sights are ordered by projected distance even on sparse edges, without elevation', () => {
  const route = measure('test', [[sample(0, null), sample(0.02, null)]]);
  const places = matchSights(route, [
    peak(1, 0.016, 0, 'End'),
    {
      type: 'node',
      id: 2,
      lon: 0.005,
      lat: 0.002,
      tags: { tourism: 'viewpoint', name: 'Point', 'name:zh': '观景台' },
    },
    peak(3, 0.007, 0.005, 'Outside'),
    peak(4, 0, 0, ''),
    {
      type: 'node',
      id: 5,
      lon: 0.002,
      lat: 0,
      tags: { name: 'Shop', shop: 'yes' },
    },
  ]);
  assert.deepEqual(
    places.map((p) => p.name),
    ['观景台', 'End']
  );
  assert.ok(Math.abs(places[0].distance - route.distance / 4) < 0.01);
  assert.ok(Math.abs(places[0].off - 222.39) < 0.1);
  assert.equal(places[0].kind, '观景点');
  assert.equal(places[0].near[1], 0);
});

test('Sights exclude gaps and merge nearby point/area duplicates only', () => {
  const route = measure('gap', [
    [sample(0, 0), sample(0.001, 1)],
    [sample(0.03, 5), sample(0.032, 3)],
  ]);
  const places = matchSights(route, [
    peak(1, 0.015, 0, 'Gap'),
    {
      type: 'way',
      id: 2,
      center: { lon: 0.0001, lat: 0 },
      tags: { name: 'North', tourism: 'attraction' },
    },
    peak(3, 0.0002, 0, 'North'),
    peak(4, 0.031, 0, 'North'),
    {
      type: 'relation',
      id: 5,
      center: { lon: 0.032, lat: 0 },
      tags: { name: 'Park', leisure: 'park' },
    },
  ]);
  assert.deepEqual(
    places.map((p) => p.id),
    ['node/3', 'node/4', 'relation/5']
  );
  assert.equal(places[2].area, true);
  assert.equal(places[2].distance, route.distance);
  assert.deepEqual(matchSights(route, []), []);
});

test('Sight requests cover the 500 m buffer but omit exact track coordinates', () => {
  const query = sightQuery([114.213456, 22.571234, 114.2198, 22.588]);
  assert.match(query, /\(22\.56,114\.2,22\.6,114\.23\)/);
  assert.doesNotMatch(query, /114\.213456|22\.571234/);
  assert.throws(() => sightQuery([110, 22, 111, 23]), /范围太大/);
});

test('Roads require explicit evidence for steps, fire roads and informal trails', () => {
  assert.equal(classify({ highway: 'steps', name: '防火道' }).kind, 'stairs');
  assert.equal(classify({ highway: 'track' }).kind, 'track');
  assert.equal(
    classify({ highway: 'service', name: '林区防火通道' }).kind,
    'fire'
  );
  assert.equal(classify({ highway: 'service', emergency: 'yes' }).kind, 'road');
  assert.equal(classify({ highway: 'path', surface: 'dirt' }).kind, 'path');
  assert.equal(classify({ highway: 'path', informal: 'yes' }).kind, 'wild');
  assert.equal(
    classify({ highway: 'path', trail_visibility: 'bad' }).kind,
    'wild'
  );
  assert.equal(
    classify({ highway: 'footway', surface: 'asphalt', informal: 'yes' }).kind,
    'path'
  );
  assert.equal(
    classify({ highway: 'track', access: 'private' }).restricted,
    true
  );
});

const stairs = {
  tags: { highway: 'steps' },
  geometry: [
    { lon: 0.001, lat: 0 },
    { lon: 0, lat: 0 },
  ],
};
test('Match both travel directions and reject perpendicular or ambiguous parallel roads', () => {
  const trail = measure('line', [[sample(0, null), sample(0.001, null)]]);
  const across = {
    tags: { highway: 'path' },
    geometry: [
      { lon: 0.0005, lat: -0.001 },
      { lon: 0.0005, lat: 0.001 },
    ],
  };
  const parallel = {
    tags: { highway: 'path' },
    geometry: [
      { lon: 0, lat: 0.00002 },
      { lon: 0.001, lat: 0.00002 },
    ],
  };
  assert.equal(matchRoads(trail, [across]).totals.unknown, trail.distance);
  assert.equal(
    matchRoads(trail, [stairs, across]).totals.stairs,
    trail.distance
  );
  assert.equal(
    matchRoads(trail, [parallel, stairs]).totals.unknown,
    trail.distance
  );
  assert.equal(
    matchRoads(trail, [stairs, parallel]).totals.unknown,
    trail.distance
  );
});

test('Preserve GPX gaps, missing coverage, and avoid extrapolating over long edges', () => {
  const route = measure('split', [
    [sample(0, 0), sample(0.001, 0)],
    [sample(0.1, 0), sample(0.1, 0), sample(0.101, 0)],
  ]);
  const result = matchRoads(route, []);
  assert.equal(result.parts.length, 2);
  assert.equal(result.parts[1].bounds[0], 0.1);
  const long = measure('sparse', [[sample(0, null), sample(0.002, null)]]);
  assert.equal(matchRoads(long, [stairs]).totals.unknown, long.distance);
  const mixed = matchRoads(route, [stairs]);
  assert.ok(
    Math.abs(mixed.totals.stairs + mixed.totals.unknown - route.distance) < 0.01
  );
});

test('Only an outward-rounded region enters the Overpass query', () => {
  const q = roadQuery([114.213456, 22.571234, 114.2198, 22.588]);
  assert.match(q, /\(22\.57,114\.21,22\.59,114\.23\)/);
  assert.doesNotMatch(q, /114\.213456|22\.571234/);
  assert.throws(() => roadQuery([110, 22, 111, 23]), /范围太大/);
});

test('GPX segments exclude the distance and elevation across a break', () => {
  const route = measure('split', [
    [sample(0, 10), sample(0.01, 25)],
    [sample(1, 800), sample(1.01, 770)],
  ]);
  assert.ok(Math.abs(route.distance - 2223.9) < 0.1);
  assert.equal(route.up, 15);
  assert.equal(route.down, 30);
  assert.equal(route.points[2].start, true);
  assert.ok(pointAt(route.points, route.distance * 0.51).xy[0] >= 1);
  assert.equal(
    Math.round(pointAt(route.points, route.distance * 0.75).elevation!),
    785
  );
});

test('GPX elevation gaps stay unknown and small fluctuations are filtered', () => {
  const route = measure('gaps', [
    [
      sample(0, 0),
      sample(0.01, 2),
      sample(0.02, 0),
      sample(0.03, null),
      sample(0.04, 80),
      sample(0.05, 87),
    ],
  ]);
  assert.equal(route.up, 7);
  assert.equal(route.low, 0);
  assert.equal(route.missing, 1);
  assert.equal(pointAt(route.points, route.distance / 2).elevation, null);
});

test('Empty, isolated and duplicate points do not form a route', () => {
  for (const points of [[], [sample(0, 0)], [sample(0, 0), sample(0, 10)]]) {
    assert.throws(() => measure('empty', [points]), /轨迹/);
  }
});

function profile(heights: (number | null)[], step = 100) {
  const route = measure('test', [heights.map((h, i) => sample(i / 1000, h))]);
  route.points.forEach((p, i) => (p.distance = i * step));
  route.distance = (heights.length - 1) * step;
  return route;
}

test('Separate the biggest net rise from the steepest 100 metres', () => {
  const route = profile([10, 30, 50, 70, 90, 60, 50, 85, 90, 50]);
  const result = analyze(route);
  assert.deepEqual(
    result.climbs.map((c) => [c.from, c.to, c.rise, c.average]),
    [
      [0, 400, 80, 20],
      [600, 800, 40, 20],
    ]
  );
  assert.equal(result.highest?.number, 1);
  assert.equal(result.steepest?.number, 2);
  assert.equal(result.steepest?.steepest, 35);
  assert.equal(result.steepest?.steepStart, 600);
  assert.deepEqual(
    result.sections.filter((s) => s.climb === 2).map((s) => s.from),
    [6, 7]
  );
  assert.equal(gradeAt(route, result, 450), -30);
  assert.equal(gradeColor(15), '#ff475d');
  assert.equal(gradeColor(25), '#cd80ff');
});

test('Short dips merge, sustained shelves split, and minor bumps stay out', () => {
  const result = analyze(
    profile([0, 20, 40, 34, 50, 70, 70, 70, 70, 90, 110, 80, 82, 84])
  );
  assert.deepEqual(
    result.climbs.map((c) => [c.from, c.to, c.rise]),
    [
      [0, 500, 70],
      [800, 1000, 40],
    ]
  );
  assert.equal(analyze(profile([0, 0, 0, 0])).climbs.length, 0);
});

test('Climb detection and colour sections never join across GPX breaks', () => {
  const route = measure('gap', [
    [sample(0, 0), sample(0.001, 20)],
    [sample(1, 100), sample(1.001, 120)],
  ]);
  const result = analyze(route);
  assert.equal(result.climbs.length, 0);
  assert.deepEqual(
    result.sections.map((s) => [s.from, s.to]),
    [
      [0, 1],
      [2, 3],
    ]
  );
  const missing = analyze(profile([0, 20, null, 100, 120]));
  assert.equal(missing.climbs.length, 0);
  assert.deepEqual(missing.grades, [null, 20, null, null, 20]);
  assert.equal(missing.sections[1].color, unknownColor);
  assert.equal(analyze(profile([null, null])).hasGrades, false);
});

test('Irregular distances use interpolated heights for the steepest 100 metres', () => {
  const route = profile([0, 8, 26, 32, 40]);
  route.points.forEach((p, i) => (p.distance = [0, 80, 140, 180, 260][i]));
  route.distance = 260;
  const result = analyze(route);
  assert.equal(result.steepest?.steepest, 24);
  assert.equal(result.steepest?.steepStart, 80);
  assert.equal(analyze(profile([0, 50], 20)).hasGrades, false);
});
