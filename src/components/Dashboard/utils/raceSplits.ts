import { routePositionAtTime, type RoutePoint } from './paceTimeline';

export interface RaceSplit {
  end: number;
  time: number;
  moving: number | null;
  heart: number | null;
  heart_seconds: number;
  up: number | null;
  down: number | null;
}

export function groupSplits(splits: RaceSplit[], step: 1 | 5, moving: boolean) {
  const result = [];
  for (let i = 0; i < splits.length; i += step) {
    const group = splits.slice(i, i + step);
    const last = group[group.length - 1];
    const start = splits[i - 1]?.time ?? 0;
    const from = splits[i - 1]?.end ?? 0;
    const km = (last.end - from) / 1000;
    const sum = (key: 'up' | 'down' | 'moving') =>
      group.some((s) => s[key] == null)
        ? null
        : group.reduce((n, s) => n + s[key]!, 0);
    const seconds = group.reduce((n, s) => n + s.heart_seconds, 0);
    const paceTime = moving ? sum('moving') : last.time - start;
    result.push({
      from,
      end: last.end,
      start,
      time: last.time,
      pace: paceTime && km > 0 ? paceTime / km : null,
      full: km === step,
      heart: seconds
        ? Math.round(
            group.reduce((n, s) => n + (s.heart ?? 0) * s.heart_seconds, 0) /
              seconds
          )
        : null,
      up: sum('up'),
      down: sum('down'),
    });
  }
  return result;
}

// Clip each continuous GPS interval separately to avoid bridging recording gaps.
export function splitLines(points: RoutePoint[], start: number, end: number) {
  const lines: [number, number][][] = [];
  let line: [number, number][] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (b[0] <= start) continue;
    if (a[0] >= end) break;
    if (
      a[1] == null ||
      a[2] == null ||
      b[1] == null ||
      b[2] == null ||
      b[0] - a[0] > 30
    ) {
      line = [];
      continue;
    }
    if (!line.length) {
      line.push(routePositionAtTime(points, Math.max(start, a[0]))!);
      lines.push(line);
    }
    line.push(routePositionAtTime(points, Math.min(end, b[0]))!);
  }
  return lines;
}
