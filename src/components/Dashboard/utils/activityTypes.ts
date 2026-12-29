import { displaySport } from '@/utils/displaySport';
import type { Activity, SportFilter } from '../types';

export type ActivityTag = 'race' | 'workout' | null;

export function matchesActivityTag(activity: Activity, tag: ActivityTag) {
  if (tag === 'race') return activity.is_race === true;
  if (tag === 'workout') return activity.is_workout === true;
  return true;
}

// Keep a single type in old links and use comma-separated types for a selection.
export function selectedSports(value: string | null, available: string[]) {
  const requested = (value ?? '').split(',').map(displaySport);
  return available.filter((type) => requested.includes(type));
}

export function toggleSport(selected: string[], type: string): string | null {
  if (type === 'all') return null;
  const next = selected.includes(type)
    ? selected.filter((sport) => sport !== type)
    : [...selected, type];
  return next.join(',') || null;
}

export function matchesActivityFilter(
  activity: Activity,
  filter: SportFilter
): boolean {
  if (Array.isArray(filter)) return filter.includes(activity.type);
  if (filter === 'Race') return activity.is_race === true;
  return filter === 'all' || activity.type === filter;
}

export const isRunning = (type: string): boolean =>
  ['run', 'running', 'trailrun', 'virtualrun'].includes(
    type.replace(/[\s_-]/g, '').toLowerCase()
  );

export const isHiking = (type: string): boolean =>
  ['hike', 'hiking'].includes(type.replace(/[\s_-]/g, '').toLowerCase());

export const isCycling = (type: string): boolean =>
  [
    'ride',
    'virtualride',
    'mountainbikeride',
    'gravelride',
    'ebikeride',
    'emountainbikeride',
  ].includes(type.replace(/[\s_-]/g, '').toLowerCase());

export function orderActivityTypes(types: string[]): string[] {
  const preferred = [
    'Run',
    'Trail Run',
    'Ride',
    'Hike',
    'Workout',
    'Ball Sports',
  ];
  const unique = [...new Set(types)];
  return [
    ...preferred.filter((type) => unique.includes(type)),
    ...unique.filter((type) => !preferred.includes(type)),
  ];
}
