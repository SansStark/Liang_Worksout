import { useLocale } from '../Dashboard/hooks/useLocale';
import styles from './style.module.css';
export default function LayerControl({
  layer,
  enabled,
  onToggle,
}: {
  layer: 'tracks' | 'subway';
  enabled: boolean;
  onToggle: () => void;
}) {
  const zh = useLocale().locale === 'zh';
  const label =
    layer === 'tracks'
      ? zh
        ? enabled
          ? '隐藏运动轨迹'
          : '显示运动轨迹'
        : enabled
          ? 'Hide activity tracks'
          : 'Show activity tracks'
      : zh
        ? enabled
          ? '隐藏地铁线路'
          : '显示地铁线路'
        : enabled
          ? 'Hide subway'
          : 'Show subway';
  return (
    <div className={'mapboxgl-ctrl mapboxgl-ctrl-group ' + styles.layerCtrl}>
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={enabled}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          {layer === 'tracks' ? (
            <>
              <circle cx="5" cy="5" r="2.5" />
              <circle cx="19" cy="19" r="2.5" />
              <path d="M7.5 5H16a3.5 3.5 0 0 1 0 7H8a3.5 3.5 0 0 0 0 7h8.5" />
            </>
          ) : (
            <>
              <rect x="5" y="3" width="14" height="15" rx="4" />
              <path d="M5 11h14M9 18l-3 3m9-3 3 3M9 14.5h.1m5.9 0h.1" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}
