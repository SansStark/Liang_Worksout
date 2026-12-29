import { splitRoute } from './splitRoute';
import activities from './activities.json';
import type { Activity } from '../utils/utils';
import { ballSportFor } from '../utils/displaySport';
import hikeRouteSegments from './hikeRouteSegments.json';

// Xingzhe GPX 92646517 has 49 consecutive fixes followed by one isolated fix
// over nine hours later. Only the first 49 points form a recorded path.
const danzhouRidePolyline =
  'aobvB{|u{SLENILCJGNIJKNGBOGMAQCS?ONBL@PAJGDLJJ@PBNDNDTBNDPDRDPFPDNDNDLHPJRFLFLJPJJHLHJHJHJJJJHJLJTLMQLHSIV';

const segmentsByActivity: Record<number, string[]> = hikeRouteSegments;

export function withRoute(activity: Activity): Activity {
  const routeSegments =
    segmentsByActivity[activity.run_id] ??
    splitRoute(activity.run_id, activity.summary_polyline);
  if (routeSegments) {
    return { ...activity, routeSegments };
  }
  return activity.run_id === 21022648957
    ? { ...activity, summary_polyline: danzhouRidePolyline }
    : activity;
}

export default (activities as Activity[]).map((raw) => {
  const ballSport = ballSportFor(raw.type, raw.name);
  const activity = ballSport ? { ...raw, type: 'Ball Sports', ballSport } : raw;
  return raw.summary_polyline ? withRoute(activity) : activity;
});
