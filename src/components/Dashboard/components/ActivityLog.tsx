import { Fragment, useState, useMemo, useRef } from 'react';
import { ballSportIcon, TYPE_LABELS } from '@/utils/displaySport';
import { summarize } from '../utils/summary';
import type { Activity, SportFilter } from '../types';
import { sportStyle, type ActivityTag } from '../utils/activityTypes';
import { formatDuration } from '../hooks/useActivities';
import {
  formatPaceOrSpeed,
  formatSpeed,
  formatTemperatureRange,
  isActivityDisplayOnly,
  isTransportActivity,
} from '@/utils/utils';
import { SHOW_ELEVATION_GAIN } from '@/utils/const';
import {
  compareActivities,
  type ActivitySortKey,
  type SortDirection,
} from '../utils/activitySort';
import { useLocale } from '../hooks/useLocale';
import { ActivityPaceRow } from './ActivityPaceRow';

interface ActivityLogProps {
  activities: Activity[];
  years: number[];
  year: number | null;
  setYear: (y: number | null) => void;
  selectedActivity?: Activity | null;
  onSelectActivity?: (a: Activity | null) => void;
  filter?: SportFilter;
  tag?: ActivityTag;
  setTag?: (value: ActivityTag) => void;
}

const PAGE_SIZE = 16;

type DistanceFilter = 'all' | '10' | '20' | '40';

export function activityMatcher(query: string) {
  const normalize = (value: string) =>
    value
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\uFE0F\u20E3]/g, '');
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (activity: Activity) => {
    if (!terms.length) return true;
    const { name, type, ballSport } = activity;
    const detail = ballSport
      ? [
          ballSport,
          TYPE_LABELS[ballSport],
          ballSport === 'TableTennis' ? 'Table Tennis Ping Pong' : '',
        ].join(' ')
      : '';
    const text = normalize(
      `${name ?? ''} ${type} ${TYPE_LABELS[type] ?? ''} ${detail}`
    );
    return terms.every((term) => text.includes(term));
  };
}

function activityTypeLabel(a: Activity, locale: string) {
  if (a.type !== 'Ball Sports') return a.type;
  const sport = a.ballSport ?? a.type;
  if (locale === 'zh') return TYPE_LABELS[sport];
  return sport.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function typeIcon(type: string): string {
  const icons: Record<string, string> = {
    Run: '🏃',
    'Trail Run': '🏃',
    Ride: '🚴',
    Hike: '🥾',
    Workout: '🏋',
    'Ball Sports': '🏸',
    Flight: '✈',
    RoadTrip: '🚗',
    Train: '🚆',
  };
  return ballSportIcon(type) ?? icons[type] ?? '📌';
}

export function ActivityLog({
  activities,
  years,
  year,
  setYear,
  tag = null,
  setTag,
  selectedActivity,
  onSelectActivity,
}: ActivityLogProps) {
  const { t, locale } = useLocale();
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const changeQuery = (value: string) => {
    if (selectedActivity) onSelectActivity?.(null);
    setQuery(value);
    setPage(0);
  };
  const [distFilter, setDistFilter] = useState<DistanceFilter>('all');
  const [sortKey, setSortKey] = useState<ActivitySortKey>('date');
  const [sortDirection, setSortDirection] =
    useState<SortDirection>('descending');
  const columns: ActivitySortKey[] = [
    'date',
    'type',
    'name',
    'distance',
    ...(SHOW_ELEVATION_GAIN ? (['elevation'] as const) : []),
    'duration',
    'pace',
    'hr',
    'weather',
  ];

  const handleSort = (key: ActivitySortKey) => {
    setSortKey(key);
    setSortDirection(
      key === sortKey
        ? sortDirection === 'ascending'
          ? 'descending'
          : 'ascending'
        : key === 'name' || key === 'type'
          ? 'ascending'
          : 'descending'
    );
    setPage(0);
  };

  const sorted = useMemo(() => {
    const matches = activityMatcher(query);
    const filtered = activities.filter((a) => {
      if (!matches(a)) return false;
      const km = a.distance / 1000;
      switch (distFilter) {
        case '10':
          return km >= 10;
        case '20':
          return km >= 20;
        case '40':
          return km >= 40;
        default:
          return true;
      }
    });
    return filtered.sort((a, b) =>
      compareActivities(a, b, sortKey, sortDirection, locale)
    );
  }, [activities, distFilter, sortKey, sortDirection, locale, query]);
  const totals = useMemo(
    () => (query.trim() ? summarize(sorted) : null),
    [query, sorted]
  );
  const selectedId = selectedActivity?.run_id;
  const [previousSelection, setPreviousSelection] = useState(selectedId);
  const [previousSorted, setPreviousSorted] = useState(sorted);
  if (previousSelection !== selectedId || previousSorted !== sorted) {
    setPreviousSelection(selectedId);
    setPreviousSorted(sorted);
    const idx = sorted.findIndex((a) => a.run_id === selectedId);
    if (idx >= 0) {
      setPage(Math.floor(idx / PAGE_SIZE));
    } else if (
      selectedActivity &&
      query &&
      !activityMatcher(query)(selectedActivity)
    ) {
      setQuery('');
    } else if (selectedId != null && distFilter !== 'all') {
      setDistFilter('all');
    } else {
      setPage(
        Math.min(page, Math.max(0, Math.ceil(sorted.length / PAGE_SIZE) - 1))
      );
    }
  }

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const pageData = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div
      aria-label={t('activityLog')}
      role="region"
      className="activity-log-card rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-6"
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('activityLog')}</h2>
        <span className="text-sm text-[var(--color-muted)]">
          {t('showing')} {sorted.length ? page * PAGE_SIZE + 1 : 0}-
          {Math.min((page + 1) * PAGE_SIZE, sorted.length)} {t('of')}{' '}
          {sorted.length}
        </span>
      </div>

      <div className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-[var(--color-muted)] focus-within:border-[var(--color-accent)]">
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          ref={input}
          role="searchbox"
          aria-label={t('searchActivities')}
          placeholder={t('searchActivities')}
          className="outline-none! h-11 min-w-0 flex-1 bg-transparent text-base text-[var(--color-text)] placeholder:text-[var(--color-muted)] sm:text-sm"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.nativeEvent.isComposing &&
              query
            )
              changeQuery('');
          }}
        />
        {query && (
          <button
            type="button"
            aria-label={t('clearSearch')}
            className="-mr-3 h-11 w-11 text-xl hover:text-[var(--color-text)]"
            onClick={() => {
              changeQuery('');
              input.current?.focus();
            }}
          >
            ×
          </button>
        )}
      </div>
      {/* Year tabs */}
      <div
        role="group"
        aria-label={locale === 'zh' ? '活动年份' : 'Activity year'}
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        <button
          aria-pressed={year === null}
          onClick={() => {
            onSelectActivity?.(null);
            setYear(null);
            setPage(0);
          }}
          className={`rounded-full px-3 py-1 text-xs font-medium ${year === null ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
        >
          {t('all')}
        </button>
        {years.map((y) => (
          <button
            key={y}
            aria-pressed={year === y}
            onClick={() => {
              onSelectActivity?.(null);
              setYear(y);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${year === y ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {y}
          </button>
        ))}
      </div>

      {/* Distance filter */}
      <div
        role="group"
        aria-label={locale === 'zh' ? '活动距离' : 'Activity distance'}
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        {(
          [
            ['all', t('all')],
            ['10', '10km+'],
            ['20', '20km+'],
            ['40', '40km+'],
          ] as [DistanceFilter, string][]
        ).map(([val, label]) => (
          <button
            key={val}
            aria-pressed={distFilter === val}
            onClick={() => {
              onSelectActivity?.(null);
              setDistFilter(val);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${distFilter === val ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label={locale === 'zh' ? '活动标签' : 'Activity tags'}
        className="mb-5 flex flex-wrap items-center gap-2"
      >
        {(
          [
            ['race', locale === 'zh' ? '比赛' : 'Race'],
            ['workout', locale === 'zh' ? '强度课' : 'Workout'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={tag === value}
            onClick={() => {
              setTag?.(tag === value ? null : value);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${tag === value ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="status" aria-atomic="true">
        {totals && (
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm tabular-nums text-[var(--color-muted)]">
            <strong className="text-[var(--color-accent)]">
              {totals.count} {t('activities')}
            </strong>
            <span>
              {t('totalDistance')}{' '}
              <b className="text-[var(--color-text)]">
                {(totals.distance / 1000).toFixed(2)} km
              </b>
            </span>
            <span>
              {t('movingTimeTotal')}{' '}
              <b className="text-[var(--color-text)]">
                {formatDuration(totals.seconds)}
              </b>
            </span>
          </div>
        )}
      </div>
      {sorted.length > 0 && (
        <p className="table-scroll-hint mb-2 text-xs text-[var(--color-muted)]">
          {locale === 'zh'
            ? '点击表头排序，左右滑动查看更多数据，点击记录查看路线'
            : 'Click a header to sort; swipe for details; select a run to view its route'}
        </p>
      )}
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-left text-[var(--color-muted)]">
              {columns.map((key) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={key === sortKey ? sortDirection : 'none'}
                  className="whitespace-nowrap pb-3 pr-4 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => handleSort(key)}
                    title={
                      key === 'weather'
                        ? locale === 'zh'
                          ? '按平均气温排序'
                          : 'Sort by average temperature'
                        : key === 'pace'
                          ? locale === 'zh'
                            ? '按平均速度排序'
                            : 'Sort by average speed'
                          : undefined
                    }
                    className={`inline-flex items-center gap-1 rounded transition-colors hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${key === sortKey ? 'text-[var(--color-accent)]' : ''}`}
                  >
                    {t(key)}
                    {key === sortKey && (
                      <span aria-hidden="true">
                        {sortDirection === 'ascending' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!pageData.length && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-10 text-[var(--color-muted)]"
                >
                  <div className="sticky left-0 w-[min(100%,95cqw)] text-center">
                    {locale === 'zh'
                      ? '没有符合筛选条件的活动，请尝试其他关键词或调整筛选条件'
                      : 'No activities found. Try another keyword or change the filters.'}
                  </div>
                </td>
              </tr>
            )}
            {pageData.map((a) => (
              <Fragment key={a.run_id}>
                <tr
                  aria-label={`${a.start_date_local.slice(0, 10)} ${a.name}`}
                  tabIndex={onSelectActivity ? 0 : undefined}
                  aria-selected={selectedActivity?.run_id === a.run_id}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelectActivity?.(
                        selectedActivity?.run_id === a.run_id ? null : a
                      );
                    }
                  }}
                  onClick={() =>
                    onSelectActivity?.(
                      selectedActivity?.run_id === a.run_id ? null : a
                    )
                  }
                  className={`border-[var(--color-border)]/30 cursor-pointer border-b transition-colors ${
                    selectedActivity?.run_id === a.run_id
                      ? 'bg-[var(--color-accent)]/10 border-l-2 border-l-[var(--color-accent)]'
                      : 'hover:bg-[var(--color-bg)]'
                  }`}
                >
                  <td className="py-3 text-[var(--color-muted)]">
                    {a.start_date_local.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="py-3">
                    <span
                      className="sport-label whitespace-nowrap font-medium"
                      style={sportStyle(a.type, a.subtype)}
                    >
                      {typeIcon(a.ballSport ?? a.type)}{' '}
                      {activityTypeLabel(a, locale)}
                    </span>
                  </td>
                  <td className="py-3">{a.name || t('run')}</td>
                  <td className="py-3 font-mono font-medium">
                    {(a.distance / 1000).toFixed(1)}
                    <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
                      km
                    </span>
                  </td>
                  {SHOW_ELEVATION_GAIN && (
                    <td className="py-3 font-mono text-[var(--color-muted)]">
                      {isActivityDisplayOnly(a.type) ||
                      ['Workout', 'Ball Sports'].includes(a.type) ? (
                        '--'
                      ) : (
                        <>
                          {(a.elevation_gain ?? 0).toFixed(0)}
                          <span className="ml-1 text-xs">m</span>
                        </>
                      )}
                    </td>
                  )}
                  <td className="py-3 text-[var(--color-muted)]">
                    {formatDuration(a.moving_time)}
                  </td>
                  <td className="py-3 text-[var(--color-muted)]">
                    {isTransportActivity(a.type)
                      ? formatSpeed(a.average_speed)
                      : formatPaceOrSpeed(a.average_speed, a.type)}
                  </td>
                  <td className="py-3 text-[var(--color-muted)]">
                    {a.average_heartrate
                      ? Math.round(a.average_heartrate)
                      : '--'}
                  </td>
                  <td className="whitespace-nowrap py-3 text-[var(--color-muted)]">
                    {isActivityDisplayOnly(a.type)
                      ? '--'
                      : formatTemperatureRange(
                          a.temperature_min,
                          a.temperature_max,
                          a.weather_code
                        ) || '--'}
                  </td>
                </tr>
                {selectedActivity?.run_id === a.run_id && (
                  <ActivityPaceRow activity={a} columns={columns.length} />
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
        <button
          aria-label={
            locale === 'zh' ? '上一页活动' : 'Previous activities page'
          }
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-30"
        >
          ←
        </button>
        <span className="text-sm text-[var(--color-muted)]">
          {t('page')} {totalPages ? page + 1 : 0} {t('pageOf')} {totalPages}{' '}
          {t('pages')}
        </span>
        <button
          aria-label={locale === 'zh' ? '下一页活动' : 'Next activities page'}
          onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          disabled={page >= totalPages - 1}
          className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-30"
        >
          →
        </button>
      </div>
    </div>
  );
}
