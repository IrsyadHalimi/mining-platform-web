import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

/**
 * ModalOverlay Molecule — Full-viewport portal backdrop (Clarity Grid)
 * Renders directly into document.body via createPortal so the overlay always
 * covers the entire viewport (including topbars and sidebar), regardless of
 * ancestor stacking contexts or CSS transforms.
 */
export function ModalOverlay({
  open = true,
  onClose,
  children,
  overlayClassName = 'bg-ink/40',
  className,
  ariaLabelledBy,
}) {
  useEffect(() => {
    if (!open || !onClose) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[60] flex items-center justify-center p-4',
        overlayClassName,
        className
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {children}
    </div>,
    document.body
  );
}
