import lingshan from './lingshan-dem.webp';
import simatai from './simatai-dem.webp';
import chongqing from './chongqing-dem.webp';
import { useId } from 'react';
import lake from './lake-dem.webp';
import tibet from './tibet-dem.webp';
import beijing from './beijing-dem.webp';
import china from './china-dem.webp';

// Geographic extent of each locally shaded Mapzen DEM, in longitude/latitude.
export const terrain = {
  lingshan: {
    src: lingshan,
    west: 115.41,
    north: 40.09,
    east: 115.6,
    south: 40,
  },
  simatai: {
    src: simatai,
    west: 117.13,
    north: 40.72,
    east: 117.32,
    south: 40.62,
  },
  chongqing: {
    src: chongqing,
    west: 106.38,
    north: 29.62,
    east: 106.73,
    south: 29.44,
  },
  lake: { src: lake, west: 99, north: 37.7, east: 101.8, south: 36.2 },
  tibet: { src: tibet, west: 85.8, north: 30.6, east: 92.1, south: 27.2 },
  beijing: { src: beijing, west: 114, north: 42, east: 119, south: 38.5 },
  china: { src: china, west: 72, north: 55, east: 137, south: 14 },
};
export function Relief({
  area,
  xy,
}: {
  area: keyof typeof terrain;
  xy: (p: number[]) => number[];
}) {
  const id = useId();
  const t = terrain[area];
  const [x, y] = xy([t.west, t.north]);
  const [right, bottom] = xy([t.east, t.south]);
  const [cx, cy] = xy([100.17, 36.88]);
  return (
    <g pointerEvents="none">
      <defs>
        {['x', 'y'].map((axis) => (
          <linearGradient
            key={axis}
            id={axis + id}
            x2={axis === 'x' ? '100%' : '0%'}
            y2={axis === 'y' ? '100%' : '0%'}
          >
            {[0, 0.1, 0.9, 1].map((v) => (
              <stop
                key={v}
                offset={v}
                stopColor="white"
                stopOpacity={v === 0 || v === 1 ? 0 : 1}
              />
            ))}
          </linearGradient>
        ))}
        <mask
          id={'edges' + id}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="600"
          height="340"
        >
          <rect width="600" height="340" fill={'url(#x' + id + ')'} />
        </mask>
        <mask
          id={'relief' + id}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="600"
          height="340"
        >
          <rect
            width="600"
            height="340"
            mask={'url(#edges' + id + ')'}
            fill={'url(#y' + id + ')'}
          />
        </mask>
      </defs>
      <image
        mask={'url(#relief' + id + ')'}
        href={t.src}
        x={x}
        y={y}
        width={right - x}
        height={bottom - y}
        preserveAspectRatio="none"
      />
      {area === 'lake' && (
        <text
          x={cx}
          y={cy}
          fill="#bbe5ff"
          fontSize="17"
          letterSpacing="5"
          textAnchor="middle"
        >
          青海湖
        </text>
      )}
      <text
        x="590"
        y="331"
        textAnchor="end"
        fill="white"
        fontSize="14"
        paintOrder="stroke"
        stroke="#162334"
        strokeWidth="3"
      >
        Mapzen · USGS
      </text>
    </g>
  );
}
