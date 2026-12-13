import { CLASSIC_SETTINGS, cloneSettings, DURATION_PRESETS } from '../../core/settings';
import type { GameSettings, Op, Range } from '../../core/types';

interface Props {
  value: GameSettings;
  onChange: (s: GameSettings) => void;
}

function RangeInput({ label, value, onChange }: { label: string; value: Range; onChange: (r: Range) => void }) {
  return (
    <label className="range-input">
      <span>{label}</span>
      <input type="number" inputMode="numeric" value={value.min} onChange={(e) => onChange({ ...value, min: +e.target.value })} />
      <span>to</span>
      <input type="number" inputMode="numeric" value={value.max} onChange={(e) => onChange({ ...value, max: +e.target.value })} />
    </label>
  );
}

export function SettingsPanel({ value, onChange }: Props) {
  // Raw values while editing; sanitized when a run starts.
  const set = (patch: Partial<GameSettings>) => onChange({ ...cloneSettings(value), ...patch });
  const toggle = (op: Op) => set({ ops: { ...value.ops, [op]: !value.ops[op] } });
  const preset = DURATION_PRESETS.includes(value.durationSec as 30) ? String(value.durationSec) : 'custom';

  return (
    <div className="settings">
      <div className="settings-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.add} onChange={() => toggle('add')} /> Addition
        </label>
        <RangeInput label="(" value={value.addA} onChange={(addA) => set({ addA })} />
        <span>) + (</span>
        <RangeInput label="" value={value.addB} onChange={(addB) => set({ addB })} />
        <span>)</span>
      </div>
      <div className="settings-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.sub} onChange={() => toggle('sub')} /> Subtraction
        </label>
        <span className="muted">addition problems in reverse</span>
      </div>
      <div className="settings-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.mul} onChange={() => toggle('mul')} /> Multiplication
        </label>
        <RangeInput label="(" value={value.mulA} onChange={(mulA) => set({ mulA })} />
        <span>) × (</span>
        <RangeInput label="" value={value.mulB} onChange={(mulB) => set({ mulB })} />
        <span>)</span>
      </div>
      <div className="settings-row">
        <label className="check">
          <input type="checkbox" checked={value.ops.div} onChange={() => toggle('div')} /> Division
        </label>
        <span className="muted">multiplication problems in reverse</span>
      </div>
      <div className="settings-row">
        <span>Duration</span>
        <select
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
          <option value="custom">custom…</option>
        </select>
        {preset === 'custom' && (
          <label className="range-input">
            <input type="number" inputMode="numeric" value={value.durationSec} onChange={(e) => set({ durationSec: +e.target.value })} />
            <span>s</span>
          </label>
        )}
        <button className="link" onClick={() => onChange(cloneSettings(CLASSIC_SETTINGS))}>
          reset to defaults
        </button>
      </div>
    </div>
  );
}
