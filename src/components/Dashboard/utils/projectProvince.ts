// Equirectangular projection for the 260 × 190 province map.
export const projectProvince = (lng: number, lat: number) => [
  ((lng - 73) * 260) / 63,
  ((54 - lat) * 190) / 39,
];
