import ballSports from '../static/ballSports.json';

export type BallSport = keyof typeof ballSports;
const sports = Object.keys(ballSports) as BallSport[];

export const TYPE_LABELS: Record<string, string> = {
  Run: '跑步',
  'Trail Run': '越野跑',
  Ride: '骑行',
  Hike: '徒步',
  Workout: '健身',
  'Ball Sports': '球类运动',
  Flight: '飞行',
  RoadTrip: '自驾',
  Train: '铁路',
  Swim: '游泳',
  Sail: '帆船',
  ...Object.fromEntries(sports.map((sport) => [sport, ballSports[sport].zh])),
};

export function ballSportIcon(type: string) {
  return isBallSport(type) ? ballSports[type].icon : undefined;
}

function isBallSport(type: string): type is BallSport {
  return Object.hasOwn(ballSports, type);
}

export function ballSportFor(type: string): BallSport | undefined {
  return isBallSport(type) ? type : undefined;
}

export function displaySport(type: string): string {
  return isBallSport(type) ? 'Ball Sports' : type;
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
