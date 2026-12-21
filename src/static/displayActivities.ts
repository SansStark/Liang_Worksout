import { splitRoute } from './splitRoute';
import activities from './activities.json';
import { ballSportFor } from '../utils/displaySport';
import hikeRouteSegments from './hikeRouteSegments.json';

// Xingzhe GPX 92646517 has 49 consecutive fixes followed by one isolated fix
// over nine hours later. Only the first 49 points form a recorded path.
const danzhouRidePolyline =
  'aobvB{|u{SLENILCJGNIJKNGBOGMAQCS?ONBL@PAJGDLJJ@PBNDNDTBNDPDRDPFPDNDNDLHPJRFLFLJPJJHLHJHJHJJJJHJLJTLMQLHSIV';

const segmentsByActivity: Record<number, string[]> = hikeRouteSegments;

export default activities.map((raw) => {
  const ballSport = ballSportFor(raw.type, raw.name);
  const activity = ballSport ? { ...raw, type: 'Ball Sports', ballSport } : raw;
  const routeSegments =
    segmentsByActivity[activity.run_id] ??
    splitRoute(activity.run_id, activity.summary_polyline);
  if (routeSegments) {
    return { ...activity, routeSegments };
  }
  return activity.run_id === 21022648957
    ? { ...activity, summary_polyline: danzhouRidePolyline }
    : activity;
});
