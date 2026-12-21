import type { Activity } from '@/utils/utils';

export function routeCandidates(ids: number[], index: Map<number, Activity>) {
  return [...new Set(ids)]
    .map((id) => index.get(id))
    .filter((a): a is Activity => !!a)
    .sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
}
