import { useEffect, useRef, useState } from 'react';
import type { Prefs } from '../prefs';
import { forgetKeyboard, resolveDevice } from '../prefs';

/** Small settings popover on the start screen (input method). Closes on Esc and outside click. */
export function SettingsPopover({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);
  const auto = resolveDevice('auto') === 'mobile' ? 'the on-screen keypad' : 'your keyboard';
  const options: [Prefs['device'], string][] = [
    ['auto', 'Automatic'],
    ['desktop', 'Keyboard'],
    ['mobile', 'On-screen keypad'],
  ];
  return (
    <div className="settings-pop" ref={ref}>
      <button ref={btn} className="btn btn-small settings-btn" aria-label="Settings" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M2 4h8M13 4h1M2 12h1M6 12h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="11.5" cy="4" r="1.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="4.5" cy="12" r="1.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="settings-text">Settings</span>
      </button>
      {open && (
        <div className="popover settings-panel" role="dialog" aria-label="Settings">
          <p className="h2">Answer with</p>
          <div className="seg seg-col" role="radiogroup" aria-label="Answer with">
            {options.map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={prefs.device === v} aria-pressed={prefs.device === v} onClick={() => {
                if (v === 'auto') forgetKeyboard();
                setPrefs({ ...prefs, device: v });
              }}>
                {l}
              </button>
            ))}
          </div>
          <p className="small t2">Automatic uses {auto} on this device. Scores from phones and keyboards are tracked separately.</p>
        </div>
      )}
    </div>
  );
}
