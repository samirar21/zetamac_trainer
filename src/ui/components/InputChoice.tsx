import { Tabs, type Tab } from '../kit/Tabs';
import { forgetKeyboard, resolveDevice, type Prefs } from '../prefs';

type Choice = 'auto' | 'desktop' | 'mobile' | 'phone';
const OPTIONS: Tab<Choice>[] = [
  { id: 'auto', label: 'Automatic' },
  { id: 'desktop', label: 'Keyboard' },
  { id: 'mobile', label: 'Built-in keypad' },
  { id: 'phone', label: 'Phone keyboard' },
];

/** How answers are typed. */
export function InputChoice({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const cur: Choice = prefs.device === 'mobile' && prefs.phoneKeyboard ? 'phone' : prefs.device;
  const auto = resolveDevice('auto') === 'mobile' ? 'the built-in keypad' : 'a keyboard';
  return (
    <>
      <Tabs
        kind="radio"
        label="Type answers with"
        items={OPTIONS}
        value={cur}
        onSelect={(v) => {
          if (v === 'auto') forgetKeyboard();
          setPrefs({ ...prefs, device: v === 'phone' ? 'mobile' : v, phoneKeyboard: v === 'phone' });
        }}
      />
      <p className="note quiet">Automatic uses {auto} here. Keyboard and phone scores are kept apart.</p>
    </>
  );
}
