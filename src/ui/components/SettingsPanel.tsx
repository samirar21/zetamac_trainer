import { Button } from '../kit/Button';
import { Menu } from '../kit/Menu';
import { CLASSIC_SETTINGS, cloneSettings, DURATION_PRESETS, settingsProblems } from '../../core/settings';
import type { GameSettings, Op, Range } from '../../core/types';

const LENGTHS = [...DURATION_PRESETS.map((d) => [String(d), `${d} seconds`] as const), ['custom', 'Other'] as const];

interface Props {
  value: GameSettings;
  onChange: (s: GameSettings) => void;
}

/** An emptied box is "no number", not 0. */
const read = (el: HTMLInputElement) => (el.value === '' ? NaN : +el.value);
const show = (n: number) => (Number.isFinite(n) ? n : '');

function RangeInput({ label, value, error, onChange }: { label: string; value: Range; /** id of the message, when there is one */ error?: string; onChange: (r: Range) => void }) {
  const bad = { 'aria-invalid': error ? true : undefined, 'aria-describedby': error };
  return (
    <span className="range" role="group" aria-label={label}>
      <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label={`${label} from`} {...bad} value={show(value.min)} onChange={(e) => onChange({ ...value, min: read(e.target) })} />
      <span className="quiet">to</span>
      <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label={`${label} to`} {...bad} value={show(value.max)} onChange={(e) => onChange({ ...value, max: read(e.target) })} />
    </span>
  );
}

/** Always in the page, so a screen reader hears the message when it appears. */
function Problem({ id, text }: { id: string; text: string | undefined }) {
  return (
    <p id={id} className="form-error" role="alert">
      {text}
    </p>
  );
}

export function SettingsPanel({ value, onChange }: Props) {
  // Raw values while editing. Anything a round couldn't play as shown gets a message, and Start waits (Ready.tsx).
  const wrong = settingsProblems(value);
  const set = (patch: Partial<GameSettings>) => onChange({ ...cloneSettings(value), ...patch });
  const preset = DURATION_PRESETS.includes(value.durationSec as 30) ? String(value.durationSec) : 'custom';
  const box = (op: Op, name: string) => (
    <label className="check">
      <input type="checkbox" checked={value.ops[op]} onChange={() => set({ ops: { ...value.ops, [op]: !value.ops[op] } })} /> {name}
    </label>
  );

  return (
    <div className="form">
      <div className="form-row">
        {box('add', 'Addition')}
        <div className="form-ctl">
          <RangeInput label="First number" error={wrong.addA && 'err-add'} value={value.addA} onChange={(addA) => set({ addA })} />
          <span className="quiet">+</span>
          <RangeInput label="Second number" error={wrong.addB && 'err-add'} value={value.addB} onChange={(addB) => set({ addB })} />
        </div>
        <Problem id="err-add" text={wrong.addA ?? wrong.addB} />
      </div>
      <div className="form-row">
        {box('sub', 'Subtraction')}
        <p className="quiet note">Addition problems in reverse.</p>
      </div>
      <div className="form-row">
        {box('mul', 'Multiplication')}
        <div className="form-ctl">
          <RangeInput label="Small factor" error={wrong.mulA && 'err-mul'} value={value.mulA} onChange={(mulA) => set({ mulA })} />
          <span className="quiet">×</span>
          <RangeInput label="Large factor" error={wrong.mulB && 'err-mul'} value={value.mulB} onChange={(mulB) => set({ mulB })} />
        </div>
        <Problem id="err-mul" text={wrong.mulA ?? wrong.mulB} />
      </div>
      <div className="form-row">
        {box('div', 'Division')}
        <p className="quiet note">Multiplication problems in reverse.</p>
        <Problem id="err-ops" text={wrong.ops} />
      </div>
      <div className="form-row">
        <span>Length</span>
        <div className="form-ctl">
          <Menu label="Length" hideLabel value={preset} options={LENGTHS} onChange={(v) => set({ durationSec: v === 'custom' ? 90 : +v })} />
          {preset === 'custom' && (
            <span className="range">
              <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label="Seconds" aria-invalid={wrong.durationSec ? true : undefined} aria-describedby={wrong.durationSec && 'err-length'} value={show(value.durationSec)} onChange={(e) => set({ durationSec: read(e.target) })} />
              <span className="quiet">seconds</span>
            </span>
          )}
          <Button onClick={() => onChange(cloneSettings(CLASSIC_SETTINGS))}>Reset to Classic</Button>
        </div>
        <Problem id="err-length" text={wrong.durationSec} />
      </div>
    </div>
  );
}
