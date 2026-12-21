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
  Soccer: '足球',
  Sail: '帆船',
};

// Older exports only retained Workout. Match sport names, not generic training titles.
const legacyBallTitle =
  /羽毛球|乒乓球|\b(?:badminton|table[\s-]*tennis|ping[\s-]*pong)\b/i;

export function displaySport(type: string, name: string): string {
  if (
    type === 'Badminton' ||
    type === 'TableTennis' ||
    (type === 'Workout' && legacyBallTitle.test(name))
  ) {
    return 'Ball Sports';
  }
  return type;
}
