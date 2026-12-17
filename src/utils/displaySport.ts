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
