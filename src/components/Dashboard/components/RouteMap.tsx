import { useEffect, useRef, useMemo, useState } from 'react';
import RunMap from '@/components/RunMap';
import {
  geoJsonForRuns,
  getBoundsForGeoData,
  sortDateFunc,
  type Activity,
  type IViewState,
} from '@/utils/utils';
import { useThemeChangeCounter } from '@/hooks/useTheme';
import { useLocale } from '../hooks/useLocale';
import { useTimelineRoutePosition } from '../hooks/useTimelineRoutePosition';

export function RouteMap({
  activities,
  selectedActivity,
  onClearSelection,
  onPick,
}: {
  activities: Activity[];
  allActivities?: Activity[];
  selectedActivity?: Activity | null;
  dark?: boolean;
  onPick: (activity: Activity) => void;
  onClearSelection?: () => void;
}) {
  const { locale } = useLocale();
  const cursorPosition = useTimelineRoutePosition();
  const counter = useThemeChangeCounter();
  const data = useMemo(() => {
    const geo = geoJsonForRuns(
      selectedActivity ? [selectedActivity] : [...activities].sort(sortDateFunc)
    );
    return {
      ...geo,
      features: geo.features.filter((f) => f.geometry.coordinates.length >= 2),
    };
  }, [activities, selectedActivity, counter]);
  const bounds = useMemo(() => {
    // Fit every segment of a selected activity without drawing across gaps.
    if (selectedActivity && data.features.length > 1) {
      return getBoundsForGeoData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: data.features.flatMap((f) => f.geometry.coordinates),
            },
          },
        ],
      });
    }
    return getBoundsForGeoData(data);
  }, [data, selectedActivity]);
  const [viewState, setViewState] = useState<IViewState>(bounds);
  const overview = useRef<{ activities: Activity[]; view: IViewState } | null>(
    null
  );
  useEffect(() => {
    const saved = overview.current;
    setViewState(
      !selectedActivity && saved?.activities === activities
        ? saved.view
        : bounds
    );
    if (!selectedActivity) overview.current = null;
  }, [activities, bounds, selectedActivity]);
  const select = (activity: Activity) => {
    overview.current = { activities, view: viewState };
    onPick(activity);
  };
  useEffect(() => {
    if (!selectedActivity || !onClearSelection) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) onClearSelection();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selectedActivity, onClearSelection]);
  const overviewButton = selectedActivity && onClearSelection && (
    <button
      type="button"
      className="text-xs text-[var(--color-muted)]"
      onClick={onClearSelection}
    >
      {locale === 'zh' ? '↩ 返回总览' : '↩ Back to overview'}
    </button>
  );
  return (
    <section
      id="race-route"
      aria-label={locale === 'zh' ? '路线地图' : 'Route map'}
      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]"
    >
      <div className="flex items-center justify-between p-5">
        <h2 className="text-lg font-bold">
          {locale === 'zh' ? '路线地图' : 'Route map'}
        </h2>
        {cursorPosition?.label &&
          cursorPosition.activityId === selectedActivity?.run_id && (
            <button
              type="button"
              className="text-xs font-semibold text-[var(--color-accent)]"
              onClick={() =>
                document
                  .getElementById('race-splits')
                  ?.scrollIntoView({ block: 'start' })
              }
            >
              ↩ {cursorPosition.label} km
            </button>
          )}
        {overviewButton ?? (
          <span className="text-xs text-[var(--color-muted)]">
            {
              new Set(data.features.map((feature) => feature.properties?.runId))
                .size
            }{' '}
            {locale === 'zh' ? '条轨迹' : 'routes'}
          </span>
        )}
      </div>
      <RunMap
        fullscreenAction={overviewButton}
        picker={
          selectedActivity
            ? undefined
            : { activities, select, zh: locale === 'zh' }
        }
        geoData={data}
        viewState={viewState}
        setViewState={setViewState}
        title={selectedActivity?.name || ''}
        thisYear="Total"
        changeYear={() => {}}
        showYearSelector={false}
        height={320}
        timelinePosition={
          cursorPosition?.activityId === selectedActivity?.run_id
            ? cursorPosition
            : null
        }
      />
      <div className="px-5 py-3 text-xs text-[var(--color-muted)]">
        {selectedActivity
          ? `${selectedActivity.name} · ${selectedActivity.start_date_local.slice(0, 10)}${!data.features.length ? (locale === 'zh' ? ' · 暂无轨迹' : ' · No route') : ''}`
          : !data.features.length
            ? locale === 'zh'
              ? '当前筛选下暂无轨迹'
              : 'No routes for these filters'
            : locale === 'zh'
              ? '悬停预览，点击路线查看活动或选择重叠记录'
              : 'Hover to preview or tap a route to explore activities'}
      </div>
    </section>
  );
}
