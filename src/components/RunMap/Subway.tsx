// Adapted from Niewei-Yang/Neewii_workouts (see Subway_map/LICENSE).
import { Layer, Source } from 'react-map-gl';
import {
  subwayAttribution,
  subwaySources,
  type SubwaySource,
} from '../../../Subway_map';

const entranceZoom = 14;
const structureZoom = 16;

export function SubwayOverlay({ zoom }: { zoom: number }) {
  return subwaySources.map((source) => (
    <SubwayLayers
      key={source.id}
      {...source}
      entrances={zoom >= entranceZoom ? source.entrances : undefined}
      structures={zoom >= structureZoom ? source.structures : undefined}
    />
  ));
}

function SubwayLayers({ id, data, entrances, structures }: SubwaySource) {
  return (
    <>
      <Source
        id={id}
        type="geojson"
        data={data}
        attribution={subwayAttribution}
      >
        <Layer
          id={`${id}-lines`}
          beforeId="runs2-casing"
          type="line"
          filter={['==', ['geometry-type'], 'LineString']}
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{
            'line-color': ['get', 'color'],
            'line-opacity': 0.5, // 地铁线路不透明度，取值 0~1，越小越透明
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6,
              0.6,
              10,
              2,
              14,
              5,
            ],
          }}
        />
        <Layer
          id={`${id}-stations`}
          beforeId="runs2-casing"
          type="circle"
          minzoom={11}
          filter={['==', ['geometry-type'], 'Point']}
          paint={{
            'circle-color': '#fff',
            'circle-radius': ['case', ['get', 'transfer'], 3.5, 2],
            'circle-stroke-width': 1.5,
            'circle-stroke-color': [
              'case',
              ['get', 'transfer'],
              '#334155',
              ['get', 'color'],
            ],
          }}
        />
        <Layer
          id={`${id}-routes`}
          beforeId="runs2-casing"
          type="symbol"
          minzoom={9}
          filter={['==', ['geometry-type'], 'LineString']}
          layout={{
            'symbol-placement': 'line',
            'symbol-spacing': 320,
            'text-field': ['get', 'name'],
            'text-size': 12,
          }}
          paint={{
            'text-color': '#172033',
            'text-halo-color': '#fff',
            'text-halo-width': 2,
          }}
        />
        <Layer
          id={`${id}-names`}
          beforeId="runs2-casing"
          type="symbol"
          minzoom={12}
          filter={['==', ['geometry-type'], 'Point']}
          layout={{
            'text-field': ['get', 'name'],
            'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
            'text-radial-offset': 0.6,
            'text-size': 12,
            'symbol-sort-key': ['case', ['get', 'transfer'], 0, 1],
          }}
          paint={{
            'text-color': '#172033',
            'text-halo-color': '#fff',
            'text-halo-width': 1.5,
          }}
        />
      </Source>
      {structures && (
        <Source id={`${id}-structures`} type="geojson" data={structures}>
          <Layer
            id={`${id}-areas`}
            type="fill"
            beforeId={`${id}-lines`}
            minzoom={structureZoom}
            filter={['==', ['geometry-type'], 'Polygon']}
            paint={{
              'fill-color': [
                'match',
                ['get', 'kind'],
                'platform',
                '#67c8e8',
                'canopy',
                '#46b6ac',
                '#72a6cc',
              ],
              'fill-opacity': 0.38,
              'fill-outline-color': '#4793b4',
            }}
          />
          <Layer
            id={`${id}-platform-edges`}
            type="line"
            beforeId={`${id}-lines`}
            minzoom={structureZoom}
            filter={['==', ['get', 'kind'], 'platform']}
            paint={{ 'line-color': '#59b9da', 'line-width': 1.75 }}
          />
          <Layer
            id={`${id}-passages`}
            type="line"
            beforeId={`${id}-lines`}
            minzoom={structureZoom}
            filter={['==', ['get', 'kind'], 'passage']}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{
              'line-color': '#31b5a3',
              'line-opacity': 0.85,
              'line-width': ['interpolate', ['linear'], ['zoom'], 16, 3, 19, 9],
            }}
          />
        </Source>
      )}
      {entrances && (
        <Source id={`${id}-entrances`} type="geojson" data={entrances}>
          <Layer
            id={`${id}-entrance-dots`}
            type="circle"
            beforeId="runs2-casing"
            minzoom={entranceZoom}
            paint={{
              'circle-radius': 3,
              'circle-color': '#00756d',
              'circle-stroke-color': '#fff',
              'circle-stroke-width': 1.3,
            }}
          />
          <Layer
            id={`${id}-entrance-labels`}
            type="symbol"
            beforeId={`${id}-names`}
            minzoom={entranceZoom}
            filter={['!=', ['get', 'ref'], '']}
            layout={{
              'text-field': ['get', 'ref'],
              'text-size': 12,
              'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
              'text-radial-offset': 0.55,
              'text-padding': 2,
            }}
            paint={{
              'text-color': '#004e49',
              'text-halo-color': '#fff',
              'text-halo-width': 2,
            }}
          />
        </Source>
      )}
    </>
  );
}
