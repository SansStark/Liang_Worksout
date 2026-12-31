import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Activity } from '../types';
import { RouteData } from '../components/RouteData';
import { buildYearGrid, getColorAll } from '../components/ContributionHeatmap';
import { Outline } from './Journey';
import {
  type Annual,
  reviewName,
  day,
  date,
  km,
  duration,
  num,
  milestones,
} from './annual';
import { TYPE_LABELS } from '@/utils/displaySport';
import { sportColor } from '@/utils/sportColors';

export function Detail({
  a,
  children,
  className,
}: {
  a: Activity;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, set] = useState(false);
  return (
    <>
      <button
        className={className}
        onClick={() => {
          set(true);
          ref.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog
        className="yr-detail"
        ref={ref}
        aria-label="运动详情"
        onClose={() => set(false)}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        {open && (
          <div>
            <h2>
              {a.run_id === 19373796897 ? '银山塔林探险记' : reviewName(a)}
              <button
                aria-label="关闭详情"
                onClick={() => ref.current?.close()}
              >
                ×
              </button>
            </h2>
            <small>
              {day(a)} · {a.start_date_local.slice(11, 16)} ·{' '}
              {TYPE_LABELS[a.type] || a.type}
            </small>
            <RouteData wall activities={[a]} selected={a}>
              {(items) => <Outline a={items[0]} />}
            </RouteData>
            <strong>
              {km(a.distance, 2)} km {a.moving_time}
            </strong>
            <small>
              {a.elevation_gain ? '爬升 ' + num(a.elevation_gain) + ' m ' : ''}
              {a.average_heartrate
                ? '平均心率 ' + num(a.average_heartrate) + ' bpm'
                : ''}
            </small>
          </div>
        )}
      </dialog>
    </>
  );
}

export function Wall({
  items,
  labels,
  values,
}: {
  items: Activity[];
  labels?: string[];
  values?: string[];
}) {
  const [page, set] = useState(0);
  const batch = items.slice(page * 9, page * 9 + 9);
  return (
    <RouteData activities={batch} selected={null} wall>
      {(rows) => (
        <>
          <div className={'yr-wall ' + (rows.length > 4 ? 'many' : '')}>
            {rows.map((a, i) => (
              <Detail key={i} a={a}>
                <small>{labels?.[page * 9 + i] || date(a)}</small>
                <Outline a={a} />
                <strong>
                  {values?.[page * 9 + i] || km(a.distance, 2) + ' km'}
                </strong>
              </Detail>
            ))}
          </div>
          {items.length > 9 && (
            <button
              onClick={() => set((page + 1) % Math.ceil(items.length / 9))}
            >
              换一组 →
            </button>
          )}
        </>
      )}
    </RouteData>
  );
}
export function heat(r: Annual) {
  const { grid } = buildYearGrid(+r.year, r.daily, false, true);
  return grid
    .map((week, x) =>
      week.map((d, i) => ({
        ...d,
        x,
        y: i + (x === 0 ? 7 - week.length : 0),
        color: d.activities.length
          ? getColorAll(d.typeRatio || 0.01, d.domType)
          : '#273342',
      }))
    )
    .flat();
}
export function Calendar({ r }: { r: Annual }) {
  const cells = heat(r);
  const [pick, set] = useState(r.streakEnd);
  const selected = cells.find((c) => c.date === pick) ?? cells[0];
  return (
    <div className="yr-grid">
      <div>
        {cells.map((c) => (
          <button
            key={c.date}
            aria-label={c.date}
            disabled={!c.activities.length}
            aria-pressed={pick === c.date}
            onClick={() => set(c.date)}
            style={
              {
                '--col': (c.x % 27) + 1,
                '--row': c.y + 1 + Math.floor(c.x / 27) * 8,
                gridColumn: c.x + 1,
                gridRow: c.y + 1,
                background: c.color,
                animationDelay: c.x * 10 + 'ms',
              } as CSSProperties
            }
          />
        ))}
      </div>
      <small>
        {pick} {selected.activities.length} 次运动
      </small>
      <div>
        {selected.activities.map((a) => (
          <Detail key={a.run_id} a={a}>
            <i style={{ background: sportColor(a.type) }} />
            {a.name}
          </Detail>
        ))}
      </div>
    </div>
  );
}
export function Milestones({ items }: { items: Activity[] }) {
  return (
    <div className="yr-hits">
      {milestones(items).map(({ a, mark }) => (
        <Detail key={mark} a={a}>
          <b>{num(mark)} km</b> {date(a)} <span>{a.name}</span> ↗
        </Detail>
      ))}
    </div>
  );
}
export function Season({ r }: { r: Annual }) {
  const [month, select] = useState(
    r.months.findIndex(
      (x) => duration(x) === Math.max(...r.months.map(duration))
    )
  );
  const max = Math.max(1, ...r.months.map(duration));
  const focus = r.groups
    .map((g) => ({
      ...g,
      time: duration(r.months[month].filter((a) => a.type === g.type)),
    }))
    .sort((a, b) => b.time - a.time)[0];
  return (
    <div>
      <strong>
        {month + 1} 月 · {(duration(r.months[month]) / 3600).toFixed(1)} 小时
      </strong>
      {focus.time > 0 && <small> {TYPE_LABELS[focus.type]}最多</small>}
      <div className="yr-bars">
        {r.months.map((rows, i) => (
          <button
            key={i}
            aria-label={i + 1 + ' 月'}
            aria-pressed={month === i}
            onClick={() => select(i)}
          >
            {r.groups.map((g) => (
              <i
                key={g.type}
                style={{
                  height:
                    (duration(rows.filter((a) => a.type === g.type)) / max) *
                      86 +
                    '%',
                  background: sportColor(g.type),
                }}
              />
            ))}
            <small>{i + 1}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Log({
  items,
  values,
  warm,
}: {
  items: Activity[];
  values?: string[];
  warm?: boolean;
}) {
  return (
    <div className="yr-log">
      {items.map((a, i) => (
        <Detail key={i} a={a}>
          <small>{date(a)}</small>
          <span>{a.name}</span>
          <b
            style={{
              color: values
                ? !warm
                  ? '#8fd2ff'
                  : '#ff9857'
                : sportColor(a.type),
            }}
          >
            {values?.[i] || km(a.distance, 2) + ' km'}
          </b>
        </Detail>
      ))}
    </div>
  );
}
