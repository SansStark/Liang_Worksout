import { useLayoutEffect } from 'react';
import { useMap } from 'react-map-gl/mapbox';
import { useLocale } from '@/components/Dashboard/hooks/useLocale';

const controls = [
  ['zoom-in', '放大地图', 'Zoom in'],
  ['zoom-out', '缩小地图', 'Zoom out'],
  ['compass', '重置为正北朝上', 'Reset bearing to north'],
  ['geolocate:enabled', '定位到我的位置', 'Find my location'],
  [
    'geolocate:disabled',
    '无法定位，请检查定位权限和安全连接',
    'Location unavailable. Check location permissions and your secure connection.',
  ],
  ['attrib-button', '显示或隐藏地图版权信息', 'Toggle map attribution'],
];

// Mapbox creates these buttons asynchronously and rewrites their labels on state changes.
export default function MapControlLabels() {
  const { current: map } = useMap();
  const { locale } = useLocale();

  useLayoutEffect(() => {
    const root = map
      ?.getContainer()
      .querySelector('.mapboxgl-control-container');
    if (!root) return;
    const update = () => {
      for (const [selector, zh, en] of controls) {
        const button = root.querySelector<HTMLButtonElement>(
          `button.mapboxgl-ctrl-${selector}`
        );
        if (!button) continue;
        const label = locale === 'zh' ? zh : en;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.firstElementChild?.removeAttribute('title');
      }
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ['class', 'disabled'],
    });
    return () => observer.disconnect();
  }, [map, locale]);

  return null;
}
