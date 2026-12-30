import { useState } from 'react';
import { GeolocateControl, NavigationControl } from 'react-map-gl/mapbox';
import { useLocale } from '@/components/Dashboard/hooks/useLocale';
import styles from './style.module.css';

const UserLocationControl = () => {
  const { locale } = useLocale();
  const dismiss = locale === 'zh' ? '关闭定位提示' : 'Dismiss location message';
  const [error, setError] = useState<number | null>(null);
  const messages: Record<number, string> = {
    1:
      locale === 'zh'
        ? '定位权限被拒绝，请在浏览器的网站设置中允许定位后刷新页面。'
        : 'Location access was denied. Allow location in your browser’s site settings, then reload.',
    3:
      locale === 'zh'
        ? '定位超时，请检查设备的定位服务，或到信号较好的地方重试。'
        : 'Location timed out. Check your device’s location services or try again with a better signal.',
  };
  const unavailable =
    locale === 'zh'
      ? '暂时无法获取位置，请确认设备已开启定位服务后重试。'
      : 'Location is unavailable. Enable your device’s location services and try again.';

  return (
    <>
      <GeolocateControl
        position="bottom-left"
        // Leave room for the route title and attribution at the bottom.
        style={{ margin: '0 0 40px 10px' }}
        positionOptions={{
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000,
        }}
        fitBoundsOptions={{ maxZoom: 16 }}
        trackUserLocation
        showUserLocation
        showAccuracyCircle
        onGeolocate={() => setError(null)}
        onTrackUserLocationStart={() => setError(null)}
        onError={(event) => setError(event.code)}
      />
      {/* Mapbox stacks bottom controls upwards in the order they are added. */}
      <NavigationControl position="bottom-left" showZoom={false} />
      {error !== null && (
        <div className={styles.userLocationMessage} role="alert">
          <span>{messages[error] ?? unavailable}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label={dismiss}
            title={dismiss}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export default UserLocationControl;
