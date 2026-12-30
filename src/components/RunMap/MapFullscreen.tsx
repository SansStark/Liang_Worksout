import { useLayoutEffect, useState } from 'react';
import { useMap } from 'react-map-gl/mapbox';
import { useLocale } from '../Dashboard/hooks/useLocale';
import styles from './style.module.css';

// Some embedded browsers expose requestFullscreen but reject it on click.
// Keep the same WebGL canvas and camera when expanding inside the page.
export default function MapFullscreen() {
  const { current: map } = useMap();
  const { locale } = useLocale();
  const [native, setNative] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const label =
    native || expanded
      ? locale === 'zh'
        ? '退出全屏'
        : 'Exit fullscreen'
      : locale === 'zh'
        ? '进入全屏'
        : 'Enter fullscreen';

  useLayoutEffect(() => {
    if (!map) return;
    const update = () => {
      setNative(document.fullscreenElement === map.getContainer());
      map.resize();
    };
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, [map]);

  useLayoutEffect(() => {
    if (!map || !expanded) return;
    const root = map.getContainer();
    const overflow = document.body.style.overflow;
    const close = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        root.querySelector('[aria-expanded="true"]')
      )
        return;
      event.stopPropagation();
      setExpanded(false);
    };
    document.body.style.overflow = 'hidden';
    root.classList.add(styles.expanded);
    document.addEventListener('keydown', close);
    map.resize();
    return () => {
      document.removeEventListener('keydown', close);
      root.classList.remove(styles.expanded);
      document.body.style.overflow = overflow;
      map.resize();
    };
  }, [map, expanded]);

  const toggle = async () => {
    if (!map) return;
    if (expanded) return setExpanded(false);
    if (native) return document.exitFullscreen();
    const element = map.getContainer();
    if (document.fullscreenEnabled && element.requestFullscreen) {
      try {
        await element.requestFullscreen();
        return;
      } catch {
        // Continue with the in-page view.
      }
    }
    setExpanded(true);
  };
  return (
    <div
      className={'mapboxgl-ctrl mapboxgl-ctrl-group ' + styles.fullscreenButton}
    >
      <button
        type="button"
        title={label}
        aria-label={label}
        className={
          native || expanded
            ? 'mapboxgl-ctrl-shrink'
            : 'mapboxgl-ctrl-fullscreen'
        }
        onClick={toggle}
      >
        <span className="mapboxgl-ctrl-icon" aria-hidden="true" />
      </button>
    </div>
  );
}
