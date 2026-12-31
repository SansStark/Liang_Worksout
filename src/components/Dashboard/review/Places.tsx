import { useState } from 'react';
import { RouteData } from '../components/RouteData';
import { Outline } from './Journey';
import { Detail } from './Gallery';
import { day, date, km, reviewName, type visitedPlaces } from './annual';

import { PlaceMap } from './PlaceMap';
export type Place = ReturnType<typeof visitedPlaces>['places'][number];

function featured(place: Place) {
  const race = place.items.findIndex(
    (a) => a.is_race || reviewName(a) !== a.name
  );
  if (race >= 0) return race;
  const titled = place.items.findIndex((a) => /[一-龥]/.test(a.name));
  return Math.max(0, titled);
}

export function Places({ places }: { places: Place[] }) {
  const [current, choose] = useState(
    () => places.find((p) => p.name === '西宁市') ?? places[0]
  );
  const [index, setIndex] = useState(() => featured(current));
  const [list, showList] = useState(false);
  function select(place: Place) {
    choose(place);
    setIndex(featured(place));
  }
  const { items } = current;
  const a = items[index];
  return (
    <div className="yr-places">
      <div className="yr-place-browser">
        <div className="yr-place-modes" role="group" aria-label="地点视图">
          <button onClick={() => showList(false)} aria-pressed={!list}>
            地图
          </button>
          <button onClick={() => showList(true)} aria-pressed={list}>
            列表
          </button>
        </div>
        {list ? (
          <div
            className="yr-place-list"
            role="group"
            aria-label="按今年第一次到访排列"
          >
            {places.map((place) => (
              <button
                key={place.name}
                aria-pressed={place === current}
                aria-label={place.name}
                onClick={() => select(place)}
              >
                <small>{day(place.first).slice(5).replace('-', '.')}</small>
                {place.short}
              </button>
            ))}
          </div>
        ) : (
          <>
            <PlaceMap places={places} current={current} select={select} />
            <small className="yr-place-credit">
              地形 · Mapzen / USGS / NOAA
            </small>
          </>
        )}
      </div>
      <div className="yr-place-detail" aria-live="polite">
        <div className="yr-place-nav">
          <b>{current.name}</b>
          {items.length > 1 && (
            <>
              <button
                aria-label="上一条当地活动"
                onClick={() =>
                  setIndex((index + items.length - 1) % items.length)
                }
              >
                ←
              </button>
              <label className="yr-place-choice">
                <small>
                  {index + 1} / {items.length} ▾
                </small>
                <select
                  aria-label="选择当地活动"
                  value={index}
                  onChange={(e) => setIndex(Number(e.target.value))}
                >
                  {items.map((item, i) => (
                    <option key={item.run_id} value={i}>
                      {date(item)} · {reviewName(item)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                aria-label="下一条当地活动"
                onClick={() => setIndex((index + 1) % items.length)}
              >
                →
              </button>
            </>
          )}
        </div>
        <RouteData activities={[a]} selected={a} wall>
          {(rows) => (
            <Detail key={a.run_id} className="yr-place-track" a={rows[0]}>
              <Outline a={rows[0]} />
              <span>
                <strong>{reviewName(a)} ↗</strong>
                <small>
                  {date(a)} · {km(a.distance, 2)} km · {a.moving_time}
                </small>
              </span>
            </Detail>
          )}
        </RouteData>
      </div>
    </div>
  );
}
