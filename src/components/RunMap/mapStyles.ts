// Styles and control presets adapted from Niewei-Yang/Neewii_workouts (MIT).
import { LINE_OPACITY, MAP_TILE_STYLES } from '@/utils/const';
import type { Theme } from '@/hooks/useTheme';

const styles = MAP_TILE_STYLES.mapbox;

export const MAP_STYLE_ORDER = ['classic', 'standard', 'satellite'] as const;
export type MapStyleVariant = (typeof MAP_STYLE_ORDER)[number];

export const MAP_STYLE_PRESETS = {
  classic: {
    light: 'light-v11',
    dark: 'dark-v11',
    label: { zh: '经典地图', en: 'classic map' },
    shortLabel: { zh: '经典', en: 'Classic' },
  },
  standard: {
    light: 'standard',
    dark: 'standard',
    label: { zh: 'Mapbox Standard', en: 'Mapbox Standard' },
    shortLabel: { zh: '标准', en: 'Standard' },
  },
  satellite: {
    light: 'standard-satellite',
    dark: 'standard-satellite',
    label: { zh: '卫星地图', en: 'satellite map' },
    shortLabel: { zh: '卫星', en: 'Satellite' },
  },
} as const;

export function resolveMapStyle(variant: MapStyleVariant, mode: Theme) {
  return styles[MAP_STYLE_PRESETS[variant][mode]];
}

// Mapbox reports missing tiles via "data", other request failures via "error".
// Local GeoJSON layers and the terrain DEM must not turn off a healthy basemap.
export function isBasemapTileFailure(event: unknown) {
  const { tile, source } = event as {
    tile?: { state?: string };
    source?: { type?: string };
  };
  return (
    tile?.state === 'errored' &&
    (source?.type === 'vector' || source?.type === 'raster')
  );
}

// 轨迹样式按实际底图选择。宽度单位为像素，描边宽度为单侧宽度。
export const MAP_ROUTE_STYLES = {
  classic: {
    width: 2,
    overviewWidth: 1,
    workoutOverviewWidth: 1.5,
    animatedWidth: 3,
    opacity: LINE_OPACITY,
    blur: 1,
    outlineWidth: 0,
    outlineOpacity: 0,
    animatedOutlineOpacity: 0,
    transitOpacity: 0.45,
    animatedTransitOpacity: 0.6,
    transitOutlineOpacity: 0,
  },
  standard: {
    width: 2.75,
    overviewWidth: 1.5,
    animatedWidth: 3.75,
    opacity: 0.9,
    blur: 0.2,
    outlineWidth: 0.65,
    outlineOpacity: 0.5,
    animatedOutlineOpacity: 0.7,
    transitOpacity: 0.65,
    animatedTransitOpacity: 0.75,
    transitOutlineOpacity: 0.3,
  },
  satellite: {
    width: 3,
    overviewWidth: 2,
    animatedWidth: 3.5,
    opacity: 1,
    blur: 0.2,
    outlineWidth: 0.75,
    outlineOpacity: 0.82,
    animatedOutlineOpacity: 0.88,
    transitOpacity: 0.65,
    animatedTransitOpacity: 0.72,
    transitOutlineOpacity: 0.35,
  },
};

// 地铁图层按底图调整。width 对应缩放级别 6、10、14 的线宽（像素）。
export const MAP_SUBWAY_STYLES = {
  default: {
    width: [0.6, 2, 5],
    opacity: 0.5,
    emissive: 0,
    outlineWidth: 0,
    stationRadius: 2,
    transferRadius: 3.5,
    strokeWidth: 1.5,
  },
  standard: {
    width: [0.9, 2.8, 5.5],
    opacity: 0.92,
    emissive: 1,
    outlineWidth: 0.75,
    stationRadius: 2.5,
    transferRadius: 4,
    strokeWidth: 2,
  },
} as const;

export const MAP_LIGHT_PRESETS = { light: 'day', dark: 'night' } as const;
