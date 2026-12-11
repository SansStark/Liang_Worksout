import activities from './activities.json';

// Xingzhe GPX 92646517 has 49 consecutive fixes followed by one isolated fix
// over nine hours later. Only the first 49 points form a recorded path.
const danzhouRidePolyline = "aobvB{|u{SLENILCJGNIJKNGBOGMAQCS?ONBL@PAJGDLJJ@PBNDNDTBNDPDRDPFPDNDNDLHPJRFLFLJPJJHLHJHJHJJJJHJLJTLMQLHSIV";

export default activities.map((activity) =>
  activity.run_id === 21022648957
    ? { ...activity, summary_polyline: danzhouRidePolyline }
    : activity
);
