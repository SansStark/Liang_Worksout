import placeIndex from './places-2026.json';
import { isActivityExcludedFromTotals, type Activity } from '@/utils/utils';
import { isRunning } from '@/utils/displaySport';
import { activityProvince, parseMovingTime } from '../hooks/useActivities';
import { personalBests } from '../utils/personalBests';

export const km = (n: number, d = 0) =>
  (n / 1000).toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const day = (a: Activity) => a.start_date_local.slice(0, 10);
export const date = (a: Activity) => day(a).slice(5).replace('-', ' / ');
export const distance = (rows: Activity[]) =>
  rows.reduce((s, a) => s + a.distance, 0);
export const gain = (rows: Activity[]) =>
  rows.reduce((s, a) => s + (a.elevation_gain || 0), 0);
export const duration = (rows: Activity[]) =>
  rows.reduce((s, a) => s + parseMovingTime(a.moving_time), 0);
// Keep the Qinghai Lake composite and the longer of each verified pair of Tibet recordings.
// Only suppress a duplicate when its counterpart exists in the same export.
const overlapping = new Map([
  [19678978878, 19724709334],
  [19693240864, 19724709334],
  [19706250702, 19724709334],
  [19763259478, 19763533442],
  [19776512874, 19776270344],
  [19807295592, 19808376866],
  [19822855119, 19822889332],
]);
const tibetIds = new Set([
  19737917135, 19740062942, 19763533442, 19763259478, 19776270344, 19776512874,
  19793325831, 19807295592, 19808376866, 19822889332, 19822855119,
]);
// Titles confirmed by Liang. Leave the original names and dashboard race flags intact.
const reviewNames = new Map<number, string>([
  [17895114247, '石家庄半程马拉松'],
  [18165306354, '天津津南半程马拉松'],
  [20457312386, '十月 5000 米比赛'],
]);
export const reviewName = (a: Activity) => reviewNames.get(a.run_id) ?? a.name;

export function annual(input: Activity[], year: string) {
  const ids = new Set(input.map((a) => a.run_id));
  const source = input.filter(
    (a) =>
      !isActivityExcludedFromTotals(a.type) &&
      ![19295041577, 19473829982, 19474401804].includes(a.run_id)
  );
  const rows = source.filter((a) => !ids.has(overlapping.get(a.run_id) ?? -1));

  const all = rows
    .filter(
      (a) =>
        day(a).startsWith(year + '-') && !isActivityExcludedFromTotals(a.type)
    )
    .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
  const calendar = source.filter(
    (a) =>
      day(a).startsWith(year + '-') &&
      (!overlapping.has(a.run_id) ||
        all.includes(a) ||
        overlapping.get(a.run_id) === 19724709334)
  );
  const daily = calendar.filter(
    (a) =>
      a.run_id !== 19724709334 ||
      !calendar.some((b) => b.run_id === 19678978878)
  );
  const days = new Set(daily.map(day).sort());
  let streakEnd = '';
  let streak = 0,
    chain = 0,
    previous = 0;
  for (const d of days) {
    const now = Date.parse(d);
    chain = now - previous === 86400000 ? chain + 1 : 1;
    if (chain > streak) streakEnd = d;
    streak = Math.max(chain, streak);
    previous = now;
  }
  const groups = Array.from(new Set(all.map((a) => a.type)), (type) => {
    const items = all.filter((a) => a.type === type);
    return { type, items, seconds: duration(items), up: gain(items) };
  }).sort((a, b) => b.seconds - a.seconds);
  const runs = all.filter((a) => isRunning(a.type));
  const trails = runs.filter(
    (a) => a.type === 'Trail Run' || a.subtype === 'trail'
  );
  const roads = runs.filter((a) => !trails.includes(a));
  const rides = all.filter((a) => a.type === 'Ride');
  const longest = (items: Activity[]) =>
    [...items].sort((a, b) => b.distance - a.distance)[0];
  const races = all.filter((a) => a.is_race);
  const events = all.filter(
    (a) => a.is_race || a.run_id === 19648578958 || reviewNames.has(a.run_id)
  );
  const injury = all.find((a) => a.run_id === 20483874905);
  const recovery = injury ? all.filter((a) => day(a) > day(injury)) : [];
  const months = Array.from({ length: 12 }, (_, i) =>
    all.filter((a) => Number(day(a).slice(5, 7)) === i + 1)
  );
  const cold = all
    .filter((a) => a.temperature_min != null)
    .sort((a, b) => a.temperature_min! - b.temperature_min!)[0];
  const hot = all
    .filter((a) => a.temperature_max != null)
    .sort((a, b) => b.temperature_max! - a.temperature_max!)[0];
  const provinces = Array.from(
    new Set(all.map(activityProvince).filter(Boolean))
  );
  const history = rows
    .filter(
      (a) => day(a).slice(0, 4) < year && !isActivityExcludedFromTotals(a.type)
    )
    .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
  const prior = history.filter((a) => day(a).slice(0, 4) === String(+year - 1));
  const earliest = [...all].sort((a, b) =>
    a.start_date_local.slice(11).localeCompare(b.start_date_local.slice(11))
  )[0];
  const food = all.filter((a) => /觅食|消食|肉夹馍|蹄花|驴肉火烧/.test(a.name));
  const century = rides.filter((a) => a.distance >= 100000);
  const streakStart = streakEnd
    ? new Date(Date.parse(streakEnd) - (streak - 1) * 86400000)
        .toISOString()
        .slice(0, 10)
    : '';
  return {
    injury,
    recovery,
    events,
    daily,
    tibet: rides.filter((a) => tibetIds.has(a.run_id)),
    history,
    prior,
    earliest,
    food,
    century,
    streakStart,
    streakEnd,
    year,
    all,
    days,
    streak,
    groups,
    runs,
    trails,
    roads,
    rides,
    ride: longest(rides),
    trail: longest(trails),
    races,

    months,
    cold,
    hot,
    provinces,
    bests: personalBests(runs)
      .slice(2)
      .filter((b) => b.activity),
    seconds: duration(all),
    meters: distance(all),
    up: gain(all),
  };
}
export type Annual = ReturnType<typeof annual>;

export function milestones(rows: Activity[]) {
  const hits: { a: Activity; mark: number }[] = [];
  let total = 0;
  for (const a of rows) {
    total += a.distance;
    while (total >= (hits.length + 1) * 1e6)
      hits.push({ a, mark: (hits.length + 1) * 1000 });
  }
  return hits;
}
export const clock = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
export function bestName(key: string) {
  return key === 'Half Marathon' ? '半马' : key === 'Marathon' ? '全马' : key;
}

// Only merge confirmed aliases, before counting each person once per activity.
const friendAliases = new Map([
  ['聶', '聶维'],
  ['聂哥', '聶维'],
  ['杨pro', '聶维'],
  ['杨哥', '聶维'],
  ['覃', '大佬'],
  ['10分大佬', '大佬'],
]);

// Confirmed by Liang, even when the original title omits the name.
const withYuxin = new Set([19263556659, 19648578958, 20248914614]);
export function companions(rows: Activity[]) {
  const byName = new Map<string, Activity[]>();
  const shared: Activity[] = [];
  for (const a of rows) {
    const suffix = a.name.match(/(?<![a-z])with(?!out)(.+)/i)?.[1];

    const names = new Set(
      (suffix || '')
        .split(/[，,。；;➕+丨|！!]/)[0]
        .split('、')
        .map((s) => s.trim())
        .map((name) => friendAliases.get(name.toLowerCase()) ?? name)
        .filter(Boolean)
    );
    if (withYuxin.has(a.run_id)) names.add('语昕');
    if (!names.size) continue;
    shared.push(a);
    for (const name of names) {
      const items = byName.get(name) ?? [];
      items.push(a);
      byName.set(name, items);
    }
  }
  const people = Array.from(byName, ([name, items]) => ({ name, items })).sort(
    (a, b) => b.items.length - a.items.length
  );
  return { shared, people };
}

export function runningMilestone(runs: Activity[]) {
  const hit = milestones(runs).find((m) => m.mark === 2000);
  if (!hit) return null;
  const before = distance(runs.slice(0, runs.indexOf(hit.a)));
  return { activity: hit.a, at: hit.mark * 1000 - before };
}

// Compare the same recorded distances, independently of the full activity lengths.
export function springEfforts(march: Activity, april: Activity) {
  const effort = (a: Activity, meters: number) =>
    a.best_efforts?.find(
      (e) => Math.abs(e.distance - meters) <= 1 && e.elapsed_time > 0
    )?.elapsed_time;
  const first = effort(march, 21097.5),
    second = effort(april, 21097.5);
  return {
    first,
    second,
    secondsGained: first && second ? first - second : null,
    ten: effort(march, 10000),
  };
}

// Interpolate only inside a measured split, never beyond the finish.
export function splitTime(
  splits: { end: number; time: number }[],
  meters: number
) {
  let prev = { end: 0, time: 0 };
  for (const next of splits) {
    if (next.end <= prev.end || next.time < prev.time || meters < prev.end)
      return null;
    if (next.end >= meters)
      return (
        prev.time +
        ((next.time - prev.time) * (meters - prev.end)) / (next.end - prev.end)
      );
    prev = next;
  }
  return null;
}
export function trainingChange(r: Annual, injury: Activity) {
  return [
    { type: 'Run', label: '公路跑', rows: r.roads },
    { type: 'Trail Run', label: '越野跑', rows: r.trails },
    {
      type: 'Swim',
      label: '游泳',
      rows: r.all.filter((a) => a.type === 'Swim'),
    },
    {
      type: 'Workout',
      label: '健身',
      rows: r.all.filter((a) => a.type === 'Workout'),
    },
  ].map(({ type, label, rows }) => ({
    type,
    label,
    before: rows.filter((a) => day(a) < day(injury)).length,
    after: rows.filter((a) => day(a) > day(injury)).length,
  }));
}

// Match against the filtered annual rows, not all tracks in the offline index.
// Activity metadata is available before the separately loaded GPS assets.
export function visitedPlaces(r: Annual) {
  const byId = new Map(r.all.map((a) => [a.run_id, a]));
  const places = Object.entries(placeIndex)
    .flatMap(([name, ids]) => {
      const items = ids
        .flatMap((id) => byId.get(id) ?? [])
        .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
      if (!items.length) return [];
      const city = name.endsWith('市');
      const short = city
        ? name.slice(0, -1)
        : name.replace(/藏族(羌族)?自治州$/, '州');
      return [{ name, short, city, items, first: items[0] }];
    })
    .sort((a, b) =>
      a.first.start_date_local.localeCompare(b.first.start_date_local)
    );
  const cities = places.filter((p) => p.city).length;
  const august = places.filter((p) =>
    p.items.some((a) => day(a).startsWith('2026-08'))
  ).length;
  return { places, cities, prefectures: places.length - cities, august };
}
