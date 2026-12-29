import type { Trail } from './gpx';

// Round outwards before querying so neither exact endpoints nor the track are sent.
export function region(
  [w, s, e, n]: Trail['bounds'],
  latPadding: number,
  lonPadding = latPadding
) {
  const lower = (v: number) => Math.floor(v * 100) / 100;
  const upper = (v: number) => Math.ceil(v * 100) / 100;
  const box = [
    lower(s - latPadding),
    lower(w - lonPadding),
    upper(n + latPadding),
    upper(e + lonPadding),
  ];
  if (
    (box[2] - box[0]) * (box[3] - box[1]) > 0.04 ||
    e - w > 0.6 ||
    n - s > 0.6
  )
    throw new Error('路线范围太大，请分段导入后再查询。');
  return box.join(',');
}

export async function overpass<T>(
  query: string,
  signal: AbortSignal,
  subject: string
): Promise<T[]> {
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
    signal,
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? '查询繁忙，请稍后重试。'
        : subject + '服务暂不可用，请稍后重试。'
    );
  const data = await response.json();
  if (data.remark || !Array.isArray(data.elements))
    throw new Error(subject + '数据不完整，请稍后重试或缩小范围。');
  return data.elements;
}
