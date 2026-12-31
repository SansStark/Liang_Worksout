import { Relief } from './Relief';
import { pathsForRun, type Activity } from '@/utils/utils';
import { sportColor } from '@/utils/sportColors';

export function projection(points: number[][]) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const xmin = Math.min(...xs),
    xmax = Math.max(...xs),
    ymin = Math.min(...ys),
    ymax = Math.max(...ys);
  const ratio = Math.cos(((ymin + ymax) * Math.PI) / 360);
  const s = Math.min(
    510 / ((xmax - xmin) * ratio || 0.00001),
    290 / (ymax - ymin || 0.00001)
  );
  return ([x, y]: number[]) =>
    [
      300 + (x - (xmin + xmax) / 2) * ratio * s,
      170 - (y - (ymin + ymax) / 2) * s,
    ].map((v) => +v.toFixed(2));
}

const areas = {
  17087999788: 'chongqing',
  18711370163: 'simatai',
  19648578958: 'lingshan',
  19724709334: 'lake',
} as const;
export function Outline({ a }: { a: Activity }) {
  const paths = pathsForRun(a).filter((p) => p.length > 1);
  if (!paths.length) return <small>无轨迹</small>;
  const xy = projection(paths.flat());
  const area = areas[a.run_id as keyof typeof areas];
  return (
    <svg viewBox="0 0 600 340" aria-label="活动轨迹">
      {area && <Relief area={area} xy={xy} />}
      {paths.map((p, i) => (
        <path
          key={i}
          stroke={area === 'lake' ? '#ffb46d' : sportColor(a.type)}
          className="yr-draw"
          fill="none"
          strokeWidth="6"
          strokeLinejoin="round"
          pathLength="1"
          d={'M' + p.map(xy).join('L')}
        />
      ))}
    </svg>
  );
}
