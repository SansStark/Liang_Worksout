import { useLocale } from '../Dashboard/hooks/useLocale';
import styles from './style.module.css';

interface ILightsProps {
  setLights: (_lights: boolean) => void;
  lights: boolean;
}

const LightsControl = ({ setLights, lights }: ILightsProps) => {
  const zh = useLocale().locale === 'zh';
  const label = zh
    ? lights
      ? '隐藏底图'
      : '显示底图'
    : lights
      ? 'Hide basemap'
      : 'Show basemap';
  return (
    <div className={'mapboxgl-ctrl mapboxgl-ctrl-group  ' + styles.lights}>
      <button
        type="button"
        className={`${lights ? styles.lightsOn : styles.lightsOff}`}
        onClick={() => setLights(!lights)}
        title={label}
        aria-label={label}
      >
        <span
          className="mapboxgl-ctrl-icon"
          aria-hidden="true"
          title={label}
        ></span>
      </button>
    </div>
  );
};

export default LightsControl;
