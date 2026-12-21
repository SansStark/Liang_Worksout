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
  Badminton: '羽毛球',
  TableTennis: '乒乓球',
  Soccer: '足球',
  Sail: '帆船',
};

export type BallSport = 'Badminton' | 'TableTennis' | 'Soccer';

export function ballSportFor(
  type: string,
  name: string
): BallSport | undefined {
  if (type === 'Badminton' || type === 'TableTennis' || type === 'Soccer')
    return type;
  // Only legacy generic workouts need inference from the title.
  if (type !== 'Workout') return;
  if (/羽毛球|\bbadminton\b/i.test(name)) return 'Badminton';
  if (/乒乓球|\b(?:table[\s-]*tennis|ping[\s-]*pong)\b/i.test(name))
    return 'TableTennis';
  if (/足球|\bsoccer\b/i.test(name)) return 'Soccer';
}

export function displaySport(type: string, name: string): string {
  return ballSportFor(type, name) ? 'Ball Sports' : type;
}
