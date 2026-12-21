import type { Activity } from '../types';

export type ActivityTag = 'race' | 'workout' | null;

export function matchesActivityTag(activity: Activity, tag: ActivityTag) {
  if (tag === 'race') return activity.is_race === true;
  if (tag === 'workout') return activity.is_workout === true;
  return true;
}

export function matchesActivityFilter(
  activity: Activity,
  filter: string
): boolean {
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
