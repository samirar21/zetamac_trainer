import { memo } from 'react';

interface Props {
  onDigit: (d: string) => void;
  onBack: () => void;
  onStop: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Stop', '0', 'Delete'];

/**
 * Large on-screen pad for phones. Uses pointerdown (fires immediately, no click delay)
 * and never focuses an input, so the native keyboard never pops up.
 */
export const NumPad = memo(function NumPad({ onDigit, onBack, onStop }: Props) {
  return (
    <div className="pad" onContextMenu={(e) => e.preventDefault()}>
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className={k.length > 1 ? 'pad-word' : undefined}
          onPointerDown={(e) => {
            e.preventDefault();
            if (k === 'Delete') onBack();
            else if (k !== 'Stop') onDigit(k);
          }}
          // Stop waits for a full tap, so brushing it on the way to 0 doesn't end the round.
          onClick={k === 'Stop' ? onStop : undefined}
        >
          {k}
        </button>
      ))}
    </div>
  );
});
