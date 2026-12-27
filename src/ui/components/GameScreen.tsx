import { Button } from '../kit/Button';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { GameEngine, type ProblemSource } from '../../core/engine';
import { problemText } from '../../core/generator';
import { uuid } from '../../core/rng';
import type { Attempt, DeviceType, GameSettings, Mode, Session } from '../../core/types';
import { AttemptLogger } from '../../logging/logger';
import { NumPad } from './NumPad';
import { rememberKeyboard } from '../prefs';
import { Board } from './Board';
import { CLASSIC_SHAPE, type Shape } from '../shape';

export interface RunConfig {
  mode: Mode;
  settings: GameSettings;
  source: ProblemSource;
  label?: string;
  /** Widest problem and answer this round can show (defaults to Classic). */
  shape?: Shape;
}

export interface RunResult {
  session: Session;
  attempts: Attempt[];
}

interface Props {
  config: RunConfig;
  device: DeviceType;
  /** Use the phone's own keyboard instead of the built-in keypad. */
  phoneKeyboard?: boolean;
  onFinish: (r: RunResult) => void;
  onAbort: (r: RunResult) => void;
  /** R: this round is stored as stopped, and a new one starts at once. */
  onRestart: (r: RunResult) => void;
}

const NUMPAD_CODE = /^Numpad(\d)$/;

/**
 * The play screen. Everything on the hot path bypasses React: the engine is a plain object,
 * and the problem / input / score / timer are written straight into DOM nodes via refs.
 * React renders this component exactly once per run.
 */
export function GameScreen({ config, device, phoneKeyboard, onFinish, onAbort, onRestart }: Props) {
  const timerRef = useRef<HTMLSpanElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const problemRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const handlers = useRef<{ digit(d: string): void; back(): void; stop(): void; typed(text: string): void } | null>(null);
  const keypad = device === 'mobile' && !phoneKeyboard;
  const native = device === 'mobile' && !!phoneKeyboard;

  // Lock the page behind the round.
  useLayoutEffect(() => {
    document.documentElement.classList.add('is-playing');
    return () => document.documentElement.classList.remove('is-playing');
  }, []);

  // The phone's keyboard shrinks the visible area: size the game to what is left, so the problem is never covered.
  useEffect(() => {
    const vv = window.visualViewport;
    const el = rootRef.current;
    if (!native || !vv || !el) return;
    const fit = () => {
      el.style.setProperty('--visible', `${Math.round(vv.height)}px`);
      el.style.top = `${Math.round(vv.offsetTop)}px`;
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
    };
  }, [native]);

  useEffect(() => {
    const { mode, settings, source, label } = config;
    const sessionId = uuid();
    const logger = new AttemptLogger();
    const engine = new GameEngine({ sessionId, mode, device, source, onAttempt: logger.push });
    const startedAt = Date.now();
    const t0 = performance.now();
    const endAt = t0 + settings.durationSec * 1000;
    let over = false;
    let lastSec = -1;
    // A physical digit key on the on-screen-keypad layout: remember it for future runs (never switch mid-run).
    let physicalDigit = false;

    const timerEl = timerRef.current!;
    const scoreEl = scoreRef.current!;
    const problemEl = problemRef.current!;
    const inputEl = inputRef.current!;

    const renderProblem = () => {
      problemEl.textContent = problemText(engine.problem).replace('–', '−');
      inputEl.value = engine.typed;
      scoreEl.textContent = String(engine.score);
    };
    const renderTimer = (now: number) => {
      const sec = Math.max(0, Math.ceil((endAt - now) / 1000));
      if (sec !== lastSec) {
        lastSec = sec;
        timerEl.textContent = String(sec);
      }
    };

    const finish = (aborted: boolean, again = false) => {
      if (over) return;
      over = true;
      const now = Math.min(performance.now(), endAt);
      engine.end(now);
      clearInterval(interval);
      clearTimeout(timeout);
      window.removeEventListener('keydown', onKey, true);
      handlers.current = null;
      if (physicalDigit && device === 'mobile') rememberKeyboard();
      const session: Session = {
        id: sessionId,
        mode,
        device,
        startedAt,
        endedAt: Date.now(),
        durationSec: settings.durationSec,
        settings,
        score: engine.score,
        problemCount: logger.all.length,
        aborted,
        ...(label ? { label } : {}),
      };
      const result = { session, attempts: logger.all };
      // Persist in the background; the end screen shows immediately.
      void logger.close(session);
      (again ? onRestart : aborted ? onAbort : onFinish)(result);
    };

    const guard = (now: number) => {
      if (now >= endAt) {
        finish(false);
        return false;
      }
      return !over;
    };

    const digit = (d: string) => {
      const now = performance.now();
      if (!guard(now)) return;
      if (engine.digit(d, now)) renderProblem();
      else inputEl.value = engine.typed;
    };
    const back = () => {
      const now = performance.now();
      if (!guard(now)) return;
      engine.backspace(now);
      inputEl.value = engine.typed;
    };
    // On-screen keyboards don't send usable key events: compare what is in the box with what the engine has.
    const typed = (text: string) => {
      const want = text.replace(/\D/g, '');
      const had = engine.typed;
      let same = 0;
      while (same < had.length && want[same] === had[same]) same++;
      for (let i = had.length; i > same && !over; i--) back();
      const score = engine.score;
      for (const d of want.slice(same)) {
        digit(d);
        if (over || engine.score !== score) break; // solved: the rest belonged to the last problem
      }
      if (!over) inputEl.value = engine.typed;
    };
    handlers.current = { digit, back, stop: () => finish(true), typed };

    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      let d: string | null = null;
      if (e.key.length === 1 && e.key >= '0' && e.key <= '9') d = e.key;
      else {
        const m = NUMPAD_CODE.exec(e.code);
        if (m) d = m[1]; // numpad with NumLock off
      }
      if (d !== null) {
        e.preventDefault();
        physicalDigit = true;
        digit(d);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        back();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (!e.repeat) finish(true, true);
      } else if (e.key === 'Tab' || e.key === 'Enter' || (e.key.length === 1 && e.key !== 'Unidentified')) {
        e.preventDefault(); // keep focus in the answer box and letters out of it; Esc always leaves
      }
    }

    // The answer box holds focus for the whole round.
    const hold = () => {
      if (!keypad && !over && document.hasFocus()) inputEl.focus({ preventScroll: true });
    };
    const onBlur = () => requestAnimationFrame(hold);
    inputEl.addEventListener('blur', onBlur);
    window.addEventListener('focus', hold);
    if (!keypad) inputEl.focus({ preventScroll: true });

    window.addEventListener('keydown', onKey, true);
    engine.start(performance.now());
    renderProblem();
    renderTimer(performance.now());
    const interval = setInterval(() => {
      const now = performance.now();
      if (now >= endAt) finish(false);
      else renderTimer(now);
    }, 100);
    const timeout = setTimeout(() => finish(false), settings.durationSec * 1000 + 5);

    return () => {
      inputEl.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', hold);
      // Unmount mid-run (navigation) counts as abort, but without callbacks.
      if (!over) {
        over = true;
        engine.end(performance.now());
        clearInterval(interval);
        clearTimeout(timeout);
        window.removeEventListener('keydown', onKey, true);
        handlers.current = null;
      }
    };
    // Run once per mount; config identity is fixed for a run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={rootRef}
      className={`game ${keypad ? 'has-pad' : native ? 'has-native' : ''}`}
      onPointerDown={(e) => {
        // A tap or click beside the box must not take focus away from it.
        if (!(e.target instanceof HTMLButtonElement) && e.target !== inputRef.current) e.preventDefault();
      }}
    >
      <div className="stage">
        <Board
          shape={config.shape ?? CLASSIC_SHAPE}
          time={<span ref={timerRef} />}
          score={<span ref={scoreRef} />}
          problem={
            <div className="prob" aria-live="off">
              <span ref={problemRef} className="prob-text" />
              <span className="prob-eq">=</span>
              <input
                ref={inputRef}
                className="prob-answer"
                type="text"
                inputMode={keypad ? 'none' : 'numeric'}
                pattern="[0-9]*"
                readOnly={keypad}
                tabIndex={keypad ? -1 : 0}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-label="Answer"
                onInput={(e) => handlers.current?.typed(e.currentTarget.value)}
              />
            </div>
          }
        />
        {/* The keypad has its own Stop key. With a keyboard, Esc stops, and the style sheet shows this only where there is a touch screen. */}
        {!keypad && (
          <Button className={`stop ${native ? '' : 'touch-only'}`} tabIndex={-1} onClick={() => handlers.current?.stop()}>
            Stop
          </Button>
        )}
      </div>
      {keypad && <NumPad onDigit={(d) => handlers.current?.digit(d)} onBack={() => handlers.current?.back()} onStop={() => handlers.current?.stop()} />}
    </div>
  );
}
