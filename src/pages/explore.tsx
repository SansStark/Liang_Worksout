import { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { parseGPX, km, type Trail } from '@/components/Explore/gpx';
import {
  entryFor,
  listRoutes,
  removeRoute,
  saveRoute,
  type Entry,
} from '@/components/Explore/library';
import RouteView from '@/components/Explore/RouteView';
import styles from '@/components/Explore/explore.module.css';

async function read(file: File) {
  if (!/\.gpx$/i.test(file.name)) throw new Error('请选择 .gpx 文件。');
  if (file.size > 20 * 1024 * 1024)
    throw new Error('单个 GPX 请控制在 20 MB 以内。');
  return parseGPX(await file.text(), file.name);
}

function Contours() {
  return (
    <svg className={styles.contours} viewBox="0 0 850 760" aria-hidden>
      <defs>
        <path
          id="ring"
          d="M 0 -90 C 28 -77 27 -64 67 -71 S 75 -34 105 -22 S 127 27 88 38 S 64 74 46 72 Q 19 65 5 96 T -59 93 C -111 59 -55 49 -100 17 S -89 -35 -58 -40 S -31 -109 0 -90Z"
        />
        <radialGradient id="hill">
          <stop stopColor="#6abe99" stopOpacity=".32" />
          <stop offset="1" stopColor="#4c9f82" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle fill="url(#hill)" cx="450" cy="355" r="385" />
      {Array.from({ length: 64 }, (_, i) => (
        <use
          key={i}
          href="#ring"
          transform={
            'translate(469 320) rotate(' +
            i * 0.63 +
            ') scale(' +
            (i + 1) * 0.091 +
            ')'
          }
          fill="none"
          stroke="#84d3ae"
          strokeOpacity={i % 5 === 0 ? 0.38 : 0.19}
          strokeWidth={1 / ((i + 1) * 0.091)}
        />
      ))}
      <path
        d="M230 617L270 564 311 553 326 509 364 477 406 480 425 446 468 431 491 385 535 357 557 331 546 300 508 294 517 270 492 259 499 238 469 206 509 179 517 146 566 129 601 91"
        fill="none"
        stroke="#ff9958"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {[
        [230, 617],
        [425, 446],
        [546, 300],
        [601, 91],
      ].map(([x, y], i) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={i === 0 || i === 3 ? 9 : 5}
          stroke="#ff9958"
          strokeWidth="4"
          fill="#102b29"
        />
      ))}
    </svg>
  );
}

export default function Explore() {
  const input = useRef<HTMLInputElement>(null);
  const [routes, setRoutes] = useState<Entry[]>([]);
  const [trail, setTrail] = useState<Trail | null>(null);
  const [active, setActive] = useState('');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const items = await listRoutes();
        if (cancelled || !items.length) return;
        setRoutes(items);
        const last = await read(items[0].file);
        if (!cancelled) {
          setTrail(last);
          setActive(items[0].id);
        }
      } catch {
        if (!cancelled) setMessage('无法恢复本机路线，可以重新选择 GPX。');
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  async function load(file?: File, previous?: Entry) {
    if (!file || busy) return;
    setMessage('');
    setBusy(true);
    setOpen(false);
    try {
      const next = await read(file);
      try {
        const item = previous
          ? { ...previous, viewed: Date.now() }
          : await entryFor(file, next);
        await saveRoute(item);
        setActive(item.id);
        setRoutes((old) => [item, ...old.filter((r) => r.id !== item.id)]);
      } catch {
        setPreviewIndex((i) => i + 1);
        setActive('');
        setMessage('未能保存到本机路线库，本次仅临时预览。');
      }
      setTrail(next);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : '文件读取失败，请重新选择。'
      );
    } finally {
      setBusy(false);
    }
  }
  async function forget(item: Entry) {
    if (
      busy ||
      !window.confirm(
        '从本机路线库移除「' + item.name + '」？电脑上的原文件会保留。'
      )
    )
      return;
    try {
      await removeRoute(item.id);
      setRoutes((old) => old.filter((r) => r.id !== item.id));
      if (active === item.id) {
        setActive('');
        setTrail(null);
      }
    } catch {
      setMessage('移除失败，请检查浏览器存储权限。');
    }
  }
  const choose = () => input.current?.click();
  const filtered = routes.filter((r) =>
    (r.name + ' ' + r.file.name)
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );
  return (
    <main
      className={styles.page}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void load(e.dataTransfer.files[0]);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      <Helmet>
        <title>路线探索 · Liang page</title>
      </Helmet>
      <header className={styles.header}>
        <Link to="/" aria-label="返回首页">
          <svg width="34" height="28" viewBox="0 0 36 28" aria-hidden>
            <path
              d="M2 23L14 4 25 23H2ZM19 12L23 6 34 23H28"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          Liang
        </Link>
        <span>路线探索</span>
        <button
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            setSearch('');
          }}
        >
          路线库 <b>{routes.length}</b>
        </button>
        <button className={styles.primary} disabled={busy} onClick={choose}>
          ＋ 导入 GPX
        </button>
        <input
          hidden
          type="file"
          accept=".gpx"
          ref={input}
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </header>
      {trail ? (
        <RouteView key={active || 'preview' + previewIndex} trail={trail} />
      ) : (
        <section className={styles.empty}>
          <Contours />
          <div>
            <small>LIANG / EXPLORE</small>
            <h1>路线探索</h1>
            <p>把 GPX 拖到这里，预览沿途地形与海拔起伏。</p>
            <button className={styles.primary} disabled={busy} onClick={choose}>
              {busy ? '正在读取…' : '选择 GPX 文件 ↗'}
            </button>
            <footer>
              GPX 自动保存在当前浏览器。在线底图会请求相应区域的地图数据。
            </footer>
          </div>
        </section>
      )}
      {open && (
        <>
          <button
            aria-label="关闭路线库"
            className={styles.shade}
            onClick={() => setOpen(false)}
          />
          <aside className={styles.drawer}>
            <div>
              <h2>本机路线库</h2>
              <button onClick={() => setOpen(false)}>关闭</button>
            </div>
            <p>按最近查看排序 · 清除站点数据会移除本地副本</p>
            <input
              type="search"
              placeholder="搜索路线或文件名"
              aria-label="搜索路线"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {!filtered.length && (
              <p>
                {routes.length
                  ? '未找到匹配路线'
                  : '选择或拖入 GPX 后会自动保存在这里。'}
              </p>
            )}
            {filtered.map((item) => (
              <div key={item.id} className={styles.row}>
                <button
                  aria-pressed={active === item.id}
                  disabled={busy}
                  onClick={() => void load(item.file, item)}
                >
                  <strong>{item.name}</strong>
                  <small>
                    {km(item.distance)} km ·{' '}
                    {item.up !== null
                      ? '↑ ' + Math.round(item.up) + ' m'
                      : '海拔不全'}
                  </small>
                </button>
                <button onClick={() => void forget(item)}>移除</button>
              </div>
            ))}
          </aside>
        </>
      )}
      {message && (
        <button
          role="alert"
          className={styles.alert}
          onClick={() => setMessage('')}
        >
          {message} ×
        </button>
      )}
      {drag && <div className={styles.drop}>松开以导入 GPX</div>}
    </main>
  );
}
