import { useState } from 'react';
import { sportColor } from '@/utils/sportColors';
import { TYPE_LABELS } from '@/utils/displaySport';
import { date, type companions } from './annual';
import { Detail } from './Gallery';
import './friends.css';

export function Friends({
  people,
}: {
  people: ReturnType<typeof companions>['people'];
}) {
  const [chosen, choose] = useState(() =>
    Math.max(
      0,
      people.findIndex((p) => p.name === '聶维')
    )
  );
  const [index, show] = useState(() =>
    Math.max(
      0,
      people[chosen].items.findIndex((a) => a.run_id === 21395338933)
    )
  );
  const { name, items } = people[chosen];
  const a = items[index];
  return (
    <div className="yr-friends">
      <div role="group" aria-label="一起运动的朋友">
        {people.map((p, i) => (
          <button
            key={p.name}
            aria-pressed={i === chosen}
            onClick={() => {
              choose(i);
              show(0);
            }}
            style={{ color: sportColor(p.items[0].type) }}
          >
            <span>{p.name}</span>
            <sup>{p.items.length}</sup>
          </button>
        ))}
      </div>
      <div className="yr-friend-moment">
        <div>
          <strong>with {name}</strong>
          <div>
            {items.length > 1 && (
              <>
                <button
                  aria-label="上一次同行"
                  onClick={() =>
                    show((index - 1 + items.length) % items.length)
                  }
                >
                  ←
                </button>
                <small>
                  {index + 1} / {items.length}
                </small>
                <button
                  aria-label="下一次同行"
                  onClick={() => show((index + 1) % items.length)}
                >
                  →
                </button>
              </>
            )}
          </div>
        </div>
        <div aria-live="polite" key={a.run_id}>
          <Detail a={a}>
            <small>
              {date(a)} · {TYPE_LABELS[a.type] || a.type} · {a.moving_time}
            </small>
            <span>{a.name} ↗</span>
          </Detail>
        </div>
      </div>
    </div>
  );
}
