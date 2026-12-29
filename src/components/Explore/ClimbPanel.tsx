import { useEffect, useRef } from 'react';
import { km } from './gpx';
import type { Analysis, Climb } from './climbs';
import styles from './explore.module.css';

export type Selection = {
  analysis: Analysis;
  selected: Climb | null;
  select: (climb: Climb | null) => void;
};

export default function ClimbPanel({ analysis, selected, select }: Selection) {
  const { climbs, highest, steepest, hasGrades, hasUnknown } = analysis;
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);
  return (
    <aside className={styles.climbs} aria-label="主要爬坡">
      <div className={styles.climbHeader}>
        <h2>主要爬坡 · {climbs.length}</h2>
        {selected && <button onClick={() => select(null)}>取消选中</button>}
      </div>
      <p>
        {!hasGrades
          ? '连续海拔数据不足，无法分析坡度。'
          : (climbs.length ? '' : '未发现符合条件的爬坡。') +
            '净升 ≥30 m · 坡长 ≥100 m · 均坡 ≥3%'}
        {hasGrades && hasUnknown ? ' 灰色路段数据不足。' : ''}
      </p>
      {highest && steepest && (
        <div className={styles.shortcuts}>
          <button onClick={() => select(highest)}>
            净升最多 · {highest.number} 号坡
          </button>
          <button onClick={() => select(steepest)}>
            百米最陡 · {steepest.number} 号坡
          </button>
        </div>
      )}
      <div className={styles.climbList}>
        {climbs.map((c) => (
          <button
            key={c.number}
            ref={selected === c ? active : null}
            aria-pressed={selected === c}
            onClick={() => select(selected === c ? null : c)}
          >
            <span>
              <b>{c.number}</b>
              {km(c.from)} – {km(c.to)} km
            </span>
            <span>
              {km(c.length)} km · 净升 {Math.round(c.rise)} m · 均坡{' '}
              {c.average.toFixed(1)}%
            </span>
            <span>
              最陡 100 m · {c.steepest.toFixed(1)}% · 第 {km(c.steepStart)} km
              起
            </span>
            {(c === highest || c === steepest) && (
              <span>
                {c === highest && <em>净升最多</em>}
                {c === steepest && <em>百米最陡</em>}
              </span>
            )}
          </button>
        ))}
      </div>
    </aside>
  );
}
