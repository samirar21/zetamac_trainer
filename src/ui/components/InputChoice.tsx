import { forgetKeyboard, resolveDevice, type Prefs } from '../prefs';

type Choice = 'auto' | 'desktop' | 'mobile' | 'phone';
const OPTIONS: [Choice, string][] = [
  ['auto', 'Automatic'],
  ['desktop', 'Keyboard'],
  ['mobile', 'Built-in keypad'],
  ['phone', 'Phone keyboard'],
];

/** How answers are typed. */
export function InputChoice({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const cur: Choice = prefs.device === 'mobile' && prefs.phoneKeyboard ? 'phone' : prefs.device;
  const auto = resolveDevice('auto') === 'mobile' ? 'the built-in keypad' : 'a keyboard';
  return (
    <>
      <div className="pick" role="radiogroup" aria-label="Type answers with">
        {OPTIONS.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={cur === v}
            onClick={() => {
              if (v === 'auto') forgetKeyboard();
              setPrefs({ ...prefs, device: v === 'phone' ? 'mobile' : v, phoneKeyboard: v === 'phone' });
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="note quiet">Automatic uses {auto} here. Keyboard and phone scores are kept apart.</p>
    </>
  );
}
