export interface SubwaySource {
  id: string;
  data: string;
  entrances?: string;
  structures?: string;
}

export const subwaySources: SubwaySource[] = [
  {
    id: 'subway-beijing',
    data: new URL('./Beijing/beijing-subway.geojson', import.meta.url).href,
    entrances: new URL('./Beijing/entrances.geojson', import.meta.url).href,
    structures: new URL('./Beijing/structures.geojson', import.meta.url).href,
  },
  {
    id: 'subway-chongqing',
    data: new URL('./Chongqing/chongqing-subway.geojson', import.meta.url).href,
    entrances: new URL('./Chongqing/entrances.geojson', import.meta.url).href,
    structures: new URL('./Chongqing/structures.geojson', import.meta.url).href,
  },
];
export const subwayAttribution =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors (ODbL)</a>';
