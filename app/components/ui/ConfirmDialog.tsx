'use client';

import { useCallback, useState } from 'react';
import Modal from './Modal';

interface ConfirmOptions {
  title: string;
  message: React.ReactNode;
  confirmText?: string;
  danger?: boolean;
}

/**
 * window.confirm yerine: `const [confirm, dialog] = useConfirm();`
 * `if (await confirm({...})) { ... }` ve JSX'e `{dialog}` eklenir.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactNode] {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...options, resolve })),
    [],
  );

  const close = (value: boolean) => {
    state?.resolve(value);
    setState(null);
  };

  const dialog = state ? (
    <Modal
      title={state.title}
      onClose={() => close(false)}
      width={420}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => close(false)}>Vazgeç</button>
          <button className={`btn ${state.danger === false ? 'btn-primary' : 'btn-danger'}`} onClick={() => close(true)}>
            {state.confirmText ?? 'Onayla'}
          </button>
        </>
      }
    >
      <p className="text-secondary" style={{ fontSize: '0.9375rem' }}>{state.message}</p>
    </Modal>
  ) : null;

  return [confirm, dialog];
}
