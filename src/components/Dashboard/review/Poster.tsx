import { useRef, useEffect, useState } from 'react';
import { RouteData } from '../components/RouteData';
import { pathsForRun, type Activity } from '@/utils/utils';
import { TYPE_LABELS } from '@/utils/displaySport';
import { sportColor } from '@/utils/sportColors';
import {
  type Annual,
  companions,
  bestName,
  km,
  num,
  clock,
  distance,
} from './annual';
import { projection } from './Journey';
import { heat } from './Gallery';
import { landscape } from './landscape';
import summit from './summit-2026.webp';

export function Poster({ r }: { r: Annual }) {
  const picks = Array.from(
    new Set([r.ride, r.trail, ...r.races, ...r.runs, ...r.all])
  )
    .filter(Boolean)
    .slice(0, 20);
  return (
    <RouteData activities={picks} selected={null} wall>
      {(rows) => <Print r={r} rows={rows} />}
    </RouteData>
  );
}
function Print({ r, rows }: { r: Annual; rows: Activity[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const [png, setPng] = useState<string>();
  const [photo, setPhoto] = useState<HTMLImageElement | null | undefined>(
    r.year === '2026' ? undefined : null
  );
  useEffect(() => {
    if (r.year !== '2026') return;
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.onerror = () => setPhoto(null);
    img.src = summit;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [r.year]);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    const cream = '#fff5e3',
      amber = '#ff9256',
      grey = '#afbdcd';
    function label(
      x: number,
      y: number,
      text: string,
      size: number,
      color = cream,
      width = 975
    ) {
      c.font =
        (size >= 32 ? 'bold ' : '') +
        size +
        'px Arial, Microsoft YaHei, sans-serif';
      c.fillStyle = color;
      c.fillText(text, x, y, width);
    }
    function rule(y: number, title: string) {
      label(54, y, title, 27, amber);
      c.fillStyle = '#354050';
      c.fillRect(232, y - 10, 794, 2);
    }
    c.fillStyle = '#08111e';
    c.fillRect(0, 0, 1080, 1920);
    if (photo) {
      const w = photo.naturalWidth * 0.69;
      const h = (w * 555) / 1080;
      c.drawImage(
        photo,
        0,
        photo.naturalHeight * 0.52 - h * 0.5,
        w,
        h,
        0,
        0,
        1080,
        555
      );
      const side = c.createLinearGradient(0, 0, 850, 0);
      side.addColorStop(0, '#08111ee6');
      side.addColorStop(0.6, '#08111e88');
      side.addColorStop(1, '#08111e05');
      const foot = c.createLinearGradient(0, 300, 0, 555);
      foot.addColorStop(0, '#08111e00');
      foot.addColorStop(1, '#08111e');
      for (const shade of [side, foot]) {
        c.fillStyle = shade;
        c.fillRect(0, 0, 1080, 555);
      }
    } else {
      const scene = document.createElement('canvas');
      scene.width = 1600;
      scene.height = 1000;
      landscape(scene.getContext('2d')!, 1600, 1000);
      c.drawImage(scene, 0, -120, 1080, 675);
    }
    label(54, 73, 'LIANG    /    运动年鉴', 30);
    label(42, 258, r.year, 180);
    label(54, 340, '山里见', 56);
    label(48, 534, km(r.meters, 1) + ' km', 116);
    [
      [r.days.size, '运动天数'],
      [r.all.length, '运动次数'],
      [num(r.seconds / 3600), '运动小时'],
      [num(r.up), '爬升 / m'],
    ].forEach(([n, t], i) => {
      label(54 + 248 * i, 636, String(n), 54);
      label(54 + 248 * i, 680, String(t), 25, grey);
    });
    rule(752, '我的日历');
    for (const cell of heat(r)) {
      c.fillStyle = cell.color;
      c.fillRect(54 + 18.3 * cell.x, 786 + 18.3 * cell.y, 15, 15);
    }
    label(
      54,
      960,
      '最长连续运动 ' +
        r.streak +
        ' 天     /     ' +
        r.provinces.length +
        ' 个省级地区     /     ' +
        r.century.length +
        ' 条百公里骑行记录',
      26,
      grey
    );
    rule(1032, '时间与距离');
    r.groups.slice(0, 8).forEach((g, i) => {
      const x = 54 + (i % 2) * 500,
        y = 1096 + Math.floor(i / 2) * 60;
      c.fillStyle = sportColor(g.type);
      c.fillRect(x, y - 22, 10, 24);
      label(x + 22, y, TYPE_LABELS[g.type] || g.type, 26, cream, 124);
      label(
        x + 152,
        y,
        (distance(g.items) > 0
          ? km(distance(g.items), 1) + ' km'
          : g.items.length + ' 次') +
          '   /   ' +
          (g.seconds / 3600).toFixed(1) +
          ' h',
        26,
        grey,
        304
      );
    });
    if (r.bests.length) {
      rule(1350, '最快分段');
      r.bests.forEach((b, i) => {
        label(54 + i * 246, 1412, bestName(b.key), 28, grey);
        label(54 + i * 246, 1468, clock(b.time), 43);
      });
    }
    rule(1540, '记得的路');
    let index = 0;
    for (const a of rows) {
      const lines = pathsForRun(a).filter((l) => l.length > 1);
      if (!lines.length || index === 5) continue;
      const xy = projection(lines.flat());
      c.save();
      c.translate(50 + index * 196, 1590);
      c.scale(0.302, 0.302);
      c.strokeStyle = sportColor(a.type);
      c.lineWidth = 8;
      c.lineJoin = 'round';
      for (const line of lines) {
        c.beginPath();
        line.forEach((p, i) => {
          const [x, y] = xy(p);
          if (!i) c.moveTo(x, y);
          else c.lineTo(x, y);
        });
        c.stroke();
      }
      c.restore();
      label(76 + index * 196, 1738, km(a.distance, 1) + ' km', 24, grey);
      index++;
    }
    const { shared, people } = companions(r.all);
    label(
      54,
      1830,
      shared.length
        ? 'with   /   ' +
            shared.length +
            ' 条记录，' +
            people.length +
            ' 位朋友     ' +
            people
              .slice(0, 3)
              .map((p) => p.name + ' × ' + p.items.length)
              .join('   ')
        : '最长的一次，连续运动了 ' + r.streak + ' 天。',
      32
    );
    label(
      54,
      1890,
      'LIANG   /   ' +
        r.year +
        '                                         YEAR IN MOTION',
      23,
      amber
    );
    if (photo === undefined) return;
    let active = true;
    let url: string | undefined;
    ref.current!.toBlob((blob) => {
      if (!active) return;
      if (blob) {
        url = URL.createObjectURL(blob);
        setPng(url);
      } else setPng(ref.current!.toDataURL());
    }, 'image/png');
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [r, rows, photo]);
  return (
    <div className="yr-print">
      <dialog
        ref={preview}
        className="yr-preview"
        aria-label="年度海报预览"
        onClick={() => preview.current?.close()}
      >
        <canvas width="1080" height="1920" ref={ref} aria-label="年度海报" />
        <button aria-label="关闭海报">×</button>
      </dialog>
      {png && (
        <button onClick={() => preview.current?.showModal()}>预览海报 ↗</button>
      )}
      {png ? (
        <a
          className="yr-action"
          href={png}
          download={'Liang-' + r.year + '.png'}
        >
          下载海报 ↓
        </a>
      ) : (
        <small>正在生成海报…</small>
      )}
    </div>
  );
}
