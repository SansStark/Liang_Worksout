import { useEffect, useRef } from 'react';
import { landscape } from './landscape';

export function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    landscape(c.getContext('2d')!, c.width, c.height);
  }, []);
  return (
    <canvas
      className="yr-sky"
      ref={ref}
      width={1920}
      height={1200}
      aria-hidden="true"
    />
  );
}
