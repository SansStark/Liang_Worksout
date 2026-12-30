import { useEffect, useMemo, useRef, useState } from 'react';
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Source,
  type MapRef,
} from 'react-map-gl/mapbox';
import { MAPBOX_TOKEN, MAP_TILE_STYLES } from '@/utils/const';
import type { Position, Trail } from './gpx';
import type { Selection } from './ClimbPanel';
import type { SightSelection } from './SightPanel';
import type { Sight } from './sights';
import { roadKinds, type RoadPart, type RoadResult } from './roads';
import 'mapbox-gl/dist/mapbox-gl.css';
import styles from './explore.module.css';

type Props = Selection &
  SightSelection & {
    roads: RoadResult | null;
    road: RoadPart | null;
    panelOpen: boolean;
    show: boolean;
    color: boolean;
    trail: Trail;
    cursor: Position | null;
    follow: boolean;
    onPick: (distance: number) => void;
  };

function trace(
  trail: Trail,
  analysis: Selection['analysis'],
  roads: RoadResult | null
) {
  const sections = roads
    ? roads.parts.map((p) => ({
        color: roadKinds[p.kind][1],
        section: p.number,
        points: p.points,
      }))
    : analysis.sections.map(({ from, to, color, climb }) => ({
        color,
        section: climb,
        points: trail.points.slice(from, to + 1),
      }));
  return {
    type: 'FeatureCollection' as const,
    features: sections.map(({ points, color, section }) => ({
      type: 'Feature' as const,
      properties: { color, section },
      geometry: {
        type: 'LineString' as const,
        coordinates: points.map((p) => p.xy),
      },
    })),
  };
}

function sightBounds(
  trail: Trail,
  sights: Sight[],
  sight: Sight | null
): Trail['bounds'] {
  if (sight) {
    const [x, y] = sight.xy,
      [u, v] = sight.near;
    return [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)];
  }
  let [w, s, e, n] = trail.bounds;
  for (const {
    xy: [x, y],
  } of sights) {
    w = Math.min(w, x);
    s = Math.min(s, y);
    e = Math.max(e, x);
    n = Math.max(n, y);
  }
  return [w, s, e, n];
}

// An independent north-up outline also works without WebGL or map tiles.
function Outline({
  trail,
  cursor,
  analysis,
  selected,
  color,
  show,
  road,
  route,
  sights,
  sight,
  chooseSight,
}: Props & { route: ReturnType<typeof trace> }) {
  const { project, lines, focus } = useMemo(() => {
    const [w, s, e, n] = sightBounds(trail, sights, null);
    const aspect = Math.cos(((s + n) * Math.PI) / 360);
    const scale =
      (sights.length ? 830 : 900) / Math.max((e - w) * aspect, n - s);
    const project = ([x, y]: Position) => [
      500 + (x - (w + e) / 2) * aspect * scale,
      500 + ((n + s) / 2 - y) * scale,
    ];
    const path = (points: Position[]) =>
      'M' + points.map((p) => project(p).join(' ')).join('L');
    const lines = route.features.map((s, i) => (
      <path
        key={i}
        d={path(s.geometry.coordinates)}
        stroke={color ? s.properties.color : '#ff904d'}
        vectorEffect="non-scaling-stroke"
      />
    ));
    const active = road ?? selected;
    return {
      lines,
      project,
      focus: active ? path(active.points.map((p) => p.xy)) : null,
    };
  }, [trail, route, selected, color, road, sights]);
  return (
    <svg
      className={styles.outline}
      viewBox="0 0 1000 1000"
      aria-label="路线平面图，北向上"
    >
      <g
        fill="none"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {focus && (
          <path
            d={focus}
            stroke="white"
            strokeWidth="10"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {lines}
      </g>
      {show &&
        analysis.climbs.map((c) => {
          const [x, y] = project(c.points[c.points.length - 1].xy);
          return (
            <g
              key={c.number}
              transform={'translate(' + x + ' ' + (y - 31) + ')'}
            >
              <circle r="29" fill={selected === c ? '#ffdc54' : 'white'} />
              <text y="13" textAnchor="middle" fontSize="38" fontWeight="bold">
                {c.number}
              </text>
            </g>
          );
        })}
      {[
        trail.points[0].xy,
        trail.points[trail.points.length - 1].xy,
        cursor,
      ].map((xy, i) => {
        if (!xy) return null;
        const [x, y] = project(xy);
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === 0 ? 16 : 11}
            fill={['#48d9a7', '#fa6841', '#f8fbff'][i]}
            stroke="#142d2d"
            strokeWidth="4"
          />
        );
      })}
      {sights.map((place, index) => {
        const [x, y] = project(place.xy);
        return (
          <g
            key={place.id}
            transform={'translate(' + x + ' ' + y + ')'}
            onClick={() => chooseSight(place === sight ? null : place)}
          >
            <title>{place.name}</title>
            <g className={styles.sightDot}>
              <circle r="25" fill={place === sight ? '#ffdc54' : '#fff'} />
              <text y="12" fontSize="34" fontWeight="bold" textAnchor="middle">
                {index + 1}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

const dem = 'trail-terrain';
const sat = MAP_TILE_STYLES.mapbox['satellite-streets-v12'];
const outdoor = 'mapbox://styles/mapbox/outdoors-v12';

export default function TrailMap(props: Props) {
  const {
    trail,
    cursor,
    follow,
    onPick,
    analysis,
    selected,
    select,
    show,
    color,
  } = props;
  const ref = useRef<MapRef>(null);
  const [style, setStyle] = useState(sat);
  const [tilted, setTilted] = useState(true);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [warning, setWarning] = useState(false);
  const [outline, setOutline] = useState(false);
  const { roads, road, panelOpen, sights, sight, chooseSight } = props;
  const bounds = useMemo(
    () => sightBounds(trail, sights, sight),
    [trail, sights, sight]
  );
  const focused = road ?? selected;
  const route = useMemo(
    () => trace(trail, analysis, roads),
    [trail, analysis, roads]
  );
  const [start, end] = [
    trail.points[0].xy,
    trail.points[trail.points.length - 1].xy,
  ];
  const loop = Math.hypot(start[0] - end[0], start[1] - end[1]) < 0.0003;
  const [west, south, east, north] = trail.bounds;
  const view = {
    padding: { top: 85, left: 40, right: 65, bottom: 55 },
    pitch: tilted ? 48 : 0,
    bearing: 0,
    maxZoom: 16,
  };
  function fit() {
    if (sight) {
      chooseSight(null);
      return;
    }
    if (focused) select(null);
    ref.current?.fitBounds(bounds, {
      ...view,
      duration: 600,
    });
  }
  function switchTo(next: string) {
    setOutline(false);
    if (next === style && !failure) return;
    setReady(false);
    setFailure(false);
    setWarning(false);
    setStyle(next);
  }
  useEffect(() => {
    if (ready || outline || failure) return;
    const id = setTimeout(() => setFailure(true), 18000);
    return () => clearTimeout(id);
  }, [ready, outline, failure, style]);

  useEffect(() => {
    if (ready && !outline && follow && cursor)
      ref.current?.jumpTo({
        center: cursor,
        zoom: Math.max(14, ref.current.getZoom()),
      });
  }, [ready, outline, follow, cursor]);
  const flat = outline || failure;
  useEffect(() => {
    if (!ready || flat) return;
    ref.current?.resize();
    ref.current?.fitBounds(focused?.bounds ?? bounds, {
      padding: { top: 85, left: 40, right: 65, bottom: 55 },
      maxZoom: 16,
      pitch: ref.current.getPitch(),
      duration: 550,
    });
  }, [ready, flat, focused, bounds, panelOpen]);
  useEffect(() => {
    const map = ref.current;
    if (!ready || flat || !map) return;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [ready, flat]);
  return (
    <div className={styles.map}>
      {flat && <Outline {...props} route={route} />}
      {/* Keep the map alive while its tile requests finish in outline mode. */}
      {!failure && (
        <Map
          key={style}
          style={{
            position: 'absolute',
            inset: 0,
            visibility: outline ? 'hidden' : 'visible',
          }}
          ref={ref}
          mapboxAccessToken={MAPBOX_TOKEN}
          mapStyle={style}
          initialViewState={{
            bounds: [
              [west, south],
              [east, north],
            ],
            fitBoundsOptions: view,
            pitch: view.pitch,
          }}
          onRender={
            ready
              ? undefined
              : () => {
                  if (ref.current?.getLayer('trail-line')) setReady(true);
                }
          }
          onError={(e) => {
            // A single missing tile should not discard the rest of the map.
            if (!ref.current || (!ready && !('sourceId' in e)))
              setFailure(true);
            else setWarning(true);
          }}
          terrain={tilted ? { source: dem, exaggeration: 1 } : undefined}
          interactiveLayerIds={['trail-hit']}
          onClick={(event) => {
            if (!event.features?.length || !ref.current) return;
            let best = Infinity,
              distance = 0;
            let last = ref.current.project(start);
            let prior = 0;
            for (const p of trail.points) {
              const q = ref.current.project(p.xy);
              const dx = q.x - last.x,
                dy = q.y - last.y;
              const x = event.point.x - last.x,
                y = event.point.y - last.y;
              const t = p.start
                ? 1
                : Math.max(
                    0,
                    Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1))
                  );
              const d = (dx * t - x) ** 2 + (dy * t - y) ** 2;
              if (d < best) {
                best = d;
                distance = prior + (p.distance - prior) * t;
              }
              last = q;
              prior = p.distance;
            }
            onPick(distance);
          }}
        >
          <NavigationControl position="top-right" visualizePitch />
          <Source
            id={dem}
            type="raster-dem"
            url="mapbox://mapbox.mapbox-terrain-dem-v1"
            tileSize={512}
            maxzoom={14}
          />
          <Source id="trail" type="geojson" data={route}>
            <Layer
              id="trail-halo"
              type="line"
              layout={{ 'line-join': 'round', 'line-cap': 'round' }}
              paint={{
                'line-width': 9,
                'line-color': '#230f1a',
                'line-opacity': 0.82,
              }}
            />
            <Layer
              id="climb-outline"
              type="line"
              filter={['==', 'section', focused?.number ?? -1]}
              layout={{ 'line-join': 'round', 'line-cap': 'round' }}
              paint={{ 'line-color': '#fff', 'line-width': 11 }}
            />
            <Layer
              id="trail-line"
              type="line"
              layout={{ 'line-join': 'round', 'line-cap': 'round' }}
              paint={{
                'line-width': 5,
                'line-color': color ? ['get', 'color'] : '#ff5161',
              }}
            />
            <Layer
              id="trail-hit"
              type="line"
              paint={{ 'line-width': 20, 'line-opacity': 0 }}
            />
          </Source>
          {/* Markers query fog opacity, which is initialized during the first rendered frame. */}
          {ready && !flat && (
            <>
              {show &&
                analysis.climbs.map((c) => {
                  const [x, y] = c.points[c.points.length - 1].xy;
                  return (
                    <Marker
                      key={c.number}
                      longitude={x}
                      latitude={y}
                      anchor="bottom"
                      offset={[0, -6]}
                    >
                      <button
                        className={styles.pin}
                        aria-label={'查看第 ' + c.number + ' 段爬坡'}
                        aria-pressed={selected === c}
                        onClick={(e) => {
                          e.stopPropagation();
                          select(c === selected ? null : c);
                        }}
                      >
                        {c.number}
                      </button>
                    </Marker>
                  );
                })}
              <Marker longitude={start[0]} latitude={start[1]} anchor="bottom">
                <span className={styles.start}>{loop ? '起终点' : '起'}</span>
              </Marker>
              {!loop && (
                <Marker longitude={end[0]} latitude={end[1]} anchor="top">
                  <span className={styles.end}>终</span>
                </Marker>
              )}
              {cursor && (
                <Marker longitude={cursor[0]} latitude={cursor[1]}>
                  <span className={styles.dot} />
                </Marker>
              )}
              {sights.map((place, index) => (
                <Marker
                  key={place.id}
                  longitude={place.xy[0]}
                  latitude={place.xy[1]}
                  anchor="bottom"
                  offset={[0, -4]}
                  style={{ zIndex: place === sight ? 2 : 0 }}
                >
                  <button
                    className={styles.pin + ' ' + styles.sightPin}
                    aria-label={'定位景点 ' + place.name}
                    title={place.name}
                    aria-pressed={place === sight}
                    onClick={(e) => {
                      e.stopPropagation();
                      chooseSight(place === sight ? null : place);
                    }}
                  >
                    {index + 1}
                    {place === sight ? ' · ' + place.name : ''}
                  </button>
                </Marker>
              ))}
            </>
          )}
        </Map>
      )}
      <div className={styles.controls}>
        <button
          aria-pressed={!flat && style === sat}
          onClick={() => switchTo(sat)}
          disabled={!flat && style === sat}
        >
          卫星
        </button>
        <button
          aria-pressed={!flat && style === outdoor}
          onClick={() => switchTo(outdoor)}
          disabled={!flat && style === outdoor}
        >
          户外
        </button>
        <button aria-pressed={flat} onClick={() => setOutline(true)}>
          轮廓
        </button>
        {!flat && (
          <>
            <button
              aria-pressed={tilted}
              onClick={() => {
                setTilted(!tilted);
                ref.current?.easeTo({ pitch: tilted ? 0 : 55, duration: 600 });
              }}
            >
              3D
            </button>
            <button onClick={fit}>全程</button>
          </>
        )}
      </div>
      {flat ? (
        <div className={styles.notice}>
          {failure ? '底图未能加载，可点击卫星或户外重试 · ' : ''}北向上 ·
          绿起红终
        </div>
      ) : !ready ? (
        <div className={styles.notice}>正在加载地图…</div>
      ) : warning ? (
        <div className={styles.notice}>部分地图或地形未加载，可切换底图</div>
      ) : (
        <div className={styles.hint}>右键拖动旋转和倾斜 · 滚轮缩放</div>
      )}
    </div>
  );
}
