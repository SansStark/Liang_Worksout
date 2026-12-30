import {
  DASHBOARD_RUN_COLOR,
  DASHBOARD_RIDE_COLOR,
  DASHBOARD_HIKE_COLOR,
  DASHBOARD_TRAIL_RUN_COLOR,
  DASHBOARD_WORKOUT_COLOR,
  SWIMMING_COLOR,
} from './const';
import { displaySport, isRunning, isCycling, isHiking } from './displaySport';

// The third shade is the base color for map lines, filters and activity labels.
export const TYPE_PALETTES: Record<string, string[]> = {
  'Trail Run': ['#fecaca', '#f87171', DASHBOARD_TRAIL_RUN_COLOR, '#dc2626'],
  Run: ['#fed7aa', '#fb923c', DASHBOARD_RUN_COLOR, '#ea580c'],
  Ride: ['#bfdbfe', '#60a5fa', DASHBOARD_RIDE_COLOR, '#2563eb'],
  Hike: ['#bbf7d0', '#4ade80', DASHBOARD_HIKE_COLOR, '#16a34a'],
  'Ball Sports': ['#99f6e4', '#5eead4', '#14b8a6', '#0d9488'],
  Training: ['#fce7f3', '#f9a8d4', DASHBOARD_WORKOUT_COLOR, '#db2777'],
  Swim: ['#bae6fd', '#7dd3fc', SWIMMING_COLOR, '#0369a1'],
  Sail: ['#c7d2fe', '#818cf8', '#6366f1', '#4338ca'],
  Flight: ['#ddd6fe', '#a78bfa', '#8b5cf6', '#7c3aed'],
  RoadTrip: ['#fef3c7', '#fcd34d', '#f59e0b', '#d97706'],
  Train: ['#cffafe', '#67e8f9', '#06b6d4', '#0891b2'],
};

export function sportColor(type: string, subtype?: string): string {
  if (
    type.replace(/[\s_-]/g, '').toLowerCase() === 'trailrun' ||
    (type === 'Run' && subtype === 'trail')
  )
    return DASHBOARD_TRAIL_RUN_COLOR;
  if (isRunning(type)) return DASHBOARD_RUN_COLOR;
  if (isCycling(type) || type === 'cycling') return DASHBOARD_RIDE_COLOR;
  if (isHiking(type) || type === 'walking' || type === 'Walk')
    return DASHBOARD_HIKE_COLOR;
  if (type === 'swimming') return SWIMMING_COLOR;
  const sport = displaySport(type);
  return TYPE_PALETTES[sport]?.[2] ?? DASHBOARD_WORKOUT_COLOR;
}
