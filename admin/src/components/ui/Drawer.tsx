import { useEffect, type ReactNode } from 'react';
import { IconX } from './Icons';

export interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  width?: 'md' | 'lg';
  headerMeta?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export function Drawer({
  open,
  title,
  subtitle,
  width = 'lg',
  headerMeta,
  onClose,
  children
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ui-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ui-drawer-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={`ui-drawer ui-drawer--${width}`}>
        <div className="ui-drawer-header">
          <div className="ui-drawer-header-copy">
            {headerMeta && <div className="ui-drawer-meta">{headerMeta}</div>}
            <h2 id="ui-drawer-title" className="ui-drawer-title">
              {title}
            </h2>
            {subtitle && <p className="ui-drawer-subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="ui-icon-close" aria-label="Close panel" onClick={onClose}>
            <IconX size={18} />
          </button>
        </div>
        <div className="ui-drawer-body">{children}</div>
      </aside>
    </div>
  );
}
