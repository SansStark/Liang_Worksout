import { projectProvince } from '../utils/projectProvince';

// DataV prefecture seats and municipality centres, rounded for this national view.
// The last two numbers are label positions in the province map's SVG units.
// Keep text away from clusters without shifting any of the actual markers.
const anchors: Record<string, [number, number, number, number]> = {
  北京市: [116.4, 39.9, 175, 27],
  天津市: [117.2, 39.12, 221, 83],
  重庆市: [106.55, 29.56, 163, 136],
  石家庄市: [114.502, 38.045, 184, 94],
  保定市: [115.482, 38.868, 148, 72],
  张家口市: [114.884, 40.812, 142, 50],
  承德市: [117.939, 40.976, 201, 45],
  沈阳市: [123.429, 41.797, 230, 62],
  南京市: [118.767, 32.042, 222, 111],
  成都市: [104.066, 30.659, 156, 113],
  阿坝藏族羌族自治州: [102.221, 31.9, 99, 104],
  甘孜藏族自治州: [101.964, 30.051, 112, 134],
  拉萨市: [91.132, 29.66, 61, 102],
  日喀则市: [88.885, 29.268, 40, 130],
  山南市: [91.767, 29.236, 77, 146],
  西宁市: [101.779, 36.623, 138, 90],
  海北藏族自治州: [100.901, 36.959, 105, 64],
  海南藏族自治州: [100.62, 36.28, 88, 82],
};
export function placeMarker(name: string) {
  const anchor = anchors[name];
  if (!anchor) return null;
  const [lng, lat, labelX, labelY] = anchor;
  const [x, y] = projectProvince(lng, lat);
  return { x, y, labelX, labelY };
}
