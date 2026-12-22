import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from './Icons';

export interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function Card({ children, className = '', padding = 'md' }: CardProps) {
  return <section className={`ui-card ui-card--pad-${padding} ${className}`.trim()}>{children}</section>;
}

export interface CardHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function CardHeader({ title, description, actions, className = '' }: CardHeaderProps) {
  return (
    <div className={`ui-card-header ${className}`.trim()}>
      <div className="ui-card-header-copy">
        <h2 className="ui-card-title">{title}</h2>
        {description && <p className="ui-card-desc">{description}</p>}
      </div>
      {actions && <div className="ui-card-header-actions">{actions}</div>}
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  meta?: string;
  tone?: 'default' | 'brand' | 'warning' | 'danger' | 'success';
  to?: string;
}

export function StatCard({ label, value, meta, tone = 'default', to }: StatCardProps) {
  const inner = (
    <>
      <div className="ui-stat-top">
        <span className="ui-stat-label">{label}</span>
        {to && <IconChevronRight size={15} className="ui-stat-arrow" />}
      </div>
      <strong className={`ui-stat-value ui-stat-value--${tone}`}>{value}</strong>
      {meta && <span className="ui-stat-meta">{meta}</span>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`ui-stat-card ui-stat-card--interactive ui-stat-card--${tone}`}>
        {inner}
      </Link>
    );
  }

  return <div className={`ui-stat-card ui-stat-card--${tone}`}>{inner}</div>;
}
