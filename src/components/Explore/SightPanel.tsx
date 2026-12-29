import { useEffect, useRef, useState } from 'react';
import { km, type Trail } from './gpx';
import { querySights, ranges, type Sight } from './sights';
import styles from './explore.module.css';

export type SightSelection = {
  sights: Sight[];
  sight: Sight | null;
  chooseSight: (s: Sight | null) => void;
};
type Props = SightSelection & {
  trail: Trail;
  loaded: boolean;
  onResult: (list: Sight[]) => void;
  radius: number;
  changeRadius: (radius: number) => void;
};

export default function SightPanel({
  trail,
  sights,
  sight,
  chooseSight,
  loaded,
  onResult,
  radius,
  changeRadius,
}: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => () => request.current?.abort(), [trail]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [sight]);

  async function load() {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const list = await querySights(trail, controller.signal);
      if (!controller.signal.aborted) onResult(list);
    } catch (e) {
      setError(
        controller.signal.aborted
          ? '查询已取消或超时。'
          : e instanceof Error && e.name === 'Error'
            ? e.message
            : '无法获取地图数据，请检查网络后重试。'
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <aside
      className={styles.climbs + ' ' + styles.roads + ' ' + styles.sights}
      aria-label="途经景点概览"
    >
      <div className={styles.climbHeader}>
        <h2>途经景点{loaded ? ' · ' + sights.length : ''}</h2>
        {loaded && (
          <button onClick={busy ? () => request.current?.abort() : load}>
            {busy ? '取消查询' : '重新查询'}
          </button>
        )}
      </div>
      <div className={styles.shortcuts} aria-label="距轨迹范围">
        {ranges.map((m) => (
          <button
            key={m}
            aria-pressed={radius === m}
            onClick={() => changeRadius(m)}
          >
            {m} m 内
          </button>
        ))}
      </div>
      {!loaded ? (
        <div className={styles.intro}>
          <p>按行进顺序查看地图上有名称的山峰、观景点、瀑布、古迹等。</p>
          <p>
            查询会向 Overpass 发送扩大并取整的区域范围，不上传 GPX
            文件、名称和轨迹点。
          </p>
          <button
            className={styles.primary}
            onClick={busy ? () => request.current?.abort() : load}
          >
            {busy ? '取消查询' : '查询地图景点'}
          </button>
        </div>
      ) : (
        <>
          <p>里程取轨迹最近处，直线距离不代表绕行距离。</p>
          {sight && (
            <div className={styles.climbHeader}>
              <a
                href={'https://www.openstreetmap.org/' + sight.id}
                target="_blank"
                rel="noreferrer"
              >
                查看地图原始标注 ↗
              </a>
              <button onClick={() => chooseSight(null)}>返回全程</button>
            </div>
          )}
          {!sights.length ? (
            <p role="status">
              {radius === 500
                ? '500 米内未找到有名称的景点，地图可能缺少标注。'
                : '此范围内没有已标注的景点，可扩大范围。'}
            </p>
          ) : (
            <div className={styles.climbList}>
              {sights.map((s, i) => (
                <button
                  key={s.id}
                  ref={sight === s ? active : null}
                  aria-pressed={sight === s}
                  onClick={() => chooseSight(sight === s ? null : s)}
                >
                  <span>
                    <b>{i + 1}</b>
                    <strong title={s.name}>{s.name}</strong>
                  </span>
                  <span>
                    {s.kind} · 第 {km(s.distance)} km
                  </span>
                  <span>
                    {s.area ? '区域中心' : '标注点'}距轨迹约 {Math.round(s.off)}{' '}
                    m
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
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
