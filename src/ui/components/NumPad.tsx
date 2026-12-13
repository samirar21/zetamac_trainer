import { memo } from 'react';

interface Props {
  onDigit: (d: string) => void;
  onBack: () => void;
  onClear: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

/**
 * Large on-screen pad for phones. Uses pointerdown (fires immediately, no click delay)
 * and never focuses an input, so the native keyboard never pops up.
 */
export const NumPad = memo(function NumPad({ onDigit, onBack, onClear }: Props) {
  return (
    <div className="numpad" onContextMenu={(e) => e.preventDefault()}>
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className={`numpad-key ${k === 'C' || k === '⌫' ? 'numpad-fn' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            if (k === '⌫') onBack();
            else if (k === 'C') onClear();
            else onDigit(k);
          }}
        >
          {k}
        </button>
      ))}
    </div>
  );
});
