import { memo, useId } from 'react';
import provinces from '../assets/china-provinces.json?paths';
import { terrain } from './Relief';
import { projectProvince } from '../utils/projectProvince';
import { placeMarker } from './placeMarkers';
import type { Place } from './Places';

const Base = memo(function Base() {
  const id = useId();
  const t = terrain.china;
  const [x, y] = projectProvince(t.west, t.north);
  const [right, bottom] = projectProvince(t.east, t.south);
  const land = provinces.filter((p) => p.name);
  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <g id={id + '-regions'}>
          {land.map((p) => (
            <path key={p.adcode} d={p.path} />
          ))}
        </g>
        <clipPath id={id + '-cut'}>
          {land.map((p) => (
            <path key={p.adcode} d={p.path} />
          ))}
        </clipPath>
      </defs>
      <svg viewBox="0 0 260 187" width="260" height="187" overflow="hidden">
        <use href={'#' + id + '-regions'} fill="#1e344b" />
        <image
          href={t.src}
          x={x}
          y={y}
          width={right - x}
          height={bottom - y}
          preserveAspectRatio="none"
          opacity=".82"
          clipPath={'url(#' + id + '-cut)'}
        />
        <use
          href={'#' + id + '-regions'}
          stroke="#839eb6"
          strokeOpacity=".64"
          strokeWidth=".37"
          fill="none"
        />
      </svg>
      <rect
        x="217"
        y="129"
        width="36"
        height="55"
        fill="#112235"
        stroke="#526779"
        strokeWidth=".4"
      />
      <svg
        x="217"
        y="129"
        width="36"
        height="55"
        viewBox="140 138 70 112"
        overflow="hidden"
      >
        {provinces.map((p) => (
          <path
            key={p.adcode}
            d={p.path}
            fill="#44617e"
            stroke="#829db3"
            strokeWidth=".8"
          />
        ))}
      </svg>
    </g>
  );
});

export function PlaceMap({
  places,
  current,
  select,
}: {
  places: Place[];
  current: Place;
  select: (place: Place) => void;
}) {
  const points = places.flatMap((place) => {
    const dot = placeMarker(place.name);
    return dot ? [{ ...dot, place }] : [];
  });
  return (
    <svg
      className="yr-place-map"
      viewBox="-3 -2 266 192"
      role="group"
      aria-label="中国地图，选择城市查看运动轨迹"
    >
      <Base />
      {points.map(({ place, x, y, labelX, labelY }) => (
        <line
          key={place.name}
          x1={x}
          y1={y}
          x2={labelX}
          y2={labelY}
          stroke={current === place ? 'var(--hot)' : '#bbd3e6'}
          strokeWidth={current === place ? '.8' : '.45'}
          pointerEvents="none"
        />
      ))}
      {points.map(({ place, x, y, labelX, labelY }) => {
        const active = current === place;
        const width = place.short.length * 8.5 + 9;
        return (
          <g
            key={place.name}
            className={'yr-map-stop' + (active ? ' selected' : '')}
            onClick={() => select(place)}
          >
            <circle
              cx={x}
              cy={y}
              r="1.85"
              stroke="#0c1826"
              strokeWidth=".65"
              fill="currentColor"
            />
            {active && (
              <circle
                cx={x}
                cy={y}
                r="3.65"
                fill="none"
                stroke="currentColor"
                strokeWidth=".65"
                pointerEvents="none"
              />
            )}
            <g
              transform={'translate(' + labelX + ' ' + labelY + ')'}
              role="button"
              tabIndex={0}
              aria-label={place.name}
              aria-pressed={active}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  select(place);
                }
              }}
            >
              <rect
                x={-width / 2}
                y="-8"
                width={width}
                height="16"
                fill="transparent"
              />
              <rect
                className="yr-map-label"
                x={-width / 2}
                y="-6"
                width={width}
                height="12"
                rx="2"
              />
              <text textAnchor="middle" y=".35em" fontWeight="650">
                {place.short}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
