import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './style.module.css';

export function ControlPanel({
  kind,
  label,
  children,
}: {
  kind: 'basemap' | 'layers';
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={root}>
      <div
        className={'mapboxgl-ctrl mapboxgl-ctrl-group ' + styles.panelTrigger}
      >
        <button
          type="button"
          ref={trigger}
          aria-label={label}
          title={label}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path
              d={
                kind === 'basemap'
                  ? 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17'
                  : 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'
              }
            />
          </svg>
        </button>
      </div>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={label}
          className={styles.controlPanel}
        >
          <strong>{label}</strong>
          {children}
        </div>
      )}
    </div>
  );
}

export function MapSwitch({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={styles.mapSwitch}
      onClick={onToggle}
    >
      {label}
      <span aria-hidden="true" />
    </button>
  );
}
