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
        const first = buttons[0];
        const last = buttons.at(-1);
        if (!first || !last) return;
        if (event.target === (event.shiftKey ? first : last) || event.target === event.currentTarget) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      {children}
    </dialog>
  );
}
