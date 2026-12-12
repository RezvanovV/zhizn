import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export default function BottomSheet({ title, children, onDismiss, dismissLabel = 'Готово' }: {
  title: string;
  children: ReactNode | ((dismiss: () => void) => ReactNode);
  onDismiss: () => void;
  dismissLabel?: string;
}) {
  const titleId = useId();
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<number | undefined>(undefined);
  const [closing, setClosing] = useState(false);

  useLayoutEffect(() => {
    const dialog = sheet.current!;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    heading.current?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer.current);
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function dismiss() {
    if (timer.current !== undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDismiss();
      return;
    }
    setClosing(true);
    timer.current = window.setTimeout(onDismiss, 340);
  }

  return (
    <dialog
      ref={sheet}
      className={`bottom-sheet${closing ? ' is-closing' : ''}`}
      aria-labelledby={titleId}
      onAnimationEnd={event => {
        if (event.target !== event.currentTarget || event.animationName !== 'sheet-exit') return;
        window.clearTimeout(timer.current);
        onDismiss();
      }}
      onCancel={event => {
        event.preventDefault();
        dismiss();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="bottom-sheet-content">
        <div className="bottom-sheet-grabber" aria-hidden="true"
          onPointerDown={event => {
            start.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={event => {
            if (start.current !== undefined && event.clientY - start.current > 56) dismiss();
            start.current = undefined;
          }}
          onPointerCancel={() => { start.current = undefined; }}
        />
        <header className="bottom-sheet-header">
          <h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2>
          <button type="button" className="settings-close" onClick={dismiss}>{dismissLabel}</button>
        </header>
        {typeof children === 'function' ? children(dismiss) : children}
      </div>
    </dialog>
  );
}
