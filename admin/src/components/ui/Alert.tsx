import type { ReactNode } from 'react';
import { IconAlertCircle, IconCheckCircle, IconInfo, IconX } from './Icons';

export type AlertTone = 'success' | 'error' | 'warning' | 'info';

export interface AlertProps {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export function Alert({ tone, title, children, onDismiss, className = '' }: AlertProps) {
  const Icon =
    tone === 'success' ? IconCheckCircle : tone === 'info' ? IconInfo : IconAlertCircle;

  return (
    <div
      className={`ui-alert ui-alert--${tone} ${className}`.trim()}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <span className="ui-alert-icon">
        <Icon size={17} />
      </span>
      <div className="ui-alert-body">
        {title && <strong className="ui-alert-title">{title}</strong>}
        <div className="ui-alert-text">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          className="ui-alert-dismiss"
          aria-label="Dismiss notification"
          onClick={onDismiss}
        >
          <IconX size={15} />
        </button>
      )}
    </div>
  );
}
