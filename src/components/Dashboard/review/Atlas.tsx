import { Relief, terrain } from './Relief';
import { useMemo, useState, useEffect, useRef } from 'react';
import { RouteData } from '../components/RouteData';
import { activityProvince } from '../hooks/useActivities';
import { projectProvince } from '../utils/projectProvince';
import { pathsForRun, type Activity } from '@/utils/utils';
import { sportColor } from '@/utils/sportColors';
import { useActivityTimeline } from '../hooks/useActivityTimeline';
import { type Annual, date, day, km, num } from './annual';
import { Detail } from './Gallery';
import { projection } from './Journey';
import boundaries from '../assets/china-provinces.json?paths';

export function Atlas({ r, august = false }: { r: Annual; august?: boolean }) {
  const [mode, set] = useState(2);
  const [wide, toggle] = useState(false);
  const rows = useMemo(
    () => (august ? r.months[7] : [...r.history, ...r.all]),
    [r, august]
  );
  return (
    <RouteData wall activities={rows} selected={null}>
      {(items) => (
        <div className="yr-atlas">
          <Tracks
            rows={items}
            year={r.year}
            mode={mode}
            august={august}
            wide={august || wide}
            toggle={() => toggle(!wide)}
          />
          {!august && (
            <div>
              {['往年', '今年', '叠加'].map((label, i) => (
                <button
                  key={i}
                  aria-pressed={mode === i}
                  onClick={() => set(i)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </RouteData>
  );
}
function Tracks({
  rows,
  year,
  mode,
  wide,
  august,
  toggle,
}: {
  rows: Activity[];
  year: string;
  mode: number;
  wide: boolean;
  august: boolean;
  toggle: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = useMemo(() => {
    const tracks = rows
      .map((a) => ({
        a,
        p: activityProvince(a),
        lines: pathsForRun(a).filter((l) => l.length > 1),
      }))
      .filter((t) => t.lines.length);
    const counts = new Map<string, number>();
    for (const t of tracks)
      if (t.p && day(t.a).startsWith(year))
        counts.set(t.p, (counts.get(t.p) || 0) + 1);
    const area = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const local = wide || !area ? tracks : tracks.filter((t) => t.p === area);
    const xs: number[] = [],
      ys: number[] = [];
    for (const { lines } of local)
      for (const line of lines)
        for (
          let i = 0;
          i < line.length;
          i += Math.max(1, Math.floor(line.length / 50))
        ) {
          const [x, y] = projectProvince(...line[i]);
          xs.push(x);
          ys.push(y);
        }
    function bounds(ns: number[]) {
      ns.sort((a, b) => a - b);
      const k = !wide && ns.length > 300 ? Math.floor(ns.length * 0.009) : 0;
      return [ns[k] ?? 0, ns[ns.length - 1 - k] ?? 100];
    }
    const [l, h] = bounds(xs),
      [top, b] = bounds(ys);
    const scale = Math.min(
      1090 / Math.max(0.02, h - l),
      730 / Math.max(0.02, b - top)
    );
    const layers = [-1, 0, 1].map((now) => {
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 820;
      const ctx = c.getContext('2d')!;
      ctx.translate(600, 410);
      ctx.scale(scale, scale);
      ctx.translate(-(l + h) / 2, -(top + b) / 2);
      if (now === -1) {
        ctx.strokeStyle = '#466078';
        ctx.fillStyle = '#18293c';
        ctx.lineWidth = 1.7 / scale;
        for (const province of boundaries) {
          const path = new Path2D(province.path);
          ctx.fill(path);
          ctx.stroke(path);
        }
      }
      ctx.lineWidth = (wide ? 3 : now ? 2.6 : 1.7) / scale;
      ctx.lineJoin = 'round';
      for (const { a, lines } of local) {
        if (+day(a).startsWith(year) !== now) continue;
        ctx.strokeStyle = now ? sportColor(a.type) : '#a4b5cd';
        ctx.beginPath();
        for (const line of lines) {
          let x0 = Infinity,
            y0 = Infinity;
          line.forEach(([lng, lat], i) => {
            const [x, y] = projectProvince(lng, lat);
            if (!i) ctx.moveTo(x, y);
            else if (
              i === line.length - 1 ||
              Math.hypot(x - x0, y - y0) * scale > 1.3
            )
              ctx.lineTo(x, y);
            else return;
            x0 = x;
            y0 = y;
          });
        }
        ctx.stroke();
      }
      if (august && now === 1) {
        ctx.font = 'bold 38px sans-serif';
        for (const [id, label] of [
          [19648578958, '灵山'],
          [19724709334, '青海湖'],
          [19737917135, '拉萨'],
          [19822889332, '珠峰大本营'],
          [19957390561, '三奥雪山'],
        ] as const) {
          const line = local.find((t) => t.a.run_id === id)?.lines;
          const point =
            id === 19822889332 ? line?.at(-1)?.at(-1) : line?.[0][0];
          if (!point) continue;
          const [x, y] = projectProvince(...point);
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1 / scale, 1 / scale);
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, 2 * Math.PI);
          ctx.fillStyle = '#fff7e8';
          ctx.fill();
          ctx.textAlign = id === 19648578958 ? 'right' : 'left';
          const dx = id === 19648578958 ? -20 : 18;
          const dy = id === 19724709334 || id === 19737917135 ? -16 : 35;
          ctx.strokeStyle = '#09121f';
          ctx.lineWidth = 7;
          ctx.strokeText(label, dx, dy);
          ctx.fillText(label, dx, dy);
          ctx.restore();
        }
      }
      return c;
    });
    return {
      layers,
      box: [(l + h) / 2, (top + b) / 2, scale],
      terrain:
        !wide && area?.includes('北京') ? terrain.beijing : terrain.china,
      area,
      old: local.filter((t) => !day(t.a).startsWith(year)).length,
      recent: local.filter((t) => day(t.a).startsWith(year)).length,
    };
  }, [rows, year, wide, august]);
  const [relief, setRelief] = useState<HTMLImageElement>();
  useEffect(() => {
    const img = new Image();
    img.onload = () => setRelief(img);
    img.src = art.terrain.src;
    return () => {
      img.onload = null;
    };
  }, [art.terrain]);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, 1200, 820);
    ctx.drawImage(art.layers[0], 0, 0);
    const t = art.terrain;
    if (relief?.getAttribute('src') === t.src) {
      const [x, y, s] = art.box;
      const [l, top] = projectProvince(t.west, t.north);
      const [right, bottom] = projectProvince(t.east, t.south);
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.82;
      ctx.drawImage(
        relief,
        600 + (l - x) * s,
        410 + (top - y) * s,
        (right - l) * s,
        (bottom - top) * s
      );
      ctx.restore();
    }
    if (!august) {
      // Feather only the relief. The track layers retain their full extent.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.translate(600, 410);
      ctx.scale(600, 410);
      const fade = ctx.createRadialGradient(0, 0, 0.56, 0, 0, 1);
      fade.addColorStop(0, '#fff');
      fade.addColorStop(0.68, '#ffffffa0');
      fade.addColorStop(1, '#ffffff00');
      ctx.fillStyle = fade;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    if (mode !== 1) {
      ctx.globalAlpha = mode === 2 ? 0.39 : 0.82;
      ctx.drawImage(art.layers[1], 0, 0);
      ctx.globalAlpha = 1;
    }
    if (mode !== 0) ctx.drawImage(art.layers[2], 0, 0);
  }, [mode, art, relief, august]);
  return (
    <>
      {!august && (
        <div>
          <b>{wide ? '全部足迹' : art.area || '全部足迹'}</b>
          <button onClick={toggle}>
            {wide ? '回到常去地区' : '查看全域'} ↗
          </button>
        </div>
      )}
      <canvas
        width="1200"
        height="820"
        ref={ref}
        aria-label={august ? '八月足迹' : '年度轨迹对比'}
      />
      {!august && (
        <div className="yr-counts">
          <span style={{ opacity: mode === 1 ? 0.45 : 1 }}>
            往年 <b>{art.old}</b> 条
          </span>
          <span style={{ opacity: mode === 0 ? 0.45 : 1 }}>
            {year} 年 <b>{art.recent}</b> 条
          </span>
        </div>
      )}
      <small>地形 · Mapzen / USGS / NOAA</small>
    </>
  );
}

export function Expedition({ items }: { items: Activity[] }) {
  const [index, set] = useState(() =>
    Math.max(
      0,
      items.findIndex((a) => a.run_id === 19808376866)
    )
  );
  const a = items[index];
  const { data } = useActivityTimeline(a.run_id);
  const heights = (data?.elevation_bins || []).flatMap((p) =>
    p[2] == null ? [] : [p[2]]
  );
  const peak = Math.max(...heights),
    base = Math.min(...heights);
  return (
    <div className="yr-trip">
      <RouteData wall activities={items} selected={null}>
        {(rows) => {
          const lines = rows.map((x) => pathsForRun(x));
          const xy = projection(lines.flat(2));
          return (
            <svg viewBox="0 0 600 340" aria-label="拉萨到珠峰大本营骑行路线">
              <Relief area="tibet" xy={xy} />
              {[lines[0]?.[0]?.[0], lines.at(-1)?.at(-1)?.at(-1)].map(
                (p, i) => {
                  if (!p) return null;
                  const [x, y] = xy(p);
                  return (
                    <g key={i} fill="#fff">
                      <circle cx={x} cy={y} r="5" />
                      <text
                        x={x}
                        y={i ? y + 32 : y - 18}
                        fontSize="21"
                        textAnchor={i ? 'start' : 'end'}
                      >
                        {i ? '珠峰大本营' : '拉萨'}
                      </text>
                    </g>
                  );
                }
              )}
              {lines.map((group, i) =>
                group.map(
                  (line, j) =>
                    line.length > 1 && (
                      <path
                        onClick={() => set(i)}
                        style={{ cursor: 'pointer' }}
                        key={i + '-' + j}
                        d={'M' + line.map(xy).join('L')}
                        pathLength="1"
                        className="yr-draw"
                        stroke={index === i ? '#ffae65' : '#8bd9ff'}
                        strokeWidth={index === i ? 5 : 3}
                        fill="none"
                      />
                    )
                )
              )}
            </svg>
          );
        }}
      </RouteData>
      <div>
        {items.map((row, i) => (
          <button
            key={row.run_id}
            aria-label={date(row) + ' 第' + (i + 1) + '段'}
            aria-pressed={i === index}
            onClick={() => set(i)}
          >
            {day(row).slice(8)}
            {day(row).endsWith('-14') ? (i === 0 ? '①' : '②') : ''}
          </button>
        ))}
      </div>
      <Detail a={a}>
        8 月 {day(a).slice(8)} 日 · {km(a.distance, 1)} km · ↑{' '}
        {num(a.elevation_gain || 0)} m ↗
      </Detail>
      {heights.length > 1 && (
        <>
          <svg viewBox="0 0 600 72">
            <polyline
              points={heights
                .map((h, i) =>
                  [
                    (600 * i) / heights.length,
                    70 - (68 * (h - base)) / (peak - base || 1),
                  ].map(Math.round)
                )
                .filter((_, i) => i % Math.ceil(heights.length / 800) === 0)
                .join(' ')}
              stroke="#ff9354"
              strokeWidth="2"
              fill="none"
            />
          </svg>
          <small>这一段，最高到了 {num(peak)} 米</small>
        </>
      )}
    </div>
  );
}
