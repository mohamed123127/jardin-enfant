'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

let scrollLocks = 0;

/** Stops the page from scrolling behind a dialog. Dialogs can stack: the page scrolls again when the last one closes. */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return;
    if (scrollLocks++ === 0) document.body.style.overflow = 'hidden';
    return () => {
      if (--scrollLocks === 0) document.body.style.overflow = 'unset';
    };
  }, [active]);
}

/** A centered dialog over a blurred backdrop. Closes on Escape and on a click outside. */
export function Modal({ title, subtitle, onClose, children, maxWidth = 'max-w-2xl' }: ModalProps) {
  useScrollLock();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // In a portal: a dialog opened from inside another overlay must not be positioned by it.
  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-label={title} className={`w-full ${maxWidth} my-auto bg-white rounded-3xl border border-[#E5E9EA] shadow-2xl overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5E9EA]">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
