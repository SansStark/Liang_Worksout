import type { Activity } from '../types';

export function isMapRoute(activity: Pick<Activity, 'type'>) {
  return activity.type !== 'Flight';
}

// A selected flight is an empty map, not a request for the full overview.
export function mapRoutes(activities: Activity[], selected?: Activity | null) {
  return (selected ? [selected] : activities).filter(isMapRoute);
}
