import { lazy, Suspense, useMemo, useRef } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Analytics } from '@vercel/analytics/react';
import useActivities from '@/hooks/useActivities';
import useSiteMetadata from '@/hooks/useSiteMetadata';
import { useTheme } from '@/hooks/useTheme';
import { isActivityExcludedFromTotals, type Activity } from '@/utils/utils';
import {
  LocaleProvider,
  useLocale,
} from '@/components/Dashboard/hooks/useLocale';
import { activityProvince } from '@/components/Dashboard/hooks/useActivities';
import { StatsCards } from '@/components/Dashboard/components/StatsCards';
import { ContributionHeatmap } from '@/components/Dashboard/components/ContributionHeatmap';
import { ActivityLog } from '@/components/Dashboard/components/ActivityLog';
import { ProfileCard } from '@/components/Dashboard/components/ProfileCard';
import { ChinaMap } from '@/components/Dashboard/components/ChinaMap';
import { RouteData } from '@/components/Dashboard/components/RouteData';
import { CalendarWidget } from '@/components/Dashboard/components/CalendarWidget';
import { PersonalBest } from '@/components/Dashboard/components/PersonalBest';
import {
  isRunning,
  matchesActivityFilter,
  matchesActivityTag,
  orderActivityTypes,
  selectedSports,
  sportStyle,
  toggleSport,
} from '@/components/Dashboard/utils/activityTypes';
import '@/components/Dashboard/index.css';
import { TimelineRouteProvider } from '@/components/Dashboard/hooks/useTimelineRoutePosition';
import { TYPE_LABELS } from '@/utils/displaySport';

const RouteMap = lazy(() =>
  import('@/components/Dashboard/components/RouteMap').then((m) => ({
    default: m.RouteMap,
  }))
);
const TracksPage = lazy(() =>
  import('@/components/Dashboard/components/TracksPage').then((module) => ({
    default: module.TracksPage,
  }))
);
const SummaryPage = lazy(() =>
  import('@/components/Dashboard/components/SummaryPage').then((module) => ({
    default: module.SummaryPage,
  }))
);

const YearReview = lazy(
  () => import('@/components/Dashboard/review/YearReview')
);

const DashboardContent = () => {
  const { activities, years, thisYear } = useActivities();
  const { siteTitle, description, keywords } = useSiteMetadata();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeSection = useRef<HTMLDivElement>(null);
  const types = useMemo(
    () => orderActivityTypes(activities.map((a) => a.type)),
    [activities]
  );
  const tag =
    params.get('race') === '1' || params.get('type') === 'Race'
      ? 'race'
      : params.get('workout') === '1'
        ? 'workout'
        : null;
  const requestedType = params.get('type');
  const sports = useMemo(
    () => selectedSports(requestedType, types),
    [requestedType, types]
  );
  const filter = sports.length > 1 ? sports : (sports[0] ?? 'all');
  const filterKey = sports.join(',') || 'all';
  const isSelected = (type: string) =>
    type === 'all' ? !sports.length : sports.includes(type);
  const year = years.includes(params.get('year') || '')
    ? Number(params.get('year'))
    : null;
  const selectedId = /^#run_\d+$/.test(location.hash)
    ? Number(location.hash.slice(5))
    : null;
  const selected = activities.find((a) => a.run_id === selectedId) || null;
  const province = params.get('province');
  const page = location.pathname.endsWith('/summary')
    ? 'summary'
    : params.get('page') === 'tracks'
      ? 'tracks'
      : 'home';
  const filtered = useMemo(
    () =>
      activities.filter(
        (a) =>
          matchesActivityFilter(a, filter) &&
          matchesActivityTag(a, tag) &&
          (year === null || a.start_date_local.startsWith(String(year)))
      ),
    [activities, filter, tag, year]
  );
  const exercise = useMemo(
    () => filtered.filter((a) => !isActivityExcludedFromTotals(a.type)),
    [filtered]
  );
  const allExercise = useMemo(
    () => activities.filter((a) => !isActivityExcludedFromTotals(a.type)),
    [activities]
  );
  const running = useMemo(
    () => activities.filter((a) => isRunning(a.type)),
    [activities]
  );
  const provinceFiltered = useMemo(
    () =>
      province
        ? filtered.filter((a) => activityProvince(a) === province)
        : filtered,
    [filtered, province]
  );
  const update = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    if (next.get('type') === 'Race') {
      next.delete('type');
      next.set('race', '1');
    }
    Object.entries(values).forEach(([key, value]) =>
      value == null ? next.delete(key) : next.set(key, value)
    );
    navigate({ pathname: '/', search: next.toString(), hash: '' });
  };
  const selectActivity = (activity: Activity | null, scrollToMap = true) => {
    const next = new URLSearchParams(params);
    if (activity) {
      if (page === 'summary') next.delete('page');
      if (province && activityProvince(activity) !== province)
        next.delete('province');
      if (year !== null && !activity.start_date_local.startsWith(String(year)))
        next.set('year', activity.start_date_local.slice(0, 4));
      if (!matchesActivityTag(activity, tag)) {
        next.delete('race');
        next.delete('workout');
        if (next.get('type') === 'Race') next.delete('type');
      }
      if (!matchesActivityFilter(activity, filter)) next.delete('type');
    }
    navigate({
      pathname: '/',
      search: next.toString(),
      hash: activity ? `#run_${activity.run_id}` : '',
    });
    if (
      activity &&
      scrollToMap &&
      page === 'home' &&
      window.matchMedia('(max-width: 1023px)').matches
    ) {
      requestAnimationFrame(() =>
        routeSection.current?.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'auto'
            : 'smooth',
        })
      );
    }
  };
  if (
    location.pathname.replace(/\/$/, '') === '/year-in-review/2026' ||
    params.get('page') === 'review'
  ) {
    return (
      <Suspense fallback={<div>正在打开年度回顾…</div>}>
        <YearReview activities={allExercise} />
      </Suspense>
    );
  }
  return (
    <div className={`running-dashboard ${theme === 'dark' ? 'dark' : ''}`}>
      <Helmet>
        <html lang={locale === 'zh' ? 'zh-CN' : 'en'} data-theme={theme} />
        <title>{siteTitle}</title>
        <meta name="description" content={description} />
        <meta name="keywords" content={keywords} />
      </Helmet>
      <header className="bg-[var(--color-bg)]/70 sticky top-0 z-50 border-b border-[var(--color-border)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/" className="text-xl font-bold">
              Liang<span className="text-[var(--color-run)]"> </span>page
            </Link>
            <Link
              to="/year-in-review/2026"
              state={{
                returnTo: location.pathname + location.search + location.hash,
              }}
              className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-300"
            >
              <svg
                width="23"
                height="16"
                viewBox="0 0 23 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M1 13L7 5L10 9L15 2L22 13" />
              </svg>
              2026 {locale === 'zh' ? '年度回顾' : 'Year in review'} ↗
            </Link>
          </div>
          <nav
            className="flex flex-wrap items-center gap-3 sm:gap-6"
            aria-label="主导航"
          >
            <button
              type="button"
              className={
                page === 'home'
                  ? 'text-sm font-medium text-[var(--color-accent)]'
                  : 'text-sm text-[var(--color-muted)]'
              }
              onClick={() => update({ page: null })}
            >
              {t('home')}
            </button>
            <button
              type="button"
              className={
                page === 'tracks'
                  ? 'text-sm font-medium text-[var(--color-accent)]'
                  : 'text-sm text-[var(--color-muted)]'
              }
              onClick={() => update({ page: 'tracks' })}
            >
              {t('tracks')}
            </button>
            <Link
              to="/summary"
              aria-current={page === 'summary' ? 'page' : undefined}
              className={
                page === 'summary'
                  ? 'text-sm font-medium text-[var(--color-accent)]'
                  : 'text-sm text-[var(--color-muted)]'
              }
            >
              Summary
            </Link>
            <Link to="/explore" className="text-sm text-[var(--color-muted)]">
              {locale === 'zh' ? '探索' : 'Explore'}
            </Link>
            <button
              type="button"
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              className="text-[var(--color-muted)]"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? '☼' : '☾'}
            </button>
            <button
              type="button"
              className="text-xs text-[var(--color-muted)]"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
            >
              {locale === 'zh' ? 'EN' : '中'}
            </button>
            <a
              href="https://github.com/SansStark/Liang_Worksout"
              aria-label="GitHub"
              className="text-sm text-[var(--color-muted)]"
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>
      <Suspense
        fallback={
          <div role="status" className="p-6">
            {t('loading')}
          </div>
        }
      >
        {page === 'summary' ? (
          <SummaryPage
            activities={allExercise}
            onSelectActivity={selectActivity}
          />
        ) : page === 'tracks' ? (
          <RouteData activities={filtered} selected={selected} wall>
            {(items, selection) => (
              <TracksPage
                activities={items}
                selectedActivity={selection}
                dark={theme === 'dark'}
                filter={filterKey}
                onSelectActivity={selectActivity}
                onBack={() => update({ page: null })}
              />
            )}
          </RouteData>
        ) : (
          <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">
            {activities.length === 0 && (
              <p
                role="status"
                className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 text-sm text-[var(--color-muted)]"
              >
                {locale === 'zh'
                  ? '还没有运动记录，连接并同步你的 Strava 后即可查看。'
                  : 'No activities yet. Connect and sync your Strava to get started.'}
              </p>
            )}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_380px]">
              <div className="min-w-0 space-y-6 overflow-hidden">
                <StatsCards
                  activities={exercise}
                  allActivities={running}
                  year={year}
                  filter="Run"
                  onSelectActivity={selectActivity}
                />
                <ContributionHeatmap
                  key={filterKey}
                  activities={filtered}
                  year={year ?? Number(thisYear || new Date().getFullYear())}
                  filter={filter}
                  onSelectActivity={selectActivity}
                />
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="活动类型"
                >
                  {['all', ...types].map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={isSelected(type)}
                      onClick={() =>
                        update({
                          type: toggleSport(sports, type),
                          province: null,
                        })
                      }
                      style={type === 'all' ? undefined : sportStyle(type)}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${type !== 'all' ? 'sport-label' : isSelected(type) ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)]'}`}
                    >
                      {type === 'all'
                        ? t('all')
                        : locale === 'zh'
                          ? TYPE_LABELS[type] || type
                          : type}
                    </button>
                  ))}
                </div>
                <ActivityLog
                  tag={tag}
                  setTag={(value) =>
                    update({
                      race: value === 'race' ? '1' : null,
                      workout: value === 'workout' ? '1' : null,
                    })
                  }
                  activities={filtered}
                  years={years.map(Number)}
                  year={year}
                  setYear={(value) =>
                    update({
                      year: value === null ? null : String(value),
                      province: null,
                    })
                  }
                  selectedActivity={selected}
                  onSelectActivity={(activity) =>
                    selectActivity(activity, false)
                  }
                />
                <p className="text-xs text-[var(--color-muted)]">
                  {locale === 'zh'
                    ? '全部类型热力图和运动汇总不含自驾、飞行和铁路；单独选择交通类型可查看对应热力图。年 / 月 / 周目标仅统计跑步类活动；目标为可配置的初始参考值。'
                    : 'The all-types heatmap and exercise totals exclude transport; select a transport type to view its heatmap. Year/month/week goals count running activities only. Targets are configurable defaults.'}
                </p>
              </div>
              <aside className="flex min-w-0 flex-col gap-6 overflow-hidden">
                <ProfileCard
                  activities={
                    tag
                      ? allExercise.filter((a) => matchesActivityTag(a, tag))
                      : allExercise
                  }
                  filter={filter}
                />
                <ChinaMap
                  activities={filtered}
                  filter={filter}
                  selectedProvince={province}
                  onSelectProvince={(value) => update({ province: value })}
                />
                <div ref={routeSection} className="scroll-mt-28">
                  <Suspense
                    fallback={
                      <div className="min-h-[430px]" role="status">
                        {t('loading')}
                      </div>
                    }
                  >
                    <RouteData
                      activities={provinceFiltered}
                      selected={selected}
                    >
                      {(items, selection) => (
                        <RouteMap
                          activities={items}
                          onPick={(activity) => selectActivity(activity, false)}
                          selectedActivity={selection}
                          onClearSelection={() => selectActivity(null)}
                        />
                      )}
                    </RouteData>
                  </Suspense>
                </div>
                <PersonalBest
                  activities={allExercise}
                  onSelectActivity={selectActivity}
                />
                <CalendarWidget
                  key={`${year ?? 'all'}-${filterKey}`}
                  activities={filtered}
                  selectedActivity={selected}
                  onSelectActivity={selectActivity}
                />
              </aside>
            </div>
          </main>
        )}
      </Suspense>
      <footer className="border-t border-[var(--color-border)] py-6 text-center text-sm text-[var(--color-muted)]">
        Liang ·{' '}
        <a href="https://github.com/yihong0618/running_page">
          running_page 3.0
        </a>
      </footer>
      {import.meta.env.VERCEL && <Analytics />}
    </div>
  );
};
export default function Dashboard() {
  return (
    <LocaleProvider>
      <TimelineRouteProvider>
        <DashboardContent />
      </TimelineRouteProvider>
    </LocaleProvider>
  );
}
