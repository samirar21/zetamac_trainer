import { CLASSIC_SETTINGS, cloneSettings, DURATION_PRESETS } from '../../core/settings';
import type { GameSettings, Op, Range } from '../../core/types';

interface Props {
  value: GameSettings;
  onChange: (s: GameSettings) => void;
}

function RangeInput({ label, value, onChange }: { label: string; value: Range; onChange: (r: Range) => void }) {
  return (
    <span className="range" role="group" aria-label={label}>
      <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label={`${label} from`} value={value.min} onChange={(e) => onChange({ ...value, min: +e.target.value })} />
      <span className="quiet">to</span>
      <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label={`${label} to`} value={value.max} onChange={(e) => onChange({ ...value, max: +e.target.value })} />
    </span>
  );
}

export function SettingsPanel({ value, onChange }: Props) {
  // Raw values while editing; sanitized when a round starts.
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
          <RangeInput label="First number" value={value.addA} onChange={(addA) => set({ addA })} />
          <span className="quiet">+</span>
          <RangeInput label="Second number" value={value.addB} onChange={(addB) => set({ addB })} />
        </div>
      </div>
      <div className="form-row">
        {box('sub', 'Subtraction')}
        <p className="quiet note">Addition problems in reverse.</p>
      </div>
      <div className="form-row">
        {box('mul', 'Multiplication')}
        <div className="form-ctl">
          <RangeInput label="Small factor" value={value.mulA} onChange={(mulA) => set({ mulA })} />
          <span className="quiet">×</span>
          <RangeInput label="Large factor" value={value.mulB} onChange={(mulB) => set({ mulB })} />
        </div>
      </div>
      <div className="form-row">
        {box('div', 'Division')}
        <p className="quiet note">Multiplication problems in reverse.</p>
      </div>
      <div className="form-row">
        <span>Length</span>
        <div className="form-ctl">
          <select className="select" aria-label="Length" value={preset} onChange={(e) => set({ durationSec: e.target.value === 'custom' ? 90 : +e.target.value })}>
            {DURATION_PRESETS.map((d) => (
              <option key={d} value={d}>
                {d} seconds
              </option>
            ))}
            <option value="custom">Other</option>
          </select>
          {preset === 'custom' && (
            <span className="range">
              <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label="Seconds" value={value.durationSec} onChange={(e) => set({ durationSec: +e.target.value })} />
              <span className="quiet">seconds</span>
            </span>
          )}
          <button type="button" className="link" onClick={() => onChange(cloneSettings(CLASSIC_SETTINGS))}>
            Reset to Classic
          </button>
        </div>
      </div>
    </div>
  );
}
