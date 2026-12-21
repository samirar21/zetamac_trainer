import { CLASSIC_SETTINGS, cloneSettings, DURATION_PRESETS } from '../../core/settings';
import type { GameSettings, Op, Range } from '../../core/types';

interface Props {
  value: GameSettings;
  onChange: (s: GameSettings) => void;
}

function RangeInput({ label, value, onChange }: { label: string; value: Range; onChange: (r: Range) => void }) {
  return (
    <span className="range" role="group" aria-label={label}>
      <input className="field field-num" type="number" name="n1" autoComplete="off" inputMode="numeric" aria-label={`${label} from`} value={value.min} onChange={(e) => onChange({ ...value, min: +e.target.value })} />
      <span className="t3">to</span>
      <input className="field field-num" type="number" name="n2" autoComplete="off" inputMode="numeric" aria-label={`${label} to`} value={value.max} onChange={(e) => onChange({ ...value, max: +e.target.value })} />
    </span>
  );
}

export function SettingsPanel({ value, onChange }: Props) {
  // Raw values while editing; sanitized when a run starts.
  const set = (patch: Partial<GameSettings>) => onChange({ ...cloneSettings(value), ...patch });
  const toggle = (op: Op) => set({ ops: { ...value.ops, [op]: !value.ops[op] } });
  const preset = DURATION_PRESETS.includes(value.durationSec as 30) ? String(value.durationSec) : 'custom';

  return (
    <div className="form">
      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.add} onChange={() => toggle('add')} /> Addition
        </label>
        <div className="form-ctl">
          <RangeInput label="First number" value={value.addA} onChange={(addA) => set({ addA })} />
          <span className="op-sym">+</span>
          <RangeInput label="Second number" value={value.addB} onChange={(addB) => set({ addB })} />
        </div>
      </div>
      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.sub} onChange={() => toggle('sub')} /> Subtraction
        </label>
        <p className="form-ctl t3 small">Addition problems in reverse.</p>
      </div>
      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.mul} onChange={() => toggle('mul')} /> Multiplication
        </label>
        <div className="form-ctl">
          <RangeInput label="Small factor" value={value.mulA} onChange={(mulA) => set({ mulA })} />
          <span className="op-sym">×</span>
          <RangeInput label="Large factor" value={value.mulB} onChange={(mulB) => set({ mulB })} />
        </div>
      </div>
      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.div} onChange={() => toggle('div')} /> Division
        </label>
        <p className="form-ctl t3 small">Multiplication problems in reverse.</p>
      </div>
      <div className="form-row">
        <span className="form-label">Duration</span>
        <div className="form-ctl">
          <select
            className="select"
            aria-label="Duration"
            value={preset}
            onChange={(e) => {
              if (e.target.value !== 'custom') set({ durationSec: +e.target.value });
              else set({ durationSec: 90 });
            }}
          >
            {DURATION_PRESETS.map((d) => (
              <option key={d} value={d}>
                {d} seconds
              </option>
            ))}
            <option value="custom">Other</option>
          </select>
          {preset === 'custom' && (
            <span className="range">
              <input className="field field-num" type="number" name="n3" autoComplete="off" inputMode="numeric" aria-label="Seconds" value={value.durationSec} onChange={(e) => set({ durationSec: +e.target.value })} />
              <span className="t3">seconds</span>
            </span>
          )}
          <button className="link link-quiet" onClick={() => onChange(cloneSettings(CLASSIC_SETTINGS))}>
            Reset to Classic
          </button>
        </div>
      </div>
    </div>
  );
}
