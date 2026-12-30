import type { ExpressionSpecification } from 'mapbox-gl';
import { MAP_SUBWAY_STYLES } from './mapStyles';
import { Layer, Source } from 'react-map-gl/mapbox';
import {
  subwayAttribution,
  subwaySources,
  type SubwaySource,
} from '../../../Subway_map';

const entranceZoom = 14;
const structureZoom = 16;

interface SubwayAppearance {
  standard: boolean;
  dark: boolean;
  labels: boolean;
}

export function SubwayOverlay({
  zoom,
  standard,
  dark,
  labels,
}: SubwayAppearance & { zoom: number }) {
  return subwaySources.map((source) => (
    <SubwayLayers
      key={source.id}
      {...source}
      standard={standard}
      dark={dark}
      labels={labels}
      entrances={zoom >= entranceZoom ? source.entrances : undefined}
      structures={zoom >= structureZoom ? source.structures : undefined}
    />
  ));
}

function SubwayLayers({
  id,
  data,
  entrances,
  structures,
  standard,
  dark,
  labels,
}: SubwaySource & SubwayAppearance) {
  const style = standard
    ? MAP_SUBWAY_STYLES.standard
    : MAP_SUBWAY_STYLES.default;
  const night = standard && dark;
  const lineWidth: ExpressionSpecification = [
    'interpolate',
    ['linear'],
    ['zoom'],
    6,
    style.width[0],
    10,
    style.width[1],
    14,
    style.width[2],
  ];
  const textPaint = {
    'text-color': night ? '#f8fafc' : '#172033',
    'text-halo-color': night ? '#101827' : '#fff',
  };
  return (
    <>
      <Source
        id={id}
        type="geojson"
        data={data}
        attribution={subwayAttribution}
      >
        {style.outlineWidth > 0 && (
          <Layer
            id={`${id}-outline`}
            beforeId="runs2-casing"
            type="line"
            filter={['==', ['geometry-type'], 'LineString']}
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{
              'line-color': night ? '#f8fafc' : '#172033',
              'line-opacity': 0.45,
              'line-gap-width': lineWidth,
              'line-width': style.outlineWidth,
              'line-emissive-strength': style.emissive,
            }}
          />
        )}
        <Layer
          id={`${id}-lines`}
          beforeId="runs2-casing"
          type="line"
          filter={['==', ['geometry-type'], 'LineString']}
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{
            'line-color': ['get', 'color'],
            'line-opacity': style.opacity,
            'line-emissive-strength': style.emissive,
            'line-width': lineWidth,
          }}
        />
        <Layer
          id={`${id}-stations`}
          beforeId="runs2-casing"
          type="circle"
          minzoom={10}
          filter={['==', ['geometry-type'], 'Point']}
          paint={{
            'circle-color': '#fff',
            'circle-emissive-strength': style.emissive,
            'circle-radius': [
              'case',
              ['get', 'transfer'],
              style.transferRadius,
              style.stationRadius,
            ],
            'circle-stroke-width': style.strokeWidth,
            'circle-stroke-color': [
              'case',
              ['get', 'transfer'],
              '#334155',
              ['get', 'color'],
            ],
          }}
        />
        {labels && (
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
              ...textPaint,
              'text-halo-width': 2,
            }}
          />
        )}
        {labels && (
          <Layer
            id={`${id}-names`}
            beforeId="runs2-casing"
            type="symbol"
            minzoom={11}
            filter={['==', ['geometry-type'], 'Point']}
            layout={{
              'text-field': ['get', 'name'],
              'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
              'text-radial-offset': 0.6,
              'text-size': 12,
              'symbol-sort-key': ['case', ['get', 'transfer'], 0, 1],
            }}
            paint={{
              ...textPaint,
              'text-halo-width': 1.5,
            }}
          />
        )}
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
              'fill-emissive-strength': style.emissive,
              'fill-outline-color': '#4793b4',
            }}
          />
          <Layer
            id={`${id}-platform-edges`}
            type="line"
            beforeId={`${id}-lines`}
            minzoom={structureZoom}
            filter={['==', ['get', 'kind'], 'platform']}
            paint={{
              'line-color': '#59b9da',
              'line-emissive-strength': style.emissive,
              'line-width': 1.75,
            }}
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
              'line-emissive-strength': style.emissive,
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
              'circle-emissive-strength': style.emissive,
              'circle-color': '#00756d',
              'circle-stroke-color': '#fff',
              'circle-stroke-width': 1.3,
            }}
          />
          {labels && (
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
                ...textPaint,
                'text-color': night ? '#99f6e4' : '#004e49',
                'text-halo-width': 2,
              }}
            />
          )}
        </Source>
      )}
    </>
  );
}
