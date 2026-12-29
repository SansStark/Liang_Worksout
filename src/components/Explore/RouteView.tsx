import { useState, useEffect, useMemo } from 'react';
import TrailMap from './TrailMap';
import ClimbPanel from './ClimbPanel';
import RoadPanel from './RoadPanel';
import SightPanel from './SightPanel';
import type { Sight } from './sights';
import { roadKinds, type RoadPart, type RoadResult } from './roads';
import { analyze, bands, gradeAt, unknownColor, type Climb } from './climbs';
import { km, pointAt, type Trail } from './gpx';
import styles from './explore.module.css';

const metres = (n: number) => Math.round(n) + ' m';
function graph({ points, distance, high, low }: Trail) {
  let line = '',
    fill = '',
    first = '',
    last = '';
  function close() {
    if (!first) return;
    fill += ' L' + last + ' 100 H' + first + ' Z ';
    first = '';
  }
  for (const p of points) {
    if (p.start || p.elevation === null) close();
    if (p.elevation === null) continue;
    last = ((p.distance / distance) * 1200).toFixed(2);
    const y =
      high === low ? 50 : 90 - ((p.elevation - low) / (high - low)) * 84;
    const cmd = (first ? 'L' : 'M') + last + ' ' + y.toFixed(2) + ' ';
    if (!first) first = last;
    line += cmd;
    fill += cmd;
  }
  close();
  return { line, fill };
}

export default function RouteView({ trail }: { trail: Trail }) {
  const [distance, setDistance] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [follow, setFollow] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [speed, setSpeed] = useState(1);
  const analysis = useMemo(() => analyze(trail), [trail]);
  const [panel, setPanel] = useState<'climbs' | 'roads' | 'sights' | null>(
    () =>
      analysis.climbs.length > 0 && window.innerWidth >= 1080 ? 'climbs' : null
  );
  const roadOpen = panel === 'roads',
    show = panel === 'climbs';
  const [places, setPlaces] = useState<Sight[] | null>(null);
  const [sight, setSight] = useState<Sight | null>(null);
  const [radius, setRadius] = useState(300);
  const sights = useMemo(
    () =>
      panel === 'sights' && places ? places.filter((p) => p.off <= radius) : [],
    [panel, places, radius]
  );
  const [result, setResult] = useState<RoadResult | null>(null);
  const [road, setRoad] = useState<RoadPart | null>(null);
  const roads = roadOpen ? result : null;
  const currentRoad =
    distance === null
      ? null
      : roads?.parts.find((p) => distance >= p.from && distance <= p.to);
  const stops = useMemo(
    () =>
      roads
        ? roads.parts.map((p) => [
            <stop
              key={'start' + p.number}
              offset={p.from / trail.distance}
              stopColor={roadKinds[p.kind][1]}
            />,
            <stop
              key={'end' + p.number}
              offset={p.to / trail.distance}
              stopColor={roadKinds[p.kind][1]}
            />,
          ])
        : analysis.sections.map(({ from, to, color }) => [
            <stop
              key={'a' + from}
              offset={trail.points[from].distance / trail.distance}
              stopColor={color}
            />,
            <stop
              key={'b' + to}
              offset={trail.points[to].distance / trail.distance}
              stopColor={color}
            />,
          ]),
    [analysis, trail, roads]
  );
  const [color, setColor] = useState(analysis.hasGrades);
  const [selected, setSelected] = useState<Climb | null>(null);
  const grade = distance === null ? null : gradeAt(trail, analysis, distance);
  const { line, fill } = useMemo(() => graph(trail), [trail]);
  const { up, down, high, low, missing } = trail;
  const hasElevation = missing < trail.points.length;
  const current = distance === null ? null : pointAt(trail.points, distance);
  const progress = ((distance ?? 0) / trail.distance) * 100;
  const pick = (m: number) => {
    setPlaying(false);
    setDistance(m);
  };
  function select(climb: Climb | null) {
    setPlaying(false);
    setSight(null);
    setRoad(null);
    setSelected(climb);
    setDistance(climb ? climb.steepStart + 50 : null);
  }
  function chooseSight(place: Sight | null) {
    setPlaying(false);
    setSight(place);
    setDistance(place?.distance ?? null);
  }
  function toggle(next: typeof panel) {
    select(null);
    setPanel(panel === next ? null : next);
  }
  function selectRoad(part: RoadPart | null) {
    setPlaying(false);
    setSelected(null);
    setRoad(part);
    setDistance(part ? (part.from + part.to) / 2 : null);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () =>
        setDistance((m) =>
          Math.min(trail.distance, (m ?? 0) + (trail.distance * speed) / 1200)
        ),
      50
    );
    return () => clearInterval(timer);
  }, [playing, trail, speed]);
  useEffect(() => {
    if (distance === trail.distance) setPlaying(false);
  }, [distance, trail]);
  return (
    <>
      <div className={styles.workspace}>
        <TrailMap
          trail={trail}
          analysis={analysis}
          selected={selected}
          road={road}
          roads={roads}
          panelOpen={panel !== null}
          sights={sights}
          sight={sight}
          chooseSight={chooseSight}
          select={select}
          show={show}
          color={!!roads || color}
          cursor={
            sight && distance === sight.distance
              ? sight.near
              : (current?.xy ?? null)
          }
          onPick={pick}
          follow={playing && follow}
        />
        {show && (
          <ClimbPanel analysis={analysis} selected={selected} select={select} />
        )}
        {panel === 'sights' && (
          <SightPanel
            trail={trail}
            sights={sights}
            sight={sight}
            chooseSight={chooseSight}
            loaded={places !== null}
            onResult={(list) => {
              chooseSight(null);
              setPlaces(list);
            }}
            radius={radius}
            changeRadius={(value) => {
              chooseSight(null);
              setRadius(value);
            }}
          />
        )}
        {roadOpen && (
          <RoadPanel
            trail={trail}
            result={result}
            onResult={setResult}
            selected={road}
            select={selectRoad}
          />
        )}
      </div>
      <section className={styles.dock} aria-label="路线分析">
        <div className={styles.summary}>
          <h1 title={trail.name}>{trail.name}</h1>
          <div className={styles.metrics}>
            {[
              ['总距离', km(trail.distance) + ' km'],
              ['累计爬升', missing ? '—' : metres(up)],
              ['累计下降', missing ? '—' : metres(down)],
              ['最高海拔', hasElevation ? metres(high) : '—'],
            ].map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className={styles.toggles}>
            <button
              aria-pressed={!roads && color}
              disabled={!analysis.hasGrades}
              onClick={() => {
                if (roads) {
                  setPanel(null);
                  select(null);
                  setColor(true);
                } else setColor(!color);
              }}
            >
              坡度分色
            </button>
            <button
              aria-expanded={show}
              aria-pressed={show}
              onClick={() => toggle('climbs')}
            >
              爬坡分析 {analysis.climbs.length}
            </button>
            <button
              aria-expanded={roadOpen}
              aria-pressed={roadOpen}
              onClick={() => toggle('roads')}
            >
              路况分析
            </button>
            <button
              aria-expanded={panel === 'sights'}
              aria-pressed={panel === 'sights'}
              onClick={() => toggle('sights')}
            >
              途经景点
            </button>
          </div>
          <button
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? '展开' : '收起'}
          </button>
        </div>
        {roads && (
          <div className={styles.legend} aria-label="路况图例">
            {Object.entries(roadKinds).map(
              ([k, [name, tint]]) =>
                roads.totals[k as keyof typeof roadKinds] > 0 && (
                  <span key={k}>
                    <i style={{ background: tint }} />
                    {name}
                  </span>
                )
            )}
          </div>
        )}
        {!roads && color && (
          <div className={styles.legend} aria-label="坡度图例">
            {bands
              .slice()
              .reverse()
              .map((b) => (
                <span key={b.label}>
                  <i style={{ background: b.color }} />
                  {b.label}
                </span>
              ))}
            {analysis.hasUnknown && (
              <span>
                <i style={{ background: unknownColor }} />
                未知
              </span>
            )}
          </div>
        )}
        {!collapsed && (
          <>
            <div className={styles.player}>
              <button
                className={styles.primary}
                onClick={() => {
                  if (distance === trail.distance) setDistance(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? 'Ⅱ 暂停' : '▶ 预演'}
              </button>
              <button
                onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}
                title="切换预演速度"
              >
                {speed}×
              </button>
              <button aria-pressed={follow} onClick={() => setFollow(!follow)}>
                跟随
              </button>
              <span>
                {current
                  ? km(current.distance) +
                    ' km · ' +
                    (current.elevation === null
                      ? '海拔未知'
                      : metres(current.elevation)) +
                    (grade === null
                      ? ''
                      : ' · ' + (grade > 0 ? '+' : '') + grade.toFixed(1) + '%')
                  : '沿剖面移动鼠标查看位置'}
                {currentRoad && ' · ' + roadKinds[currentRoad.kind][0]}
              </span>
              <small>
                {!hasElevation
                  ? 'GPX 无海拔，仅显示里程'
                  : missing
                    ? '部分海拔缺失，未计算爬升下降'
                    : '海拔剖面 · ' + metres(low) + ' – ' + metres(high)}
              </small>
            </div>
            <div className={styles.profile}>
              <svg
                viewBox="0 0 1200 100"
                preserveAspectRatio="none"
                aria-hidden
              >
                {show &&
                  analysis.climbs.map((c) => (
                    <rect
                      key={c.number}
                      x={(c.from / trail.distance) * 1200}
                      width={(c.length / trail.distance) * 1200}
                      height="100"
                      fill={selected === c ? '#f8da82' : '#97e0ce'}
                      opacity={selected === c ? 0.24 : 0.08}
                    />
                  ))}
                {road && (
                  <rect
                    x={(road.from / trail.distance) * 1200}
                    width={Math.max(
                      2,
                      ((road.to - road.from) / trail.distance) * 1200
                    )}
                    height="100"
                    fill="#ffdc54"
                    opacity=".35"
                  />
                )}
                {selected && (
                  <rect
                    x={(selected.steepStart / trail.distance) * 1200}
                    width={(100 / trail.distance) * 1200}
                    height="100"
                    fill="#ff784d"
                    opacity=".65"
                  />
                )}
                <defs>
                  <linearGradient
                    id="grades"
                    gradientUnits="userSpaceOnUse"
                    x2="1200"
                  >
                    {(color || roads) && stops}
                  </linearGradient>
                  <linearGradient id="slope" x2="0" y2="1">
                    <stop stopColor="#5ed2ad" stopOpacity=".48" />
                    <stop offset="1" stopColor="#5ed2ad" stopOpacity=".06" />
                  </linearGradient>
                </defs>
                <path d={fill} fill="url(#slope)" />
                <path
                  d={line}
                  stroke={color || roads ? 'url(#grades)' : '#65dcb5'}
                  fill="none"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
                {sights.map((s) => (
                  <circle
                    key={s.id}
                    cx={(s.distance / trail.distance) * 1200}
                    cy="8"
                    r={s === sight ? 6 : 3.5}
                    fill={s === sight ? '#ffdc54' : '#f2f5ea'}
                  />
                ))}
              </svg>
              {current && <i style={{ left: progress + '%' }} />}
              <input
                aria-label="查看沿途位置（米）"
                type="range"
                min="0"
                max={trail.distance}
                step="any"
                value={distance ?? 0}
                onChange={(e) => pick(+e.target.value)}
                onPointerMove={(e) => {
                  if (playing || e.pointerType !== 'mouse') return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  pick(
                    Math.min(
                      1,
                      Math.max(0, (e.clientX - rect.left) / rect.width)
                    ) * trail.distance
                  );
                }}
              />
            </div>
            <div className={styles.scale}>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <span key={f}>{f ? km(f * trail.distance) : '0'} km</span>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}
