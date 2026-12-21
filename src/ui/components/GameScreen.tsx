import { useEffect, useRef } from 'react';
import { GameEngine, type ProblemSource } from '../../core/engine';
import { problemText } from '../../core/generator';
import { uuid } from '../../core/rng';
import type { Attempt, DeviceType, GameSettings, Mode, Session } from '../../core/types';
import { AttemptLogger } from '../../logging/logger';
import { NumPad } from './NumPad';
import { rememberKeyboard } from '../prefs';

export interface RunConfig {
  mode: Mode;
  settings: GameSettings;
  source: ProblemSource;
  label?: string;
}

export interface RunResult {
  session: Session;
  attempts: Attempt[];
}

interface Props {
  config: RunConfig;
  device: DeviceType;
  onFinish: (r: RunResult) => void;
  onAbort: (r: RunResult) => void;
}

const NUMPAD_CODE = /^Numpad(\d)$/;

/**
 * The play screen. Everything on the hot path bypasses React: the engine is a plain object,
 * and the problem / input / score / timer are written straight into DOM nodes via refs.
 * React renders this component exactly once per run.
 */
export function GameScreen({ config, device, onFinish, onAbort }: Props) {
  const timerRef = useRef<HTMLSpanElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const problemRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLSpanElement>(null);
  const handlers = useRef<{ digit(d: string): void; back(): void; clear(): void } | null>(null);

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
      inputEl.textContent = engine.typed;
      scoreEl.textContent = String(engine.score);
    };
    const renderTimer = (now: number) => {
      const sec = Math.max(0, Math.ceil((endAt - now) / 1000));
      if (sec !== lastSec) {
        lastSec = sec;
        timerEl.textContent = String(sec);
      }
    };

    const finish = (aborted: boolean) => {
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
      (aborted ? onAbort : onFinish)(result);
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
      else inputEl.textContent = engine.typed;
    };
    const back = () => {
      const now = performance.now();
      if (!guard(now)) return;
      engine.backspace(now);
      inputEl.textContent = engine.typed;
    };
    const clear = () => {
      const now = performance.now();
      if (!guard(now)) return;
      engine.clear(now);
      inputEl.textContent = engine.typed;
    };
    handlers.current = { digit, back, clear };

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
      }
    }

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

  const keypad = device === 'mobile';
  return (
    <div className={`game ${keypad ? 'game-mobile' : ''}`}>
      <div className="game-bar">
        <span className="game-stat">
          <span className="game-label">Seconds left</span> <span ref={timerRef} className="game-timer" />
        </span>
        {config.mode !== 'classic' && <span className="game-mode">{config.label ?? config.mode}</span>}
        <span className="game-stat game-stat-end">
          <span className="game-label">Score</span> <span ref={scoreRef} className="game-score" />
        </span>
      </div>
      <div className="game-problem" aria-live="off">
        <span ref={problemRef} className="problem-text" />
        <span className="problem-eq">=</span>
        <span ref={inputRef} className="answer-box" />
      </div>
      {keypad ? (
        <NumPad
          onDigit={(d) => handlers.current?.digit(d)}
          onBack={() => handlers.current?.back()}
          onClear={() => handlers.current?.clear()}
        />
      ) : (
        <div className="game-hint">Esc to stop. Stopped runs aren't counted.</div>
      )}
    </div>
  );
}
