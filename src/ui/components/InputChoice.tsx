import { Menu } from '../kit/Menu';
import { forgetKeyboard, resolveDevice, type Prefs } from '../prefs';

type Choice = 'auto' | 'desktop' | 'mobile' | 'phone';
const OPTIONS = [
  ['auto', 'Automatic'],
  ['desktop', 'Keyboard'],
  ['mobile', 'Built-in keypad'],
  ['phone', 'Phone keyboard'],
] as const;

/** How answers are typed. A setting for every round type, so it has its own control. */
export function InputChoice({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const cur: Choice = prefs.device === 'mobile' && prefs.phoneKeyboard ? 'phone' : prefs.device;
  const auto = resolveDevice('auto') === 'mobile' ? 'the built-in keypad' : 'a keyboard';
  return (
    <Menu<Choice>
      className="ready-input"
      label="Input"
      value={cur}
      options={OPTIONS}
      note={`Automatic uses ${auto} here. Keyboard and phone scores are kept apart.`}
      onChange={(v) => {
        if (v === 'auto') forgetKeyboard();
        setPrefs({ ...prefs, device: v === 'phone' ? 'mobile' : v, phoneKeyboard: v === 'phone' });
      }}
    />
  );
}
