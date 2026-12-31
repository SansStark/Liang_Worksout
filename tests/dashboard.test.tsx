import { placeMarker } from '../src/components/Dashboard/review/placeMarkers';
import reviewPlaces from '../src/components/Dashboard/review/places-2026.json';
import {
  annual,
  companions,
  springEfforts,
  visitedPlaces,
  reviewName,
  splitTime,
  trainingChange,
  runningMilestone,
  milestones,
} from '../src/components/Dashboard/review/annual';
import { routeCandidates } from '../src/components/RunMap/routeCandidates';
import { mapRoutes } from '../src/components/Dashboard/utils/mapRoutes';
import {
  MAP_STYLE_ORDER,
  isBasemapTileFailure,
  resolveMapStyle,
} from '../src/components/RunMap/mapStyles';
import { previewLine } from '../src/utils/previewLine';
import { geoJsonForRuns, getBoundsForGeoData } from '../src/utils/utils';
import displayed from '../src/static/displayActivities';
import breaks from '../src/static/routeBreaks.json';
import { splitRoute } from '../src/static/splitRoute';
import * as polyline from '@mapbox/polyline';

import assert from 'node:assert/strict';
import './explore.test';
import {
  groupSplits,
  splitLines,
} from '../src/components/Dashboard/utils/raceSplits';
import { RaceSplits } from '../src/components/Dashboard/components/RaceSplits';
import test from 'node:test';
import { ballSportFor, displaySport } from '../src/utils/displaySport';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Activity } from '../src/utils/utils';
import {
  cyclingPowerBests,
  personalBests,
} from '../src/components/Dashboard/utils/personalBests';
import { PersonalBest } from '../src/components/Dashboard/components/PersonalBest';
import {
  isRunning,
  orderActivityTypes,
  matchesActivityFilter,
  matchesActivityTag,
  selectedSports,
  toggleSport,
} from '../src/components/Dashboard/utils/activityTypes';
import { StatsCards } from '../src/components/Dashboard/components/StatsCards';
import {
  ContributionHeatmap,
  buildYearGrid,
} from '../src/components/Dashboard/components/ContributionHeatmap';
import { SummaryPage } from '../src/components/Dashboard/components/SummaryPage';
import {
  ActivityLog,
  activityMatcher,
} from '../src/components/Dashboard/components/ActivityLog';

import { ProfileCard } from '../src/components/Dashboard/components/ProfileCard';
import { ChinaMap } from '../src/components/Dashboard/components/ChinaMap';
import { activityProvince } from '../src/components/Dashboard/hooks/useActivities';
import {
  compareActivities,
  type ActivitySortKey,
  type SortDirection,
} from '../src/components/Dashboard/utils/activitySort';
import { formatTemperatureRange } from '../src/utils/utils';
import {
  bandDurations,
  canShowElevation,
  climbSpans,
  CLIMB_GRADES,
  routePositionAtTime,
  elevationPoints,
  elevationAtTime,
  binAtTime,
  paceBand,
  heartRateTimeline,
  type PaceBin,
} from '../src/components/Dashboard/utils/paceTimeline';
import { PaceTimeline } from '../src/components/Dashboard/components/PaceTimeline';
import { ElevationTimeline } from '../src/components/Dashboard/components/ElevationTimeline';
import {
  isTrackWallActivity,
  TRACK_WALL_COLORS,
  trackWallType,
} from '../src/components/Dashboard/utils/trackWall';
import {
  summaryKey,
  summaryChart,
  summarize,
} from '../src/components/Dashboard/utils/summary';

const today = new Date();
test('GPS-derived provinces work without address text and agree with profile totals', () => {
  const activity = {
    run_id: 999999,
    name: 'GPS-only run',
    type: 'Run',
    province: '北京市',
    location_country: null,
    distance: 5000,
    moving_time: '0:30:00',
    start_date_local: '2026-10-01 08:00:00',
    start_date: '2026-10-01T00:00:00Z',
    elevation_gain: 0,
    average_speed: 3,
    streak: 1,
  } satisfies Activity;
  assert.equal(activityProvince(activity), '北京市');
  assert.equal(
    activityProvince({ location_country: '杭州市, 浙江省, 中国' }),
    '浙江省'
  );
  assert.equal(activityProvince({ location_country: null }), null);
  const activities = [
    activity,
    { ...activity, run_id: 1000000, province: '浙江省' },
  ];
  const profile = renderToStaticMarkup(
    <ProfileCard activities={activities} />
  ).replace(/<[^>]*>/g, '');
  assert.match(profile, /1\s*国\s*·\s*2\s*省/);
  const map = renderToStaticMarkup(
    <ChinaMap activities={activities} filter="all" />
  ).replace(/<[^>]*>/g, '');
  assert.match(map, /2\s*\/\s*34\s*省/);
});

test('track wall keeps individual qualifying activities and excludes short rides and transport', () => {
  const route = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
  const activities = [
    { name: '吃个夜市', type: 'Ride', distance: 7174.6 },
    { name: 'Short run', type: 'Run', distance: 4999 },
    { name: '5 km run', type: 'Run', distance: 5000 },
    { name: 'Same route again', type: 'Run', distance: 5000 },
    { name: 'Trail run', type: 'TrailRun', distance: 5000 },
    { name: 'Short ride', type: 'Ride', distance: 19999 },
    { name: '20 km ride', type: 'Ride', distance: 20000 },
    { name: 'Gravel ride', type: 'GravelRide', distance: 20000 },
    { name: 'Short hike', type: 'Hike', distance: 4999 },
    { name: '5 km hike', type: 'Hike', distance: 5000 },
    { name: '10 km hike', type: 'Hike', distance: 10000 },
    ...['Flight', 'Train', 'RoadTrip'].map((type) => ({
      name: type,
      type,
      distance: 100000,
    })),
  ].map((activity) => ({ ...activity, summary_polyline: route }));
  assert.deepEqual(
    activities.filter(isTrackWallActivity).map((activity) => activity.name),
    [
      '5 km run',
      'Same route again',
      'Trail run',
      '20 km ride',
      'Gravel ride',
      '5 km hike',
      '10 km hike',
    ]
  );
  assert.equal(
    isTrackWallActivity({ type: 'Run', distance: 5000, summary_polyline: '' }),
    false
  );
  assert.equal(TRACK_WALL_COLORS[trackWallType('TrailRun')], '#ef4444');
  assert.equal(TRACK_WALL_COLORS[trackWallType('GravelRide')], '#3b82f6');
  assert.equal(TRACK_WALL_COLORS[trackWallType('Hike')], '#22c55e');
});

test('running heart rate is conditional, uses BPM and shares the time readout', () => {
  const run = {
    id: 1,
    name: 'Run',
    start_date_local: '',
    distance: 100,
    moving_time: 30,
    elapsed_time: 30,
    sport_group: 'run' as const,
    bins: [[0, 30, 300, 'running']] as PaceBin[],
  };
  assert.equal(heartRateTimeline(run), null);
  assert.equal(
    heartRateTimeline({ ...run, heartrate_bins: [[0, 30, 0, 'running']] }),
    null
  );
  assert.equal(
    heartRateTimeline({ ...run, heartrate_bins: [[0, 30, null, 'unknown']] }),
    null
  );
  const heartrate_bins: PaceBin[] = [
    [0, 20, 155, 'running'],
    [20, 30, null, 'unknown'],
  ];
  assert.equal(
    heartRateTimeline({ ...run, sport_group: 'ride', heartrate_bins }),
    null
  );
  const heart = heartRateTimeline({ ...run, heartrate_bins })!;
  const html = renderToStaticMarkup(
    <PaceTimeline run={heart} cursor={15} showReadout={false} />
  );
  assert.ok(html.includes('心率 · bpm'));
  assert.ok(html.includes('0:15 · 155 bpm'));
  assert.ok(html.includes('150–160 bpm'));
  assert.ok(html.includes('fill="url(#'));
  assert.ok(!html.includes('aria-live'));
  assert.equal(paceBand([0, 10, 100, 'running'], 'heartrate'), 1);
  assert.equal(paceBand([0, 10, 180, 'running'], 'heartrate'), 6);
  assert.equal(paceBand([0, 10, 0, 'running'], 'heartrate'), 8);
  assert.equal(paceBand([0, 10, NaN, 'running'], 'heartrate'), 8);
  const readout = renderToStaticMarkup(
    <PaceTimeline run={run} cursor={15} heartRateValue={155} />
  );
  assert.ok(readout.includes('0:15 · 5:00 /km · 155 bpm'));
  const missing = renderToStaticMarkup(
    <PaceTimeline run={heart} cursor={25} />
  );
  assert.ok(missing.includes('0:25 · —'));
});

test('hiking elevation has its own readout and time axis without pace', () => {
  const html = renderToStaticMarkup(
    <ElevationTimeline
      run={{
        id: 1,
        name: 'Hike',
        start_date_local: '',
        distance: 100,
        moving_time: 60,
        elapsed_time: 60,
        sport_group: 'hike',
        bins: [],
        elevation_bins: [[0, 60, 120, 'running']],
      }}
      cursor={30}
      showReadout
      showAxis
    />
  );
  assert.ok(html.includes('0:30 · 120 m'));
  assert.ok(html.includes('aria-live'));
  assert.ok(html.includes('1:00'));
  assert.ok(!html.includes('min/km'));
});

test('cycling power and speed share one readout in W and km/h', () => {
  const run = {
    id: 1,
    name: 'Ride',
    start_date_local: '',
    distance: 100,
    moving_time: 30,
    elapsed_time: 30,
    metric: 'power' as const,
    sport_group: 'ride' as const,
    bins: [[0, 30, 150, 'running']] as PaceBin[],
  };
  const html = renderToStaticMarkup(
    <PaceTimeline
      run={run}
      cursor={15}
      speedValue={32.5}
      elevationValue={100}
      showAxis={false}
    />
  );
  assert.ok(html.includes('0:15 · 150 W · 32.5 km/h · 100 m'));
  const speed = renderToStaticMarkup(
    <PaceTimeline
      run={{ ...run, metric: 'pace', bins: [[0, 30, 120, 'running']] }}
      cursor={15}
      showReadout={false}
    />
  );
  assert.ok(speed.includes('速度 · km/h'));
  assert.ok(speed.includes('0:15 · 30.0 km/h'));
  assert.ok(!speed.includes('aria-live'));
});
test('map cursor uses timestamped coordinates and does not cross GPS gaps', () => {
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 116, 40],
        [10, 118, 42],
      ],
      5
    ),
    [117, 41]
  );
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 116, 40],
        [60, 118, 42],
      ],
      30
    ),
    [116, 40]
  );
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 116, 40],
        [10, null, null],
      ],
      5
    ),
    [116, 40]
  );
  assert.equal(routePositionAtTime([[10, 116, 40]], 0), null);
  assert.deepEqual(routePositionAtTime([[10, 116, 40]], 10), [116, 40]);
  assert.equal(routePositionAtTime([], 10), null);
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 116, 40],
        [10, null, null],
        [20, null, null],
        [30, 118, 42],
      ],
      20
    ),
    [116, 40]
  );
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 116, 40],
        [10, null, null],
      ],
      100
    ),
    [116, 40]
  );
  assert.equal(
    routePositionAtTime(
      [
        [0, null, null],
        [10, 118, 42],
      ],
      5
    ),
    null
  );
  assert.deepEqual(
    routePositionAtTime(
      [
        [0, 179, 40],
        [10, -179, 40],
      ],
      5
    ),
    [-180, 40]
  );
});
test('official climb classes colour the elevation contour with harder overlaps on top', () => {
  const climbs = [
    { segment_id: 1, name: 'Cat 2 climb', category: 3, start: 10, end: 20 },
    { segment_id: 2, name: 'Cat 4 climb', category: 1, start: -10, end: 40 },
    { segment_id: 3, name: 'Not classified', category: 0, start: 0, end: 30 },
  ];
  const spans = climbSpans(climbs, 30);
  assert.deepEqual(
    spans.map((c) => [c.category, c.start, c.end]),
    [
      [1, 0, 30],
      [3, 10, 20],
    ]
  );
  assert.equal(CLIMB_GRADES.find((c) => c.category === 5)?.label, 'HC');
  const html = renderToStaticMarkup(
    <ElevationTimeline
      run={{
        id: 1,
        name: 'Ride',
        start_date_local: '',
        distance: 100,
        moving_time: 30,
        elapsed_time: 30,
        bins: [],
        elevation_bins: [[0, 30, 100, 'running']],
        climbs,
      }}
    />
  );
  assert.ok(html.includes('<clipPath'));
  assert.ok(
    html.indexOf('data-climb-category="1"') <
      html.indexOf('data-climb-category="3"')
  );
  assert.ok(html.includes('2级 · Cat 2 climb'));
  assert.ok(!html.includes('data-climb-category="0"'));
});
test('altitude gaps connect linearly and the upper strip includes the shared altitude value', () => {
  const bins: PaceBin[] = [
    [0, 10, 0, 'running'],
    [10, 20, null, 'unknown'],
    [20, 30, 200, 'running'],
  ];
  const points = elevationPoints(bins, 30);
  assert.equal(elevationAtTime(points, 15), 100);
  assert.equal(elevationAtTime(points, 0), 0);
  assert.equal(elevationAtTime(points, 30), 200);
  assert.equal(elevationAtTime([], 5), null);
  const run = {
    id: 1,
    name: 'Ride',
    start_date_local: '',
    distance: 100,
    moving_time: 30,
    elapsed_time: 30,
    metric: 'power' as const,
    bins: [[0, 30, 150, 'running']] as PaceBin[],
    elevation_bins: bins,
  };
  const upper = renderToStaticMarkup(
    <PaceTimeline run={run} cursor={15} elevationValue={100} />
  );
  assert.ok(upper.includes('0:15 · 150 W · 100 m'));
  const lower = renderToStaticMarkup(
    <ElevationTimeline run={run} points={points} cursor={15} />
  );
  assert.ok(lower.includes('aria-valuenow="15"'));
  assert.ok(lower.includes('<path'));
  assert.ok(!lower.includes('<pattern'));
  assert.ok(!lower.includes('aria-live'));
});
test('elevation preview requires run/ride/hike and strictly more than 200m gain', () => {
  assert.equal(canShowElevation('Ride', 200), false);
  assert.equal(canShowElevation('Ride', 200.1), true);
  assert.equal(canShowElevation('Trail Run', 201), true);
  assert.equal(canShowElevation('Run', null), false);
  assert.equal(canShowElevation('Hike', 201), true);
  assert.equal(canShowElevation('Hiking', 200), false);
  assert.equal(canShowElevation('Workout', 1000), false);
  const html = renderToStaticMarkup(
    <ElevationTimeline
      run={{
        id: 1,
        name: 'Ride',
        start_date_local: '',
        distance: 100,
        moving_time: 60,
        elapsed_time: 60,
        bins: [],
        elevation_bins: [
          [0, 30, 0, 'running'],
          [30, 60, 100, 'running'],
        ],
      }}
    />
  );
  assert.ok(html.includes('海拔 · m'));
  assert.ok(html.includes('随时间变化的海拔'));
  assert.ok(html.includes('aria-valuemax="60"'));
});
test('pace bands use exact boundaries, preserve pauses and account for every elapsed second', () => {
  const bins: PaceBin[] = [
    [0, 20, 420, 'running'],
    [20, 30, 360, 'running'],
    [30, 35, 239.9, 'running'],
    [35, 45, null, 'paused'],
    [45, 60, null, 'unknown'],
  ];
  assert.deepEqual(
    bins.map((bin) => paceBand(bin)),
    [0, 1, 6, 7, 8]
  );
  assert.deepEqual(bandDurations(bins), [20, 10, 0, 0, 0, 0, 5, 10, 15]);
  assert.equal(binAtTime(bins, 20), bins[1]);
  assert.equal(binAtTime(bins, 60), bins[4]);
  assert.equal(binAtTime(bins, -1), undefined);
  const html = renderToStaticMarkup(
    <PaceTimeline
      run={{
        id: 1,
        name: 'Run',
        start_date_local: '',
        distance: 100,
        moving_time: 35,
        elapsed_time: 60,
        bins,
      }}
    />
  );
  assert.ok(html.includes('role="slider"'));
  assert.ok(html.includes('aria-valuemax="60"'));
  assert.ok(html.includes('暂停／静止'));
  assert.ok(html.includes('数据缺失'));
});
test('cycling timelines use watts including zero and distinct cycling pace bands', () => {
  assert.equal(paceBand([0, 10, 0, 'running'], 'power', 'ride'), 0);
  assert.equal(paceBand([0, 10, 100, 'running'], 'power', 'ride'), 1);
  assert.equal(paceBand([0, 10, 400, 'running'], 'power', 'ride'), 6);
  assert.equal(paceBand([0, 10, null, 'unknown'], 'power', 'ride'), 8);
  assert.equal(paceBand([0, 10, 120, 'running'], 'pace', 'ride'), 3);
  const html = renderToStaticMarkup(
    <PaceTimeline
      run={{
        id: 2,
        name: 'Ride',
        start_date_local: '',
        distance: 100,
        moving_time: 10,
        elapsed_time: 10,
        metric: 'power',
        sport_group: 'ride',
        device_watts: true,
        bins: [[0, 10, 0, 'running']],
      }}
    />
  );
  assert.ok(html.includes('功率 · W'));
  assert.ok(html.includes('随时间变化的功率区间'));
  assert.ok(!html.includes('配速 · min/km'));
});
const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')} 08:00:00`;
const activity = (extra: Partial<Activity> = {}): Activity => ({
  run_id: 1,
  name: 'Run',
  source: 'strava',
  type: 'Run',
  distance: 7000,
  moving_time: '0:30:00',
  start_date: date,
  start_date_local: date,
  average_speed: 3,
  elevation_gain: 0,
  streak: 1,
  ...extra,
});

test('annual review uses local days, skips transport and keeps race tags independent', () => {
  const rows = [
    '2024-02-28',
    '2024-02-29',
    '2024-02-29',
    '2024-03-01',
    '2024-03-02',
    '2025-01-01',
  ].map((start_date_local, i) =>
    activity({
      run_id: i,
      start_date_local,
      type: ['Run', 'Ride', 'Workout', 'Trail Run', 'Flight', 'Run'][i],
      is_race: i === 3,
    })
  );
  const r = annual(rows, '2024');
  assert.equal(r.days.size, 3);
  assert.equal(r.streak, 3);
  assert.equal(r.streakStart, '2024-02-28');
  assert.equal(r.streakEnd, '2024-03-01');
  assert.equal(r.all.length, 4);
  assert.equal(r.trail.run_id, 3);
  assert.equal(r.races.length, 1);
  assert.equal(r.months[1].length, 3);
  assert.equal(annual(rows, '2023').days.size, 0);
});

test('review keeps the Qinghai composite and distinct Tibet stages without changing source rows', () => {
  const rows = [
    19724709334, 19678978878, 19693240864, 19706250702, 19763533442,
    19763259478, 19776270344, 19776512874, 19793325831, 19807295592,
    19808376866, 19822889332, 19822855119,
  ].map((run_id, i) =>
    activity({
      run_id,
      type: 'Ride',
      start_date_local: '2026-08-' + String(10 + i).padStart(2, '0'),
      distance: 350000,
    })
  );
  const r = annual(rows, '2026');
  assert.equal(r.rides.length, 6);
  assert.equal(r.tibet.length, 5);
  assert.equal(r.meters, 2100000);
  assert.deepEqual(
    milestones(r.rides).map((x) => x.mark),
    [1000, 2000]
  );
  assert.equal(rows.length, 13);
  assert.equal(annual(rows.slice(1, 4), '2026').rides.length, 3);
});

test('friends merge confirmed aliases once per activity without changing titles', () => {
  const rows = [
    '练背with杰、晨➕脚踝康复训练',
    '跑步with 杰、杰，最后冲刺',
    '午后骑行',
    '夜跑with聶、聶维、聂哥',
    '跑步with 10分大佬、大佬、聂哥',
    '骑行with覃、杨Pro、杨pro',
    '恢复跑with杨哥',
    'without friends',
  ].map((name, run_id) => activity({ name, run_id }));
  const { shared, people } = companions(rows);
  assert.equal(shared.length, 6);
  assert.equal(rows[3].name, '夜跑with聶、聶维、聂哥');
  assert.deepEqual(
    people.map((p) => [p.name, p.items.length]),
    [
      ['聶维', 4],
      ['杰', 2],
      ['大佬', 2],
      ['晨', 1],
    ]
  );
  assert.equal(companions([]).people.length, 0);
});

test('the map excludes flights before fitting, picking and previewing routes', () => {
  const flight = activity({
    run_id: 7,
    type: 'Flight',
    summary_polyline: polyline.encode([
      [40, 10],
      [50, 12],
    ]),
  });
  const run = activity({
    run_id: 8,
    summary_polyline: polyline.encode([
      [10, 20],
      [11, 21],
    ]),
  });
  const train = activity({ run_id: 9, type: 'Train' });
  const trip = activity({ run_id: 10, type: 'RoadTrip' });
  const all = [flight, run, train, trip];
  const visible = mapRoutes(all);
  assert.deepEqual(visible, [run, train, trip]);
  assert.deepEqual(mapRoutes(all, flight), []);
  assert.deepEqual(mapRoutes(all, run), [run]);
  assert.deepEqual(mapRoutes([flight]), []);
  assert.equal(all.length, 4);
  const byId = new Map(visible.map((a) => [a.run_id, a]));
  assert.deepEqual(routeCandidates([7, 8, 8], byId), [run]);
  const data = geoJsonForRuns(mapRoutes([flight, run]));
  assert.deepEqual(
    getBoundsForGeoData(data),
    getBoundsForGeoData(geoJsonForRuns([run]))
  );
  assert.equal(previewLine(geoJsonForRuns([])), null);
  assert.equal(previewLine(geoJsonForRuns([activity()])), null);
  assert.equal(previewLine(geoJsonForRuns(mapRoutes([flight]))), null);
  const excluded = {
    ...data.features[0],
    properties: { runId: 7, activityType: 'Flight' },
  };
  assert.equal(previewLine({ ...data, features: [excluded] }), null);
});

test('activity type labels and routes share sport colors', () => {
  for (const [type, expected] of Object.entries({
    'Trail Run': '#ef4444',
    TrailRun: '#ef4444',
    Run: '#f97316',
    Ride: '#3b82f6',
    GravelRide: '#3b82f6',
    Hike: '#22c55e',
    Workout: '#ec4899',
    'Ball Sports': '#14b8a6',
    Swim: '#0ea5e9',
    Sail: '#6366f1',
  })) {
    const item = activity({
      type,
      summary_polyline: polyline.encode([
        [10, 20],
        [11, 21],
      ]),
    });
    assert.equal(previewLine(geoJsonForRuns([item]))?.color, expected, type);
    const html = renderToStaticMarkup(
      <ActivityLog
        activities={[item]}
        years={[2026]}
        year={null}
        setYear={() => {}}
      />
    );
    assert.ok(html.includes('--sport-color:' + expected), type);
  }
  const trail = activity({ type: 'Run', subtype: 'trail' });
  assert.equal(
    geoJsonForRuns([trail]).features[0].properties?.color,
    '#ef4444'
  );
});

test('the map preview keeps GPS gaps and uses the latest route color', () => {
  const trail = activity({
    type: 'Trail Run',
    routeSegments: [
      polyline.encode([
        [10, 20],
        [11, 21],
      ]),
      polyline.encode([
        [11, 23],
        [10, 24],
      ]),
    ],
  });
  const ride = activity({
    run_id: 2,
    type: 'Ride',
    summary_polyline: polyline.encode([
      [20, 10],
      [20, 12],
    ]),
  });
  const data = geoJsonForRuns([trail, ride]);
  const preview = previewLine(data);
  assert.equal(preview?.color, '#ef4444');
  assert.deepEqual(
    preview?.paths.map((path) => path.split(' ').length),
    [2, 2]
  );
  assert.equal(previewLine(geoJsonForRuns([ride]))?.color, '#3b82f6');
  assert.equal(new Set(data.features.map((f) => f.properties?.runId)).size, 2);
});

test('only errors from remote basemap tiles trigger the local fallback', () => {
  const tile = { state: 'errored' };
  for (const type of ['vector', 'raster']) {
    assert.ok(isBasemapTileFailure({ tile, source: { type } }));
    assert.ok(!isBasemapTileFailure({ source: { type } }));
  }
  for (const type of ['geojson', 'raster-dem']) {
    assert.ok(!isBasemapTileFailure({ tile, source: { type } }));
  }
});

test('classic follows the page theme and both Standard styles use imports', () => {
  assert.deepEqual(MAP_STYLE_ORDER, ['classic', 'standard', 'satellite']);
  for (const mode of ['light', 'dark'] as const) {
    const prefix = 'mapbox://styles/mapbox/';
    assert.equal(resolveMapStyle('classic', mode), prefix + mode + '-v11');
    assert.equal(resolveMapStyle('standard', mode), prefix + 'standard');
    assert.equal(
      resolveMapStyle('satellite', mode),
      prefix + 'standard-satellite'
    );
  }
});

test('PB uses official elapsed-time efforts inside longer runs, not total moving time or short runs', () => {
  const short = activity({ run_id: 2, distance: 4800, moving_time: '0:01:00' });
  const long = activity({
    distance: 15000,
    best_efforts: [{ name: '5K', distance: 5000, elapsed_time: 1250 }],
  });
  const slowHalf = activity({
    run_id: 3,
    type: 'Trail Run',
    distance: 23000,
    best_efforts: [
      { name: 'Half-Marathon', distance: 21097, elapsed_time: 11670 },
    ],
  });
  const bests = personalBests([short, long, slowHalf]);
  assert.equal(bests.find((b) => b.key === '5K')?.activity?.run_id, 1);
  assert.equal(bests.find((b) => b.key === '5K')?.time, 1250);
  assert.equal(bests.find((b) => b.key === 'Half Marathon')?.time, 11670);
  assert.equal(bests.find((b) => b.key === '10K')?.activity, null);
});

test('short running records and both page controls render', () => {
  const run = activity({
    distance: 1100,
    best_efforts_version: 2,
    best_efforts: [
      { name: '400m', distance: 400, elapsed_time: 85 },
      { name: '1K', distance: 1000, elapsed_time: 245 },
    ],
  });
  const markup = renderToStaticMarkup(<PersonalBest activities={[run]} />);
  for (const value of [
    '400米',
    '1公里',
    '1:25',
    '4:05',
    '上一页最佳成绩',
    '下一页最佳成绩',
  ])
    assert.ok(markup.includes(value), value);
  assert.ok(!markup.includes('待同步'));
});

test('power records use measured cycling intervals and select highest watts independently', () => {
  const effort = (duration: number, watts: number) => ({
    duration,
    watts,
    start_time: 0,
    end_time: duration,
  });
  const ride = activity({
    type: 'Ride',
    device_watts: true,
    power_efforts: [effort(5, 900), effort(60, 350)],
  });
  const indoor = activity({
    run_id: 2,
    type: 'VirtualRide',
    device_watts: true,
    power_efforts: [effort(60, 400), effort(3600, 200)],
  });
  const bests = cyclingPowerBests([
    ride,
    indoor,
    activity({
      type: 'RoadTrip',
      device_watts: true,
      power_efforts: [effort(5, 9999)],
    }),
    activity({
      type: 'Ride',
      device_watts: false,
      power_efforts: [effort(5, 9999)],
    }),
    activity({
      type: 'Ride',
      device_watts: true,
      power_efforts: [effort(300, NaN)],
    }),
  ]);
  assert.deepEqual(
    bests.map((b) => b.duration),
    [5, 60, 300, 1200, 2400, 3600]
  );
  assert.equal(bests[0].watts, 900);
  assert.equal(bests[1].activity?.run_id, 2);
  assert.equal(bests[2].activity, null);
  assert.equal(bests[5].watts, 200);
});

test('running categories include trail and virtual runs', () => {
  for (const type of ['Run', 'Trail Run', 'VirtualRun'])
    assert.equal(isRunning(type), true);
  for (const type of ['Ride', 'Workout', 'RoadTrip', 'Flight', 'Train'])
    assert.equal(isRunning(type), false);
});

test('year/month/week running goals remain identical when transport, rides and workouts are added', () => {
  const run = activity();
  const extra = ['Ride', 'Workout', 'RoadTrip', 'Flight', 'Train'].map(
    (type, index) => activity({ run_id: 10 + index, type, distance: 999999 })
  );
  const render = (items: Activity[]) =>
    renderToStaticMarkup(
      <StatsCards
        activities={items}
        allActivities={items}
        year={null}
        filter="Run"
        onSelectActivity={() => {}}
      />
    );
  const goalValues = (markup: string) =>
    [...markup.matchAll(/<p[^>]*class="[^"]*text-3xl[^"]*"[^>]*>(.*?)<\/p>/gs)]
      .slice(0, 3)
      .map((match) => match[1]);
  assert.deepEqual(
    goalValues(render([run])),
    goalValues(render([run, ...extra]))
  );
  assert.equal(render([run, ...extra]).match(/1 次跑步/g)?.length, 3);
});

test('heatmap removes transport from its dates, totals, tooltips and training colours', () => {
  const run = activity();
  const transports = ['RoadTrip', 'Flight', 'Train'].map((type, index) =>
    activity({ run_id: 2 + index, type, distance: 999999 })
  );
  const render = (items: Activity[]) =>
    renderToStaticMarkup(
      <ContributionHeatmap
        activities={items}
        year={today.getFullYear()}
        filter="all"
      />
    );
  assert.equal(render([run]), render([run, ...transports]));
});

test('transport filters show only matching dates, distance, totals and labels', () => {
  const transports = ['RoadTrip', 'Flight', 'Train'];
  const labels = ['自驾', '飞行', '铁路'];
  const dates = ['2026-01-02', '2026-02-03', '2026-03-04'];
  const items = transports.map((type, index) =>
    activity({
      run_id: 20 + index,
      type,
      distance: 123400,
      start_date_local: `${dates[index]} 10:00:00`,
    })
  );
  transports.forEach((filter, index) => {
    const markup = renderToStaticMarkup(
      <ContributionHeatmap activities={items} year={2026} filter={filter} />
    );
    assert.ok(markup.includes(`${labels[index]}热力图`));
    assert.ok(markup.includes(`${dates[index]}: 123.4 km`));
    assert.equal(
      markup.match(/class="heatmap-day[^>]*title="[^\"]* km"/g)?.length,
      1
    );
    dates
      .filter((_, i) => i !== index)
      .forEach((date) => {
        assert.ok(!markup.includes(`${date}:`));
      });
    assert.match(markup, /1 次/);
    assert.match(markup, /123 km/);
  });
});

test('home sports toggle independently, restore all and accept old links', () => {
  const types = ['Run', 'Trail Run', 'Ride', 'Ball Sports'];
  const read = (value: string | null) => selectedSports(value, types);
  const run = read(toggleSport(read(null), 'Run'));
  assert.deepEqual(run, ['Run']);
  const both = read(toggleSport(run, 'Trail Run'));
  assert.deepEqual(both, ['Run', 'Trail Run']);
  const trail = read(toggleSport(both, 'Run'));
  assert.deepEqual(trail, ['Trail Run']);
  assert.equal(toggleSport(trail, 'Trail Run'), null);
  assert.equal(toggleSport(both, 'all'), null);
  assert.deepEqual(read('Soccer'), ['Ball Sports']);
  assert.deepEqual(read('Tennis,Run,Run,Unknown'), ['Run', 'Ball Sports']);
  assert.deepEqual(read('Race'), []);
  assert.deepEqual(read('Run'), ['Run']);
  const races = types.map((type) =>
    activity({ type, is_race: type !== 'Run' })
  );
  assert.deepEqual(
    races
      .filter(
        (a) => matchesActivityFilter(a, both) && matchesActivityTag(a, 'race')
      )
      .map((a) => a.type),
    ['Trail Run']
  );
});

test('combined heatmap includes just selected sports and handles no matches', () => {
  const items = ['Run', 'Trail Run', 'Ride'].map((type, i) =>
    activity({
      type,
      distance: 1000 * (i + 1),
      start_date_local: '2026-04-01 10:00:00',
    })
  );
  const render = (activities: Activity[]) =>
    renderToStaticMarkup(
      <ContributionHeatmap
        activities={activities}
        year={2026}
        filter={['Run', 'Trail Run']}
      />
    );
  assert.match(render(items), /跑步 \+ 越野跑热力图/);
  assert.match(render(items), /2 次/);
  assert.match(render(items), /2026-04-01: 3.0 km/);
  assert.equal(render(items), render(items.slice(0, 2)));
  assert.equal(render(items.slice(2)), render([]));
});

test('ball classification follows the imported sport only', () => {
  assert.equal(displaySport('Workout'), 'Workout');
  assert.equal(ballSportFor('Workout'), undefined);
  assert.equal(displaySport('Run'), 'Run');
  for (const type of [
    'Badminton',
    'TableTennis',
    'Soccer',
    'Tennis',
    'Basketball',
  ]) {
    const ball = activity({
      type: displaySport(type),
      distance: 0,
      moving_time: '00:30:00',
      start_date_local: '2026-01-02 08:00:00',
    });
    assert.ok(matchesActivityFilter(ball, 'Ball Sports'));
    assert.ok(!matchesActivityFilter(ball, 'Workout'));
    const day = buildYearGrid(2026, [ball], false, true)
      .grid.flat()
      .find((d) => d.activities.length);
    assert.equal(day?.domType, 'Ball Sports');
    assert.equal(day?.typeRatio, 1);
    const render = (items: Activity[]) =>
      renderToStaticMarkup(
        <ActivityLog
          activities={items}
          years={[2026]}
          year={null}
          setYear={() => {}}
        />
      );
    assert.match(render([ball]), /球类运动/);
    assert.doesNotMatch(render([]), /球类运动/);
  }
});

test('activity type labels prioritize run, ride, hike and workout', () => {
  assert.deepEqual(
    orderActivityTypes([
      'Flight',
      'Train',
      'Workout',
      'Ride',
      'RoadTrip',
      'Hike',
      'Run',
      'Run',
    ]),
    ['Run', 'Ride', 'Hike', 'Workout', 'Flight', 'Train', 'RoadTrip']
  );
});

test('Run Life counts each run by local year and rounds only the annual total', () => {
  const runs = [
    activity({
      type: 'Run',
      start_date_local: '2025-12-31 23:55:00',
      distance: 1004,
      elevation_gain: 0,
    }),
    activity({
      type: 'Run',
      start_date_local: '2026-01-01 00:05:00',
      distance: 0,
      elevation_gain: 0,
    }),
    activity({
      type: 'Run',
      start_date_local: '2025-12-31 08:00:00',
      distance: 2004,
      elevation_gain: 0,
    }),
    activity({
      type: 'Trail Run',
      start_date_local: '2025-12-31 09:00:00',
      distance: 5000,
    }),
  ].filter((a) => matchesActivityFilter(a, 'Run'));
  assert.deepEqual(summaryChart(runs, 'life', 'Life'), [
    { label: '2025', km: 3.01, count: 2, elevation: 0 },
    { label: '2026', km: 0, count: 1, elevation: 0 },
  ]);
  assert.deepEqual(summaryChart([], 'life', 'Life'), []);
});

test('Trail Run Life sums elevation before rounding and keeps missing years distinct from zero', () => {
  const trail = (year: number, gain?: number) =>
    activity({
      type: 'Trail Run',
      start_date_local: `${year}-01-01 09:00:00`,
      elevation_gain: gain,
    });
  const years = summaryChart(
    [trail(2024, 20.4), trail(2024, 50.4), trail(2025), trail(2026, 0)],
    'life',
    'Life'
  );
  assert.deepEqual(
    years.map((d) => [d.label, d.count, d.elevation]),
    [
      ['2024', 2, 70.8],
      ['2025', 1, null],
      ['2026', 1, 0],
    ]
  );
});

test('new Summary excludes transport and handles ISO weeks across New Year', () => {
  const render = (items: Activity[]) =>
    renderToStaticMarkup(
      <SummaryPage activities={items} onSelectActivity={() => {}} />
    );
  assert.equal(
    render([activity()]),
    render([
      activity(),
      activity({ run_id: 2, type: 'Train', distance: 999999 }),
    ])
  );
  assert.equal(summaryKey('2021-01-01 08:00:00', 'week'), '2020-W53');
  assert.equal(
    summaryChart(
      [activity({ start_date_local: '2024-02-29 08:00:00' })],
      'month',
      '2024-02'
    ).length,
    29
  );
  assert.equal(summarize([activity({ distance: 0 })]).speed, 0);
});

test('heatmap columns are Monday–Sunday for Sunday/Monday year starts and leap days', () => {
  const sundayYear = buildYearGrid(2023, [], false, true).grid;
  assert.deepEqual(
    sundayYear[0].map((day) => day.date),
    ['2023-01-01']
  );
  assert.equal(sundayYear[1][0].date, '2023-01-02');
  assert.equal(sundayYear[1][6].date, '2023-01-08');
  const leapYear = buildYearGrid(2024, [], false, true).grid;
  assert.equal(leapYear[0][0].date, '2024-01-01');
  assert.equal(leapYear[0][6].date, '2024-01-07');
  assert.equal(leapYear.flat().length, 366);
  assert.equal(
    leapYear.find((week) => week.some((day) => day.date === '2024-02-29'))?.[3]
      .date,
    '2024-02-29'
  );
});

test('activity search matches all words across titles and sport labels before pagination', () => {
  const item = activity({
    type: 'Workout',
    name: '第1️⃣0️⃣8️⃣天 练胸with杰',
    moving_time: '01:01:01',
    distance: 0,
  });
  for (const query of ['  杰   健身  ', '108 WITH', 'workOUT 练胸', '  ']) {
    assert.ok(activityMatcher(query)(item));
  }
  assert.ok(!activityMatcher('练胸 徒步')(item));
  assert.ok(activityMatcher('球类')(activity({ type: 'Ball Sports' })));
  const rows = [
    ...Array(17).fill(item),
    activity({ type: 'Run', name: '晨跑' }),
  ];
  const result = summarize(rows.filter(activityMatcher('健身')));
  assert.equal(result.count, 17);
  assert.equal(result.distance, 0);
  assert.equal(result.seconds, 17 * 3661);
});

test('activity log uses legacy weather and elevation data and exposes sortable headers', () => {
  const run = activity({
    elevation_gain: 358.9,
    temperature_min: -3.2,
    temperature_max: 4.7,
    weather_code: 71,
  });
  const render = (items: Activity[]) =>
    renderToStaticMarkup(
      <ActivityLog
        activities={items}
        years={[]}
        year={null}
        setYear={() => {}}
      />
    );
  const markup = render([run]);
  assert.match(markup, /运动记录/);
  assert.match(markup, /活动年份.*活动距离.*40km\+.*活动标签.*比赛.*强度课/s);
  assert.equal(
    matchesActivityTag(activity({ type: 'Workout' }), 'workout'),
    false
  );
  const tagged = activity({ type: 'Run', is_workout: true });
  assert.ok(matchesActivityTag(tagged, 'workout'));
  assert.ok(matchesActivityTag(tagged, null));
  assert.ok(!matchesActivityTag(tagged, 'race'));
  assert.ok(matchesActivityTag(activity({ is_race: true }), 'race'));
  assert.match(markup, /role="searchbox"/);
  assert.ok(markup.includes('海拔爬升'));
  assert.ok(markup.includes('天气'));
  assert.ok(markup.includes(formatTemperatureRange(-3.2, 4.7, 71)));
  assert.match(markup, /359<span class="ml-1 text-xs">m<\/span>/);
  assert.equal(markup.match(/scope="col"/g)?.length, 9);
  assert.match(markup, /aria-sort="descending"/);
  assert.equal(markup.match(/aria-sort="none"/g)?.length, 8);
  assert.match(render([]), /colSpan="9"/i);
  const transport = render([activity({ ...run, type: 'Flight' })]);
  assert.ok(!transport.includes(formatTemperatureRange(-3.2, 4.7, 71)));
  assert.ok(!transport.includes('359<span'));
  assert.ok(!render([activity()]).includes('undefined'));
});

test('activity sorting compares numbers, full durations, speed, dates and text in both directions', () => {
  const low = activity({
    name: 'Alpha',
    type: 'Hike',
    distance: 2000,
    elevation_gain: 2,
    moving_time: '23:59:59',
    average_speed: 2,
    average_heartrate: 90,
    start_date_local: '2025-01-01 08:00:00',
    temperature_min: -5,
    temperature_max: 1,
  });
  const high = activity({
    run_id: 2,
    name: 'Zulu',
    type: 'Run',
    distance: 10000,
    elevation_gain: 100,
    moving_time: '1 day, 0:00:00',
    average_speed: 5,
    average_heartrate: 150,
    start_date_local: '2026-01-01T08:00:00',
    temperature_min: 0,
    temperature_max: 10,
  });
  const keys: ActivitySortKey[] = [
    'date',
    'type',
    'name',
    'distance',
    'elevation',
    'duration',
    'pace',
    'hr',
    'weather',
  ];
  for (const key of keys) {
    assert.ok(compareActivities(low, high, key, 'ascending', 'en') < 0, key);
    assert.ok(compareActivities(low, high, key, 'descending', 'en') > 0, key);
    assert.equal(compareActivities(low, low, key, 'ascending', 'en'), 0, key);
  }
});

test('activity sorting keeps missing temperatures last, accepts zero and places transport last for metrics', () => {
  const measured = activity({ temperature_min: 0, temperature_max: 0 });
  const missing = activity({ run_id: 2, temperature_min: 10 });
  const transport = activity({ run_id: 3, type: 'RoadTrip', distance: 999999 });
  const directions: SortDirection[] = ['ascending', 'descending'];
  for (const direction of directions) {
    assert.ok(
      compareActivities(measured, missing, 'weather', direction, 'zh') < 0
    );
    assert.ok(
      compareActivities(measured, transport, 'distance', direction, 'zh') < 0
    );
    assert.ok(
      compareActivities(
        measured,
        activity({ type: 'Workout' }),
        'elevation',
        direction,
        'zh'
      ) < 0
    );
  }
  assert.equal(
    compareActivities(missing, missing, 'weather', 'descending', 'zh'),
    0
  );
  const dated = [
    activity({ run_id: 4, start_date_local: '2026-01-01 00:00:00' }),
    activity({
      run_id: 5,
      type: 'Flight',
      start_date_local: '2026-01-02 00:00:00',
    }),
  ];
  assert.equal(
    [...dated].sort((a, b) =>
      compareActivities(a, b, 'date', 'descending', 'zh')
    )[0].run_id,
    5
  );
  assert.deepEqual(
    dated.map((a) => a.run_id),
    [4, 5]
  );
});

test('race splits weight heart rate by time, retain the tail and separate moving pace', () => {
  const splits = Array.from({ length: 6 }, (_, i) => ({
    end: i === 5 ? 5250 : (i + 1) * 1000,
    time: i === 5 ? 1580 : (i + 1) * 300,
    moving: i === 5 ? 60 : 280,
    heart: i ? 160 : 100,
    heart_seconds: i ? 100 : 200,
    up: 3,
    down: 2,
  }));
  const [full, tail] = groupSplits(splits, 5, false);
  assert.equal(full.heart, 140);
  assert.equal(full.up, 15);
  assert.equal(full.pace, 300);
  assert.equal(tail.pace, 320);
  assert.equal(tail.full, false);
  assert.equal(groupSplits(splits, 5, true)[1].pace, 240);
  const html = renderToStaticMarkup(
    <RaceSplits
      run={{
        id: 1,
        name: 'race',
        start_date_local: '',
        distance: 5250,
        moving_time: 1460,
        elapsed_time: 1580,
        bins: [],
        splits,
      }}
      trail
      onSelect={() => {}}
    />
  );
  assert.match(html, /下降 m/);
  assert.match(html, /5–5.25/);
  assert.match(html, /26:20/);
});

test('split highlight clips endpoints without connecting a GPS gap', () => {
  assert.deepEqual(
    splitLines(
      [
        [0, 0, 0],
        [10, 10, 10],
        [60, 11, 11],
        [70, 21, 21],
      ],
      5,
      65
    ),
    [
      [
        [5, 5],
        [10, 10],
      ],
      [
        [11, 11],
        [16, 16],
      ],
    ]
  );
});

test('display gaps only remove selected edges, including adjacent gaps', () => {
  for (const [key, cuts] of Object.entries(breaks)) {
    const id = Number(key);
    const activity: Activity | undefined = displayed.find(
      (a) => a.run_id === id
    );
    assert.ok(activity?.routeSegments && activity.summary_polyline, key);
    const segments = activity.routeSegments.map((s) => polyline.decode(s));
    const points = polyline.decode(activity.summary_polyline);
    assert.ok(segments.every((s) => s.length >= 2));

    const edges = (line: number[][]) =>
      line.slice(1).map((point, i) => [line[i], point]);
    const removed = new Set(cuts.map(([index]) => index));
    assert.deepEqual(
      segments.flatMap(edges),
      edges(points).filter((_, i) => !removed.has(i))
    );
    assert.equal(splitRoute(id, ''), undefined);
    assert.equal(splitRoute(id, polyline.encode(points.reverse())), undefined);
  }
});

test('2024-12-15 run keeps original pace and distance across the gap', () => {
  const run: Activity | undefined = displayed.find(
    (a) => a.run_id === 13117597779
  );
  assert.ok(run?.routeSegments);
  assert.deepEqual(
    run.routeSegments.map((s) => polyline.decode(s).length),
    [205, 144]
  );
  assert.equal(run.distance, 37514.5);
  assert.equal(run.moving_time, '2:58:21');
  assert.equal(run.average_speed, 3.506);
});

test('route picker deduplicates segments, excludes filtered IDs and sorts by local time', () => {
  const first = activity({
    run_id: 1,
    start_date_local: '2024-12-15 07:00:00',
  });
  const later = activity({
    run_id: 2,
    start_date_local: '2024-12-15 18:00:00',
  });
  const index = new Map([
    [1, first],
    [2, later],
  ]);
  assert.deepEqual(routeCandidates([1, 2, 3, 1, 2], index), [later, first]);
  assert.deepEqual(routeCandidates([1, 1], index), [first]);
  assert.deepEqual(routeCandidates([], index), []);
  assert.deepEqual(routeCandidates([1], new Map()), []);
});

test('ball sports share a category but preserve searchable sport labels and icons', () => {
  const items = [
    ['Badminton', '晚间练习', 'Badminton', '羽毛球', '🏸'],
    ['TableTennis', '周末练习', 'TableTennis', '乒乓球', '🏓'],
    ['Soccer', '周末比赛', 'Soccer', '足球', '⚽'],
    ['Tennis', '周末练习', 'Tennis', '网球', '🎾'],
    ['Tennis', '公司保龄球大赛', 'Tennis', '网球', '🎾'],
    ['Basketball', '周末比赛', 'Basketball', '篮球', '🏀'],
  ].map(([type, name, sport, zh, icon], run_id) => {
    const ballSport = ballSportFor(type);
    assert.equal(ballSport, sport);
    const item = activity({
      run_id,
      name,
      type: displaySport(type),
      ballSport,
    });
    assert.ok(activityMatcher('球类 ' + zh)(item));
    assert.ok(activityMatcher(sport)(item));
    const html = renderToStaticMarkup(
      <ActivityLog
        activities={[item]}
        years={[2026]}
        year={null}
        setYear={() => {}}
      />
    );
    assert.ok(html.includes(icon + ' ' + zh));
    return item;
  });
  assert.equal(items.filter(activityMatcher('足球')).length, 1);
  assert.equal(items.filter(activityMatcher('table tennis')).length, 1);
  assert.equal(items.filter(activityMatcher('网球')).length, 2);
  assert.equal(
    items.find((item) => item.name.includes('保龄球'))?.ballSport,
    'Tennis'
  );
});

test('both rides keep the original metrics and all points on either side of the gap', () => {
  for (const [id, before, after, distance, time, speed] of [
    [5239277295, 226, 107, 75917.1, '3:43:59', 5.649],
    [10976457833, 222, 109, 72864.6, '2:57:02', 6.86],
  ] as const) {
    const ride: Activity | undefined = displayed.find((a) => a.run_id === id);
    assert.ok(ride?.routeSegments && ride.summary_polyline);
    const segments = ride.routeSegments.map((s) => polyline.decode(s));
    assert.deepEqual(
      segments.map((points) => points.length),
      [before, after]
    );
    assert.deepEqual(segments.flat(), polyline.decode(ride.summary_polyline));
    assert.deepEqual(
      [ride.distance, ride.moving_time, ride.average_speed],
      [distance, time, speed]
    );
  }
});

test('2023-09-25 run omits both GPS jumps but keeps the short intermediate segment', () => {
  const run: Activity | undefined = displayed.find(
    (a) => a.run_id === 9914707985
  );
  assert.ok(run?.routeSegments && run.summary_polyline);
  const points = polyline.decode(run.summary_polyline);
  assert.equal(points.length, 333);
  assert.deepEqual(
    run.routeSegments.map((s) => polyline.decode(s)),
    [points.slice(1, 3), points.slice(3)]
  );
  assert.equal(run.distance, 8000.6);
  assert.equal(run.moving_time, '0:39:55');
  assert.equal(run.average_speed, 3.341);
});
import {
  mapLanguage,
  provinceLabel,
} from '../src/components/Dashboard/utils/mapLanguage';
import provinceData from '../src/components/Dashboard/assets/china-provinces.json';

test('map place names and native controls use the dashboard language', () => {
  const zh = mapLanguage('zh');
  assert.equal(zh.language, 'zh-Hans');
  assert.equal(zh.controls?.['FullscreenControl.Enter'], '进入全屏');
  assert.equal(zh.controls?.['NavigationControl.ZoomIn'], '放大');
  assert.match(zh.controls?.['TouchPanBlocker.Message'] ?? '', /双指/);
  assert.deepEqual(mapLanguage('en'), { language: 'en', controls: undefined });
  for (const {
    properties: { name },
  } of provinceData.features) {
    if (!name) continue;
    assert.equal(provinceLabel(name, 'zh'), name);
    assert.match(provinceLabel(name, 'en'), /^[a-z ]+$/i);
  }
  assert.equal(provinceLabel('山西省', 'en'), 'Shanxi');
  assert.equal(provinceLabel('陕西省', 'en'), 'Shaanxi');
});

import { splitActivities } from '../plugins/activityAssets';
import { withRoute } from '../src/static/displayActivities';
import { provincePaths } from '../plugins/provincePaths';
import rawActivities from '../src/static/activities.json';

test('yearly route assets restore the full data and existing display corrections', () => {
  const { metadata, routes } = splitActivities(rawActivities);
  assert.equal(metadata.length, displayed.length);
  for (const [i, row] of metadata.entries()) {
    assert.equal('summary_polyline' in row, false);
    const line = routes.get(row.start_date_local.slice(0, 4))?.[row.run_id];
    assert.equal(line, rawActivities[i].summary_polyline || undefined);
    if (!line) continue;
    const restored = withRoute({ ...row, summary_polyline: line });
    assert.equal(restored.summary_polyline, displayed[i].summary_polyline);
    assert.deepEqual(restored.routeSegments, displayed[i].routeSegments);
  }
  assert.equal(splitActivities([]).routes.size, 0);
});

test('simplified province paths preserve all named provinces and finite polygons', () => {
  const paths = provincePaths(
    provinceData as Parameters<typeof provincePaths>[0]
  );
  assert.equal(paths.filter((p) => p.name).length, 34);
  for (const { name, path } of paths) {
    if (name) assert.match(path, /^M.*Z$/);
    assert.doesNotMatch(path, /NaN|Infinity/);
  }
});

test('confirmed outings include Yuxin once per activity and retain autumn races', () => {
  const rows = [
    19263556659, 19373796897, 19648578958, 20248914614, 20250572380,
    20136588338, 20457312386,
  ].map((run_id, i) =>
    activity({
      run_id,
      name:
        i === 1
          ? '银山塔林探险记with语昕'
          : i === 2
            ? '灵山越野赛第一🏆'
            : '活动',
      start_date_local: '2026-08-08',
      is_race: i >= 5,
    })
  );
  const r = annual(rows, '2026');
  assert.deepEqual(
    r.events.map((a) => a.run_id),
    [19648578958, 20136588338, 20457312386]
  );
  assert.equal(r.races.length, 2);
  const { shared, people } = companions(r.all);
  assert.equal(shared.length, 4);
  assert.equal(people[0].name, '语昕');
  assert.deepEqual(people[0].items, rows.slice(0, 4));
  assert.equal(rows[2].name, '灵山越野赛第一🏆');
});

test('annual running highlight identifies the exact point in the 2000 km activity', () => {
  const earlier = activity({ distance: 1970365 });
  const race = activity({ distance: 50247, run_id: 20332580761 });
  assert.equal(runningMilestone([earlier]), null);
  assert.deepEqual(runningMilestone([earlier, race]), {
    activity: race,
    at: 29635,
  });
});
test('annual best stories compare matching efforts, not entire activity durations', () => {
  const half = (id: number, elapsed_time: number) =>
    activity({
      run_id: id,
      best_efforts: [{ name: 'Half Marathon', distance: 21097, elapsed_time }],
    });
  const earlier = half(17895114247, 4988);
  const later = half(18165306354, 4961);
  assert.equal(springEfforts(earlier, later).secondsGained, 27);
  assert.equal(
    springEfforts(earlier, activity({ best_efforts: [] })).secondsGained,
    null
  );
});

test('review recognizes the two spring half marathons without reclassifying training or warmup', () => {
  const rows = [
    17401185828, 17895114247, 18164358898, 18165306354, 20420118532,
    20457312386,
  ].map((run_id, i) =>
    activity({
      run_id,
      name: 'Morning Run',
      start_date_local:
        '2026-' + ['02-15', '03-29', '04-19', '04-19', '10-02', '10-05'][i],
      is_race: i === 5,
    })
  );
  const r = annual(rows, '2026');
  assert.deepEqual(r.events.map(reviewName), [
    '石家庄半程马拉松',
    '天津津南半程马拉松',
    '十月 5000 米比赛',
  ]);
  assert.deepEqual(r.races, [rows[5]]);
  assert.ok(rows.every((a) => a.name === 'Morning Run'));
});

test('review locates the annual milestone inside measured splits only', () => {
  const splits = [
    { end: 1000, time: 270 },
    { end: 2000, time: 600 },
  ];
  assert.equal(splitTime(splits, 1500), 435);
  assert.equal(splitTime(splits, 1000), 270);
  assert.equal(splitTime(splits, 2001), null);
  assert.equal(splitTime([], 1000), null);
});
test('training comparison excludes the entire local injury day', () => {
  const rows = ['Trail Run', 'Trail Run', 'Workout', 'Swim', 'Workout'].map(
    (type, i) =>
      activity({
        type,
        run_id: i === 1 ? 20483874905 : i,
        start_date_local: '2026-10-0' + [6, 7, 7, 8, 9][i] + ' 06:00:00',
      })
  );
  const r = annual(rows, '2026');
  assert.deepEqual(
    trainingChange(r, r.injury!).map((c) => [c.before, c.after]),
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 1],
    ]
  );
});

test('annual places count municipalities once, distinguish prefectures and use the filtered year', () => {
  const lake = activity({
    run_id: 19724709334,
    type: 'Ride',
    start_date_local: '2026-08-10',
  });
  const city = activity({
    run_id: 19668026775,
    type: 'Ride',
    start_date_local: '2026-08-09',
  });
  const rows = [
    lake,
    city,
    { ...lake, run_id: 19678978878 },
    { ...city, run_id: 17087999788, type: 'Train' },
    { ...city, run_id: 17895114247, start_date_local: '2025-03-29' },
  ];
  const { places, cities, prefectures, august } = visitedPlaces(
    annual(rows, '2026')
  );
  assert.equal(cities, 1);
  assert.equal(prefectures, 2);
  assert.equal(august, 3);
  assert.equal(places[0].name, '西宁市');
  assert.deepEqual(places[0].items, [city, lake]);
  assert.deepEqual(
    places
      .slice(1)
      .map((p) => p.short)
      .sort(),
    ['海北州', '海南州'].sort()
  );
  assert.equal(visitedPlaces(annual([], '2026')).places.length, 0);
});

test('review map covers every indexed place and keeps its label targets separate', () => {
  const markers = Object.keys(reviewPlaces).map((name) => placeMarker(name)!);
  for (const [i, m] of markers.entries()) {
    assert.ok(m && m.x > 0 && m.x < 260 && m.y > 0 && m.y < 187);
    assert.ok(
      m.labelX >= 18 && m.labelX <= 242 && m.labelY >= 8 && m.labelY <= 179
    );
    for (const other of markers.slice(0, i)) {
      assert.ok(
        Math.abs(m.labelX - other.labelX) >= 35 ||
          Math.abs(m.labelY - other.labelY) >= 16,
        JSON.stringify([m, other])
      );
    }
  }
  assert.equal(placeMarker('未定位'), null);
});
