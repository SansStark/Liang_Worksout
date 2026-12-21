import { useEffect, useMemo, useRef, useState } from 'react';
import type { MapLayerMouseEvent } from 'react-map-gl';
import {
  type Activity,
  formatPaceOrSpeed,
  shouldDisplaySpeed,
} from '@/utils/utils';
import { routeCandidates } from './routeCandidates';

export interface RoutePicker {
  activities: Activity[];
  select: (activity: Activity) => void;
  zh: boolean;
}

type Preview = {
  matches: Activity[];
  active: Activity;
  pinned: boolean;
  top: boolean;
};

function summary(a: Activity) {
  const speed =
    a.average_speed > 0
      ? formatPaceOrSpeed(a.average_speed, a.type) +
        (shouldDisplaySpeed(a.type) ? '' : '/km')
      : '';
  return [(a.distance / 1000).toFixed(2) + ' km', a.moving_time, speed]
    .filter(Boolean)
    .join(' · ');
}

export function useRoutePicker(picker?: RoutePicker) {
  const index = useMemo(
    () => new Map(picker?.activities.map((a) => [a.run_id, a])),
    [picker?.activities]
  );
  const [preview, setPreview] = useState<Preview | null>(null);
  const frame = useRef<number | null>(null);
  const lastTouch = useRef(-Infinity);
  const zh = picker?.zh;
  function cancelHover() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  function close() {
    cancelHover();
    setPreview(null);
  }
  useEffect(() => {
    close();
    return cancelHover;
  }, [index]);
  useEffect(() => {
    if (!preview?.pinned) return;
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [preview?.pinned]);

  function pick(event: MapLayerMouseEvent, click: boolean) {
    if (!picker) return;
    const {
      target: map,
      point: { x, y },
    } = event;
    const touch =
      click &&
      (performance.now() - lastTouch.current < 800 ||
        window.matchMedia('(hover: none)').matches ||
        (
          event.originalEvent as MouseEvent & {
            sourceCapabilities?: { firesTouchEvents: boolean };
          }
        ).sourceCapabilities?.firesTouchEvents);
    const radius = touch ? 12 : 6;
    const layers = ['runs2', 'display-only-routes'].filter((id) =>
      map.getLayer(id)
    );
    if (!layers.length) return close();
    const ids = map
      .queryRenderedFeatures(
        [
          [x - radius, y - radius],
          [x + radius, y + radius],
        ],
        { layers }
      )
      .map((f) => Number(f.properties?.runId));
    const matches = routeCandidates(ids, index);
    if (!matches.length) return close();
    if (click && matches.length === 1 && !touch) {
      close();
      picker.select(matches[0]);
      return;
    }
    const top = y > map.getContainer().clientHeight / 2;
    setPreview((old) =>
      old &&
      old.pinned === click &&
      old.top === top &&
      old.matches.length === matches.length &&
      matches.every((a, i) => a === old.matches[i])
        ? old
        : { matches, active: matches[0], pinned: click, top }
    );
  }
  function hover(e: MapLayerMouseEvent) {
    if (
      !picker ||
      preview?.pinned ||
      e.target.isMoving() ||
      e.originalEvent.buttons
    )
      return;
    cancelHover();
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      pick(e, false);
    });
  }
  function touchStart() {
    lastTouch.current = performance.now();
    cancelHover();
  }
  function click(e: MapLayerMouseEvent) {
    if (e.originalEvent.target !== e.target.getCanvas()) return;
    cancelHover();
    pick(e, true);
  }
  function leave() {
    if (!preview?.pinned) close();
  }
  const active = preview?.active;
  const matches = preview?.matches ?? [];
  const count = matches.length;
  const label = zh
    ? '附近 ' + count + ' 次活动'
    : count + ' nearby ' + (count === 1 ? 'activity' : 'activities');
  const date = (a: Activity) => a.start_date_local.slice(0, 10);
  const highlight = (a: Activity) =>
    setPreview((old) => old && { ...old, active: a });
  const panel = picker && preview && active && (
    <div
      className="absolute z-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)] shadow-lg"
      style={{
        left: 10,
        width: 'min(310px, calc(100% - 64px))',
        ...(preview.pinned || !preview.top ? { bottom: 10 } : { top: 10 }),
        pointerEvents: preview.pinned ? 'auto' : 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {preview.pinned ? (
        <>
          <div className="flex items-center justify-between px-3 py-1">
            <div>
              <strong>{label}</strong>
              {count > 1 && (
                <div className="text-[11px] text-[var(--color-muted)]">
                  {date(matches[count - 1])} — {date(matches[0])}
                </div>
              )}
            </div>
            <button
              type="button"
              className="px-2 py-1 text-lg"
              aria-label={zh ? '关闭候选列表' : 'Close matches'}
              onClick={close}
            >
              ×
            </button>
          </div>
          <div
            className="overflow-y-auto overscroll-contain"
            style={{ maxHeight: 136, touchAction: 'pan-y' }}
          >
            {matches.map((a) => (
              <button
                type="button"
                key={a.run_id}
                className="block w-full border-t border-[var(--color-border)] px-3 py-2 text-left"
                style={{
                  background:
                    a === active
                      ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)'
                      : undefined,
                }}
                onMouseEnter={() => highlight(a)}
                onFocus={() => highlight(a)}
                onClick={() => {
                  close();
                  picker.select(a);
                }}
              >
                <span className="block truncate font-semibold">
                  {date(a)} · {a.name} ›
                </span>
                <span className="block truncate text-[11px]">{summary(a)}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="px-3 py-2">
          <div className="truncate font-semibold">
            {date(active)} · {active.name}
          </div>
          <div>{summary(active)}</div>
          <div className="text-[var(--color-muted)]">
            {count > 1 ? label + ' · ' : ''}
            {zh
              ? count > 1
                ? '点击选择'
                : '点击查看活动'
              : count > 1
                ? 'Click to choose'
                : 'Click to view'}
          </div>
        </div>
      )}
    </div>
  );
  return {
    hover,
    click,
    touchStart,
    leave,
    close,
    panel,
    activeId: active?.run_id,
  };
}
