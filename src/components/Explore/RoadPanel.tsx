import { useEffect, useRef, useState } from 'react';
import { km, type Trail } from './gpx';
import {
  roadKinds,
  queryRoads,
  type RoadKind,
  type RoadPart,
  type RoadResult,
} from './roads';
import styles from './explore.module.css';

type Props = {
  trail: Trail;
  result: RoadResult | null;
  onResult: (result: RoadResult) => void;
  selected: RoadPart | null;
  select: (part: RoadPart | null) => void;
};

const lengthLabel = (m: number) =>
  m < 1000 ? Math.max(1, Math.round(m)) + ' m' : km(m) + ' km';

export default function RoadPanel({
  trail,
  result,
  onResult,
  selected,
  select,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState<RoadKind | null>(null);
  const request = useRef<AbortController | null>(null);
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => () => request.current?.abort(), [trail]);
  useEffect(() => {
    if (selected)
      active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected, filter]);
  async function load() {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setMessage('');
    setBusy(true);
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const roads = await queryRoads(trail, controller.signal);
      if (!controller.signal.aborted) {
        select(null);
        setFilter(null);
        onResult(roads);
      }
    } catch (error) {
      setMessage(
        controller.signal.aborted
          ? '查询已取消或超时。'
          : error instanceof Error && error.name === 'Error'
            ? error.message
            : '无法获取路网，请检查网络后重试。'
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  const kinds = (Object.keys(roadKinds) as RoadKind[]).filter(
    (k) =>
      result && (result.totals[k] > 0 || ['stairs', 'fire', 'wild'].includes(k))
  );
  const parts = result?.parts.filter(
    (p) => filter === null || p.kind === filter
  );
  return (
    <aside className={styles.climbs + ' ' + styles.roads} aria-label="路况分析">
      <div className={styles.climbHeader}>
        <h2>路况分析</h2>
        {result && (
          <button disabled={busy} onClick={load}>
            {busy ? '查询中…' : '重新查询'}
          </button>
        )}
      </div>
      {!result ? (
        <div className={styles.intro}>
          <p>
            按地图道路标签和走向匹配轨迹。卫星图用于目视核对，树下小径可能没有记录。
          </p>
          <p>
            点击后向 Overpass 发送取整扩大的地图范围，会透露大致区域。不会上传
            GPX、文件名或轨迹点。
          </p>
          <button
            className={styles.primary}
            onClick={busy ? () => request.current?.abort() : load}
          >
            {busy ? '取消查询' : '查询沿途路网'}
          </button>
        </div>
      ) : (
        <>
          <p>
            约{' '}
            {Math.round(100 - (100 * result.totals.unknown) / trail.distance)}%
            里程匹配到道路。仅供读图，无法判断实时通行情况。
          </p>
          <div className={styles.kinds}>
            {kinds.map((k) => (
              <button
                key={k}
                disabled={!result.totals[k]}
                aria-pressed={filter === k}
                onClick={() => {
                  select(null);
                  setFilter(k === filter ? null : k);
                }}
              >
                <i style={{ background: roadKinds[k][1] }} />
                {roadKinds[k][0]}{' '}
                <strong>
                  {result.totals[k] ? lengthLabel(result.totals[k]) : '未识别'}
                </strong>
              </button>
            ))}
          </div>
          <div className={styles.climbHeader}>
            <span>
              {filter ? roadKinds[filter][0] : '全部路段'} · {parts?.length}
            </span>
            {(filter || selected) && (
              <button
                onClick={() => {
                  select(null);
                  setFilter(null);
                }}
              >
                查看全部
              </button>
            )}
          </div>
          <div className={styles.climbList} key={filter ?? 'all'}>
            {parts?.map((p) => (
              <button
                key={p.number}
                ref={p === selected ? active : null}
                aria-pressed={p === selected}
                onClick={() => select(p === selected ? null : p)}
              >
                <span>
                  <i style={{ background: roadKinds[p.kind][1] }} />
                  {roadKinds[p.kind][0]} · {lengthLabel(p.to - p.from)}
                </span>
                <span>
                  {km(p.from)} – {km(p.to)} km
                </span>
                <span>{p.reason}</span>
                {p.restricted && <em>地图标有通行限制，请核实</em>}
              </button>
            ))}
          </div>
        </>
      )}
      {message && <p role="alert">{message}</p>}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap 贡献者 · ODbL
      </a>
    </aside>
  );
}
