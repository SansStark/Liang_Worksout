import { useLocale } from '../Dashboard/hooks/useLocale';
import styles from './style.module.css';

interface IMapStyleControlProps {
  mapStyleVariant: 'original' | 'satellite';
  setMapStyleVariant: (_variant: 'original' | 'satellite') => void;
}

const MapStyleControl = ({
  mapStyleVariant,
  setMapStyleVariant,
}: IMapStyleControlProps) => {
  const zh = useLocale().locale === 'zh';
  const nextVariant = mapStyleVariant === 'original' ? 'satellite' : 'original';

  const label = zh
    ? nextVariant === 'satellite'
      ? '切换到卫星地图'
      : '切换到标准地图'
    : nextVariant === 'satellite'
      ? 'Switch to satellite map'
      : 'Switch to standard map';
  return (
    <div className={'mapboxgl-ctrl mapboxgl-ctrl-group ' + styles.mapStyleCtrl}>
      <button
        type="button"
        className={
          mapStyleVariant === 'satellite'
            ? styles.mapStyleDashboard
            : styles.mapStyleOriginal
        }
        onClick={() => setMapStyleVariant(nextVariant)}
        title={label}
        aria-label={label}
      >
        <span className="mapboxgl-ctrl-icon" aria-hidden="true"></span>
      </button>
    </div>
  );
};

export default MapStyleControl;
