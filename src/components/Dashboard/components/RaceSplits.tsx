import { useMemo, useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import {
  useTimelineRoutePosition,
  useUpdateTimelineRoutePosition,
} from '../hooks/useTimelineRoutePosition';
import { BAND_COLORS, paceBand, type PaceRun } from '../utils/paceTimeline';
import { groupSplits, splitLines } from '../utils/raceSplits';

function duration(seconds: number) {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = String(Math.floor(total / 60) % 60);
  return (
    (h ? h + ':' + m.padStart(2, '0') : m) +
    ':' +
    String(total % 60).padStart(2, '0')
  );
}

export function RaceSplits({
  run,
  trail,
  onSelect,
}: {
  run: PaceRun;
  trail: boolean;
  onSelect: (time: number | null) => void;
}) {
  const zh = useLocale().locale === 'zh';
  const [step, setStep] = useState<1 | 5>(1);
  const [moving, setMoving] = useState(false);
  const position = useTimelineRoutePosition();
  const update = useUpdateTimelineRoutePosition();
  const rows = useMemo(
    () => groupSplits(run.splits ?? [], step, moving),
    [run, step, moving]
  );
  if (!rows.length)
    return (
      <p className="mt-3 text-xs text-[var(--color-muted)]">
        {zh ? '暂无比赛分段数据' : 'Race splits unavailable'}
      </p>
    );
  const best = Math.min(
    ...rows.filter((r) => r.full && r.pace).map((r) => r.pace!)
  );
  const scale = Number.isFinite(best) ? best : rows[0].pace;
  const selected =
    position?.activityId === run.id && position.label ? position : null;
  const clear = () => {
    update(null);
    onSelect(null);
  };
  const toggle = (label: string, active: boolean, click: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      onClick={click}
      className={
        active
          ? 'rounded-md bg-[var(--color-accent)] px-2 text-[var(--color-on-accent)]'
          : 'rounded-md px-2 text-[var(--color-muted)]'
      }
    >
      {label}
    </button>
  );
  const headers = zh
    ? [
        '距离 km',
        '配速 /km',
        '心率 bpm',
        '爬升 m',
        ...(trail ? ['下降 m'] : []),
        '分段用时',
        '累计用时',
      ]
    : [
        'km',
        'Pace /km',
        'HR bpm',
        'Gain m',
        ...(trail ? ['Loss m'] : []),
        'Split',
        'Elapsed',
      ];
  return (
    <section
      id="race-splits"
      className="mt-4 scroll-mt-28 border-t border-[var(--color-border)] pt-3 text-xs tabular-nums"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-bold">
          {zh ? '比赛分段' : 'Race splits'}
        </h3>
        <div className="rounded-lg bg-[var(--color-bg)] p-0.5">
          {([1, 5] as const).map((n) =>
            toggle(
              zh ? (n === 1 ? '每公里' : '每 5 公里') : n + ' km',
              step === n,
              () => {
                if (step !== n) {
                  clear();
                  setStep(n);
                }
              }
            )
          )}
        </div>
        {run.splits?.some((s) => s.moving != null) && (
          <div className="rounded-lg bg-[var(--color-bg)] p-0.5">
            {toggle(zh ? '实际配速' : 'Elapsed pace', !moving, () =>
              setMoving(false)
            )}
            {toggle(zh ? '移动配速' : 'Moving pace', moving, () =>
              setMoving(true)
            )}
          </div>
        )}
      </div>
      <div className="my-2 flex flex-wrap items-center justify-between gap-1 text-[var(--color-muted)]">
        <span>
          {moving
            ? zh
              ? '仅配速扣除停留时间，用时仍含停留'
              : 'Only pace excludes stops'
            : zh
              ? '配速和用时均含停留'
              : 'Pace and time include stops'}
        </span>
        {selected ? (
          selected.lines?.length ? (
            <button
              type="button"
              className="font-semibold text-[var(--color-accent)]"
              onClick={() =>
                document
                  .getElementById('race-route')
                  ?.scrollIntoView({ block: 'center' })
              }
            >
              {zh ? '查看路线' : 'View route'} · {selected.label} km ↗
            </button>
          ) : (
            <span>{zh ? '该段暂无轨迹' : 'No route for this split'}</span>
          )
        ) : (
          <span>
            {zh ? '点击分段高亮路线' : 'Select a split to highlight its route'}
          </span>
        )}
      </div>
      <div key={step} className="max-h-96 overflow-auto">
        <div className={trail ? 'race-grid race-trail' : 'race-grid'}>
          <div className="sticky top-0 z-10 grid bg-[var(--color-card)] py-2 text-right text-[var(--color-muted)]">
            {headers.map((name, i) => (
              <span key={name} className={i < 2 ? 'text-left' : ''}>
                {name}
              </span>
            ))}
          </div>
          {rows.map((row) => {
            const label =
              row.from / 1000 + '–' + Number((row.end / 1000).toFixed(4));
            const active = selected?.label === label;
            const fastest = row.full && row.pace === best;
            return (
              <button
                type="button"
                key={row.end}
                aria-pressed={active}
                className="grid w-full items-center border-t border-[var(--color-border)] py-2 text-right hover:bg-[var(--color-bg)] aria-pressed:bg-[var(--color-bg)] aria-pressed:font-bold"
                onClick={() => {
                  if (active) {
                    clear();
                    return;
                  }
                  const lines = splitLines(
                    run.route_points ?? [],
                    row.start,
                    row.time
                  );
                  const coordinate = lines.at(-1)?.at(-1);
                  onSelect(row.time);
                  update({
                    activityId: run.id,
                    time: row.time,
                    coordinate,
                    lines,
                    label,
                  });
                }}
              >
                <span className="text-left">
                  {active ? '● ' : ''}
                  {label}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-10 text-left">
                    {row.pace ? duration(row.pace) : '—'}
                  </span>
                  <span className="flex-1">
                    {row.pace && scale ? (
                      <span
                        className={
                          'block h-2 rounded-full ' +
                          (fastest
                            ? 'bg-orange-500'
                            : 'bg-[var(--color-accent)] opacity-60')
                        }
                        style={{
                          width: Math.min(100, (100 * scale) / row.pace) + '%',
                        }}
                      />
                    ) : null}
                  </span>
                  <span className="w-3">
                    {fastest && (
                      <span title={zh ? '最快完整分段' : 'Fastest full split'}>
                        ★
                      </span>
                    )}
                  </span>
                </span>
                <span>
                  {row.heart != null && (
                    <span
                      aria-hidden="true"
                      className="mr-1 inline-block size-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          BAND_COLORS[
                            paceBand([0, 1, row.heart, 'running'], 'heartrate')
                          ],
                      }}
                    />
                  )}
                  {row.heart ?? '—'}
                </span>
                <span>{row.up == null ? '—' : Math.round(row.up)}</span>
                <span className="race-times">
                  {trail && (
                    <span>
                      <span>{zh ? '下降 ' : 'Loss '}</span>
                      {row.down == null ? '—' : Math.round(row.down)}
                      <span> m</span>
                    </span>
                  )}
                  <span>
                    <span>{zh ? '分段 ' : 'Split '}</span>
                    {duration(Math.round(row.time) - Math.round(row.start))}
                  </span>
                  <span>
                    <span>{zh ? '累计 ' : 'Total '}</span>
                    {duration(row.time)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-[var(--color-muted)]">
        {zh
          ? '★ 最快完整分段。心率颜色沿用上方图表。爬升按海拔采样估算，可能与全程摘要不同。'
          : '★ Fastest full split. HR colors match the chart. Gain is estimated from altitude samples and may differ from the activity summary.'}
      </p>
    </section>
  );
}
