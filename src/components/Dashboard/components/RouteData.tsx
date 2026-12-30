import { useEffect, useState, useMemo, useRef, type ReactNode } from 'react';
import urls from 'virtual:activity-routes';
import { withRoute } from '@/static/displayActivities';
import type { Activity } from '../types';
import { useLocale } from '../hooks/useLocale';
import { isMapRoute } from '../utils/mapRoutes';

const cache = new Map<string, Record<number, string>>();
const pending = new Map<string, Promise<void>>();
const hydrated = new WeakMap<Activity, Activity>();
function loadYear(year: string) {
  const existing = pending.get(year);
  if (existing) return existing;
  const request = fetch(urls[year])
    .then(async (response) => {
      if (!response.ok) throw new Error('Failed to load routes');
      const rows = await response.json();
      if (
        !rows ||
        typeof rows !== 'object' ||
        Array.isArray(rows) ||
        Object.values(rows).some((line) => typeof line !== 'string')
      )
        throw new Error('Invalid routes');
      cache.set(year, rows);
    })
    .finally(() => pending.delete(year));
  pending.set(year, request);
  return request;
}

// An excluded activity must neither request a year nor use already cached GPS.
const yearOf = (a: Activity) =>
  isMapRoute(a) ? a.start_date_local.slice(0, 4) : '';
function hydrate(row: Activity) {
  const line = cache.get(yearOf(row))?.[row.run_id];
  if (!line) return row;
  if (!hydrated.has(row))
    hydrated.set(row, withRoute({ ...row, summary_polyline: line }));
  return hydrated.get(row)!;
}

export function RouteData({
  activities,
  selected,
  wall = false,
  children,
}: {
  activities: Activity[];
  selected: Activity | null;
  wall?: boolean;
  children: (items: Activity[], selection: Activity | null) => ReactNode;
}) {
  const { locale } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(wall);
  const [failed, setFailed] = useState('');
  const [attempt, retry] = useState(0);
  const [, redraw] = useState(0);
  useEffect(() => {
    if (visible) return;
    if (!window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: '220px' }
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, [visible]);
  const enabled = visible || !!selected;
  useEffect(() => {
    if (enabled && !wall)
      void import('./RouteMap').catch(() => {
        /* React.lazy handles errors at render time. */
      });
  }, [enabled, wall]);
  const years = useMemo(() => {
    const needed = new Set<string>();
    if (enabled) {
      if (wall || !selected)
        activities.forEach((row) => needed.add(yearOf(row)));
      if (selected) needed.add(yearOf(selected));
    }
    return [...needed]
      .filter((year) => urls[year])
      .sort()
      .reverse()
      .join(',');
  }, [activities, selected, wall, enabled]);
  const missing = years
    .split(',')
    .filter((y) => y && !cache.has(y))
    .join(',');
  useEffect(() => {
    if (!missing) return;
    let active = true;
    Promise.all(missing.split(',').map(loadYear)).then(
      () => {
        if (active) redraw((n) => n + 1);
      },
      () => {
        if (active) setFailed(years);
      }
    );
    return () => {
      active = false;
    };
  }, [missing, years, attempt]);
  const complete =
    enabled &&
    !missing &&
    activities.every((row) => !urls[yearOf(row)] || cache.has(yearOf(row)));
  const items = useMemo(
    () => (complete ? activities.map(hydrate) : activities),
    [activities, complete]
  );
  const zh = locale === 'zh';
  return (
    <div ref={root}>
      {enabled && !missing ? (
        children(items, selected ? hydrate(selected) : null)
      ) : (
        <div
          role="status"
          className="grid min-h-[430px] place-items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] text-sm text-[var(--color-muted)]"
        >
          {missing && failed === years ? (
            <button
              onClick={() => {
                setFailed('');
                retry((n) => n + 1);
              }}
            >
              {zh ? '轨迹加载失败，点击重试' : 'Routes unavailable · Retry'}
            </button>
          ) : zh ? (
            '正在加载轨迹…'
          ) : (
            'Loading routes…'
          )}
        </div>
      )}
    </div>
  );
}
