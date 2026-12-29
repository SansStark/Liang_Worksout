import { pointAt, type Point, type Trail } from './gpx';

export const bands = [
  { min: 25, color: '#cd80ff', label: '≥25%' },
  { min: 15, color: '#ff475d', label: '15–25%' },
  { min: 8, color: '#ff982f', label: '8–15%' },
  { min: 3, color: '#ffdc54', label: '3–8%' },
  { min: -3, color: '#54e99b', label: '±3%' },
  { min: -15, color: '#52c8ff', label: '−15 至 −3%' },
  { min: -Infinity, color: '#577dff', label: '<−15%' },
];
export const unknownColor = '#b8c4cb';
export function gradeColor(grade: number | null) {
  if (grade === null) return unknownColor;
  return bands.find((b) => grade >= b.min)!.color;
}

export type Climb = {
  number: number;
  from: number;
  to: number;
  length: number;
  rise: number;
  average: number;
  steepest: number;
  steepStart: number;
  bounds: Trail['bounds'];
  points: Point[];
};
export type Analysis = ReturnType<typeof analyze>;

function bestHundred(points: Point[]) {
  const first = points[0].distance,
    last = points[points.length - 1].distance;
  let steepest = -Infinity,
    steepStart = first;
  // For a piecewise linear profile, a maximum occurs with one end at a vertex.
  for (const p of points) {
    for (const d of [p.distance, p.distance - 100]) {
      const start = Math.max(first, Math.min(d, last - 100));
      const grade =
        pointAt(points, start + 100).elevation! -
        pointAt(points, start).elevation!;
      if (grade > steepest) {
        steepest = grade;
        steepStart = start;
      }
    }
  }
  return { steepest, steepStart };
}

// One entry per incoming GPX edge. A null grade never borrows height from another segment.
export function analyze({ points }: Trail) {
  const grades: (number | null)[] = Array(points.length).fill(null);
  const climbs: Climb[] = [];
  function run(begin: number, end: number) {
    if (end - begin < 2) return;
    const group = points.slice(begin, end);
    const first = group[0].distance,
      last = group[group.length - 1].distance;
    const span = Math.min(100, last - first);
    if (span < 30) return;
    let base = -1,
      peak = -1;
    function finish() {
      if (base < 0) return;
      const a = group[base],
        b = group[peak];
      const length = b.distance - a.distance,
        rise = b.elevation! - a.elevation!;
      const average = (100 * rise) / length;
      if (length >= 100 && rise >= 30 && average >= 3) {
        const section = group.slice(base, peak + 1);
        let w = Infinity,
          s = Infinity,
          e = -Infinity,
          n = -Infinity;
        for (const {
          xy: [x, y],
        } of section) {
          w = Math.min(w, x);
          s = Math.min(s, y);
          e = Math.max(e, x);
          n = Math.max(n, y);
        }
        climbs.push({
          number: climbs.length + 1,
          from: a.distance,
          to: b.distance,
          length,
          rise,
          average,
          points: section,
          bounds: [w, s, e, n],
          ...bestHundred(section),
        });
      }
      base = peak = -1;
    }

    for (let i = 1; i < group.length; i++) {
      const a = group[i - 1],
        b = group[i];
      const center = (a.distance + b.distance) / 2;
      const start = Math.max(first, Math.min(last - span, center - span / 2));
      const height =
        pointAt(group, start + span).elevation! -
        pointAt(group, start).elevation!;
      const grade = (100 * height) / span;
      grades[begin + i] = grade;
      // Allow short shelves and minor dips, but split sustained recoveries.
      if (
        peak >= 0 &&
        (group[peak].elevation! - b.elevation! >= 15 ||
          a.distance - group[peak].distance >= 250)
      )
        finish();
      if (grade >= 3 && b.elevation! > a.elevation!) {
        if (base < 0) base = i - 1;
        if (peak < 0 || b.elevation! > group[peak].elevation!) peak = i;
      }
    }
    finish();
  }
  let begin = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.start || p.elevation === null) {
      run(begin, i);
      begin = p.elevation === null ? i + 1 : i;
    }
  }
  run(begin, points.length);
  const sections: { from: number; to: number; color: string; climb: number }[] =
    [];
  let next = 0;
  for (let i = 1; i < points.length; i++) {
    if (points[i].start) continue;
    while (next < climbs.length && climbs[next].to < points[i].distance) next++;
    const current = climbs[next];
    const climb =
      current && points[i - 1].distance >= current.from ? current.number : 0;
    const color = gradeColor(grades[i]);
    const prior = sections[sections.length - 1];
    if (
      prior &&
      prior.to === i - 1 &&
      prior.color === color &&
      prior.climb === climb
    )
      prior.to = i;
    else sections.push({ from: i - 1, to: i, color, climb });
  }
  const largest = (field: 'rise' | 'steepest') =>
    climbs.reduce<Climb | null>(
      (best, c) => (!best || c[field] > best[field] ? c : best),
      null
    );
  return {
    grades,
    sections,
    climbs,
    highest: largest('rise'),
    steepest: largest('steepest'),
    hasGrades: grades.some((g) => g !== null),
    hasUnknown: grades.some((g, i) => g === null && !points[i].start),
  };
}

export function gradeAt(trail: Trail, analysis: Analysis, distance: number) {
  let lo = 1,
    hi = trail.points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (trail.points[mid].distance < distance) lo = mid + 1;
    else hi = mid;
  }
  return analysis.grades[lo];
}
