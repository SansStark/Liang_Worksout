import { useState } from 'react';
import { TYPE_LABELS } from '@/utils/displaySport';
import { sportColor } from '@/utils/sportColors';
import {
  type Annual,
  date,
  clock,
  km,
  num,
  splitTime,
  trainingChange,
} from './annual';
import type { Activity } from '../types';
import { Calendar, Detail, Season, Wall, Log } from './Gallery';
import { projection } from './Journey';
import { routePositionAtTime } from '../utils/paceTimeline';
import { splitLines } from '../utils/raceSplits';
import { useActivityTimeline } from '../hooks/useActivityTimeline';

export function Overview({ r }: { r: Annual }) {
  const [tab, setTab] = useState(0);
  const [index, choose] = useState(0);
  const current = r.groups[index];
  const total = r.seconds || 1;
  let offset = 0;
  return (
    <div className="yr-overview">
      <div className="yr-totals">
        {[
          [num(r.seconds / 3600), '小时'],
          [r.days.size, '运动日'],
          [r.all.length, '次运动'],
          [num(r.up), '米爬升'],
        ].map(([v, k]) => (
          <span key={k}>
            <b>{v}</b>
            {k}
          </span>
        ))}
      </div>
      <div className="yr-tabs">
        {['运动时长', '运动日历', '逐月变化'].map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 1 ? (
        <Calendar r={r} />
      ) : tab === 2 ? (
        <Season r={r} />
      ) : (
        <div className="yr-sports">
          <div className="yr-wheel">
            <svg viewBox="0 0 200 200" aria-label="各项运动的时长占比">
              {r.groups.map((g, i) => {
                const start = offset;
                const pct = (g.seconds / total) * 100;
                offset += pct;
                return (
                  <circle
                    key={g.type}
                    cx="100"
                    cy="100"
                    r="84"
                    fill="none"
                    stroke={sportColor(g.type)}
                    strokeWidth={i === index ? 21 : 12}
                    opacity={i === index ? 1 : 0.72}
                    pathLength="100"
                    transform="rotate(-90 100 100)"
                    strokeDasharray={Math.max(pct * 0.75, pct - 0.42) + ' 100'}
                    strokeDashoffset={-start}
                    onClick={() => choose(i)}
                  />
                );
              })}
            </svg>
            <div>
              {TYPE_LABELS[current.type] || current.type}
              <b>{((current.seconds / total) * 100).toFixed(1)}%</b>
              {current.items.length} 次
            </div>
          </div>
          <div>
            {r.groups.map((g, i) => (
              <button
                key={g.type}
                aria-pressed={index === i}
                onClick={() => choose(i)}
              >
                <i style={{ background: sportColor(g.type) }} />
                {TYPE_LABELS[g.type] || g.type}
                <b>{(g.seconds / 3600).toFixed(1)} h</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const pace = (sec: number) => clock(Math.round(sec)).slice(4);

export function Finish({ a, best }: { a: Activity; best?: number }) {
  const { data } = useActivityTimeline(a.run_id);
  const splits = data?.splits?.filter((s) => s.end % 1000 === 0) ?? [];
  const times = splits.map((s) => s.moving ?? 0);
  const peak = Math.max(1, ...times);
  const base = Math.min(...times.filter(Boolean)) - 12;
  return (
    <div className="yr-finish">
      <Wall
        items={[a]}
        labels={['01 / 18 重庆马拉松']}
        values={[
          best
            ? '最快 42.195 km ' + clock(best).slice(1)
            : km(a.distance, 2) + ' km',
        ]}
      />
      {times.length >= 42 && times[40] > 0 && times[41] > 0 && (
        <>
          <div className="yr-splits" aria-label="重庆马拉松每公里用时">
            {times.map((v, i) => (
              <i
                key={i}
                title={i + 1 + ' km · ' + pace(v)}
                style={{
                  height: Math.max(0, ((v - base) / (peak - base)) * 100) + '%',
                }}
              />
            ))}
          </div>
          <small>
            第 41 公里 {pace(times[40])} → 第 42 公里 {pace(times[41])}
          </small>
        </>
      )}
    </div>
  );
}

function Crossing({ a, at }: { a: Activity; at: number }) {
  const { data } = useActivityTimeline(a.run_id);
  const points = data?.route_points;
  const t = splitTime(data?.splits ?? [], at);
  if (!data || t == null || !points?.length) return <Wall items={[a]} />;
  const lines = splitLines(points, 0, data.elapsed_time);
  if (!lines.length) return <Wall items={[a]} />;
  const xy = projection(lines.flat());
  const pos = routePositionAtTime(points, t);
  const dot = pos && xy(pos);
  return (
    <Detail a={a} className="yr-crossing">
      <svg
        viewBox="0 0 600 340"
        aria-label="金山岭长城越野赛轨迹与年度两千公里位置"
      >
        <path
          d={lines.map((l) => 'M' + l.map(xy).join('L')).join('')}
          className="yr-draw"
          pathLength="1"
          stroke={sportColor(a.type)}
          strokeWidth="4"
          fill="none"
          strokeLinejoin="round"
        />
        {dot && (
          <g transform={'translate(' + dot.join(' ') + ')'} fill="#fff7e8">
            <circle r="12" stroke="#0d1723" strokeWidth="5" />
            <text
              x={dot[0] > 300 ? -19 : 19}
              y={dot[1] > 170 ? -15 : 31}
              textAnchor={dot[0] > 300 ? 'end' : 'start'}
              fontSize="29"
              fontWeight="700"
              stroke="#101a29"
              strokeWidth="7"
              paintOrder="stroke"
            >
              2,000 km
            </text>
          </g>
        )}
      </svg>
    </Detail>
  );
}

export function September({
  rows,
  at,
  time,
}: {
  rows: Activity[];
  at: number;
  time?: number;
}) {
  const labels = ['京西古道', '五公里', '扎进野路子', '金山岭长城'];
  const results = [
    '第五名',
    time ? clock(time).slice(3) : rows[1].moving_time,
    '第七名',
    km(rows[3].distance, 2) + ' km',
  ];
  return (
    <div className="yr-sept">
      <Crossing a={rows[3]} at={at} />
      <div>
        {rows.map((a, i) => (
          <Detail a={a} key={a.run_id}>
            <small>{date(a)}</small>
            {labels[i]}
            <b>{results[i]}</b>
          </Detail>
        ))}
      </div>
    </div>
  );
}
export function TimeTrial({ rows }: { rows: Activity[] }) {
  const a = useActivityTimeline(rows[0].run_id).data;
  const b = useActivityTimeline(rows[1].run_id).data;
  const runs = [a, b].map(
    (r) => r?.splits?.slice(0, 5).map((s) => s.moving) ?? []
  );
  const values = runs.flat().filter((x): x is number => !!x);
  if (values.length !== 10) return <Wall items={rows} />;
  const min = Math.min(...values),
    max = Math.max(...values);
  return (
    <div className="yr-trials">
      <small>每公里用时</small>
      <div>
        {rows.map((row) => (
          <Detail key={row.run_id} a={row}>
            {date(row)} ↗
          </Detail>
        ))}
      </div>
      {runs[0].map((_, k) => (
        <div key={k}>
          <small>{k + 1} km</small>
          {runs.map((v, i) => (
            <span key={i}>
              <i
                style={{
                  width: 30 + (55 * (v[k]! - min)) / (max - min || 1) + '%',
                }}
              />
              {pace(v[k]!)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Recovery({
  r,
  injury,
  steps,
}: {
  r: Annual;
  injury: Activity;
  steps: Activity[];
}) {
  const change = trainingChange(r, injury);
  const max = Math.max(1, ...change.flatMap((c) => [c.before, c.after]));
  return (
    <div className="yr-rehab">
      <small>10 月 7 日前</small>
      <small>次数</small>
      <small>10 月 7 日后</small>
      {change.map((c) => (
        <div key={c.type}>
          <span>
            {c.before}
            <i
              style={{
                width: (c.before / max) * 75 + '%',
                background: sportColor(c.type),
              }}
            />
          </span>
          <b>{c.label}</b>
          <span>
            <i
              style={{
                width: (c.after / max) * 75 + '%',
                background: sportColor(c.type),
              }}
            />
            {c.after}
          </span>
        </div>
      ))}
      <Log items={steps} values={steps.map((a) => a.moving_time)} />
    </div>
  );
}
