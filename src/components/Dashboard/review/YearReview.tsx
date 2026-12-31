import chongqing from './chongqing.jpg';
import ankle from './ankle.jpg';
import { Fragment, useCallback, useRef, useMemo, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Activity } from '../types';
import { annual } from './annual';
import { chapters } from './chapters';
import summit from './summit-photo.webp';
import sunset from './sunset.webp';
import everest from './everest.webp';
import './review.css';

function Counter({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (text.length === 4 && text.startsWith('20')) return;
    const value = Number(text.replaceAll(',', ''));
    if (
      !Number.isFinite(value) ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const start = performance.now();
    const f = new Intl.NumberFormat('en-US', {
      maximumFractionDigits: text.split('.')[1]?.length || 0,
    });
    let id = 0;
    function tick(now: number) {
      const t = Math.min(1, (now - start) / 750);
      if (ref.current)
        ref.current.textContent =
          t === 1 ? text : f.format(value * (1 - (1 - t) ** 3));
      if (t < 1) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [text]);
  return <span ref={ref}>{text}</span>;
}
const year = '2026';
export default function YearReview({ activities }: { activities: Activity[] }) {
  const navigate = useNavigate();
  const location = useLocation();
  const report = useMemo(() => annual(activities, year), [activities]);
  const pages = useMemo(() => chapters(report), [report]);
  const index = Math.min(
    pages.length - 1,
    Math.max(0, Number(location.hash.match(/^#p(\d+)$/)?.[1] || 1) - 1)
  );
  const go = useCallback(
    (n: number) => {
      navigate('/year-in-review/' + year + '#p' + (n + 1), {
        replace: true,
        state: location.state,
      });
    },
    [navigate, location.state]
  );
  const current = useRef(index);
  current.current = index;
  const jump = useRef(go);
  jump.current = go;
  const photo = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const start = useRef([0, 0]);
  const scroll = useRef<HTMLElement>(null);
  const page = pages[index] || pages[0];
  const closing = page.name === '山里见';
  const portrait =
    page.name === '重庆马拉松'
      ? chongqing
      : page.name === '崴脚'
        ? ankle
        : null;
  const travel =
    portrait ??
    (page.name === '最长骑行' && report.ride?.run_id === 19724709334
      ? sunset
      : page.name === '寻找内心之旅'
        ? everest
        : null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        document.querySelector('.yr dialog[open]') ||
        (e.target as HTMLElement)?.closest?.('input,select,textarea')
      )
        return;
      if (e.repeat || !e.key.startsWith('Arrow')) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
        jump.current(Math.max(0, current.current - 1));
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
        jump.current(Math.min(pages.length - 1, current.current + 1));
    };
    const el = scroll.current!;
    let last = -Infinity,
      total = 0,
      latched = false;
    const wheel = (e: WheelEvent) => {
      if (
        document.querySelector('.yr dialog[open]') ||
        (e.target as HTMLElement).closest('textarea,select,input') ||
        e.ctrlKey ||
        !e.deltaY
      )
        return;
      const now = performance.now();
      if (now - last > 200) {
        total = 0;
        latched = false;
      }
      last = now;
      if (el.scrollHeight > el.clientHeight + 2) {
        if (
          e.deltaY > 0
            ? el.scrollTop + el.clientHeight < el.scrollHeight - 2
            : el.scrollTop > 2
        ) {
          latched = true;
          return;
        }
      }
      e.preventDefault();
      if (latched) return;
      total += e.deltaY * (e.deltaMode ? 20 : 1);
      if (Math.abs(total) < 45) return;
      latched = true;
      jump.current(
        Math.max(
          0,
          Math.min(pages.length - 1, current.current + Math.sign(total))
        )
      );
    };
    window.addEventListener('keydown', key);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', key);
      el.removeEventListener('wheel', wheel);
    };
  }, [pages.length]);
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
  }, [index]);
  const count = (n: number) => String(n).padStart(2, '0');
  const postcard = travel && (
    <>
      <button
        className="yr-postcard"
        aria-label="放大照片"
        onClick={() => photo.current?.showModal()}
      >
        <img
          src={travel}
          alt={
            portrait === chongqing
              ? '我在重庆马拉松赛道上'
              : portrait === ankle
                ? '崴脚后，走过溪上的木桥'
                : travel === sunset
                  ? '哈尔盖日落时的剪影'
                  : '我和自行车在珠峰高程测量纪念碑前'
          }
        />
      </button>
      <dialog
        ref={photo}
        className="yr-photo-detail"
        aria-label="旅途照片"
        onClick={() => photo.current?.close()}
      >
        <img src={travel} alt={page.title} />
        <button aria-label="收起照片">×</button>
      </dialog>
    </>
  );
  return (
    <div
      data-page={page.name}
      className={
        'yr ' +
        (index === 0 ? 'yr-cover' : closing ? 'yr-cover yr-closing' : '')
      }
    >
      <Helmet>
        <title>
          {year} 年度回顾 · {page.name} | Liang
        </title>
      </Helmet>
      <div
        className="yr-progress"
        style={{ width: (100 * (index + 1)) / pages.length + '%' }}
      />
      {(index === 0 || closing) && (
        <div className="yr-photo" aria-hidden="true">
          <img src={summit} alt="" />
        </div>
      )}
      <header>
        <div className="yr-brand">
          <svg
            width="38"
            height="30"
            viewBox="0 0 40 30"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M1 25L15 3L28 25H20L15 16L10 25Z M22 12L28 3L40 25H33L28 15L26 19Z"
              fill="currentColor"
            />
          </svg>{' '}
          LIANG <span>运动年鉴</span>
        </div>
        <div>
          <button onClick={() => menu.current?.showModal()}>
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 18 18"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M1 4h16M1 9h16M1 14h16" />
            </svg>
            目录
          </button>
          <Link
            replace
            aria-label="关闭年度回顾"
            to={location.state?.returnTo || '/'}
          >
            ×
          </Link>
        </div>
      </header>
      <main
        ref={scroll}
        onTouchStart={(e) => {
          start.current = (e.target as HTMLElement).closest(
            'input,textarea,label,dialog'
          )
            ? []
            : [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          if (
            (e.target as HTMLElement).closest('dialog') ||
            !start.current.length ||
            document.querySelector('.yr dialog[open]')
          )
            return;
          const dx = start.current[0] - e.changedTouches[0].clientX,
            dy = start.current[1] - e.changedTouches[0].clientY;
          if (
            Math.abs(dy) > Math.abs(dx) &&
            e.currentTarget.scrollHeight > e.currentTarget.clientHeight + 2
          )
            return;
          const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          if (Math.abs(delta) > 55)
            go(
              Math.max(0, Math.min(pages.length - 1, index + Math.sign(delta)))
            );
        }}
      >
        <section key={year + page.name} data-story={page.name}>
          <div className="yr-copy" aria-live="polite">
            {!portrait && postcard}
            <div className="yr-kicker">
              {index ? page.part : 'YEAR IN MOTION'}
            </div>
            {index === 0 ? (
              <>
                <h1>{year}</h1>
                <h2>{page.title}</h2>
                {report.all.length ? (
                  <>
                    <p>{page.text}</p>
                    <button className="yr-action" onClick={() => go(1)}>
                      开始回顾 <span>→</span>
                    </button>
                  </>
                ) : (
                  <p>2026 年暂无运动记录。</p>
                )}
              </>
            ) : closing ? (
              <>
                <p>{page.text}</p>
                <h2>{page.title}</h2>
                {page.visual}
              </>
            ) : (
              <>
                <h2>{page.title}</h2>
                {page.number && (
                  <div className="yr-value">
                    <Counter text={page.number} /> <em>{page.unit}</em>
                  </div>
                )}
                <div className="yr-narrative">{page.text}</div>
              </>
            )}
          </div>
          {!closing && page.visual && (
            <div className="yr-visual">
              {page.visual}
              {portrait && postcard}
            </div>
          )}
        </section>
      </main>
      <footer>
        <strong>
          {count(index + 1)} <small>/ {count(pages.length)}</small>
        </strong>
        <div>
          {pages.map((p, i) => (
            <button
              title={p.part + ' / ' + p.name}
              aria-label={p.name}
              aria-current={index === i ? 'step' : undefined}
              key={p.name}
              className={i <= index ? 'on' : ''}
              onClick={() => go(i)}
            />
          ))}
        </div>
      </footer>
      <dialog
        ref={menu}
        aria-label="年度回顾目录"
        onClick={(e) => {
          if (e.target === menu.current) menu.current.close();
        }}
      >
        <div>
          <h2>
            {year} 年度回顾{' '}
            <button aria-label="关闭目录" onClick={() => menu.current?.close()}>
              ×
            </button>
          </h2>
          {pages.map((p, i) => (
            <Fragment key={p.name}>
              {p.part !== pages[i - 1]?.part && <h3>{p.part}</h3>}
              <button
                className={index === i ? 'on' : ''}
                onClick={() => {
                  go(i);
                  menu.current?.close();
                }}
              >
                <small>{count(i + 1)}</small>
                {p.name}
              </button>
            </Fragment>
          ))}
        </div>
      </dialog>
    </div>
  );
}
