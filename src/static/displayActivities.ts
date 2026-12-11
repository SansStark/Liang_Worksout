import activities from './activities.json';

// Xingzhe GPX 92646517 has 49 consecutive fixes followed by one isolated fix
// over nine hours later. Only the first 49 points form a recorded path.
const danzhouRidePolyline =
  'aobvB{|u{SLENILCJGNIJKNGBOGMAQCS?ONBL@PAJGDLJJ@PBNDNDTBNDPDRDPFPDNDNDLHPJRFLFLJPJJHLHJHJHJJJJHJLJTLMQLHSIV';

import hikeRouteSegments from './hikeRouteSegments.json';

export default activities.map((activity) => {
  // Split the July 21 hike across the GPS jump, retaining both recorded paths.
  if (activity.run_id === 19403390203) {
    return { ...activity, routeSegments: hikeRouteSegments };
  }
  return activity.run_id === 21022648957
    ? { ...activity, summary_polyline: danzhouRidePolyline }
    : activity;
});
