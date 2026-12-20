import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface MapDialogProps {
  title: string;
  onDismiss: () => void;
  children: ReactNode;
}

/** Native modality makes the rest of the document inert, including keyboard shortcuts on controls. */
export function MapDialog({ title, onDismiss, children }: MapDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    // At high zoom Chromium may autofocus the scroll viewport before the close control.
    dialog.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnResize = () => {
      if (desktop.matches) onDismiss();
    };
    desktop.addEventListener('change', closeOnResize);
    return () => {
      desktop.removeEventListener('change', closeOnResize);
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [onDismiss]);

  return (
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="map-dialog m-auto w-full max-w-[572px] overflow-visible bg-transparent p-2 sm:p-4"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
        if (!buttons.length) return;
        event.preventDefault();
        const index = buttons.findIndex(button => button === event.target);
        const next = index < 0
          ? (event.shiftKey ? buttons.length - 1 : 0)
          : (index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
      }}
    >
      {children}
    </dialog>
  );
}
