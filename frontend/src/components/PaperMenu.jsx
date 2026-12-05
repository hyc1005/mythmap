import { useEffect, useRef, useState } from 'react';

export default function PaperMenu({ label, className, children }) {
  const details = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOutside = event => {
      const menu = details.current;
      if (menu && !menu.contains(event.target)) menu.open = false;
    };
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, [open]);

  return <details ref={details} className={`paper-menu ${className}`} onToggle={event => setOpen(event.currentTarget.open)}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.open = false;
      trigger.current?.focus();
    }}>
    <summary ref={trigger}>{label}</summary>
    <div className="paper-menu-panel">{children}</div>
  </details>;
}
