import { Button } from '../kit/Button';
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
  confirm: string;
  /** The action deletes something. */
  danger?: boolean;
  cancel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks before anything is deleted. The safe answer has focus, and Esc means no. */
export function ConfirmDialog({ title, children, confirm, danger, cancel, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    safe.current?.focus();
  }, []);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dlg-t" onClose={onClose}>
      <h2 id="dlg-t" className="h3">
        {title}
      </h2>
      <p>{children}</p>
      <div className="dialog-actions">
        <Button ref={safe} onClick={() => ref.current?.close()}>
          {cancel}
        </Button>
        <Button
          variant={danger ? 'danger' : 'secondary'}
          onClick={() => {
            onConfirm();
            ref.current?.close();
          }}
        >
          {confirm}
        </Button>
      </div>
    </dialog>
  );
}
